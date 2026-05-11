import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FilePlus2, FileText, Eye, Briefcase, Pencil, History, CircleCheck, Download } from "lucide-react";
import { useDottorePreventivi, type DottorePreventivo } from "@/hooks/dottore/useDottorePreventivi";
import { useDottoreVendors } from "@/hooks/dottore/useDottoreVendors";
import { PreventivoEditDialog } from "@/components/dottore/preventivi/PreventivoEditDialog";
import { PreventivoStatusDialog } from "@/components/dottore/preventivi/PreventivoStatusDialog";
import { PreventivoHistoryDialog } from "@/components/dottore/preventivi/PreventivoHistoryDialog";
import { PreventivoPdfPreviewDialog } from "@/components/dottore/preventivi/PreventivoPdfPreviewDialog";
import { useNavigate } from "react-router-dom";
import { CONFIGURATION_LABEL } from "@/components/dottore/wizard/types";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  bozza: { label: "Bozza", color: "bg-slate-200 text-slate-800" },
  inviato: { label: "Inviato", color: "bg-blue-100 text-blue-800" },
  accettato: { label: "Accettato", color: "bg-emerald-100 text-emerald-800" },
  rifiutato: { label: "Rifiutato", color: "bg-amber-100 text-amber-800" },
  perso: { label: "Perso", color: "bg-rose-100 text-rose-800" },
  in_pratica: { label: "In pratica", color: "bg-violet-100 text-violet-800" },
  archiviato: { label: "Archiviato", color: "bg-slate-100 text-slate-600" },
};

export default function DottorePreventivi() {
  const [filter, setFilter] = useState("all");
  const { data: preventivi = [], isLoading } = useDottorePreventivi(filter);
  const { data: vendors = [] } = useDottoreVendors();
  const vendorMap = new Map(
    vendors.map((v: any) => [v.user_id, v.display_name || v.email || "—"])
  );
  const navigate = useNavigate();
  const [editTarget, setEditTarget] = useState<DottorePreventivo | null>(null);
  const [statusTarget, setStatusTarget] = useState<DottorePreventivo | null>(null);
  const [historyTarget, setHistoryTarget] = useState<DottorePreventivo | null>(null);
  const [previewTarget, setPreviewTarget] = useState<DottorePreventivo | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Preventivi</h1>
          <p className="text-sm text-muted-foreground">{preventivi.length} risultati</p>
        </div>
        <Button asChild>
          <Link to="/dottore/nuovo-preventivo"><FilePlus2 className="w-4 h-4 mr-1.5" /> Nuovo</Link>
        </Button>
      </div>

      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">Tutti</TabsTrigger>
          <TabsTrigger value="bozza">Bozza</TabsTrigger>
          <TabsTrigger value="inviato">Inviati</TabsTrigger>
          <TabsTrigger value="accettato">Accettati</TabsTrigger>
          <TabsTrigger value="perso">Persi</TabsTrigger>
          <TabsTrigger value="in_pratica">In pratica</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading && <div className="text-sm text-muted-foreground">Caricamento…</div>}

      {!isLoading && preventivi.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
            Nessun preventivo trovato.
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {preventivi.map((p) => {
          const st = STATUS_LABEL[p.status] ?? STATUS_LABEL.bozza;
          return (
            <Card key={p.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-3 space-y-2">
                {/* Riga 1: numero + data */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-sm break-all">{p.numero}</span>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                    {new Date(p.created_at).toLocaleDateString("it-IT")}
                  </span>
                </div>

                {/* Riga 2: badge */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge className={st.color}>{st.label}</Badge>
                  <Badge variant="outline">{p.listino}</Badge>
                  <Badge variant="outline">{p.duration_months}m</Badge>
                </div>

                {/* Riga 3: dettagli */}
                <div className="text-xs text-muted-foreground leading-relaxed">
                  <div className="font-medium text-foreground">{p.recommended_model_code}</div>
                  <div>
                    {CONFIGURATION_LABEL[p.configuration as keyof typeof CONFIGURATION_LABEL] ?? p.configuration}
                  </div>
                  <div className="mt-0.5">
                    Vendor: <span className="font-medium text-foreground">{vendorMap.get(p.vendor_id) ?? "—"}</span>
                  </div>
                  <div className="mt-0.5">
                    <span className="font-semibold text-foreground">€ {Number(p.monthly_fee).toFixed(2)}</span>/mese
                    <span className="mx-1">·</span>
                    Provvigione vendor: <span className="font-semibold text-emerald-700">€ {Number(p.vendor_compensation).toFixed(2)}</span>
                  </div>
                </div>

                {/* Riga 4: azioni */}
                <div className="flex items-center gap-1.5 pt-1 border-t flex-wrap">
                  <Button
                    size="sm"
                    variant="default"
                    className="flex-1 min-w-[120px]"
                    onClick={() => setPreviewTarget(p)}
                  >
                    <Download className="w-4 h-4 mr-1.5" />
                    PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditTarget(p)} title="Modifica" className="h-9 w-9 p-0">
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setStatusTarget(p)} title="Cambia stato" className="h-9 w-9 p-0">
                    <CircleCheck className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setHistoryTarget(p)} title="Storico" className="h-9 w-9 p-0">
                    <History className="w-4 h-4" />
                  </Button>
                  {p.status === "accettato" && (
                    <Button
                      size="sm"
                      onClick={() => navigate(`/dottore/commissione/${p.id}`)}
                      className="w-full mt-1"
                    >
                      <Briefcase className="w-4 h-4 mr-1.5" />
                      Commissione
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <PreventivoEditDialog
        preventivo={editTarget}
        open={!!editTarget}
        onOpenChange={(o) => !o && setEditTarget(null)}
      />
      <PreventivoStatusDialog
        preventivo={statusTarget}
        open={!!statusTarget}
        onOpenChange={(o) => !o && setStatusTarget(null)}
      />
      <PreventivoHistoryDialog
        preventivoId={historyTarget?.id ?? null}
        numero={historyTarget?.numero}
        open={!!historyTarget}
        onOpenChange={(o) => !o && setHistoryTarget(null)}
      />
      <PreventivoPdfPreviewDialog
        preventivoId={previewTarget?.id ?? null}
        numero={previewTarget?.numero}
        status={previewTarget?.status}
        open={!!previewTarget}
        onOpenChange={(o) => !o && setPreviewTarget(null)}
      />
    </div>
  );
}