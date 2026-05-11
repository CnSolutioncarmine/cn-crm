import { supabase } from "@/integrations/supabase/client";
import { InvoiceTemplate } from "@/hooks/useInvoiceTemplates";
import { Invoice, InvoiceLine } from "@/hooks/useInvoices";
import { generateInvoicePDF } from "./invoicePdfGenerator";
import { generateInvoicePDFWithTemplate } from "./invoicePdfGeneratorWithTemplate";

interface Client {
  id: string;
  company_name: string;
  legal_address?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
  pec?: string | null;
  sdi?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface Company {
  name: string;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  province?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
  pec?: string | null;
  email?: string | null;
  phone?: string | null;
  logo_url?: string | null;
}

/**
 * Gets the PDF template for a specific client
 * Falls back to company default template if no client-specific assignment exists
 */
export async function getClientPdfTemplate(clientId: string, companyId?: string): Promise<InvoiceTemplate | null> {
  // First check for client-specific assignment
  const { data: assignment } = await supabase
    .from("client_template_assignments")
    .select(`
      pdf_template_id,
      invoice_templates!client_template_assignments_pdf_template_id_fkey (*)
    `)
    .eq("client_id", clientId)
    .maybeSingle();

  if (assignment?.invoice_templates) {
    return assignment.invoice_templates as unknown as InvoiceTemplate;
  }

  // Fall back to company default template
  const query = supabase
    .from("invoice_templates")
    .select("*")
    .eq("is_default", true);

  if (companyId) {
    query.eq("company_id", companyId);
  }

  const { data: defaultTemplate } = await query.maybeSingle();

  return defaultTemplate as InvoiceTemplate | null;
}

/**
 * Generates an invoice PDF using the appropriate template
 * Uses client-specific template if assigned, otherwise uses company default or fallback
 */
export async function generateInvoiceWithTemplate(
  invoice: Invoice,
  lines: InvoiceLine[],
  client: Client,
  company?: Company | null,
  options?: { previewMode?: boolean }
): Promise<void | Blob> {
  // Fetch full client data if we only have partial (id + company_name)
  let resolvedClient = client;
  if (!client.vat_number && !client.fiscal_code && client.id) {
    const { data } = await supabase
      .from("clients")
      .select("id, company_name, legal_address, vat_number, fiscal_code, pec, sdi, email, phone")
      .eq("id", client.id)
      .maybeSingle();
    if (data) {
      resolvedClient = data as Client;
    }
  }

  // Resolve payment method: invoice -> contract -> client default -> fallback
  if (!(invoice as any).payment_method) {
    let resolvedPaymentMethod: string | null = null;

    // 1) Try from linked contract
    if ((invoice as any).contract_id) {
      const { data: contract } = await supabase
        .from("contracts")
        .select("payment_method")
        .eq("id", (invoice as any).contract_id)
        .maybeSingle();
      if (contract?.payment_method) {
        resolvedPaymentMethod = contract.payment_method;
      }
    }

    // 2) Try from client's default payment method
    if (!resolvedPaymentMethod && resolvedClient.id) {
      const { data: defaultPm } = await supabase
        .from("client_payment_methods")
        .select("payment_type, label")
        .eq("client_id", resolvedClient.id)
        .eq("is_default", true)
        .eq("is_active", true)
        .maybeSingle();
      if (defaultPm) {
        resolvedPaymentMethod = defaultPm.label || defaultPm.payment_type;
      }
    }

    if (resolvedPaymentMethod) {
      (invoice as any).payment_method = resolvedPaymentMethod;
    }
  }

  // If no company provided, fetch it from the invoice's company_id
  let resolvedCompany = company || null;
  if (!resolvedCompany && invoice.company_id) {
    const { data } = await supabase
      .from("companies")
      .select("name, address, city, postal_code, province, vat_number, fiscal_code, pec, email, phone, logo_url, bank_iban, bank_name")
      .eq("id", invoice.company_id)
      .maybeSingle();
    if (data) {
      resolvedCompany = data as any;
    }
  }

  // Try to get the template for this client
  const template = await getClientPdfTemplate(resolvedClient.id, invoice.company_id ?? undefined);

  if (template) {
    return await generateInvoicePDFWithTemplate(invoice, lines, resolvedClient, resolvedCompany, template, options);
  } else {
    return await generateInvoicePDF(invoice, lines, resolvedClient, resolvedCompany, options);
  }
}
