import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface QuoteData {
  oggetto: string;
  tipo_intervento: 'remoto' | 'onsite' | 'laboratorio';
  dispositivi: number;
  ore_stimate: number;
  imponibile: number;
  iva: number;
  totale: number;
  manodopera?: number;
  diritto_chiamata?: number;
  tariffa_oraria?: number;
  // Client info
  cliente_nome?: string;
  cliente_azienda?: string;
  cliente_email?: string;
  cliente_indirizzo?: string;
  cliente_cap?: string;
  cliente_citta?: string;
  cliente_provincia?: string;
  cliente_piva?: string;
  // Machine info
  macchina_marca?: string;
  macchina_modello?: string;
  macchina_matricola?: string;
  // Company ID for fetching bank details
  company_id?: string;
}

interface TemplateElement {
  id: string;
  type: string;
  label: string;
  config: Record<string, unknown>;
  order: number;
}

interface PdfTemplate {
  id: string;
  name: string;
  template_type: string;
  layout_config: {
    elements: TemplateElement[];
    pageSettings: {
      marginTop: number;
      marginBottom: number;
      marginLeft: number;
      marginRight: number;
    };
  };
  style_config: {
    primaryColor: string;
    secondaryColor: string;
    textColor: string;
    mutedColor: string;
    headerBgColor: string;
    borderColor: string;
  };
  is_default: boolean;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { quoteData } = await req.json() as { quoteData: QuoteData };

    if (!quoteData) {
      throw new Error("Missing quoteData");
    }

