import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Loader2, FileUp, Upload, ArrowLeft, AlertTriangle, Link2, Unlink, Sparkles } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useUpsertDeviceConfig, useMachineDeviceConfigs, type TicketDeviceConfig } from "@/hooks/useTicketDeviceConfigs";
import { toast } from "sonner";
import * as pdfjsLib from "pdfjs-dist";
// @ts-ignore
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = PdfWorker;

const IP_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

interface PcRow {
  pc_name: string;
  pc_username: string;
  pc_ip: string;
  driver_installed: string;
  confidence: "high" | "medium" | "low";
}
interface ScanRow {
  pc_name: string;
  scan_protocol: string;
  shared_folder_name: string;
  shared_folder_path: string;
  confidence: "high" | "medium" | "low";
}
interface MatchRow {
  pc_index: number;
  scan_index: number;
  score: number;
  reason: string;
}
interface ComputerRow {
  pc_name: string;
  pc_username: string;
  pc_ip: string;
  driver_installed: string;
  scan_protocol: string;
  shared_folder_name: string;
  shared_folder_path: string;
  confidence: "high" | "medium" | "low";
  _source: "pc" | "scan";
  _pc_index: number;
  _scan_index: number;
  _ip_valid: boolean;
  _selected: boolean;
  _action: "create" | "update" | "skip";
  _existing_id?: string;
  _existing_name?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machineId: string;
  ticketId?: string;
}

type Step = "upload" | "match" | "preview" | "importing";

function normalizeName(s: string): string {
  return (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^0+/, "");
}

