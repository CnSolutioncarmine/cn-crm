import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronRight, X, Filter, FolderOpen } from "lucide-react";
import type { CatalogFilters, CategoryFilter, ProductFilter } from "@/hooks/useEcommerceCatalog";

interface CatalogFilterSidebarProps {
  filters: CatalogFilters;
  isFilterActive: (key: string, value: string) => boolean;
  toggleFilter: (key: string, value: string) => void;
  clearFilters: () => void;
  activeFilterCount: number;
  selectedCategory?: string;
  selectedGroup?: string;
  selectedSubgroup?: string;
  onCategoryChange?: (category: string | undefined) => void;
  onGroupChange?: (group: string | undefined) => void;
  onSubgroupChange?: (subgroup: string | undefined) => void;
}

// Labels per i filtri attributo
const FILTER_LABELS: Record<string, string> = {
  colore: "Colore",
  formato: "Formato",
  grammatura: "Grammatura",
  materiale: "Materiale",
  punta: "Punta",
  capacita: "Capacità",
  fogli: "Fogli",
  dimensione: "Dimensione",
  brand: "Marca",
};

// Ordine di visualizzazione attributi
const ATTRIBUTE_FILTER_ORDER = ["brand", "colore", "formato", "materiale", "grammatura", "punta", "capacita", "fogli", "dimensione"];

function isProductFilterArray(arr: unknown): arr is ProductFilter[] {
  return Array.isArray(arr) && arr.length > 0 && 'value' in arr[0];
}

function isCategoryFilterArray(arr: unknown): arr is CategoryFilter[] {
  return Array.isArray(arr) && arr.length > 0 && 'id' in arr[0] && 'groups' in arr[0];
}

