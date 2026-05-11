import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple XML tag extractor
function extractTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1].trim() : '';
}

function extractAllTags(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const matches: string[] = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1].trim());
  }
  return matches;
}

interface ParsedInvoice {
  supplier_name: string;
  supplier_vat: string;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  subtotal: number;
  vat_amount: number;
  payment_method: string;
  currency: string;
  lines: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
    vat_rate: number;
  }>;
}

function parseFatturaPA(xml: string): ParsedInvoice {
  // Extract supplier info (CedentePrestatore)
  const cedente = extractTag(xml, 'CedentePrestatore');
  const supplierName = extractTag(cedente, 'Denominazione') || 
    `${extractTag(cedente, 'Nome')} ${extractTag(cedente, 'Cognome')}`.trim();
  const supplierVat = extractTag(cedente, 'IdCodice');

  // Extract invoice header
  const datiGenerali = extractTag(xml, 'DatiGeneraliDocumento');
  const invoiceNumber = extractTag(datiGenerali, 'Numero');
  const invoiceDate = extractTag(datiGenerali, 'Data');
  const importoTotale = parseFloat(extractTag(datiGenerali, 'ImportoTotaleDocumento')) || 0;
  const currency = extractTag(datiGenerali, 'Divisa') || 'EUR';

  // Extract payment info
  const datiPagamento = extractTag(xml, 'DatiPagamento');
  const paymentMethod = extractTag(datiPagamento, 'ModalitaPagamento');

  // Extract line items
  const dettaglioLinee = extractAllTags(xml, 'DettaglioLinee');
  const lines = dettaglioLinee.map(line => ({
    description: extractTag(line, 'Descrizione'),
    quantity: parseFloat(extractTag(line, 'Quantita')) || 1,
    unit_price: parseFloat(extractTag(line, 'PrezzoUnitario')) || 0,
    total: parseFloat(extractTag(line, 'PrezzoTotale')) || 0,
    vat_rate: parseFloat(extractTag(line, 'AliquotaIVA')) || 22,
  }));

  // Extract VAT summary
  const datiRiepilogo = extractAllTags(xml, 'DatiRiepilogo');
  let subtotal = 0;
  let vatAmount = 0;
  for (const riepilogo of datiRiepilogo) {
    subtotal += parseFloat(extractTag(riepilogo, 'ImponibileImporto')) || 0;
    vatAmount += parseFloat(extractTag(riepilogo, 'Imposta')) || 0;
  }

  if (subtotal === 0) {
    subtotal = lines.reduce((s, l) => s + l.total, 0);
  }

  return {
    supplier_name: supplierName,
    supplier_vat: supplierVat,
    invoice_number: invoiceNumber,
    invoice_date: invoiceDate,
    total_amount: importoTotale || (subtotal + vatAmount),
    subtotal,
    vat_amount: vatAmount,
    payment_method: paymentMethod,
    currency,
    lines,
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { xml_content, company_id, file_url, save = true } = await req.json();
    if (!xml_content || !company_id) throw new Error('xml_content and company_id required');

    const parsed = parseFatturaPA(xml_content);

    if (save) {
      const { data, error } = await supabase
        .from('supplier_invoices')
        .insert({
          company_id,
          supplier_name: parsed.supplier_name,
          supplier_vat: parsed.supplier_vat,
          invoice_number: parsed.invoice_number,
          invoice_date: parsed.invoice_date || new Date().toISOString().split('T')[0],
          subtotal: parsed.subtotal,
          vat_amount: parsed.vat_amount,
          total_amount: parsed.total_amount,
          currency: parsed.currency,
          payment_method: parsed.payment_method,
          file_url: file_url || null,
          xml_raw: xml_content,
          parsed_data: parsed as any,
          payment_status: 'da_pagare',
        })
        .select()
        .single();

      if (error) throw error;

      return new Response(JSON.stringify({ success: true, parsed, saved: data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ success: true, parsed }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('[parse-supplier-invoice] Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
