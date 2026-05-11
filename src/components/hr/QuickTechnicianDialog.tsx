import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Wrench, Mail, KeyRound } from "lucide-react";

const quickTechSchema = z.object({
  first_name: z.string().min(1, "Nome obbligatorio"),
  last_name: z.string().min(1, "Cognome obbligatorio"),
  email: z.string().email("Email non valida"),
  mobile: z.string().optional().or(z.literal("")),
  access_method: z.enum(["invite", "password"]),
  password: z.string().min(6, "Minimo 6 caratteri").optional().or(z.literal("")),
}).refine((data) => {
  if (data.access_method === "password" && !data.password) return false;
  return true;
}, { message: "Password obbligatoria", path: ["password"] });

type QuickTechFormData = z.infer<typeof quickTechSchema>;

interface QuickTechnicianDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickTechnicianDialog({ open, onOpenChange }: QuickTechnicianDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const form = useForm<QuickTechFormData>({
    resolver: zodResolver(quickTechSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      mobile: "",
      access_method: "invite",
      password: "",
    },
  });

  const accessMethod = form.watch("access_method");

  const onSubmit = async (data: QuickTechFormData) => {
    if (!currentCompany?.id) {
      toast({ title: "Errore", description: "Nessuna azienda selezionata", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    try {
      let userId: string | undefined;

      // If password method, create auth user via edge function (no session switch)
      if (data.access_method === "password" && data.password) {
        const response = await supabase.functions.invoke('create-employee-account', {
          body: {
            email: data.email,
            password: data.password,
            firstName: data.first_name,
            lastName: data.last_name,
            systemRole: 'user',
            companyId: currentCompany.id,
          },
        });
        if (response.error || response.data?.error) {
          throw new Error(response.data?.error || response.error?.message || "Errore creazione account");
        }
        userId = response.data?.userId;
        if (!userId) throw new Error("Impossibile creare l'account");
      }

      // Create employee
      const { data: newEmployee, error: empError } = await supabase
        .from("employees")
        .insert([{
          first_name: data.first_name,
          last_name: data.last_name,
          work_email: data.email,
          mobile: data.mobile || undefined,
          company_id: currentCompany.id,
          company_role: "tecnico" as const,
          is_technician: true,
          employment_type: "dipendente" as const,
          status: "attivo" as const,
          user_id: userId,
        }])
        .select()
        .single();

      if (empError) throw new Error(empError.message);

      // Role and membership already assigned by edge function if password method was used

      // If invite method, send invitation
      if (data.access_method === "invite" && newEmployee) {
        const response = await supabase.functions.invoke('send-employee-invitation', {
          body: {
            employeeId: newEmployee.id,
            email: data.email,
            role: 'user',
          },
        });

        if (response.error || response.data?.error) {
          toast({
            title: "Tecnico creato, invito non inviato",
            description: "Puoi reinviare l'invito dalla lista dipendenti.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Tecnico aggiunto!",
            description: `Invito inviato a ${data.email}`,
          });
        }
      } else {
        toast({
          title: "Tecnico aggiunto!",
          description: `${data.first_name} ${data.last_name} è stato creato con account attivo.`,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["employees"] });
      form.reset();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Errore",
        description: error.message || "Si è verificato un errore",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Aggiungi Tecnico Rapido
          </DialogTitle>
          <DialogDescription>
            Crea un nuovo tecnico con i dati essenziali e inviagli l'accesso.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome *</FormLabel>
                    <FormControl>
                      <Input placeholder="Mario" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cognome *</FormLabel>
                    <FormControl>
                      <Input placeholder="Rossi" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email *</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="mario.rossi@azienda.it" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="mobile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cellulare</FormLabel>
                  <FormControl>
                    <Input placeholder="333 1234567" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Access method */}
            <div className="rounded-lg border p-4 bg-muted/30">
              <FormField
                control={form.control}
                name="access_method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-medium">Metodo di accesso</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value}
                        className="flex flex-col gap-3 mt-2"
                      >
                        <div className="flex items-center space-x-3">
                          <RadioGroupItem value="invite" id="qt-invite" />
                          <Label htmlFor="qt-invite" className="flex items-center gap-2 cursor-pointer">
                            <Mail className="w-4 h-4" /> Invia invito email
                          </Label>
                        </div>
                        <div className="flex items-center space-x-3">
                          <RadioGroupItem value="password" id="qt-password" />
                          <Label htmlFor="qt-password" className="flex items-center gap-2 cursor-pointer">
                            <KeyRound className="w-4 h-4" /> Imposta password
                          </Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            {accessMethod === "password" && (
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password *</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="Minimo 6 caratteri" {...field} />
                    </FormControl>
                    <FormDescription>L'utente potrà cambiarla al primo accesso</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Aggiungi Tecnico
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
