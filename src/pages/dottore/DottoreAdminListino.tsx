import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, AlertTriangle, Check, X, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useDottoreRentalRates,
  useDottorePrinterModels,
  useUpdateDottoreRentalRate,
  type RentalRatePatch,
} from "@/hooks/dottore/useDottoreCatalog";
import { toast } from "sonner";
import type { RentalRate } from "@/lib/dottore/types";
import { cn } from "@/lib/utils";
import { CONFIGURATION_LABEL } from "@/components/dottore/wizard/types";

type EditDraft = {
  monthly_fee: string;
  vendor_compensation: string;
  mono_copies_included: string;
  color_copies_included: string;
};

export default function DottoreAdminListino() {
  const { data: rates, isLoading } = useDottoreRentalRates();
  const { data: models } = useDottorePrinterModels();
  const updateRate = useUpdateDottoreRentalRate();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [showOnlyReview, setShowOnlyReview] = useState(false);

  const reviewCount = useMemo(
    () => (rates ?? []).filter((r) => r.needs_review).length,
    [rates]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rates ?? []).filter(
      (r) =>
        (!showOnlyReview || r.needs_review) &&
        (!q ||
          r.model_code.toLowerCase().includes(q) ||
          r.listino.toLowerCase().includes(q) ||
          r.configuration.toLowerCase().includes(q))
    );
  }, [rates, search, showOnlyReview]);

  const startEdit = (r: RentalRate) => {
    setEditingId(r.id);
    setDraft({
      monthly_fee: String(r.monthly_fee),
      vendor_compensation: String(r.vendor_compensation),
      mono_copies_included: String(r.mono_copies_included),
      color_copies_included: String(r.color_copies_included),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const saveEdit = async (r: RentalRate) => {
    if (!draft) return;
    const patch: RentalRatePatch = {};
    const mf = Number(draft.monthly_fee.replace(",", "."));
    const vc = Number(draft.vendor_compensation.replace(",", "."));
    const mc = Number(draft.mono_copies_included);
    const cc = Number(draft.color_copies_included);
    if (Number.isNaN(mf) || mf < 0) return toast.error("Canone non valido");
    if (Number.isNaN(vc) || vc < 0) return toast.error("Provvigione non valida");
    if (Number.isNaN(mc) || mc < 0) return toast.error("Copie mono non valide");
    if (Number.isNaN(cc) || cc < 0) return toast.error("Copie colore non valide");
    if (mf !== Number(r.monthly_fee)) patch.monthly_fee = mf;
    if (vc !== Number(r.vendor_compensation)) patch.vendor_compensation = vc;
    if (mc !== r.mono_copies_included) patch.mono_copies_included = mc;
    if (cc !== r.color_copies_included) patch.color_copies_included = cc;
    if (Object.keys(patch).length === 0) {
      cancelEdit();
      return;
    }
    try {
      await updateRate.mutateAsync({ id: r.id, patch });
      toast.success("Riga aggiornata");
      cancelEdit();
    } catch (e: any) {
      toast.error(e?.message ?? "Errore aggiornamento");
    }
  };

  const toggleReview = async (r: RentalRate) => {
    try {
      await updateRate.mutateAsync({
        id: r.id,
        patch: { needs_review: !r.needs_review },
      });
      toast.success(r.needs_review ? "Riga marcata come OK" : "Riga marcata da rivedere");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Listino canoni</h1>
          <p className="text-sm text-muted-foreground">
            {models?.length ?? 0} modelli · {rates?.length ?? 0} righe tariffa
            {" "}· clicca su una cella per modificarla
          </p>
        </div>
        {reviewCount > 0 && (
          <button
            type="button"
            onClick={() => setShowOnlyReview((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              showOnlyReview
                ? "border-amber-400 bg-amber-100 text-amber-900"
                : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            )}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {reviewCount} da rivedere {showOnlyReview ? "· solo queste" : ""}
          </button>
        )}
      </div>

      <Input
        placeholder="Cerca per modello, listino o allestimento..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-md"
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tariffe attive</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Modello</th>
                  <th className="px-3 py-2 text-left">Allestimento</th>
                  <th className="px-3 py-2 text-center">Mesi</th>
                  <th className="px-3 py-2 text-right">Mono</th>
                  <th className="px-3 py-2 text-right">Colore</th>
                  <th className="px-3 py-2 text-right">Canone</th>
                  <th className="px-3 py-2 text-right">Provv.</th>
                  <th className="px-3 py-2 text-center">Listino</th>
                  <th className="px-3 py-2 text-center">Stato</th>
                  <th className="px-3 py-2 text-center w-28">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const editing = editingId === r.id;
                  return (
                    <tr
                      key={r.id}
                      className={cn(
                        "border-t",
                        editing ? "bg-blue-50" : "hover:bg-slate-50",
                        r.needs_review && !editing && "bg-amber-50/40"
                      )}
                    >
                      <td className="px-3 py-2 font-medium">{r.model_code}</td>
                      <td className="px-3 py-2">
                        {CONFIGURATION_LABEL[r.configuration as keyof typeof CONFIGURATION_LABEL] ?? r.configuration}
                      </td>
                      <td className="px-3 py-2 text-center">{r.duration_months}</td>
                      <td className="px-3 py-2 text-right">
                        {editing ? (
                          <Input
                            type="number"
                            value={draft!.mono_copies_included}
                            onChange={(e) =>
                              setDraft({ ...draft!, mono_copies_included: e.target.value })
                            }
                            className="h-8 text-right w-24 ml-auto"
                          />
                        ) : (
                          r.mono_copies_included.toLocaleString("it-IT")
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {editing ? (
                          <Input
                            type="number"
                            value={draft!.color_copies_included}
                            onChange={(e) =>
                              setDraft({ ...draft!, color_copies_included: e.target.value })
                            }
                            className="h-8 text-right w-24 ml-auto"
                          />
                        ) : r.color_copies_included > 0 ? (
                          r.color_copies_included.toLocaleString("it-IT")
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {editing ? (
                          <Input
                            type="number"
                            step="0.01"
                            value={draft!.monthly_fee}
                            onChange={(e) =>
                              setDraft({ ...draft!, monthly_fee: e.target.value })
                            }
                            className="h-8 text-right w-24 ml-auto"
                          />
                        ) : (
                          <>€ {Number(r.monthly_fee).toFixed(2)}</>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right text-emerald-700">
                        {editing ? (
                          <Input
                            type="number"
                            step="0.01"
                            value={draft!.vendor_compensation}
                            onChange={(e) =>
                              setDraft({ ...draft!, vendor_compensation: e.target.value })
                            }
                            className="h-8 text-right w-24 ml-auto"
                          />
                        ) : (
                          <>€ {Number(r.vendor_compensation).toFixed(2)}</>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Badge variant="outline" className="font-normal">
                          {r.listino}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => toggleReview(r)}
                          title={r.review_notes ?? "Marca / smarca come da rivedere"}
                          className="inline-flex"
                        >
                          {r.needs_review ? (
                            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-200 cursor-pointer">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Da rivedere
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              OK
                            </Badge>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-center">
                        {editing ? (
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 px-2"
                              onClick={() => saveEdit(r)}
                              disabled={updateRate.isPending}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2"
                              onClick={cancelEdit}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-slate-500 hover:text-primary"
                            onClick={() => startEdit(r)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center py-8 text-muted-foreground">
                      Nessuna riga trovata.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}