import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { forceLocalSignOut } from '@/lib/authSession';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, MessageSquare, FileText, Wrench, Shield } from 'lucide-react';
import logoImage from '@/assets/logo-cn-solution.png';
import { PublicChatWidget } from '@/components/chat/PublicChatWidget';

// Anti-spam constants
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minuti
const MIN_FORM_TIME = 2000; // Tempo minimo per compilare form (2 sec) - bot sono più veloci
const ATTEMPT_STORAGE_KEY = 'customer_auth_attempts';

interface AttemptData {
  count: number;
  lastAttempt: number;
  lockedUntil: number | null;
}

const getAttemptData = (): AttemptData => {
  try {
    const stored = localStorage.getItem(ATTEMPT_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {}
  return { count: 0, lastAttempt: 0, lockedUntil: null };
};

const saveAttemptData = (data: AttemptData) => {
  localStorage.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify(data));
};

const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 255;
};

const validatePassword = (password: string): boolean => {
  return password.length >= 6 && password.length <= 128;
};

const sanitizeInput = (input: string): string => {
  return input.trim().slice(0, 500);
};

export default function CustomerAuth() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showChat, setShowChat] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockTimeRemaining, setLockTimeRemaining] = useState(0);
  
  // Timestamp di quando il form è stato renderizzato (anti-bot)
  const formLoadTime = useRef<number>(Date.now());
  
  // Honeypot field (i bot lo riempiono, gli umani no)
  const [honeypot, setHoneypot] = useState('');
  
  // Login form - supports email or customer code
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Check lock status on mount
  useEffect(() => {
    const checkLock = () => {
      const attemptData = getAttemptData();
      if (attemptData.lockedUntil && attemptData.lockedUntil > Date.now()) {
        setIsLocked(true);
        setLockTimeRemaining(Math.ceil((attemptData.lockedUntil - Date.now()) / 1000));
      } else if (attemptData.lockedUntil) {
        // Lock expired, reset
        saveAttemptData({ count: 0, lastAttempt: 0, lockedUntil: null });
        setIsLocked(false);
      }
    };

    checkLock();
    const interval = setInterval(() => {
      checkLock();
      if (lockTimeRemaining > 0) {
        setLockTimeRemaining(prev => Math.max(0, prev - 1));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockTimeRemaining]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (session?.user) {
          setTimeout(async () => {
            const { data } = await supabase
              .from('customer_users')
              .select('id')
              .eq('user_id', session.user.id)
              .single();
            
            if (data) {
              navigate('/cliente');
            }
          }, 0);
        }
        setCheckingAuth(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        supabase
          .from('customer_users')
          .select('id')
          .eq('user_id', session.user.id)
          .single()
          .then(({ data }) => {
            if (data) {
              navigate('/cliente');
            }
          });
      }
      setCheckingAuth(false);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const recordFailedAttempt = () => {
    const attemptData = getAttemptData();
    const newCount = attemptData.count + 1;
    const newData: AttemptData = {
      count: newCount,
      lastAttempt: Date.now(),
      lockedUntil: newCount >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_DURATION : null,
    };
    saveAttemptData(newData);
    
    if (newCount >= MAX_ATTEMPTS) {
      setIsLocked(true);
      setLockTimeRemaining(LOCKOUT_DURATION / 1000);
      toast.error(`Troppi tentativi falliti. Account bloccato per 15 minuti.`);
    }
  };

  const resetAttempts = () => {
    saveAttemptData({ count: 0, lastAttempt: 0, lockedUntil: null });
  };

  const checkAntiBot = (): boolean => {
    // Honeypot check - se riempito, è un bot
    if (honeypot) {
      console.warn('Honeypot triggered');
      return false;
    }

    // Tempo minimo per compilare il form
    const timeSpent = Date.now() - formLoadTime.current;
    if (timeSpent < MIN_FORM_TIME) {
      console.warn('Form submitted too quickly', timeSpent);
      toast.error('Errore di validazione. Riprova.');
      return false;
    }

    return true;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isLocked) {
      toast.error(`Account bloccato. Riprova tra ${Math.ceil(lockTimeRemaining / 60)} minuti.`);
      return;
    }

    if (!checkAntiBot()) return;

    const identifier = sanitizeInput(loginIdentifier);
    const password = loginPassword;

    if (!identifier) {
      toast.error('Inserisci email o codice cliente');
      return;
    }

    if (!validatePassword(password)) {
      toast.error('Password non valida (6-128 caratteri)');
      return;
    }

    // Determine if identifier is email or customer code
    const isEmail = validateEmail(identifier);
    const email = isEmail ? identifier : `${identifier.toLowerCase()}@portal.cnsolution.it`;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        recordFailedAttempt();
        throw error;
      }

      // Check if this is a customer account
      const { data: customerData, error: customerError } = await supabase
        .from('customer_users')
        .select('id')
        .eq('user_id', data.user.id)
        .single();

      if (customerError || !customerData) {
        await supabase.auth.signOut({ scope: 'local' });
        recordFailedAttempt();
        toast.error('Account non trovato. Questo portale è riservato ai clienti.');
        return;
      }

      resetAttempts();
      toast.success('Accesso effettuato!');
      navigate('/cliente');
    } catch (error: any) {
      toast.error(error.message || 'Credenziali non valide');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted flex flex-col">
      {/* Header */}
      <header className="py-6 px-4 flex justify-center">
        <img src={logoImage} alt="Logo" className="h-12" />
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">Area Clienti</h1>
            <p className="text-muted-foreground">
              Accedi per gestire contratti, ticket e assistenza
            </p>
          </div>

          {isLocked && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 text-center">
              <Shield className="h-8 w-8 text-destructive mx-auto mb-2" />
              <p className="text-destructive font-medium">Accesso temporaneamente bloccato</p>
              <p className="text-sm text-muted-foreground mt-1">
                Troppi tentativi falliti. Riprova tra {formatTime(lockTimeRemaining)}
              </p>
            </div>
          )}

          <Card className={isLocked ? 'opacity-50 pointer-events-none' : ''}>
              <CardHeader className="pb-4">
                <h2 className="text-lg font-semibold text-center">Accedi al tuo account</h2>
              </CardHeader>

              <CardContent>
                {/* Honeypot field - hidden from users, visible to bots */}
                <div className="absolute opacity-0 pointer-events-none" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-identifier">Email o Codice Cliente</Label>
                      <Input
                        id="login-identifier"
                        type="text"
                        placeholder="email@azienda.com oppure CLI-00001"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        disabled={loading || isLocked}
                        maxLength={255}
                        autoComplete="username"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        disabled={loading || isLocked}
                        maxLength={128}
                        autoComplete="current-password"
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading || isLocked}>
                      {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Accedi
                    </Button>
                  </form>
                <p className="mt-4 text-xs text-center text-muted-foreground">
                  Le credenziali vengono fornite da CN Solution. Per ottenere un accesso, contatta il tuo referente commerciale.
                </p>
              </CardContent>
          </Card>

          {/* Features */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <p className="text-sm font-medium">Contratti</p>
            </div>
            <div className="space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Wrench className="h-6 w-6 text-primary" />
              </div>
              <p className="text-sm font-medium">Assistenza</p>
            </div>
            <div 
              className="space-y-2 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => setShowChat(true)}
            >
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <MessageSquare className="h-6 w-6 text-primary" />
              </div>
              <p className="text-sm font-medium">Chat</p>
            </div>
          </div>
        </div>
      </main>

      {/* Chat Widget Modal */}
      {showChat && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md h-[600px] bg-background rounded-xl shadow-2xl overflow-hidden border">
            <PublicChatWidget 
              companyName="CN Solution"
              embedded={true}
              onClose={() => setShowChat(false)}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="py-4 text-center text-sm text-muted-foreground">
        <button
          type="button"
          className="hover:underline"
          onClick={async () => {
            await forceLocalSignOut();
            window.location.replace('/auth');
          }}
        >
          Sei un dipendente? Accedi qui
        </button>
      </footer>
    </div>
  );
}
