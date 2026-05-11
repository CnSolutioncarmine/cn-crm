import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { History, Search, Download, Calendar, Package } from "lucide-react";
import { useShipmentHistory } from "@/hooks/useShipments";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export default function SpedizioniStorico() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: history, isLoading } = useShipmentHistory({
    cliente: searchQuery || undefined,
    from: dateFrom || undefined,
    to: dateTo || undefined,
  });

  const clearFilters = () => {
    setSearchQuery("");
    setDateFrom("");
    setDateTo("");
  };

  const exportCSV = () => {
    if (!history?.length) return;

    const headers = ["Data Consegna", "Cliente", "Indirizzo", "Città", "Zona", "Consegnato", "DDT"];
    const rows = history.map((h) => {
      const consegnato: string[] = [];
      if (h.toner_nero_da_spedire) consegnato.push(`K:${h.toner_nero_livello ?? 0}%`);
      if (h.toner_magenta_da_spedire) consegnato.push(`M:${h.toner_magenta_livello ?? 0}%`);
      if (h.toner_giallo_da_spedire) consegnato.push(`Y:${h.toner_giallo_livello ?? 0}%`);
      if (h.toner_ciano_da_spedire) consegnato.push(`C:${h.toner_ciano_livello ?? 0}%`);
      if (h.vaschetta_da_spedire) consegnato.push(`VAS:${h.vaschetta_livello ?? 0}%`);
      if (h.tamburo_da_spedire) consegnato.push(`TAM:${h.tamburo_livello ?? 0}%`);
      
      return [
        format(new Date(h.delivery_date), "dd/MM/yyyy HH:mm"),
        h.cliente,
        h.indirizzo,
        `${h.citta} (${h.provincia})`,
        h.shipping_zones?.nome || "-",
        consegnato.length > 0 ? consegnato.join("; ") : "Cancelleria",
        h.ddt || "-",
      ];
    });

    const csv = [headers.join(","), ...rows.map(r => r.map(c => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `storico-spedizioni-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Storico Spedizioni
          </CardTitle>
          <Button variant="outline" onClick={exportCSV} disabled={!history?.length}>
            <Download className="h-4 w-4 mr-2" />
            Esporta CSV
          </Button>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca cliente..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[150px]"
              />
              <span className="text-muted-foreground">-</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[150px]"
              />
            </div>

            {(searchQuery || dateFrom || dateTo) && (
              <Button variant="ghost" onClick={clearFilters}>
                Pulisci
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
          ) : history?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nessuna spedizione completata trovata
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data Consegna</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Indirizzo</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead>Consegnato (Livelli %)</TableHead>
                    <TableHead>DDT</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history?.map((item) => {
                    const h = item as any;
                    const isLowLevel = (level: number | null) => level !== null && level <= 15;
                    
                    return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium">
                          {format(new Date(item.delivery_date), "dd MMM yyyy", { locale: it })}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(item.delivery_date), "HH:mm", { locale: it })}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{item.cliente}</div>
                        {item.telefono && (
                          <div className="text-xs text-muted-foreground">{item.telefono}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>{item.indirizzo}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.citta} ({item.provincia})
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.shipping_zones ? (
                          <Badge
                            variant="outline"
                            style={{
                              borderColor: item.shipping_zones.colore,
                              color: item.shipping_zones.colore,
                            }}
                          >
                            {item.shipping_zones.nome}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {h.tipo_spedizione === "toner" || h.toner_nero_da_spedire || h.toner_magenta_da_spedire || h.toner_giallo_da_spedire || h.toner_ciano_da_spedire || h.vaschetta_da_spedire || h.tamburo_da_spedire ? (
                          <div className="flex flex-wrap gap-1">
                            {h.toner_nero_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.toner_nero_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-gray-400 text-gray-600 bg-gray-50'}`}>
                                <span className="font-semibold">K</span>
                                <span>{h.toner_nero_livello ?? 0}%</span>
                              </div>
                            )}
                            {h.toner_magenta_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.toner_magenta_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-pink-400 text-pink-600 bg-pink-50'}`}>
                                <span className="font-semibold">M</span>
                                <span>{h.toner_magenta_livello ?? 0}%</span>
                              </div>
                            )}
                            {h.toner_giallo_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.toner_giallo_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-yellow-400 text-yellow-700 bg-yellow-50'}`}>
                                <span className="font-semibold">Y</span>
                                <span>{h.toner_giallo_livello ?? 0}%</span>
                              </div>
                            )}
                            {h.toner_ciano_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.toner_ciano_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-cyan-400 text-cyan-600 bg-cyan-50'}`}>
                                <span className="font-semibold">C</span>
                                <span>{h.toner_ciano_livello ?? 0}%</span>
                              </div>
                            )}
                            {h.vaschetta_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.vaschetta_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-gray-300 text-gray-500 bg-gray-50'}`}>
                                <span className="font-semibold">VAS</span>
                                <span>{h.vaschetta_livello ?? 0}%</span>
                              </div>
                            )}
                            {h.tamburo_da_spedire && (
                              <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(h.tamburo_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-green-400 text-green-600 bg-green-50'}`}>
                                <span className="font-semibold">TAM</span>
                                <span>{h.tamburo_livello ?? 0}%</span>
                              </div>
                            )}
                            {!h.toner_nero_da_spedire && !h.toner_magenta_da_spedire && 
                             !h.toner_giallo_da_spedire && !h.toner_ciano_da_spedire && 
                             !h.vaschetta_da_spedire && !h.tamburo_da_spedire && (
                              <span className="text-muted-foreground text-xs">Nessuno</span>
                            )}
                          </div>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            <Package className="h-3 w-3 mr-1" />
                            Cancelleria
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-sm">{item.ddt || "-"}</span>
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {history && history.length > 0 && (
            <div className="mt-4 text-sm text-muted-foreground">
              Totale: {history.length} spedizioni completate
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}