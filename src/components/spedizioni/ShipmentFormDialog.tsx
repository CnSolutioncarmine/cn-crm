import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useShippingZones } from "@/hooks/useShippingZones";
import { useCreateShipment, useUpdateShipment, Shipment } from "@/hooks/useShipments";
import { useFindZone } from "@/hooks/useZoneCities";
import { TonerLevelInput } from "./TonerLevelInput";
import { AddressAutocomplete } from "./AddressAutocomplete";
import { MPSDeviceSearch } from "./MPSDeviceSearch";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Truck, MapPin, Package, FileText, Printer } from "lucide-react";

type DeliveryPriority = "normale" | "urgente";
type ShipmentType = "toner" | "cancelleria";

interface ShipmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipment: Shipment | null;
}

const DAYS = [
  { value: "lunedi", label: "Lunedì" },
  { value: "martedi", label: "Martedì" },
  { value: "mercoledi", label: "Mercoledì" },
  { value: "giovedi", label: "Giovedì" },
  { value: "venerdi", label: "Venerdì" },
  { value: "sabato", label: "Sabato" },
];

interface TonerData {
  nero: { livello: number | null; dataEsaurimento: string; copertura: number | null; scorta: number; coperturaDisabled: boolean; daSpedire: boolean };
  magenta: { livello: number | null; dataEsaurimento: string; copertura: number | null; scorta: number; coperturaDisabled: boolean; daSpedire: boolean };
  giallo: { livello: number | null; dataEsaurimento: string; copertura: number | null; scorta: number; coperturaDisabled: boolean; daSpedire: boolean };
  ciano: { livello: number | null; dataEsaurimento: string; copertura: number | null; scorta: number; coperturaDisabled: boolean; daSpedire: boolean };
  vaschetta: { livello: number | null; dataEsaurimento: string; scorta: number; daSpedire: boolean };
  tamburo: { livello: number | null; dataEsaurimento: string; scorta: number; daSpedire: boolean };
}

const initialTonerData: TonerData = {
  nero: { livello: null, dataEsaurimento: "", copertura: null, scorta: 0, coperturaDisabled: false, daSpedire: false },
  magenta: { livello: null, dataEsaurimento: "", copertura: null, scorta: 0, coperturaDisabled: false, daSpedire: false },
  giallo: { livello: null, dataEsaurimento: "", copertura: null, scorta: 0, coperturaDisabled: false, daSpedire: false },
  ciano: { livello: null, dataEsaurimento: "", copertura: null, scorta: 0, coperturaDisabled: false, daSpedire: false },
  vaschetta: { livello: null, dataEsaurimento: "", scorta: 0, daSpedire: false },
  tamburo: { livello: null, dataEsaurimento: "", scorta: 0, daSpedire: false },
};

// Sede logistica default (può essere modificata nelle impostazioni)
const SEDE_LOGISTICA = {
  lat: 41.0826,
  lon: 14.2508,
  indirizzo: "Via Roma 1, Caserta",
};

