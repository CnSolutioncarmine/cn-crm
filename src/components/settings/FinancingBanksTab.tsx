import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  useFinancingBanks, 
  useCreateFinancingBank, 
  useUpdateFinancingBank,
  FinancingBank 
} from "@/hooks/useFinancingBanks";
import { 
  Landmark, 
  Plus, 
  Pencil, 
  Trash2, 
  Loader2,
  X,
  Save,
  Mail,
  Phone,
  FileText,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface BankFormData {
  name: string;
  code: string;
  contact_email: string;
  contact_phone: string;
  notes: string;
}

const emptyFormData: BankFormData = {
  name: "",
  code: "",
  contact_email: "",
  contact_phone: "",
  notes: "",
};

export function FinancingBanksTab() {
  const { data: banks = [], isLoading } = useFinancingBanks();
  const createBank = useCreateFinancingBank();
  const updateBank = useUpdateFinancingBank();
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<FinancingBank | null>(null);
  const [deletingBank, setDeletingBank] = useState<FinancingBank | null>(null);
  const [formData, setFormData] = useState<BankFormData>(emptyFormData);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenCreate = () => {
    setEditingBank(null);
    setFormData(emptyFormData);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (bank: FinancingBank) => {
    setEditingBank(bank);
    setFormData({
      name: bank.name || "",
      code: bank.code || "",
      contact_email: bank.contact_email || "",
      contact_phone: bank.contact_phone || "",
      notes: bank.notes || "",
    });
    setIsDialogOpen(true);
  };

  const handleOpenDelete = (bank: FinancingBank) => {
    setDeletingBank(bank);
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingBank(null);
    setFormData(emptyFormData);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Il nome della banca è obbligatorio");
      return;
    }

    if (editingBank) {
      await updateBank.mutateAsync({
        id: editingBank.id,
        ...formData,
      });
    } else {
      await createBank.mutateAsync(formData);
    }
    handleCloseDialog();
  };

  const handleDelete = async () => {
    if (!deletingBank) return;
    
    setIsDeleting(true);
    try {
      const { error } = await (supabase
        .from("financing_banks" as any)
        .update({ is_active: false })
        .eq("id", deletingBank.id) as any);
      
      if (error) throw error;
      
      queryClient.invalidateQueries({ queryKey: ["financing-banks"] });
      toast.success("Banca eliminata");
      setIsDeleteDialogOpen(false);
      setDeletingBank(null);
    } catch (error: any) {
      toast.error("Errore nell'eliminazione: " + error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Landmark className="w-5 h-5" />
              Banche Finanziatrici
            </CardTitle>
            <CardDescription>
              Gestisci le banche per i contratti di noleggio finanziato
            </CardDescription>
          </div>
          <Button onClick={handleOpenCreate} size="sm">
            <Plus className="w-4 h-4 mr-2" />
            Nuova Banca
          </Button>
        </CardHeader>
        <CardContent>
          {banks.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Landmark className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Nessuna banca finanziatrice configurata</p>
              <p className="text-sm mt-1">
                Aggiungi la prima banca per poterla associare ai contratti di noleggio finanziato
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Codice</TableHead>
                    <TableHead className="hidden md:table-cell">Email</TableHead>
                    <TableHead className="hidden md:table-cell">Telefono</TableHead>
                    <TableHead className="text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {banks.map((bank) => (
                    <TableRow key={bank.id}>
                      <TableCell className="font-medium">{bank.name}</TableCell>
                      <TableCell>{bank.code || "-"}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {bank.contact_email || "-"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {bank.contact_phone || "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEdit(bank)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenDelete(bank)}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Crea/Modifica */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Landmark className="w-5 h-5" />
              {editingBank ? "Modifica Banca" : "Nuova Banca Finanziatrice"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="name">Nome Banca *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Es. De Lage Landen, Grenke, BNP Paribas..."
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="code">Codice/Sigla</Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="Es. DLL, GRK..."
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email Contatto
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                placeholder="contatto@banca.it"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="phone" className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Telefono Contatto
              </Label>
              <Input
                id="phone"
                value={formData.contact_phone}
                onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                placeholder="+39 02 0000000"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="notes" className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Note
              </Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Note aggiuntive..."
                className="mt-1"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={handleCloseDialog}>
              <X className="w-4 h-4 mr-2" />
              Annulla
            </Button>
            <Button 
              onClick={handleSave}
              disabled={createBank.isPending || updateBank.isPending}
            >
              {(createBank.isPending || updateBank.isPending) ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {editingBank ? "Salva" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Conferma Eliminazione */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare la banca "{deletingBank?.name}"?
              <br />
              Questa azione non elimina i dati associati ai contratti esistenti.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
