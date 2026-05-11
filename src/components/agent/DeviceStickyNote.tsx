import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StickyNote, Star, Save, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  mpsDeviceId: string;
  companyId?: string | null;
}

export function DeviceStickyNote({ mpsDeviceId, companyId }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const { data: prefs } = useQuery({
    queryKey: ["device-prefs", mpsDeviceId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase
        .from("device_user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .eq("mps_device_id", mpsDeviceId)
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    if (prefs?.sticky_note != null) setDraft(prefs.sticky_note);
  }, [prefs?.sticky_note]);

  const upsert = useMutation({
    mutationFn: async (patch: { sticky_note?: string | null; is_pinned?: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");
      const { error } = await supabase.from("device_user_preferences").upsert(
        {
          user_id: user.id,
          mps_device_id: mpsDeviceId,
          company_id: companyId ?? null,
          sticky_note: patch.sticky_note ?? prefs?.sticky_note ?? null,
          is_pinned: patch.is_pinned ?? prefs?.is_pinned ?? false,
        },
        { onConflict: "user_id,mps_device_id" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-prefs", mpsDeviceId] });
      queryClient.invalidateQueries({ queryKey: ["pinned-devices"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const togglePin = () => {
    const next = !prefs?.is_pinned;
    upsert.mutate({ is_pinned: next });
    toast.success(next ? "Aggiunto ai preferiti" : "Rimosso dai preferiti");
  };

  const saveNote = () => {
    upsert.mutate({ sticky_note: draft.trim() || null });
    setEditing(false);
    toast.success("Nota salvata");
  };

  const hasNote = !!prefs?.sticky_note?.trim();

  return (
    <div className="flex items-start gap-2">
      <Button
        size="sm"
        variant={prefs?.is_pinned ? "default" : "outline"}
        onClick={togglePin}
        className={cn(prefs?.is_pinned && "bg-amber-500 hover:bg-amber-600 text-white border-amber-500")}
      >
        <Star className={cn("h-4 w-4", prefs?.is_pinned && "fill-current")} />
      </Button>

      {!editing && !hasNote && (
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          <StickyNote className="h-4 w-4 mr-1" />
          Aggiungi nota
        </Button>
      )}

      {!editing && hasNote && (
        <div
          onClick={() => setEditing(true)}
          className="cursor-pointer flex-1 max-w-md p-3 rounded-md bg-yellow-100 dark:bg-yellow-950/40 border border-yellow-300 dark:border-yellow-800 shadow-sm hover:shadow transition-shadow"
          style={{ transform: "rotate(-0.5deg)" }}
        >
          <div className="flex items-start gap-2">
            <StickyNote className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-900 dark:text-yellow-100 whitespace-pre-wrap break-words">
              {prefs?.sticky_note}
            </p>
          </div>
        </div>
      )}

      {editing && (
        <div className="flex-1 max-w-md space-y-2 p-2 rounded-md bg-yellow-100 dark:bg-yellow-950/40 border border-yellow-300 dark:border-yellow-800">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Scrivi una nota volante..."
            className="bg-yellow-50 dark:bg-yellow-950/60 border-yellow-200 dark:border-yellow-900 text-sm min-h-[60px]"
            maxLength={500}
            autoFocus
          />
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(prefs?.sticky_note || ""); }}>
              <X className="h-3 w-3 mr-1" />
              Annulla
            </Button>
            <Button size="sm" onClick={saveNote} disabled={upsert.isPending}>
              <Save className="h-3 w-3 mr-1" />
              Salva
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
