import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Gift } from "lucide-react";

interface Props {
  checked: boolean;
  onChange: (value: boolean) => void;
}

/**
 * Toggle riusabile per marcare un contratto come OMAGGIO.
 * Quando attivo il canone viene azzerato e mostrato come "OMAGGIO" in tutte le viste e nel PDF.
 */
export function GiftToggleCard({ checked, onChange }: Props) {
  return (
    <Card className={checked ? "border-green-500/30 bg-green-500/5" : ""}>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="contract_is_gift" className="flex items-center gap-2 cursor-pointer">
            <Gift className="h-4 w-4 text-green-600" />
            Contratto Omaggio
          </Label>
          <Switch
            id="contract_is_gift"
            checked={checked}
            onCheckedChange={onChange}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {checked
            ? "Questo contratto è registrato come OMAGGIO: il canone è azzerato e nessun importo verrà addebitato al cliente."
            : "Attiva per concedere il contratto a titolo gratuito (canone azzerato)."}
        </p>
      </CardContent>
    </Card>
  );
}