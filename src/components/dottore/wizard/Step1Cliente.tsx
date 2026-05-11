import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, User, Search, Check, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useDottoreProspects, useCreateDottoreProspect } from "@/hooks/dottore/useDottoreProspects";
import { toast } from "sonner";
import type { WizardState } from "./types";
import { SECTORS } from "./types";

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
}

export function Step1Cliente({ state, setState }: Props) {
  const { data: prospects = [], isLoading } = useDottoreProspects();
  const createProspect = useCreateDottoreProspect();
  const [showInline, setShowInline] = useState(false);
  // se non ci sono prospects ancora, mostra direttamente il form di creazione
  useEffect(() => { if (!isLoading && prospects.length === 0 && !state.prospectId) setShowInline(true); }, [isLoading, prospects.length, state.prospectId]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    ragione_sociale: "",
    forma_giuridica: "srl",
    partita_iva: "",
    email: "",
    telefono: "",
    referente: "",
    settore: "ufficio_generico",
  });

  const selected = useMemo(
    () => prospects.find((p) => p.id === state.prospectId) ?? null,
    [prospects, state.prospectId]
  );

  const handleCreate = async () => {
    if (!draft.ragione_sociale.trim()) {
      toast.error("Ragione sociale obbligatoria");
      return;
    }
    try {
      const created = await createProspect.mutateAsync({
        ragione_sociale: draft.ragione_sociale,
        forma_giuridica: draft.forma_giuridica,
        partita_iva: draft.partita_iva || null,
        codice_fiscale: null,
        email: draft.email || null,
        telefono: draft.telefono || null,
        referente: draft.referente || null,
        indirizzo: null,
        cap: null,
        citta: null,
        provincia: null,
        settore: draft.settore,
        notes: null,
      });
      setState({ ...state, prospectId: created.id, inline_prospect: null, recommendation: { ...state.recommendation, sector: draft.settore } });
      setShowInline(false);
      toast.success("Cliente creato");
    } catch (err: any) {
      toast.error(err?.message ?? "Errore creazione cliente");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="w-5 h-5 text-primary" />
          Step 1 — Cliente
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!showInline && (
          <div className="space-y-3">
            <Label>Seleziona cliente esistente</Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between font-normal h-auto min-h-10 py-2"
                >
                  {selected ? (
                    <div className="flex flex-col items-start min-w-0 flex-1 text-left">
                      <span className="font-medium truncate w-full">
                        {selected.ragione_sociale}
                      </span>
                      {(selected.partita_iva || selected.citta) && (
                        <span className="text-xs text-muted-foreground truncate w-full">
                          {selected.partita_iva && `P.IVA ${selected.partita_iva}`}
                          {selected.partita_iva && selected.citta && " · "}
                          {selected.citta}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground flex items-center gap-2">
                      <Search className="w-4 h-4" />
                      {isLoading ? "Caricamento…" : "Cerca cliente per nome, P.IVA, città…"}
                    </span>
                  )}
                  {selected && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setState({ ...state, prospectId: null, inline_prospect: null });
                      }}
                      className="ml-2 text-muted-foreground hover:text-foreground"
                      aria-label="Rimuovi selezione"
                    >
                      <X className="w-4 h-4" />
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="p-0 w-[--radix-popover-trigger-width]"
                align="start"
              >
                <Command
                  filter={(value, search) => {
                    // value contiene la stringa concatenata che mettiamo in CommandItem
                    return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
                  }}
                >
                  <CommandInput placeholder="Cerca per nome, P.IVA, email, città…" />
                  <CommandList>
                    <CommandEmpty>
                      <div className="py-3 text-sm text-muted-foreground space-y-2">
                        <div>Nessun cliente trovato.</div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setOpen(false);
                            setShowInline(true);
                          }}
                        >
                          <Plus className="w-3.5 h-3.5 mr-1.5" /> Crea nuovo
                        </Button>
                      </div>
                    </CommandEmpty>
                    <CommandGroup heading={`${prospects.length} clienti`}>
                      {prospects.map((p) => {
                        const haystack = [
                          p.ragione_sociale,
                          p.partita_iva,
                          p.codice_fiscale,
                          p.email,
                          p.referente,
                          p.citta,
                          p.provincia,
                        ]
                          .filter(Boolean)
                          .join(" ");
                        return (
                          <CommandItem
                            key={p.id}
                            value={haystack}
                            onSelect={() => {
                              setState({
                                ...state,
                                prospectId: p.id,
                                inline_prospect: null,
                                recommendation: {
                                  ...state.recommendation,
                                  sector: p.settore ?? state.recommendation.sector,
                                },
                              });
                              setOpen(false);
                            }}
                            className="flex items-start gap-2 py-2"
                          >
                            <Check
                              className={cn(
                                "w-4 h-4 mt-0.5 shrink-0",
                                state.prospectId === p.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-medium truncate">{p.ragione_sociale}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                {p.partita_iva && `P.IVA ${p.partita_iva}`}
                                {p.partita_iva && (p.citta || p.email) && " · "}
                                {p.citta}
                                {p.citta && p.email && " · "}
                                {p.email}
                              </div>
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            <Button variant="outline" size="sm" onClick={() => setShowInline(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Nuovo cliente
            </Button>
          </div>
        )}

        {showInline && (
          <div className="space-y-3 border rounded-lg p-4 bg-slate-50">
            <div className="flex items-center justify-between">
              <div className="font-medium text-sm">Nuovo cliente</div>
              {prospects.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setShowInline(false)}>
                  Annulla
                </Button>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label>Ragione sociale *</Label>
                <Input
                  value={draft.ragione_sociale}
                  onChange={(e) => setDraft({ ...draft, ragione_sociale: e.target.value })}
                  placeholder="Es. Studio Rossi & Associati"
                />
              </div>
              <div>
                <Label>Forma giuridica</Label>
                <Select value={draft.forma_giuridica} onValueChange={(v) => setDraft({ ...draft, forma_giuridica: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="srl">SRL</SelectItem>
                    <SelectItem value="spa">SPA</SelectItem>
                    <SelectItem value="snc">SNC</SelectItem>
                    <SelectItem value="sas">SAS</SelectItem>
                    <SelectItem value="ditta_individuale">Ditta individuale</SelectItem>
                    <SelectItem value="professionista">Professionista</SelectItem>
                    <SelectItem value="ente_pubblico">Ente pubblico</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Settore</Label>
                <Select value={draft.settore} onValueChange={(v) => setDraft({ ...draft, settore: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SECTORS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>P. IVA</Label>
                <Input value={draft.partita_iva} onChange={(e) => setDraft({ ...draft, partita_iva: e.target.value })} />
              </div>
              <div>
                <Label>Referente</Label>
                <Input value={draft.referente} onChange={(e) => setDraft({ ...draft, referente: e.target.value })} />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
              <div>
                <Label>Telefono</Label>
                <Input value={draft.telefono} onChange={(e) => setDraft({ ...draft, telefono: e.target.value })} />
              </div>
            </div>
            <Button onClick={handleCreate} disabled={createProspect.isPending}>
              {createProspect.isPending ? "Creazione…" : "Salva cliente"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}