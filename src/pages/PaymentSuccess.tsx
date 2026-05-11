import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, Loader2, XCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [paymentDetails, setPaymentDetails] = useState<{
    amount?: number;
    referenceType?: string;
    referenceId?: string;
  } | null>(null);

  const sessionId = searchParams.get('session_id');
  const ref = searchParams.get('ref');
  const id = searchParams.get('id');

  useEffect(() => {
    async function verifyPayment() {
      if (!sessionId) {
        setStatus('error');
        return;
      }

      try {
        const { data, error } = await supabase.functions.invoke('verify-payment', {
          body: { sessionId }
        });

        if (error) throw error;

        if (data.paid) {
          setStatus('success');
          setPaymentDetails({
            amount: data.amount,
            referenceType: data.referenceType || ref || undefined,
            referenceId: data.referenceId || id || undefined
          });
        } else {
          setStatus('error');
        }
      } catch (error) {
        console.error('Error verifying payment:', error);
        setStatus('error');
      }
    }

    verifyPayment();
  }, [sessionId, ref, id]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR'
    }).format(value);
  };

  const getReferenceLabel = (type?: string) => {
    switch (type) {
      case 'invoice': return 'Fattura';
      case 'ticket': return 'Intervento';
      case 'quote': return 'Preventivo';
      default: return 'Pagamento';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {status === 'loading' && (
            <>
              <Loader2 className="h-16 w-16 animate-spin text-primary mx-auto mb-4" />
              <CardTitle>Verifica pagamento...</CardTitle>
              <CardDescription>Stiamo verificando il tuo pagamento</CardDescription>
            </>
          )}
          {status === 'success' && (
            <>
              <CheckCircle className="h-16 w-16 text-primary mx-auto mb-4" />
              <CardTitle className="text-primary">Pagamento Completato!</CardTitle>
              <CardDescription>
                Grazie per il tuo pagamento. Riceverai una conferma via email.
              </CardDescription>
            </>
          )}
          {status === 'error' && (
            <>
              <XCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
              <CardTitle className="text-destructive">Pagamento non completato</CardTitle>
              <CardDescription>
                Non siamo riusciti a verificare il pagamento. Se hai completato il pagamento,
                contatta l'assistenza.
              </CardDescription>
            </>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {status === 'success' && paymentDetails && (
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tipo:</span>
                <span className="font-medium">{getReferenceLabel(paymentDetails.referenceType)}</span>
              </div>
              {paymentDetails.amount && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Importo:</span>
                  <span className="font-bold text-lg">{formatCurrency(paymentDetails.amount)}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            {paymentDetails?.referenceType === 'ticket' && (
              <Button onClick={() => navigate('/customer-support')} className="w-full">
                Torna all'assistenza
              </Button>
            )}
            <Button 
              variant="outline" 
              onClick={() => navigate('/')}
              className="w-full"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Torna alla home
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
