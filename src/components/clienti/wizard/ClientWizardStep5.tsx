import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, User, Trash2, Edit, Star, Mail, Phone } from "lucide-react";
import type { WizardContact, WizardLocation } from "./types";

interface Step5Props {
  contacts: WizardContact[];
  locations: WizardLocation[];
  onChange: (contacts: WizardContact[]) => void;
}

const emptyContact: WizardContact = {
  first_name: "",
  last_name: "",
  is_primary: false,
};

export const ClientWizardStep5 = ({ contacts, locations, onChange }: Step5Props) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [currentContact, setCurrentContact] = useState<WizardContact>(emptyContact);

  const handleAdd = () => {
    setEditingIndex(null);
    setCurrentContact({ ...emptyContact, is_primary: contacts.length === 0 });
    setIsDialogOpen(true);
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setCurrentContact({ ...contacts[index] });
    setIsDialogOpen(true);
  };

  const handleDelete = (index: number) => {
    const updated = contacts.filter((_, i) => i !== index);
    if (contacts[index].is_primary && updated.length > 0) {
      updated[0].is_primary = true;
    }
    onChange(updated);
  };

  const handleSave = () => {
    if (!currentContact.first_name || !currentContact.last_name) return;
    
    let updated = [...contacts];
    
    if (currentContact.is_primary) {
      updated = updated.map(c => ({ ...c, is_primary: false }));
    }
    
    if (editingIndex !== null) {
      updated[editingIndex] = currentContact;
    } else {
      updated.push(currentContact);
    }
    
    onChange(updated);
    setIsDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold mb-1">Contatti</h3>
          <p className="text-sm text-muted-foreground">
            Aggiungi i referenti dell'azienda (opzionale)
          </p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-2" />
          Aggiungi Contatto
        </Button>
      </div>

      {contacts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <User className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              Nessun contatto aggiunto. Puoi aggiungerne dopo la creazione del cliente.
            </p>
            <Button variant="outline" onClick={handleAdd}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi il primo contatto
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {contacts.map((contact, index) => (
            <Card key={index} className={contact.is_primary ? "border-primary/50 bg-primary/5" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${contact.is_primary ? "bg-primary/20" : "bg-muted"}`}>
                      <span className={`text-xs font-medium ${contact.is_primary ? "text-primary" : "text-muted-foreground"}`}>
                        {contact.first_name[0]}{contact.last_name[0]}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-sm flex items-center gap-1">
                        {contact.first_name} {contact.last_name}
                        {contact.is_primary && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                      </p>
                      {contact.role && (
                        <p className="text-xs text-muted-foreground">{contact.role}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(index)}>
                      <Edit className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(index)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
                <div className="flex gap-2 mt-2 text-xs text-muted-foreground">
                  {contact.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {contact.email}
                    </span>
                  )}
                  {contact.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {contact.phone}
                    </span>
                  )}
                </div>
                {contact.locationIndex !== undefined && locations[contact.locationIndex] && (
                  <Badge variant="outline" className="text-[10px] mt-2">
                    {locations[contact.locationIndex].location_name || "Sede"}
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Form */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingIndex !== null ? "Modifica Contatto" : "Nuovo Contatto"}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input
                  value={currentContact.first_name}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, first_name: e.target.value }))}
                  placeholder="Mario"
                />
              </div>
              <div className="space-y-2">
                <Label>Cognome *</Label>
                <Input
                  value={currentContact.last_name}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, last_name: e.target.value }))}
                  placeholder="Rossi"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Ruolo</Label>
                <Input
                  value={currentContact.role || ""}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, role: e.target.value }))}
                  placeholder="Responsabile Tecnico"
                />
              </div>
              <div className="space-y-2">
                <Label>Reparto</Label>
                <Input
                  value={currentContact.department || ""}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, department: e.target.value }))}
                  placeholder="IT"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={currentContact.email || ""}
                onChange={(e) => setCurrentContact(prev => ({ ...prev, email: e.target.value }))}
                placeholder="mario.rossi@azienda.it"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Telefono</Label>
                <Input
                  value={currentContact.phone || ""}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="+39 02 1234567"
                />
              </div>
              <div className="space-y-2">
                <Label>Cellulare</Label>
                <Input
                  value={currentContact.mobile || ""}
                  onChange={(e) => setCurrentContact(prev => ({ ...prev, mobile: e.target.value }))}
                  placeholder="+39 333 1234567"
                />
              </div>
            </div>

            {locations.length > 0 && (
              <div className="space-y-2">
                <Label>Sede Associata</Label>
                <Select 
                  value={currentContact.locationIndex !== undefined ? currentContact.locationIndex.toString() : "__none__"} 
                  onValueChange={(v) => setCurrentContact(prev => ({ ...prev, locationIndex: v && v !== "__none__" ? parseInt(v) : undefined }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Nessuna sede" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nessuna sede</SelectItem>
                    {locations.map((loc, i) => (
                      <SelectItem key={i} value={i.toString()}>
                        {loc.location_name || `Sede ${i + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t">
              <Label>Contatto Principale</Label>
              <Switch
                checked={currentContact.is_primary}
                onCheckedChange={(v) => setCurrentContact(prev => ({ ...prev, is_primary: v }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleSave} disabled={!currentContact.first_name || !currentContact.last_name}>
              Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
