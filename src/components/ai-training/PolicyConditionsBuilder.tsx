import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Plus, X } from "lucide-react";
import { CONTRACT_TYPES, CONTRACT_STATUS } from "@/hooks/useAIPolicies";

interface PolicyConditionsBuilderProps {
  contractTypes: string[];
  contractStatus: string[];
  brands: string[];
  models: string[];
  serials: string[];
  onContractTypesChange: (value: string[]) => void;
  onContractStatusChange: (value: string[]) => void;
  onBrandsChange: (value: string[]) => void;
  onModelsChange: (value: string[]) => void;
  onSerialsChange: (value: string[]) => void;
}

export function PolicyConditionsBuilder({
  contractTypes,
  contractStatus,
  brands,
  models,
  serials,
  onContractTypesChange,
  onContractStatusChange,
  onBrandsChange,
  onModelsChange,
  onSerialsChange
}: PolicyConditionsBuilderProps) {
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newSerial, setNewSerial] = useState("");

  const handleToggleContractType = (value: string, checked: boolean) => {
    if (checked) {
      onContractTypesChange([...contractTypes, value]);
    } else {
      onContractTypesChange(contractTypes.filter(t => t !== value));
    }
  };

  const handleToggleContractStatus = (value: string, checked: boolean) => {
    if (checked) {
      onContractStatusChange([...contractStatus, value]);
    } else {
      onContractStatusChange(contractStatus.filter(s => s !== value));
    }
  };

  const addBrand = () => {
    if (newBrand.trim() && !brands.includes(newBrand.trim())) {
      onBrandsChange([...brands, newBrand.trim()]);
      setNewBrand("");
    }
  };

  const addModel = () => {
    if (newModel.trim() && !models.includes(newModel.trim())) {
      onModelsChange([...models, newModel.trim()]);
      setNewModel("");
    }
  };

  const addSerial = () => {
    if (newSerial.trim() && !serials.includes(newSerial.trim().toUpperCase())) {
      onSerialsChange([...serials, newSerial.trim().toUpperCase()]);
      setNewSerial("");
    }
  };

  const hasAnyCondition = contractTypes.length > 0 || contractStatus.length > 0 || 
    brands.length > 0 || models.length > 0 || serials.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Condizioni di applicazione</span>
        {!hasAnyCondition && (
          <Badge variant="secondary" className="text-xs">
            Si applica a tutti
          </Badge>
        )}
      </div>

      {/* Contract Types */}
      <Collapsible defaultOpen={contractTypes.length > 0}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Tipo Contratto</span>
              {contractTypes.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  {contractTypes.length} selezionati
                </Badge>
              )}
            </div>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-2">
          <div className="grid grid-cols-2 gap-2">
            {CONTRACT_TYPES.map(type => (
              <div key={type.value} className="flex items-center space-x-2">
                <Checkbox
                  id={`ct-${type.value}`}
                  checked={contractTypes.includes(type.value)}
                  onCheckedChange={(checked) => handleToggleContractType(type.value, !!checked)}
                />
                <Label htmlFor={`ct-${type.value}`} className="text-sm cursor-pointer">
                  {type.label}
                </Label>
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Contract Status */}
      <Collapsible defaultOpen={contractStatus.length > 0}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Stato Contratto</span>
              {contractStatus.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  {contractStatus.length} selezionati
                </Badge>
              )}
            </div>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-2">
          <div className="flex flex-wrap gap-2">
            {CONTRACT_STATUS.map(status => (
              <div key={status.value} className="flex items-center space-x-2">
                <Checkbox
                  id={`cs-${status.value}`}
                  checked={contractStatus.includes(status.value)}
                  onCheckedChange={(checked) => handleToggleContractStatus(status.value, !!checked)}
                />
                <Label htmlFor={`cs-${status.value}`} className="text-sm cursor-pointer">
                  {status.label}
                </Label>
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Brands */}
      <Collapsible defaultOpen={brands.length > 0}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Marche</span>
              {brands.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  {brands.length}
                </Badge>
              )}
            </div>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-2 space-y-2">
          <div className="flex gap-2">
            <Input
              placeholder="Es. Kyocera, Canon..."
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addBrand())}
              className="flex-1"
            />
            <Button type="button" size="sm" onClick={addBrand}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {brands.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {brands.map(brand => (
                <Badge key={brand} variant="secondary" className="gap-1">
                  {brand}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => onBrandsChange(brands.filter(b => b !== brand))}
                  />
                </Badge>
              ))}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>

      {/* Models */}
      <Collapsible defaultOpen={models.length > 0}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Modelli</span>
              {models.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  {models.length}
                </Badge>
              )}
            </div>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-2 space-y-2">
          <div className="flex gap-2">
            <Input
              placeholder="Es. TASKalfa 3253ci..."
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addModel())}
              className="flex-1"
            />
            <Button type="button" size="sm" onClick={addModel}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {models.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {models.map(model => (
                <Badge key={model} variant="secondary" className="gap-1">
                  {model}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => onModelsChange(models.filter(m => m !== model))}
                  />
                </Badge>
              ))}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>

      {/* Serials */}
      <Collapsible defaultOpen={serials.length > 0}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Matricole Specifiche</span>
              {serials.length > 0 && (
                <Badge variant="outline" className="text-xs">
                  {serials.length}
                </Badge>
              )}
            </div>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-2 pt-2 space-y-2">
          <div className="flex gap-2">
            <Input
              placeholder="Es. ABC123..."
              value={newSerial}
              onChange={(e) => setNewSerial(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSerial())}
              className="flex-1"
            />
            <Button type="button" size="sm" onClick={addSerial}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {serials.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {serials.map(serial => (
                <Badge key={serial} variant="secondary" className="gap-1 font-mono">
                  {serial}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => onSerialsChange(serials.filter(s => s !== serial))}
                  />
                </Badge>
              ))}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
