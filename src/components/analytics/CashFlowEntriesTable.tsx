import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  Copy,
  ArrowUpCircle,
  ArrowDownCircle,
  TrendingUp,
  RefreshCw,
  Filter,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  CashFlowEntry,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  useCashFlowEntries,
  useDeleteCashFlowEntry,
  useCreateCashFlowEntry,
} from "@/hooks/useCashFlowEntries";
import { CashFlowEntryDialog } from "./CashFlowEntryDialog";

const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

interface CashFlowEntriesTableProps {
  onEdit?: (entry: CashFlowEntry) => void;
}

export function CashFlowEntriesTable({ onEdit }: CashFlowEntriesTableProps) {
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [editingEntry, setEditingEntry] = useState<CashFlowEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: entries, isLoading } = useCashFlowEntries({
    entryType: typeFilter !== "all" ? typeFilter : undefined,
    category: categoryFilter !== "all" ? categoryFilter : undefined,
  });

  const deleteEntry = useDeleteCashFlowEntry();
  const createEntry = useCreateCashFlowEntry();

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };

  const getCategoryLabel = (value: string) => {
    const cat = ALL_CATEGORIES.find((c) => c.value === value);
    return cat?.label || value;
  };

  const getTypeConfig = (type: string) => {
    switch (type) {
      case "income":
        return {
          label: "Entrata",
          icon: ArrowUpCircle,
          variant: "default" as const,
          className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
        };
      case "expense":
        return {
          label: "Uscita",
          icon: ArrowDownCircle,
          variant: "destructive" as const,
          className: "bg-destructive/10 text-destructive border-destructive/20",
        };
      case "forecast":
        return {
          label: "Previsione",
          icon: TrendingUp,
          variant: "secondary" as const,
          className: "bg-blue-500/10 text-blue-600 border-blue-500/20",
        };
      default:
        return {
          label: type,
          icon: ArrowDownCircle,
          variant: "outline" as const,
          className: "",
        };
    }
  };

  const handleDuplicate = async (entry: CashFlowEntry) => {
    await createEntry.mutateAsync({
      entry_type: entry.entry_type,
      category: entry.category,
      amount: Number(entry.amount),
      entry_date: format(new Date(), "yyyy-MM-dd"),
      description: entry.description,
      is_recurring: entry.is_recurring,
      recurring_period: entry.recurring_period,
      source_type: "manual",
      source_id: null,
    });
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deleteEntry.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Filtri:</span>
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            <SelectItem value="expense">Uscite</SelectItem>
            <SelectItem value="income">Entrate</SelectItem>
            <SelectItem value="forecast">Previsioni</SelectItem>
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutte le categorie</SelectItem>
            {ALL_CATEGORIES.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Descrizione</TableHead>
              <TableHead className="text-right">Importo</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <p className="text-muted-foreground">
                    Nessuna voce trovata. Aggiungi la prima voce!
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              entries?.map((entry) => {
                const typeConfig = getTypeConfig(entry.entry_type);
                const TypeIcon = typeConfig.icon;

                return (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">
                      {format(new Date(entry.entry_date), "dd MMM yyyy", {
                        locale: it,
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={typeConfig.className}
                      >
                        <TypeIcon className="w-3 h-3 mr-1" />
                        {typeConfig.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{getCategoryLabel(entry.category)}</span>
                        {entry.is_recurring && (
                          <RefreshCw className="w-3 h-3 text-muted-foreground" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {entry.description || "-"}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      <span
                        className={
                          entry.entry_type === "income"
                            ? "text-emerald-600"
                            : entry.entry_type === "expense"
                            ? "text-destructive"
                            : ""
                        }
                      >
                        {entry.entry_type === "income" ? "+" : "-"}
                        {formatCurrency(Number(entry.amount))}
                      </span>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => setEditingEntry(entry)}
                          >
                            <Pencil className="w-4 h-4 mr-2" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDuplicate(entry)}
                          >
                            <Copy className="w-4 h-4 mr-2" />
                            Duplica
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteId(entry.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <CashFlowEntryDialog
        open={!!editingEntry}
        onOpenChange={(open) => !open && setEditingEntry(null)}
        entry={editingEntry}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questa voce? L'azione non può essere
              annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
