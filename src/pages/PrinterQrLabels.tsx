import { useState, useMemo } from "react";
import { Plus, Download, QrCode, Loader2, Search, Trash2, Power, Copy, ExternalLink, CheckSquare, Square, FileText, History, Building2, Package, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useClients } from "@/hooks/useClients";
import {
  usePrinterQrLabels, usePrinterQrTemplates, useBulkCreateLabels,
  useUpdateLabelStatus, useDeleteLabel,
} from "@/hooks/usePrinterQrLabels";
import { useQrAssignmentLogsReport } from "@/hooks/usePrinterQrAssignment";
import {
  exportQrAssignmentLogsCsv,
  exportQrAssignmentLogsPdf,
  labelAction,
  labelSource,
} from "@/lib/qrAssignmentReport";
import {
  generateBrandedLabelPdf, generateBrandedLabelsMultiPdf, generateBrandedLabelsZip,
  buildLabelUrl, downloadBlob, type LabelTemplate,
} from "@/lib/printerLabelPdf";
import { exportPrinterQrLabelsToExcel } from "@/lib/printerQrExcel";
import { format as formatDate } from "date-fns";
import { it as itLocale } from "date-fns/locale";
import { toast } from "sonner";

const DEFAULT_TEMPLATE: LabelTemplate = {
  name: "Default",
  width_mm: 60, height_mm: 60, bleed_mm: 2,
  brand_color: "#004A93",
  title_text: "Hai un problema alla stampante?",
  subtitle_text: "Scansiona e apri assistenza",
  phone_text: null,
  qr_size_pct: 55,
  show_short_code: true,
};

