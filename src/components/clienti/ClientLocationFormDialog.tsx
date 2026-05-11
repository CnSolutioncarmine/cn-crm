import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Building2 } from "lucide-react";
import { 
  useCreateClientLocation, 
  useUpdateClientLocation, 
  type ClientLocation,
  type LocationType 
} from "@/hooks/useClientLocations";
import { AddressAutocompleteField } from "@/components/ui/AddressAutocompleteField";
import { UnsavedChangesDialog } from "@/components/ui/UnsavedChangesDialog";

const formSchema = z.object({
  location_name: z.string().min(1, "Nome sede richiesto"),
  location_code: z.string().optional(),
  location_type: z.string().optional(),
  is_primary: z.boolean().default(false),
  is_billing_address: z.boolean().default(false),
  is_shipping_address: z.boolean().default(false),
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  postal_code: z.string().optional(),
  phone: z.string().optional(),
  phone2: z.string().optional(),
  delivery_notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface ClientLocationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  location?: ClientLocation | null;
  onLocationCreated?: (location: any) => void;
}

export const ClientLocationFormDialog = ({
  open,
  onOpenChange,
  clientId,
  location,
  onLocationCreated,
}: ClientLocationFormDialogProps) => {
  const createLocation = useCreateClientLocation();
  const updateLocation = useUpdateClientLocation();
  const isEditing = !!location;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      location_name: "",
      location_code: "",
      location_type: "",
      is_primary: false,
      is_billing_address: false,
      is_shipping_address: false,
      address: "",
      city: "",
      province: "",
      postal_code: "",
      phone: "",
      phone2: "",
      delivery_notes: "",
    },
  });

  useEffect(() => {
    if (location) {
      form.reset({
        location_name: location.location_name || "",
        location_code: location.location_code || "",
        location_type: location.location_type || "",
        is_primary: location.is_primary || false,
        is_billing_address: location.is_billing_address || false,
        is_shipping_address: location.is_shipping_address || false,
        address: location.address || "",
        city: location.city || "",
        province: location.province || "",
        postal_code: location.postal_code || "",
        phone: location.phone || "",
        phone2: location.phone2 || "",
        delivery_notes: location.delivery_notes || "",
      });
    } else {
      form.reset({
        location_name: "",
        location_code: "",
        location_type: "",
        is_primary: false,
        is_billing_address: false,
        is_shipping_address: false,
        address: "",
        city: "",
        province: "",
        postal_code: "",
        phone: "",
        phone2: "",
        delivery_notes: "",
      });
    }
  }, [location, form]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      location_name: values.location_name,
      location_code: values.location_code || undefined,
      location_type: (values.location_type as LocationType) || undefined,
      is_primary: values.is_primary,
      is_billing_address: values.is_billing_address,
      is_shipping_address: values.is_shipping_address,
      address: values.address || undefined,
      city: values.city || undefined,
      province: values.province || undefined,
      postal_code: values.postal_code || undefined,
      phone: values.phone || undefined,
      phone2: values.phone2 || undefined,
      delivery_notes: values.delivery_notes || undefined,
    };

    if (location) {
      await updateLocation.mutateAsync({ id: location.id, ...payload });
    } else {
      const created = await createLocation.mutateAsync({ client_id: clientId, ...payload });
      onLocationCreated?.(created);
    }
    onOpenChange(false);
  };

  const isPending = createLocation.isPending || updateLocation.isPending;
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (!next && form.formState.isDirty && !isPending) {
      setConfirmOpen(true);
      return;
    }
    onOpenChange(next);
  };

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            {isEditing ? "Modifica Sede" : "Nuova Sede"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Dati principali */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="location_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome Sede *</FormLabel>
                    <FormControl>
                      <Input placeholder="Sede Milano" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="location_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Codice</FormLabel>
                    <FormControl>
                      <Input placeholder="MI-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="location_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo Sede</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="legale">Sede Legale</SelectItem>
                      <SelectItem value="operativa">Sede Operativa</SelectItem>
                      <SelectItem value="magazzino">Magazzino</SelectItem>
                      <SelectItem value="punto_vendita">Punto Vendita</SelectItem>
                      <SelectItem value="altra">Altra</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Flag */}
            <div className="space-y-3 rounded-lg border p-4">
              <FormField
                control={form.control}
                name="is_primary"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <div>
                      <FormLabel>Sede Principale</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Imposta come sede principale del cliente
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_billing_address"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <div>
                      <FormLabel>Sede Fatturazione</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Usa questo indirizzo per le fatture
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_shipping_address"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <div>
                      <FormLabel>Sede Spedizione</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Usa questo indirizzo per le spedizioni
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            {/* Indirizzo con Autocomplete */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Indirizzo</h4>
              <AddressAutocompleteField
                value={{
                  address: form.watch("address") || "",
                  postal_code: form.watch("postal_code") || "",
                  city: form.watch("city") || "",
                  province: form.watch("province") || "",
                }}
                onChange={(values) => {
                  if (values.address !== undefined) form.setValue("address", values.address);
                  if (values.postal_code !== undefined) form.setValue("postal_code", values.postal_code);
                  if (values.city !== undefined) form.setValue("city", values.city);
                  if (values.province !== undefined) form.setValue("province", values.province);
                }}
                label="Via/Piazza"
              />
            </div>

            {/* Telefoni */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefono</FormLabel>
                    <FormControl>
                      <Input placeholder="+39 02 1234567" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone2"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefono 2</FormLabel>
                    <FormControl>
                      <Input placeholder="+39 02 7654321" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>


            {/* Note consegna */}
            <FormField
              control={form.control}
              name="delivery_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note Consegna</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Indicazioni per la consegna, orari di apertura, etc." 
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Salva Modifiche" : "Aggiungi Sede"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
    <UnsavedChangesDialog
      open={confirmOpen}
      onStay={() => setConfirmOpen(false)}
      onLeave={() => {
        setConfirmOpen(false);
        form.reset();
        onOpenChange(false);
      }}
    />
    </>
  );
};
