import { useState } from "react";
import { useContractGroups } from "@/hooks/useContractGroups";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Search, Calendar, Euro, FileText, ChevronRight, Plus } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { useContractsByGroup } from "@/hooks/useContractGroups";
import { CreateGroupFromContractsDialog } from "@/components/contratti/CreateGroupFromContractsDialog";

function GroupCard({ group }: { group: any }) {
  const navigate = useNavigate();
  const { data: contracts = [] } = useContractsByGroup(group.id);
  const usedFee = contracts.reduce((sum: number, c: any) => sum + (c.group_fee_share || 0), 0);
  const remaining = group.total_monthly_fee - usedFee;

  return (
    <Card 
      className="hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => {
        navigate(`/gruppi-contratto/${group.id}`);
      }}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            {group.group_number && (
              <Badge variant="outline" className="font-mono text-xs">{group.group_number}</Badge>
            )}
            <CardTitle className="text-base">{group.group_name}</CardTitle>
          </div>
          <Badge variant={group.financing_type === "finanziato" ? "default" : "secondary"}>
            {group.financing_type === "finanziato" ? "Finanziato" : "Diretto"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Canone Totale</p>
            <p className="font-semibold flex items-center gap-1">
              <Euro className="h-3 w-3" />
              {group.total_monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}/mese
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Assegnato</p>
            <p className="font-medium">{usedFee.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Disponibile</p>
            <p className={`font-medium ${remaining < 0 ? "text-destructive" : remaining === 0 ? "text-muted-foreground" : "text-green-600"}`}>
              {remaining.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €
            </p>
          </div>
        </div>

        {group.start_date && (
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {format(new Date(group.start_date), "dd MMM yyyy", { locale: it })}
              {group.end_date && ` → ${format(new Date(group.end_date), "dd MMM yyyy", { locale: it })}`}
            </span>
            {group.duration_months && <span>{group.duration_months} mesi</span>}
          </div>
        )}

        {group.bank_practice_number && (
          <p className="text-xs text-muted-foreground">
            Pratica banca: {group.bank_practice_number}
          </p>
        )}

        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <FileText className="h-3 w-3" />
            {contracts.length} contratt{contracts.length === 1 ? "o" : "i"} collegat{contracts.length === 1 ? "o" : "i"}
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function GruppiContratto() {
  const { data: groups = [], isLoading } = useContractGroups();
  const [search, setSearch] = useState("");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const filtered = groups.filter(g =>
    g.group_name.toLowerCase().includes(search.toLowerCase()) ||
    (g.bank_practice_number || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gruppi Contratto</h1>
          <p className="text-muted-foreground">
            Gestisci i bundle contrattuali con canone unico condiviso
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Crea Gruppo
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca gruppo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Package className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">
              {search ? "Nessun gruppo trovato" : "Nessun gruppo contratto creato"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Crea un bundle durante la creazione di un nuovo contratto
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(group => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      )}

      <CreateGroupFromContractsDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
