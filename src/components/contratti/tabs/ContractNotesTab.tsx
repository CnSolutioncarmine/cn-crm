import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Contract, useUpdateContract } from "@/hooks/useContracts";
import { toast } from "sonner";
import { Save, FileText } from "lucide-react";

interface ContractNotesTabProps {
  contract: Contract;
}

export function ContractNotesTab({ contract }: ContractNotesTabProps) {
  const updateContract = useUpdateContract();

  const [formData, setFormData] = useState({
    billing_notes: (contract as any).billing_notes || "",
    annotation_1: (contract as any).annotation_1 || "",
    annotation_2: (contract as any).annotation_2 || "",
    annotation_3: (contract as any).annotation_3 || "",
    notes: contract.notes || "",
  });

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        ...formData,
      });
      toast.success("Annotazioni salvate con successo");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Annotazioni Contratto</h3>
        <Button onClick={handleSave} disabled={updateContract.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Note di Fatturazione */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Note di Fatturazione
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.billing_notes}
              onChange={(e) => handleChange("billing_notes", e.target.value)}
              placeholder="Note che verranno riportate in fattura..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground mt-2">
              Queste note verranno stampate nelle fatture generate per questo contratto
            </p>
          </CardContent>
        </Card>

        {/* Annotazioni 1 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Annotazioni 1</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.annotation_1}
              onChange={(e) => handleChange("annotation_1", e.target.value)}
              placeholder="Annotazioni libere..."
              rows={6}
            />
          </CardContent>
        </Card>

        {/* Annotazioni 2 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Annotazioni 2</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.annotation_2}
              onChange={(e) => handleChange("annotation_2", e.target.value)}
              placeholder="Annotazioni libere..."
              rows={6}
            />
          </CardContent>
        </Card>

        {/* Annotazioni 3 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Annotazioni 3</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.annotation_3}
              onChange={(e) => handleChange("annotation_3", e.target.value)}
              placeholder="Annotazioni libere..."
              rows={6}
            />
          </CardContent>
        </Card>

        {/* Note Generali */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Note Generali</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={formData.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              placeholder="Note interne sul contratto..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground mt-2">
              Note interne visibili solo agli operatori, non stampate in fattura
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
