import { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { forceLocalSignOut } from '@/lib/authSession';

export type AppRole = 'admin' | 'user' | 'hr' | 'commerciale' | 'responsabile_tecnico' | 'responsabile_commerciale' | 'customer' | 'vendor_esterno' | 'backoffice_dottore';

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  company_role: string;
  is_technician?: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  employee: Employee | null;
  loading: boolean;
  isAdmin: boolean;
  isHR: boolean;
  isEmployee: boolean;
  isTecnico: boolean;
  isResponsabileCommerciale: boolean;
  isVendorEsterno: boolean;
  isBackofficeDottore: boolean;
  canAccessHR: boolean;
  canManageEmployees: boolean;
  canApproveRequests: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let initialSessionHandled = false;

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Keep loading=true until BOTH role + employee are resolved.
          // Otherwise consumers see a transient state where role is set
          // but employee is still null → wrong redirect (technician
          // briefly treated as plain user).
          setLoading(true);
          // Defer to avoid deadlock inside the auth callback.
          setTimeout(() => {
            fetchUserData(session.user.id);
          }, 0);
        } else {
          setRole(null);
          setEmployee(null);
          setLoading(false);
        }
        initialSessionHandled = true;
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      // If onAuthStateChange already fired (it usually does with INITIAL_SESSION),
      // skip the duplicate fetch — running both creates a race where role and
      // employee land out of order and produce a flash of wrong UI.
      if (initialSessionHandled) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        setLoading(true);
        fetchUserData(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    try {
      // Fetch role + employee in parallel and commit BOTH at once so
      // RoleProtectedRoute / Index never see a partial state (e.g. role
      // resolved but employee still null → tecnico falsely classified as
      // a plain user, triggering the "Accesso Negato" flash before the
      // employee row arrives and redirects to /tecnico).
      const [roleRes, empRes] = await Promise.all([
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("employees")
          .select("id, first_name, last_name, company_role, is_technician")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

      setRole((roleRes.data?.role as AppRole | undefined) ?? null);
      setEmployee(empRes.data || null);
    } catch (error) {
      console.error("Error fetching user data:", error);
      setRole(null);
      setEmployee(null);
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    await forceLocalSignOut();
    return { error: null };
  };

  const isAdmin = role === 'admin';
  const isHR = role === 'hr';
  const isEmployee = role === 'user';
  // A user is a technician if the explicit flag is set OR (legacy) the
  // company_role is 'tecnico'. Source of truth = is_technician.
  const isTecnico = employee?.is_technician === true || employee?.company_role === 'tecnico';
  const isResponsabileCommerciale = role === 'responsabile_commerciale';
  const isVendorEsterno = role === 'vendor_esterno';
  const isBackofficeDottore = role === 'backoffice_dottore';

  const value: AuthContextType = {
    user,
    session,
    role,
    employee,
    loading,
    isAdmin,
    isHR,
    isEmployee,
    isTecnico,
    isResponsabileCommerciale,
    isVendorEsterno,
    isBackofficeDottore,
    canAccessHR: isAdmin || isHR,
    canManageEmployees: isAdmin || isHR,
    canApproveRequests: isAdmin || isHR,
    canViewReports: isAdmin || isHR || isResponsabileCommerciale,
    canManageSettings: isAdmin,
    signIn,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
