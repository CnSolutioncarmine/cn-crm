import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Calendar } from "@/components/ui/calendar";
import { useClients } from "@/hooks/useClients";
import { useFinancingBanks } from "@/hooks/useFinancingBanks";
import { useMachineModels, type MachineModel } from "@/hooks/useMachineModels";
import { useClientLocations, type ClientLocation } from "@/hooks/useClientLocations";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  useCreateMachine, 
  useUpdateMachine, 
  type Machine, 
  type CreateMachineData,
  type MachineCategory,
  hasCounters,
  CATEGORIES_WITH_COUNTERS
} from "@/hooks/useMachines";
import { Loader2, Check, ChevronsUpDown, Building2, Cpu, Link2, Plus, MapPin, ShieldCheck, CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuickCreateModelDialog } from "@/components/modelli/QuickCreateModelDialog";
import { ALL_CATEGORIES, DEVICE_TYPES, type DeviceType } from "@/lib/modelCategories";
import { ClientLocationFormDialog } from "@/components/clienti/ClientLocationFormDialog";
import { format, addMonths } from "date-fns";
import { it } from "date-fns/locale";

interface MachineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machine?: Machine | null;
  defaultClientId?: string;
  onMachineCreated?: (machine: Machine) => void;
}

// Group categories by device type for the Select
const categoryOptionsByType = DEVICE_TYPES.filter(dt => dt.value !== "all").map(dt => ({
  deviceType: dt.value as DeviceType,
  label: dt.label,
  categories: ALL_CATEGORIES.filter(c => c.deviceType === dt.value).map(c => ({
    value: c.value as MachineCategory,
    label: c.label,
  })),
}));

const defaultFormData: CreateMachineData & { model_id?: string | null } = {
  model_id: null,
  brand: "",
  model: "",
  serial_number: "",
  machine_type: "colore",
  category: "stampante",
  has_color_counter: true,
  status: "in_magazzino",
  ownership: "noleggio",
  initial_counter_bw: 0,
  initial_counter_color: 0,
  current_counter_bw: 0,
  current_counter_color: 0,
  purchase_cost: 0,
  residual_value: 0,
};