async function pdfToImages(file: File): Promise<string[]> {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const images: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 2200;
    const scale = Math.min(3, targetWidth / baseViewport.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    // White background to avoid black artifacts on transparent regions
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
    // Light contrast enhancement only — keep colors intact for Gemini vision
    try {
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = img.data;
      const contrast = 1.25; // mild boost
      const intercept = 128 * (1 - contrast);
      for (let p = 0; p < d.length; p += 4) {
        d[p] = Math.max(0, Math.min(255, d[p] * contrast + intercept));
        d[p + 1] = Math.max(0, Math.min(255, d[p + 1] * contrast + intercept));
        d[p + 2] = Math.max(0, Math.min(255, d[p + 2] * contrast + intercept));
      }
      ctx.putImageData(img, 0, 0);
    } catch (e) { /* keep original */ }
    images.push(canvas.toDataURL("image/jpeg", 0.92));
  }
  return images;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export function ImportPcFromPdfDialog({ open, onOpenChange, machineId, ticketId }: Props) {
  const [step, setStep] = useState<Step>("upload");
  const [analyzing, setAnalyzing] = useState(false);
  const [pcList, setPcList] = useState<PcRow[]>([]);
  const [scanList, setScanList] = useState<ScanRow[]>([]);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [rows, setRows] = useState<ComputerRow[]>([]);
  const [progress, setProgress] = useState(0);
  const upsert = useUpsertDeviceConfig();
  const { data: existing = [] } = useMachineDeviceConfigs(machineId);

  const reset = () => {
    setStep("upload");
    setPcList([]); setScanList([]); setMatches([]); setRows([]);
    setProgress(0); setAnalyzing(false);
  };

  const matchExisting = (name: string, ip: string): TicketDeviceConfig | null => {
    const n = normalizeName(name);
    if (n) {
      const byName = existing.find((e) => normalizeName(e.pc_name || "") === n);
      if (byName) return byName;
    }
    if (ip) {
      const byIp = existing.find((e) => (e.pc_ip || "").trim() === ip.trim());
      if (byIp) return byIp;
    }
    return null;
  };

  const buildComputersFromMatches = (
    pcs: PcRow[], scans: ScanRow[], ms: MatchRow[]
  ): ComputerRow[] => {
    const scanByPc = new Map<number, number>();
    for (const m of ms) if (m.pc_index >= 0) scanByPc.set(m.pc_index, m.scan_index);
    const out: ComputerRow[] = [];
    pcs.forEach((p, pi) => {
      const si = scanByPc.get(pi);
      const s = si !== undefined ? scans[si] : null;
      const name = (p.pc_name || s?.pc_name || "").trim();
      const ip = (p.pc_ip || "").trim();
      const ex = matchExisting(name, ip);
      out.push({
        pc_name: name,
        pc_username: (p.pc_username || "").trim(),
        pc_ip: ip,
        driver_installed: (p.driver_installed || "").trim(),
        scan_protocol: (s?.scan_protocol || "").trim().toUpperCase(),
        shared_folder_name: (s?.shared_folder_name || "").trim(),
        shared_folder_path: (s?.shared_folder_path || "").trim(),
        confidence: (s ? minConf(p.confidence, s.confidence) : p.confidence) as any,
        _source: "pc",
        _pc_index: pi,
        _scan_index: si ?? -1,
        _ip_valid: !ip || IP_RE.test(ip),
        _selected: true,
        _action: ex ? "update" : "create",
        _existing_id: ex?.id,
        _existing_name: ex?.pc_name || undefined,
      });
    });
    ms.filter((m) => m.pc_index === -1).forEach((m) => {
      const s = scans[m.scan_index];
      const name = (s.pc_name || "").trim();
      const ex = matchExisting(name, "");
      out.push({
        pc_name: name,
        pc_username: "",
        pc_ip: "",
        driver_installed: "",
        scan_protocol: (s.scan_protocol || "").trim().toUpperCase(),
        shared_folder_name: (s.shared_folder_name || "").trim(),
        shared_folder_path: (s.shared_folder_path || "").trim(),
        confidence: s.confidence,
        _source: "scan",
        _pc_index: -1,
        _scan_index: m.scan_index,
        _ip_valid: true,
        _selected: true,
        _action: ex ? "update" : "create",
        _existing_id: ex?.id,
        _existing_name: ex?.pc_name || undefined,
      });
    });
    return out;
  };

  const handleFile = async (file: File) => {
    if (file.type !== "application/pdf") { toast.error("Carica un file PDF"); return; }
    if (file.size > 15 * 1024 * 1024) { toast.error("PDF troppo grande (max 15 MB)"); return; }
    setAnalyzing(true);
    try {
      const images = await pdfToImages(file);
      const batches = chunk(images, 4);
      const responses = await Promise.all(batches.map((imgs) =>
        supabase.functions.invoke("extract-pc-from-pdf", { body: { images: imgs } })
      ));
      const allPc: PcRow[] = [];
      const allScan: ScanRow[] = [];
      for (const r of responses) {
        if (r.error) throw r.error;
        const d: any = r.data;
        if (Array.isArray(d?.pc_list)) allPc.push(...d.pc_list);
        if (Array.isArray(d?.scan_list)) allScan.push(...d.scan_list);
      }
      // Dedup pc_list across batches by normalized name
      const m = new Map<string, PcRow>();
      for (const p of allPc) {
        const k = normalizeName(p.pc_name) || `__${m.size}`;
        if (m.has(k)) {
          const e = m.get(k)!;
          if (!e.pc_username && p.pc_username) e.pc_username = p.pc_username;
          if (!e.pc_ip && p.pc_ip) e.pc_ip = p.pc_ip;
          if (!e.driver_installed && p.driver_installed) e.driver_installed = p.driver_installed;
        } else m.set(k, { ...p });
      }
      const pcs = Array.from(m.values());
      // Recompute matches client-side (simple, mirror server logic)
      const ms = recomputeMatches(pcs, allScan);
      if (pcs.length === 0 && allScan.length === 0) {
        toast.warning("Nessun PC riconosciuto nel PDF");
        setAnalyzing(false);
        return;
      }
      setPcList(pcs);
      setScanList(allScan);
      setMatches(ms);
      setRows(buildComputersFromMatches(pcs, allScan, ms));
      setStep("match");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Errore nell'estrazione");
    } finally {
      setAnalyzing(false);
    }
  };

  // Reassign: link scan_index to a chosen pc_index (or -1 to unmatch)
  const reassignMatch = (scan_index: number, pc_index: number) => {
    setMatches((prev) => {
      const next = prev.map((m) => ({ ...m }));
      // remove scan_index from any current
      const idx = next.findIndex((m) => m.scan_index === scan_index);
      if (idx >= 0) next.splice(idx, 1);
      // remove existing assignment of pc_index if linking
      if (pc_index >= 0) {
        const dup = next.findIndex((m) => m.pc_index === pc_index);
        if (dup >= 0) {
          // bump previous assignment to unmatched
          const old = next[dup];
          next[dup] = { ...old, pc_index: -1, score: 0, reason: "manual-unmatched" };
        }
      }
      next.push({ scan_index, pc_index, score: pc_index >= 0 ? 1 : 0, reason: pc_index >= 0 ? "manual" : "unmatched" });
      // rebuild rows
      setRows(buildComputersFromMatches(pcList, scanList, next));
      return next;
    });
  };

  const updateRow = (i: number, key: keyof ComputerRow, value: any) => {
    setRows((p) => p.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
  };

  const allSelected = rows.length > 0 && rows.every((r) => r._selected);
  const toggleAll = (v: boolean) => setRows((p) => p.map((r) => ({ ...r, _selected: v })));

  const handleImport = async () => {
    const selected = rows.filter((r) => r._selected && r._action !== "skip");
    if (selected.length === 0) { toast.error("Nessuna riga da importare"); return; }
    setStep("importing");
    setProgress(0);
    let created = 0, updated = 0, fail = 0;
    for (let i = 0; i < selected.length; i++) {
      const r = selected[i];
      try {
        const base: any = {
          machine_id: machineId,
          ticket_id: ticketId || null,
          pc_name: r.pc_name,
          pc_username: r.pc_username,
          pc_ip: r.pc_ip,
          driver_installed: r.driver_installed,
          scan_protocol: r.scan_protocol,
          shared_folder_name: r.shared_folder_name,
          shared_folder_path: r.shared_folder_path,
          mps_installed: false,
        };
        if (r._action === "update" && r._existing_id) {
          const ex = existing.find((e) => e.id === r._existing_id);
          // field-level merge: don't overwrite existing values with empty
          const payload: any = { id: r._existing_id, machine_id: machineId };
          for (const k of ["pc_name","pc_username","pc_ip","driver_installed","scan_protocol","shared_folder_name","shared_folder_path"]) {
            const v = (base as any)[k];
            if (v) payload[k] = v;
            else if (ex) payload[k] = (ex as any)[k];
          }
          await upsert.mutateAsync(payload);
          updated++;
        } else {
          await upsert.mutateAsync(base);
          created++;
        }
      } catch (e) {
        console.error(e);
        fail++;
      }
      setProgress(Math.round(((i + 1) / selected.length) * 100));
    }
    const msg = `${created} creati, ${updated} aggiornati${fail ? `, ${fail} errori` : ""}`;
    fail === 0 ? toast.success(msg) : toast.warning(msg);
    onOpenChange(false);
    setTimeout(reset, 300);
  };

  const unmatchedScans = useMemo(
    () => matches.filter((m) => m.pc_index === -1).map((m) => ({ m, s: scanList[m.scan_index] })),
    [matches, scanList]
  );
  const lowConfMatches = useMemo(
    () => matches.filter((m) => m.pc_index >= 0 && m.score > 0 && m.score < 0.85),
    [matches]
  );
  const goodMatches = useMemo(
    () => matches.filter((m) => m.pc_index >= 0 && m.score >= 0.85),
    [matches]
  );
  const pcsWithoutScan = useMemo(() => {
    const matchedPcIdx = new Set(matches.filter((m) => m.pc_index >= 0).map((m) => m.pc_index));
    return pcList.map((p, i) => ({ p, i })).filter(({ i }) => !matchedPcIdx.has(i));
  }, [matches, pcList]);

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setTimeout(reset, 300); }}>
      <DialogContent className="max-w-6xl max-h-[92vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5" />
            Importa PC da PDF
          </DialogTitle>
          <DialogDescription>
            Carica un verbale: l'AI estrae PC e scansioni, poi puoi verificare match e duplicati.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="py-8">
            <label className="flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-lg p-10 cursor-pointer hover:bg-muted/30 transition">
              {analyzing ? (
                <>
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Analisi del PDF in corso (handwriting OCR)...</p>
                  <p className="text-xs text-muted-foreground">Pre-processing immagini + estrazione AI</p>
                </>
              ) : (
                <>
                  <Upload className="h-10 w-10 text-muted-foreground" />
                  <p className="text-sm font-medium">Clicca per scegliere un PDF</p>
                  <p className="text-xs text-muted-foreground">Verbale di installazione, max 15 MB</p>
                </>
              )}
              <input type="file" accept="application/pdf" className="hidden" disabled={analyzing}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </label>
          </div>
        )}

        {step === "match" && (
          <div className="flex-1 overflow-auto space-y-4">
            <div className="flex items-center justify-between sticky top-0 bg-background py-2 z-10">
              <div className="text-sm">
                <span className="font-medium">{pcList.length}</span> PC ·{" "}
                <span className="font-medium">{scanList.length}</span> scansioni ·{" "}
                <span className="font-medium">{matches.filter((m) => m.pc_index >= 0).length}</span> match
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep("upload")}>
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Cambia PDF
              </Button>
            </div>

            {lowConfMatches.length > 0 && (
              <div className="border rounded-lg p-3 bg-yellow-50 dark:bg-yellow-950/20">
                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-yellow-700 dark:text-yellow-400">
                  <AlertTriangle className="h-4 w-4" /> Match a bassa confidenza ({lowConfMatches.length})
                </div>
                <div className="space-y-1 text-xs">
                  {lowConfMatches.map((m) => (
                    <div key={m.scan_index} className="flex items-center gap-2">
                      <Badge variant="outline">PC: {pcList[m.pc_index]?.pc_name || "—"}</Badge>
                      <Link2 className="h-3 w-3" />
                      <Badge variant="outline">Scan: {scanList[m.scan_index]?.pc_name || "—"}</Badge>
                      <span className="text-muted-foreground">({m.reason}, {Math.round(m.score * 100)}%)</span>
                      <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => reassignMatch(m.scan_index, -1)}>
                        <Unlink className="h-3 w-3 mr-1" /> Separa
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {goodMatches.length > 0 && (
              <div className="border rounded-lg p-3 bg-green-50 dark:bg-green-950/20">
                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-green-700 dark:text-green-400">
                  <Link2 className="h-4 w-4" /> Match confermati ({goodMatches.length})
                </div>
                <div className="space-y-1 text-xs">
                  {goodMatches.map((m) => (
                    <div key={m.scan_index} className="flex items-center gap-2">
                      <Badge variant="outline">PC: {pcList[m.pc_index]?.pc_name || "—"}</Badge>
                      <Link2 className="h-3 w-3" />
                      <Badge variant="outline">Scan: {scanList[m.scan_index]?.pc_name || "—"}</Badge>
                      <span className="text-muted-foreground">({m.reason}, {Math.round(m.score * 100)}%)</span>
                      <Button size="sm" variant="ghost" className="h-6 px-2 ml-auto" onClick={() => reassignMatch(m.scan_index, -1)}>
                        <Unlink className="h-3 w-3 mr-1" /> Separa
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pcsWithoutScan.length > 0 && (
              <div className="border rounded-lg p-3 bg-blue-50 dark:bg-blue-950/20">
                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                  <AlertTriangle className="h-4 w-4" /> PC senza scansione ({pcsWithoutScan.length})
                </div>
                <div className="space-y-1 text-xs">
                  {pcsWithoutScan.map(({ p, i }) => (
                    <div key={i} className="flex items-center gap-2">
                      <Badge variant="outline">{p.pc_name || `(PC #${i + 1})`}</Badge>
                      {p.pc_ip && <span className="text-muted-foreground">· {p.pc_ip}</span>}
                      {p.pc_username && <span className="text-muted-foreground">· {p.pc_username}</span>}
                      <span className="ml-auto text-muted-foreground italic">nessuna scansione configurata</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {unmatchedScans.length > 0 && (
              <div className="border rounded-lg p-3 bg-orange-50 dark:bg-orange-950/20">
                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-orange-700 dark:text-orange-400">
                  <Unlink className="h-4 w-4" /> Scansioni senza PC ({unmatchedScans.length})
                </div>
                <div className="space-y-2">
                  {unmatchedScans.map(({ m, s }) => (
                    <div key={m.scan_index} className="flex items-center gap-2 text-xs">
                      <span className="font-mono">{s.pc_name || "(senza nome)"}</span>
                      <span className="text-muted-foreground truncate max-w-md">{s.shared_folder_path}</span>
                      <Select value="" onValueChange={(v) => reassignMatch(m.scan_index, parseInt(v))}>
                        <SelectTrigger className="h-7 text-xs w-56 ml-auto"><SelectValue placeholder="Abbina a un PC..." /></SelectTrigger>
                        <SelectContent>
                          {pcList.map((p, pi) => (
                            <SelectItem key={pi} value={String(pi)}>{p.pc_name || `(PC #${pi + 1})`} {p.pc_ip ? `· ${p.pc_ip}` : ""}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs text-muted-foreground">
              Tutto a posto? Vai all'anteprima per modificare i dati e scegliere create/update.
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="flex-1 overflow-auto">
            <div className="flex items-center justify-between mb-2 sticky top-0 bg-background py-2 z-10">
              <div className="flex items-center gap-2">
                <Checkbox checked={allSelected} onCheckedChange={(v) => toggleAll(!!v)} id="sel-all" />
                <Label htmlFor="sel-all" className="text-xs">
                  Seleziona tutti ({rows.filter((r) => r._selected).length}/{rows.length})
                </Label>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep("match")}>
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Torna a match
              </Button>
            </div>
            <TooltipProvider>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-1 w-8"></th>
                      <th className="p-1 text-left">Azione</th>
                      <th className="p-1 text-left">Nome PC</th>
                      <th className="p-1 text-left">Utente</th>
                      <th className="p-1 text-left">IP</th>
                      <th className="p-1 text-left">Driver</th>
                      <th className="p-1 text-left">Proto</th>
                      <th className="p-1 text-left">Cartella</th>
                      <th className="p-1 text-left">Percorso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const lowConf = r.confidence === "low";
                      return (
                        <tr key={i} className={`border-b ${lowConf ? "bg-yellow-50 dark:bg-yellow-950/10" : ""}`}>
                          <td className="p-1">
                            <Checkbox checked={r._selected} onCheckedChange={(v) => updateRow(i, "_selected", !!v)} />
                          </td>
                          <td className="p-1">
                            <Select value={r._action} onValueChange={(v) => updateRow(i, "_action", v)}>
                              <SelectTrigger className="h-7 text-xs w-32"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="create">Crea nuovo</SelectItem>
                                {r._existing_id && (
                                  <SelectItem value="update">Aggiorna: {r._existing_name?.slice(0, 14) || "esistente"}</SelectItem>
                                )}
                                <SelectItem value="skip">Salta</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="p-1">
                            <div className="flex items-center gap-1">
                              <Input className="h-7 text-xs" value={r.pc_name} onChange={(e) => updateRow(i, "pc_name", e.target.value)} />
                              {lowConf && (
                                <Tooltip>
                                  <TooltipTrigger><AlertTriangle className="h-3 w-3 text-yellow-600" /></TooltipTrigger>
                                  <TooltipContent>Bassa confidenza OCR — verifica</TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </td>
                          <td className="p-1"><Input className="h-7 text-xs" value={r.pc_username} onChange={(e) => updateRow(i, "pc_username", e.target.value)} /></td>
                          <td className="p-1">
                            <Input className={`h-7 text-xs w-28 ${!r._ip_valid ? "border-destructive" : ""}`}
                              value={r.pc_ip}
                              onChange={(e) => {
                                const v = e.target.value;
                                updateRow(i, "pc_ip", v);
                                updateRow(i, "_ip_valid" as any, !v || IP_RE.test(v));
                              }} />
                          </td>
                          <td className="p-1"><Input className="h-7 text-xs" value={r.driver_installed} onChange={(e) => updateRow(i, "driver_installed", e.target.value)} /></td>
                          <td className="p-1">
                            <Select value={r.scan_protocol || "_none"} onValueChange={(v) => updateRow(i, "scan_protocol", v === "_none" ? "" : v)}>
                              <SelectTrigger className="h-7 text-xs w-20"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="_none">—</SelectItem>
                                <SelectItem value="SMB">SMB</SelectItem>
                                <SelectItem value="FTP">FTP</SelectItem>
                                <SelectItem value="EMAIL">EMAIL</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="p-1"><Input className="h-7 text-xs" value={r.shared_folder_name} onChange={(e) => updateRow(i, "shared_folder_name", e.target.value)} /></td>
                          <td className="p-1"><Input className="h-7 text-xs" value={r.shared_folder_path} onChange={(e) => updateRow(i, "shared_folder_path", e.target.value)} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </TooltipProvider>
          </div>
        )}

        {step === "importing" && (
          <div className="py-10 space-y-3">
            <p className="text-sm text-center text-muted-foreground">Importazione in corso...</p>
            <Progress value={progress} />
            <p className="text-xs text-center text-muted-foreground">{progress}%</p>
          </div>
        )}

        <DialogFooter>
          {step === "match" && (
            <Button onClick={() => setStep("preview")}>
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Vai all'anteprima ({rows.length})
            </Button>
          )}
          {step === "preview" && (
            <Button onClick={handleImport} disabled={rows.filter((r) => r._selected && r._action !== "skip").length === 0}>
              Importa {rows.filter((r) => r._selected && r._action !== "skip").length} PC
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function minConf(a?: string, b?: string): string {
  const order: Record<string, number> = { low: 0, medium: 1, high: 2 };
  const arr = [a, b].filter(Boolean) as string[];
  if (!arr.length) return "medium";
  return arr.sort((x, y) => order[x] - order[y])[0];
}

// Mirror of server matching for client-side recompute after manual edits
function recomputeMatches(pcs: PcRow[], scans: ScanRow[]): MatchRow[] {
  function lev(a: string, b: string): number {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const m: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) m[i][0] = i;
    for (let j = 0; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + c);
    }
    return m[a.length][b.length];
  }
  function score(p: PcRow, s: ScanRow): { score: number; reason: string } {
    const a = (p.pc_name || "").trim().toLowerCase();
    const b = (s.pc_name || "").trim().toLowerCase();
    if (a && b && a === b) return { score: 1, reason: "exact" };
    const na = normalizeName(p.pc_name);
    const nb = normalizeName(s.pc_name);
    if (na && nb && na === nb) return { score: 0.9, reason: "normalized" };
    const ipm = (s.shared_folder_path || "").match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
    if (ipm && p.pc_ip && ipm[1] === p.pc_ip) return { score: 0.8, reason: "ip" };
    if (na && nb && Math.max(na.length, nb.length) >= 4) {
      const d = lev(na, nb);
      if (d <= 2) return { score: 0.7, reason: "fuzzy" };
      if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return { score: 0.6, reason: "substring" };
    }
    return { score: 0, reason: "none" };
  }
  const used = new Set<number>();
  const scored = scans.map((s, si) => ({
    si,
    cands: pcs.map((p, pi) => ({ pi, ...score(p, s) })).sort((x, y) => y.score - x.score),
  }));
  scored.sort((a, b) => (b.cands[0]?.score || 0) - (a.cands[0]?.score || 0));
  const out: MatchRow[] = [];
  for (const { si, cands } of scored) {
    let chosen = null as null | { pi: number; score: number; reason: string };
    for (const c of cands) {
      if (c.score === 0) break;
      if (!used.has(c.pi)) { chosen = c; break; }
    }
    if (chosen) { used.add(chosen.pi); out.push({ pc_index: chosen.pi, scan_index: si, score: chosen.score, reason: chosen.reason }); }
    else out.push({ pc_index: -1, scan_index: si, score: 0, reason: "unmatched" });
  }
  return out;
}
