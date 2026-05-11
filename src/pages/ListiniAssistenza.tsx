import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  DollarSign, Plus, Star, MoreVertical, Edit, Trash2, 
  Clock, Car, Phone, Calendar, Percent
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
} from '@/components/ui/dropdown-menu';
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
import { useServicePriceLists, useDeleteServicePriceList, ServicePriceList } from '@/hooks/useServicePriceLists';

export default function ListiniAssistenza() {
  const navigate = useNavigate();
  const { data: priceLists, isLoading } = useServicePriceLists();
  const deletePriceList = useDeleteServicePriceList();
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [priceListToDelete, setPriceListToDelete] = useState<string | null>(null);

  const handleEdit = (priceList: ServicePriceList) => {
    navigate(`/assistenza/listini/${priceList.id}/modifica`);
  };

  const handleDelete = async () => {
    if (priceListToDelete) {
      await deletePriceList.mutateAsync(priceListToDelete);
      setDeleteDialogOpen(false);
      setPriceListToDelete(null);
    }
  };

  const defaultList = priceLists?.find(p => p.is_default);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Listini Prezzi Assistenza</h1>
          <p className="text-muted-foreground text-sm">Gestione tariffe per interventi tecnici</p>
        </div>
        <Button onClick={() => navigate("/assistenza/listini/nuovo")}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Listino
        </Button>
      </div>

      {/* Default Price List Summary */}
      {defaultList && (
        <Card className="border-primary/50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 text-primary fill-primary" />
                <CardTitle>Listino Predefinito: {defaultList.name}</CardTitle>
              </div>
              <Badge>Default</Badge>
            </div>
            <CardDescription>
              Questo listino viene applicato automaticamente ai ticket dei clienti senza contratto
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" />
                  Diritto Chiamata
                </div>
                <div className="text-xl font-bold">€{defaultList.call_fee.toFixed(2)}</div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Tariffa Oraria
                </div>
                <div className="text-xl font-bold">€{defaultList.hourly_rate_onsite.toFixed(2)}/h</div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Car className="h-3.5 w-3.5" />
                  Costo/Km
                </div>
                <div className="text-xl font-bold">€{defaultList.km_rate.toFixed(2)}</div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  Tariffa Giornaliera
                </div>
                <div className="text-xl font-bold">€{defaultList.daily_rate.toFixed(2)}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Price Lists Table */}
      <Card>
        <CardHeader>
          <CardTitle>Tutti i Listini</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : priceLists?.length === 0 ? (
            <div className="text-center py-12">
              <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">Nessun listino prezzi</h3>
              <p className="text-muted-foreground mb-4">Crea il primo listino per gestire le tariffe</p>
              <Button onClick={() => navigate("/assistenza/listini/nuovo")}>
                <Plus className="h-4 w-4 mr-2" />
                Nuovo Listino
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto"><Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Diritto Chiamata</TableHead>
                  <TableHead>Tariffa Oraria</TableHead>
                  <TableHead>Costo/Km</TableHead>
                  <TableHead>Moltiplicatori</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {priceLists?.map((priceList) => (
                  <TableRow key={priceList.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {priceList.is_default && (
                          <Star className="h-4 w-4 text-primary fill-primary" />
                        )}
                        <div>
                          <span className="font-medium">{priceList.name}</span>
                          {priceList.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {priceList.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>€{priceList.call_fee.toFixed(2)}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>On-site: €{priceList.hourly_rate_onsite.toFixed(2)}/h</div>
                        <div className="text-muted-foreground text-xs">
                          Lab: €{priceList.hourly_rate_lab.toFixed(2)}/h
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>€{priceList.km_rate.toFixed(2)}/km</div>
                        {priceList.km_threshold_free > 0 && (
                          <div className="text-muted-foreground text-xs">
                            {priceList.km_threshold_free} km gratis
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Badge variant="outline" className="text-xs">
                          Straord. x{priceList.overtime_multiplier}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          Weekend x{priceList.weekend_multiplier}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {priceList.is_default && (
                          <Badge>Default</Badge>
                        )}
                        <Badge variant={priceList.is_active ? 'default' : 'secondary'}>
                          {priceList.is_active ? 'Attivo' : 'Inattivo'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(priceList)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => {
                              setPriceListToDelete(priceList.id);
                              setDeleteDialogOpen(true);
                            }}
                            className="text-destructive"
                            disabled={priceList.is_default}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table></div>
          )}
        </CardContent>
      </Card>

      {/* Info Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Diritto di Chiamata
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Importo fisso applicato per ogni intervento on-site. 
            Opzionalmente può essere applicato anche agli interventi in laboratorio.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Car className="h-4 w-4" />
              Costi Chilometrici
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Costo per km percorso. È possibile impostare una soglia di km gratuiti 
            e scegliere se calcolare andata e ritorno.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Percent className="h-4 w-4" />
              Moltiplicatori
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Coefficienti per straordinari, weekend e festivi. 
            Si applicano alla tariffa oraria base.
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il listino?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. I clienti assegnati a questo listino 
              utilizzeranno il listino predefinito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