    // Generate quote number (timestamp-based)
    const now = new Date();
    const quoteNumber = `PRV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

    // Fetch company details for bank info
    let companyData = null;
    if (quoteData.company_id) {
      const { data } = await supabase
        .from('companies')
        .select('name, address, city, postal_code, province, phone, email, pec, vat_number, bank_name, bank_iban, bank_bic, bank_beneficiary, logo_url')
        .eq('id', quoteData.company_id)
        .single();
      companyData = data;
    }

    // Fetch default quote template from pdf_template_assignments first
    let template: PdfTemplate | null = null;
    
    if (quoteData.company_id) {
      // Try to get assigned default template for quotes
      const { data: assignment } = await supabase
        .from('pdf_template_assignments')
        .select('template_id, pdf_templates(*)')
        .eq('company_id', quoteData.company_id)
        .eq('template_type', 'quote')
        .eq('is_default', true)
        .is('client_id', null)
        .maybeSingle();
      
      if (assignment?.pdf_templates) {
        template = assignment.pdf_templates as unknown as PdfTemplate;
        console.log('Using assigned template:', template.name);
      }
    }

    // Fallback: fetch any active quote template
    if (!template) {
      const { data: fallbackTemplate } = await supabase
        .from('pdf_templates')
        .select('*')
        .eq('template_type', 'quote')
        .eq('is_active', true)
        .eq('company_id', quoteData.company_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (fallbackTemplate) {
        template = fallbackTemplate as unknown as PdfTemplate;
        console.log('Using fallback template:', template.name);
      }
    }

    // Build variables for template substitution
    const variables: Record<string, string> = {
      // Quote details
      '{{preventivo_numero}}': quoteNumber,
      '{{preventivo_data}}': now.toLocaleDateString('it-IT'),
      '{{preventivo_oggetto}}': quoteData.oggetto || 'Intervento tecnico',
      '{{preventivo_tipo_intervento}}': quoteData.tipo_intervento === 'remoto' ? 'Assistenza Remota' : 
                                         quoteData.tipo_intervento === 'onsite' ? 'Intervento On-Site' : 
                                         'Intervento in Laboratorio',
      '{{preventivo_dispositivi}}': String(quoteData.dispositivi || 1),
      '{{preventivo_ore}}': String(quoteData.ore_stimate || 1),
      '{{preventivo_tariffa_oraria}}': quoteData.tariffa_oraria ? `€${quoteData.tariffa_oraria.toFixed(2)}` : '',
      '{{preventivo_manodopera}}': `€${(quoteData.manodopera || 0).toFixed(2)}`,
      '{{preventivo_diritto_chiamata}}': quoteData.diritto_chiamata ? `€${quoteData.diritto_chiamata.toFixed(2)}` : '€0,00',
      '{{preventivo_imponibile}}': quoteData.imponibile.toFixed(2),
      '{{preventivo_iva}}': quoteData.iva.toFixed(2),
      '{{preventivo_totale}}': quoteData.totale.toFixed(2),
      
      // Client
      '{{cliente_nome}}': quoteData.cliente_nome || '',
      '{{cliente_azienda}}': quoteData.cliente_azienda || '',
      '{{cliente_email}}': quoteData.cliente_email || '',
      '{{cliente_indirizzo}}': quoteData.cliente_indirizzo || '',
      '{{cliente_cap}}': quoteData.cliente_cap || '',
      '{{cliente_citta}}': quoteData.cliente_citta || '',
      '{{cliente_provincia}}': quoteData.cliente_provincia || '',
      '{{cliente_piva}}': quoteData.cliente_piva || '',
      
      // Machine
      '{{macchina_marca}}': quoteData.macchina_marca || '',
      '{{macchina_modello}}': quoteData.macchina_modello || '',
      '{{macchina_matricola}}': quoteData.macchina_matricola || '',
      
      // Company
      '{{company.name}}': companyData?.name || '',
      '{{company.address}}': companyData?.address || '',
      '{{company.city}}': companyData?.city || '',
      '{{company.postal_code}}': companyData?.postal_code || '',
      '{{company.province}}': companyData?.province || '',
      '{{company.phone}}': companyData?.phone || '',
      '{{company.email}}': companyData?.email || '',
      '{{company.pec}}': companyData?.pec || '',
      '{{company.vat_number}}': companyData?.vat_number || '',
      '{{company.logo_url}}': companyData?.logo_url || '',
      
      // Legacy company variables (for backwards compatibility)
      '{{azienda_nome}}': companyData?.name || '',
      '{{azienda_indirizzo}}': companyData?.address || '',
      '{{azienda_citta}}': companyData?.city || '',
      '{{azienda_cap}}': companyData?.postal_code || '',
      '{{azienda_provincia}}': companyData?.province || '',
      '{{azienda_telefono}}': companyData?.phone || '',
      '{{azienda_email}}': companyData?.email || '',
      '{{azienda_piva}}': companyData?.vat_number || '',
      
      // Bank details
      '{{azienda_banca}}': companyData?.bank_name || '',
      '{{azienda_iban}}': companyData?.bank_iban || '',
      '{{azienda_bic}}': companyData?.bank_bic || '',
      '{{azienda_beneficiario}}': companyData?.bank_beneficiary || companyData?.name || '',
      
      // Validity
      '{{validita_giorni}}': '30',
      '{{data_scadenza}}': new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('it-IT'),
      '{{today}}': now.toLocaleDateString('it-IT'),
    };

    // Generate HTML based on template or default
    let htmlContent: string;
    
    if (template?.layout_config?.elements?.length > 0) {
      console.log('Generating PDF from custom template with', template.layout_config.elements.length, 'elements');
      htmlContent = generateTemplateBasedHtml(template, variables, companyData);
    } else {
      console.log('Generating PDF from default template');
      htmlContent = generateDefaultQuoteHtml(variables, companyData);
    }

    // Return the quote data and HTML for client-side PDF generation
    return new Response(
      JSON.stringify({
        success: true,
        quoteNumber,
        templateUsed: template?.name || 'Default',
        templateId: template?.id || null,
        variables,
        html: htmlContent,
        styleConfig: template?.style_config || null,
        bankDetails: companyData ? {
          bankName: companyData.bank_name,
          iban: companyData.bank_iban,
          bic: companyData.bank_bic,
          beneficiary: companyData.bank_beneficiary || companyData.name,
        } : null,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );

  } catch (error) {
    console.error("Error generating quote PDF:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

// Generate HTML from custom template
function generateTemplateBasedHtml(
  template: PdfTemplate, 
  variables: Record<string, string>, 
  company: any
): string {
  const style = template.style_config;
  const elements = template.layout_config.elements.sort((a, b) => a.order - b.order);
  
  // Process each element and substitute variables
  const processContent = (content: string): string => {
    let processed = content;
    for (const [key, value] of Object.entries(variables)) {
      processed = processed.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
    }
    return processed;
  };

  const renderElement = (el: TemplateElement): string => {
    const config = el.config || {};
    const title = processContent((config.title as string) || '');
    const content = processContent((config.content as string) || '');
    const variant = config.variant as string;

    switch (el.type) {
      case 'header':
        return `
          <div style="background: ${style.headerBgColor}; padding: 20px; margin-bottom: 20px; border-radius: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                ${company?.logo_url ? `<img src="${company.logo_url}" style="max-height: 50px; margin-bottom: 10px;" alt="Logo">` : ''}
                <div style="font-size: 24px; font-weight: bold; color: ${style.primaryColor};">PREVENTIVO</div>
                <div style="color: ${style.mutedColor};">N. ${variables['{{preventivo_numero}}']}</div>
              </div>
              <div style="text-align: right; font-size: 11px; color: ${style.mutedColor};">
                <strong>${variables['{{company.name}}']}</strong><br>
                ${variables['{{company.address}}']}<br>
                ${variables['{{company.postal_code}}']} ${variables['{{company.city}}']} (${variables['{{company.province}}']})<br>
                Tel: ${variables['{{company.phone}}']}<br>
                P.IVA: ${variables['{{company.vat_number}}']}
              </div>
            </div>
          </div>
        `;

      case 'section':
        return `
          <div style="margin: 15px 0;">
            ${title ? `<div style="font-weight: bold; color: ${style.primaryColor}; border-bottom: 1px solid ${style.borderColor}; padding-bottom: 5px; margin-bottom: 10px; font-size: 13px;">${title}</div>` : ''}
            <div style="font-size: 11px; color: ${style.textColor}; white-space: pre-line; line-height: 1.6;">${content}</div>
          </div>
        `;

      case 'table':
        const columns = config.columns as Array<{ key: string; label: string; width?: number; align?: string }> || [];
        const hasDirittoChiamata = variables['{{preventivo_diritto_chiamata}}'] !== '€0,00';
        
        if (variant === 'quote_costs') {
          return `
            <div style="margin: 20px 0;">
              ${title ? `<div style="font-weight: bold; color: ${style.primaryColor}; margin-bottom: 10px;">${title}</div>` : ''}
              <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                <thead>
                  <tr style="background: ${style.headerBgColor};">
                    <th style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: left;">Descrizione</th>
                    <th style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: center; width: 60px;">Q.tà</th>
                    <th style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right; width: 100px;">Prezzo Unit.</th>
                    <th style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right; width: 100px;">Totale</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px;">Manodopera (${variables['{{preventivo_ore}}']} ore)</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: center;">${variables['{{preventivo_ore}}']}</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">${variables['{{preventivo_tariffa_oraria}}'] || '-'}</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">${variables['{{preventivo_manodopera}}']}</td>
                  </tr>
                  ${hasDirittoChiamata ? `
                  <tr>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px;">Diritto di chiamata</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: center;">1</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">${variables['{{preventivo_diritto_chiamata}}']}</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">${variables['{{preventivo_diritto_chiamata}}']}</td>
                  </tr>
                  ` : ''}
                  <tr>
                    <td colspan="3" style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;"><strong>Imponibile</strong></td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;"><strong>€${variables['{{preventivo_imponibile}}']}</strong></td>
                  </tr>
                  <tr>
                    <td colspan="3" style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">IVA 22%</td>
                    <td style="border: 1px solid ${style.borderColor}; padding: 10px; text-align: right;">€${variables['{{preventivo_iva}}']}</td>
                  </tr>
                  <tr style="background: ${style.primaryColor}; color: white;">
                    <td colspan="3" style="border: 1px solid ${style.primaryColor}; padding: 12px; text-align: right; font-weight: bold;">TOTALE</td>
                    <td style="border: 1px solid ${style.primaryColor}; padding: 12px; text-align: right; font-weight: bold;">€${variables['{{preventivo_totale}}']}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `;
        }
        
        return `<div style="margin: 15px 0;">${title ? `<div style="font-weight: bold; color: ${style.primaryColor}; margin-bottom: 10px;">${title}</div>` : ''}</div>`;

      case 'text':
        return `
          <div style="margin: 15px 0; padding: 12px; background: #f9fafb; border-radius: 6px;">
            ${title ? `<div style="font-weight: bold; color: ${style.primaryColor}; margin-bottom: 8px;">${title}</div>` : ''}
            <div style="font-size: 10px; color: ${style.textColor}; white-space: pre-line; line-height: 1.5;">${content}</div>
          </div>
        `;

      case 'signature':
        const fields = config.fields as string[] || ['signature', 'date'];
        const labels = config.labels as string[] || ['Firma', 'Data'];
        const layout = config.layout as string || 'horizontal';
        const subtitle = config.subtitle as string;
        
        return `
          <div style="margin: 25px 0; padding: 20px; border: 2px dashed ${style.primaryColor}; border-radius: 8px;">
            <div style="font-weight: bold; color: ${style.primaryColor}; margin-bottom: 5px;">${title || 'FIRMA'}</div>
            ${subtitle ? `<div style="font-size: 10px; color: ${style.mutedColor}; margin-bottom: 15px;">${processContent(subtitle)}</div>` : ''}
            <div style="display: flex; gap: 30px;">
              ${fields.slice(0, 3).map((f, i) => `
                <div style="flex: 1;">
                  <div style="border-bottom: 1px solid ${style.textColor}; height: 30px; margin-bottom: 5px;"></div>
                  <div style="font-size: 10px; color: ${style.mutedColor};">${labels[i] || f}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;

      case 'spacer':
        return config.pageBreak ? 
          `<div style="page-break-after: always;"></div>` : 
          `<div style="height: 20px;"></div>`;

      default:
        return '';
    }
  };

  const elementsHtml = elements.map(renderElement).join('\n');

  return `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <style>
    body { 
      font-family: Arial, sans-serif; 
      font-size: 12px; 
      color: ${style.textColor}; 
      padding: 30px; 
      line-height: 1.4;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  ${elementsHtml}
  
  <div style="margin-top: 30px; font-size: 9px; color: ${style.mutedColor}; text-align: center; border-top: 1px solid ${style.borderColor}; padding-top: 15px;">
    Documento generato automaticamente - ${variables['{{company.name}}']}
  </div>
</body>
</html>
  `;
}

function generateDefaultQuoteHtml(variables: Record<string, string>, company: any): string {
  const tipoLabel = variables['{{preventivo_tipo_intervento}}'];
  const hasDirittoChiamata = variables['{{preventivo_diritto_chiamata}}'] !== '€0,00';
  
  return `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; font-size: 12px; color: #333; padding: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 30px; border-bottom: 2px solid #0369a1; padding-bottom: 20px; }
    .logo { max-height: 60px; }
    .company-info { text-align: right; font-size: 10px; color: #666; }
    .title { font-size: 24px; font-weight: bold; color: #0369a1; margin-bottom: 5px; }
    .quote-number { font-size: 14px; color: #666; }
    .section { margin: 20px 0; }
    .section-title { font-size: 14px; font-weight: bold; color: #0369a1; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; }
    .row { display: flex; justify-content: space-between; padding: 5px 0; }
    .label { color: #666; }
    .value { font-weight: 500; }
    .table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    .table th, .table td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    .table th { background: #f5f5f5; font-weight: bold; }
    .total-row { background: #0369a1; color: white; font-weight: bold; }
    .total-row td { border-color: #0369a1; }
    .bank-section { background: #f9f9f9; padding: 15px; border-radius: 5px; margin-top: 20px; }
    .bank-title { font-weight: bold; margin-bottom: 10px; }
    .footer { margin-top: 30px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #ddd; padding-top: 15px; }
    .validity { background: #fff3cd; padding: 10px; border-radius: 5px; margin-top: 15px; font-size: 11px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      ${company?.logo_url ? `<img src="${company.logo_url}" class="logo" alt="Logo">` : ''}
      <div class="title">PREVENTIVO</div>
      <div class="quote-number">N. ${variables['{{preventivo_numero}}']}</div>
      <div>Data: ${variables['{{preventivo_data}}']}</div>
    </div>
    <div class="company-info">
      <strong>${variables['{{azienda_nome}}']}</strong><br>
      ${variables['{{azienda_indirizzo}}']}<br>
      ${variables['{{azienda_cap}}']} ${variables['{{azienda_citta}}']} (${variables['{{azienda_provincia}}']})<br>
      Tel: ${variables['{{azienda_telefono}}']}<br>
      Email: ${variables['{{azienda_email}}']}<br>
      P.IVA: ${variables['{{azienda_piva}}']}
    </div>
  </div>

  <div class="section">
    <div class="section-title">CLIENTE</div>
    <div class="row"><span class="label">Azienda:</span><span class="value">${variables['{{cliente_azienda}}'] || '-'}</span></div>
    <div class="row"><span class="label">Referente:</span><span class="value">${variables['{{cliente_nome}}'] || '-'}</span></div>
    <div class="row"><span class="label">Email:</span><span class="value">${variables['{{cliente_email}}'] || '-'}</span></div>
  </div>

  ${variables['{{macchina_matricola}}'] ? `
  <div class="section">
    <div class="section-title">MACCHINA</div>
    <div class="row"><span class="label">Marca/Modello:</span><span class="value">${variables['{{macchina_marca}}']} ${variables['{{macchina_modello}}']}</span></div>
    <div class="row"><span class="label">Matricola:</span><span class="value">${variables['{{macchina_matricola}}']}</span></div>
  </div>
  ` : ''}

  <div class="section">
    <div class="section-title">DETTAGLIO INTERVENTO</div>
    <div class="row"><span class="label">Oggetto:</span><span class="value">${variables['{{preventivo_oggetto}}']}</span></div>
    <div class="row"><span class="label">Tipo intervento:</span><span class="value">${tipoLabel}</span></div>
    <div class="row"><span class="label">Dispositivi:</span><span class="value">${variables['{{preventivo_dispositivi}}']}</span></div>
    <div class="row"><span class="label">Tempo stimato:</span><span class="value">${variables['{{preventivo_ore}}']} ore</span></div>
  </div>

  <table class="table">
    <thead>
      <tr>
        <th>Descrizione</th>
        <th style="text-align: right">Importo</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Manodopera (${variables['{{preventivo_ore}}']} ore - ${tipoLabel})</td>
        <td style="text-align: right">${variables['{{preventivo_manodopera}}']}</td>
      </tr>
      ${hasDirittoChiamata ? `
      <tr>
        <td>Diritto di chiamata</td>
        <td style="text-align: right">${variables['{{preventivo_diritto_chiamata}}']}</td>
      </tr>
      ` : ''}
      <tr>
        <td><strong>Imponibile</strong></td>
        <td style="text-align: right"><strong>€${variables['{{preventivo_imponibile}}']}</strong></td>
      </tr>
      <tr>
        <td>IVA 22%</td>
        <td style="text-align: right">€${variables['{{preventivo_iva}}']}</td>
      </tr>
      <tr class="total-row">
        <td>TOTALE IVA INCLUSA</td>
        <td style="text-align: right">€${variables['{{preventivo_totale}}']}</td>
      </tr>
    </tbody>
  </table>

  <div class="validity">
    ⏰ <strong>Validità preventivo:</strong> ${variables['{{validita_giorni}}']} giorni (scadenza: ${variables['{{data_scadenza}}']})
  </div>

  <div class="bank-section">
    <div class="bank-title">💳 DATI PER BONIFICO BANCARIO</div>
    <div class="row"><span class="label">Beneficiario:</span><span class="value">${variables['{{azienda_beneficiario}}']}</span></div>
    <div class="row"><span class="label">Banca:</span><span class="value">${variables['{{azienda_banca}}'] || '-'}</span></div>
    <div class="row"><span class="label">IBAN:</span><span class="value">${variables['{{azienda_iban}}'] || '-'}</span></div>
    <div class="row"><span class="label">BIC/SWIFT:</span><span class="value">${variables['{{azienda_bic}}'] || '-'}</span></div>
    <div class="row"><span class="label">Causale:</span><span class="value">Preventivo ${variables['{{preventivo_numero}}']}</span></div>
  </div>

  <div style="margin-top: 25px; padding: 20px; border: 2px dashed #0369a1; border-radius: 8px;">
    <div style="font-weight: bold; color: #0369a1; margin-bottom: 15px;">ACCETTAZIONE PREVENTIVO</div>
    <div style="font-size: 10px; color: #666; margin-bottom: 15px;">Con la presente si accetta il preventivo sopra riportato</div>
    <div style="display: flex; gap: 30px;">
      <div style="flex: 1;">
        <div style="border-bottom: 1px solid #333; height: 30px;"></div>
        <div style="font-size: 10px; color: #666; margin-top: 5px;">Firma per accettazione</div>
      </div>
      <div style="flex: 1;">
        <div style="border-bottom: 1px solid #333; height: 30px;"></div>
        <div style="font-size: 10px; color: #666; margin-top: 5px;">Data</div>
      </div>
    </div>
  </div>

  <div style="margin-top: 15px; padding: 10px; background: #e3f2fd; border-radius: 5px; font-size: 11px;">
    <strong>⚠️ Pagamento anticipato richiesto</strong><br>
    L'intervento sarà programmato al ricevimento del pagamento.
  </div>

  <div class="footer">
    Documento generato automaticamente - ${variables['{{azienda_nome}}']}
  </div>
</body>
</html>
  `;
}
