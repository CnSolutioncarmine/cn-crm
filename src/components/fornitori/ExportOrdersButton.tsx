import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { exportToCSV, exportToExcel } from "@/utils/exportUtils";
import { format } from "date-fns";
import { toast } from "sonner";

interface PurchaseOrder {
  id: string;
  order_number: string;
  order_date: string;
  status: string;
  total_amount: number | null;
  expected_delivery_date: string | null;
  supplier?: { name: string } | null;
}

interface ExportOrdersButtonProps {
  orders: PurchaseOrder[];
}

const statusLabels: Record<string, string> = {
  draft: 'Bozza',
  sent: 'Inviato',
  confirmed: 'Confermato',
  partial: 'Parziale',
  received: 'Ricevuto',
  cancelled: 'Annullato',
};

export function ExportOrdersButton({ orders }: ExportOrdersButtonProps) {
  const prepareData = () => {
    return orders.map(o => ({
      'Numero Ordine': o.order_number,
      'Fornitore': o.supplier?.name || '-',
      'Data Ordine': format(new Date(o.order_date), 'dd/MM/yyyy'),
      'Consegna Prevista': o.expected_delivery_date 
        ? format(new Date(o.expected_delivery_date), 'dd/MM/yyyy') 
        : '-',
      'Stato': statusLabels[o.status] || o.status,
      'Totale (€)': o.total_amount?.toFixed(2) || '0.00',
    }));
  };

  const handleExportCSV = () => {
    const data = prepareData();
    exportToCSV(data, `ordini_acquisto_${format(new Date(), 'yyyyMMdd')}`);
    toast.success('Esportazione CSV completata');
  };

  const handleExportExcel = () => {
    const data = prepareData();
    exportToExcel(data, `ordini_acquisto_${format(new Date(), 'yyyyMMdd')}`, 'Ordini');
    toast.success('Esportazione Excel completata');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4 mr-2" />
          Esporta
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={handleExportCSV}>
          Esporta CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportExcel}>
          Esporta Excel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
