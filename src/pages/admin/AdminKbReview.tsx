import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Check, X, ExternalLink, Brain } from "lucide-react";

export default function AdminKbReview() {
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: ["kb-pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_learned_solutions")
        .select("*, source_ticket:tickets!ai_learned_solutions_source_ticket_id_fkey(ticket_number, subject)")
        .eq("review_status", "pending_review")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, status, patch }: { id: string; status: "approved" | "rejected"; patch?: any }) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("ai_learned_solutions").update({
        ...(patch || {}),
        review_status: status,
        is_verified: status === "approved",
        reviewed_by: u.user?.id,
        reviewed_at: new Date().toISOString(),
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      toast.success(vars.status === "approved" ? "Soluzione approvata" : "Soluzione scartata");
      qc.invalidateQueries({ queryKey: ["kb-pending"] });
      setEditingId(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="container mx-auto p-4 space-y-4 max-w-5xl">
      <div className="flex items-center gap-2">
        <Brain className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Knowledge Base — Revisione AI</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Soluzioni estratte automaticamente dall'AI alla chiusura dei ticket. Approva per renderle disponibili nei suggerimenti.
      </p>

      {isLoading && <p>Caricamento…</p>}
      {data?.length === 0 && (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Nessuna soluzione in attesa di revisione.</CardContent></Card>
      )}

      {data?.map((s: any) => {
        const isEditing = editingId === s.id;
        return (
          <Card key={s.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{s.machine_brand} {s.machine_model}</CardTitle>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="secondary">Confidence {Math.round((s.confidence_score || 0) * 100)}%</Badge>
                    {s.source_ticket && (
                      <Badge variant="outline" className="gap-1">
                        <ExternalLink className="h-3 w-3" /> {s.source_ticket.ticket_number}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {isEditing ? (
                <>
                  <Textarea value={draft.problem_description ?? s.problem_description}
                    onChange={e => setDraft({ ...draft, problem_description: e.target.value })}
                    placeholder="Problema" rows={2} />
                  <Textarea value={draft.solution_summary ?? s.solution_summary}
                    onChange={e => setDraft({ ...draft, solution_summary: e.target.value })}
                    placeholder="Soluzione" rows={3} />
                  <Textarea value={draft.detailed_steps ?? s.detailed_steps ?? ""}
                    onChange={e => setDraft({ ...draft, detailed_steps: e.target.value })}
                    placeholder="Passi dettagliati" rows={4} />
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Problema</p>
                    <p className="text-sm">{s.problem_description}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Soluzione</p>
                    <p className="text-sm">{s.solution_summary}</p>
                  </div>
                  {s.detailed_steps && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Passi</p>
                      <p className="text-sm whitespace-pre-wrap">{s.detailed_steps}</p>
                    </div>
                  )}
                  {s.problem_keywords?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {s.problem_keywords.map((k: string) => <Badge key={k} variant="outline" className="text-xs">{k}</Badge>)}
                    </div>
                  )}
                </>
              )}
              <div className="flex gap-2 pt-2">
                <Button size="sm" onClick={() => review.mutate({ id: s.id, status: "approved", patch: isEditing ? draft : undefined })}>
                  <Check className="h-4 w-4 mr-1" /> Approva
                </Button>
                <Button size="sm" variant="destructive" onClick={() => review.mutate({ id: s.id, status: "rejected" })}>
                  <X className="h-4 w-4 mr-1" /> Scarta
                </Button>
                {!isEditing ? (
                  <Button size="sm" variant="outline" onClick={() => { setEditingId(s.id); setDraft({}); }}>Modifica</Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setDraft({}); }}>Annulla</Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
