import { SignedImage } from "@/components/ui/SignedImage";
import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Camera, ImagePlus, Trash2, SplitSquareVertical } from "lucide-react";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO, isToday, subDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { syncTicketPhotoToMachine } from "@/lib/ticketPhotoSync";

interface TecnicoBeforeAfterReportProps {
  onBack: () => void;
}

export function TecnicoBeforeAfterReport({ onBack }: TecnicoBeforeAfterReportProps) {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions = [], isLoading } = useInterventionSessions(employee?.id);
  const queryClient = useQueryClient();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const beforeRef = useRef<HTMLInputElement>(null);
  const afterRef = useRef<HTMLInputElement>(null);

  const recentCompleted = sessions
    .filter(s => s.status === "completed" && s.ended_at)
    .filter(s => {
      const d = parseISO(s.ended_at!);
      return d >= subDays(new Date(), 7);
    })
    .slice(0, 10);

  // Load existing photos for selected session
  const { data: photos = [] } = useQuery({
    queryKey: ["before_after_photos", selectedSessionId],
    queryFn: async () => {
      if (!selectedSessionId) return [];
      const { data, error } = await supabase
        .from("photo_report_entries")
        .select("*")
        .eq("session_id", selectedSessionId)
        .in("step_label", ["before", "after"])
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedSessionId,
  });

  const uploadPhoto = useMutation({
    mutationFn: async ({ file, label }: { file: File; label: "before" | "after" }) => {
      if (!selectedSessionId || !employee?.id) throw new Error("Missing data");
      const ext = file.name.split(".").pop();
      const path = `${employee.id}/${selectedSessionId}/${label}_${Date.now()}.${ext}`;
      const { uploadAndGetSignedUrl } = await import("@/lib/storageSignedUrl");
      const signedUrl = await uploadAndGetSignedUrl("intervention-photos", path, file);

      const { error } = await supabase.from("photo_report_entries").insert([{
        session_id: selectedSessionId,
        step_label: label,
        step_index: label === "before" ? 0 : 1,
        photo_url: signedUrl,
        notes: notes || null,
      }]);
      if (error) throw error;

      // Mirror to ticket_photos -> MIF gallery, resolving ticket_id from session
      try {
        const { data: sess } = await supabase
          .from("intervention_sessions")
          .select("ticket_id")
          .eq("id", selectedSessionId)
          .maybeSingle();
        if (sess?.ticket_id) {
          await syncTicketPhotoToMachine({
            ticketId: sess.ticket_id,
            photoUrl: signedUrl,
            photoType: label,
            description: notes || undefined,
          });
        }
      } catch {}
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["before_after_photos", selectedSessionId] });
      toast.success("Foto caricata");
    },
    onError: () => toast.error("Errore upload foto"),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, label: "before" | "after") => {
    const file = e.target.files?.[0];
    if (file) uploadPhoto.mutate({ file, label });
    e.target.value = "";
  };

  const beforePhotos = photos.filter((p: any) => p.step_label === "before");
  const afterPhotos = photos.filter((p: any) => p.step_label === "after");

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
          <SplitSquareVertical className="h-5 w-5 text-primary" />
          <h1 className="font-semibold">Report Prima/Dopo</h1>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {!selectedSessionId ? (
            <>
              <p className="text-sm text-muted-foreground">Seleziona un intervento recente:</p>
              {isLoading ? (
                [1, 2, 3].map(i => <Skeleton key={i} className="h-16" />)
              ) : recentCompleted.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Camera className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>Nessun intervento recente</p>
                </div>
              ) : (
                recentCompleted.map(s => (
                  <Card key={s.id} className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setSelectedSessionId(s.id)}>
                    <CardContent className="py-3 px-4">
                      <p className="text-sm font-medium">{s.ticket?.subject || "Intervento"}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.ticket?.client?.company_name} · {format(parseISO(s.started_at), "dd MMM HH:mm", { locale: it })}
                      </p>
                    </CardContent>
                  </Card>
                ))
              )}
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setSelectedSessionId(null)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Cambia intervento
              </Button>

              {/* Side by side */}
              <div className="grid grid-cols-2 gap-3">
                {/* BEFORE */}
                <div>
                  <p className="text-sm font-semibold text-center mb-2 text-red-500">PRIMA</p>
                  {beforePhotos.map((p: any) => (
                    <SignedImage key={p.id} src={p.photo_url} alt="Before" className="w-full rounded-lg mb-2 border" />
                  ))}
                  <input ref={beforeRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange(e, "before")} />
                  <Button variant="outline" size="sm" className="w-full" onClick={() => beforeRef.current?.click()} disabled={uploadPhoto.isPending}>
                    <Camera className="h-4 w-4 mr-1" /> Foto Prima
                  </Button>
                </div>

                {/* AFTER */}
                <div>
                  <p className="text-sm font-semibold text-center mb-2 text-green-500">DOPO</p>
                  {afterPhotos.map((p: any) => (
                    <SignedImage key={p.id} src={p.photo_url} alt="After" className="w-full rounded-lg mb-2 border" />
                  ))}
                  <input ref={afterRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange(e, "after")} />
                  <Button variant="outline" size="sm" className="w-full" onClick={() => afterRef.current?.click()} disabled={uploadPhoto.isPending}>
                    <Camera className="h-4 w-4 mr-1" /> Foto Dopo
                  </Button>
                </div>
              </div>

              <div>
                <Input placeholder="Note sulla comparazione..." value={notes} onChange={e => setNotes(e.target.value)} />
              </div>

              {photos.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <ImagePlus className="h-10 w-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">Scatta foto prima e dopo l'intervento</p>
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
