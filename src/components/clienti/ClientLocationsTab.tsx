import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Plus, Building2 } from "lucide-react";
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
import { 
  useClientLocations, 
  useDeleteClientLocation,
  type ClientLocation 
} from "@/hooks/useClientLocations";
import { ClientLocationCard } from "./ClientLocationCard";
import { ClientLocationFormDialog } from "./ClientLocationFormDialog";

interface ClientLocationsTabProps {
  clientId: string;
}

export const ClientLocationsTab = ({ clientId }: ClientLocationsTabProps) => {
  const { data: locations = [], isLoading } = useClientLocations(clientId);
  const deleteLocation = useDeleteClientLocation();
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<ClientLocation | null>(null);
  const [deletingLocationId, setDeletingLocationId] = useState<string | null>(null);

  const handleEdit = (location: ClientLocation) => {
    setEditingLocation(location);
    setIsFormOpen(true);
  };

  const handleDelete = async () => {
    if (deletingLocationId) {
      await deleteLocation.mutateAsync({ id: deletingLocationId, clientId });
      setDeletingLocationId(null);
    }
  };

  const handleOpenForm = () => {
    setEditingLocation(null);
    setIsFormOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">Sedi</h3>
          <p className="text-sm text-muted-foreground">
            Gestisci le sedi del cliente ({locations.length} {locations.length === 1 ? "sede" : "sedi"})
          </p>
        </div>
        <Button onClick={handleOpenForm}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Sede
        </Button>
      </div>

      {/* Grid sedi */}
      {locations.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
              <Building2 className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <h4 className="font-medium text-foreground mb-1">Nessuna sede registrata</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Aggiungi la prima sede per questo cliente
            </p>
            <Button variant="outline" onClick={handleOpenForm}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi sede
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {locations.map((location) => (
            <ClientLocationCard
              key={location.id}
              location={location}
              clientId={clientId}
              onEdit={() => handleEdit(location)}
              onDelete={() => setDeletingLocationId(location.id)}
            />
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <ClientLocationFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        clientId={clientId}
        location={editingLocation}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingLocationId} onOpenChange={() => setDeletingLocationId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa sede?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La sede verrà rimossa definitivamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