export function MachineFormDialog({ open, onOpenChange, machine, defaultClientId, onMachineCreated }: MachineFormDialogProps) {
  const [isDirty, setIsDirty] = useState(false);
  const [formData, setFormData] = useState<CreateMachineData & { model_id?: string | null }>(defaultFormData);
  const [clientComboOpen, setClientComboOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [bankComboOpen, setBankComboOpen] = useState(false);
  const [modelComboOpen, setModelComboOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [createModelDialogOpen, setCreateModelDialogOpen] = useState(false);
  const [locationComboOpen, setLocationComboOpen] = useState(false);
  const [createLocationDialogOpen, setCreateLocationDialogOpen] = useState(false);
  const [warrantyId, setWarrantyId] = useState<string>("");
  const [warrantyStartDate, setWarrantyStartDate] = useState<Date | undefined>();
  const { data: clients = [], refetch: refetchClients } = useClients();
  const { data: financingBanks = [] } = useFinancingBanks();
  const { data: machineModels = [] } = useMachineModels();
  const { data: clientLocations = [], refetch: refetchLocations } = useClientLocations(formData.client_id || null);
  const createMachine = useCreateMachine();
  const updateMachine = useUpdateMachine();

  const isEditing = !!machine;
  const showCounters = hasCounters(formData.category);
  const showColorCounter = showCounters && formData.has_color_counter;
  const showBankFields = formData.ownership === "noleggio";

  // Map category to device type for warranty filtering
  const deviceTypeMap: Record<string, string> = {
    stampante: "printing", multifunzione: "printing", plotter: "printing",
    computer: "computing", server: "computing", all_in_one: "computing",
    firewall: "networking", switch: "networking", access_point: "networking", nas: "networking",
  };
  const currentDeviceType = deviceTypeMap[formData.category || ""] || "other";

  // Fetch available warranties
  const { data: warranties = [] } = useQuery({
    queryKey: ["warranties_for_form", currentDeviceType, formData.brand],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("warranties")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return (data || []).filter((w: any) => {
        if (w.applicable_device_types?.length > 0 && !w.applicable_device_types.includes(currentDeviceType)) return false;
        if (w.applicable_brands?.length > 0 && !w.applicable_brands.some((b: string) => b.toLowerCase() === (formData.brand || "").toLowerCase())) return false;
        return true;
      });
    },
    enabled: true,
  });

  const selectedWarranty = warranties.find((w: any) => w.id === warrantyId);
  const warrantyEndDate = warrantyStartDate && selectedWarranty
    ? addMonths(warrantyStartDate, selectedWarranty.duration_months || 0)
    : null;

  // Filter machine models based on search
  const filteredModels = machineModels.filter((m) =>
    `${m.brand} ${m.model}`.toLowerCase().includes(modelSearch.toLowerCase()) ||
    m.full_name?.toLowerCase().includes(modelSearch.toLowerCase())
  );

  // Get selected model
  const selectedModel = machineModels.find(m => m.id === formData.model_id);

  // Refetch clients when dialog opens
  useEffect(() => {
    if (open) {
      refetchClients();
      setClientSearch("");
      setModelSearch("");
    }
  }, [open, refetchClients]);

  // Filter clients based on search
  const filteredClients = clients.filter((client) =>
    client.company_name.toLowerCase().includes(clientSearch.toLowerCase()) ||
    (client.business_sign?.toLowerCase().includes(clientSearch.toLowerCase()) ?? false)
  );

  useEffect(() => {
    if (machine) {
      setFormData({
        model_id: (machine as any).model_id || undefined,
        client_id: machine.client_id || undefined,
        client_location_id: (machine as any).client_location_id || undefined,
        brand: machine.brand,
        model: machine.model,
        serial_number: machine.serial_number,
        machine_type: machine.machine_type,
        category: machine.category || "stampante",
        has_color_counter: machine.has_color_counter ?? true,
        installation_date: machine.installation_date || undefined,
        installation_address: machine.installation_address || undefined,
        installation_city: machine.installation_city || undefined,
        installation_province: machine.installation_province || undefined,
        installation_cap: machine.installation_cap || undefined,
        status: machine.status,
        ownership: machine.ownership,
        ownership_bank_id: machine.ownership_bank_id || undefined,
        bank_practice_number: machine.bank_practice_number || undefined,
        initial_counter_bw: machine.initial_counter_bw,
        initial_counter_color: machine.initial_counter_color,
        current_counter_bw: machine.current_counter_bw,
        current_counter_color: machine.current_counter_color,
        mps_device_id: machine.mps_device_id || undefined,
        purchase_cost: machine.purchase_cost,
        residual_value: machine.residual_value,
        notes: machine.notes || undefined,
      });
      setWarrantyId((machine as any).warranty_id || "");
      setWarrantyStartDate((machine as any).warranty_start_date ? new Date((machine as any).warranty_start_date) : undefined);
    } else {
      setFormData({
        ...defaultFormData,
        client_id: defaultClientId || undefined,
      });
      setWarrantyId("");
      setWarrantyStartDate(undefined);
    }
    setIsDirty(false);
  }, [machine, open, defaultClientId]);

  // Handle model selection - auto-fill brand and model
  const handleModelSelect = (modelId: string | null) => {
    if (modelId) {
      const model = machineModels.find(m => m.id === modelId);
      if (model) {
        // Map machine_category to MachineCategory directly
        const knownCategories = ALL_CATEGORIES.map(c => c.value);
        const category: MachineCategory = knownCategories.includes(model.machine_category) 
          ? model.machine_category as MachineCategory 
          : "altro";

        setFormData({
          ...formData,
          model_id: modelId,
          brand: model.brand,
          model: model.model,
          has_color_counter: model.is_color,
          machine_type: model.is_color ? "colore" : "mono",
          category: category,
        });
      }
    } else {
      setFormData({
        ...formData,
        model_id: null,
      });
    }
    setModelComboOpen(false);
    setModelSearch("");
  };

  // Handle model creation from quick dialog
  const handleModelCreated = (model: MachineModel) => {
    handleModelSelect(model.id);
  };

  // When category changes, adjust has_color_counter
  const handleCategoryChange = (category: MachineCategory) => {
    const shouldHaveCounters = hasCounters(category);
    setFormData({ 
      ...formData, 
      category,
      // Reset counters if category doesn't support them
      ...(shouldHaveCounters ? {} : {
        initial_counter_bw: 0,
        initial_counter_color: 0,
        current_counter_bw: 0,
        current_counter_color: 0,
        has_color_counter: false,
        machine_type: "mono" as const,
      })
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (isEditing && machine) {
        await updateMachine.mutateAsync({ id: machine.id, ...formData });
        // Update warranty fields separately (new columns)
        if (warrantyId || machine.warranty_id) {
          await (supabase.from("machines") as any)
            .update({
              warranty_id: warrantyId || null,
              warranty_start_date: warrantyStartDate ? format(warrantyStartDate, "yyyy-MM-dd") : null,
              warranty_end_date: warrantyEndDate ? format(warrantyEndDate, "yyyy-MM-dd") : null,
              warranty_type: selectedWarranty?.name || null,
            })
            .eq("id", machine.id);
        }
      } else {
        const newMachine = await createMachine.mutateAsync(formData);
        // Save warranty on newly created machine
        if (warrantyId && newMachine?.id) {
          await (supabase.from("machines") as any)
            .update({
              warranty_id: warrantyId,
              warranty_start_date: warrantyStartDate ? format(warrantyStartDate, "yyyy-MM-dd") : null,
              warranty_end_date: warrantyEndDate ? format(warrantyEndDate, "yyyy-MM-dd") : null,
              warranty_type: selectedWarranty?.name || null,
            })
            .eq("id", newMachine.id);
        }
        onMachineCreated?.(newMachine);
      }
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const isPending = createMachine.isPending || updateMachine.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" isDirty={isDirty}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Articolo MIF" : "Nuovo Articolo MIF"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} onChange={() => setIsDirty(true)} className="space-y-6">
          {/* Associazione Modello */}
          <div className="space-y-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-medium">Associa a Modello</h3>
            </div>
            <div className="space-y-2">
              <Label>Modello Macchina</Label>
              <Popover open={modelComboOpen} onOpenChange={setModelComboOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={modelComboOpen}
                    className="w-full justify-between font-normal"
                  >
                    {selectedModel ? (
                      <div className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 text-primary" />
                        <span>{selectedModel.brand} {selectedModel.model}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Seleziona un modello (opzionale)...</span>
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0" align="start">
                  <Command shouldFilter={false}>
                    <CommandInput 
                      placeholder="Cerca modello..." 
                      value={modelSearch}
                      onValueChange={setModelSearch}
                    />
                    <CommandList>
                      <CommandEmpty className="py-3 px-4 text-center">
                        <p className="text-sm text-muted-foreground mb-2">Nessun modello trovato</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            setModelComboOpen(false);
                            setCreateModelDialogOpen(true);
                          }}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Crea nuovo modello
                        </Button>
                      </CommandEmpty>
                      <CommandGroup heading="Modelli Disponibili">
                        <CommandItem
                          value="none"
                          onSelect={() => handleModelSelect(null)}
                        >
                          <Check className={cn("mr-2 h-4 w-4", !formData.model_id ? "opacity-100" : "opacity-0")} />
                          <span className="text-muted-foreground">Nessun modello associato</span>
                        </CommandItem>
                        <CommandSeparator />
                        {filteredModels.map((model) => (
                          <CommandItem
                            key={model.id}
                            value={model.id}
                            onSelect={() => handleModelSelect(model.id)}
                          >
                            <Check className={cn("mr-2 h-4 w-4", formData.model_id === model.id ? "opacity-100" : "opacity-0")} />
                            <div className="flex items-center gap-2 flex-1">
                              <Cpu className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <span className="font-medium">{model.brand} {model.model}</span>
                                {model.full_name && (
                                  <span className="text-xs text-muted-foreground ml-2">{model.full_name}</span>
                                )}
                              </div>
                            </div>
                            {model.is_color ? (
                              <Badge variant="outline" className="ml-auto text-xs">Colore</Badge>
                            ) : (
                              <Badge variant="secondary" className="ml-auto text-xs">B/N</Badge>
                            )}
                          </CommandItem>
                        ))}
                        <CommandSeparator className="my-1" />
                        <CommandItem
                          value="create-new"
                          onSelect={() => {
                            setModelComboOpen(false);
                            setCreateModelDialogOpen(true);
                          }}
                          className="text-primary"
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Crea nuovo modello
                        </CommandItem>
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">
                Selezionando un modello, marca e modello verranno compilati automaticamente.
              </p>
            </div>
          </div>

          {/* Quick Create Model Dialog */}
          <QuickCreateModelDialog
            open={createModelDialogOpen}
            onOpenChange={setCreateModelDialogOpen}
            onModelCreated={handleModelCreated}
            initialBrand={formData.brand}
            initialModel={formData.model}
          />

          {/* Dati principali */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">Dati Articolo</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria *</Label>
                <Select
                  value={formData.category || "stampante"}
                  onValueChange={(value) => handleCategoryChange(value as MachineCategory)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptionsByType.map((group) => (
                      <div key={group.deviceType}>
                        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{group.label}</div>
                        {group.categories.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">Marca *</Label>
                <Input
                  id="brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Modello *</Label>
                <Input
                  id="model"
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="serial_number">Numero di Serie *</Label>
                <Input
                  id="serial_number"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  required
                  disabled={isEditing}
                />
              </div>
              
              {/* Show type selector only for categories with counters */}
              {showCounters && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="machine_type">Tipo Stampa</Label>
                    <Select
                      value={formData.machine_type}
                      onValueChange={(value) => {
                        const isMono = value === "mono";
                        setFormData({ 
                          ...formData, 
                          machine_type: value as any,
                          has_color_counter: !isMono,
                          // Reset color counters if switching to mono
                          ...(isMono ? { initial_counter_color: 0, current_counter_color: 0 } : {})
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="colore">Colore</SelectItem>
                        <SelectItem value="mono">Solo B/N</SelectItem>
                        <SelectItem value="mfp">MFP</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="status">Stato</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="attiva">Attivo</SelectItem>
                    <SelectItem value="in_magazzino">In Magazzino</SelectItem>
                    <SelectItem value="sospesa">Sospeso</SelectItem>
                    <SelectItem value="dismessa">Dismesso</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ownership">Proprietà</Label>
                <Select
                  value={formData.ownership}
                  onValueChange={(value) => setFormData({ 
                    ...formData, 
                    ownership: value as any,
                    // Clear bank fields if ownership is not noleggio
                    ...(value !== "noleggio" ? { ownership_bank_id: undefined, bank_practice_number: undefined } : {})
                  })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="noleggio">Noleggio</SelectItem>
                    <SelectItem value="vendita">Vendita</SelectItem>
                    <SelectItem value="comodato">Comodato</SelectItem>
                    <SelectItem value="demo">Demo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* Ownership Bank Fields - only visible for noleggio */}
            {showBankFields && (
              <div className="grid grid-cols-2 gap-4 mt-4 p-4 bg-muted/50 rounded-lg">
                <div className="col-span-2">
                  <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Proprietario Finanziario
                  </h4>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ownership_bank_id">Banca/Finanziaria Proprietaria</Label>
                  <Popover open={bankComboOpen} onOpenChange={setBankComboOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={bankComboOpen}
                        className="w-full justify-between font-normal"
                      >
                        {formData.ownership_bank_id
                          ? financingBanks.find((b) => b.id === formData.ownership_bank_id)?.name
                          : "Seleziona banca..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[300px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Cerca banca..." />
                        <CommandList>
                          <CommandEmpty>Nessuna banca trovata</CommandEmpty>
                          <CommandGroup>
                            <CommandItem
                              value="none"
                              onSelect={() => {
                                setFormData({ ...formData, ownership_bank_id: undefined });
                                setBankComboOpen(false);
                              }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", !formData.ownership_bank_id ? "opacity-100" : "opacity-0")} />
                              Nessuna (Proprietà CN Solution)
                            </CommandItem>
                            {financingBanks.map((bank) => (
                              <CommandItem
                                key={bank.id}
                                value={bank.id}
                                onSelect={() => {
                                  setFormData({ ...formData, ownership_bank_id: bank.id });
                                  setBankComboOpen(false);
                                }}
                              >
                                <Check className={cn("mr-2 h-4 w-4", formData.ownership_bank_id === bank.id ? "opacity-100" : "opacity-0")} />
                                {bank.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bank_practice_number">Numero Pratica Banca</Label>
                  <Input
                    id="bank_practice_number"
                    value={formData.bank_practice_number || ""}
                    onChange={(e) => setFormData({ ...formData, bank_practice_number: e.target.value || undefined })}
                    placeholder="Es. 2025/001234"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Cliente */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">Assegnazione Cliente</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="client_id">Cliente</Label>
                <Popover open={clientComboOpen} onOpenChange={setClientComboOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={clientComboOpen}
                      className="w-full justify-between font-normal"
                    >
                      {formData.client_id
                        ? clients.find((c) => c.id === formData.client_id)?.company_name
                        : "Cerca cliente..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0" align="start">
                    <Command shouldFilter={false}>
                      <CommandInput 
                        placeholder="Cerca cliente..." 
                        value={clientSearch}
                        onValueChange={setClientSearch}
                      />
                      <CommandList>
                        <CommandEmpty>Nessun cliente trovato</CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            value="none"
                            onSelect={() => {
                              setFormData({ 
                                ...formData, 
                                client_id: undefined,
                                client_location_id: undefined,
                                installation_address: undefined,
                                installation_city: undefined,
                                installation_province: undefined,
                                installation_cap: undefined,
                              });
                              setClientComboOpen(false);
                              setClientSearch("");
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", !formData.client_id ? "opacity-100" : "opacity-0")} />
                            Nessun cliente
                          </CommandItem>
                          {filteredClients.map((client) => (
                            <CommandItem
                              key={client.id}
                              value={client.id}
                              onSelect={() => {
                                setFormData({ 
                                  ...formData, 
                                  client_id: client.id,
                                  client_location_id: undefined,
                                  installation_address: undefined,
                                  installation_city: undefined,
                                  installation_province: undefined,
                                  installation_cap: undefined,
                                });
                                setClientComboOpen(false);
                                setClientSearch("");
                              }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", formData.client_id === client.id ? "opacity-100" : "opacity-0")} />
                              {client.company_name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label htmlFor="installation_date">Data Installazione</Label>
                <Input
                  id="installation_date"
                  type="date"
                  value={formData.installation_date || ""}
                  onChange={(e) => setFormData({ ...formData, installation_date: e.target.value || null })}
                />
              </div>
            </div>
            {/* Sede / Indirizzo Installazione */}
            {formData.client_id && (
              <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Sede Installazione
                  </h4>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateLocationDialogOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Nuova Sede
                  </Button>
                </div>
                <Select
                  value={formData.client_location_id || "none"}
                  onValueChange={(value) => {
                    if (value === "none") {
                      setFormData({
                        ...formData,
                        client_location_id: undefined,
                        installation_address: undefined,
                        installation_city: undefined,
                        installation_province: undefined,
                        installation_cap: undefined,
                      });
                    } else {
                      const loc = clientLocations.find((l) => l.id === value);
                      if (loc) {
                        setFormData({
                          ...formData,
                          client_location_id: value,
                          installation_address: loc.address || undefined,
                          installation_city: loc.city || undefined,
                          installation_province: loc.province || undefined,
                          installation_cap: loc.postal_code || undefined,
                        });
                      }
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona sede..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nessuna sede</SelectItem>
                    {clientLocations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.location_name || "Sede"} — {loc.address || ""} {loc.city || ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formData.installation_address && (
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div className="col-span-2">
                      <Label className="text-xs text-muted-foreground">Indirizzo</Label>
                      <p className="mt-0.5">{formData.installation_address}</p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Città</Label>
                      <p className="mt-0.5">{formData.installation_city || "—"} {formData.installation_province ? `(${formData.installation_province})` : ""}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ClientLocationFormDialog per creazione rapida */}
            {formData.client_id && (
              <ClientLocationFormDialog
                open={createLocationDialogOpen}
                onOpenChange={setCreateLocationDialogOpen}
                clientId={formData.client_id}
                onLocationCreated={(created) => {
                  refetchLocations();
                  setFormData({
                    ...formData,
                    client_location_id: created.id,
                    installation_address: created.address || undefined,
                    installation_city: created.city || undefined,
                    installation_province: created.province || undefined,
                    installation_cap: created.postal_code || undefined,
                  });
                }}
              />
            )}
          </div>

          {/* Contatori - solo per categorie che li supportano */}
          {showCounters && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground">Contatori</h3>
              <div className={`grid ${showColorCounter ? 'grid-cols-4' : 'grid-cols-2'} gap-4`}>
                <div className="space-y-2">
                  <Label htmlFor="initial_counter_bw">Iniziale B/N</Label>
                  <Input
                    id="initial_counter_bw"
                    type="number"
                    value={formData.initial_counter_bw}
                    onChange={(e) => setFormData({ ...formData, initial_counter_bw: parseInt(e.target.value) || 0 })}
                  />
                </div>
                {showColorCounter && (
                  <div className="space-y-2">
                    <Label htmlFor="initial_counter_color">Iniziale Colore</Label>
                    <Input
                      id="initial_counter_color"
                      type="number"
                      value={formData.initial_counter_color}
                      onChange={(e) => setFormData({ ...formData, initial_counter_color: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="current_counter_bw">Attuale B/N</Label>
                  <Input
                    id="current_counter_bw"
                    type="number"
                    value={formData.current_counter_bw}
                    onChange={(e) => setFormData({ ...formData, current_counter_bw: parseInt(e.target.value) || 0 })}
                  />
                </div>
                {showColorCounter && (
                  <div className="space-y-2">
                    <Label htmlFor="current_counter_color">Attuale Colore</Label>
                    <Input
                      id="current_counter_color"
                      type="number"
                      value={formData.current_counter_color}
                      onChange={(e) => setFormData({ ...formData, current_counter_color: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Costi */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">Costi</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="purchase_cost">Costo Acquisto (€ + IVA)</Label>
                <Input
                  id="purchase_cost"
                  type="number"
                  step="0.01"
                  value={formData.purchase_cost}
                  onChange={(e) => setFormData({ ...formData, purchase_cost: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="residual_value">Valore Residuo (€ + IVA)</Label>
                <Input
                  id="residual_value"
                  type="number"
                  step="0.01"
                  value={formData.residual_value}
                  onChange={(e) => setFormData({ ...formData, residual_value: parseFloat(e.target.value) || 0 })}
                />
              </div>
              {showCounters && (
                <div className="space-y-2">
                  <Label htmlFor="mps_device_id">MPS Device ID</Label>
                  <Input
                    id="mps_device_id"
                    value={formData.mps_device_id || ""}
                    onChange={(e) => setFormData({ ...formData, mps_device_id: e.target.value })}
                    placeholder="ID per MPS Monitor"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Garanzia */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-medium text-muted-foreground">Garanzia (opzionale)</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo Garanzia</Label>
                <Select value={warrantyId || "none"} onValueChange={(v) => setWarrantyId(v === "none" ? "" : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona garanzia..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nessuna garanzia</SelectItem>
                    {warranties.map((w: any) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} — {w.duration_months} mesi
                        {w.cost > 0 && ` (€${w.cost})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Data Inizio</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !warrantyStartDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {warrantyStartDate ? format(warrantyStartDate, "PPP", { locale: it }) : "Seleziona data..."}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={warrantyStartDate}
                      onSelect={setWarrantyStartDate}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            {warrantyEndDate && selectedWarranty && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground rounded-md border px-3 py-2 bg-muted/50">
                <CalendarIcon className="h-3.5 w-3.5" />
                Scadenza: {format(warrantyEndDate, "PPP", { locale: it })} ({selectedWarranty.duration_months} mesi)
              </div>
            )}
          </div>

          {/* Note */}
          <div className="space-y-2">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              value={formData.notes || ""}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Salva Modifiche" : "Crea Articolo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
