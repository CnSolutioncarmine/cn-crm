import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useClientInteractions, useDeleteClientInteraction, InteractionType } from "@/hooks/useClientInteractions";
import { InteractionFormDialog } from "./InteractionFormDialog";
import { Plus, Phone, Mail, Calendar, FileText, MapPin, Trash2, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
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

interface ClientTimelineTabProps {
  clientId: string;
}

const interactionConfig: Record<InteractionType, { icon: React.ReactNode; label: string; color: string }> = {
  call: { icon: <Phone className="h-4 w-4" />, label: "Chiamata", color: "bg-blue-500" },
  email: { icon: <Mail className="h-4 w-4" />, label: "Email", color: "bg-green-500" },
  meeting: { icon: <Calendar className="h-4 w-4" />, label: "Meeting", color: "bg-purple-500" },
  note: { icon: <FileText className="h-4 w-4" />, label: "Nota", color: "bg-yellow-500" },
  visit: { icon: <MapPin className="h-4 w-4" />, label: "Visita", color: "bg-red-500" },
};

export const ClientTimelineTab = ({ clientId }: ClientTimelineTabProps) => {
  const { data: interactions, isLoading } = useClientInteractions(clientId);
  const deleteInteraction = useDeleteClientInteraction();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<InteractionType>("call");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [interactionToDelete, setInteractionToDelete] = useState<string | null>(null);

  const handleQuickLog = (type: InteractionType) => {
    setSelectedType(type);
    setDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setInteractionToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (interactionToDelete) {
      deleteInteraction.mutate({ id: interactionToDelete, clientId });
      setDeleteDialogOpen(false);
      setInteractionToDelete(null);
    }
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
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h3 className="text-lg font-semibold">Timeline Interazioni</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(interactionConfig).map(([type, config]) => (
            <Button
              key={type}
              variant="outline"
              size="sm"
              onClick={() => handleQuickLog(type as InteractionType)}
              className="gap-1"
            >
              {config.icon}
              {config.label}
            </Button>
          ))}
        </div>
      </div>

      {interactions && interactions.length > 0 ? (
        <div className="relative">
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border" />
          <div className="space-y-4">
            {interactions.map((interaction) => {
              const config = interactionConfig[interaction.interaction_type as InteractionType];
              return (
                <div key={interaction.id} className="relative pl-14">
                  <div className={`absolute left-4 w-5 h-5 rounded-full ${config.color} flex items-center justify-center text-white`}>
                    {config.icon}
                  </div>
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="secondary">{config.label}</Badge>
                            {interaction.client_contacts && (
                              <span className="text-sm text-muted-foreground">
                                con {interaction.client_contacts.first_name} {interaction.client_contacts.last_name}
                              </span>
                            )}
                          </div>
                          <h4 className="font-medium">{interaction.subject}</h4>
                          {interaction.description && (
                            <p className="text-sm text-muted-foreground mt-1">
                              {interaction.description}
                            </p>
                          )}
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDistanceToNow(new Date(interaction.created_at), { addSuffix: true, locale: it })}
                            </span>
                            {interaction.duration_minutes && (
                              <span>Durata: {interaction.duration_minutes} min</span>
                            )}
                            {interaction.outcome && (
                              <Badge variant="outline">{interaction.outcome}</Badge>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(interaction.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <p>Nessuna interazione registrata per questo cliente.</p>
            <p className="text-sm mt-2">Usa i pulsanti sopra per registrare una nuova interazione.</p>
          </CardContent>
        </Card>
      )}

      <InteractionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        clientId={clientId}
        defaultType={selectedType}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa interazione?</AlertDialogTitle>
            <AlertDialogDescription>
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
