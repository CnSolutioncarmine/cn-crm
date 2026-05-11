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
  Users,
  Mail,
  UserX
} from "lucide-react";
import { useNewsletterSubscribers, useUpdateNewsletterSubscriber, useDeleteNewsletterSubscriber } from "@/hooks/useMarketing";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface NewsletterSubscribersListProps {
  onEdit: (subscriber?: any) => void;
}

const statusColors: Record<string, string> = {
  active: "bg-green-500",
  unsubscribed: "bg-gray-500",
  bounced: "bg-red-500",
  complained: "bg-orange-500",
};

const statusLabels: Record<string, string> = {
  active: "Attivo",
  unsubscribed: "Disiscritto",
  bounced: "Bounced",
  complained: "Reclamo",
};

export function NewsletterSubscribersList({ onEdit }: NewsletterSubscribersListProps) {
  const [search, setSearch] = useState("");
  const { data: subscribers, isLoading } = useNewsletterSubscribers();
  const updateSubscriber = useUpdateNewsletterSubscriber();
  const deleteSubscriber = useDeleteNewsletterSubscriber();

  const filteredSubscribers = subscribers?.filter(subscriber =>
    subscriber.email.toLowerCase().includes(search.toLowerCase()) ||
    subscriber.name?.toLowerCase().includes(search.toLowerCase())
  );

  const handleUnsubscribe = (id: string) => {
    updateSubscriber.mutate({ 
      id, 
      status: 'unsubscribed'
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Iscritti Newsletter</CardTitle>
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
          <CardTitle>Iscritti Newsletter</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca iscritti..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredSubscribers?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
            <p>Nessun iscritto trovato</p>
            <p className="text-sm">Aggiungi iscritti alla tua newsletter</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Iscritto</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Fonte</TableHead>
                <TableHead>Iscritto il</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSubscribers?.map((subscriber) => (
                <TableRow key={subscriber.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium">{subscriber.name || subscriber.email}</div>
                        {subscriber.name && (
                          <div className="text-sm text-muted-foreground">{subscriber.email}</div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusColors[subscriber.status]}>
                      {statusLabels[subscriber.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {subscriber.clients?.company_name || "-"}
                  </TableCell>
                  <TableCell>
                    <span className="capitalize">{subscriber.source}</span>
                  </TableCell>
                  <TableCell>
                    {format(new Date(subscriber.subscribed_at), "dd MMM yyyy", { locale: it })}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {subscriber.tags?.slice(0, 3).map((tag, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                      {subscriber.tags?.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{subscriber.tags.length - 3}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEdit(subscriber)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Modifica
                        </DropdownMenuItem>
                        {subscriber.status === 'active' && (
                          <DropdownMenuItem onClick={() => handleUnsubscribe(subscriber.id)}>
                            <UserX className="mr-2 h-4 w-4" />
                            Disiscrivi
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem 
                          onClick={() => deleteSubscriber.mutate(subscriber.id)}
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
