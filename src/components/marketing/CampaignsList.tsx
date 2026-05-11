import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  MoreHorizontal, 
  Search, 
  Play, 
  Pause, 
  Trash2, 
  Edit,
  Mail,
  Megaphone,
  Zap,
  MessageSquare
} from "lucide-react";
import { useCampaigns, useUpdateCampaign, useDeleteCampaign } from "@/hooks/useMarketing";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface CampaignsListProps {
  onEdit: (campaign?: any) => void;
}

const statusColors: Record<string, string> = {
  draft: "bg-gray-500",
  scheduled: "bg-blue-500",
  active: "bg-green-500",
  paused: "bg-yellow-500",
  completed: "bg-purple-500",
  cancelled: "bg-red-500",
};

const statusLabels: Record<string, string> = {
  draft: "Bozza",
  scheduled: "Programmata",
  active: "Attiva",
  paused: "In pausa",
  completed: "Completata",
  cancelled: "Annullata",
};

const typeIcons: Record<string, any> = {
  email: Mail,
  newsletter: Megaphone,
  automation: Zap,
  sms: MessageSquare,
};

export function CampaignsList({ onEdit }: CampaignsListProps) {
  const [search, setSearch] = useState("");
  const { data: campaigns, isLoading } = useCampaigns();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();

  const filteredCampaigns = campaigns?.filter(campaign =>
    campaign.name.toLowerCase().includes(search.toLowerCase()) ||
    campaign.description?.toLowerCase().includes(search.toLowerCase())
  );

  const handleStatusChange = (id: string, newStatus: string) => {
    updateCampaign.mutate({ id, status: newStatus as any });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Campagne</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Campagne Marketing</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca campagne..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredCampaigns?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Megaphone className="mx-auto h-12 w-12 mb-4 opacity-50" />
            <p>Nessuna campagna trovata</p>
            <p className="text-sm">Crea la tua prima campagna marketing</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campagna</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Segmento</TableHead>
                <TableHead>Data Inizio</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCampaigns?.map((campaign) => {
                const TypeIcon = typeIcons[campaign.campaign_type] || Mail;
                return (
                  <TableRow key={campaign.id}>
                    <TableCell>
                      <div className="font-medium">{campaign.name}</div>
                      {campaign.description && (
                        <div className="text-sm text-muted-foreground truncate max-w-xs">
                          {campaign.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TypeIcon className="h-4 w-4" />
                        <span className="capitalize">{campaign.campaign_type}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={statusColors[campaign.status]}>
                        {statusLabels[campaign.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {campaign.segment_id ? "Segmento" : "-"}
                    </TableCell>
                    <TableCell>
                      {campaign.start_date
                        ? format(new Date(campaign.start_date), "dd MMM yyyy", { locale: it })
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onEdit(campaign)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Modifica
                          </DropdownMenuItem>
                          {campaign.status === "draft" || campaign.status === "paused" ? (
                            <DropdownMenuItem 
                              onClick={() => handleStatusChange(campaign.id, "active")}
                            >
                              <Play className="mr-2 h-4 w-4" />
                              Avvia
                            </DropdownMenuItem>
                          ) : campaign.status === "active" ? (
                            <DropdownMenuItem 
                              onClick={() => handleStatusChange(campaign.id, "paused")}
                            >
                              <Pause className="mr-2 h-4 w-4" />
                              Pausa
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem 
                            onClick={() => deleteCampaign.mutate(campaign.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
