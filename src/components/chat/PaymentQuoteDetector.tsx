import { useMemo } from 'react';
import { PaymentRequestCard } from './PaymentRequestCard';

interface PaymentQuoteData {
  amount: number;
  description: string;
  interventionType: 'onsite' | 'lab' | 'remote';
  estimatedHours?: number;
  deviceCount?: number;
  // Extended quote details
  oggetto?: string;
  imponibile?: number;
  iva?: number;
  manodopera?: number;
  dirittoChiamata?: number;
}

interface PaymentQuoteDetectorProps {
  content: string;
  customerEmail?: string;
  customerName?: string;
  companyId?: string;
  clientId?: string;
  // Machine context for PDF
  machineBrand?: string;
  machineModel?: string;
  machineSerial?: string;
  clientCompanyName?: string;
  onPaymentInitiated?: (sessionId: string) => void;
}

// Regex patterns for the STRUCTURED quote format from AI
// Support multiple variants: "PREVENTIVO INTERVENTO", "PREVENTIVO GENERATO", "PREVENTIVO"
const STRUCTURED_QUOTE_PATTERN = /📋\s*\*{0,2}PREVENTIVO(?:\s+(?:INTERVENTO|GENERATO))?\*{0,2}/i;

// Extract structured quote data
function extractStructuredQuote(content: string): PaymentQuoteData | null {
  // Check if this is a structured quote
  if (!STRUCTURED_QUOTE_PATTERN.test(content)) {
    return null;
  }

  // Extract oggetto/subject
  const oggettoMatch = content.match(/\*{0,2}Oggetto\*{0,2}[:\s]*["']?([^"'\n]+)["']?/i);
  const oggetto = oggettoMatch?.[1]?.trim();

  // Extract intervention type
  let interventionType: 'onsite' | 'lab' | 'remote' = 'onsite';
  const tipoMatch = content.match(/\*{0,2}Tipo\*{0,2}[:\s]*([^\n]+)/i);
  if (tipoMatch) {
    const tipo = tipoMatch[1].toLowerCase();
    if (tipo.includes('remot')) {
      interventionType = 'remote';
    } else if (tipo.includes('laboratorio') || tipo.includes('lab')) {
      interventionType = 'lab';
    }
  }

  // Extract device count
  let deviceCount: number | undefined;
  const dispositiviMatch = content.match(/\*{0,2}Dispositivi\*{0,2}[:\s]*(\d+)/i);
  if (dispositiviMatch) {
    deviceCount = parseInt(dispositiviMatch[1]);
  }

  // Extract hours
  let estimatedHours: number | undefined;
  const oreMatch = content.match(/\*{0,2}Tempo stimato\*{0,2}[:\s]*(\d+(?:[.,]\d+)?)/i);
  if (oreMatch) {
    estimatedHours = parseFloat(oreMatch[1].replace(',', '.'));
  }

  // Extract amounts - look for the structured format
  let imponibile: number | undefined;
  let iva: number | undefined;
  let totale: number | undefined;
  let manodopera: number | undefined;
  let dirittoChiamata: number | undefined;

  // Manodopera
  const manodoperaMatch = content.match(/Manodopera[:\s]*€?\s*([\d.,]+)/i);
  if (manodoperaMatch) {
    manodopera = parseAmount(manodoperaMatch[1]);
  }

  // Diritto chiamata
  const dirittoMatch = content.match(/Diritto\s*(?:di\s*)?chiamata[:\s]*€?\s*([\d.,]+)/i);
  if (dirittoMatch) {
    dirittoChiamata = parseAmount(dirittoMatch[1]);
  }

  // Imponibile
  const imponibileMatch = content.match(/\*{0,2}Imponibile\*{0,2}[:\s]*€?\s*([\d.,]+)/i);
  if (imponibileMatch) {
    imponibile = parseAmount(imponibileMatch[1]);
  }

  // IVA
  const ivaMatch = content.match(/\*{0,2}IVA\s*22%?\*{0,2}[:\s]*€?\s*([\d.,]+)/i);
  if (ivaMatch) {
    iva = parseAmount(ivaMatch[1]);
  }

  // TOTALE IVA INCLUSA (the main amount we need)
  const totaleMatch = content.match(/\*{0,2}TOTALE\s*(?:IVA\s*INCLUSA)?[:\s]*€?\s*([\d.,]+)\*{0,2}/i);
  if (totaleMatch) {
    totale = parseAmount(totaleMatch[1]);
  }

  // If we couldn't find the total, try alternative patterns
  if (!totale) {
    // Try to find any euro amount after "TOTALE"
    const altTotaleMatch = content.match(/TOTALE[^€\d]*€?\s*([\d.,]+)/i);
    if (altTotaleMatch) {
      totale = parseAmount(altTotaleMatch[1]);
    }
  }

  // If still no total found, fall back to old detection method
  if (!totale) {
    return extractQuoteDataFallback(content);
  }

  // Build description
  const typeLabels = {
    onsite: 'Intervento on-site',
    lab: 'Intervento in laboratorio',
    remote: 'Assistenza remota',
  };
  
  let description = oggetto || typeLabels[interventionType];
  if (estimatedHours) {
    description += ` (~${estimatedHours}h)`;
  }
  if (deviceCount && deviceCount > 1) {
    description += ` - ${deviceCount} dispositivi`;
  }

  return {
    amount: totale,
    description,
    interventionType,
    estimatedHours,
    deviceCount,
    oggetto,
    imponibile,
    iva,
    manodopera,
    dirittoChiamata,
  };
}

