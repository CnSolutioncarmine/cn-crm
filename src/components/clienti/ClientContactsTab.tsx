import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useClientContacts, useDeleteClientContact, ClientContact } from "@/hooks/useClientContacts";
import { useCustomerUsers } from "@/hooks/useCustomerUsers";
import { ContactFormDialog } from "./ContactFormDialog";
import { Plus, Phone, Mail, Trash2, Edit, Star, UserPlus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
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

interface ClientContactsTabProps {
  clientId: string;
  onCreatePortalUser?: (contact: ClientContact) => void;
}

export const ClientContactsTab = ({ clientId, onCreatePortalUser }: ClientContactsTabProps) => {
  const { data: contacts, isLoading } = useClientContacts(clientId);
  const { data: portalUsers } = useCustomerUsers(clientId);
  const deleteContact = useDeleteClientContact();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ClientContact | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [contactToDelete, setContactToDelete] = useState<ClientContact | null>(null);

  const handleEdit = (contact: ClientContact) => {
    setEditingContact(contact);
    setDialogOpen(true);
  };

  const handleDelete = (contact: ClientContact) => {
    setContactToDelete(contact);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (contactToDelete) {
      deleteContact.mutate({ id: contactToDelete.id, clientId });
      setDeleteDialogOpen(false);
      setContactToDelete(null);
    }
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingContact(null);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Contatti ({contacts?.length || 0})</h3>
        <Button onClick={() => setDialogOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Aggiungi Contatto
        </Button>
      </div>

      {contacts && contacts.length > 0 ? (
        <div className="grid gap-4">
          {contacts.map((contact) => (
            <Card key={contact.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback>
                        {contact.first_name[0]}{contact.last_name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {contact.first_name} {contact.last_name}
                        </span>
                        {contact.is_primary && (
                          <Badge variant="secondary" className="gap-1">
                            <Star className="h-3 w-3" />
                            Principale
                          </Badge>
                        )}
                      </div>
                      {contact.role && (
                        <p className="text-sm text-muted-foreground">{contact.role}</p>
                      )}
                      {contact.department && (
                        <p className="text-xs text-muted-foreground">{contact.department}</p>
                      )}
                      <div className="flex gap-4 mt-2">
                        {contact.email && (
                          <a 
                            href={`mailto:${contact.email}`}
                            className="flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <Mail className="h-3 w-3" />
                            {contact.email}
                          </a>
                        )}
                        {contact.phone && (
                          <a 
                            href={`tel:${contact.phone}`}
                            className="flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {contact.phone}
                          </a>
                        )}
                        {contact.mobile && (
                          <a 
                            href={`tel:${contact.mobile}`}
                            className="flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {contact.mobile}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {onCreatePortalUser && contact.email && (
                      (() => {
                        const hasPortalUser = portalUsers?.some(u => u.email === contact.email);
                        return !hasPortalUser ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="ghost" size="icon" onClick={() => onCreatePortalUser(contact)}>
                                <UserPlus className="h-4 w-4 text-primary" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Crea utente portale</TooltipContent>
                          </Tooltip>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center justify-center w-9 h-9">
                                <Badge variant="outline" className="text-xs px-1.5">Portale</Badge>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>Utente portale già esistente</TooltipContent>
                          </Tooltip>
                        );
                      })()
                    )}
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(contact)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(contact)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
                {contact.notes && (
                  <p className="mt-3 text-sm text-muted-foreground border-t pt-2">
                    {contact.notes}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <p>Nessun contatto registrato per questo cliente.</p>
            <Button className="mt-4" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi il primo contatto
            </Button>
          </CardContent>
        </Card>
      )}

      <ContactFormDialog
        open={dialogOpen}
        onOpenChange={handleDialogClose}
        clientId={clientId}
        contact={editingContact}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo contatto?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per eliminare {contactToDelete?.first_name} {contactToDelete?.last_name}. 
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