export default function PrinterQrLabels() {
  const { data: labels = [], isLoading } = usePrinterQrLabels();
  const { data: templates = [] } = usePrinterQrTemplates();
  const bulkCreate = useBulkCreateLabels();
  const updateStatus = useUpdateLabelStatus();
  const deleteLabel = useDeleteLabel();

  const [filter, setFilter] = useState<"all"|"libero"|"assegnato"|"disattivo">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [genOpen, setGenOpen] = useState(false);
  const [genCount, setGenCount] = useState(50);
  const [generating, setGenerating] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportClientId, setExportClientId] = useState<string>("");
  const [exportScope, setExportScope] = useState<"all" | "assegnato" | "libero">("assegnato");
  const [exporting, setExporting] = useState(false);
  const [genExcelOpen, setGenExcelOpen] = useState(false);
  const [genExcelCount, setGenExcelCount] = useState(50);
  const [genExcelCopies, setGenExcelCopies] = useState<1 | 2 | 3 | 4>(1);
  const [genExcelBusy, setGenExcelBusy] = useState(false);
  const { data: clients = [] } = useClients();

  const filtered = useMemo(() => {
    return labels.filter((l: any) => {
      if (filter !== "all" && l.status !== filter) return false;
      if (search && !l.short_code.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [labels, filter, search]);

  const stats = useMemo(() => ({
    libero: labels.filter((l: any) => l.status === "libero").length,
    assegnato: labels.filter((l: any) => l.status === "assegnato").length,
    disattivo: labels.filter((l: any) => l.status === "disattivo").length,
    scans: labels.reduce((s: number, l: any) => s + (l.scan_count || 0), 0),
  }), [labels]);

  const downloadOne = async (l: any) => {
    try {
      const blob = await generateBrandedLabelPdf({ short_code: l.short_code, url: buildLabelUrl(l.short_code) });
      downloadBlob(blob, `etichetta-${l.short_code}.pdf`);
    } catch (e: any) { toast.error(e.message); }
  };

  const downloadSelected = async (mode: "grid" | "zip") => {
    const sel = labels.filter((l: any) => selected.has(l.id));
    if (sel.length === 0) { toast.error("Nessuna etichetta selezionata"); return; }
    try {
      const inputs = sel.map((l: any) => ({ short_code: l.short_code, url: buildLabelUrl(l.short_code) }));
      const blob = mode === "zip"
        ? await generateBrandedLabelsZip(inputs)
        : await generateBrandedLabelsMultiPdf(inputs);
      downloadBlob(blob, mode === "zip" ? `etichette-${sel.length}.zip` : `etichette-griglia-${sel.length}.pdf`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    const toastId = toast.loading(`Generazione in corso… (${genCount} QR)`, {
      description: "Stiamo creando le etichette QR. Attendi qualche istante.",
    });
    try {
      const data: any = await bulkCreate.mutateAsync({
        count: genCount,
        templateId: templates[0]?.id,
        silent: true,
      });
      const created = Array.isArray(data) ? data.length : genCount;
      toast.success(`Generazione completata`, {
        id: toastId,
        description: `${created} etichette QR create con successo.`,
      });
      setGenOpen(false);
    } catch (e: any) {
      toast.error("Generazione fallita", {
        id: toastId,
        description: e?.message || "Si è verificato un errore imprevisto.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateAndExportExcel = async () => {
    setGenExcelBusy(true);
    const toastId = toast.loading(`Generazione di ${genExcelCount} QR in corso…`, {
      description: "Al termine verrà scaricato automaticamente il file Excel.",
    });
    try {
      const data: any = await bulkCreate.mutateAsync({
        count: genExcelCount,
        templateId: templates[0]?.id,
        silent: true,
      });
      const created: any[] = Array.isArray(data) ? data : [];
      if (created.length === 0) {
        throw new Error("Nessuna etichetta creata");
      }
      const suffix = genExcelCopies > 1 ? `x${genExcelCopies}` : "";
      const filename = `qr-batch-${created.length}${suffix}-${formatDate(new Date(), "yyyyMMdd-HHmm")}.xlsx`;
      exportPrinterQrLabelsToExcel(
        created.map((l: any) => ({ short_code: l.short_code, created_at: l.created_at })),
        filename,
        genExcelCopies,
      );
      const totalRows = created.length * genExcelCopies;
      toast.success(`${created.length} QR generati · ${totalRows} righe Excel`, {
        id: toastId,
        description: filename,
      });
      setGenExcelOpen(false);
    } catch (e: any) {
      toast.error("Generazione/Export fallita", {
        id: toastId,
        description: e?.message || "Si è verificato un errore imprevisto.",
      });
    } finally {
      setGenExcelBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const copyLink = async (short_code: string) => {
    const url = buildLabelUrl(short_code);
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Link ${short_code} copiato`);
    } catch {
      toast.error("Impossibile copiare il link");
    }
  };

  const allFilteredSelected = filtered.length > 0 && filtered.every((l: any) => selected.has(l.id));
  const someFilteredSelected = filtered.some((l: any) => selected.has(l.id));

  // Conteggio QR per cliente (per la combobox)
  const labelsByClient = useMemo(() => {
    const m = new Map<string, { all: number; assegnato: number; libero: number }>();
    for (const l of labels as any[]) {
      if (!l.client_id) continue;
      const cur = m.get(l.client_id) || { all: 0, assegnato: 0, libero: 0 };
      cur.all++;
      if (l.status === "assegnato") cur.assegnato++;
      if (l.status === "libero") cur.libero++;
      m.set(l.client_id, cur);
    }
    return m;
  }, [labels]);

  const clientsWithLabels = useMemo(() => {
    return (clients as any[])
      .filter((c) => labelsByClient.has(c.id))
      .sort((a, b) => (a.company_name || "").localeCompare(b.company_name || ""));
  }, [clients, labelsByClient]);

  const exportPreview = useMemo(() => {
    if (!exportClientId) return [] as any[];
    return (labels as any[]).filter((l) => {
      if (l.client_id !== exportClientId) return false;
      if (exportScope === "all") return true;
      return l.status === exportScope;
    });
  }, [labels, exportClientId, exportScope]);

  const handleExportByClient = async (mode: "grid" | "zip") => {
    if (!exportClientId) {
      toast.error("Seleziona un cliente");
      return;
    }
    if (exportPreview.length === 0) {
      toast.error("Nessuna etichetta corrisponde ai filtri");
      return;
    }
    const client = (clients as any[]).find((c) => c.id === exportClientId);
    const safeName = (client?.company_name || "cliente")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40);
    const toastId = toast.loading(
      `Preparazione ${mode === "zip" ? "ZIP" : "PDF"} (${exportPreview.length} etichette)…`
    );
    setExporting(true);
    try {
      const inputs = exportPreview.map((l: any) => ({
        short_code: l.short_code,
        url: buildLabelUrl(l.short_code),
      }));
      const blob = mode === "zip"
        ? await generateBrandedLabelsZip(inputs)
        : await generateBrandedLabelsMultiPdf(inputs);
      const ext = mode === "zip" ? "zip" : "pdf";
      downloadBlob(blob, `etichette-${safeName}-${exportPreview.length}.${ext}`);
      toast.success(`${exportPreview.length} etichette esportate`, {
        id: toastId,
        description: client?.company_name,
      });
      setExportOpen(false);
    } catch (e: any) {
      toast.error("Esportazione fallita", { id: toastId, description: e?.message });
    } finally {
      setExporting(false);
    }
  };

  const toggleSelectAllFiltered = () => {
    const next = new Set(selected);
    if (allFilteredSelected) {
      filtered.forEach((l: any) => next.delete(l.id));
    } else {
      filtered.forEach((l: any) => next.add(l.id));
    }
    setSelected(next);
  };

  const deleteSelected = async () => {
    if (selected.size === 0) return;
    if (!confirm(`Eliminare ${selected.size} etichette selezionate? L'operazione è irreversibile.`)) return;
    const ids = Array.from(selected);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        await deleteLabel.mutateAsync(id);
        ok++;
      } catch {
        fail++;
      }
    }
    setSelected(new Set());
    if (fail === 0) toast.success(`${ok} etichette eliminate`);
    else toast.error(`Eliminate ${ok}, fallite ${fail}`);
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-4 pb-20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Etichette QR Stampanti</h1>
          <p className="text-sm text-muted-foreground">Genera, stampa e gestisci le etichette QR per le stampanti</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setExportOpen(true)}>
            <Package className="w-4 h-4 mr-2" /> Esporta per cliente
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const source = selected.size > 0
                ? labels.filter((l: any) => selected.has(l.id))
                : filtered;
              if (source.length === 0) {
                toast.error("Nessuna etichetta da esportare");
                return;
              }
              exportPrinterQrLabelsToExcel(
                source.map((l: any) => ({ short_code: l.short_code, created_at: l.created_at })),
              );
              toast.success(`${source.length} etichette esportate in Excel`);
            }}
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" /> Esporta Excel
          </Button>
          <Button variant="outline" onClick={() => setGenExcelOpen(true)}>
            <FileSpreadsheet className="w-4 h-4 mr-2" /> Genera QR + Excel
          </Button>
          <Button onClick={() => setGenOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Genera QR
          </Button>
        </div>
      </div>

      <Tabs defaultValue="labels" className="space-y-4">
        <TabsList>
          <TabsTrigger value="labels"><QrCode className="w-4 h-4 mr-1.5" />Etichette</TabsTrigger>
          <TabsTrigger value="report"><History className="w-4 h-4 mr-1.5" />Report cronologia</TabsTrigger>
        </TabsList>

        <TabsContent value="labels" className="space-y-4 mt-0">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4"><div className="text-xs text-muted-foreground">Liberi</div><div className="text-2xl font-bold">{stats.libero}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Assegnati</div><div className="text-2xl font-bold text-primary">{stats.assegnato}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Disattivi</div><div className="text-2xl font-bold text-muted-foreground">{stats.disattivo}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Scansioni totali</div><div className="text-2xl font-bold">{stats.scans}</div></Card>
      </div>

      <div className="flex flex-col md:flex-row gap-2 md:items-center justify-between">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList>
            <TabsTrigger value="all">Tutti</TabsTrigger>
            <TabsTrigger value="libero">Liberi</TabsTrigger>
            <TabsTrigger value="assegnato">Assegnati</TabsTrigger>
            <TabsTrigger value="disattivo">Disattivi</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={toggleSelectAllFiltered}
            disabled={filtered.length === 0}
            title={allFilteredSelected ? "Deseleziona tutti i filtrati" : "Seleziona tutti i filtrati"}
          >
            {allFilteredSelected ? (
              <><CheckSquare className="w-4 h-4 mr-1.5" /> Deseleziona tutti</>
            ) : (
              <><Square className="w-4 h-4 mr-1.5" /> Seleziona tutti ({filtered.length})</>
            )}
          </Button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9 w-full md:w-64" placeholder="Cerca codice..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-0 z-10 bg-primary text-primary-foreground rounded-xl p-3 flex flex-wrap items-center gap-2 shadow-lg">
          <span className="text-sm font-semibold">{selected.size} selezionati</span>
          <div className="flex-1" />
          <Button size="sm" variant="secondary" onClick={() => downloadSelected("grid")}>
            <Download className="w-4 h-4 mr-1" /> PDF griglia
          </Button>
          <Button size="sm" variant="secondary" onClick={() => downloadSelected("zip")}>
            <Download className="w-4 h-4 mr-1" /> ZIP
          </Button>
          <Button size="sm" variant="destructive" onClick={deleteSelected} disabled={deleteLabel.isPending}>
            {deleteLabel.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
            Elimina ({selected.size})
          </Button>
          <Button size="sm" variant="ghost" className="text-primary-foreground" onClick={() => setSelected(new Set())}>Annulla</Button>
        </div>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <QrCode className="w-12 h-12 mx-auto mb-2 opacity-30" />
            Nessuna etichetta. Clicca "Genera QR" per crearne.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-2 w-8">
                    <button
                      type="button"
                      onClick={toggleSelectAllFiltered}
                      title={allFilteredSelected ? "Deseleziona tutti" : "Seleziona tutti"}
                      className="inline-flex items-center justify-center hover:text-primary"
                    >
                      {allFilteredSelected ? (
                        <CheckSquare className="w-4 h-4 text-primary" />
                      ) : someFilteredSelected ? (
                        <CheckSquare className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <Square className="w-4 h-4 text-muted-foreground" />
                      )}
                    </button>
                  </th>
                  <th className="p-2 text-left">Codice</th>
                  <th className="p-2 text-left">Stato</th>
                  <th className="p-2 text-left">Link QR</th>
                  <th className="p-2 text-left">Cliente / Macchina</th>
                  <th className="p-2 text-right">Scansioni</th>
                  <th className="p-2 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l: any) => (
                  <tr key={l.id} className="border-t hover:bg-muted/30">
                    <td className="p-2">
                      <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggleSelect(l.id)} />
                    </td>
                    <td className="p-2 font-mono font-bold">{l.short_code}</td>
                    <td className="p-2">
                      <Badge variant={l.status === "assegnato" ? "default" : l.status === "disattivo" ? "secondary" : "outline"}>
                        {l.status}
                      </Badge>
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-1 max-w-[260px]">
                        <a
                          href={buildLabelUrl(l.short_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-primary hover:underline truncate"
                          title={buildLabelUrl(l.short_code)}
                        >
                          {buildLabelUrl(l.short_code)}
                        </a>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 shrink-0"
                          onClick={() => copyLink(l.short_code)}
                          title="Copia link"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <a
                          href={buildLabelUrl(l.short_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-muted shrink-0"
                          title="Apri link"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </td>
                    <td className="p-2">
                      {l.clients?.company_name ? (
                        <div>
                          <div className="font-medium">{l.clients.company_name}</div>
                          {l.machines && (
                            <div className="text-xs text-muted-foreground">
                              {l.machines.brand} {l.machines.model} {l.machines.serial_number ? `· ${l.machines.serial_number}` : ""}
                            </div>
                          )}
                          {l.client_locations?.location_name && (
                            <div className="text-xs text-muted-foreground">
                              {l.client_locations.location_name}
                              {l.client_locations.city ? ` · ${l.client_locations.city}` : ""}
                            </div>
                          )}
                        </div>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="p-2 text-right">{l.scan_count || 0}</td>
                    <td className="p-2 text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => downloadOne(l)} title="Scarica PDF">
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost"
                          onClick={() => updateStatus.mutate({ id: l.id, status: l.status === "disattivo" ? "libero" : "disattivo" })}
                          title="Disattiva/Riattiva">
                          <Power className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost"
                          onClick={() => { if (confirm("Eliminare?")) deleteLabel.mutate(l.id); }}
                          title="Elimina">
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
        </TabsContent>

        <TabsContent value="report" className="space-y-4 mt-0">
          <QrAssignmentReportTab />
        </TabsContent>
      </Tabs>

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Genera nuove etichette QR</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Quantità (1-1000)</Label>
              <Input type="number" min={1} max={1000} value={genCount} onChange={(e) => setGenCount(Math.max(1, Math.min(1000, parseInt(e.target.value) || 1)))} />
            </div>
            <p className="text-xs text-muted-foreground">
              Verranno generate {genCount} etichette con stato "libero". Potrai associarle a una stampante in seguito.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>Annulla</Button>
            <Button onClick={handleGenerate} disabled={generating}>
              {generating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Genera {genCount}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={genExcelOpen} onOpenChange={(o) => !genExcelBusy && setGenExcelOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" /> Genera QR + Esporta Excel
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Quantità (1-1000)</Label>
              <Input
                type="number"
                min={1}
                max={1000}
                value={genExcelCount}
                onChange={(e) =>
                  setGenExcelCount(Math.max(1, Math.min(1000, parseInt(e.target.value) || 1)))
                }
              />
            </div>
            <div>
              <Label className="mb-1.5 block">Copie per ogni QR</Label>
              <div className="grid grid-cols-4 gap-2">
                {([1, 2, 3, 4] as const).map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant={genExcelCopies === n ? "default" : "outline"}
                    onClick={() => setGenExcelCopies(n)}
                  >
                    {n}x
                  </Button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Ogni codice QR sarà ripetuto in righe consecutive (utile per stampare più copie della stessa etichetta).
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Verranno create <strong>{genExcelCount}</strong> nuove etichette QR
              {genExcelCopies > 1 && (
                <> · <strong>{genExcelCount * genExcelCopies}</strong> righe nel file ({genExcelCopies}x ciascuna)</>
              )}
              . Al termine sarà scaricato automaticamente l'Excel con <strong>URL</strong> e <strong>codice</strong>,
              pronto per l'abbinamento ai MIF.
            </p>
            <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              Colonne del file: <em>Contenuto QR Code</em> · <em>Codice QR</em> · <em>Generato il</em>
              {genExcelCopies > 1 && <> · <em>Copia</em></>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenExcelOpen(false)} disabled={genExcelBusy}>
              Annulla
            </Button>
            <Button onClick={handleGenerateAndExportExcel} disabled={genExcelBusy}>
              {genExcelBusy ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Genera e scarica
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5" /> Esporta etichette per cliente
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="mb-1.5 block">Cliente</Label>
              <Select value={exportClientId} onValueChange={setExportClientId}>
                <SelectTrigger>
                  <SelectValue placeholder={
                    clientsWithLabels.length === 0
                      ? "Nessun cliente con QR assegnati"
                      : "Seleziona un cliente…"
                  } />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {clientsWithLabels.map((c: any) => {
                    const counts = labelsByClient.get(c.id)!;
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="truncate max-w-[260px]">{c.company_name}</span>
                          <Badge variant="secondary" className="ml-1">
                            {counts.all} QR
                          </Badge>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-1.5 block">Quali etichette includere</Label>
              <Tabs value={exportScope} onValueChange={(v) => setExportScope(v as any)}>
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="assegnato">Assegnate</TabsTrigger>
                  <TabsTrigger value="libero">Libere</TabsTrigger>
                  <TabsTrigger value="all">Tutte</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="rounded-lg bg-muted/40 p-3 text-sm flex items-center justify-between">
              <span className="text-muted-foreground">Etichette pronte all'export</span>
              <span className="font-bold text-lg">{exportPreview.length}</span>
            </div>

            <p className="text-xs text-muted-foreground">
              Il PDF a griglia è ideale per la stampa in serie.
              Lo ZIP contiene un PDF per ogni etichetta (utile per archiviare singole stampe).
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setExportOpen(false)} disabled={exporting}>
              Annulla
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleExportByClient("zip")}
              disabled={exporting || exportPreview.length === 0}
            >
              {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
              ZIP
            </Button>
            <Button
              onClick={() => handleExportByClient("grid")}
              disabled={exporting || exportPreview.length === 0}
            >
              {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
              PDF griglia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QrAssignmentReportTab() {
  const { data: rows = [], isLoading } = useQrAssignmentLogsReport({});
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState<"all" | "assign" | "reassign" | "replace_machine_qr">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (actionFilter !== "all" && r.action !== actionFilter) return false;
      if (!q) return true;
      const hay = [
        r.qr_short_code,
        r.client_name,
        r.location_name,
        r.location_city,
        r.machine_brand,
        r.machine_model,
        r.machine_serial,
        r.ticket_number,
        r.ticket_subject,
        r.assigned_by_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, search, actionFilter]);

  const stats = useMemo(
    () => ({
      total: filtered.length,
      withTicket: filtered.filter((r) => !!r.ticket_id).length,
      machines: new Set(filtered.map((r) => r.machine_id).filter(Boolean)).size,
    }),
    [filtered]
  );

  const handlePdf = () =>
    exportQrAssignmentLogsPdf(
      filtered,
      {
        title: "Cronologia associazioni QR",
        subtitle:
          actionFilter !== "all" ? `Filtro azione: ${labelAction(actionFilter)}` : "Tutte le azioni",
      },
      `cronologia-qr-${formatDate(new Date(), "yyyyMMdd-HHmm")}.pdf`
    );
  const handleCsv = () =>
    exportQrAssignmentLogsCsv(
      filtered,
      `cronologia-qr-${formatDate(new Date(), "yyyyMMdd-HHmm")}.csv`
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Movimenti totali</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Macchine coinvolte</div>
          <div className="text-2xl font-bold">{stats.machines}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Con ticket collegato</div>
          <div className="text-2xl font-bold">{stats.withTicket}</div>
        </Card>
      </div>

      <div className="flex flex-col md:flex-row gap-2 md:items-center justify-between">
        <Tabs value={actionFilter} onValueChange={(v) => setActionFilter(v as any)}>
          <TabsList>
            <TabsTrigger value="all">Tutte</TabsTrigger>
            <TabsTrigger value="assign">Associazioni</TabsTrigger>
            <TabsTrigger value="reassign">Riassociazioni</TabsTrigger>
            <TabsTrigger value="replace_machine_qr">Sostituzioni</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9 w-full md:w-72"
              placeholder="Cerca QR, cliente, ticket, serial…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={handleCsv} disabled={filtered.length === 0}>
            <Download className="w-4 h-4 mr-1.5" /> CSV
          </Button>
          <Button onClick={handlePdf} disabled={filtered.length === 0}>
            <FileText className="w-4 h-4 mr-1.5" /> PDF
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <History className="w-12 h-12 mx-auto mb-2 opacity-30" />
            Nessun movimento trovato.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-2 text-left">Data</th>
                  <th className="p-2 text-left">Azione</th>
                  <th className="p-2 text-left">QR</th>
                  <th className="p-2 text-left">Macchina</th>
                  <th className="p-2 text-left">Cliente / Sede</th>
                  <th className="p-2 text-left">Ticket</th>
                  <th className="p-2 text-left">Origine</th>
                  <th className="p-2 text-left">Operatore</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 500).map((r) => (
                  <tr key={r.id} className="border-t hover:bg-muted/30 align-top">
                    <td className="p-2 whitespace-nowrap tabular-nums text-xs">
                      {formatDate(new Date(r.assigned_at), "dd/MM/yy HH:mm", { locale: itLocale })}
                    </td>
                    <td className="p-2">
                      <Badge variant="outline" className="text-[10px]">
                        {labelAction(r.action)}
                      </Badge>
                    </td>
                    <td className="p-2 font-mono font-bold">
                      {r.qr_short_code || "—"}
                      {r.previous_qr_short_code && (
                        <div className="text-[10px] font-normal text-muted-foreground">
                          sost. {r.previous_qr_short_code}
                        </div>
                      )}
                    </td>
                    <td className="p-2">
                      {r.machine_brand || r.machine_model ? (
                        <div>
                          <div className="font-medium">
                            {[r.machine_brand, r.machine_model].filter(Boolean).join(" ")}
                          </div>
                          {r.machine_serial && (
                            <div className="text-xs text-muted-foreground">
                              S/N {r.machine_serial}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-2">
                      {r.client_name || r.location_name ? (
                        <div>
                          {r.client_name && <div className="font-medium">{r.client_name}</div>}
                          {(r.location_name || r.location_city) && (
                            <div className="text-xs text-muted-foreground">
                              {[r.location_name, r.location_city].filter(Boolean).join(" – ")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-2">
                      {r.ticket_number ? (
                        <div>
                          <div className="font-mono text-xs font-semibold">{r.ticket_number}</div>
                          {r.ticket_subject && (
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {r.ticket_subject}
                            </div>
                          )}
                          {r.ticket_status && (
                            <Badge variant="secondary" className="text-[10px] mt-0.5">
                              {r.ticket_status}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-2 text-xs text-muted-foreground">{labelSource(r.source)}</td>
                    <td className="p-2 text-xs">{r.assigned_by_name || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > 500 && (
              <div className="p-3 text-center text-xs text-muted-foreground bg-muted/30 border-t">
                Visualizzazione limitata ai primi 500 record · Esporta PDF/CSV per la lista completa ({filtered.length})
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
