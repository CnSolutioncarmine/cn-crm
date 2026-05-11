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
  Trash2, 
  Edit,
  Target,
  Users,
  RefreshCw
} from "lucide-react";
import { useContactSegments, useDeleteContactSegment } from "@/hooks/useMarketing";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface ContactSegmentsListProps {
  onEdit: (segment?: any) => void;
}

export function ContactSegmentsList({ onEdit }: ContactSegmentsListProps) {
  const [search, setSearch] = useState("");
  const { data: segments, isLoading } = useContactSegments();
  const deleteSegment = useDeleteContactSegment();

  const filteredSegments = segments?.filter(segment =>
    segment.name.toLowerCase().includes(search.toLowerCase()) ||
    segment.description?.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Segmenti Contatti</CardTitle>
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
          <CardTitle>Segmenti Contatti</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca segmenti..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredSegments?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Target className="mx-auto h-12 w-12 mb-4 opacity-50" />
            <p>Nessun segmento trovato</p>
            <p className="text-sm">Crea il tuo primo segmento per targettizzare le campagne</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Contatti</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Creato</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSegments?.map((segment) => (
                <TableRow key={segment.id}>
                  <TableCell>
                    <div className="font-medium">{segment.name}</div>
                    {segment.description && (
                      <div className="text-sm text-muted-foreground truncate max-w-xs">
                        {segment.description}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={segment.segment_type === "dynamic" ? "default" : "secondary"}>
                      {segment.segment_type === "dynamic" ? (
                        <>
                          <RefreshCw className="mr-1 h-3 w-3" />
                          Dinamico
                        </>
                      ) : (
                        <>
                          <Users className="mr-1 h-3 w-3" />
                          Statico
                        </>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      {segment.contact_count}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={segment.is_active ? "default" : "outline"}>
                      {segment.is_active ? "Attivo" : "Inattivo"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {format(new Date(segment.created_at), "dd MMM yyyy", { locale: it })}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEdit(segment)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Modifica
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => deleteSegment.mutate(segment.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Elimina
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
