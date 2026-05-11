import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateEmployee, useUpdateEmployee, Employee, useEmployees } from "@/hooks/useEmployees";
import { User, Briefcase, MapPin, Phone, KeyRound, Loader2, Mail } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";

const employeeSchema = z.object({
  first_name: z.string().min(1, "Nome obbligatorio").max(100),
  last_name: z.string().min(1, "Cognome obbligatorio").max(100),
  fiscal_code: z.string().max(16).optional().or(z.literal("")),
  birth_date: z.string().optional().or(z.literal("")),
  birth_place: z.string().max(100).optional().or(z.literal("")),
  address: z.string().max(200).optional().or(z.literal("")),
  city: z.string().max(100).optional().or(z.literal("")),
  postal_code: z.string().max(10).optional().or(z.literal("")),
  province: z.string().max(2).optional().or(z.literal("")),
  phone: z.string().max(20).optional().or(z.literal("")),
  mobile: z.string().max(20).optional().or(z.literal("")),
  personal_email: z.string().email("Email non valida").optional().or(z.literal("")),
  work_email: z.string().email("Email non valida").optional().or(z.literal("")),
  employment_type: z.enum(["dipendente", "collaboratore", "tecnico_esterno"]),
  company_role: z.enum(["ufficio", "commerciale", "tecnico", "direzione"]),
  is_technician: z.boolean().default(false),
  department: z.string().max(100).optional().or(z.literal("")),
  job_title: z.string().max(100).optional().or(z.literal("")),
  manager_id: z.string().optional().or(z.literal("")),
  hire_date: z.string().optional().or(z.literal("")),
  status: z.enum(["attivo", "sospeso", "cessato"]),
  notes: z.string().max(1000).optional().or(z.literal("")),
  commission_percentage: z.number().min(0).max(100).optional().nullable(),
  // Cost fields
  ral: z.number().min(0).optional().nullable(),
  employer_contributions_percent: z.number().min(0).max(100).optional().nullable(),
  // Account fields
  create_account: z.boolean().default(false),
  account_method: z.enum(["password", "invite"]).default("invite"),
  account_email: z.string().email("Email non valida").optional().or(z.literal("")),
  account_password: z.string().min(6, "Password minimo 6 caratteri").optional().or(z.literal("")),
  system_role: z.enum(["user", "hr", "admin", "commerciale", "responsabile_tecnico"]).optional(),
}).refine((data) => {
  if (data.create_account) {
    if (!data.account_email) return false;
    if (data.account_method === "password" && !data.account_password) return false;
  }
  return true;
}, {
  message: "Email obbligatoria per creare un account",
  path: ["account_email"],
});

type EmployeeFormData = z.infer<typeof employeeSchema>;

interface EmployeeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
}

