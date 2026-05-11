import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Upload,
  FileCheck2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  useUpdateDottoreProspect,
  useDottoreProspects,
} from "@/hooks/dottore/useDottoreProspects";
import {
  useCreatePraticaFromPreventivo,
  useUploadPraticaAttachment,
} from "@/hooks/dottore/useDottorePratiche";
import { useDottorePreventivi } from "@/hooks/dottore/useDottorePreventivi";

/**
 * Wizard 2 step per trasformare un preventivo accettato in commissione/pratica.
 * Step 1: Dati anagrafici e fiscali del cliente (PEC, SDI, IBAN, indirizzo).
 * Step 2: Upload documenti obbligatori (Documento identità, Visura, Preventivo firmato).
 * Al termine: crea la pratica e marca il preventivo come "in_pratica".
 */

const REQUIRED_DOCS: Array<{ key: string; label: string; hint: string }> = [
  { key: "documento_identita", label: "Documento identità", hint: "Carta d'identità o passaporto del legale rappresentante" },
  { key: "visura_camerale", label: "Visura camerale", hint: "Visura camerale aggiornata (max 6 mesi)" },
  { key: "preventivo_firmato", label: "Preventivo firmato", hint: "Copia del preventivo accettato e firmato" },
];

export default function DottoreCommissioneWizard() {
  const { preventivoId } = useParams();
  const navigate = useNavigate();

  const { data: preventivi = [] } = useDottorePreventivi();
  const { data: prospects = [] } = useDottoreProspects();

  const preventivo = useMemo(
    () => preventivi.find((p) => p.id === preventivoId),
    [preventivi, preventivoId]
  );
  const prospect = useMemo(
    () => prospects.find((p) => p.id === preventivo?.prospect_id),
    [prospects, preventivo]
  );

  const [step, setStep] = useState<1 | 2>(1);
  const [creating, setCreating] = useState(false);

  // Step 1 form
  const [form, setForm] = useState({
    ragione_sociale: "",
    partita_iva: "",
    codice_fiscale: "",
    pec: "",
    sdi_code: "",
    iban: "",
    indirizzo: "",
    cap: "",
    citta: "",
    provincia: "",
    referente: "",
    email: "",
    telefono: "",
  });

  useEffect(() => {
    if (prospect) {
      setForm((f) => ({
        ...f,
        ragione_sociale: prospect.ragione_sociale ?? "",
        partita_iva: prospect.partita_iva ?? "",
        codice_fiscale: prospect.codice_fiscale ?? "",
        indirizzo: prospect.indirizzo ?? "",
        cap: prospect.cap ?? "",
        citta: prospect.citta ?? "",
        provincia: prospect.provincia ?? "",
        referente: prospect.referente ?? "",
        email: prospect.email ?? "",
        telefono: prospect.telefono ?? "",
      }));
    }
  }, [prospect]);

  // Step 2 — uploaded files state
  const [docs, setDocs] = useState<Record<string, File | null>>({});

  const updateProspect = useUpdateDottoreProspect();
  const createPratica = useCreatePraticaFromPreventivo();
  const uploadAttachment = useUploadPraticaAttachment();

  // ============================================================
  // Validazioni
  // ============================================================
  const step1Errors = useMemo(() => {
    const e: string[] = [];
    if (!form.ragione_sociale.trim()) e.push("Ragione sociale obbligatoria");
    if (!form.partita_iva.trim() && !form.codice_fiscale.trim())
      e.push("Inserire P.IVA o Codice Fiscale");
    if (!form.pec.trim() && !form.sdi_code.trim())
      e.push("Inserire PEC o Codice SDI per fatturazione elettronica");
    if (!form.indirizzo.trim() || !form.citta.trim() || !form.cap.trim())
      e.push("Indirizzo completo (via, CAP, città) obbligatorio");
    if (!form.iban.trim()) e.push("IBAN obbligatorio per RID/SDD finanziaria");
    return e;
  }, [form]);

  const step2MissingDocs = REQUIRED_DOCS.filter((d) => !docs[d.key]);

  // ============================================================
  // Step 1 → 2
  // ============================================================
  const handleStep1Next = async () => {
    if (!prospect) {
      toast.error("Cliente non trovato sul preventivo");
      return;
    }
    if (step1Errors.length > 0) {
      toast.error(step1Errors[0]);
      return;
    }
    try {
      // Salva dati prospect (ragione_sociale, indirizzo, contatti)
      await updateProspect.mutateAsync({
        id: prospect.id,
        ragione_sociale: form.ragione_sociale,
        partita_iva: form.partita_iva || null,
        codice_fiscale: form.codice_fiscale || null,
        indirizzo: form.indirizzo,
        cap: form.cap,
        citta: form.citta,
        provincia: form.provincia,
        referente: form.referente || null,
        email: form.email || null,
        telefono: form.telefono || null,
      });
      // PEC/SDI/IBAN: campi extra del prospect — salviamo direttamente
      const { error: extraErr } = await supabase
        .from("dottore_prospects" as any)
        .update({
          pec: form.pec || null,
          sdi_code: form.sdi_code || null,
          iban: form.iban || null,
        } as any)
        .eq("id", prospect.id);
      if (extraErr) throw extraErr;
      setStep(2);
    } catch (err: any) {
      toast.error(err?.message ?? "Errore salvataggio dati");
    }
  };

  // ============================================================
  // Step 2 → Crea pratica + carica documenti
  // ============================================================
  const handleFinish = async () => {
    if (!preventivo) return;
    if (step2MissingDocs.length > 0) {
      toast.error(`Mancano documenti: ${step2MissingDocs.map((d) => d.label).join(", ")}`);
      return;
    }
    setCreating(true);
    try {
      const pratica = await createPratica.mutateAsync(preventivo.id);
      // Upload tutti i documenti
      for (const doc of REQUIRED_DOCS) {
        const file = docs[doc.key];
        if (file) {
          await uploadAttachment.mutateAsync({
            praticaId: pratica.id,
            file,
            docType: doc.key,
          });
        }
      }
      toast.success(`Pratica ${pratica.numero ?? ""} creata con successo`);
      navigate("/dottore/pratiche");
    } catch (err: any) {
      toast.error(err?.message ?? "Errore creazione pratica");
    } finally {
      setCreating(false);
    }
  };

  if (!preventivo) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <AlertCircle className="w-10 h-10 mx-auto mb-3 opacity-40" />
        Preventivo non trovato.
        <div className="mt-4">
          <Button variant="outline" onClick={() => navigate("/dottore/preventivi")}>
            Torna ai preventivi
          </Button>
        </div>
      </div>
    );
  }

  if (preventivo.status !== "accettato") {
    return (
      <div className="space-y-4">
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="py-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <div className="font-medium text-amber-900">Preventivo non accettato</div>
              <p className="text-sm text-amber-800 mt-1">
                Solo i preventivi in stato <strong>Accettato</strong> possono essere
                trasformati in commissione. Stato attuale:{" "}
                <Badge variant="outline">{preventivo.status}</Badge>
              </p>
            </div>
          </CardContent>
        </Card>
        <Button variant="outline" onClick={() => navigate("/dottore/preventivi")}>
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Indietro
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold">Trasforma in commissione</h1>
          <p className="text-xs text-muted-foreground">
            Preventivo <span className="font-mono font-semibold">{preventivo.numero}</span>{" "}
            · € {Number(preventivo.monthly_fee).toFixed(2)}/mese
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2">
        <StepBadge n={1} label="Anagrafica" active={step === 1} done={step > 1} />
        <div className="flex-1 h-0.5 bg-slate-200" />
        <StepBadge n={2} label="Documenti" active={step === 2} done={false} />
      </div>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dati anagrafici e fiscali</CardTitle>
            <p className="text-xs text-muted-foreground">
              Completa tutti i campi: serviranno per istruire la pratica di noleggio
              presso la finanziaria <strong>{preventivo.listino}</strong>.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ragione sociale *">
                <Input value={form.ragione_sociale}
                  onChange={(e) => setForm({ ...form, ragione_sociale: e.target.value })} />
              </Field>
              <Field label="P.IVA *">
                <Input value={form.partita_iva}
                  onChange={(e) => setForm({ ...form, partita_iva: e.target.value })} />
              </Field>
              <Field label="Codice Fiscale">
                <Input value={form.codice_fiscale}
                  onChange={(e) => setForm({ ...form, codice_fiscale: e.target.value })} />
              </Field>
              <Field label="PEC *">
                <Input type="email" value={form.pec}
                  onChange={(e) => setForm({ ...form, pec: e.target.value })} />
              </Field>
              <Field label="Codice SDI">
                <Input value={form.sdi_code} maxLength={7}
                  onChange={(e) => setForm({ ...form, sdi_code: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="IBAN *">
                <Input value={form.iban}
                  onChange={(e) => setForm({ ...form, iban: e.target.value.toUpperCase() })} />
              </Field>
            </div>

            <div className="pt-2 border-t">
              <div className="text-xs font-semibold text-muted-foreground mb-2">SEDE INSTALLAZIONE</div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Field label="Indirizzo *">
                    <Input value={form.indirizzo}
                      onChange={(e) => setForm({ ...form, indirizzo: e.target.value })} />
                  </Field>
                </div>
                <Field label="CAP *">
                  <Input value={form.cap} maxLength={5}
                    onChange={(e) => setForm({ ...form, cap: e.target.value })} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Città *">
                    <Input value={form.citta}
                      onChange={(e) => setForm({ ...form, citta: e.target.value })} />
                  </Field>
                </div>
                <Field label="Provincia">
                  <Input value={form.provincia} maxLength={2}
                    onChange={(e) => setForm({ ...form, provincia: e.target.value.toUpperCase() })} />
                </Field>
              </div>
            </div>

            <div className="pt-2 border-t">
              <div className="text-xs font-semibold text-muted-foreground mb-2">CONTATTI</div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Referente">
                  <Input value={form.referente}
                    onChange={(e) => setForm({ ...form, referente: e.target.value })} />
                </Field>
                <Field label="Email">
                  <Input type="email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </Field>
                <Field label="Telefono">
                  <Input value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
                </Field>
              </div>
            </div>

            {step1Errors.length > 0 && (
              <div className="rounded-md bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 space-y-0.5">
                {step1Errors.map((e) => (
                  <div key={e}>• {e}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => navigate(-1)}>
                Annulla
              </Button>
              <Button onClick={handleStep1Next} disabled={updateProspect.isPending}>
                {updateProspect.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Avanti <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documenti obbligatori</CardTitle>
            <p className="text-xs text-muted-foreground">
              Carica tutti i documenti necessari. Sono indispensabili per istruire
              la pratica di noleggio.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {REQUIRED_DOCS.map((d) => (
              <DocUploader
                key={d.key}
                label={d.label}
                hint={d.hint}
                file={docs[d.key] ?? null}
                onChange={(f) => setDocs((prev) => ({ ...prev, [d.key]: f }))}
              />
            ))}

            <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
              ℹ️ Una volta creata la pratica, il responsabile commerciale CN riceverà
              una notifica e potrà gestire il workflow di installazione.
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Indietro
              </Button>
              <Button
                onClick={handleFinish}
                disabled={creating || step2MissingDocs.length > 0}
              >
                {creating && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Crea pratica
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function StepBadge({
  n, label, active, done,
}: { n: number; label: string; active: boolean; done: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
          done
            ? "bg-emerald-500 text-white"
            : active
            ? "bg-primary text-primary-foreground"
            : "bg-slate-200 text-slate-500"
        }`}
      >
        {done ? <CheckCircle2 className="w-4 h-4" /> : n}
      </div>
      <span className={`text-xs font-medium ${active || done ? "text-foreground" : "text-muted-foreground"}`}>
        {label}
      </span>
    </div>
  );
}

interface DocUploaderProps {
  label: string;
  hint: string;
  file: File | null;
  onChange: (file: File | null) => void;
}

function DocUploader({ label, hint, file, onChange }: DocUploaderProps) {
  const inputId = `doc-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="border rounded-lg p-3 flex items-center gap-3">
      <div
        className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
          file ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
        }`}
      >
        {file ? <FileCheck2 className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-[11px] text-muted-foreground truncate">
          {file ? file.name : hint}
        </div>
      </div>
      <input
        id={inputId}
        type="file"
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      <label htmlFor={inputId}>
        <Button asChild size="sm" variant={file ? "outline" : "default"}>
          <span>{file ? "Cambia" : "Carica"}</span>
        </Button>
      </label>
    </div>
  );
}