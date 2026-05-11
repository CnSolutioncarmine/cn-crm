import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Bookmark, Plus, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

export interface ChartBookmark {
  id: string;
  bookmark_date: string;
  label: string;
  color: string | null;
}

interface Props {
  mpsDeviceId: string;
  companyId?: string | null;
}

export function useChartBookmarks(mpsDeviceId: string) {
  return useQuery({
    queryKey: ["chart-bookmarks", mpsDeviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("device_chart_bookmarks")
        .select("id, bookmark_date, label, color")
        .eq("mps_device_id", mpsDeviceId)
        .order("bookmark_date", { ascending: false });
      return (data || []) as ChartBookmark[];
    },
  });
}

export function ChartBookmarksManager({ mpsDeviceId, companyId }: Props) {
  const queryClient = useQueryClient();
  const { data: bookmarks = [] } = useChartBookmarks(mpsDeviceId);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));

  const addBookmark = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");
      const { error } = await supabase.from("device_chart_bookmarks").insert({
        user_id: user.id,
        mps_device_id: mpsDeviceId,
        company_id: companyId ?? null,
        bookmark_date: new Date(date).toISOString(),
        label: label.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chart-bookmarks", mpsDeviceId] });
      setLabel("");
      setOpen(false);
      toast.success("Segnalibro aggiunto");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("device_chart_bookmarks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["chart-bookmarks", mpsDeviceId] }),
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="h-8">
          <Bookmark className="h-3.5 w-3.5 mr-1" />
          Segnalibri ({bookmarks.length})
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-xs">Nuovo segnalibro</Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-8 text-xs"
            />
            <Input
              placeholder="Es: Sostituito fusore"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-8 text-xs"
              maxLength={100}
            />
            <Button
              size="sm"
              className="w-full h-8"
              onClick={() => addBookmark.mutate()}
              disabled={!label.trim() || addBookmark.isPending}
            >
              <Plus className="h-3 w-3 mr-1" /> Aggiungi
            </Button>
          </div>

          {bookmarks.length > 0 && (
            <div className="space-y-1 border-t pt-2 max-h-48 overflow-y-auto">
              {bookmarks.map((b) => (
                <div key={b.id} className="flex items-center gap-2 text-xs p-1.5 rounded hover:bg-accent">
                  <Badge variant="outline" className="text-[10px]">
                    {format(new Date(b.bookmark_date), "dd MMM yy", { locale: it })}
                  </Badge>
                  <span className="flex-1 truncate">{b.label}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => remove.mutate(b.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
