import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, Bot } from 'lucide-react';
import { PublicChatWidget } from '@/components/chat/PublicChatWidget';
import logoImage from '@/assets/logo-cn-solution.png';

interface CustomerUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  client_id: string;
  clients?: { company_name: string };
}

interface CustomerMachine {
  id: string;
  brand: string;
  model: string;
  serialNumber: string;
}

export default function CustomerChatPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [machines, setMachines] = useState<CustomerMachine[]>([]);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        navigate('/cliente/auth');
        return;
      }

      // Load customer data
      const { data: customerData, error } = await supabase
        .from('customer_users')
        .select(`*, clients (company_name)`)
        .eq('user_id', session.user.id)
        .single();

      if (error || !customerData) {
        navigate('/cliente/auth');
        return;
      }

      setCustomer(customerData as CustomerUser);

      // Load machines for this client
      const { data: machinesData } = await supabase
        .from('machines')
        .select('id, brand, model, serial_number')
        .eq('client_id', customerData.client_id)
        .eq('status', 'attiva');

      if (machinesData) {
        setMachines(machinesData.map(m => ({
          id: m.id,
          brand: m.brand,
          model: m.model,
          serialNumber: m.serial_number,
        })));
      }

      setLoading(false);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session) navigate('/cliente/auth');
      }
    );

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src={logoImage} alt="Logo" className="h-8" />
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <div>
                <p className="font-semibold text-sm">Assistente AI</p>
                <p className="text-xs text-muted-foreground">{customer?.clients?.company_name}</p>
              </div>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate('/cliente')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna al Portale
          </Button>
        </div>
      </header>

      {/* Chat Full Screen */}
      <main className="flex-1 flex flex-col">
        <PublicChatWidget 
          embedded={true}
          companyName="Assistenza Clienti"
          loggedInCustomer={customer ? {
            firstName: customer.first_name,
            lastName: customer.last_name,
            email: customer.email,
            clientId: customer.client_id,
            clientName: customer.clients?.company_name,
          } : undefined}
          customerMachines={machines}
        />
      </main>
    </div>
  );
}