export function CatalogFilterSidebar({
  filters,
  isFilterActive,
  toggleFilter,
  clearFilters,
  activeFilterCount,
  selectedCategory,
  selectedGroup,
  selectedSubgroup,
  onCategoryChange,
  onGroupChange,
  onSubgroupChange,
}: CatalogFilterSidebarProps) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    categories: true,
    brand: true,
    colore: true,
    formato: true,
  });

  const toggleSection = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Get categories from filters
  const categories = isCategoryFilterArray(filters.categories) ? filters.categories : [];
  
  // Get current category data for groups/subgroups
  const currentCategory = categories.find(c => c.id === selectedCategory);
  const currentGroup = currentCategory?.groups.find(g => g.value === selectedGroup);

  // Filter out empty filter groups and sort (excluding categories which are handled separately)
  const availableAttributeFilters = ATTRIBUTE_FILTER_ORDER
    .filter(key => {
      const filterData = filters[key];
      return isProductFilterArray(filterData) && filterData.length > 0;
    })
    .map(key => ({
      key,
      label: FILTER_LABELS[key] || key,
      values: filters[key] as ProductFilter[],
    }));

  const hasCategories = categories.length > 0;
  const hasFilters = availableAttributeFilters.length > 0 || hasCategories;

  if (!hasFilters) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        <Filter className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-center">Nessun filtro disponibile</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header con conteggio e reset */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4" />
          <span className="font-medium">Filtri</span>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="w-3 h-3 mr-1" />
            Reset
          </Button>
        )}
      </div>

      <ScrollArea className="h-[calc(100vh-280px)]">
        <div className="space-y-2 pr-4">
          {/* ============= CATEGORIES HIERARCHY ============= */}
          {hasCategories && (
            <Collapsible
              open={openSections.categories ?? true}
              onOpenChange={() => toggleSection('categories')}
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full py-2 px-1 text-sm font-medium hover:bg-muted/50 rounded-md transition-colors">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4" />
                  <span>Categorie</span>
                </div>
                <div className="flex items-center gap-2">
                  {selectedCategory && (
                    <Badge variant="default" className="text-xs h-5">
                      {selectedGroup ? (selectedSubgroup ? 3 : 2) : 1}
                    </Badge>
                  )}
                  {openSections.categories ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="pl-1 pt-1 pb-2">
                <div className="space-y-1">
                  {/* Breadcrumb if category selected */}
                  {selectedCategory && (
                    <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground mb-2 pb-2 border-b">
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0 text-xs"
                        onClick={() => onCategoryChange?.(undefined)}
                      >
                        Tutte
                      </Button>
                      <ChevronRight className="w-3 h-3" />
                      <Button
                        variant="link"
                        size="sm"
                        className={`h-auto p-0 text-xs ${!selectedGroup ? 'font-semibold text-foreground' : ''}`}
                        onClick={() => onGroupChange?.(undefined)}
                      >
                        {currentCategory?.label || selectedCategory}
                      </Button>
                      {selectedGroup && (
                        <>
                          <ChevronRight className="w-3 h-3" />
                          <Button
                            variant="link"
                            size="sm"
                            className={`h-auto p-0 text-xs ${!selectedSubgroup ? 'font-semibold text-foreground' : ''}`}
                            onClick={() => onSubgroupChange?.(undefined)}
                          >
                            {selectedGroup}
                          </Button>
                        </>
                      )}
                      {selectedSubgroup && (
                        <>
                          <ChevronRight className="w-3 h-3" />
                          <span className="font-semibold text-foreground">{selectedSubgroup}</span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Show categories / groups / subgroups based on selection */}
                  {!selectedCategory ? (
                    // Show top-level categories
                    categories.slice(0, 15).map((cat) => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50 cursor-pointer"
                        onClick={() => onCategoryChange?.(cat.id)}
                      >
                        <span className="text-sm">{cat.label}</span>
                        <span className="text-xs text-muted-foreground">({cat.count})</span>
                      </div>
                    ))
                  ) : !selectedGroup && currentCategory ? (
                    // Show groups within selected category
                    currentCategory.groups.slice(0, 20).map((grp) => (
                      <div
                        key={grp.value}
                        className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50 cursor-pointer"
                        onClick={() => onGroupChange?.(grp.value)}
                      >
                        <span className="text-sm">{grp.value}</span>
                        <span className="text-xs text-muted-foreground">({grp.count})</span>
                      </div>
                    ))
                  ) : currentGroup && currentGroup.subgroups.length > 0 ? (
                    // Show subgroups within selected group
                    currentGroup.subgroups.slice(0, 20).map((sub) => (
                      <div
                        key={sub.value}
                        className={`flex items-center justify-between py-1.5 px-2 rounded cursor-pointer ${
                          selectedSubgroup === sub.value ? 'bg-primary/10 font-medium' : 'hover:bg-muted/50'
                        }`}
                        onClick={() => onSubgroupChange?.(selectedSubgroup === sub.value ? undefined : sub.value)}
                      >
                        <span className="text-sm">{sub.value}</span>
                        <span className="text-xs text-muted-foreground">({sub.count})</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">
                      Nessuna sotto-categoria disponibile
                    </p>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* ============= ATTRIBUTE FILTERS ============= */}
          {availableAttributeFilters.map(({ key, label, values }) => (
            <Collapsible
              key={key}
              open={openSections[key] ?? false}
              onOpenChange={() => toggleSection(key)}
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full py-2 px-1 text-sm font-medium hover:bg-muted/50 rounded-md transition-colors">
                <span>{label}</span>
                <div className="flex items-center gap-2">
                  {values.filter(v => isFilterActive(key, v.value)).length > 0 && (
                    <Badge variant="default" className="text-xs h-5">
                      {values.filter(v => isFilterActive(key, v.value)).length}
                    </Badge>
                  )}
                  {openSections[key] ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="pl-1 pt-1 pb-2">
                <div className="space-y-1.5">
                  {values.slice(0, 15).map((filter) => (
                    <div
                      key={filter.value}
                      className="flex items-center gap-2 py-1"
                    >
                      <Checkbox
                        id={`${key}-${filter.value}`}
                        checked={isFilterActive(key, filter.value)}
                        onCheckedChange={() => toggleFilter(key, filter.value)}
                      />
                      <Label
                        htmlFor={`${key}-${filter.value}`}
                        className="flex-1 text-sm cursor-pointer truncate"
                      >
                        {filter.value}
                      </Label>
                      <span className="text-xs text-muted-foreground">
                        ({filter.count})
                      </span>
                    </div>
                  ))}
                  {values.length > 15 && (
                    <p className="text-xs text-muted-foreground pl-6">
                      +{values.length - 15} altri
                    </p>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