export function EmployeeFormDialog({ open, onOpenChange, employee }: EmployeeFormDialogProps) {
  const [activeTab, setActiveTab] = useState("anagrafica");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee();
  const { data: employees } = useEmployees();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();
  
  const form = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      fiscal_code: "",
      birth_date: "",
      birth_place: "",
      address: "",
      city: "",
      postal_code: "",
      province: "",
      phone: "",
      mobile: "",
      personal_email: "",
      work_email: "",
      employment_type: "dipendente",
      company_role: "ufficio",
      is_technician: false,
      department: "",
      job_title: "",
      manager_id: "",
      hire_date: "",
      status: "attivo",
      notes: "",
      commission_percentage: null,
      ral: null,
      employer_contributions_percent: 30, // Default 30%
      create_account: false,
      account_method: "invite",
      account_email: "",
      account_password: "",
      system_role: "user",
    },
  });

  const createAccount = form.watch("create_account");
  const accountMethod = form.watch("account_method");
  const workEmail = form.watch("work_email");
  const companyRole = form.watch("company_role");
  const isTechnician = form.watch("is_technician");

  // Auto-enable account creation when employee is flagged technician
  // or when role is "commerciale"
  useEffect(() => {
    if (!employee) {
      if (isTechnician) {
        form.setValue("create_account", true);
        form.setValue("system_role", "user");
        form.setValue("account_method", "invite");
        const email = form.getValues("work_email") || form.getValues("personal_email");
        if (email) form.setValue("account_email", email);
      } else if (companyRole === "commerciale") {
        form.setValue("create_account", true);
        form.setValue("system_role", "commerciale");
        form.setValue("account_method", "invite");
        const email = form.getValues("work_email") || form.getValues("personal_email");
        if (email) form.setValue("account_email", email);
      }
    }
  }, [companyRole, isTechnician, employee, form]);

  // Keep is_technician in sync when user picks company_role='tecnico'
  useEffect(() => {
    if (companyRole === "tecnico" && !form.getValues("is_technician")) {
      form.setValue("is_technician", true);
    }
  }, [companyRole, form]);

  // Auto-fill account email from work email
  useEffect(() => {
    if (createAccount && workEmail && !form.getValues("account_email")) {
      form.setValue("account_email", workEmail);
    }
  }, [createAccount, workEmail, form]);

  useEffect(() => {
    if (employee) {
      form.reset({
        first_name: employee.first_name,
        last_name: employee.last_name,
        fiscal_code: employee.fiscal_code || "",
        birth_date: employee.birth_date || "",
        birth_place: employee.birth_place || "",
        address: employee.address || "",
        city: employee.city || "",
        postal_code: employee.postal_code || "",
        province: employee.province || "",
        phone: employee.phone || "",
        mobile: employee.mobile || "",
        personal_email: employee.personal_email || "",
        work_email: employee.work_email || "",
        employment_type: employee.employment_type,
        company_role: employee.company_role,
      is_technician: (employee as any).is_technician ?? employee.company_role === "tecnico",
        department: employee.department || "",
        job_title: employee.job_title || "",
        manager_id: employee.manager_id || "",
        hire_date: employee.hire_date || "",
        status: employee.status,
        notes: employee.notes || "",
        commission_percentage: employee.commission_percentage ?? null,
        ral: (employee as any).ral ?? null,
        employer_contributions_percent: (employee as any).employer_contributions_percent ?? 30,
        create_account: false,
        account_method: "invite",
        account_email: "",
        account_password: "",
        system_role: "user",
      });
    } else {
      form.reset();
    }
    setActiveTab("anagrafica");
  }, [employee, form, open]);

  const onSubmit = async (data: EmployeeFormData) => {
    setIsSubmitting(true);
    
    try {
      let userId: string | undefined;
      const useInvite = data.create_account && data.account_method === "invite";
      
      // Step 1: Create account if requested with password method (only for new employees)
      if (!employee && data.create_account && data.account_method === "password" && data.account_email && data.account_password) {
        const response = await supabase.functions.invoke('create-employee-account', {
          body: {
            email: data.account_email,
            password: data.account_password,
            firstName: data.first_name,
            lastName: data.last_name,
            systemRole: data.system_role || 'user',
            companyId: currentCompany?.id,
          },
        });
        
        if (response.error || response.data?.error) {
          toast({
            title: "Errore creazione account",
            description: response.data?.error || response.error?.message || "Errore sconosciuto",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
        
        userId = response.data?.userId;
        
        if (!userId) {
          toast({
            title: "Errore",
            description: "Impossibile ottenere l'ID utente",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
      }
      
      // Step 2: Prepare employee data
      // Calculate hourly_cost from RAL and employer contributions
      const calculatedHourlyCost = data.ral 
        ? Number(((data.ral * (1 + (data.employer_contributions_percent || 30) / 100)) / 1720).toFixed(2))
        : null;

      const submitData = {
        first_name: data.first_name,
        last_name: data.last_name,
        employment_type: data.employment_type,
        company_role: data.company_role,
        is_technician: data.is_technician,
        status: data.status,
        fiscal_code: data.fiscal_code || undefined,
        birth_date: data.birth_date || undefined,
        birth_place: data.birth_place || undefined,
        address: data.address || undefined,
        city: data.city || undefined,
        postal_code: data.postal_code || undefined,
        province: data.province || undefined,
        phone: data.phone || undefined,
        mobile: data.mobile || undefined,
        personal_email: data.personal_email || undefined,
        work_email: data.work_email || undefined,
        department: data.department || undefined,
        job_title: data.job_title || undefined,
        manager_id: data.manager_id || undefined,
        hire_date: data.hire_date || undefined,
        notes: data.notes || undefined,
        commission_percentage: data.company_role === "commerciale" ? data.commission_percentage : null,
        ral: data.ral,
        employer_contributions_percent: data.employer_contributions_percent,
        hourly_cost: calculatedHourlyCost,
      };

      if (employee) {
        // Update existing employee
        await updateEmployee.mutateAsync({ id: employee.id, ...submitData });
      } else {
        // Create new employee
        if (!currentCompany?.id) {
          toast({
            title: "Errore",
            description: "Nessuna azienda selezionata",
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
        
        const { data: newEmployee, error: empError } = await supabase
          .from("employees")
          .insert([{ 
            ...submitData, 
            user_id: userId,
            company_id: currentCompany.id,
          }])
          .select()
          .single();
        
        if (empError) {
          toast({
            title: "Errore creazione dipendente",
            description: empError.message,
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
        
        // Role and membership already assigned by edge function if account was created with password
        
        // Step 3b: Send invitation email if invite method chosen
        if (useInvite && newEmployee && data.account_email) {
          const response = await supabase.functions.invoke('send-employee-invitation', {
            body: {
              employeeId: newEmployee.id,
              email: data.account_email,
              role: data.system_role || 'user',
            },
          });

          if (response.error || response.data?.error) {
            toast({
              title: "Dipendente creato, ma invito non inviato",
              description: response.data?.error || response.error?.message || "Errore nell'invio dell'invito. Puoi reinviarlo dalla lista dipendenti.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Dipendente creato con invito",
              description: `${data.first_name} ${data.last_name} è stato aggiunto. Un invito è stato inviato a ${data.account_email}.`,
            });
          }
        } else {
          toast({
            title: "Dipendente creato",
            description: userId 
              ? `${data.first_name} ${data.last_name} è stato aggiunto con account attivo.`
              : `${data.first_name} ${data.last_name} è stato aggiunto.`,
          });
        }
      }
      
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

  const potentialManagers = employees?.filter(e => e.id !== employee?.id) || [];
  const isEditing = !!employee;
  const hasExistingAccount = !!employee?.user_id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" isDirty={form.formState.isDirty}>
        <DialogHeader>
          <DialogTitle className="text-xl font-heading">
            {employee ? "Modifica Dipendente" : "Nuovo Dipendente"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className={`grid w-full ${isEditing ? 'grid-cols-4' : 'grid-cols-5'}`}>
                <TabsTrigger value="anagrafica" className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">Anagrafica</span>
                </TabsTrigger>
                <TabsTrigger value="indirizzo" className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  <span className="hidden sm:inline">Indirizzo</span>
                </TabsTrigger>
                <TabsTrigger value="contatti" className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  <span className="hidden sm:inline">Contatti</span>
                </TabsTrigger>
                <TabsTrigger value="lavoro" className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4" />
                  <span className="hidden sm:inline">Lavoro</span>
                </TabsTrigger>
                {!isEditing && (
                  <TabsTrigger value="account" className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4" />
                    <span className="hidden sm:inline">Account</span>
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="anagrafica" className="space-y-4 mt-4">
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
                  name="fiscal_code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Codice Fiscale</FormLabel>
                      <FormControl>
                        <Input placeholder="RSSMRA80A01H501X" maxLength={16} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="birth_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Data di Nascita</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="birth_place"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Luogo di Nascita</FormLabel>
                        <FormControl>
                          <Input placeholder="Roma" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="indirizzo" className="space-y-4 mt-4">
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Indirizzo</FormLabel>
                      <FormControl>
                        <Input placeholder="Via Roma 1" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Città</FormLabel>
                        <FormControl>
                          <Input placeholder="Roma" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="postal_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>CAP</FormLabel>
                        <FormControl>
                          <Input placeholder="00100" maxLength={5} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="province"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Provincia</FormLabel>
                        <FormControl>
                          <Input placeholder="RM" maxLength={2} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="contatti" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefono Fisso</FormLabel>
                        <FormControl>
                          <Input placeholder="06 1234567" {...field} />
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
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="personal_email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Personale</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="mario@email.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="work_email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Aziendale</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="mario.rossi@azienda.it" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="lavoro" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="employment_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo Rapporto</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleziona tipo" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="dipendente">Dipendente</SelectItem>
                            <SelectItem value="collaboratore">Collaboratore</SelectItem>
                            <SelectItem value="tecnico_esterno">Tecnico Esterno</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="company_role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ruolo Aziendale</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleziona ruolo" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="ufficio">Ufficio</SelectItem>
                            <SelectItem value="commerciale">Commerciale</SelectItem>
                            <SelectItem value="tecnico">Tecnico</SelectItem>
                            <SelectItem value="direzione">Direzione</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Technician flag — controls access to the Technician app,
                    assignability to tickets/interventions, and customer chat visibility */}
                <FormField
                  control={form.control}
                  name="is_technician"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start gap-3 rounded-md border p-3 bg-muted/30">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          className="mt-1"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="cursor-pointer">
                          Tecnico
                        </FormLabel>
                        <FormDescription>
                          Abilita l'accesso all'app Tecnico, l'assegnabilità a ticket e
                          interventi, e la visibilità delle chat di assistenza clienti.
                          Indipendente dal ruolo aziendale.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                {/* Commission percentage for commerciale */}
                {companyRole === "commerciale" && (
                  <FormField
                    control={form.control}
                    name="commission_percentage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Provvigione sul Margine (%)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.5"
                            min="0"
                            max="100"
                            placeholder="10" 
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormDescription>
                          Percentuale di provvigione calcolata sul margine dei contratti
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* RAL e Contributi */}
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="ral"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>RAL (€)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="100"
                            min="0"
                            placeholder="30000" 
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormDescription>
                          Retribuzione Annua Lorda
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="employer_contributions_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contributi Datore (%)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.5"
                            min="0"
                            max="100"
                            placeholder="30" 
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormDescription>
                          Contributi a carico del datore
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Costo orario calcolato */}
                {form.watch("ral") && (
                  <div className="rounded-lg border p-3 bg-muted/30">
                    <p className="text-sm text-muted-foreground">Costo orario stimato (su 1720h/anno):</p>
                    <p className="text-lg font-semibold">
                      €{((form.watch("ral") || 0) * (1 + (form.watch("employer_contributions_percent") || 30) / 100) / 1720).toFixed(2)}/h
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reparto</FormLabel>
                        <FormControl>
                          <Input placeholder="Amministrazione" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="job_title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Mansione</FormLabel>
                        <FormControl>
                          <Input placeholder="Impiegato" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="manager_id"
                  render={({ field }) => (
                    <FormItem>
                        <FormLabel>Responsabile</FormLabel>
                        <Select
                          onValueChange={(v) => field.onChange(v === "none" ? "" : v)}
                          value={field.value ? field.value : "none"}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleziona responsabile" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Nessuno</SelectItem>
                            {potentialManagers.map((mgr) => (
                              <SelectItem key={mgr.id} value={mgr.id}>
                                {mgr.last_name} {mgr.first_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="hire_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Data Assunzione</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Stato</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleziona stato" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="attivo">Attivo</SelectItem>
                            <SelectItem value="sospeso">Sospeso</SelectItem>
                            <SelectItem value="cessato">Cessato</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Note</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Note aggiuntive..."
                          className="resize-none"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>

              {/* Account Tab - Only for new employees */}
              {!isEditing && (
                <TabsContent value="account" className="space-y-4 mt-4">
                  <div className="rounded-lg border p-4 bg-muted/30">
                    <FormField
                      control={form.control}
                      name="create_account"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="font-medium">
                              Crea account utente
                            </FormLabel>
                            <FormDescription>
                              Crea automaticamente un account per permettere l'accesso al sistema
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                  </div>

                  {createAccount && (
                    <div className="space-y-4 animate-in fade-in-50 duration-200">
                      {/* Method toggle */}
                      <div className="rounded-lg border p-4">
                        <FormField
                          control={form.control}
                          name="account_method"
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
                                    <RadioGroupItem value="invite" id="method-invite" />
                                    <Label htmlFor="method-invite" className="flex flex-col cursor-pointer">
                                      <span className="flex items-center gap-2">
                                        <Mail className="w-4 h-4" />
                                        Invia invito email
                                      </span>
                                      <span className="text-xs text-muted-foreground">Il dipendente creerà la propria password dal link ricevuto</span>
                                    </Label>
                                  </div>
                                  <div className="flex items-center space-x-3">
                                    <RadioGroupItem value="password" id="method-password" />
                                    <Label htmlFor="method-password" className="flex flex-col cursor-pointer">
                                      <span className="flex items-center gap-2">
                                        <KeyRound className="w-4 h-4" />
                                        Imposta password manualmente
                                      </span>
                                      <span className="text-xs text-muted-foreground">Definisci una password temporanea ora</span>
                                    </Label>
                                  </div>
                                </RadioGroup>
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="account_email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email Login *</FormLabel>
                            <FormControl>
                              <Input 
                                type="email" 
                                placeholder="mario.rossi@azienda.it" 
                                {...field} 
                              />
                            </FormControl>
                            <FormDescription>
                              {accountMethod === "invite" 
                                ? "L'invito verrà inviato a questo indirizzo"
                                : "L'email che verrà utilizzata per accedere al sistema"}
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {accountMethod === "password" && (
                        <FormField
                          control={form.control}
                          name="account_password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Password Temporanea *</FormLabel>
                              <FormControl>
                                <Input 
                                  type="password" 
                                  placeholder="Minimo 6 caratteri" 
                                  {...field} 
                                />
                              </FormControl>
                              <FormDescription>
                                L'utente potrà cambiarla al primo accesso
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      <FormField
                        control={form.control}
                        name="system_role"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Ruolo Sistema</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Seleziona ruolo" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="user">
                                  <div className="flex flex-col">
                                    <span>Utente</span>
                                    <span className="text-xs text-muted-foreground">Accesso base al sistema</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="hr">
                                  <div className="flex flex-col">
                                    <span>HR</span>
                                    <span className="text-xs text-muted-foreground">Gestione presenze e dipendenti</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="commerciale">
                                  <div className="flex flex-col">
                                    <span>Commerciale</span>
                                    <span className="text-xs text-muted-foreground">Accesso area vendite e commissioni</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="responsabile_tecnico">
                                  <div className="flex flex-col">
                                    <span>Responsabile Tecnico</span>
                                    <span className="text-xs text-muted-foreground">Supervisione ticket e tecnici</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="admin">
                                  <div className="flex flex-col">
                                    <span>Amministratore</span>
                                    <span className="text-xs text-muted-foreground">Accesso completo al sistema</span>
                                  </div>
                                </SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </TabsContent>
              )}
            </Tabs>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={isSubmitting || createEmployee.isPending || updateEmployee.isPending}>
                {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {employee ? "Salva Modifiche" : "Crea Dipendente"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
