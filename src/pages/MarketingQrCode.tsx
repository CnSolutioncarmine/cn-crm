import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Plus, QrCode, Eye, Activity, Search, Loader2 } from "lucide-react";
import { useQrCodes, type QrCode as QrCodeType } from "@/hooks/useQrCodes";
import { QrCodeList } from "@/components/marketing/qr-code/QrCodeList";
import { QrCodeDialog } from "@/components/marketing/qr-code/QrCodeDialog";
import { QrCodeAnalytics } from "@/components/marketing/qr-code/QrCodeAnalytics";

export default function MarketingQrCode() {
  const { data: qrs = [], isLoading } = useQrCodes();
  const [filter, setFilter] = useState<"all" | "static" | "dynamic" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<QrCodeType | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [analyticsQr, setAnalyticsQr] = useState<QrCodeType | null>(null);

  const filtered = useMemo(() => {
    let list = [...qrs];
    if (filter === "static") list = list.filter((q) => !q.is_dynamic);
    else if (filter === "dynamic") list = list.filter((q) => q.is_dynamic);
    else if (filter === "inactive") list = list.filter((q) => !q.is_active);
    else list = list.filter((q) => q.is_active);
    const s = search.trim().toLowerCase();
    if (s) list = list.filter((q) => q.name.toLowerCase().includes(s) || q.description?.toLowerCase().includes(s));
    return list;
  }, [qrs, filter, search]);

  const stats = useMemo(() => {
    const active = qrs.filter((q) => q.is_active);
    const totalScans = qrs.reduce((s, q) => s + (q.scan_count || 0), 0);
    const top = [...qrs].sort((a, b) => (b.scan_count || 0) - (a.scan_count || 0))[0];
    return {
      total: qrs.length,
      active: active.length,
      dynamic: qrs.filter((q) => q.is_dynamic).length,
      scans: totalScans,
      topName: top?.name || "—",
      topScans: top?.scan_count || 0,
    };
  }, [qrs]);

  const handleEdit = (qr: QrCodeType) => { setEditing(qr); setDialogOpen(true); };
  const handleNew = () => { setEditing(null); setDialogOpen(true); };

  return (
    <div className="container mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 max-w-7xl">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-col sm:flex-row mb-4">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
            <QrCode className="w-6 h-6 text-primary" /> QR Code
          </h1>
          <p className="text-sm text-muted-foreground">
            Crea QR statici o dinamici con tracciamento scansioni.
          </p>
        </div>
        <Button onClick={handleNew} className="w-full sm:w-auto">
          <Plus className="w-4 h-4 mr-2" /> Nuovo QR
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Totali</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground">Attivi</div>
          <div className="text-2xl font-bold text-primary">{stats.active}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground flex items-center gap-1"><Eye className="w-3 h-3" /> Scansioni</div>
          <div className="text-2xl font-bold">{stats.scans}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted-foreground flex items-center gap-1"><Activity className="w-3 h-3" /> Top QR</div>
          <div className="text-sm font-semibold truncate">{stats.topName}</div>
          <div className="text-[11px] text-muted-foreground">{stats.topScans} scansioni</div>
        </Card>
      </div>

      {/* Filter + search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)} className="flex-1">
          <TabsList>
            <TabsTrigger value="all">Tutti</TabsTrigger>
            <TabsTrigger value="static">Statici</TabsTrigger>
            <TabsTrigger value="dynamic">Dinamici</TabsTrigger>
            <TabsTrigger value="inactive">Disattivati</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cerca…" className="pl-9" />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <QrCodeList items={filtered} onEdit={handleEdit} onAnalytics={setAnalyticsQr} />
      )}

      <QrCodeDialog open={dialogOpen} onOpenChange={setDialogOpen} qr={editing} />

      <Sheet open={!!analyticsQr} onOpenChange={(v) => !v && setAnalyticsQr(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{analyticsQr?.name}</SheetTitle>
            <SheetDescription>Statistiche scansioni</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <QrCodeAnalytics qr={analyticsQr} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}