export function ShipmentFormDialog({
  open,
  onOpenChange,
  shipment,
}: ShipmentFormDialogProps) {
  const { data: zones } = useShippingZones();
  const createShipment = useCreateShipment();
  const updateShipment = useUpdateShipment();
  const findZone = useFindZone();

  const [formData, setFormData] = useState({
    cliente: "",
    indirizzo: "",
    citta: "",
    cap: "",
    provincia: "CE",
    zona_id: null as number | null,
    giorno: "",
    priorita: "normale" as DeliveryPriority,
    note: "",
    ddt: "",
    telefono: "",
    email: "",
    alert: false,
    ordine_giro: 1,
    distanza_km: 0,
    matricola: "",
    modello: "",
  });

  const [toner, setToner] = useState<TonerData>(initialTonerData);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [shipmentType, setShipmentType] = useState<ShipmentType>("toner");

  useEffect(() => {
    if (shipment) {
      const s = shipment as any;
      setFormData({
        cliente: shipment.cliente,
        indirizzo: shipment.indirizzo,
        citta: shipment.citta,
        cap: s.cap || "",
        provincia: shipment.provincia,
        zona_id: shipment.zona_id,
        giorno: shipment.giorno || "",
        priorita: shipment.priorita,
        note: shipment.note || "",
        ddt: shipment.ddt || "",
        telefono: shipment.telefono || "",
        email: shipment.email || "",
        alert: shipment.alert,
        ordine_giro: shipment.ordine_giro,
        distanza_km: shipment.distanza_km,
        matricola: s.matricola || "",
        modello: s.modello || "",
      });
      // Set shipment type
      setShipmentType(s.tipo_spedizione || "toner");
      // Load toner data from shipment
      setToner({
        nero: {
          livello: s.toner_nero_livello ?? null,
          dataEsaurimento: s.toner_nero_data_esaurimento || "",
          copertura: s.toner_nero_copertura ?? null,
          scorta: s.toner_nero_scorta ?? 0,
          coperturaDisabled: s.toner_nero_copertura === null && s.copertura_non_disponibile,
          daSpedire: s.toner_nero_da_spedire ?? false,
        },
        magenta: {
          livello: s.toner_magenta_livello ?? null,
          dataEsaurimento: s.toner_magenta_data_esaurimento || "",
          copertura: s.toner_magenta_copertura ?? null,
          scorta: s.toner_magenta_scorta ?? 0,
          coperturaDisabled: s.toner_magenta_copertura === null && s.copertura_non_disponibile,
          daSpedire: s.toner_magenta_da_spedire ?? false,
        },
        giallo: {
          livello: s.toner_giallo_livello ?? null,
          dataEsaurimento: s.toner_giallo_data_esaurimento || "",
          copertura: s.toner_giallo_copertura ?? null,
          scorta: s.toner_giallo_scorta ?? 0,
          coperturaDisabled: s.toner_giallo_copertura === null && s.copertura_non_disponibile,
          daSpedire: s.toner_giallo_da_spedire ?? false,
        },
        ciano: {
          livello: s.toner_ciano_livello ?? null,
          dataEsaurimento: s.toner_ciano_data_esaurimento || "",
          copertura: s.toner_ciano_copertura ?? null,
          scorta: s.toner_ciano_scorta ?? 0,
          coperturaDisabled: s.toner_ciano_copertura === null && s.copertura_non_disponibile,
          daSpedire: s.toner_ciano_da_spedire ?? false,
        },
        vaschetta: {
          livello: s.vaschetta_livello ?? null,
          dataEsaurimento: s.vaschetta_data_esaurimento || "",
          scorta: s.vaschetta_scorta ?? 0,
          daSpedire: s.vaschetta_da_spedire ?? false,
        },
        tamburo: {
          livello: s.tamburo_livello ?? null,
          dataEsaurimento: s.tamburo_data_esaurimento || "",
          scorta: s.tamburo_scorta ?? 0,
          daSpedire: s.tamburo_da_spedire ?? false,
        },
      });
    } else {
      setFormData({
        cliente: "",
        indirizzo: "",
        citta: "",
        cap: "",
        provincia: "CE",
        zona_id: null,
        giorno: "",
        priorita: "normale",
        note: "",
        ddt: "",
        telefono: "",
        email: "",
        alert: false,
        ordine_giro: 1,
        distanza_km: 0,
        matricola: "",
        modello: "",
      });
      setToner(initialTonerData);
      setShipmentType("toner");
    }
    setHasChanges(false);
  }, [shipment, open]);

  // Track changes
  useEffect(() => {
    if (open) {
      setHasChanges(true);
    }
  }, [formData, toner]);

  // Auto-assign zone when city changes
  useEffect(() => {
    if (formData.citta && !formData.zona_id) {
      const zoneId = findZone(formData.citta, formData.cap);
      if (zoneId) {
        setFormData(prev => ({ ...prev, zona_id: zoneId }));
        const zone = zones?.find(z => z.id === zoneId);
        if (zone) {
          setFormData(prev => ({ ...prev, giorno: zone.giorno }));
        }
      }
    }
  }, [formData.citta, formData.cap, findZone, zones]);

  // Calculate distance (simplified - you could use a geocoding API for real distances)
  const calculateDistance = (citta: string): number => {
    // Placeholder calculation - in production, use Google Maps or similar API
    const baseDistance = 10;
    const cityHash = citta.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return Math.round((baseDistance + (cityHash % 50)) * 10) / 10;
  };

  useEffect(() => {
    if (formData.citta) {
      const km = calculateDistance(formData.citta);
      setFormData(prev => ({ ...prev, distanza_km: km }));
    }
  }, [formData.citta]);

  const handleZoneFound = (zoneId: number | null, giorno: string | null) => {
    if (zoneId) {
      setFormData(prev => ({ ...prev, zona_id: zoneId }));
      const zone = zones?.find(z => z.id === zoneId);
      if (zone) {
        setFormData(prev => ({ ...prev, giorno: zone.giorno }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const data = {
      ...formData,
      tipo_spedizione: shipmentType,
      items: [] as any[],
      client_id: null as string | null,
      assigned_to: null as string | null,
      toner_nero_livello: shipmentType === "toner" ? toner.nero.livello : null,
      toner_nero_data_esaurimento: shipmentType === "toner" ? (toner.nero.dataEsaurimento || null) : null,
      toner_nero_copertura: shipmentType === "toner" ? toner.nero.copertura : null,
      toner_nero_scorta: shipmentType === "toner" ? toner.nero.scorta : 0,
      toner_nero_da_spedire: shipmentType === "toner" ? toner.nero.daSpedire : false,
      toner_magenta_livello: shipmentType === "toner" ? toner.magenta.livello : null,
      toner_magenta_data_esaurimento: shipmentType === "toner" ? (toner.magenta.dataEsaurimento || null) : null,
      toner_magenta_copertura: shipmentType === "toner" ? toner.magenta.copertura : null,
      toner_magenta_scorta: shipmentType === "toner" ? toner.magenta.scorta : 0,
      toner_magenta_da_spedire: shipmentType === "toner" ? toner.magenta.daSpedire : false,
      toner_giallo_livello: shipmentType === "toner" ? toner.giallo.livello : null,
      toner_giallo_data_esaurimento: shipmentType === "toner" ? (toner.giallo.dataEsaurimento || null) : null,
      toner_giallo_copertura: shipmentType === "toner" ? toner.giallo.copertura : null,
      toner_giallo_scorta: shipmentType === "toner" ? toner.giallo.scorta : 0,
      toner_giallo_da_spedire: shipmentType === "toner" ? toner.giallo.daSpedire : false,
      toner_ciano_livello: shipmentType === "toner" ? toner.ciano.livello : null,
      toner_ciano_data_esaurimento: shipmentType === "toner" ? (toner.ciano.dataEsaurimento || null) : null,
      toner_ciano_copertura: shipmentType === "toner" ? toner.ciano.copertura : null,
      toner_ciano_scorta: shipmentType === "toner" ? toner.ciano.scorta : 0,
      toner_ciano_da_spedire: shipmentType === "toner" ? toner.ciano.daSpedire : false,
      vaschetta_livello: shipmentType === "toner" ? toner.vaschetta.livello : null,
      vaschetta_data_esaurimento: shipmentType === "toner" ? (toner.vaschetta.dataEsaurimento || null) : null,
      vaschetta_scorta: shipmentType === "toner" ? toner.vaschetta.scorta : 0,
      vaschetta_da_spedire: shipmentType === "toner" ? toner.vaschetta.daSpedire : false,
      tamburo_livello: shipmentType === "toner" ? toner.tamburo.livello : null,
      tamburo_data_esaurimento: shipmentType === "toner" ? (toner.tamburo.dataEsaurimento || null) : null,
      tamburo_scorta: shipmentType === "toner" ? toner.tamburo.scorta : 0,
      tamburo_da_spedire: shipmentType === "toner" ? toner.tamburo.daSpedire : false,
      copertura_non_disponibile: shipmentType === "toner" ? (toner.nero.coperturaDisabled || toner.magenta.coperturaDisabled || toner.giallo.coperturaDisabled || toner.ciano.coperturaDisabled) : false,
    };

    if (shipment) {
      await updateShipment.mutateAsync({ id: shipment.id, ...data } as any);
    } else {
      await createShipment.mutateAsync(data as any);
    }

    setHasChanges(false);
    onOpenChange(false);
  };

  const handleClose = () => {
    // Now handled by DialogContent isDirty guard
    onOpenChange(false);
  };

  const confirmClose = () => {
    setShowCloseConfirm(false);
    setHasChanges(false);
    onOpenChange(false);
  };

  const selectedZone = zones?.find(z => z.id === formData.zona_id);

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" isDirty={hasChanges}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5" />
              {shipment ? "Modifica Spedizione" : "Nuova Spedizione Toner"}
            </DialogTitle>
          </DialogHeader>

        <form onSubmit={handleSubmit}>
          {/* Selezione tipo spedizione */}
          <div className="mb-6 p-4 border rounded-lg bg-muted/50">
            <Label className="text-base font-semibold mb-3 block">Tipo Spedizione</Label>
            <RadioGroup
              value={shipmentType}
              onValueChange={(val) => setShipmentType(val as ShipmentType)}
              className="flex gap-6"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="toner" id="tipo-toner" />
                <Label htmlFor="tipo-toner" className="flex items-center gap-2 cursor-pointer">
                  <Package className="h-4 w-4" />
                  Toner
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="cancelleria" id="tipo-cancelleria" />
                <Label htmlFor="tipo-cancelleria" className="flex items-center gap-2 cursor-pointer">
                  <FileText className="h-4 w-4" />
                  Cancelleria
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Tabs defaultValue="cliente" className="w-full">
            <TabsList className={`grid w-full ${shipmentType === "toner" ? "grid-cols-3" : "grid-cols-2"}`}>
              <TabsTrigger value="cliente" className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                Cliente
              </TabsTrigger>
              {shipmentType === "toner" && (
                <TabsTrigger value="toner" className="flex items-center gap-1">
                  <Package className="h-4 w-4" />
                  Livelli Toner
                </TabsTrigger>
              )}
              <TabsTrigger value="note">Note</TabsTrigger>
            </TabsList>

            {/* Tab Cliente */}
            <TabsContent value="cliente" className="space-y-4 mt-4">
              {/* Ricerca MPS Monitor (solo per toner) */}
              {shipmentType === "toner" && (
                <MPSDeviceSearch
                  selectedMatricola={formData.matricola}
                  onDeviceSelect={(device) => {
                    setFormData(prev => ({
                      ...prev,
                      cliente: device.cliente || prev.cliente,
                      matricola: device.matricola || prev.matricola,
                      modello: device.modello || prev.modello,
                      indirizzo: device.indirizzo || prev.indirizzo,
                      citta: device.citta || prev.citta,
                    }));
                    // Auto-populate toner levels if available
                    if (device.supplies) {
                      setToner(prev => ({
                        ...prev,
                        nero: { ...prev.nero, livello: device.supplies?.nero ?? prev.nero.livello },
                        magenta: { ...prev.magenta, livello: device.supplies?.magenta ?? prev.magenta.livello },
                        giallo: { ...prev.giallo, livello: device.supplies?.giallo ?? prev.giallo.livello },
                        ciano: { ...prev.ciano, livello: device.supplies?.ciano ?? prev.ciano.livello },
                      }));
                    }
                  }}
                />
              )}

              {/* Ragione sociale e DDT */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cliente">Ragione Sociale *</Label>
                  <Input
                    id="cliente"
                    value={formData.cliente}
                    onChange={(e) => setFormData({ ...formData, cliente: e.target.value })}
                    placeholder="Nome azienda"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ddt">DDT N°</Label>
                  <Input
                    id="ddt"
                    value={formData.ddt}
                    onChange={(e) => setFormData({ ...formData, ddt: e.target.value })}
                    placeholder="Numero DDT"
                  />
                </div>
              </div>

              {/* Matricola e Modello (solo per toner) */}
              {shipmentType === "toner" && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="matricola" className="flex items-center gap-2">
                      <Printer className="h-4 w-4" />
                      Matricola
                    </Label>
                    <Input
                      id="matricola"
                      value={formData.matricola}
                      onChange={(e) => setFormData({ ...formData, matricola: e.target.value })}
                      placeholder="N° seriale stampante"
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="modello">Modello Stampante</Label>
                    <Input
                      id="modello"
                      value={formData.modello}
                      onChange={(e) => setFormData({ ...formData, modello: e.target.value })}
                      placeholder="Es. Ricoh MP C3004"
                    />
                  </div>
                </div>
              )}

              {/* Indirizzo con autocomplete */}
              <AddressAutocomplete
                indirizzo={formData.indirizzo}
                citta={formData.citta}
                cap={formData.cap}
                provincia={formData.provincia}
                onAddressChange={(v) => setFormData({ ...formData, indirizzo: v })}
                onCittaChange={(v) => setFormData({ ...formData, citta: v })}
                onCapChange={(v) => setFormData({ ...formData, cap: v })}
                onProvinciaChange={(v) => setFormData({ ...formData, provincia: v })}
                onZoneFound={handleZoneFound}
              />

              {/* Zona e Giorno (auto-assegnati) */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Zona (auto)</Label>
                  <Select
                    value={formData.zona_id?.toString() || "none"}
                    onValueChange={(val) => {
                      const zoneId = val === "none" ? null : parseInt(val);
                      setFormData({ ...formData, zona_id: zoneId });
                      if (zoneId) {
                        const zone = zones?.find(z => z.id === zoneId);
                        if (zone) {
                          setFormData(prev => ({ ...prev, zona_id: zoneId, giorno: zone.giorno }));
                        }
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona zona" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nessuna zona</SelectItem>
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

                <div>
                  <Label>Giorno Consegna (auto)</Label>
                  <Input
                    value={DAYS.find(d => d.value === formData.giorno)?.label || formData.giorno || "Da assegnare"}
                    readOnly
                    className="bg-muted cursor-not-allowed"
                  />
                </div>

                <div>
                  <Label>Distanza (Km)</Label>
                  <Input
                    type="number"
                    value={formData.distanza_km}
                    onChange={(e) => setFormData({ ...formData, distanza_km: parseFloat(e.target.value) || 0 })}
                    className="bg-muted"
                  />
                </div>
              </div>

              {/* Info zona selezionata */}
              {selectedZone && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: selectedZone.colore }}
                  />
                  <span className="font-medium">{selectedZone.nome}</span>
                  <Badge variant="secondary">
                    {DAYS.find(d => d.value === selectedZone.giorno)?.label || selectedZone.giorno}
                  </Badge>
                </div>
              )}

              {/* Contatti */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="telefono">Telefono</Label>
                  <Input
                    id="telefono"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              {/* Priorità */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.priorita === "urgente"}
                    onCheckedChange={(checked) => 
                      setFormData({ ...formData, priorita: checked ? "urgente" : "normale" })
                    }
                  />
                  <Label>Spedizione Urgente</Label>
                </div>
              </div>
            </TabsContent>

            {/* Tab Toner */}
            <TabsContent value="toner" className="space-y-4 mt-4">
              {/* Grid toner con copertura */}
              <div className="grid grid-cols-2 gap-4">
                <TonerLevelInput
                  label="Nero (K)"
                  color="nero"
                  livello={toner.nero.livello}
                  onLivelloChange={(v) => setToner({ ...toner, nero: { ...toner.nero, livello: v } })}
                  dataEsaurimento={toner.nero.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, nero: { ...toner.nero, dataEsaurimento: v } })}
                  copertura={toner.nero.copertura}
                  onCoperturaChange={(v) => setToner({ ...toner, nero: { ...toner.nero, copertura: v } })}
                  scorta={toner.nero.scorta}
                  onScortaChange={(v) => setToner({ ...toner, nero: { ...toner.nero, scorta: v } })}
                  showCopertura
                  coperturaDisabled={toner.nero.coperturaDisabled}
                  onCoperturaDisabledChange={(v) => setToner({ ...toner, nero: { ...toner.nero, coperturaDisabled: v, copertura: v ? null : toner.nero.copertura } })}
                  daSpedire={toner.nero.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, nero: { ...toner.nero, daSpedire: v } })}
                />

                <TonerLevelInput
                  label="Magenta (M)"
                  color="magenta"
                  livello={toner.magenta.livello}
                  onLivelloChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, livello: v } })}
                  dataEsaurimento={toner.magenta.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, dataEsaurimento: v } })}
                  copertura={toner.magenta.copertura}
                  onCoperturaChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, copertura: v } })}
                  scorta={toner.magenta.scorta}
                  onScortaChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, scorta: v } })}
                  showCopertura
                  coperturaDisabled={toner.magenta.coperturaDisabled}
                  onCoperturaDisabledChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, coperturaDisabled: v, copertura: v ? null : toner.magenta.copertura } })}
                  daSpedire={toner.magenta.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, magenta: { ...toner.magenta, daSpedire: v } })}
                />

                <TonerLevelInput
                  label="Giallo (Y)"
                  color="giallo"
                  livello={toner.giallo.livello}
                  onLivelloChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, livello: v } })}
                  dataEsaurimento={toner.giallo.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, dataEsaurimento: v } })}
                  copertura={toner.giallo.copertura}
                  onCoperturaChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, copertura: v } })}
                  scorta={toner.giallo.scorta}
                  onScortaChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, scorta: v } })}
                  showCopertura
                  coperturaDisabled={toner.giallo.coperturaDisabled}
                  onCoperturaDisabledChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, coperturaDisabled: v, copertura: v ? null : toner.giallo.copertura } })}
                  daSpedire={toner.giallo.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, giallo: { ...toner.giallo, daSpedire: v } })}
                />

                <TonerLevelInput
                  label="Ciano (C)"
                  color="ciano"
                  livello={toner.ciano.livello}
                  onLivelloChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, livello: v } })}
                  dataEsaurimento={toner.ciano.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, dataEsaurimento: v } })}
                  copertura={toner.ciano.copertura}
                  onCoperturaChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, copertura: v } })}
                  scorta={toner.ciano.scorta}
                  onScortaChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, scorta: v } })}
                  showCopertura
                  coperturaDisabled={toner.ciano.coperturaDisabled}
                  onCoperturaDisabledChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, coperturaDisabled: v, copertura: v ? null : toner.ciano.copertura } })}
                  daSpedire={toner.ciano.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, ciano: { ...toner.ciano, daSpedire: v } })}
                />
              </div>

              {/* Vaschetta e Tamburo (senza copertura) */}
              <div className="grid grid-cols-2 gap-4">
                <TonerLevelInput
                  label="Vaschetta Recupero"
                  color="vaschetta"
                  livello={toner.vaschetta.livello}
                  onLivelloChange={(v) => setToner({ ...toner, vaschetta: { ...toner.vaschetta, livello: v } })}
                  dataEsaurimento={toner.vaschetta.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, vaschetta: { ...toner.vaschetta, dataEsaurimento: v } })}
                  scorta={toner.vaschetta.scorta}
                  onScortaChange={(v) => setToner({ ...toner, vaschetta: { ...toner.vaschetta, scorta: v } })}
                  daSpedire={toner.vaschetta.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, vaschetta: { ...toner.vaschetta, daSpedire: v } })}
                />

                <TonerLevelInput
                  label="Tamburo"
                  color="tamburo"
                  livello={toner.tamburo.livello}
                  onLivelloChange={(v) => setToner({ ...toner, tamburo: { ...toner.tamburo, livello: v } })}
                  dataEsaurimento={toner.tamburo.dataEsaurimento}
                  onDataEsaurimentoChange={(v) => setToner({ ...toner, tamburo: { ...toner.tamburo, dataEsaurimento: v } })}
                  scorta={toner.tamburo.scorta}
                  onScortaChange={(v) => setToner({ ...toner, tamburo: { ...toner.tamburo, scorta: v } })}
                  daSpedire={toner.tamburo.daSpedire}
                  onDaSpedireChange={(v) => setToner({ ...toner, tamburo: { ...toner.tamburo, daSpedire: v } })}
                />
              </div>
            </TabsContent>

            {/* Tab Note */}
            <TabsContent value="note" className="space-y-4 mt-4">
              <div>
                <Label htmlFor="note">Note</Label>
                <Textarea
                  id="note"
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  rows={4}
                  placeholder="Inserisci eventuali note..."
                />
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.alert}
                  onCheckedChange={(checked) => setFormData({ ...formData, alert: checked })}
                />
                <Label>Segnala come urgente/alert</Label>
              </div>
            </TabsContent>
          </Tabs>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-6 border-t mt-6">
            <Button type="button" variant="outline" onClick={handleClose}>
              Annulla
            </Button>
            <Button type="submit" disabled={createShipment.isPending || updateShipment.isPending}>
              {shipment ? "Salva Modifiche" : "Crea Spedizione"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog open={showCloseConfirm} onOpenChange={setShowCloseConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Conferma chiusura</AlertDialogTitle>
          <AlertDialogDescription>
            Hai inserito dei dati nel modulo. Sei sicuro di voler chiudere senza salvare?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continua modifica</AlertDialogCancel>
          <AlertDialogAction onClick={confirmClose}>Chiudi senza salvare</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
