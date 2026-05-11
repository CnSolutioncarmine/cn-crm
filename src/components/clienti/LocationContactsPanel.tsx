import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { UserPlus, X, Phone, Mail, Star } from "lucide-react";
import { 
  useLocationContacts, 
  useRemoveContactFromLocation,
  useClientContacts 
} from "@/hooks/useClientContacts";
import { AddLocationContactDialog } from "./AddLocationContactDialog";

interface LocationContactsPanelProps {
  locationId: string;
  clientId: string;
}

export const LocationContactsPanel = ({ locationId, clientId }: LocationContactsPanelProps) => {
  const { data: contacts = [] } = useLocationContacts(locationId);
  const { data: allContacts = [] } = useClientContacts(clientId);
  const removeFromLocation = useRemoveContactFromLocation();
  const [showAddDialog, setShowAddDialog] = useState(false);

  // Contatti disponibili (non ancora associati a questa sede)
  const availableContacts = allContacts.filter(c => 
    !c.location_id || c.location_id !== locationId
  );

  const handleRemove = (contactId: string) => {
    removeFromLocation.mutate({ contactId, locationId, clientId });
  };

  return (
    <div className="pt-3 border-t mt-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-muted-foreground">
          Referenti ({contacts.length})
        </span>
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-6 w-6 p-0"
          onClick={() => setShowAddDialog(true)}
        >
          <UserPlus className="w-3 h-3" />
        </Button>
      </div>

      {contacts.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">
          Nessun referente assegnato
        </p>
      ) : (
        <div className="space-y-1.5">
          {contacts.map(contact => (
            <div 
              key={contact.id} 
              className="flex items-center justify-between p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                    {contact.first_name[0]}{contact.last_name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-medium truncate">
                      {contact.first_name} {contact.last_name}
                    </p>
                    {contact.is_primary && (
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                    )}
                  </div>
                  {contact.role && (
                    <p className="text-[10px] text-muted-foreground truncate">{contact.role}</p>
                  )}
                  <div className="flex items-center gap-2 mt-0.5">
                    {contact.email && (
                      <a 
                        href={`mailto:${contact.email}`}
                        className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Mail className="w-2.5 h-2.5" />
                      </a>
                    )}
                    {(contact.phone || contact.mobile) && (
                      <a 
                        href={`tel:${contact.mobile || contact.phone}`}
                        className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="sm"
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(contact.id);
                }}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <AddLocationContactDialog 
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        locationId={locationId}
        clientId={clientId}
        availableContacts={availableContacts}
      />
    </div>
  );
};
