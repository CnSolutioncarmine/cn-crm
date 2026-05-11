import { AppLayout } from '@/components/layout/AppLayout';
import QuoteServicesSettings from '@/components/preventivi/QuoteServicesSettings';

export default function ServiziVendita() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Servizi Inclusi</h1>
        <p className="text-muted-foreground">
          Gestione servizi inclusi per commissioni e preventivi di noleggio e vendita
        </p>
      </div>
      <QuoteServicesSettings />
    </div>
  );
}
