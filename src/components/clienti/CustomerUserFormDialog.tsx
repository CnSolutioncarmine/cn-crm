import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateCustomerUser } from "@/hooks/useCustomerUsers";
import { useClientContacts } from "@/hooks/useClientContacts";
import { Loader2, UserPlus } from "lucide-react";

export interface CustomerUserPrefill {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
}

interface CustomerUserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  prefill?: CustomerUserPrefill | null;
}

export function CustomerUserFormDialog({ 
  open, 
  onOpenChange, 
  clientId,
  prefill,
}: CustomerUserFormDialogProps) {
  const createUser = useCreateCustomerUser();
  const { data: contacts } = useClientContacts(clientId);
  
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    password: "",
    is_primary_contact: false,
  });

  // Apply prefill when dialog opens or prefill changes
  useEffect(() => {
    if (open && prefill) {
      setFormData(prev => ({
        ...prev,
        first_name: prefill.first_name || "",
        last_name: prefill.last_name || "",
        email: prefill.email || "",
        phone: prefill.phone || "",
      }));
    } else if (open && !prefill) {
      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        password: "",
        is_primary_contact: false,
      });
    }
  }, [open, prefill]);

  const handleContactSelect = (contactId: string) => {
    if (contactId === "__none__") return;
    const contact = contacts?.find(c => c.id === contactId);
    if (contact) {
      setFormData(prev => ({
        ...prev,
        first_name: contact.first_name,
        last_name: contact.last_name,
        email: contact.email || "",
        phone: contact.phone || contact.mobile || "",
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await createUser.mutateAsync({
      client_id: clientId,
      first_name: formData.first_name,
      last_name: formData.last_name,
      email: formData.email,
      phone: formData.phone || undefined,
      password: formData.password,
      is_primary_contact: formData.is_primary_contact,
    });

    setFormData({
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      password: "",
      is_primary_contact: false,
    });
    
    onOpenChange(false);
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
    let password = "";
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData(prev => ({ ...prev, password }));
  };

  // Only show contacts that have an email (required for auth)
  const eligibleContacts = contacts?.filter(c => c.email) || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Nuovo Utente Cliente
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Contact selector for pre-fill */}
          {!prefill && eligibleContacts.length > 0 && (
            <div>
              <Label>Compila da contatto esistente</Label>
              <Select onValueChange={handleContactSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona un contatto..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">-- Inserisci manualmente --</SelectItem>
                  {eligibleContacts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.first_name} {c.last_name} ({c.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                Seleziona per compilare automaticamente i dati
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="first_name">Nome *</Label>
              <Input
                id="first_name"
                value={formData.first_name}
                onChange={(e) => setFormData(prev => ({ ...prev, first_name: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="last_name">Cognome *</Label>
              <Input
                id="last_name"
                value={formData.last_name}
                onChange={(e) => setFormData(prev => ({ ...prev, last_name: e.target.value }))}
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              required
            />
          </div>

          <div>
            <Label htmlFor="phone">Telefono</Label>
            <Input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="password">Password *</Label>
            <div className="flex gap-2">
              <Input
                id="password"
                type="text"
                value={formData.password}
                onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                required
                minLength={8}
              />
              <Button type="button" variant="outline" onClick={generatePassword}>
                Genera
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Minimo 8 caratteri. L'utente potrà cambiare la password dopo il login.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="is_primary" className="text-sm">
              Contatto principale
            </Label>
            <Switch
              id="is_primary"
              checked={formData.is_primary_contact}
              onCheckedChange={(checked) => 
                setFormData(prev => ({ ...prev, is_primary_contact: checked }))
              }
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={createUser.isPending}>
              {createUser.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crea Utente
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
