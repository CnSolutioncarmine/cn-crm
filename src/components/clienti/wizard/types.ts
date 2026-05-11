import { z } from "zod";
import type { ClientLocation } from "@/hooks/useClientLocations";
import type { ClientContact } from "@/hooks/useClientContacts";

export const clientWizardSchema = z.object({
  // Step 1 - Dati Aziendali
  company_name: z.string().min(1, "Ragione sociale obbligatoria"),
  business_sign: z.string().optional(),
  vat_number: z.string().max(11, "La P.IVA deve avere massimo 11 caratteri").optional(),
  fiscal_code: z.string().optional(),
  pec: z.string().optional(),
  sdi: z.string().optional(),
  phone: z.string().optional(),
  phone2: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  status: z.enum(["lead", "prospect", "attivo", "sospeso", "cessato"]).default("lead"),
  
  // Step 2 - Profilo Aziendale
  sector: z.string().optional(),
  company_size: z.string().optional(),
  ateco_code: z.string().optional(),
  foundation_date: z.string().optional(),
  activity_start_date: z.string().optional(),
  employee_count: z.number().optional().nullable(),
  revenue_year: z.number().optional().nullable(),
  revenue_amount: z.number().optional().nullable(),
  revenue_trend: z.string().optional(),
  
  // Step 3 - Dati Fiscali
  rea_number: z.string().optional(),
  rea_date: z.string().optional(),
  rea_province: z.string().optional(),
  share_capital_approved: z.number().optional().nullable(),
  share_capital_subscribed: z.number().optional().nullable(),
  share_capital_paid: z.number().optional().nullable(),
  representative1_name: z.string().optional(),
  representative1_role: z.string().optional(),
  representative1_fiscal_code: z.string().optional(),
  representative2_name: z.string().optional(),
  representative2_role: z.string().optional(),
  representative2_fiscal_code: z.string().optional(),
  belongs_to_group: z.boolean().default(false),
  group_name: z.string().optional(),
  
  notes: z.string().optional(),
});

export type ClientWizardData = z.infer<typeof clientWizardSchema>;

export const defaultWizardData: ClientWizardData = {
  company_name: "",
  status: "lead",
  belongs_to_group: false,
};

export interface WizardLocation {
  id?: string;
  location_name: string;
  location_code?: string;
  location_type?: string;
  is_primary: boolean;
  is_billing_address: boolean;
  is_shipping_address: boolean;
  address?: string;
  city?: string;
  province?: string;
  postal_code?: string;
  phone?: string;
  contact_name?: string;
  contact_email?: string;
  delivery_notes?: string;
}

export interface WizardContact {
  id?: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  mobile?: string;
  role?: string;
  department?: string;
  is_primary: boolean;
  locationIndex?: number;
}

export const wizardSteps = [
  { id: 1, title: "Dati Aziendali", description: "Informazioni base dell'azienda" },
  { id: 2, title: "Profilo", description: "Settore e dimensioni" },
  { id: 3, title: "Fiscale", description: "REA, capitale e esponenti" },
  { id: 4, title: "Sedi", description: "Aggiungi sedi" },
  { id: 5, title: "Contatti", description: "Aggiungi referenti" },
  { id: 6, title: "Riepilogo", description: "Verifica e conferma" },
];
