import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Pin, PinOff, Trash2, Brain, ThumbsUp, ThumbsDown, BookOpen, Plus, Save, X, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

type Memory = {
  id: string; kind: string; subject: string | null; content: string;
  pinned: boolean; confidence: number; use_count: number;
  last_used_at: string | null; created_at: string;
};
type Feedback = {
  id: string; rating: string; correction: string | null; created_at: string;
  message_id: string;
  jarvis_messages?: { content: string | null; conversation_id: string | null } | null;
};
type KBSolution = {
  id: string; question: string | null; solution: string | null;
  success_count: number; failure_count: number; status: string | null;
  created_at: string;
};

const KIND_LABELS: Record<string, string> = {
  fact: "Fatto",
  preference: "Preferenza",
  client_note: "Nota cliente",
  workflow: "Workflow",
};

export default function JarvisTraining() {
  const [tab, setTab] = useState("memory");
  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-6 w-6" style={{ color: "hsl(209 86% 27%)" }} />
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "hsl(209 86% 27%)" }}>Training Jarvis</h1>
          <p className="text-sm text-muted-foreground">Gestisci memoria, feedback e knowledge base dell'assistente</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="memory"><Brain className="h-4 w-4 mr-2" />Memoria</TabsTrigger>
          <TabsTrigger value="feedback"><ThumbsUp className="h-4 w-4 mr-2" />Feedback</TabsTrigger>
          <TabsTrigger value="kb"><BookOpen className="h-4 w-4 mr-2" />Knowledge Base</TabsTrigger>
          <TabsTrigger value="stats">Statistiche</TabsTrigger>
        </TabsList>
        <TabsContent value="memory"><MemoryTab /></TabsContent>
        <TabsContent value="feedback"><FeedbackTab /></TabsContent>
        <TabsContent value="kb"><KBTab /></TabsContent>
        <TabsContent value="stats"><StatsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function MemoryTab() {
  const [items, setItems] = useState<Memory[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Memory | null>(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    let q = supabase.from("jarvis_user_memory").select("*").order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(200);
    if (filter !== "all") q = q.eq("kind", filter);
    const { data, error } = await q;
    if (error) { toast.error(error.message); return; }
    const txt = search.trim().toLowerCase();
    setItems(((data ?? []) as any).filter((m: Memory) => !txt || m.content.toLowerCase().includes(txt) || (m.subject ?? "").toLowerCase().includes(txt)));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const togglePin = async (m: Memory) => {
    const { error } = await supabase.from("jarvis_user_memory").update({ pinned: !m.pinned }).eq("id", m.id);
    if (error) toast.error(error.message); else load();
  };
  const remove = async (m: Memory) => {
    if (!confirm("Eliminare questa memoria?")) return;
    const { error } = await supabase.from("jarvis_user_memory").delete().eq("id", m.id);
    if (error) toast.error(error.message); else load();
  };

  return (
    <div className="space-y-3 mt-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            <SelectItem value="fact">Fatti</SelectItem>
            <SelectItem value="preference">Preferenze</SelectItem>
            <SelectItem value="client_note">Note clienti</SelectItem>
            <SelectItem value="workflow">Workflow</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="Cerca…" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} className="w-64" />
        <Button variant="outline" size="sm" onClick={load}>Filtra</Button>
        <div className="flex-1" />
        <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4 mr-1" /> Nuova memoria</Button>
      </div>

      {(creating || editing) && (
        <MemoryEditor
          memory={editing}
          onCancel={() => { setEditing(null); setCreating(false); }}
          onSaved={() => { setEditing(null); setCreating(false); load(); }}
        />
      )}

      <Card className="divide-y">
        {items.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">Nessuna memoria salvata</div>}
        {items.map((m) => (
          <div key={m.id} className="p-3 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className="text-[10px]">{KIND_LABELS[m.kind] ?? m.kind}</Badge>
                {m.pinned && <Badge className="text-[10px] bg-amber-500">Pinned</Badge>}
                {m.subject && <span className="text-xs font-semibold">{m.subject}</span>}
                <span className="text-[10px] text-muted-foreground">conf {Math.round(m.confidence * 100)}% · usi {m.use_count}</span>
              </div>
              <p className="text-sm mt-1 whitespace-pre-wrap">{m.content}</p>
              <div className="text-[10px] text-muted-foreground mt-1">
                Creata {formatDistanceToNow(new Date(m.created_at), { addSuffix: true, locale: it })}
                {m.last_used_at && ` · usata ${formatDistanceToNow(new Date(m.last_used_at), { addSuffix: true, locale: it })}`}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <Button size="icon" variant="ghost" onClick={() => togglePin(m)} title={m.pinned ? "Unpin" : "Pin"}>
                {m.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setEditing(m)}>
                <Save className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => remove(m)} className="text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

function MemoryEditor({ memory, onCancel, onSaved }: { memory: Memory | null; onCancel: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState(memory?.kind ?? "fact");
  const [subject, setSubject] = useState(memory?.subject ?? "");
  const [content, setContent] = useState(memory?.content ?? "");
  const [pinned, setPinned] = useState(memory?.pinned ?? false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!content.trim()) { toast.error("Contenuto obbligatorio"); return; }
    setSaving(true);
    if (memory) {
      const { error } = await supabase.from("jarvis_user_memory").update({ kind, subject: subject || null, content, pinned }).eq("id", memory.id);
      if (error) toast.error(error.message); else { toast.success("Aggiornata"); onSaved(); }
    } else {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { toast.error("Non autenticato"); setSaving(false); return; }
      const { error } = await supabase.from("jarvis_user_memory").insert({ user_id: u.user.id, kind, subject: subject || null, content, pinned, confidence: 1 } as any);
      if (error) toast.error(error.message); else { toast.success("Creata"); onSaved(); }
    }
    setSaving(false);
  };

  return (
    <Card className="p-4 space-y-2 border-primary">
      <div className="flex gap-2">
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="fact">Fatto</SelectItem>
            <SelectItem value="preference">Preferenza</SelectItem>
            <SelectItem value="client_note">Nota cliente</SelectItem>
            <SelectItem value="workflow">Workflow</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="Soggetto (opzionale)" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <label className="flex items-center gap-1 text-xs whitespace-nowrap">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Pinned
        </label>
      </div>
      <Textarea rows={3} placeholder="Cosa deve ricordare Jarvis?" value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" /> Annulla</Button>
        <Button size="sm" onClick={save} disabled={saving}><Save className="h-4 w-4 mr-1" /> Salva</Button>
      </div>
    </Card>
  );
}

function FeedbackTab() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      let q = supabase.from("jarvis_feedback")
        .select("id,rating,correction,created_at,message_id, jarvis_messages(content,conversation_id)")
        .order("created_at", { ascending: false }).limit(100);
      if (filter !== "all") q = q.eq("rating", filter);
      const { data, error } = await q;
      if (error) { toast.error(error.message); return; }
      setItems((data ?? []) as any);
    })();
  }, [filter]);

  return (
    <div className="space-y-3 mt-4">
      <Select value={filter} onValueChange={setFilter}>
        <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tutti</SelectItem>
          <SelectItem value="up">Positivi</SelectItem>
          <SelectItem value="down">Negativi</SelectItem>
        </SelectContent>
      </Select>
      <Card className="divide-y">
        {items.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">Nessun feedback</div>}
        {items.map((f) => (
          <div key={f.id} className="p-3">
            <div className="flex items-center gap-2">
              {f.rating === "up"
                ? <Badge className="bg-green-600"><ThumbsUp className="h-3 w-3 mr-1" /> Utile</Badge>
                : <Badge variant="destructive"><ThumbsDown className="h-3 w-3 mr-1" /> Da correggere</Badge>}
              <span className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(f.created_at), { addSuffix: true, locale: it })}</span>
            </div>
            {f.jarvis_messages?.content && (
              <p className="text-xs text-muted-foreground mt-2 line-clamp-3 italic">"{f.jarvis_messages.content}"</p>
            )}
            {f.correction && (
              <p className="text-sm mt-2 bg-muted rounded p-2"><span className="font-semibold">Correzione: </span>{f.correction}</p>
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}

function KBTab() {
  const [items, setItems] = useState<KBSolution[]>([]);
  const [search, setSearch] = useState("");

  const load = async () => {
    const { data, error } = await (supabase.from("ai_learned_solutions") as any).select("id,question,solution,success_count,failure_count,status,created_at").order("success_count", { ascending: false }).limit(100);
    if (error) { toast.error(error.message); return; }
    const txt = search.trim().toLowerCase();
    setItems((data ?? []).filter((s: any) => !txt || (s.question ?? "").toLowerCase().includes(txt) || (s.solution ?? "").toLowerCase().includes(txt)));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  return (
    <div className="space-y-3 mt-4">
      <div className="flex gap-2">
        <Input placeholder="Cerca soluzioni…" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} className="w-64" />
        <Button variant="outline" size="sm" onClick={load}>Cerca</Button>
      </div>
      <Card className="divide-y">
        {items.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">Nessuna soluzione in KB</div>}
        {items.map((s) => (
          <div key={s.id} className="p-3">
            <div className="flex items-center gap-2 flex-wrap">
              {s.status && <Badge variant="secondary" className="text-[10px]">{s.status}</Badge>}
              <Badge className="bg-green-600 text-[10px]">+{s.success_count}</Badge>
              {s.failure_count > 0 && <Badge variant="destructive" className="text-[10px]">-{s.failure_count}</Badge>}
            </div>
            {s.question && <p className="text-sm font-semibold mt-2">{s.question}</p>}
            {s.solution && <p className="text-xs text-muted-foreground mt-1 line-clamp-4 whitespace-pre-wrap">{s.solution}</p>}
          </div>
        ))}
      </Card>
    </div>
  );
}

function StatsTab() {
  const [stats, setStats] = useState<{ memories: number; pinned: number; feedbacksUp: number; feedbacksDown: number; conversations: number; kbSolutions: number } | null>(null);

  useEffect(() => {
    (async () => {
      const [mem, pin, up, down, conv, kb] = await Promise.all([
        supabase.from("jarvis_user_memory").select("id", { count: "exact", head: true }),
        supabase.from("jarvis_user_memory").select("id", { count: "exact", head: true }).eq("pinned", true),
        supabase.from("jarvis_feedback").select("id", { count: "exact", head: true }).eq("rating", "up"),
        supabase.from("jarvis_feedback").select("id", { count: "exact", head: true }).eq("rating", "down"),
        supabase.from("jarvis_conversations").select("id", { count: "exact", head: true }),
        (supabase.from("ai_learned_solutions") as any).select("id", { count: "exact", head: true }),
      ]);
      setStats({
        memories: mem.count ?? 0,
        pinned: pin.count ?? 0,
        feedbacksUp: up.count ?? 0,
        feedbacksDown: down.count ?? 0,
        conversations: conv.count ?? 0,
        kbSolutions: kb.count ?? 0,
      });
    })();
  }, []);

  if (!stats) return <div className="p-6 text-sm text-muted-foreground">Caricamento…</div>;
  const cards = [
    { label: "Memorie totali", value: stats.memories, icon: Brain },
    { label: "Memorie pinned", value: stats.pinned, icon: Pin },
    { label: "Feedback positivi", value: stats.feedbacksUp, icon: ThumbsUp },
    { label: "Feedback negativi", value: stats.feedbacksDown, icon: ThumbsDown },
    { label: "Conversazioni", value: stats.conversations, icon: GraduationCap },
    { label: "Soluzioni KB", value: stats.kbSolutions, icon: BookOpen },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-4">
      {cards.map((c) => (
        <Card key={c.label} className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: "hsl(209 86% 27% / 0.1)" }}>
            <c.icon className="h-5 w-5" style={{ color: "hsl(209 86% 27%)" }} />
          </div>
          <div>
            <div className="text-2xl font-bold">{c.value}</div>
            <div className="text-xs text-muted-foreground">{c.label}</div>
          </div>
        </Card>
      ))}
    </div>
  );
}
