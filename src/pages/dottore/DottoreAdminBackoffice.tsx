import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  UserCog,
  Plus,
  Loader2,
  Search,
  Check,
  Users,
  Mail,
  Copy,
  Link2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/* ----------------- Types ----------------- */
interface BackofficeUser {
  user_id: string;
  email: string;
  display_name: string;
  vendor_count: number;
}

interface VendorRow {
  id: string;
  user_id: string;
  display_name: string;
  email: string;
  manager_user_id: string | null;
  active: boolean;
}

/* ----------------- Hooks ----------------- */
function useBackofficeUsers() {
  return useQuery({
    queryKey: ["dottore", "backoffice-users"],
    queryFn: async (): Promise<BackofficeUser[]> => {
      const { data, error } = await supabase.rpc(
        "dottore_list_backoffice_users" as any
      );
      if (error) throw error;
      return ((data ?? []) as any[]).map((r) => ({
        user_id: r.user_id,
        email: r.email,
        display_name: r.display_name,
        vendor_count: Number(r.vendor_count) || 0,
      }));
    },
  });
}

/* ----------------- Page ----------------- */
export default function DottoreAdminBackoffice() {
  const { data: backofficeUsers = [], isLoading } = useBackofficeUsers();
  const [showCreate, setShowCreate] = useState(false);
  const [assignFor, setAssignFor] = useState<BackofficeUser | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <UserCog className="w-6 h-6 text-primary" />
            Back Office Vendor
          </h1>
          <p className="text-sm text-muted-foreground">
            {backofficeUsers.length} account · gestiscono i propri vendor, preventivi e pratiche.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> Nuovo back office
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-1.5">
            <Users className="w-4 h-4 text-primary" />
            Account back office
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : backofficeUsers.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">
              Nessun account back office. Creane uno per iniziare a delegare la gestione dei vendor.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Nome</th>
                  <th className="px-3 py-2 text-left">Email</th>
                  <th className="px-3 py-2 text-center">Vendor assegnati</th>
                  <th className="px-3 py-2 text-center w-32">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {backofficeUsers.map((u) => (
                  <tr key={u.user_id} className="border-t hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium">{u.display_name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{u.email}</td>
                    <td className="px-3 py-2 text-center">
                      <Badge variant="outline" className="border-indigo-300 text-indigo-700">
                        {u.vendor_count}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <Button size="sm" variant="ghost" onClick={() => setAssignFor(u)}>
                        <Link2 className="w-3.5 h-3.5 mr-1" /> Assegna vendor
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <CreateBackofficeDialog open={showCreate} onOpenChange={setShowCreate} />
      <AssignVendorsDialog backoffice={assignFor} onClose={() => setAssignFor(null)} />
    </div>
  );
}

/* ----------------- Create dialog ----------------- */
function CreateBackofficeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [submitting, setSubmitting] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    user_id: "",
    email: "",
    display_name: "",
    phone: "",
    notes: "",
  });
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<
    Array<{ user_id: string; email: string; display_name: string }>
  >([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (!open || mode !== "existing") return;
    if (search.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      const { data, error } = await supabase.rpc("dottore_search_users" as any, {
        _search: search.trim(),
      });
      setSearching(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      setResults((data ?? []) as any);
      setShowResults(true);
    }, 300);
    return () => clearTimeout(t);
  }, [search, open, mode]);

  useEffect(() => {
    if (!open) {
      setMode("new");
      setDraft({ user_id: "", email: "", display_name: "", phone: "", notes: "" });
      setSearch("");
      setResults([]);
      setShowResults(false);
      setCreatedPassword(null);
      setSubmitting(false);
    }
  }, [open]);

  const pickUser = (u: { user_id: string; email: string; display_name: string }) => {
    setDraft((d) => ({
      ...d,
      user_id: u.user_id,
      email: u.email,
      display_name: u.display_name || u.email,
    }));
    setSearch(u.display_name || u.email);
    setShowResults(false);
  };

  const handleSubmit = async () => {
    if (!draft.email.trim() || !draft.display_name.trim()) {
      toast.error("Nome ed email sono obbligatori");
      return;
    }
    if (mode === "existing" && !draft.user_id) {
      toast.error("Seleziona un utente esistente");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "dottore-create-backoffice",
        {
          body: {
            mode,
            user_id: mode === "existing" ? draft.user_id : undefined,
            email: draft.email.trim(),
            display_name: draft.display_name.trim(),
            phone: draft.phone || null,
            notes: draft.notes || null,
          },
        }
      );
      if (error) {
        let serverMsg: string | null = null;
        try {
          const ctx = (error as any)?.context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            serverMsg = body?.error ?? null;
          }
        } catch {}
        throw new Error(serverMsg || error.message || "Errore");
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      qc.invalidateQueries({ queryKey: ["dottore", "backoffice-users"] });
      const tempPwd = (data as any)?.temp_password as string | null;
      if (tempPwd) {
        setCreatedPassword(tempPwd);
        toast.success("Back office creato. Annota la password temporanea.");
      } else {
        toast.success("Back office creato");
        onOpenChange(false);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuovo Back Office Vendor</DialogTitle>
          <DialogDescription>
            Crea un account back office che potrà gestire un proprio team di vendor del Dottore. Non vedrà i listini DLL/GRENKE.
          </DialogDescription>
        </DialogHeader>

        {createdPassword ? (
          <div className="space-y-3">
            <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm">
              <p className="font-medium text-emerald-900 mb-1">Account creato</p>
              <p className="text-emerald-800">
                Comunica le credenziali di accesso. La password non sarà più mostrata.
              </p>
              <div className="mt-2 grid grid-cols-1 gap-1 text-xs">
                <div>
                  <span className="text-muted-foreground">Email:</span>{" "}
                  <code className="font-mono">{draft.email}</code>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Password:</span>
                  <code className="font-mono px-1.5 py-0.5 rounded bg-white border">
                    {createdPassword}
                  </code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(createdPassword);
                      toast.success("Copiata");
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)}>Chiudi</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-sm">
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`py-1.5 rounded-md transition ${
                  mode === "new" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"
                }`}
              >
                Crea nuovo utente
              </button>
              <button
                type="button"
                onClick={() => setMode("existing")}
                className={`py-1.5 rounded-md transition ${
                  mode === "existing"
                    ? "bg-background shadow-sm font-medium"
                    : "text-muted-foreground"
                }`}
              >
                Promuovi esistente
              </button>
            </div>

            {mode === "existing" && (
              <div className="relative">
                <Label>Cerca utente *</Label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setDraft((d) => ({ ...d, user_id: "" }));
                    }}
                    placeholder="email o nome (min 2 caratteri)"
                  />
                  {searching && (
                    <Loader2 className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
                  )}
                </div>
                {showResults && results.length > 0 && (
                  <div className="absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-md border bg-popover shadow-lg">
                    {results.map((u) => (
                      <button
                        key={u.user_id}
                        type="button"
                        onClick={() => pickUser(u)}
                        className="w-full text-left px-3 py-2 hover:bg-accent flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {u.display_name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {u.email}
                          </div>
                        </div>
                        {draft.user_id === u.user_id && (
                          <Check className="w-4 h-4 text-primary shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3">
              <div>
                <Label>Nome visualizzato *</Label>
                <Input
                  value={draft.display_name}
                  onChange={(e) => setDraft({ ...draft, display_name: e.target.value })}
                  placeholder="Es. Giulia Bianchi"
                />
              </div>
              <div>
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  placeholder="backoffice@esempio.it"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Telefono</Label>
                  <Input
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>Note</Label>
                <Textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Creazione…" : "Crea account"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ----------------- Assign vendors dialog ----------------- */
function AssignVendorsDialog({
  backoffice,
  onClose,
}: {
  backoffice: BackofficeUser | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const open = !!backoffice;
  const [saving, setSaving] = useState(false);

  const { data: vendors = [], isLoading } = useQuery({
    queryKey: ["dottore", "vendors-for-assign", open],
    queryFn: async (): Promise<VendorRow[]> => {
      const { data, error } = await supabase
        .from("dottore_vendors" as any)
        .select("id, user_id, display_name, email, manager_user_id, active")
        .order("display_name");
      if (error) throw error;
      return (data ?? []) as unknown as VendorRow[];
    },
    enabled: open,
  });

  // Vendor assegnati a questo backoffice + vendor liberi (manager_user_id NULL)
  const assigned = useMemo(
    () => vendors.filter((v) => v.manager_user_id === backoffice?.user_id),
    [vendors, backoffice]
  );
  const free = useMemo(
    () => vendors.filter((v) => v.manager_user_id == null),
    [vendors]
  );
  const otherTeams = useMemo(
    () =>
      vendors.filter(
        (v) => v.manager_user_id != null && v.manager_user_id !== backoffice?.user_id
      ),
    [vendors, backoffice]
  );

  const setManager = async (vendorId: string, managerId: string | null) => {
    setSaving(true);
    const { error } = await supabase
      .from("dottore_vendors" as any)
      .update({ manager_user_id: managerId } as any)
      .eq("id", vendorId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Aggiornato");
    qc.invalidateQueries({ queryKey: ["dottore", "vendors-for-assign"] });
    qc.invalidateQueries({ queryKey: ["dottore", "backoffice-users"] });
    qc.invalidateQueries({ queryKey: ["dottore", "vendors"] });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-4 h-4" /> Assegna vendor a {backoffice?.display_name}
          </DialogTitle>
          <DialogDescription>
            Sposta i vendor verso questo back office. Saranno gli unici visibili a questo account.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            <section>
              <h3 className="text-xs uppercase text-muted-foreground font-medium mb-2">
                Assegnati ({assigned.length})
              </h3>
              <div className="space-y-1">
                {assigned.length === 0 && (
                  <p className="text-sm text-muted-foreground italic">Nessuno assegnato.</p>
                )}
                {assigned.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border bg-emerald-50/40"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{v.display_name}</div>
                      <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {v.email}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={saving}
                      onClick={() => setManager(v.id, null)}
                      title="Rimuovi assegnazione"
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-xs uppercase text-muted-foreground font-medium mb-2">
                Vendor liberi ({free.length})
              </h3>
              <div className="space-y-1">
                {free.length === 0 && (
                  <p className="text-sm text-muted-foreground italic">
                    Nessun vendor non assegnato.
                  </p>
                )}
                {free.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{v.display_name}</div>
                      <div className="text-xs text-muted-foreground truncate">{v.email}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => setManager(v.id, backoffice!.user_id)}
                    >
                      Assegna
                    </Button>
                  </div>
                ))}
              </div>
            </section>

            {otherTeams.length > 0 && (
              <section>
                <h3 className="text-xs uppercase text-muted-foreground font-medium mb-2">
                  Già in altri team ({otherTeams.length})
                </h3>
                <div className="space-y-1">
                  {otherTeams.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{v.display_name}</div>
                        <div className="text-xs text-muted-foreground truncate">{v.email}</div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={saving}
                        onClick={() => setManager(v.id, backoffice!.user_id)}
                        title="Sposta in questo team"
                      >
                        Sposta qui
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>
            Chiudi
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}