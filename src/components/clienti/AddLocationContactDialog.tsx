import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Search, User, Star } from "lucide-react";
import { 
  useAssignContactToLocation, 
  useCreateClientContact,
  type ClientContact 
} from "@/hooks/useClientContacts";

interface AddLocationContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locationId: string;
  clientId: string;
  availableContacts: ClientContact[];
}

export const AddLocationContactDialog = ({
  open,
  onOpenChange,
  locationId,
  clientId,
  availableContacts
}: AddLocationContactDialogProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newContact, setNewContact] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    role: "",
  });

  const assignContact = useAssignContactToLocation();
  const createContact = useCreateClientContact();

  const filteredContacts = availableContacts.filter(c => 
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.role?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAssign = async (contactId: string) => {
    await assignContact.mutateAsync({ contactId, locationId, clientId });
    onOpenChange(false);
  };

  const handleCreateNew = async () => {
    if (!newContact.first_name || !newContact.last_name) return;
    
    await createContact.mutateAsync({
      client_id: clientId,
      first_name: newContact.first_name,
      last_name: newContact.last_name,
      email: newContact.email || undefined,
      phone: newContact.phone || undefined,
      role: newContact.role || undefined,
    });

    // Reset e chiudi
    setNewContact({ first_name: "", last_name: "", email: "", phone: "", role: "" });
    setShowNewForm(false);
    onOpenChange(false);
  };

  const handleClose = () => {
    setShowNewForm(false);
    setSearchQuery("");
    setNewContact({ first_name: "", last_name: "", email: "", phone: "", role: "" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Aggiungi Referente alla Sede</DialogTitle>
        </DialogHeader>

        {!showNewForm ? (
          <div className="space-y-4">
            {/* Ricerca */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cerca contatto..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Lista contatti disponibili */}
            {filteredContacts.length > 0 ? (
              <ScrollArea className="h-[200px]">
                <div className="space-y-1">
                  {filteredContacts.map(contact => (
                    <button
                      key={contact.id}
                      onClick={() => handleAssign(contact.id)}
                      className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-accent text-left transition-colors"
                    >
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="text-xs bg-primary/10 text-primary">
                          {contact.first_name[0]}{contact.last_name[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <p className="text-sm font-medium truncate">
                            {contact.first_name} {contact.last_name}
                          </p>
                          {contact.is_primary && (
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          )}
                        </div>
                        {contact.role && (
                          <p className="text-xs text-muted-foreground truncate">{contact.role}</p>
                        )}
                      </div>
                      {contact.location_id && (
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Altra sede
                        </Badge>
                      )}
                    </button>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                <User className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">
                  {searchQuery 
                    ? "Nessun contatto trovato" 
                    : "Nessun contatto disponibile"
                  }
                </p>
              </div>
            )}

            <Separator />

            {/* Crea nuovo */}
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => setShowNewForm(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              Crea Nuovo Referente
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="first_name">Nome *</Label>
                <Input
                  id="first_name"
                  value={newContact.first_name}
                  onChange={(e) => setNewContact(prev => ({ ...prev, first_name: e.target.value }))}
                  placeholder="Mario"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Cognome *</Label>
                <Input
                  id="last_name"
                  value={newContact.last_name}
                  onChange={(e) => setNewContact(prev => ({ ...prev, last_name: e.target.value }))}
                  placeholder="Rossi"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Ruolo</Label>
              <Input
                id="role"
                value={newContact.role}
                onChange={(e) => setNewContact(prev => ({ ...prev, role: e.target.value }))}
                placeholder="Responsabile Tecnico"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={newContact.email}
                onChange={(e) => setNewContact(prev => ({ ...prev, email: e.target.value }))}
                placeholder="mario.rossi@azienda.it"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telefono</Label>
              <Input
                id="phone"
                value={newContact.phone}
                onChange={(e) => setNewContact(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+39 02 1234567"
              />
            </div>

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowNewForm(false)}
              >
                Indietro
              </Button>
              <Button 
                className="flex-1"
                onClick={handleCreateNew}
                disabled={!newContact.first_name || !newContact.last_name || createContact.isPending}
              >
                Crea e Assegna
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
