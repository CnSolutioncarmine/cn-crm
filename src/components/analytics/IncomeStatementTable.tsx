import { useState, useCallback } from "react";
import { ChevronDown, ChevronRight, Plus, Trash2, Save } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useIncomeStatementEntries,
  useUpdateIncomeStatementEntry,
  useDeleteIncomeStatementEntry,
  useCreateIncomeStatementEntry,
  INCOME_CATEGORIES,
  MONTHS,
  type IncomeStatementEntry,
} from "@/hooks/useIncomeStatement";
import { IncomeStatementEntryDialog } from "./IncomeStatementEntryDialog";

interface IncomeStatementTableProps {
  year: number;
  isBudget?: boolean;
  onAddEntry?: () => void;
}

type CategoryKey = "revenue" | "variable_cost" | "fixed_cost" | "depreciation";

export function IncomeStatementTable({ year, isBudget = false }: IncomeStatementTableProps) {
  const { data: entries, isLoading } = useIncomeStatementEntries(year, isBudget);
  const updateEntry = useUpdateIncomeStatementEntry();
  const deleteEntry = useDeleteIncomeStatementEntry();
  const createEntry = useCreateIncomeStatementEntry();
  
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    revenue: true,
    variable_cost: true,
    fixed_cost: true,
    depreciation: false,
  });
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [pendingCategory, setPendingCategory] = useState<CategoryKey | null>(null);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => ({ ...prev, [category]: !prev[category] }));
  };

  // Find entry for specific cell
  const findEntry = useCallback((category: string, subcategory: string, month: number) => {
    return entries?.find(
      e => e.category === category && e.subcategory === subcategory && e.month === month
    );
  }, [entries]);

  // Handle cell click - start editing
  const handleCellClick = (category: string, subcategory: string, month: number, currentValue: number) => {
    const key = `${category}-${subcategory}-${month}`;
    setEditingCell(key);
    setEditValue(currentValue === 0 ? "" : String(currentValue));
  };

  // Handle save cell value
  const handleCellSave = async (category: CategoryKey, subcategory: string, month: number) => {
    setEditingCell(null);
    const newAmount = parseFloat(editValue.replace(/[^\d.-]/g, "")) || 0;
    
    const existingEntry = findEntry(category, subcategory, month);
    
    if (existingEntry) {
      // Update existing entry
      if (existingEntry.amount !== newAmount) {
        await updateEntry.mutateAsync({ id: existingEntry.id, amount: newAmount });
      }
    } else if (newAmount !== 0) {
      // Create new entry
      await createEntry.mutateAsync({
        year,
        month,
        category,
        subcategory,
        description: null,
        amount: newAmount,
        is_budget: isBudget,
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, category: CategoryKey, subcategory: string, month: number) => {
    if (e.key === "Enter") {
      handleCellSave(category, subcategory, month);
    } else if (e.key === "Escape") {
      setEditingCell(null);
    } else if (e.key === "Tab") {
      e.preventDefault();
      handleCellSave(category, subcategory, month);
      // Move to next cell
      const nextMonth = month < 12 ? month + 1 : 1;
      handleCellClick(category, subcategory, nextMonth, 0);
    }
  };

  // Build data structure with all subcategories (even if empty)
  const buildCategoryData = (categoryKey: CategoryKey) => {
    const config = INCOME_CATEGORIES[categoryKey];
    const result: Record<string, number[]> = {};
    
    // Initialize all subcategories with zeros
    config.subcategories.forEach(sub => {
      result[sub.value] = Array(12).fill(0);
    });
    
    // Fill in actual data
    entries?.forEach(entry => {
      if (entry.category === categoryKey && result[entry.subcategory]) {
        result[entry.subcategory][entry.month - 1] = Number(entry.amount) || 0;
      }
    });
    
    // Also add any custom subcategories from entries
    entries?.forEach(entry => {
      if (entry.category === categoryKey && !result[entry.subcategory]) {
        if (!result[entry.subcategory]) {
          result[entry.subcategory] = Array(12).fill(0);
        }
        result[entry.subcategory][entry.month - 1] = Number(entry.amount) || 0;
      }
    });
    
    return result;
  };

  // Calculate totals
  const calculateCategoryTotal = (categoryData: Record<string, number[]>) => {
    return Array(12).fill(0).map((_, monthIdx) => {
      return Object.values(categoryData).reduce((sum, values) => sum + (values[monthIdx] || 0), 0);
    });
  };

  const revenueData = buildCategoryData("revenue");
  const variableCostData = buildCategoryData("variable_cost");
  const fixedCostData = buildCategoryData("fixed_cost");
  const depreciationData = buildCategoryData("depreciation");

  const revenueTotals = calculateCategoryTotal(revenueData);
  const variableCostTotals = calculateCategoryTotal(variableCostData);
  const fixedCostTotals = calculateCategoryTotal(fixedCostData);
  const depreciationTotals = calculateCategoryTotal(depreciationData);
  
  const mdcTotals = revenueTotals.map((r, i) => r - variableCostTotals[i]);
  const ebitdaTotals = mdcTotals.map((m, i) => m - fixedCostTotals[i]);
  const ebitTotals = ebitdaTotals.map((e, i) => e - depreciationTotals[i]);

  // Calculate MDC percentage
  const mdcPercentages = mdcTotals.map((mdc, i) => 
    revenueTotals[i] > 0 ? (mdc / revenueTotals[i]) * 100 : 0
  );

  const handleAddEntry = (categoryKey: CategoryKey) => {
    setPendingCategory(categoryKey);
    setShowAddDialog(true);
  };

  // Get subcategory label
  const getSubcategoryLabel = (categoryKey: CategoryKey, subcategory: string) => {
    const config = INCOME_CATEGORIES[categoryKey];
    const found = config.subcategories.find(s => s.value === subcategory);
    return found?.label || subcategory;
  };

  // Check if row has any data
  const rowHasData = (values: number[]) => values.some(v => v !== 0);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(8)].map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  const renderCategorySection = (
    categoryKey: CategoryKey,
    categoryConfig: typeof INCOME_CATEGORIES.revenue,
    categoryData: Record<string, number[]>
  ) => {
    const isExpanded = expandedCategories[categoryKey];
    const totals = calculateCategoryTotal(categoryData);
    const yearTotal = totals.reduce((a, b) => a + b, 0);

    // Get all subcategories (both from config and custom ones in data)
    const allSubcategories = new Set([
      ...categoryConfig.subcategories.map(s => s.value),
      ...Object.keys(categoryData)
    ]);

    return (
      <>
        {/* Category Header */}
        <TableRow
          className="bg-muted/50 font-semibold cursor-pointer hover:bg-muted"
        >
          <TableCell 
            className="flex items-center gap-2"
            onClick={() => toggleCategory(categoryKey)}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            {categoryConfig.label}
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={(e) => { e.stopPropagation(); handleAddEntry(categoryKey); }} 
              className="h-5 w-5 ml-2 opacity-50 hover:opacity-100"
            >
              <Plus className="w-3 h-3" />
            </Button>
          </TableCell>
          {MONTHS.map((_, idx) => (
            <TableCell key={idx} className="text-right tabular-nums">
              {formatCurrency(totals[idx])}
            </TableCell>
          ))}
          <TableCell className="text-right tabular-nums font-bold">
            {formatCurrency(yearTotal)}
          </TableCell>
        </TableRow>

        {/* Subcategory Rows */}
        {isExpanded && Array.from(allSubcategories).map((subcategory) => {
          const values = categoryData[subcategory] || Array(12).fill(0);
          const rowTotal = values.reduce((a: number, b: number) => a + b, 0);
          const hasData = rowHasData(values);

          // Skip rows without data unless they're in the standard config
          const isStandardSubcategory = categoryConfig.subcategories.some(s => s.value === subcategory);
          if (!hasData && !isStandardSubcategory) return null;

          return (
            <TableRow key={subcategory} className="hover:bg-muted/30">
              <TableCell className="pl-8 flex items-center justify-between">
                <span>{getSubcategoryLabel(categoryKey, subcategory)}</span>
              </TableCell>
              {values.map((val: number, monthIdx: number) => {
                const cellKey = `${categoryKey}-${subcategory}-${monthIdx + 1}`;
                const isEditing = editingCell === cellKey;

                return (
                  <TableCell
                    key={monthIdx}
                    className="text-right p-1"
                  >
                    {isEditing ? (
                      <Input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => handleCellSave(categoryKey, subcategory, monthIdx + 1)}
                        onKeyDown={(e) => handleKeyDown(e, categoryKey, subcategory, monthIdx + 1)}
                        className="h-7 w-24 text-right"
                        autoFocus
                      />
                    ) : (
                      <span 
                        className={cn(
                          "tabular-nums cursor-pointer hover:bg-primary/10 px-2 py-1 rounded inline-block min-w-[60px]",
                          val === 0 && "text-muted-foreground"
                        )}
                        onClick={() => handleCellClick(categoryKey, subcategory, monthIdx + 1, val)}
                      >
                        {val === 0 ? "-" : formatNumber(val)}
                      </span>
                    )}
                  </TableCell>
                );
              })}
              <TableCell className="text-right tabular-nums font-medium">
                {formatCurrency(rowTotal)}
              </TableCell>
            </TableRow>
          );
        })}
      </>
    );
  };

  return (
    <>
      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-56 sticky left-0 bg-background z-10">
                <span>Voce</span>
              </TableHead>
              {MONTHS.map((month) => (
                <TableHead key={month} className="text-right w-24">{month}</TableHead>
              ))}
              <TableHead className="text-right w-28 font-bold">TOTALE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Revenue */}
            {renderCategorySection("revenue", INCOME_CATEGORIES.revenue, revenueData)}

            {/* Variable Costs */}
            {renderCategorySection("variable_cost", INCOME_CATEGORIES.variable_cost, variableCostData)}

            {/* MDC (Margine di Contribuzione) */}
            <TableRow className="bg-blue-50 dark:bg-blue-950/30 font-bold">
              <TableCell>MDC (Margine di Contribuzione)</TableCell>
              {mdcTotals.map((val, idx) => (
                <TableCell key={idx} className={cn(
                  "text-right tabular-nums",
                  val >= 0 ? "text-emerald-600" : "text-red-600"
                )}>
                  {formatCurrency(val)}
                </TableCell>
              ))}
              <TableCell className={cn(
                "text-right tabular-nums",
                mdcTotals.reduce((a, b) => a + b, 0) >= 0 ? "text-emerald-600" : "text-red-600"
              )}>
                {formatCurrency(mdcTotals.reduce((a, b) => a + b, 0))}
              </TableCell>
            </TableRow>

            {/* MDC % */}
            <TableRow className="bg-blue-50/50 dark:bg-blue-950/20 text-sm">
              <TableCell className="text-muted-foreground">MDC %</TableCell>
              {mdcPercentages.map((val, idx) => (
                <TableCell key={idx} className="text-right tabular-nums text-muted-foreground">
                  {val.toFixed(1)}%
                </TableCell>
              ))}
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {(revenueTotals.reduce((a, b) => a + b, 0) > 0 
                  ? (mdcTotals.reduce((a, b) => a + b, 0) / revenueTotals.reduce((a, b) => a + b, 0)) * 100 
                  : 0
                ).toFixed(1)}%
              </TableCell>
            </TableRow>

            {/* Fixed Costs */}
            {renderCategorySection("fixed_cost", INCOME_CATEGORIES.fixed_cost, fixedCostData)}

            {/* EBITDA */}
            <TableRow className="bg-emerald-50 dark:bg-emerald-950/30 font-bold text-lg">
              <TableCell>EBITDA</TableCell>
              {ebitdaTotals.map((val, idx) => (
                <TableCell key={idx} className={cn(
                  "text-right tabular-nums",
                  val >= 0 ? "text-emerald-600" : "text-red-600"
                )}>
                  {formatCurrency(val)}
                </TableCell>
              ))}
              <TableCell className={cn(
                "text-right tabular-nums text-lg",
                ebitdaTotals.reduce((a, b) => a + b, 0) >= 0 ? "text-emerald-600" : "text-red-600"
              )}>
                {formatCurrency(ebitdaTotals.reduce((a, b) => a + b, 0))}
              </TableCell>
            </TableRow>

            {/* Depreciation */}
            {renderCategorySection("depreciation", INCOME_CATEGORIES.depreciation, depreciationData)}

            {/* EBIT */}
            <TableRow className="bg-amber-50 dark:bg-amber-950/30 font-bold">
              <TableCell>EBIT</TableCell>
              {ebitTotals.map((val, idx) => (
                <TableCell key={idx} className={cn(
                  "text-right tabular-nums",
                  val >= 0 ? "text-emerald-600" : "text-red-600"
                )}>
                  {formatCurrency(val)}
                </TableCell>
              ))}
              <TableCell className={cn(
                "text-right tabular-nums",
                ebitTotals.reduce((a, b) => a + b, 0) >= 0 ? "text-emerald-600" : "text-red-600"
              )}>
                {formatCurrency(ebitTotals.reduce((a, b) => a + b, 0))}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <IncomeStatementEntryDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        year={year}
        isBudget={isBudget}
        defaultCategory={pendingCategory || undefined}
      />
    </>
  );
}
