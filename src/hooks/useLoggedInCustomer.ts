import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface CustomerMachine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  machine_type: string | null;
}

export interface LoggedInCustomer {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  clientId: string;
  clientName: string;
  machines: CustomerMachine[];
}

export function useLoggedInCustomer() {
  const [customer, setCustomer] = useState<LoggedInCustomer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkLoggedInCustomer = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session?.user) {
          setCustomer(null);
          setLoading(false);
          return;
        }

        // Check if user is a customer (has customer_users record)
        const { data: customerData, error: customerError } = await supabase
          .from('customer_users')
          .select(`
            id,
            user_id,
            first_name,
            last_name,
            email,
            client_id,
            clients (company_name)
          `)
          .eq('user_id', session.user.id)
          .eq('is_active', true)
          .maybeSingle();

        if (customerError || !customerData) {
          setCustomer(null);
          setLoading(false);
          return;
        }

        // Fetch machines from active contracts for this client
        const { data: contractMachines } = await supabase
          .from('contract_machines')
          .select(`
            machine:machines (
              id,
              brand,
              model,
              serial_number,
              machine_type
            ),
            contract:contracts!inner (
              client_id,
              status
            )
          `)
          .eq('contract.client_id', customerData.client_id)
          .eq('contract.status', 'active')
          .is('end_date', null);

        // Also fetch directly assigned machines
        const { data: directMachines } = await supabase
          .from('machines')
          .select('id, brand, model, serial_number, machine_type')
          .eq('client_id', customerData.client_id)
          .eq('status', 'attiva');

        // Combine and deduplicate machines
        const machinesMap = new Map<string, CustomerMachine>();
        
        // Add contract machines
        contractMachines?.forEach((cm: any) => {
          if (cm.machine) {
            machinesMap.set(cm.machine.id, {
              id: cm.machine.id,
              brand: cm.machine.brand,
              model: cm.machine.model,
              serial_number: cm.machine.serial_number,
              machine_type: cm.machine.machine_type,
            });
          }
        });

        // Add direct machines
        directMachines?.forEach((m: any) => {
          if (!machinesMap.has(m.id)) {
            machinesMap.set(m.id, {
              id: m.id,
              brand: m.brand,
              model: m.model,
              serial_number: m.serial_number,
              machine_type: m.machine_type,
            });
          }
        });

        setCustomer({
          id: customerData.id,
          userId: customerData.user_id,
          firstName: customerData.first_name,
          lastName: customerData.last_name,
          email: customerData.email,
          clientId: customerData.client_id,
          clientName: (customerData.clients as any)?.company_name || '',
          machines: Array.from(machinesMap.values()),
        });
      } catch (error) {
        console.error('Error checking logged in customer:', error);
        setCustomer(null);
      } finally {
        setLoading(false);
      }
    };

    checkLoggedInCustomer();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkLoggedInCustomer();
    });

    return () => subscription.unsubscribe();
  }, []);

  return { customer, loading };
}
