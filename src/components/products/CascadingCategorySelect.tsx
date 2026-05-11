import { useState, useEffect, useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PRODUCT_CATEGORY_LABELS, CATEGORY_GROUPS, getCategoryGroup } from "@/lib/productCategoryLabels";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface TechnicalSpecsPartial {
  category_name?: string;
  group_name?: string;
  subgroup_name?: string;
}

interface CascadingCategorySelectProps {
  value: string;
  onChange: (value: string) => void;
  technicalSpecs?: TechnicalSpecsPartial;
  onTechnicalSpecsChange?: (specs: TechnicalSpecsPartial) => void;
}

interface HierarchyRow {
  category_name: string | null;
  group_name: string | null;
  subgroup_name: string | null;
}

function ComboboxField({ 
  label, 
  value, 
  options, 
  onChange, 
  placeholder, 
  disabled 
}: { 
  label: string; 
  value: string; 
  options: string[]; 
  onChange: (v: string) => void; 
  placeholder: string; 
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="w-full justify-between font-normal h-10 text-sm"
          >
            <span className="truncate">
              {value || placeholder}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder={`Cerca ${label.toLowerCase()}...`} />
            <CommandList>
              <CommandEmpty>Nessun risultato</CommandEmpty>
              <CommandGroup>
                {options.map((opt) => (
                  <CommandItem
                    key={opt}
                    value={opt}
                    onSelect={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("mr-2 h-4 w-4", value === opt ? "opacity-100" : "opacity-0")} />
                    {opt}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function CascadingCategorySelect({ value, onChange, technicalSpecs, onTechnicalSpecsChange }: CascadingCategorySelectProps) {
  const [selectedGroup, setSelectedGroup] = useState<string>(() => {
    return getCategoryGroup(value) || "";
  });

  // Sync group when value changes externally
  useEffect(() => {
    const group = getCategoryGroup(value);
    if (group && group !== selectedGroup) {
      setSelectedGroup(group);
    }
  }, [value]);

  const currentGroup = selectedGroup ? CATEGORY_GROUPS[selectedGroup] : null;
  const subcategories = currentGroup?.categories || [];

  // Fetch hierarchy data from DB
  const { data: hierarchyData } = useQuery({
    queryKey: ["category-hierarchy", value],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_distinct_category_hierarchy", {
        p_product_category: value,
      });
      if (error) throw error;
      return (data as HierarchyRow[]) || [];
    },
    enabled: !!value,
  });

  // Derive options for each level
  const categoryOptions = useMemo(() => {
    if (!hierarchyData) return [];
    const set = new Set<string>();
    hierarchyData.forEach((r) => { if (r.category_name) set.add(r.category_name); });
    return Array.from(set).sort();
  }, [hierarchyData]);

  const groupOptions = useMemo(() => {
    if (!hierarchyData || !technicalSpecs?.category_name) return [];
    const set = new Set<string>();
    hierarchyData
      .filter((r) => r.category_name === technicalSpecs.category_name)
      .forEach((r) => { if (r.group_name) set.add(r.group_name); });
    return Array.from(set).sort();
  }, [hierarchyData, technicalSpecs?.category_name]);

  const subgroupOptions = useMemo(() => {
    if (!hierarchyData || !technicalSpecs?.group_name) return [];
    const set = new Set<string>();
    hierarchyData
      .filter((r) => r.category_name === technicalSpecs?.category_name && r.group_name === technicalSpecs.group_name)
      .forEach((r) => { if (r.subgroup_name) set.add(r.subgroup_name); });
    return Array.from(set).sort();
  }, [hierarchyData, technicalSpecs?.category_name, technicalSpecs?.group_name]);

  const handleGroupChange = (groupKey: string) => {
    setSelectedGroup(groupKey);
    const group = CATEGORY_GROUPS[groupKey];
    if (group?.categories.length) {
      onChange(group.categories[0]);
    }
    // Reset sub-levels
    onTechnicalSpecsChange?.({ category_name: "", group_name: "", subgroup_name: "" });
  };

  const handleCategoryChange = (v: string) => {
    onTechnicalSpecsChange?.({ ...technicalSpecs, category_name: v, group_name: "", subgroup_name: "" });
  };

  const handleGroupNameChange = (v: string) => {
    onTechnicalSpecsChange?.({ ...technicalSpecs, group_name: v, subgroup_name: "" });
  };

  const handleSubgroupChange = (v: string) => {
    onTechnicalSpecsChange?.({ ...technicalSpecs, subgroup_name: v });
  };

  const showExtraLevels = !!onTechnicalSpecsChange && categoryOptions.length > 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Macro-categoria</Label>
          <Select value={selectedGroup} onValueChange={handleGroupChange}>
            <SelectTrigger>
              <SelectValue placeholder="Seleziona gruppo..." />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_GROUPS).map(([key, group]) => (
                <SelectItem key={key} value={key}>
                  {group.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Sotto-categoria</Label>
          <Select
            value={value}
            onValueChange={(v) => {
              onChange(v);
              onTechnicalSpecsChange?.({ category_name: "", group_name: "", subgroup_name: "" });
            }}
            disabled={!selectedGroup}
          >
            <SelectTrigger>
              <SelectValue placeholder="Seleziona categoria..." />
            </SelectTrigger>
            <SelectContent>
              {subcategories.map((catKey) => (
                <SelectItem key={catKey} value={catKey}>
                  {PRODUCT_CATEGORY_LABELS[catKey]?.label || catKey}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {showExtraLevels && (
        <div className="grid grid-cols-3 gap-3">
          <ComboboxField
            label="Categoria"
            value={technicalSpecs?.category_name || ""}
            options={categoryOptions}
            onChange={handleCategoryChange}
            placeholder="Seleziona..."
          />
          <ComboboxField
            label="Gruppo"
            value={technicalSpecs?.group_name || ""}
            options={groupOptions}
            onChange={handleGroupNameChange}
            placeholder="Seleziona..."
            disabled={!technicalSpecs?.category_name}
          />
          <ComboboxField
            label="Sottogruppo"
            value={technicalSpecs?.subgroup_name || ""}
            options={subgroupOptions}
            onChange={handleSubgroupChange}
            placeholder="Seleziona..."
            disabled={!technicalSpecs?.group_name}
          />
        </div>
      )}
    </div>
  );
}
