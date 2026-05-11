import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCreateClient, useUpdateClient, type Client } from "@/hooks/useClients";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Building2, User, MapPin, FileText, Wallet } from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

export type ClientStatus = "lead" | "prospect" | "attivo" | "sospeso" | "cessato";

const clientSchema = z.object({
  company_name: z.string().min(1, "Ragione sociale obbligatoria"),
  vat_number: z.string().max(11, "La P.IVA deve avere massimo 11 caratteri").optional(),
  fiscal_code: z.string().optional(),
  pec: z.string().email("PEC non valida").optional().or(z.literal("")),
  sdi: z.string().optional(),
  legal_address: z.string().optional(),
  installation_address: z.string().optional(),
  sector: z.string().optional(),
  company_size: z.string().optional(),
  status: z.enum(["lead", "prospect", "attivo", "sospeso", "cessato"]),
  agent_id: z.string().optional().nullable(),
  decision_maker_name: z.string().optional(),
  decision_maker_email: z.string().email("Email non valida").optional().or(z.literal("")),
  decision_maker_phone: z.string().optional(),
  tech_contact_name: z.string().optional(),
  tech_contact_email: z.string().email("Email non valida").optional().or(z.literal("")),
  tech_contact_phone: z.string().optional(),
  admin_contact_name: z.string().optional(),
  admin_contact_email: z.string().email("Email non valida").optional().or(z.literal("")),
  admin_contact_phone: z.string().optional(),
  economic_referent_name: z.string().optional(),
  economic_referent_email: z.string().email("Email non valida").optional().or(z.literal("")),
  economic_referent_phone: z.string().optional(),
  economic_referent_otp_channel: z.string().optional(),
  notes: z.string().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

interface ClientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client | null;
}

export function ClientFormDialog({ open, onOpenChange, client }: ClientFormDialogProps) {
  const [activeTab, setActiveTab] = useState("azienda");
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const { toast } = useToast();
  const { employee } = useAuthContext();
  const { currentCompany } = useCompanyContext();
  const isEditing = !!client;
  const isCommerciale = employee?.company_role === 'commerciale';

  // Load commerciale employees for agent selector
  const [commercialeEmployees, setCommercialeEmployees] = useState<{ id: string; first_name: string; last_name: string }[]>([]);

  useEffect(() => {
    if (!currentCompany?.id) return;
    const load = async () => {
      const { data } = await supabase
        .from("employees")
        .select("id, first_name, last_name, company_role, status, company_id")
        .eq("company_id", currentCompany.id);
      if (data) {
        setCommercialeEmployees(
          (data as any[]).filter((e: any) => e.company_role === "commerciale" && e.status === "attivo")
        );
      }
    };
    load();
  }, [currentCompany?.id]);

  const form = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      company_name: "",
      vat_number: "",
      fiscal_code: "",
      pec: "",
      sdi: "",
      legal_address: "",
      installation_address: "",
      sector: "",
      company_size: "",
      status: "lead",
      agent_id: isCommerciale ? employee?.id || "" : "",
      decision_maker_name: "",
      decision_maker_email: "",
      decision_maker_phone: "",
      tech_contact_name: "",
      tech_contact_email: "",
      tech_contact_phone: "",
      admin_contact_name: "",
      admin_contact_email: "",
      admin_contact_phone: "",
      economic_referent_name: "",
      economic_referent_email: "",
      economic_referent_phone: "",
      economic_referent_otp_channel: "email",
      notes: "",
    },
  });

  useEffect(() => {
    if (client) {
      form.reset({
        company_name: client.company_name || "",
        vat_number: client.vat_number || "",
        fiscal_code: client.fiscal_code || "",
        pec: client.pec || "",
        sdi: client.sdi || "",
        legal_address: client.legal_address || "",
        installation_address: client.installation_address || "",
        sector: client.sector || "",
        company_size: client.company_size || "",
        status: client.status || "lead",
        agent_id: client.agent_id || (isCommerciale ? employee?.id || "" : ""),
        decision_maker_name: client.decision_maker_name || "",
        decision_maker_email: client.decision_maker_email || "",
        decision_maker_phone: client.decision_maker_phone || "",
        tech_contact_name: client.tech_contact_name || "",
        tech_contact_email: client.tech_contact_email || "",
        tech_contact_phone: client.tech_contact_phone || "",
        admin_contact_name: client.admin_contact_name || "",
        admin_contact_email: client.admin_contact_email || "",
        admin_contact_phone: client.admin_contact_phone || "",
        economic_referent_name: (client as any).economic_referent_name || "",
        economic_referent_email: (client as any).economic_referent_email || "",
        economic_referent_phone: (client as any).economic_referent_phone || "",
        economic_referent_otp_channel: (client as any).economic_referent_otp_channel || "email",
        notes: client.notes || "",
      });
    } else {
      form.reset({
        company_name: "",
        vat_number: "",
        fiscal_code: "",
        pec: "",
        sdi: "",
        legal_address: "",
        installation_address: "",
        sector: "",
        company_size: "",
        status: "lead",
        agent_id: isCommerciale ? employee?.id || "" : "",
        decision_maker_name: "",
        decision_maker_email: "",
        decision_maker_phone: "",
        tech_contact_name: "",
        tech_contact_email: "",
        tech_contact_phone: "",
        admin_contact_name: "",
        admin_contact_email: "",
        admin_contact_phone: "",
        economic_referent_name: "",
        economic_referent_email: "",
        economic_referent_phone: "",
        economic_referent_otp_channel: "email",
        notes: "",
      });
    }
  }, [client, form]);

  const onSubmit = async (data: ClientFormData) => {
    try {
      const clientPayload = {
        company_name: data.company_name,
        vat_number: data.vat_number || null,
        fiscal_code: data.fiscal_code || null,
        pec: data.pec || null,
        sdi: data.sdi || null,
        legal_address: data.legal_address || null,
        installation_address: data.installation_address || null,
        sector: data.sector || null,
        company_size: data.company_size || null,
        status: data.status as ClientStatus,
        agent_id: data.agent_id || null,
        decision_maker_name: data.decision_maker_name || null,
        decision_maker_email: data.decision_maker_email || null,
        decision_maker_phone: data.decision_maker_phone || null,
        tech_contact_name: data.tech_contact_name || null,
        tech_contact_email: data.tech_contact_email || null,
        tech_contact_phone: data.tech_contact_phone || null,
        admin_contact_name: data.admin_contact_name || null,
        admin_contact_email: data.admin_contact_email || null,
        admin_contact_phone: data.admin_contact_phone || null,
        economic_referent_name: data.economic_referent_name || null,
        economic_referent_email: data.economic_referent_email || null,
        economic_referent_phone: data.economic_referent_phone || null,
        economic_referent_otp_channel: data.economic_referent_otp_channel || null,
        notes: data.notes || null,
      };

      if (isEditing && client) {
        await updateClient.mutateAsync({ id: client.id, ...clientPayload });
        toast({
          title: "Cliente aggiornato",
          description: "Le modifiche sono state salvate con successo",
        });
      } else {
        await createClient.mutateAsync(clientPayload);
        toast({
          title: "Cliente creato",
          description: "Il cliente è stato salvato con successo",
        });
      }

      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Errore",
        description: isEditing ? "Impossibile aggiornare il cliente" : "Impossibile creare il cliente",
        variant: "destructive",
      });
    }
  };

  const isPending = createClient.isPending || updateClient.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" isDirty={form.formState.isDirty}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            {isEditing ? "Modifica Cliente" : "Nuovo Cliente"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="azienda" className="flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                Azienda
              </TabsTrigger>
              <TabsTrigger value="contatti" className="flex items-center gap-1">
                <User className="w-4 h-4" />
                Contatti
              </TabsTrigger>
              <TabsTrigger value="indirizzi" className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                Indirizzi
              </TabsTrigger>
              <TabsTrigger value="note" className="flex items-center gap-1">
                <FileText className="w-4 h-4" />
                Note
              </TabsTrigger>
            </TabsList>

            <TabsContent value="azienda" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="company_name">Ragione Sociale *</Label>
                  <Input id="company_name" {...form.register("company_name")} />
                  {form.formState.errors.company_name && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.company_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="vat_number">Partita IVA</Label>
                  <Input id="vat_number" maxLength={11} {...form.register("vat_number")} />
                  {form.formState.errors.vat_number && (
                    <p className="text-sm text-destructive mt-1">{form.formState.errors.vat_number.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="fiscal_code">Codice Fiscale</Label>
                  <Input id="fiscal_code" {...form.register("fiscal_code")} />
                </div>

                <div>
                  <Label htmlFor="pec">PEC</Label>
                  <Input id="pec" type="email" {...form.register("pec")} />
                </div>

                <div>
                  <Label htmlFor="sdi">Codice SDI</Label>
                  <Input id="sdi" {...form.register("sdi")} />
                </div>

                <div>
                  <Label htmlFor="sector">Settore</Label>
                  <Input id="sector" {...form.register("sector")} />
                </div>

                <div>
                  <Label htmlFor="company_size">Dimensione Azienda</Label>
                  <Select
                    value={form.watch("company_size")}
                    onValueChange={(value) => form.setValue("company_size", value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona dimensione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-10">1-10 dipendenti</SelectItem>
                      <SelectItem value="11-50">11-50 dipendenti</SelectItem>
                      <SelectItem value="51-200">51-200 dipendenti</SelectItem>
                      <SelectItem value="200+">200+ dipendenti</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="status">Stato</Label>
                  <Select
                    value={form.watch("status")}
                    onValueChange={(value) => form.setValue("status", value as ClientStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lead">Lead</SelectItem>
                      <SelectItem value="prospect">Prospect</SelectItem>
                      <SelectItem value="attivo">Attivo</SelectItem>
                      <SelectItem value="sospeso">Sospeso</SelectItem>
                      <SelectItem value="cessato">Cessato</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-2">
                  <Label htmlFor="agent_id">Agente Commerciale</Label>
                  <Select
                    value={form.watch("agent_id") || ""}
                    onValueChange={(value) => form.setValue("agent_id", value === "_none" ? null : value)}
                    disabled={isCommerciale}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona agente" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Nessun agente</SelectItem>
                      {commercialeEmployees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.first_name} {emp.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="contatti" className="space-y-6 mt-4">
              {/* Decision Maker */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground">Decisore</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="decision_maker_name">Nome</Label>
                    <Input id="decision_maker_name" {...form.register("decision_maker_name")} />
                  </div>
                  <div>
                    <Label htmlFor="decision_maker_email">Email</Label>
                    <Input id="decision_maker_email" type="email" {...form.register("decision_maker_email")} />
                  </div>
                  <div>
                    <Label htmlFor="decision_maker_phone">Telefono</Label>
                    <Input id="decision_maker_phone" {...form.register("decision_maker_phone")} />
                  </div>
                </div>
              </div>

              {/* Tech Contact */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground">Referente Tecnico</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="tech_contact_name">Nome</Label>
                    <Input id="tech_contact_name" {...form.register("tech_contact_name")} />
                  </div>
                  <div>
                    <Label htmlFor="tech_contact_email">Email</Label>
                    <Input id="tech_contact_email" type="email" {...form.register("tech_contact_email")} />
                  </div>
                  <div>
                    <Label htmlFor="tech_contact_phone">Telefono</Label>
                    <Input id="tech_contact_phone" {...form.register("tech_contact_phone")} />
                  </div>
                </div>
              </div>

              {/* Admin Contact */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground">Referente Amministrativo</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="admin_contact_name">Nome</Label>
                    <Input id="admin_contact_name" {...form.register("admin_contact_name")} />
                  </div>
                  <div>
                    <Label htmlFor="admin_contact_email">Email</Label>
                    <Input id="admin_contact_email" type="email" {...form.register("admin_contact_email")} />
                  </div>
                  <div>
                    <Label htmlFor="admin_contact_phone">Telefono</Label>
                    <Input id="admin_contact_phone" {...form.register("admin_contact_phone")} />
                  </div>
                </div>
              </div>

              {/* Economic Referent */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground flex items-center gap-1">
                  <Wallet className="h-4 w-4" />
                  Referente Economico (Firma Extra)
                </h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="economic_referent_name">Nome</Label>
                    <Input id="economic_referent_name" {...form.register("economic_referent_name")} placeholder="Nome e Cognome" />
                  </div>
                  <div>
                    <Label htmlFor="economic_referent_email">Email</Label>
                    <Input id="economic_referent_email" type="email" {...form.register("economic_referent_email")} />
                  </div>
                  <div>
                    <Label htmlFor="economic_referent_phone">Telefono</Label>
                    <Input id="economic_referent_phone" {...form.register("economic_referent_phone")} />
                  </div>
                </div>
                <div className="w-48">
                  <Label htmlFor="economic_referent_otp_channel">Canale OTP preferito</Label>
                  <Select
                    value={form.watch("economic_referent_otp_channel") || "email"}
                    onValueChange={(value) => form.setValue("economic_referent_otp_channel", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="indirizzi" className="space-y-4 mt-4">
              <div>
                <Label htmlFor="legal_address">Sede Legale</Label>
                <Textarea
                  id="legal_address"
                  {...form.register("legal_address")}
                  placeholder="Via, CAP, Città, Provincia"
                />
              </div>

              <div>
                <Label htmlFor="installation_address">Indirizzo Installazione</Label>
                <Textarea
                  id="installation_address"
                  {...form.register("installation_address")}
                  placeholder="Via, CAP, Città, Provincia"
                />
              </div>
            </TabsContent>

            <TabsContent value="note" className="mt-4">
              <div>
                <Label htmlFor="notes">Note</Label>
                <Textarea
                  id="notes"
                  {...form.register("notes")}
                  placeholder="Note aggiuntive sul cliente..."
                  rows={6}
                />
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Salva Modifiche" : "Salva Cliente"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
