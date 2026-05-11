import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  Building2, 
  Plus, 
  Trash2, 
  Save, 
  Copy,
  Info,
  Pencil,
  X,
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { 
  Bank, 
  DLLCoefficient, 
  BillingType,
  InsuranceType,
  DLL_COEFFICIENTS_MONTHLY,
  DLL_COEFFICIENTS_QUARTERLY,
  DLL_FEES
} from "./types/banking";

interface BankManagerProps {
  banks: Bank[];
  selectedBankId: string;
  onSelectBank: (bankId: string) => void;
  onAddBank: (bank: Omit<Bank, "id">) => string | undefined;
  onUpdateBank: (bankId: string, updates: Partial<Bank>) => void;
  onDeleteBank: (bankId: string) => void;
  onDuplicateBank: (bankId: string, newName: string) => string | null;
  onResetBank: (bankId: string) => void;
  onResetAllBanks: () => void;
  onUpdateCoefficients: (bankId: string, billingType: BillingType, coefficients: DLLCoefficient[]) => void;
  onUpdateFees: (bankId: string, fees: Bank["fees"]) => void;
}

export function BankManager({
  banks,
  selectedBankId,
  onSelectBank,
  onAddBank,
  onUpdateBank,
  onDeleteBank,
  onDuplicateBank,
  onResetBank,
  onResetAllBanks,
  onUpdateCoefficients,
  onUpdateFees
}: BankManagerProps) {
  const [showAddBankDialog, setShowAddBankDialog] = useState(false);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [duplicateBankId, setDuplicateBankId] = useState<string | null>(null);
  const [newBankName, setNewBankName] = useState("");
  const [newBankShortName, setNewBankShortName] = useState("");
  const [coefficientTab, setCoefficientTab] = useState<BillingType>("mensile");
  const [showAddCoefficientForm, setShowAddCoefficientForm] = useState(false);
  const [editingBank, setEditingBank] = useState<string | null>(null);
  
  const [newCoefficient, setNewCoefficient] = useState<DLLCoefficient>({
    minAmount: 1000,
    maxAmount: 2500,
    months: 24,
    aVista: 0,
    giorni30: 0,
    giorni60: undefined,
    giorni90: undefined
  });

  const selectedBank = banks.find(b => b.id === selectedBankId) || banks[0];
  const currentCoefficients = coefficientTab === "mensile" 
    ? selectedBank?.coefficientsMonthly 
    : selectedBank?.coefficientsQuarterly;

  const handleAddBank = () => {
    if (!newBankName.trim()) {
      toast.error("Inserisci il nome della banca");
      return;
    }

    onAddBank({
      name: newBankName,
      shortName: newBankShortName || newBankName.substring(0, 3).toUpperCase(),
      coefficientsMonthly: [...DLL_COEFFICIENTS_MONTHLY],
      coefficientsQuarterly: [...DLL_COEFFICIENTS_QUARTERLY],
      fees: { ...DLL_FEES },
      color: `hsl(${Math.random() * 360}, 70%, 50%)`
    });

    setNewBankName("");
    setNewBankShortName("");
    setShowAddBankDialog(false);
  };

  const handleDuplicateBank = () => {
    if (!duplicateBankId || !newBankName.trim()) {
      toast.error("Inserisci il nome della nuova banca");
      return;
    }

    const newId = onDuplicateBank(duplicateBankId, newBankName);
    if (newId) {
      onSelectBank(newId);
    }

    setNewBankName("");
    setDuplicateBankId(null);
    setShowDuplicateDialog(false);
  };

  const handleCoefficientChange = (
    index: number,
    field: keyof DLLCoefficient,
    value: number
  ) => {
    if (!currentCoefficients) return;
    
    const updated = [...currentCoefficients];
    updated[index] = { ...updated[index], [field]: value };
    onUpdateCoefficients(selectedBankId, coefficientTab, updated);
  };

  const handleDeleteCoefficient = (index: number) => {
    if (!currentCoefficients) return;
    
    const updated = currentCoefficients.filter((_, i) => i !== index);
    onUpdateCoefficients(selectedBankId, coefficientTab, updated);
    toast.success("Coefficiente eliminato");
  };

  const handleAddCoefficient = () => {
    if (!currentCoefficients) return;
    
    // Validate
    if (newCoefficient.minAmount >= newCoefficient.maxAmount) {
      toast.error("L'importo minimo deve essere inferiore all'importo massimo");
      return;
    }
    if (newCoefficient.aVista <= 0 || newCoefficient.giorni30 <= 0) {
      toast.error("I coefficienti devono essere maggiori di 0");
      return;
    }

    // Check for duplicates
    const exists = currentCoefficients.some(
      c => c.minAmount === newCoefficient.minAmount && 
           c.maxAmount === newCoefficient.maxAmount && 
           c.months === newCoefficient.months
    );
    if (exists) {
      toast.error("Esiste già un coefficiente per questa fascia e durata");
      return;
    }

    const updated = [...currentCoefficients, { ...newCoefficient }];
    updated.sort((a, b) => {
      if (a.minAmount !== b.minAmount) return a.minAmount - b.minAmount;
      return a.months - b.months;
    });

    onUpdateCoefficients(selectedBankId, coefficientTab, updated);
    setShowAddCoefficientForm(false);
    setNewCoefficient({
      minAmount: 1000,
      maxAmount: 2500,
      months: 24,
      aVista: 0,
      giorni30: 0,
      giorni60: undefined,
      giorni90: undefined
    });
    toast.success("Coefficiente aggiunto");
  };

  const handleFeeChange = (field: string, value: number | string) => {
    if (!selectedBank) return;
    
    const newFees = { ...selectedBank.fees };
    if (field === "collectionFeeMonthly") {
      newFees.mensile = { ...newFees.mensile, collectionFee: value as number };
    } else if (field === "collectionFeeQuarterly") {
      newFees.trimestrale = { ...newFees.trimestrale, collectionFee: value as number };
    } else if (field === "contractFee") {
      newFees.contractFee = value as number;
    } else if (field === "insuranceType") {
      newFees.insurance = { 
        ...newFees.insurance, 
        type: value as InsuranceType,
        annualAmount: value === "gratuita" ? 0 : (newFees.insurance?.annualAmount || 0)
      };
    } else if (field === "insuranceAmount") {
      newFees.insurance = { ...newFees.insurance, annualAmount: value as number };
    }
    onUpdateFees(selectedBankId, newFees);
  };

  const handleSave = () => {
    toast.success(`Configurazione "${selectedBank?.name}" salvata`);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Gestione Banche/Finanziarie
            </CardTitle>
            <CardDescription>
              Configura i coefficienti e le spese per ogni istituto finanziario
            </CardDescription>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Dialog open={showAddBankDialog} onOpenChange={setShowAddBankDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="h-4 w-4 mr-1" />
                  Nuova Banca
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Aggiungi Nuova Banca</DialogTitle>
                  <DialogDescription>
                    Crea una nuova finanziaria con i coefficienti DLL come base
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Nome Banca *</Label>
                    <Input
                      placeholder="es. Grenke, BNL Leasing..."
                      value={newBankName}
                      onChange={(e) => setNewBankName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sigla (opzionale)</Label>
                    <Input
                      placeholder="es. GRK, BNL..."
                      maxLength={5}
                      value={newBankShortName}
                      onChange={(e) => setNewBankShortName(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddBankDialog(false)}>
                    Annulla
                  </Button>
                  <Button onClick={handleAddBank}>
                    <Plus className="h-4 w-4 mr-1" />
                    Aggiungi
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button variant="outline" size="sm" onClick={onResetAllBanks}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Ripristina Tutto
            </Button>
            
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-1" />
              Salva
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Selezione Banca */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <Label className="text-sm mb-2 block">Banca Selezionata</Label>
            <Select value={selectedBankId} onValueChange={onSelectBank}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {banks.map(bank => (
                  <SelectItem key={bank.id} value={bank.id}>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant="outline" 
                        style={{ borderColor: bank.color, color: bank.color }}
                      >
                        {bank.shortName}
                      </Badge>
                      {bank.name}
                      {bank.isDefault && (
                        <Badge variant="secondary" className="ml-2 text-xs">Default</Badge>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedBank && (
            <div className="flex gap-2">
              <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
                <DialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setDuplicateBankId(selectedBankId)}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Duplica
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Duplica Banca</DialogTitle>
                    <DialogDescription>
                      Crea una copia di "{selectedBank.name}" con un nuovo nome
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Nome Nuova Banca *</Label>
                      <Input
                        placeholder="es. DLL Personalizzata..."
                        value={newBankName}
                        onChange={(e) => setNewBankName(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setShowDuplicateDialog(false)}>
                      Annulla
                    </Button>
                    <Button onClick={handleDuplicateBank}>
                      <Copy className="h-4 w-4 mr-1" />
                      Duplica
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {selectedBank.isDefault && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => onResetBank(selectedBankId)}
                >
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Reset DLL
                </Button>
              )}

              {!selectedBank.isDefault && (
                <Button 
                  variant="outline" 
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onDeleteBank(selectedBankId)}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Elimina
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Spese Contrattuali */}
        {selectedBank && (
          <Card className="border-dashed">
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Spese Contrattuali - {selectedBank.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Spese incasso mensile (€)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={selectedBank.fees.mensile.collectionFee}
                    onChange={(e) => handleFeeChange("collectionFeeMonthly", parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Spese incasso trimestrale (€)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={selectedBank.fees.trimestrale.collectionFee}
                    onChange={(e) => handleFeeChange("collectionFeeQuarterly", parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Spese copia conforme (€)</Label>
                  <Input
                    type="number"
                    step="1"
                    value={selectedBank.fees.contractFee}
                    onChange={(e) => handleFeeChange("contractFee", parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              
              {/* Assicurazione Annuale */}
              <div className="border-t pt-4">
                <Label className="text-sm font-medium mb-3 block">Assicurazione Annuale</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Tipo assicurazione</Label>
                    <Select 
                      value={selectedBank.fees.insurance?.type || "gratuita"} 
                      onValueChange={(v) => handleFeeChange("insuranceType", v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gratuita">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-green-600 border-green-600">Gratuita</Badge>
                            <span className="text-xs text-muted-foreground">Nessun costo</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="omaggiata">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-blue-600 border-blue-600">Omaggiata</Badge>
                            <span className="text-xs text-muted-foreground">A carico azienda</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="cliente">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-orange-600 border-orange-600">Cliente</Badge>
                            <span className="text-xs text-muted-foreground">A carico cliente</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {(selectedBank.fees.insurance?.type === "omaggiata" || selectedBank.fees.insurance?.type === "cliente") && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">
                        Importo annuale (€)
                        {selectedBank.fees.insurance?.type === "omaggiata" && (
                          <span className="ml-1 text-blue-600">(costo azienda)</span>
                        )}
                        {selectedBank.fees.insurance?.type === "cliente" && (
                          <span className="ml-1 text-orange-600">(addebitato al cliente)</span>
                        )}
                      </Label>
                      <Input
                        type="number"
                        step="10"
                        min="0"
                        value={selectedBank.fees.insurance?.annualAmount || 0}
                        onChange={(e) => handleFeeChange("insuranceAmount", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Coefficienti */}
        {selectedBank && (
          <Tabs value={coefficientTab} onValueChange={(v) => setCoefficientTab(v as BillingType)}>
            <div className="flex items-center justify-between mb-4">
              <TabsList>
                <TabsTrigger value="mensile">Mensile</TabsTrigger>
                <TabsTrigger value="trimestrale">Trimestrale</TabsTrigger>
              </TabsList>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddCoefficientForm(!showAddCoefficientForm)}
              >
                {showAddCoefficientForm ? (
                  <>
                    <X className="h-4 w-4 mr-1" />
                    Annulla
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-1" />
                    Aggiungi Coefficiente
                  </>
                )}
              </Button>
            </div>

            {/* Form aggiunta coefficiente */}
            {showAddCoefficientForm && (
              <Card className="mb-4 border-primary/50 bg-primary/5">
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Min €</Label>
                      <Input
                        type="number"
                        value={newCoefficient.minAmount}
                        onChange={(e) => setNewCoefficient(prev => ({ ...prev, minAmount: parseInt(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Max €</Label>
                      <Input
                        type="number"
                        value={newCoefficient.maxAmount}
                        onChange={(e) => setNewCoefficient(prev => ({ ...prev, maxAmount: parseInt(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Mesi</Label>
                      <Select 
                        value={String(newCoefficient.months)} 
                        onValueChange={(v) => setNewCoefficient(prev => ({ ...prev, months: parseInt(v) }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[24, 36, 48, 60, 72].map(m => (
                            <SelectItem key={m} value={String(m)}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">A Vista %</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={newCoefficient.aVista}
                        onChange={(e) => setNewCoefficient(prev => ({ ...prev, aVista: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">30gg %</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={newCoefficient.giorni30}
                        onChange={(e) => setNewCoefficient(prev => ({ ...prev, giorni30: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    {coefficientTab === "trimestrale" && (
                      <>
                        <div className="space-y-1">
                          <Label className="text-xs">60gg %</Label>
                          <Input
                            type="number"
                            step="0.001"
                            value={newCoefficient.giorni60 || 0}
                            onChange={(e) => setNewCoefficient(prev => ({ ...prev, giorni60: parseFloat(e.target.value) || undefined }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">90gg %</Label>
                          <Input
                            type="number"
                            step="0.001"
                            value={newCoefficient.giorni90 || 0}
                            onChange={(e) => setNewCoefficient(prev => ({ ...prev, giorni90: parseFloat(e.target.value) || undefined }))}
                          />
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex justify-end mt-3">
                    <Button size="sm" onClick={handleAddCoefficient}>
                      <Plus className="h-4 w-4 mr-1" />
                      Aggiungi
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <TabsContent value="mensile" className="mt-0">
              <div className="overflow-x-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fascia Importo</TableHead>
                      <TableHead className="text-center">Mesi</TableHead>
                      <TableHead className="text-right">A Vista (%)</TableHead>
                      <TableHead className="text-right">30gg (%)</TableHead>
                      <TableHead className="text-center w-16">Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedBank.coefficientsMonthly.map((coeff, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-sm">
                          €{coeff.minAmount.toLocaleString()} - €{coeff.maxAmount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline">{coeff.months}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.aVista}
                            onChange={(e) => handleCoefficientChange(idx, "aVista", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.giorni30}
                            onChange={(e) => handleCoefficientChange(idx, "giorni30", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive h-8 w-8 p-0"
                            onClick={() => handleDeleteCoefficient(idx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="trimestrale" className="mt-0">
              <div className="overflow-x-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fascia Importo</TableHead>
                      <TableHead className="text-center">Mesi</TableHead>
                      <TableHead className="text-right">A Vista (%)</TableHead>
                      <TableHead className="text-right">30gg (%)</TableHead>
                      <TableHead className="text-right">60gg (%)</TableHead>
                      <TableHead className="text-right">90gg (%)</TableHead>
                      <TableHead className="text-center w-16">Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedBank.coefficientsQuarterly.map((coeff, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-sm">
                          €{coeff.minAmount.toLocaleString()} - €{coeff.maxAmount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline">{coeff.months}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.aVista}
                            onChange={(e) => handleCoefficientChange(idx, "aVista", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.giorni30}
                            onChange={(e) => handleCoefficientChange(idx, "giorni30", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.giorni60 || 0}
                            onChange={(e) => handleCoefficientChange(idx, "giorni60", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.001"
                            value={coeff.giorni90 || 0}
                            onChange={(e) => handleCoefficientChange(idx, "giorni90", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right ml-auto"
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive h-8 w-8 p-0"
                            onClick={() => handleDeleteCoefficient(idx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        )}

        <Alert className="mt-4">
          <Info className="h-4 w-4" />
          <AlertTitle>Formula Finanziamento</AlertTitle>
          <AlertDescription>
            <strong>Valore Finanziato = (Canone / Coefficiente) × 100</strong><br />
            I coefficienti variano in base alla fascia d'importo, durata del contratto e termini di pagamento.
            Le spese di incasso sono a carico del cliente, mentre le spese copia conforme sono a nostro carico.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
