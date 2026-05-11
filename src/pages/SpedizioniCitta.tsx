import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Building2, Search } from "lucide-react";
import { useShippingZones } from "@/hooks/useShippingZones";
import {
  useZoneCities,
  useCreateZoneCity,
  useDeleteZoneCity,
  ZoneCity,
} from "@/hooks/useZoneCities";

export default function SpedizioniCitta() {
  const { data: zones } = useShippingZones();
  const { data: cities, isLoading } = useZoneCities();
  const createCity = useCreateZoneCity();
  const deleteCity = useDeleteZoneCity();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterZona, setFilterZona] = useState<string>("");
  const [formData, setFormData] = useState({
    citta: "",
    provincia: "CE",
    zona_id: 0,
  });

  const filteredCities = cities?.filter((city) => {
    const matchesSearch = city.citta.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesZone = filterZona ? city.zona_id?.toString() === filterZona : true;
    return matchesSearch && matchesZone;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createCity.mutateAsync(formData);
    setDialogOpen(false);
    setFormData({ citta: "", provincia: "CE", zona_id: 0 });
  };

  const handleDelete = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questa associazione città-zona?")) {
      deleteCity.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Associazione Città-Zone
          </CardTitle>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Aggiungi Città
          </Button>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca città..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterZona || "all"} onValueChange={(val) => setFilterZona(val === "all" ? "" : val)}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Tutte le zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le zone</SelectItem>
                {zones?.map((zone) => (
                  <SelectItem key={zone.id} value={zone.id.toString()}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: zone.colore }}
                      />
                      {zone.nome}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
          ) : filteredCities?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nessuna città configurata. Aggiungi una città per associarla a una zona.
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Città</TableHead>
                    <TableHead>Provincia</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead className="w-[80px]">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCities?.map((city) => (
                    <TableRow key={city.id}>
                      <TableCell className="font-medium">{city.citta}</TableCell>
                      <TableCell>{city.provincia}</TableCell>
                      <TableCell>
                        {city.shipping_zones ? (
                          <Badge
                            variant="outline"
                            style={{
                              borderColor: city.shipping_zones.colore,
                              color: city.shipping_zones.colore,
                            }}
                          >
                            {city.shipping_zones.nome}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(city.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aggiungi Città</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="citta">Nome Città *</Label>
              <Input
                id="citta"
                value={formData.citta}
                onChange={(e) => setFormData({ ...formData, citta: e.target.value })}
                placeholder="Es: Caserta, Napoli..."
                required
              />
            </div>

            <div>
              <Label htmlFor="provincia">Provincia</Label>
              <Input
                id="provincia"
                value={formData.provincia}
                onChange={(e) => setFormData({ ...formData, provincia: e.target.value.toUpperCase() })}
                maxLength={2}
                placeholder="CE"
              />
            </div>

            <div>
              <Label htmlFor="zona">Zona *</Label>
              <Select
                value={formData.zona_id?.toString() || ""}
                onValueChange={(val) => setFormData({ ...formData, zona_id: parseInt(val) })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona zona" />
                </SelectTrigger>
                <SelectContent>
                  {zones?.map((zone) => (
                    <SelectItem key={zone.id} value={zone.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: zone.colore }}
                        />
                        {zone.nome}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createCity.isPending || !formData.zona_id}>
                Aggiungi
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
