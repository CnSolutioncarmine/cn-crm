import { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from './AuthContext';
import { toast } from 'sonner';

export interface Company {
  id: string;
  name: string;
  vat_number: string | null;
  fiscal_code: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  description: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  province: string | null;
  email: string | null;
  phone: string | null;
  pec: string | null;
  sdi: string | null;
  sede_logistica_address: string | null;
  sede_logistica_lat: number | null;
  sede_logistica_lon: number | null;
  ai_assistant_name: string | null;
  // Bank details for wire transfers
  bank_name: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
  bank_beneficiary: string | null;
  is_active: boolean;
}

export interface CompanyMembership {
  id: string;
  company_id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  is_default: boolean;
  company: Company;
}

interface CompanyContextType {
  companies: CompanyMembership[];
  currentCompany: Company | null;
  currentMembership: CompanyMembership | null;
  loading: boolean;
  setCurrentCompany: (companyId: string) => void;
  isCompanyOwner: boolean;
  isCompanyAdmin: boolean;
  refreshCompanies: () => Promise<void>;
}

const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuthContext();
  const [companies, setCompanies] = useState<CompanyMembership[]>([]);
  const [currentCompanyId, setCurrentCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCompanies = async () => {
    if (!user) {
      setCompanies([]);
      setCurrentCompanyId(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('company_memberships')
        .select(`
          id,
          company_id,
          role,
          is_default,
          companies:company_id (
            id,
            name,
            vat_number,
            fiscal_code,
            logo_url,
            favicon_url,
            primary_color,
            secondary_color,
            description,
            website,
            address,
            city,
            postal_code,
            province,
            email,
            phone,
            pec,
            sdi,
            sede_logistica_address,
            sede_logistica_lat,
            sede_logistica_lon,
            ai_assistant_name,
            bank_name,
            bank_iban,
            bank_bic,
            bank_beneficiary,
            is_active
          )
        `)
        .eq('user_id', user.id);

      if (error) throw error;

      const memberships: CompanyMembership[] = (data || []).map((m: any) => ({
        id: m.id,
        company_id: m.company_id,
        role: m.role,
        is_default: m.is_default,
        company: m.companies,
      }));

      setCompanies(memberships);

      // Try to restore from localStorage or use default
      const savedCompanyId = localStorage.getItem('currentCompanyId');
      const savedCompany = memberships.find(m => m.company_id === savedCompanyId);
      const defaultCompany = memberships.find(m => m.is_default);
      
      if (savedCompany) {
        setCurrentCompanyId(savedCompany.company_id);
      } else if (defaultCompany) {
        setCurrentCompanyId(defaultCompany.company_id);
      } else if (memberships.length > 0) {
        setCurrentCompanyId(memberships[0].company_id);
      }
    } catch (error) {
      console.error('Error fetching companies:', error);
      toast.error('Errore nel caricamento delle aziende');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      fetchCompanies();
    }
  }, [user, authLoading]);

  const setCurrentCompany = (companyId: string) => {
    setCurrentCompanyId(companyId);
    localStorage.setItem('currentCompanyId', companyId);
  };

  const currentMembership = companies.find(m => m.company_id === currentCompanyId) || null;
  const currentCompany = currentMembership?.company || null;
  const isCompanyOwner = currentMembership?.role === 'owner';
  const isCompanyAdmin = currentMembership?.role === 'owner' || currentMembership?.role === 'admin';

  const value: CompanyContextType = {
    companies,
    currentCompany,
    currentMembership,
    loading,
    setCurrentCompany,
    isCompanyOwner,
    isCompanyAdmin,
    refreshCompanies: fetchCompanies,
  };

  return (
    <CompanyContext.Provider value={value}>
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompanyContext() {
  const context = useContext(CompanyContext);
  if (context === undefined) {
    throw new Error('useCompanyContext must be used within a CompanyProvider');
  }
  return context;
}