// Helper to parse Italian number format
function parseAmount(str: string): number | null {
  // Handle Italian format: 1.234,56 -> 1234.56
  const normalized = str.replace(/\./g, '').replace(',', '.');
  const num = parseFloat(normalized);
  return isNaN(num) ? null : num;
}

// Fallback patterns for older/simpler format
const PAYMENT_KEYWORDS = [
  'bonifico',
  'carta',
  'pagamento',
  'anticipo',
  'prepagato',
  'preventivo',
  'quota',
  'totale iva',
  'totale €',
  'pagamento anticipato',
];

const AMOUNT_PATTERNS = [
  /(?:totale|costo|prezzo|preventivo|importo)[:\s]*(?:€|euro)?\s*([\d.,]+)\s*(?:€|euro)?/gi,
  /(?:€|euro)\s*([\d.,]+)/gi,
  /([\d.,]+)\s*(?:€|euro)/gi,
];

const INTERVENTION_TYPE_PATTERNS = {
  onsite: /(?:on-?site|presso\s+(?:di\s+)?(?:voi|sede|ufficio)|intervento\s+(?:in\s+)?loco)/i,
  lab: /(?:laboratorio|nostro\s+laboratorio|in\s+sede\s+nostra)/i,
  remote: /(?:remoto|remotamente|teleassistenza|assistenza\s+remota)/i,
};

const HOURS_PATTERNS = [
  /(\d+(?:[.,]\d+)?)\s*(?:ore|h|hours?)/gi,
  /(?:circa|stimat[oea]|previste)\s*(\d+(?:[.,]\d+)?)\s*(?:ore|h)/gi,
];

const DEVICE_PATTERNS = [
  /(\d+)\s*(?:pc|computer|dispositiv[oi]|macchine?|postazioni?)/gi,
];

function extractQuoteDataFallback(content: string): PaymentQuoteData | null {
  // Check if this message contains payment-related keywords
  const hasPaymentContext = PAYMENT_KEYWORDS.some(kw => 
    content.toLowerCase().includes(kw)
  );
  
  if (!hasPaymentContext) return null;

  // Try to extract amount
  let amount: number | null = null;
  for (const pattern of AMOUNT_PATTERNS) {
    const matches = content.matchAll(new RegExp(pattern));
    for (const match of matches) {
      const parsed = parseAmount(match[1]);
      if (parsed && parsed > 10 && parsed < 10000) { // Reasonable range
        amount = parsed;
        break;
      }
    }
    if (amount) break;
  }

  if (!amount) return null;

  // Determine intervention type
  let interventionType: 'onsite' | 'lab' | 'remote' = 'onsite';
  if (INTERVENTION_TYPE_PATTERNS.lab.test(content)) {
    interventionType = 'lab';
  } else if (INTERVENTION_TYPE_PATTERNS.remote.test(content)) {
    interventionType = 'remote';
  }

  // Extract hours estimate
  let estimatedHours: number | undefined;
  for (const pattern of HOURS_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      const parsed = parseFloat(match[1].replace(',', '.'));
      if (!isNaN(parsed) && parsed > 0 && parsed < 50) {
        estimatedHours = parsed;
        break;
      }
    }
  }

  // Extract device count
  let deviceCount: number | undefined;
  for (const pattern of DEVICE_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      const parsed = parseInt(match[1]);
      if (!isNaN(parsed) && parsed > 0 && parsed < 100) {
        deviceCount = parsed;
        break;
      }
    }
  }

  // Build description
  const typeLabels = {
    onsite: 'Intervento on-site',
    lab: 'Intervento in laboratorio',
    remote: 'Assistenza remota',
  };
  
  let description = typeLabels[interventionType];
  if (estimatedHours) {
    description += ` (~${estimatedHours}h)`;
  }
  if (deviceCount) {
    description += ` - ${deviceCount} dispositivi`;
  }

  return {
    amount,
    description,
    interventionType,
    estimatedHours,
    deviceCount,
  };
}

export function PaymentQuoteDetector({
  content,
  customerEmail,
  customerName,
  companyId,
  clientId,
  machineBrand,
  machineModel,
  machineSerial,
  clientCompanyName,
  onPaymentInitiated,
}: PaymentQuoteDetectorProps) {
  const quoteData = useMemo(() => {
    // First try structured format, then fallback
    return extractStructuredQuote(content) || extractQuoteDataFallback(content);
  }, [content]);

  if (!quoteData) return null;

  return (
    <div className="mt-3">
      <PaymentRequestCard
        amount={quoteData.amount}
        description={quoteData.description}
        customerEmail={customerEmail}
        customerName={customerName}
        companyId={companyId}
        clientId={clientId}
        onPaymentInitiated={onPaymentInitiated}
        // Extended quote data for PDF
        quoteDetails={{
          oggetto: quoteData.oggetto,
          tipoIntervento: quoteData.interventionType,
          dispositivi: quoteData.deviceCount || 1,
          oreStimate: quoteData.estimatedHours || 1,
          imponibile: quoteData.imponibile,
          iva: quoteData.iva,
          manodopera: quoteData.manodopera,
          dirittoChiamata: quoteData.dirittoChiamata,
        }}
        machineInfo={{
          brand: machineBrand,
          model: machineModel,
          serial: machineSerial,
        }}
        clientCompanyName={clientCompanyName}
      />
    </div>
  );
}

// Export utility for external use
export { extractStructuredQuote, extractQuoteDataFallback };
export type { PaymentQuoteData };
