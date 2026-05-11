import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PaymentResult {
  success: boolean;
  url?: string;
  sessionId?: string;
  paymentId?: string;
  error?: string;
}

interface CreateCheckoutParams {
  amount: number;
  currency?: string;
  description?: string;
  customerEmail?: string;
  customerName?: string;
  ticketSubject?: string;
  machineSerial?: string;
  companyId?: string;
  clientId?: string;
}

export function useTicketPayment() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'pending' | 'paid' | 'cancelled'>('idle');

  const createCheckout = useCallback(async (params: CreateCheckoutParams): Promise<PaymentResult> => {
    setIsProcessing(true);
    setPaymentStatus('pending');

    try {
      const { data, error } = await supabase.functions.invoke('create-ticket-checkout', {
        body: params
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      return {
        success: true,
        url: data.url,
        sessionId: data.sessionId,
        paymentId: data.paymentId
      };
    } catch (error) {
      console.error('Error creating checkout:', error);
      const errorMessage = error instanceof Error ? error.message : 'Errore durante la creazione del pagamento';
      toast.error(errorMessage);
      setPaymentStatus('idle');
      return { success: false, error: errorMessage };
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const verifyPayment = useCallback(async (sessionId: string): Promise<{ paid: boolean; status: string }> => {
    try {
      const { data, error } = await supabase.functions.invoke('verify-payment', {
        body: { sessionId }
      });

      if (error) throw error;

      if (data.paid) {
        setPaymentStatus('paid');
        toast.success('Pagamento completato con successo!');
      }

      return { paid: data.paid, status: data.status };
    } catch (error) {
      console.error('Error verifying payment:', error);
      return { paid: false, status: 'error' };
    }
  }, []);

  const openCheckout = useCallback(async (params: CreateCheckoutParams) => {
    const result = await createCheckout(params);
    
    if (result.success && result.url) {
      // Open checkout in new tab
      window.open(result.url, '_blank');
      return result;
    }
    
    return result;
  }, [createCheckout]);

  const reset = useCallback(() => {
    setPaymentStatus('idle');
    setIsProcessing(false);
  }, []);

  return {
    isProcessing,
    paymentStatus,
    createCheckout,
    verifyPayment,
    openCheckout,
    reset
  };
}
