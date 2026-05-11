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

interface StockMovement {
  id: string;
  movement_type: string;
  quantity: number;
  notes: string | null;
  created_at: string;
  warehouse?: { name: string } | null;
  consumable?: { name: string; sku: string } | null;
}

interface ExportMovementsButtonProps {
  movements: StockMovement[];
}

export function ExportMovementsButton({ movements }: ExportMovementsButtonProps) {
  const prepareData = () => {
    return movements.map(m => ({
      'Data': format(new Date(m.created_at), 'dd/MM/yyyy HH:mm'),
      'Tipo': m.movement_type === 'in' ? 'Carico' : 
              m.movement_type === 'out' ? 'Scarico' :
              m.movement_type === 'transfer' ? 'Trasferimento' : 'Consumo',
      'Magazzino': m.warehouse?.name || '-',
      'Articolo': m.consumable?.name || '-',
      'SKU': m.consumable?.sku || '-',
      'Quantità': m.quantity,
      'Note': m.notes || '',
    }));
  };

  const handleExportCSV = () => {
    const data = prepareData();
    exportToCSV(data, `movimenti_${format(new Date(), 'yyyyMMdd')}`);
    toast.success('Esportazione CSV completata');
  };

  const handleExportExcel = () => {
    const data = prepareData();
    exportToExcel(data, `movimenti_${format(new Date(), 'yyyyMMdd')}`, 'Movimenti');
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
