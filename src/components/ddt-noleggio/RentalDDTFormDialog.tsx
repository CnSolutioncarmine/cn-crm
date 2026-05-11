import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { Plus, Trash2, Loader2, Check, ChevronsUpDown } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useClients } from "@/hooks/useClients";
import { useContractsByClient } from "@/hooks/useContracts";
import { useProducts, useCreateProduct } from "@/hooks/useProducts";
import { useCreateRentalDDT } from "@/hooks/useRentalDDTs";
import { supabase } from "@/integrations/supabase/client";

interface Line {
  product_id: string | null;
  description: string;
  quantity: number;
  unit_cost: number;
  position: number;
}

interface Props { open: boolean; onOpenChange: (o: boolean) => void; defaultContractId?: string; defaultClientId?: string; }

export function RentalDDTFormDialog({ open, onOpenChange, defaultContractId, defaultClientId }: Props) {
  const { data: clients = [] } = useClients();
  const [clientId, setClientId] = useState<string>(defaultClientId || "");
  const [locationId, setLocationId] = useState<string>("");
  const [contractId, setContractId] = useState<string>(defaultContractId || "");
  const [machineId, setMachineId] = useState<string>("");
  const [clientOpen, setClientOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [productOpenIdx, setProductOpenIdx] = useState<number | null>(null);
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", sku: "", purchase_price: 0, brand: "", model: "" });
  const [pendingLineIdx, setPendingLineIdx] = useState<number | null>(null);
  const [ddtDate, setDdtDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [externalDdtNumber, setExternalDdtNumber] = useState("");
  const [transportReason, setTransportReason] = useState("Consegna materiali noleggio");
  const [transportNotes, setTransportNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [locations, setLocations] = useState<any[]>([]);

  const { data: contracts = [] } = useContractsByClient(clientId || null);
  const { data: products = [] } = useProducts();
  const createDDT = useCreateRentalDDT();
  const createProduct = useCreateProduct();

  useEffect(() => {
    if (!clientId) { setLocations([]); return; }
    (async () => {
      const { data } = await supabase.from("client_locations").select("id, location_name, address, city, postal_code, province").eq("client_id", clientId);
      setLocations(data || []);
    })();
  }, [clientId]);

  useEffect(() => {
    const c: any = contracts.find((x: any) => x.id === contractId);
    if (c?.machine_id) setMachineId(c.machine_id);
  }, [contractId, contracts]);

  const addLine = () => setLines((p) => [...p, { product_id: null, description: "", quantity: 1, unit_cost: 0, position: p.length }]);
  const removeLine = (i: number) => setLines((p) => p.filter((_, idx) => idx !== i));
  const updateLine = (i: number, patch: Partial<Line>) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const onPickProduct = (i: number, productId: string) => {
    const p: any = products.find((x: any) => x.id === productId);
    if (!p) return;
    updateLine(i, {
      product_id: p.id,
      description: `${p.sku ? p.sku + " — " : ""}${p.name || p.description || ""}`.trim(),
      unit_cost: Number(p.purchase_price || p.last_purchase_price || 0),
    });
    setProductOpenIdx(null);
  };

  const handleCreateProduct = async () => {
    if (!newProduct.name.trim()) return toast.error("Nome articolo obbligatorio");
    try {
      const created = await createProduct.mutateAsync({
        name: newProduct.name.trim(),
        sku: newProduct.sku || undefined,
        brand: newProduct.brand || undefined,
        model: newProduct.model || undefined,
        product_category: "cancelleria",
        purchase_price: Number(newProduct.purchase_price) || 0,
        is_manual: true,
        is_active: true,
      });
      if (pendingLineIdx !== null) {
        updateLine(pendingLineIdx, {
          product_id: created.id,
          description: `${created.sku ? created.sku + " — " : ""}${created.name}`.trim(),
          unit_cost: Number(created.purchase_price || 0),
        });
      }
      setNewProductOpen(false);
      setNewProduct({ name: "", sku: "", purchase_price: 0, brand: "", model: "" });
      setPendingLineIdx(null);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const total = lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unit_cost || 0), 0);

  const selectedClient: any = clients.find((c: any) => c.id === clientId);
  const selectedLocation: any = locations.find((l: any) => l.id === locationId);
  const selectedContract: any = contracts.find((c: any) => c.id === contractId);

  const handleSubmit = async (confirm: boolean) => {
    if (!clientId) return toast.error("Seleziona un cliente");
    if (lines.length === 0) return toast.error("Aggiungi almeno una riga");
    if (lines.some((l) => !l.description.trim())) return toast.error("Descrizione riga obbligatoria");
    try {
      const ddt = await createDDT.mutateAsync({
        ddt_date: ddtDate,
        client_id: clientId,
        client_location_id: locationId || null,
        contract_id: contractId || null,
        machine_id: machineId || null,
        transport_reason: transportReason || null,
        transport_notes: transportNotes || null,
        notes: notes || null,
        external_ddt_number: externalDdtNumber.trim() || null,
        lines,
      });
      if (confirm && ddt?.id) {
        await supabase.from("rental_ddts" as any).update({ status: "confirmed" }).eq("id", ddt.id);
      }
      toast.success(confirm ? "DDT confermato e costo registrato" : "Bozza salvata");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nuovo DDT Conto Noleggio</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div><Label>Cliente *</Label>
            <Popover open={clientOpen} onOpenChange={setClientOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                  <span className="truncate">{selectedClient?.company_name || "Seleziona cliente"}</span>
                  <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                <Command>
                  <CommandInput placeholder="Cerca cliente..." />
                  <CommandList>
                    <CommandEmpty>Nessun cliente trovato</CommandEmpty>
                    <CommandGroup>
                      {clients.map((c: any) => (
                        <CommandItem key={c.id} value={c.company_name} onSelect={() => { setClientId(c.id); setLocationId(""); setContractId(""); setClientOpen(false); }}>
                          <Check className={cn("mr-2 h-4 w-4", clientId === c.id ? "opacity-100" : "opacity-0")} />
                          {c.company_name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div><Label>Sede di consegna</Label>
            <Popover open={locationOpen} onOpenChange={setLocationOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" disabled={!clientId} className="w-full justify-between font-normal">
                  <span className="truncate">{selectedLocation ? `${selectedLocation.location_name || selectedLocation.address} — ${selectedLocation.city}` : "Sede legale"}</span>
                  <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                <Command>
                  <CommandInput placeholder="Cerca sede..." />
                  <CommandList>
                    <CommandEmpty>Nessuna sede</CommandEmpty>
                    <CommandGroup>
                      {locations.map((l: any) => (
                        <CommandItem key={l.id} value={`${l.location_name || ""} ${l.address || ""} ${l.city || ""}`} onSelect={() => { setLocationId(l.id); setLocationOpen(false); }}>
                          <Check className={cn("mr-2 h-4 w-4", locationId === l.id ? "opacity-100" : "opacity-0")} />
                          {(l.location_name || l.address)} — {l.city}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div><Label>Contratto</Label>
            <Popover open={contractOpen} onOpenChange={setContractOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" disabled={!clientId} className="w-full justify-between font-normal">
                  <span className="truncate">{selectedContract?.contract_number || (clientId ? "Seleziona contratto" : "Prima scegli cliente")}</span>
                  <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                <Command>
                  <CommandInput placeholder="Cerca contratto..." />
                  <CommandList>
                    <CommandEmpty>Nessun contratto</CommandEmpty>
                    <CommandGroup>
                      {contracts.map((c: any) => (
                        <CommandItem key={c.id} value={c.contract_number} onSelect={() => { setContractId(c.id); setContractOpen(false); }}>
                          <Check className={cn("mr-2 h-4 w-4", contractId === c.id ? "opacity-100" : "opacity-0")} />
                          {c.contract_number}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div><Label>Data DDT</Label><Input type="date" value={ddtDate} onChange={(e) => setDdtDate(e.target.value)} /></div>
          <div><Label>N° DDT Business Cube</Label><Input placeholder="Es. 1234/26" value={externalDdtNumber} onChange={(e) => setExternalDdtNumber(e.target.value)} /></div>
          <div className="md:col-span-2"><Label>Motivo del trasporto</Label><Input value={transportReason} onChange={(e) => setTransportReason(e.target.value)} /></div>
          <div className="md:col-span-2"><Label>Note trasporto</Label><Textarea rows={2} value={transportNotes} onChange={(e) => setTransportNotes(e.target.value)} /></div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <Label>Articoli</Label>
            <Button size="sm" variant="outline" onClick={addLine}><Plus className="h-3 w-3 mr-1" />Riga</Button>
          </div>
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end border rounded p-2">
                <div className="col-span-4">
                  <Label className="text-xs">Prodotto (opz.)</Label>
                  <Popover open={productOpenIdx === i} onOpenChange={(o) => setProductOpenIdx(o ? i : null)}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" role="combobox" size="sm" className="w-full justify-between font-normal h-8">
                        <span className="truncate text-xs">
                          {(() => { const p: any = products.find((x: any) => x.id === l.product_id); return p ? `${p.sku ? p.sku + " — " : ""}${p.name}` : "Da catalogo"; })()}
                        </span>
                        <ChevronsUpDown className="h-3 w-3 opacity-50 shrink-0" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                      <Command>
                        <CommandInput placeholder="Cerca articolo..." />
                        <CommandList>
                          <CommandEmpty>
                            <div className="p-2 text-center">
                              <p className="text-xs text-muted-foreground mb-2">Nessun articolo trovato</p>
                              <Button size="sm" variant="outline" onClick={() => { setPendingLineIdx(i); setProductOpenIdx(null); setNewProductOpen(true); }}>
                                <Plus className="h-3 w-3 mr-1" />Crea nuovo articolo
                              </Button>
                            </div>
                          </CommandEmpty>
                          <CommandGroup>
                            <CommandItem value="__new__" onSelect={() => { setPendingLineIdx(i); setProductOpenIdx(null); setNewProductOpen(true); }}>
                              <Plus className="mr-2 h-4 w-4 text-primary" />
                              <span className="text-primary font-medium">Crea nuovo articolo</span>
                            </CommandItem>
                            {products.map((p: any) => (
                              <CommandItem key={p.id} value={`${p.sku || ""} ${p.name || ""} ${p.brand || ""} ${p.model || ""}`} onSelect={() => onPickProduct(i, p.id)}>
                                <Check className={cn("mr-2 h-4 w-4", l.product_id === p.id ? "opacity-100" : "opacity-0")} />
                                <span className="truncate">{p.sku ? `${p.sku} — ` : ""}{p.name}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="col-span-4"><Label className="text-xs">Descrizione *</Label><Input className="h-8" value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} /></div>
                <div className="col-span-1"><Label className="text-xs">Qtà</Label><Input type="number" className="h-8" value={l.quantity} onChange={(e) => updateLine(i, { quantity: parseFloat(e.target.value) || 0 })} /></div>
                <div className="col-span-2"><Label className="text-xs">Costo unit. €</Label><Input type="number" step="0.01" className="h-8" value={l.unit_cost} onChange={(e) => updateLine(i, { unit_cost: parseFloat(e.target.value) || 0 })} /></div>
                <div className="col-span-1 text-right"><Button size="icon" variant="ghost" onClick={() => removeLine(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
                <div className="col-span-12 text-right text-xs text-muted-foreground">Totale riga: € {(l.quantity * l.unit_cost).toFixed(2)}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-right font-bold">TOTALE: € {total.toFixed(2)}</div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button variant="secondary" onClick={() => handleSubmit(false)} disabled={createDDT.isPending}>{createDDT.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Salva bozza</Button>
          <Button onClick={() => handleSubmit(true)} disabled={createDDT.isPending}>Conferma e registra costo</Button>
        </DialogFooter>
      </DialogContent>

      <Dialog open={newProductOpen} onOpenChange={setNewProductOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Nuovo Articolo</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome *</Label><Input value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>SKU / Codice</Label><Input value={newProduct.sku} onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} /></div>
              <div><Label>Costo €</Label><Input type="number" step="0.01" value={newProduct.purchase_price} onChange={(e) => setNewProduct({ ...newProduct, purchase_price: parseFloat(e.target.value) || 0 })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Brand</Label><Input value={newProduct.brand} onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })} /></div>
              <div><Label>Modello</Label><Input value={newProduct.model} onChange={(e) => setNewProduct({ ...newProduct, model: e.target.value })} /></div>
            </div>
            <p className="text-xs text-muted-foreground">L'articolo verrà creato in catalogo come "manuale" nella categoria Cancelleria. Potrai modificarlo dal catalogo prodotti.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewProductOpen(false)}>Annulla</Button>
            <Button onClick={handleCreateProduct} disabled={createProduct.isPending}>
              {createProduct.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Crea articolo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
