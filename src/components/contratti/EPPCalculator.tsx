import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Calculator, 
  Upload, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp,
  TrendingDown,
  Info,
  FileSpreadsheet,
  Settings,
  BarChart3,
  HelpCircle,
  Truck,
  Banknote,
  History,
  FileText,
  Download,
  Trash2,
  Building2,
  Percent,
  Save,
  Plus,
  Pencil,
  X,
  Landmark
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBanks } from "@/hooks/useBanks";
import { BankManager } from "./BankManager";
import { EPPPricesManager } from "./EPPPricesManager";
import { 
  BillingType, 
  PaymentTerms, 
  calculateBankFinancedValue,
  getAmountBand as getAmountBandFromTypes
} from "./types/banking";
import { toast } from "sonner";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  BarChart, 
  Bar 
} from "recharts";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import jsPDF from "jspdf";

// Importing types from banking.ts - local types removed
import type { DLLCoefficient } from "./types/banking";
import { 
  EPP_MODELS, 
  EPPContractType, 
  EPPModel, 
  calculateEPPMonthlyCost, 
  getEPPContractInfo,
  compareEPPContracts 
} from "./types/epp";

// ==================== COEFFICIENTI DLL MENSILI ====================
const DLL_COEFFICIENTS_MONTHLY: DLLCoefficient[] = [
  { minAmount: 1000, maxAmount: 2500, months: 24, aVista: 4.506, giorni30: 4.543 },
  { minAmount: 1000, maxAmount: 2500, months: 36, aVista: 3.123, giorni30: 3.146 },
  { minAmount: 1000, maxAmount: 2500, months: 48, aVista: 2.450, giorni30: 2.468 },
  { minAmount: 1000, maxAmount: 2500, months: 60, aVista: 2.045, giorni30: 2.060 },
  { minAmount: 1000, maxAmount: 2500, months: 72, aVista: 1.794, giorni30: 1.808 },
  { minAmount: 2500, maxAmount: 10000, months: 24, aVista: 4.497, giorni30: 4.533 },
  { minAmount: 2500, maxAmount: 10000, months: 36, aVista: 3.093, giorni30: 3.115 },
  { minAmount: 2500, maxAmount: 10000, months: 48, aVista: 2.419, giorni30: 2.436 },
  { minAmount: 2500, maxAmount: 10000, months: 60, aVista: 2.010, giorni30: 2.023 },
  { minAmount: 2500, maxAmount: 10000, months: 72, aVista: 1.751, giorni30: 1.763 },
  { minAmount: 10000, maxAmount: 25000, months: 24, aVista: 4.491, giorni30: 4.526 },
  { minAmount: 10000, maxAmount: 25000, months: 36, aVista: 3.089, giorni30: 3.110 },
  { minAmount: 10000, maxAmount: 25000, months: 48, aVista: 2.417, giorni30: 2.434 },
  { minAmount: 10000, maxAmount: 25000, months: 60, aVista: 2.007, giorni30: 2.021 },
  { minAmount: 10000, maxAmount: 25000, months: 72, aVista: 1.748, giorni30: 1.759 },
  { minAmount: 25000, maxAmount: 50000, months: 24, aVista: 4.471, giorni30: 4.507 },
  { minAmount: 25000, maxAmount: 50000, months: 36, aVista: 3.082, giorni30: 3.105 },
  { minAmount: 25000, maxAmount: 50000, months: 48, aVista: 2.396, giorni30: 2.412 },
  { minAmount: 25000, maxAmount: 50000, months: 60, aVista: 1.988, giorni30: 2.001 },
  { minAmount: 25000, maxAmount: 50000, months: 72, aVista: 1.726, giorni30: 1.737 },
  { minAmount: 50000, maxAmount: 100000, months: 24, aVista: 4.471, giorni30: 4.505 },
  { minAmount: 50000, maxAmount: 100000, months: 36, aVista: 3.082, giorni30: 3.103 },
  { minAmount: 50000, maxAmount: 100000, months: 48, aVista: 2.394, giorni30: 2.409 },
  { minAmount: 50000, maxAmount: 100000, months: 60, aVista: 1.988, giorni30: 2.000 },
  { minAmount: 50000, maxAmount: 100000, months: 72, aVista: 1.723, giorni30: 1.734 },
];

// ==================== COEFFICIENTI DLL TRIMESTRALI ====================
const DLL_COEFFICIENTS_QUARTERLY: DLLCoefficient[] = [
  { minAmount: 1000, maxAmount: 2500, months: 24, aVista: 13.404, giorni30: 13.513, giorni60: 13.621, giorni90: 13.729 },
  { minAmount: 1000, maxAmount: 2500, months: 36, aVista: 9.292, giorni30: 9.361, giorni60: 9.430, giorni90: 9.499 },
  { minAmount: 1000, maxAmount: 2500, months: 48, aVista: 7.288, giorni30: 7.342, giorni60: 7.396, giorni90: 7.449 },
  { minAmount: 1000, maxAmount: 2500, months: 60, aVista: 6.084, giorni30: 6.129, giorni60: 6.173, giorni90: 6.218 },
  { minAmount: 1000, maxAmount: 2500, months: 72, aVista: 5.333, giorni30: 5.373, giorni60: 5.414, giorni90: 5.454 },
  { minAmount: 2500, maxAmount: 10000, months: 24, aVista: 13.381, giorni30: 13.487, giorni60: 13.593, giorni90: 13.699 },
  { minAmount: 2500, maxAmount: 10000, months: 36, aVista: 9.211, giorni30: 9.275, giorni60: 9.338, giorni90: 9.401 },
  { minAmount: 2500, maxAmount: 10000, months: 48, aVista: 7.203, giorni30: 7.252, giorni60: 7.302, giorni90: 7.351 },
  { minAmount: 2500, maxAmount: 10000, months: 60, aVista: 5.983, giorni30: 6.023, giorni60: 6.063, giorni90: 6.103 },
  { minAmount: 2500, maxAmount: 10000, months: 72, aVista: 5.210, giorni30: 5.246, giorni60: 5.281, giorni90: 5.317 },
  { minAmount: 10000, maxAmount: 25000, months: 24, aVista: 13.317, giorni30: 13.416, giorni60: 13.515, giorni90: 13.614 },
  { minAmount: 10000, maxAmount: 25000, months: 36, aVista: 9.187, giorni30: 9.248, giorni60: 9.310, giorni90: 9.371 },
  { minAmount: 10000, maxAmount: 25000, months: 48, aVista: 7.197, giorni30: 7.245, giorni60: 7.294, giorni90: 7.343 },
  { minAmount: 10000, maxAmount: 25000, months: 60, aVista: 5.976, giorni30: 6.016, giorni60: 6.056, giorni90: 6.096 },
  { minAmount: 10000, maxAmount: 25000, months: 72, aVista: 5.201, giorni30: 5.236, giorni60: 5.271, giorni90: 5.306 },
  { minAmount: 25000, maxAmount: 50000, months: 24, aVista: 13.311, giorni30: 13.410, giorni60: 13.508, giorni90: 13.607 },
  { minAmount: 25000, maxAmount: 50000, months: 36, aVista: 9.180, giorni30: 9.241, giorni60: 9.303, giorni90: 9.364 },
  { minAmount: 25000, maxAmount: 50000, months: 48, aVista: 7.138, giorni30: 7.184, giorni60: 7.230, giorni90: 7.276 },
  { minAmount: 25000, maxAmount: 50000, months: 60, aVista: 5.923, giorni30: 5.960, giorni60: 5.997, giorni90: 6.035 },
  { minAmount: 25000, maxAmount: 50000, months: 72, aVista: 5.138, giorni30: 5.171, giorni60: 5.204, giorni90: 5.237 },
  { minAmount: 50000, maxAmount: 100000, months: 24, aVista: 13.311, giorni30: 13.410, giorni60: 13.508, giorni90: 13.607 },
  { minAmount: 50000, maxAmount: 100000, months: 36, aVista: 9.180, giorni30: 9.241, giorni60: 9.303, giorni90: 9.364 },
  { minAmount: 50000, maxAmount: 100000, months: 48, aVista: 7.132, giorni30: 7.177, giorni60: 7.223, giorni90: 7.268 },
  { minAmount: 50000, maxAmount: 100000, months: 60, aVista: 5.920, giorni30: 5.957, giorni60: 5.995, giorni90: 6.032 },
  { minAmount: 50000, maxAmount: 100000, months: 72, aVista: 5.131, giorni30: 5.164, giorni60: 5.196, giorni90: 5.229 },
];

// Spese contrattuali DLL
const DLL_FEES = {
  mensile: { collectionFee: 3 },
  trimestrale: { collectionFee: 4 },
  contractFee: 60
};

// Bonus intervento Epson (riconosciuto se intervento nostro tecnico)
const EPSON_INTERVENTION_BONUS = 100;

// ==================== CALCOLO CANONE CONSIGLIATO ====================
interface RecommendedFee {
  fee: number;
  financedValue: number;
  coefficient: number;
  margin: number;
  marginPercent: number;
  scenario: string;
}

const calculateRecommendedFee = (
  targetMarginPercent: number,
  totalCosts: number,
  durationMonths: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): RecommendedFee | null => {
  // Formula inversa:
  // 1. margine = capitaleNetto - costi
  // 2. marginePercent = margine / capitaleNetto * 100
  // 3. capitaleNetto = valoreFinanziato - 60
  // 4. valoreFinanziato = (canone / coefficiente) * 100
  
  // Da marginePercent = (capitaleNetto - costi) / capitaleNetto * 100
  // marginePercent = (1 - costi/capitaleNetto) * 100
  // costi/capitaleNetto = 1 - marginePercent/100
  // capitaleNetto = costi / (1 - marginePercent/100)
  
  if (targetMarginPercent >= 100) return null;
  
  const requiredCapitaleNetto = totalCosts / (1 - targetMarginPercent / 100);
  const requiredFinancedValue = requiredCapitaleNetto + DLL_FEES.contractFee;
  
  // Trova il coefficiente per questa fascia
  const coefficient = getDLLCoefficient(requiredFinancedValue, durationMonths, billingType, paymentTerms);
  if (!coefficient) return null;
  
  // canone = valoreFinanziato * coefficiente / 100
  const fee = (requiredFinancedValue * coefficient) / 100;
  
  // Ricalcola con il canone per verificare
  const verifyResult = calculateFinancedValue(fee, durationMonths, billingType, paymentTerms);
  if (!verifyResult) return null;
  
  const actualCapitaleNetto = verifyResult.financedValue - DLL_FEES.contractFee;
  const actualMargin = actualCapitaleNetto - totalCosts;
  const actualMarginPercent = actualCapitaleNetto > 0 ? (actualMargin / actualCapitaleNetto) * 100 : 0;
  
  return {
    fee: Math.ceil(fee),
    financedValue: verifyResult.financedValue,
    coefficient: verifyResult.coefficient,
    margin: actualMargin,
    marginPercent: actualMarginPercent,
    scenario: "Calcolato"
  };
};

// Funzione per ottenere il coefficiente DLL
const getDLLCoefficient = (
  financedValue: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): number | null => {
  const coefficients = billingType === "mensile" ? DLL_COEFFICIENTS_MONTHLY : DLL_COEFFICIENTS_QUARTERLY;
  
  const coeff = coefficients.find(
    c => financedValue >= c.minAmount && financedValue < c.maxAmount && c.months === months
  );
  
  if (!coeff) return null;
  
  switch (paymentTerms) {
    case "aVista": return coeff.aVista;
    case "30gg": return coeff.giorni30;
    case "60gg": return coeff.giorni60 ?? coeff.giorni30;
    case "90gg": return coeff.giorni90 ?? coeff.giorni30;
    default: return coeff.aVista;
  }
};

const getAmountBand = (amount: number): string => {
  if (amount < 1000) return "< €1.000";
  if (amount < 2500) return "€1.000 - €2.500";
  if (amount < 10000) return "€2.500 - €10.000";
  if (amount < 25000) return "€10.000 - €25.000";
  if (amount < 50000) return "€25.000 - €50.000";
  if (amount < 100000) return "€50.000 - €100.000";
  return "> €100.000";
};

const calculateFinancedValue = (
  fee: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): { financedValue: number; coefficient: number; band: string } | null => {
  let prevValue = 0;
  let financedValue = fee * 100 / 5;
  let coefficient = getDLLCoefficient(financedValue, months, billingType, paymentTerms);
  
  if (!coefficient) {
    coefficient = getDLLCoefficient(1000, months, billingType, paymentTerms);
    if (!coefficient) return null;
  }
  
  financedValue = (fee / coefficient) * 100;
  
  let iterations = 0;
  while (Math.abs(financedValue - prevValue) > 1 && iterations < 10) {
    prevValue = financedValue;
    const newCoefficient = getDLLCoefficient(financedValue, months, billingType, paymentTerms);
    if (newCoefficient) {
      coefficient = newCoefficient;
      financedValue = (fee / coefficient) * 100;
    }
    iterations++;
  }
  
  return {
    financedValue,
    coefficient,
    band: getAmountBand(financedValue)
  };
};

// ==================== COSTI STAMPANTE ====================
const PRINTER_COSTS: Record<string, number> = {
  "WF-M5399DW": 320, "WF-M5899DWF": 350, "AM-M5500": 380, "WF-C5390DW": 290,
  "WF-C5890DWF": 310, "EM-C7100": 450, "EP-C7000": 450, "EM-C800RDWF": 490,
  "EP-C800RDW": 490, "EM-C8100RDWF": 1400, "WF-C878R": 1200, "EM-C8101RDWF": 1450,
  "WF-C879R": 1500, "WF-C869R": 2800, "AM-C400": 520, "AM-C550": 580,
  "AM-C4000": 1350, "AM-C5000": 1400, "AM-C6000": 1500, "WF-C20750": 3200,
  "WF-C21000": 3800, "WF-R8590": 2500, "WF-M5299": 300, "WF-M5799": 340,
};

const EPP_STANDARD_PRICES: Record<string, { mono: number; color: number | null; family: string }> = {
  "WF-M5399DW": { mono: 0.0085, color: null, family: "WF-M5XXX" },
  "WF-M5899DWF": { mono: 0.0085, color: null, family: "WF-M5XXX" },
  "AM-M5500": { mono: 0.0060, color: null, family: "WF-M5XXX" },
  "WF-C5390DW": { mono: 0.0090, color: 0.0600, family: "WF-C5XXX" },
  "WF-C5890DWF": { mono: 0.0090, color: 0.0600, family: "WF-C5XXX" },
  "EM-C7100": { mono: 0.0060, color: 0.0520, family: "EM-C800R" },
  "EP-C7000": { mono: 0.0060, color: 0.0520, family: "EM-C800R" },
  "EM-C800RDWF": { mono: 0.0035, color: 0.0350, family: "EM-C800R" },
  "EP-C800RDW": { mono: 0.0035, color: 0.0350, family: "EM-C800R" },
  "EM-C8100RDWF": { mono: 0.0039, color: 0.0380, family: "EM-C81XX" },
  "WF-C878R": { mono: 0.0039, color: 0.0380, family: "WF-C87XR" },
  "EM-C8101RDWF": { mono: 0.0035, color: 0.0350, family: "EM-C81XX" },
  "WF-C879R": { mono: 0.0035, color: 0.0350, family: "WF-C879R" },
  "WF-C869R": { mono: 0.0040, color: 0.0400, family: "WF-C869R" },
  "AM-C400": { mono: 0.0045, color: 0.0370, family: "EM-C800R" },
  "AM-C550": { mono: 0.0044, color: 0.0350, family: "EM-C800R" },
  "AM-C4000": { mono: 0.0035, color: 0.0340, family: "EM-C81XX" },
  "AM-C5000": { mono: 0.0035, color: 0.0330, family: "EM-C81XX" },
  "AM-C6000": { mono: 0.0035, color: 0.0320, family: "EM-C81XX" },
  "WF-C20750": { mono: 0.0035, color: 0.0310, family: "WF-C869R" },
  "WF-C21000": { mono: 0.0035, color: 0.0230, family: "WF-C869R" },
  "WF-R8590": { mono: 0.0038, color: 0.0350, family: "WF-R8590" },
  "WF-M5299": { mono: 0.0080, color: null, family: "WF-M52XX" },
  "WF-M5799": { mono: 0.0075, color: null, family: "WF-M52XX" },
};

const COVERPLUS_PRICES: Record<string, { osse3: number; osse4: number; osse5: number; parts3: number; parts4: number; parts5: number }> = {
  "EM-C800R": { osse3: 74.50, osse4: 120.16, osse5: 172.03, parts3: 44.58, parts4: 66.36, parts5: 94.81 },
  "EP-C800R": { osse3: 74.50, osse4: 120.16, osse5: 172.03, parts3: 44.58, parts4: 66.36, parts5: 94.81 },
  "EM-C81XX": { osse3: 363.00, osse4: 587.10, osse5: 866.75, parts3: 105.00, parts4: 157.50, parts5: 336.70 },
  "WF-M5XXX": { osse3: 82.57, osse4: 109.65, osse5: 147.83, parts3: 28.53, parts4: 56.00, parts5: 91.92 },
  "WF-C5XXX": { osse3: 84.00, osse4: 133.00, osse5: 189.00, parts3: 28.53, parts4: 56.00, parts5: 91.92 },
  "WF-C87XR": { osse3: 200.00, osse4: 320.00, osse5: 450.00, parts3: 80.00, parts4: 120.00, parts5: 170.00 },
  "WF-C879R": { osse3: 363.00, osse4: 587.10, osse5: 866.75, parts3: 105.00, parts4: 157.50, parts5: 336.70 },
  "WF-C869R": { osse3: 300.00, osse4: 480.00, osse5: 680.00, parts3: 100.00, parts4: 150.00, parts5: 220.00 },
  "WF-M52XX": { osse3: 82.57, osse4: 109.65, osse5: 147.83, parts3: 28.53, parts4: 56.00, parts5: 91.92 },
  "WF-R8590": { osse3: 250.00, osse4: 400.00, osse5: 580.00, parts3: 90.00, parts4: 140.00, parts5: 200.00 },
};

interface InkData {
  code: string;
  color: "black" | "cyan" | "magenta" | "yellow";
  family: string;
  price: number;
  yield5: number;
  size: "L" | "XL" | "XXL";
  description: string;
}

const DEFAULT_INK_DATA: InkData[] = [
  { code: "C13T01C100", color: "black", family: "WF-C5XXX", price: 25.97, yield5: 5000, size: "XL", description: "WF C5x9R Ink Pack XL Black" },
  { code: "C13T01C200", color: "cyan", family: "WF-C5XXX", price: 27.14, yield5: 5000, size: "XL", description: "WF C5x9R Ink Pack XL Cyan" },
  { code: "C13T01C300", color: "magenta", family: "WF-C5XXX", price: 27.14, yield5: 5000, size: "XL", description: "WF C5x9R Ink Pack XL Magenta" },
  { code: "C13T01C400", color: "yellow", family: "WF-C5XXX", price: 27.14, yield5: 5000, size: "XL", description: "WF C5x9R Ink Pack XL Yellow" },
  { code: "C13T01D100", color: "black", family: "WF-C5XXX", price: 109.69, yield5: 10000, size: "XXL", description: "WF C5x9R Ink Pack XXL Black" },
  { code: "C13T11N140", color: "black", family: "EM-C800R", price: 27.26, yield5: 4600, size: "XL", description: "WF Pro EM/EP C800R Ink Pack XL Black" },
  { code: "C13T11N240", color: "cyan", family: "EM-C800R", price: 28.49, yield5: 4600, size: "XL", description: "WF Pro EM/EP C800R Ink Pack XL Cyan" },
  { code: "C13T11N340", color: "magenta", family: "EM-C800R", price: 28.49, yield5: 4600, size: "XL", description: "WF Pro EM/EP C800R Ink Pack XL Magenta" },
  { code: "C13T11N440", color: "yellow", family: "EM-C800R", price: 28.49, yield5: 4600, size: "XL", description: "WF Pro EM/EP C800R Ink Pack XL Yellow" },
  { code: "C13T12E140", color: "black", family: "WF-M5XXX", price: 101.82, yield5: 40000, size: "XL", description: "WF M53xx/58xx Series Ink Cart XL Black" },
  { code: "C13T13L140", color: "black", family: "EM-C81XX", price: 57.86, yield5: 8000, size: "XL", description: "WF Pro EM C810xR Ink Pack XL Black" },
  { code: "C13T13L240", color: "cyan", family: "EM-C81XX", price: 130.84, yield5: 20000, size: "XL", description: "WF Pro EM C810xR Ink Pack XL Cyan" },
  { code: "C13T13L340", color: "magenta", family: "EM-C81XX", price: 130.84, yield5: 20000, size: "XL", description: "WF Pro EM C810xR Ink Pack XL Magenta" },
  { code: "C13T13L440", color: "yellow", family: "EM-C81XX", price: 130.84, yield5: 20000, size: "XL", description: "WF Pro EM C810xR Ink Pack XL Yellow" },
  { code: "C13T965140", color: "black", family: "WF-M52XX", price: 93.57, yield5: 40000, size: "XL", description: "WF M52xx/57xx Ink Pack XL Black" },
  { code: "C13T97310N", color: "black", family: "WF-C869R", price: 62.39, yield5: 10000, size: "XL", description: "WF Pro WF C869R Ink Pack XL Black" },
  { code: "C13T97320N", color: "cyan", family: "WF-C869R", price: 118.67, yield5: 22000, size: "XL", description: "WF Pro WF C869R Ink Pack XL Cyan" },
  { code: "C13T97330N", color: "magenta", family: "WF-C869R", price: 118.67, yield5: 22000, size: "XL", description: "WF Pro WF C869R Ink Pack XL Magenta" },
  { code: "C13T97340N", color: "yellow", family: "WF-C869R", price: 118.67, yield5: 22000, size: "XL", description: "WF Pro WF C869R Ink Pack XL Yellow" },
  { code: "C13T05A10N", color: "black", family: "WF-C87XR", price: 57.86, yield5: 8000, size: "XL", description: "WF C87xR Ink Pack XL Black" },
  { code: "C13T05A20N", color: "cyan", family: "WF-C87XR", price: 130.84, yield5: 20000, size: "XL", description: "WF C87xR Ink Pack XL Cyan" },
  { code: "C13T05A30N", color: "magenta", family: "WF-C87XR", price: 130.84, yield5: 20000, size: "XL", description: "WF C87xR Ink Pack XL Magenta" },
  { code: "C13T05A40N", color: "yellow", family: "WF-C87XR", price: 130.84, yield5: 20000, size: "XL", description: "WF C87xR Ink Pack XL Yellow" },
  { code: "C13T05B14N", color: "black", family: "WF-C879R", price: 196.78, yield5: 40000, size: "XXL", description: "WF C879R Ink Pack XXL Black" },
  { code: "C13T05B24N", color: "cyan", family: "WF-C879R", price: 255.13, yield5: 50000, size: "XXL", description: "WF C879R Ink Pack XXL Cyan" },
  { code: "C13T05B34N", color: "magenta", family: "WF-C879R", price: 255.13, yield5: 50000, size: "XXL", description: "WF C879R Ink Pack XXL Magenta" },
  { code: "C13T05B44N", color: "yellow", family: "WF-C879R", price: 255.13, yield5: 50000, size: "XXL", description: "WF C879R Ink Pack XXL Yellow" },
  { code: "C13T83914N", color: "black", family: "WF-R8590", price: 53.27, yield5: 10000, size: "XL", description: "WF R8590 Ink Pack XL Black" },
  { code: "C13T83924N", color: "cyan", family: "WF-R8590", price: 112.00, yield5: 20000, size: "XL", description: "WF R8590 Ink Pack XL Cyan" },
  { code: "C13T83934N", color: "magenta", family: "WF-R8590", price: 112.00, yield5: 20000, size: "XL", description: "WF R8590 Ink Pack XL Magenta" },
  { code: "C13T83944N", color: "yellow", family: "WF-R8590", price: 112.00, yield5: 20000, size: "XL", description: "WF R8590 Ink Pack XL Yellow" },
];

// ==================== COSTI ASSISTENZA ====================
const TECH_HOURLY_COST = 25;
const INTERVENTION_HOURS = 2;
const TRAVEL_COST = 15;
const TECH_COST_PER_INTERVENTION = (TECH_HOURLY_COST * INTERVENTION_HOURS) + TRAVEL_COST;
const INK_DELIVERY_COST_PER_ORDER = 8;

const estimateInterventionsPerYear = (monthlyVolume: number): number => {
  if (monthlyVolume < 3000) return 1;
  if (monthlyVolume < 8000) return 2;
  if (monthlyVolume < 15000) return 3;
  if (monthlyVolume < 30000) return 4;
  return 5;
};

const estimateAnnualPartsCost = (family: string, monthlyVolume: number): number => {
  const basePartsCost: Record<string, number> = {
    "WF-M5XXX": 40, "WF-C5XXX": 50, "EM-C800R": 60, "EM-C81XX": 120,
    "WF-C87XR": 100, "WF-C879R": 150, "WF-C869R": 130, "WF-M52XX": 45, "WF-R8590": 110,
  };
  const baseCost = basePartsCost[family] || 60;
  const volumeMultiplier = 1 + Math.max(0, (monthlyVolume - 5000) / 10000) * 0.2;
  return Math.round(baseCost * volumeMultiplier);
};

// ==================== INTERFACES ====================
interface CalculationInput {
  clientName: string;
  model: string;
  eppModelId: string;
  eppContractType: EPPContractType;
  monthlyMono: number;
  monthlyColor: number;
  coverageBlack: number;
  coverageCyan: number;
  coverageMagenta: number;
  coverageYellow: number;
  durationMonths: 24 | 36 | 48 | 60 | 72;
  billingType: BillingType;
  paymentTerms: PaymentTerms;
  fee: number;
  cppMonoEpson: number;
  cppColorEpson: number;
  eppMonthlyFee: number;
  // Per Parti + Assistenza: nostro tecnico (true) o Epson (false)
  ourTechnician: boolean;
}

interface CostBreakdown {
  printerCost: number;
  inkCost: number;
  eppCost: number;
  assistanceCost: number;
  partsCost: number;
  coverPlusCost: number;
  deliveryCost: number;
  dllContractFee: number;
  epsonBonus: number;
}

interface ScenarioResult {
  name: string;
  revenue: number;
  cost: number;
  margin: number;
  marginPercent: number;
  risk: "low" | "medium" | "high";
  recommended: boolean;
  breakdown: CostBreakdown;
}

interface SavedSimulation {
  id: string;
  clientName: string;
  date: string;
  model: string;
  durationMonths: number;
  fee: number;
  billingType: BillingType;
  paymentTerms: PaymentTerms;
  results: ScenarioResult[];
  dllInfo: { financedValue: number; coefficient: number; band: string; capitaleNetto: number };
}

// Import and re-export the new simplified calculator
import { SimpleEPPCalculator } from "./calculator/SimpleEPPCalculator";

export function EPPCalculator() {
  // Use the new simplified step-by-step calculator
  return <SimpleEPPCalculator />;
}

// Keep the old calculator as a separate export for backwards compatibility
export function EPPCalculatorLegacy() {
  const isMobile = useIsMobile();
  
  // Hook per gestione multi-banca
  const {
    banks,
    selectedBank,
    selectedBankId,
    selectBank,
    addBank,
    updateBank,
    deleteBank,
    duplicateBank,
    updateBankCoefficients,
    updateBankFees,
    resetBank,
    resetAllBanks
  } = useBanks();
  
  // Ink data con persistenza localStorage
  const [inkData, setInkData] = useState<InkData[]>(() => {
    const saved = localStorage.getItem("epp_ink_data");
    return saved ? JSON.parse(saved) : DEFAULT_INK_DATA;
  });
  
  const [activeTab, setActiveTab] = useState("calculator");
  const [savedSimulations, setSavedSimulations] = useState<SavedSimulation[]>(() => {
    const saved = localStorage.getItem("epp_simulations");
    return saved ? JSON.parse(saved) : [];
  });
  
  // Target margin per calcolo canone consigliato
  const [targetMarginPercent, setTargetMarginPercent] = useState(20);
  
  // EPP Prices customizzabili
  const [eppPrices, setEppPrices] = useState<Record<string, { mono: number; color: number | null; family: string }>>(() => {
    const saved = localStorage.getItem("epp_custom_prices");
    return saved ? JSON.parse(saved) : { ...EPP_STANDARD_PRICES };
  });
  
  // Form per aggiungere nuovo inchiostro
  const [showAddInkForm, setShowAddInkForm] = useState(false);
  const [editingInkIndex, setEditingInkIndex] = useState<number | null>(null);
  const [newInk, setNewInk] = useState<InkData>({
    code: "",
    color: "black",
    family: "",
    price: 0,
    yield5: 0,
    size: "XL",
    description: ""
  });
  
  // Form per aggiungere nuovo modello EPP
  const [showAddEppForm, setShowAddEppForm] = useState(false);
  const [newEppModel, setNewEppModel] = useState({
    model: "",
    mono: 0,
    color: null as number | null,
    family: "",
    isColor: false
  });
  
  // Coefficienti DLL ora gestiti da useBanks hook
  
  const [input, setInput] = useState<CalculationInput>({
    clientName: "",
    model: "",
    eppModelId: "",
    eppContractType: "standard",
    monthlyMono: 5000,
    monthlyColor: 2000,
    coverageBlack: 5,
    coverageCyan: 5,
    coverageMagenta: 5,
    coverageYellow: 5,
    durationMonths: 60,
    billingType: "trimestrale",
    paymentTerms: "aVista",
    fee: 150,
    cppMonoEpson: 0.0035,
    cppColorEpson: 0.035,
    eppMonthlyFee: 0,
    ourTechnician: true,
  });

  // Get selected EPP model from EPP_MODELS
  const selectedEppModel = useMemo(() => {
    return EPP_MODELS.find(m => m.id === input.eppModelId);
  }, [input.eppModelId]);

  // Calculate EPP contract comparison for selected model
  const eppContractComparison = useMemo(() => {
    if (!selectedEppModel) return [];
    return compareEPPContracts(selectedEppModel, input.monthlyMono, input.monthlyColor);
  }, [selectedEppModel, input.monthlyMono, input.monthlyColor]);

  // Find best EPP contract type
  const bestEppContract = useMemo(() => {
    if (eppContractComparison.length === 0) return null;
    return eppContractComparison.reduce((best, current) => {
      if (!current.cost || !best.cost) return best;
      return current.cost.total < best.cost.total ? current : best;
    });
  }, [eppContractComparison]);

  // Update CPP values when model or contract type changes
  const updateEppPricing = (modelId: string, contractType: EPPContractType) => {
    const model = EPP_MODELS.find(m => m.id === modelId);
    if (!model) return;

    let pricing;
    switch (contractType) {
      case "standard":
        pricing = model.standard;
        break;
      case "standard_fixed":
        pricing = model.standardFixed;
        break;
      case "flex":
        pricing = model.flex;
        break;
      case "flex_fixed":
        pricing = model.flexFixed;
        break;
    }

    if (pricing) {
      setInput(prev => ({
        ...prev,
        cppMonoEpson: pricing.costMono,
        cppColorEpson: pricing.costColor || 0,
        eppMonthlyFee: 'monthlyFee' in pricing ? pricing.monthlyFee : 0,
        model: model.model.split(" / ")[0], // Use first model name for legacy compatibility
      }));
    }
  };

  const selectedModel = eppPrices[input.model];
  const isColorModel = selectedModel?.color !== null;

  const totalMonthlyVolume = input.monthlyMono + input.monthlyColor;
  const estimatedInterventions = estimateInterventionsPerYear(totalMonthlyVolume);
  const estimatedPartsCost = selectedModel ? estimateAnnualPartsCost(selectedModel.family, totalMonthlyVolume) : 60;

  const calculateRealYield = (yield5: number, coverage: number): number => {
    if (coverage <= 0) return yield5;
    return yield5 * (5 / coverage);
  };

  const getInkForFamily = (family: string, color: InkData["color"]): InkData | undefined => {
    return inkData.find(ink => ink.family === family && ink.color === color);
  };

  // Calcolo con la banca selezionata
  const dllCalculation = useMemo(() => {
    if (!selectedBank) return null;
    return calculateBankFinancedValue(selectedBank, input.fee, input.durationMonths, input.billingType, input.paymentTerms);
  }, [input.fee, input.durationMonths, input.billingType, input.paymentTerms, selectedBank]);

  // Calcolo per TUTTE le banche disponibili (confronto)
  const allBanksCalculations = useMemo(() => {
    return banks.map(bank => {
      const calc = calculateBankFinancedValue(bank, input.fee, input.durationMonths, input.billingType, input.paymentTerms);
      if (!calc) return null;
      
      const numeroRateBank = input.billingType === "mensile" ? input.durationMonths : Math.floor(input.durationMonths / 3);
      const feePerRate = input.billingType === "mensile" ? bank.fees.mensile.collectionFee : bank.fees.trimestrale.collectionFee;
      const speseIncasso = feePerRate * numeroRateBank;
      const capitaleNettoBank = calc.financedValue - bank.fees.contractFee;
      
      return {
        bank,
        calculation: calc,
        capitaleNetto: capitaleNettoBank,
        speseIncasso,
        speseContratto: bank.fees.contractFee,
        totaleRate: input.fee * numeroRateBank,
        isSelected: bank.id === selectedBankId
      };
    }).filter(Boolean) as Array<{
      bank: typeof banks[0];
      calculation: NonNullable<ReturnType<typeof calculateBankFinancedValue>>;
      capitaleNetto: number;
      speseIncasso: number;
      speseContratto: number;
      totaleRate: number;
      isSelected: boolean;
    }>;
  }, [banks, input.fee, input.durationMonths, input.billingType, input.paymentTerms, selectedBankId]);

  // Trova la banca con il miglior capitale netto
  const bestBank = useMemo(() => {
    if (allBanksCalculations.length === 0) return null;
    return allBanksCalculations.reduce((best, current) => 
      current.capitaleNetto > best.capitaleNetto ? current : best
    );
  }, [allBanksCalculations]);

  const numeroRate = useMemo(() => {
    return input.billingType === "mensile" ? input.durationMonths : Math.floor(input.durationMonths / 3);
  }, [input.billingType, input.durationMonths]);

  const totaleRate = useMemo(() => {
    return input.fee * numeroRate;
  }, [input.fee, numeroRate]);

  const capitaleNetto = useMemo(() => {
    if (!dllCalculation || !selectedBank) return 0;
    return dllCalculation.financedValue - selectedBank.fees.contractFee;
  }, [dllCalculation, selectedBank]);

  const speseIncassoCliente = useMemo(() => {
    if (!selectedBank) return 0;
    const feePerRate = input.billingType === "mensile" ? selectedBank.fees.mensile.collectionFee : selectedBank.fees.trimestrale.collectionFee;
    return feePerRate * numeroRate;
  }, [input.billingType, numeroRate, selectedBank]);

  // ==================== CALCOLI PRINCIPALI ====================
  const results = useMemo((): ScenarioResult[] => {
    if (!input.model || !selectedModel || !dllCalculation) return [];

    const totalMonths = input.durationMonths;
    const totalYears = totalMonths / 12;
    const annualMono = input.monthlyMono * 12;
    const annualColor = input.monthlyColor * 12;
    const totalMono = annualMono * totalYears;
    const totalColor = annualColor * totalYears;
    
    const netCapital = capitaleNetto;
    const printerCost = PRINTER_COSTS[input.model] || 0;
    const dllContractFee = selectedBank?.fees.contractFee || 60;
    
    const family = selectedModel.family;
    const blackInk = getInkForFamily(family, "black");
    const cyanInk = getInkForFamily(family, "cyan");
    const magentaInk = getInkForFamily(family, "magenta");
    const yellowInk = getInkForFamily(family, "yellow");

    let inkCostNonEpp = 0;
    let totalInkUnitsNeeded = 0;

    if (blackInk) {
      const realYield = calculateRealYield(blackInk.yield5, input.coverageBlack);
      const totalCopiesForBlack = totalMono + totalColor;
      const unitsNeeded = Math.ceil(totalCopiesForBlack / realYield);
      totalInkUnitsNeeded += unitsNeeded;
      inkCostNonEpp += unitsNeeded * blackInk.price;
    }

    if (isColorModel && cyanInk && magentaInk && yellowInk) {
      const realYieldCyan = calculateRealYield(cyanInk.yield5, input.coverageCyan);
      const unitsCyan = Math.ceil(totalColor / realYieldCyan);
      totalInkUnitsNeeded += unitsCyan;
      inkCostNonEpp += unitsCyan * cyanInk.price;

      const realYieldMagenta = calculateRealYield(magentaInk.yield5, input.coverageMagenta);
      const unitsMagenta = Math.ceil(totalColor / realYieldMagenta);
      totalInkUnitsNeeded += unitsMagenta;
      inkCostNonEpp += unitsMagenta * magentaInk.price;

      const realYieldYellow = calculateRealYield(yellowInk.yield5, input.coverageYellow);
      const unitsYellow = Math.ceil(totalColor / realYieldYellow);
      totalInkUnitsNeeded += unitsYellow;
      inkCostNonEpp += unitsYellow * yellowInk.price;
    }

    const monthlyInkUnits = totalInkUnitsNeeded / totalMonths;
    const ordersPerMonth = Math.ceil(monthlyInkUnits / 4);
    const inkOrdersPerYear = Math.max(4, ordersPerMonth * 12);
    const deliveryCost = inkOrdersPerYear * INK_DELIVERY_COST_PER_ORDER * totalYears;

    const coverPlusKey = Object.keys(COVERPLUS_PRICES).find(k => family.includes(k)) || family;
    const coverPlusPrices = COVERPLUS_PRICES[coverPlusKey];
    const durationYears = Math.round(totalYears) as 3 | 4 | 5;
    const osseCost = coverPlusPrices 
      ? (durationYears === 3 ? coverPlusPrices.osse3 : durationYears === 4 ? coverPlusPrices.osse4 : coverPlusPrices.osse5)
      : 150;
    const partsCostCoverPlus = coverPlusPrices 
      ? (durationYears === 3 ? coverPlusPrices.parts3 : durationYears === 4 ? coverPlusPrices.parts4 : coverPlusPrices.parts5)
      : 50;

    // Calcolo assistenza con bonus Epson per nostro tecnico
    const totalInterventions = estimatedInterventions * totalYears;
    let assistanceCost = 0;
    let epsonBonus = 0;
    
    if (input.ourTechnician) {
      // Nostro tecnico: paghiamo il costo intervento ma riceviamo bonus €100 da Epson
      assistanceCost = TECH_COST_PER_INTERVENTION * totalInterventions;
      epsonBonus = EPSON_INTERVENTION_BONUS * totalInterventions;
    } else {
      // Epson: intervento incluso, nessun costo e nessun bonus
      assistanceCost = 0;
      epsonBonus = 0;
    }
    
    const partsCost = estimatedPartsCost * totalYears;

    // === SCENARIO 1: EPP ===
    // Costo copie EPP + eventuale fee mensile (per Fixed Fees)
    const eppCopyCost = (input.monthlyMono * input.cppMonoEpson + input.monthlyColor * input.cppColorEpson) * totalMonths;
    const eppMonthlyFeeCost = input.eppMonthlyFee * totalMonths;
    const eppTotalCopyCost = eppCopyCost + eppMonthlyFeeCost;
    
    const eppBreakdown: CostBreakdown = {
      printerCost,
      inkCost: 0,
      eppCost: eppTotalCopyCost,
      assistanceCost: 0,
      partsCost: 0,
      coverPlusCost: 0,
      deliveryCost: 0,
      dllContractFee,
      epsonBonus: 0,
    };
    const eppTotalCost = Object.values(eppBreakdown).reduce((a, b) => a + b, 0);
    const eppMargin = netCapital - eppTotalCost;

    // === SCENARIO 2: Parti + Assistenza ===
    const nonEppBreakdown: CostBreakdown = {
      printerCost,
      inkCost: inkCostNonEpp,
      eppCost: 0,
      assistanceCost,
      partsCost,
      coverPlusCost: osseCost,
      deliveryCost,
      dllContractFee,
      epsonBonus: -epsonBonus, // Bonus entra come ricavo (costo negativo)
    };
    const nonEppTotalCost = Object.values(nonEppBreakdown).reduce((a, b) => a + b, 0);
    const nonEppMargin = netCapital - nonEppTotalCost;

    // === SCENARIO 3: Solo Parti ===
    const partsOnlyBreakdown: CostBreakdown = {
      printerCost,
      inkCost: inkCostNonEpp,
      eppCost: 0,
      assistanceCost: 0,
      partsCost,
      coverPlusCost: partsCostCoverPlus,
      deliveryCost,
      dllContractFee,
      epsonBonus: 0,
    };
    const partsOnlyTotalCost = Object.values(partsOnlyBreakdown).reduce((a, b) => a + b, 0);
    const partsOnlyMargin = netCapital - partsOnlyTotalCost;

    const avgCoverage = (input.coverageBlack + (isColorModel ? (input.coverageCyan + input.coverageMagenta + input.coverageYellow) / 3 : 0)) / (isColorModel ? 2 : 1);
    
    const eppRisk: "low" | "medium" | "high" = "low";
    const nonEppRisk: "low" | "medium" | "high" = avgCoverage > 12 ? "high" : avgCoverage > 8 ? "medium" : "low";
    const partsOnlyRisk: "low" | "medium" | "high" = avgCoverage > 10 ? "high" : avgCoverage > 6 ? "medium" : "low";

    const recommendEpp = avgCoverage > 8 || (eppMargin > 0 && eppMargin >= nonEppMargin * 0.8);
    // Get contract type name for display
    const eppContractInfo = getEPPContractInfo(input.eppContractType);
    const eppDisplayName = eppContractInfo.name;

    return [
      {
        name: eppDisplayName,
        revenue: netCapital,
        cost: eppTotalCost,
        margin: eppMargin,
        marginPercent: netCapital > 0 ? (eppMargin / netCapital) * 100 : 0,
        risk: eppRisk,
        recommended: recommendEpp,
        breakdown: eppBreakdown,
      },
      {
        name: `Parti + Assistenza${input.ourTechnician ? " (Ns. Tecnico)" : " (Epson)"}`,
        revenue: netCapital,
        cost: nonEppTotalCost,
        margin: nonEppMargin,
        marginPercent: netCapital > 0 ? (nonEppMargin / netCapital) * 100 : 0,
        risk: nonEppRisk,
        recommended: !recommendEpp && nonEppMargin > partsOnlyMargin,
        breakdown: nonEppBreakdown,
      },
      {
        name: "Solo Parti",
        revenue: netCapital,
        cost: partsOnlyTotalCost,
        margin: partsOnlyMargin,
        marginPercent: netCapital > 0 ? (partsOnlyMargin / netCapital) * 100 : 0,
        risk: partsOnlyRisk,
        recommended: !recommendEpp && partsOnlyMargin > nonEppMargin,
        breakdown: partsOnlyBreakdown,
      },
    ];
  }, [input, selectedModel, isColorModel, inkData, estimatedInterventions, estimatedPartsCost, dllCalculation, capitaleNetto]);

  const barChartData = useMemo(() => {
    return results.map(result => ({
      name: result.name.length > 15 ? result.name.substring(0, 15) + "..." : result.name,
      "Stampante": Math.round(result.breakdown.printerCost),
      "EPP/Inchiostri": Math.round(result.breakdown.eppCost + result.breakdown.inkCost),
      "Assistenza": Math.round(result.breakdown.assistanceCost),
      "Parti": Math.round(result.breakdown.partsCost),
      "CoverPlus": Math.round(result.breakdown.coverPlusCost),
      "Consegne": Math.round(result.breakdown.deliveryCost),
      "Spese DLL": Math.round(result.breakdown.dllContractFee),
      "Bonus Epson": Math.round(result.breakdown.epsonBonus),
    }));
  }, [results]);

  const recommendedResult = results.find(r => r.recommended);
  const avgCoverage = (input.coverageBlack + (isColorModel ? (input.coverageCyan + input.coverageMagenta + input.coverageYellow) / 3 : 0)) / (isColorModel ? 2 : 1);

  // ==================== CALCOLO CANONI CONSIGLIATI ====================
  const recommendedFees = useMemo(() => {
    if (!input.model || !selectedModel || results.length === 0) return null;

    const recommendations: { scenario: string; fee: number; margin: number; marginPercent: number; totalCosts: number }[] = [];
    
    // Per ogni scenario, calcola il canone necessario per il margine target
    results.forEach(result => {
      const totalCosts = result.cost;
      
      // Calcola canone consigliato per raggiungere il margine target
      const recommended = calculateRecommendedFee(
        targetMarginPercent,
        totalCosts,
        input.durationMonths,
        input.billingType,
        input.paymentTerms
      );
      
      if (recommended) {
        recommendations.push({
          scenario: result.name,
          fee: recommended.fee,
          margin: recommended.margin,
          marginPercent: recommended.marginPercent,
          totalCosts
        });
      }
    });

    return recommendations;
  }, [results, targetMarginPercent, input.durationMonths, input.billingType, input.paymentTerms, input.model, selectedModel]);

  const CHART_COLORS = {
    stampante: "hsl(220, 70%, 50%)",
    eppInk: "hsl(280, 70%, 50%)",
    assistenza: "hsl(30, 80%, 50%)",
    parti: "hsl(180, 60%, 45%)",
    coverplus: "hsl(140, 60%, 45%)",
    consegne: "hsl(50, 80%, 50%)",
    dll: "hsl(0, 0%, 50%)",
    bonus: "hsl(120, 70%, 40%)",
  };

  const handleBillingTypeChange = (value: BillingType) => {
    setInput(prev => ({
      ...prev,
      billingType: value,
      paymentTerms: "aVista",
      fee: value === "mensile" ? 50 : 150,
    }));
  };

  // Salva simulazione
  const handleSaveSimulation = () => {
    if (!input.clientName.trim()) {
      toast.error("Inserisci la ragione sociale del cliente");
      return;
    }
    if (!input.model || !dllCalculation || results.length === 0) {
      toast.error("Completa il calcolo prima di salvare");
      return;
    }

    const simulation: SavedSimulation = {
      id: crypto.randomUUID(),
      clientName: input.clientName.trim(),
      date: new Date().toISOString(),
      model: input.model,
      durationMonths: input.durationMonths,
      fee: input.fee,
      billingType: input.billingType,
      paymentTerms: input.paymentTerms,
      results: results,
      dllInfo: {
        financedValue: dllCalculation.financedValue,
        coefficient: dllCalculation.coefficient,
        band: dllCalculation.band,
        capitaleNetto: capitaleNetto,
      },
    };

    const updated = [simulation, ...savedSimulations];
    setSavedSimulations(updated);
    localStorage.setItem("epp_simulations", JSON.stringify(updated));
    toast.success("Simulazione salvata");
  };

  const handleDeleteSimulation = (id: string) => {
    const updated = savedSimulations.filter(s => s.id !== id);
    setSavedSimulations(updated);
    localStorage.setItem("epp_simulations", JSON.stringify(updated));
    toast.success("Simulazione eliminata");
  };

  // Gestione prezzi EPP
  const handleEppPriceChange = (model: string, field: "mono" | "color", value: number) => {
    setEppPrices(prev => ({
      ...prev,
      [model]: {
        ...prev[model],
        [field]: value
      }
    }));
  };

  const handleSaveEppPrices = () => {
    localStorage.setItem("epp_custom_prices", JSON.stringify(eppPrices));
    toast.success("Prezzi EPP salvati");
  };

  const handleResetEppPrices = () => {
    setEppPrices({ ...EPP_STANDARD_PRICES });
    localStorage.removeItem("epp_custom_prices");
    toast.success("Prezzi EPP ripristinati ai valori standard");
  };

  // ==================== GESTIONE NUOVI MODELLI EPP ====================
  const handleAddEppModel = () => {
    if (!newEppModel.model.trim() || !newEppModel.family.trim()) {
      toast.error("Inserisci modello e famiglia");
      return;
    }
    if (eppPrices[newEppModel.model]) {
      toast.error("Modello già esistente");
      return;
    }
    
    const updated = {
      ...eppPrices,
      [newEppModel.model]: {
        mono: newEppModel.mono,
        color: newEppModel.isColor ? newEppModel.color : null,
        family: newEppModel.family
      }
    };
    setEppPrices(updated);
    localStorage.setItem("epp_custom_prices", JSON.stringify(updated));
    setNewEppModel({ model: "", mono: 0, color: null, family: "", isColor: false });
    setShowAddEppForm(false);
    toast.success("Modello EPP aggiunto");
  };

  const handleDeleteEppModel = (model: string) => {
    const updated = { ...eppPrices };
    delete updated[model];
    setEppPrices(updated);
    localStorage.setItem("epp_custom_prices", JSON.stringify(updated));
    toast.success("Modello eliminato");
  };

  // ==================== GESTIONE INCHIOSTRI ====================
  const handleSaveInkData = () => {
    localStorage.setItem("epp_ink_data", JSON.stringify(inkData));
    toast.success("Database inchiostri salvato");
  };

  const handleResetInkData = () => {
    setInkData([...DEFAULT_INK_DATA]);
    localStorage.removeItem("epp_ink_data");
    toast.success("Database inchiostri ripristinato");
  };

  const handleAddInk = () => {
    if (!newInk.code.trim() || !newInk.family.trim() || newInk.price <= 0 || newInk.yield5 <= 0) {
      toast.error("Compila tutti i campi obbligatori");
      return;
    }
    
    if (editingInkIndex !== null) {
      // Modifica esistente
      const updated = [...inkData];
      updated[editingInkIndex] = { ...newInk };
      setInkData(updated);
      localStorage.setItem("epp_ink_data", JSON.stringify(updated));
      setEditingInkIndex(null);
      toast.success("Inchiostro modificato");
    } else {
      // Nuovo inchiostro
      const updated = [...inkData, { ...newInk }];
      setInkData(updated);
      localStorage.setItem("epp_ink_data", JSON.stringify(updated));
      toast.success("Inchiostro aggiunto");
    }
    
    setNewInk({ code: "", color: "black", family: "", price: 0, yield5: 0, size: "XL", description: "" });
    setShowAddInkForm(false);
  };

  const handleEditInk = (index: number) => {
    setNewInk({ ...inkData[index] });
    setEditingInkIndex(index);
    setShowAddInkForm(true);
  };

  const handleDeleteInk = (index: number) => {
    const updated = inkData.filter((_, i) => i !== index);
    setInkData(updated);
    localStorage.setItem("epp_ink_data", JSON.stringify(updated));
    toast.success("Inchiostro eliminato");
  };

  const handleCancelInkForm = () => {
    setNewInk({ code: "", color: "black", family: "", price: 0, yield5: 0, size: "XL", description: "" });
    setEditingInkIndex(null);
    setShowAddInkForm(false);
  };

  // Gestione coefficienti DLL ora delegata a BankManager via useBanks hook

  // Calcolo coefficienti ora delegato al hook useBanks e calculateBankFinancedValue

  // ==================== PDF COLORS ====================
  const PDF_COLORS = {
    primary: { r: 37, g: 99, b: 235 }, // blue-600
    primaryLight: { r: 219, g: 234, b: 254 }, // blue-100
    success: { r: 22, g: 163, b: 74 }, // green-600
    successLight: { r: 220, g: 252, b: 231 }, // green-100
    warning: { r: 217, g: 119, b: 6 }, // amber-600
    warningLight: { r: 254, g: 243, b: 199 }, // amber-100
    danger: { r: 220, g: 38, b: 38 }, // red-600
    dangerLight: { r: 254, g: 226, b: 226 }, // red-100
    muted: { r: 107, g: 114, b: 128 }, // gray-500
    mutedLight: { r: 243, g: 244, b: 246 }, // gray-100
    dark: { r: 31, g: 41, b: 55 }, // gray-800
    white: { r: 255, g: 255, b: 255 },
    chartStampante: { r: 59, g: 130, b: 246 }, // blue
    chartEpp: { r: 147, g: 51, b: 234 }, // purple
    chartAssistenza: { r: 249, g: 115, b: 22 }, // orange
    chartParti: { r: 20, g: 184, b: 166 }, // teal
    chartCoverplus: { r: 34, g: 197, b: 94 }, // green
    chartConsegne: { r: 234, g: 179, b: 8 }, // yellow
    chartDll: { r: 107, g: 114, b: 128 }, // gray
  };

  // Helper: Draw rounded rectangle
  const drawRoundedRect = (
    doc: jsPDF, 
    x: number, 
    y: number, 
    width: number, 
    height: number, 
    radius: number,
    fillColor?: { r: number; g: number; b: number },
    strokeColor?: { r: number; g: number; b: number }
  ) => {
    if (fillColor) {
      doc.setFillColor(fillColor.r, fillColor.g, fillColor.b);
    }
    if (strokeColor) {
      doc.setDrawColor(strokeColor.r, strokeColor.g, strokeColor.b);
    }
    doc.roundedRect(x, y, width, height, radius, radius, fillColor && strokeColor ? "FD" : fillColor ? "F" : "S");
  };

  // Helper: Draw card with shadow effect
  const drawCard = (
    doc: jsPDF,
    x: number,
    y: number,
    width: number,
    height: number,
    borderColor?: { r: number; g: number; b: number }
  ) => {
    // Shadow
    doc.setFillColor(200, 200, 200);
    doc.roundedRect(x + 1, y + 1, width, height, 3, 3, "F");
    // Card background
    drawRoundedRect(doc, x, y, width, height, 3, PDF_COLORS.white, borderColor || PDF_COLORS.mutedLight);
  };

  // Helper: Draw section header
  const drawSectionHeader = (doc: jsPDF, title: string, x: number, y: number, icon?: string) => {
    doc.setFillColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.roundedRect(x, y, 4, 16, 2, 2, "F");
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
    doc.text(`${icon || ''} ${title}`.trim(), x + 8, y + 11);
  };

  // Export PDF
  const generatePDF = (simulation?: SavedSimulation) => {
    const data = simulation || {
      clientName: input.clientName || "Cliente",
      date: new Date().toISOString(),
      model: input.model,
      durationMonths: input.durationMonths,
      fee: input.fee,
      billingType: input.billingType,
      paymentTerms: input.paymentTerms,
      results: results,
      dllInfo: dllCalculation ? {
        financedValue: dllCalculation.financedValue,
        coefficient: dllCalculation.coefficient,
        band: dllCalculation.band,
        capitaleNetto: capitaleNetto,
      } : null,
    };

    if (!data.dllInfo || data.results.length === 0) {
      toast.error("Completa il calcolo prima di esportare");
      return;
    }

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    let y = margin;

    // ==================== HEADER ====================
    // Header background
    doc.setFillColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.rect(0, 0, pageWidth, 45, "F");
    
    // Title
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("📊 Calcolo EPP", margin, 22);
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text("Analisi Margini e Confronto Scenari", margin, 33);
    
    // Date badge
    const dateStr = format(new Date(data.date), "dd/MM/yyyy HH:mm", { locale: it });
    doc.setFontSize(9);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageWidth - margin - 45, 12, 45, 18, 3, 3, "F");
    doc.setTextColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.text(dateStr, pageWidth - margin - 40, 23);
    
    y = 55;

    // ==================== CLIENT & MODEL INFO ====================
    drawCard(doc, margin, y, pageWidth - margin * 2, 32);
    
    doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("🏢 Cliente:", margin + 5, y + 12);
    doc.setFont("helvetica", "normal");
    doc.text(data.clientName, margin + 30, y + 12);
    
    doc.setFont("helvetica", "bold");
    doc.text("🖨️ Modello:", margin + 5, y + 24);
    doc.setFont("helvetica", "normal");
    doc.text(data.model || "-", margin + 32, y + 24);
    
    // Right side info
    doc.setFont("helvetica", "bold");
    doc.text("📅 Durata:", pageWidth / 2 + 10, y + 12);
    doc.setFont("helvetica", "normal");
    doc.text(`${data.durationMonths} mesi`, pageWidth / 2 + 35, y + 12);
    
    const billingLabel = data.billingType === "mensile" ? "Mensile" : "Trimestrale";
    doc.setFont("helvetica", "bold");
    doc.text("💳 Fatturazione:", pageWidth / 2 + 10, y + 24);
    doc.setFont("helvetica", "normal");
    doc.text(billingLabel, pageWidth / 2 + 48, y + 24);
    
    y += 42;

    // ==================== DLL FINANCING CARD ====================
    drawCard(doc, margin, y, (pageWidth - margin * 2) / 2 - 5, 60, PDF_COLORS.primary);
    
    drawSectionHeader(doc, "Finanziamento DLL", margin + 5, y + 5);
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    
    const dllX = margin + 8;
    let dllY = y + 26;
    
    doc.text("Canone + IVA:", dllX, dllY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.text(`€${data.fee.toFixed(2)}`, dllX + 25, dllY);
    
    dllY += 8;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text("Coefficiente:", dllX, dllY);
    doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
    doc.text(`${data.dllInfo.coefficient.toFixed(3)}%`, dllX + 30, dllY);
    
    dllY += 8;
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text("Valore Fin.:", dllX, dllY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
    doc.text(`€${data.dllInfo.financedValue.toFixed(2)}`, dllX + 28, dllY);
    
    dllY += 8;
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.setFont("helvetica", "normal");
    doc.text("Capitale Netto:", dllX, dllY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.success.r, PDF_COLORS.success.g, PDF_COLORS.success.b);
    doc.text(`€${data.dllInfo.capitaleNetto.toFixed(2)}`, dllX + 35, dllY);

    // ==================== BEST SCENARIO CARD ====================
    const bestResult = data.results.find(r => r.recommended) || data.results[0];
    const bestCardColor = bestResult.margin > 0 ? PDF_COLORS.success : PDF_COLORS.danger;
    drawCard(doc, pageWidth / 2 + 5, y, (pageWidth - margin * 2) / 2 - 5, 60, bestCardColor);
    
    drawSectionHeader(doc, "Scenario Consigliato", pageWidth / 2 + 10, y + 5);
    
    const bestX = pageWidth / 2 + 13;
    let bestY = y + 26;
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
    doc.text(bestResult.name, bestX, bestY);
    
    bestY += 10;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text("Margine:", bestX, bestY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    if (bestResult.margin > 0) {
      doc.setTextColor(PDF_COLORS.success.r, PDF_COLORS.success.g, PDF_COLORS.success.b);
    } else {
      doc.setTextColor(PDF_COLORS.danger.r, PDF_COLORS.danger.g, PDF_COLORS.danger.b);
    }
    doc.text(`${bestResult.margin > 0 ? "+" : ""}€${bestResult.margin.toFixed(0)}`, bestX + 20, bestY);
    
    bestY += 8;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text(`(${bestResult.marginPercent.toFixed(1)}% del capitale netto)`, bestX, bestY);
    
    // Risk badge
    const riskLabel = bestResult.risk === "low" ? "🟢 Basso" : bestResult.risk === "medium" ? "🟠 Medio" : "🔴 Alto";
    const riskColor = bestResult.risk === "low" ? PDF_COLORS.successLight : bestResult.risk === "medium" ? PDF_COLORS.warningLight : PDF_COLORS.dangerLight;
    const riskTextColor = bestResult.risk === "low" ? PDF_COLORS.success : bestResult.risk === "medium" ? PDF_COLORS.warning : PDF_COLORS.danger;
    
    bestY += 8;
    doc.setFillColor(riskColor.r, riskColor.g, riskColor.b);
    doc.roundedRect(bestX, bestY - 4, 30, 8, 2, 2, "F");
    doc.setFontSize(7);
    doc.setTextColor(riskTextColor.r, riskTextColor.g, riskTextColor.b);
    doc.text(riskLabel, bestX + 3, bestY + 1);
    
    y += 70;

    // ==================== SCENARIOS COMPARISON TABLE ====================
    drawSectionHeader(doc, "Confronto Scenari", margin, y);
    y += 22;

    // Table header
    const tableX = margin;
    const tableWidth = pageWidth - margin * 2;
    const colWidths = [55, 35, 35, 35, 30];
    const colPositions = [
      tableX,
      tableX + colWidths[0],
      tableX + colWidths[0] + colWidths[1],
      tableX + colWidths[0] + colWidths[1] + colWidths[2],
      tableX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3],
    ];
    
    // Header row
    doc.setFillColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.roundedRect(tableX, y, tableWidth, 10, 2, 2, "F");
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("Scenario", colPositions[0] + 3, y + 7);
    doc.text("Capitale", colPositions[1] + 3, y + 7);
    doc.text("Costi", colPositions[2] + 3, y + 7);
    doc.text("Margine", colPositions[3] + 3, y + 7);
    doc.text("Rischio", colPositions[4] + 3, y + 7);
    
    y += 12;

    // Table rows
    data.results.forEach((result, idx) => {
      const isRecommended = result.recommended;
      const rowBg = idx % 2 === 0 ? PDF_COLORS.mutedLight : PDF_COLORS.white;
      
      if (isRecommended) {
        doc.setFillColor(PDF_COLORS.primaryLight.r, PDF_COLORS.primaryLight.g, PDF_COLORS.primaryLight.b);
      } else {
        doc.setFillColor(rowBg.r, rowBg.g, rowBg.b);
      }
      doc.rect(tableX, y, tableWidth, 10, "F");
      
      doc.setFontSize(9);
      doc.setFont("helvetica", isRecommended ? "bold" : "normal");
      doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
      doc.text(result.name.substring(0, 22), colPositions[0] + 3, y + 7);
      
      doc.setFont("helvetica", "normal");
      doc.text(`€${result.revenue.toFixed(0)}`, colPositions[1] + 3, y + 7);
      doc.text(`€${result.cost.toFixed(0)}`, colPositions[2] + 3, y + 7);
      
      // Margin with color
      if (result.margin > 0) {
        doc.setTextColor(PDF_COLORS.success.r, PDF_COLORS.success.g, PDF_COLORS.success.b);
      } else {
        doc.setTextColor(PDF_COLORS.danger.r, PDF_COLORS.danger.g, PDF_COLORS.danger.b);
      }
      doc.setFont("helvetica", "bold");
      doc.text(`${result.margin > 0 ? "+" : ""}€${result.margin.toFixed(0)}`, colPositions[3] + 3, y + 7);
      
      // Risk badge
      const riskL = result.risk === "low" ? "🟢" : result.risk === "medium" ? "🟠" : "🔴";
      doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
      doc.setFont("helvetica", "normal");
      doc.text(riskL, colPositions[4] + 10, y + 7);
      
      y += 10;
    });
    
    y += 10;

    // ==================== COST BREAKDOWN SECTION ====================
    drawSectionHeader(doc, "Dettaglio Costi", margin, y);
    y += 22;

    // Cost breakdown table
    const costColWidth = (tableWidth - 60) / data.results.length;
    const costLabels = [
      { label: "🖨️ Stampante", key: "printerCost" },
      { label: "📄 EPP Copie", key: "eppCost" },
      { label: "🖋️ Inchiostri", key: "inkCost" },
      { label: "🔧 Assistenza", key: "assistanceCost" },
      { label: "⚙️ Parti", key: "partsCost" },
      { label: "🛡️ CoverPlus", key: "coverPlusCost" },
      { label: "🚚 Consegne", key: "deliveryCost" },
      { label: "📋 Spese DLL", key: "dllContractFee" },
      { label: "🎁 Bonus Epson", key: "epsonBonus" },
    ];
    
    // Header
    doc.setFillColor(PDF_COLORS.mutedLight.r, PDF_COLORS.mutedLight.g, PDF_COLORS.mutedLight.b);
    doc.rect(tableX, y, tableWidth, 8, "F");
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text("Voce di costo", tableX + 3, y + 5);
    
    data.results.forEach((r, i) => {
      doc.text(r.name.substring(0, 12), tableX + 60 + i * costColWidth, y + 5);
    });
    y += 10;
    
    // Cost rows
    costLabels.forEach((cost, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(PDF_COLORS.white.r, PDF_COLORS.white.g, PDF_COLORS.white.b);
      } else {
        doc.setFillColor(250, 250, 250);
      }
      doc.rect(tableX, y, tableWidth, 7, "F");
      
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
      doc.text(cost.label, tableX + 3, y + 5);
      
      data.results.forEach((r, i) => {
        const val = r.breakdown[cost.key as keyof CostBreakdown];
        if (cost.key === "epsonBonus" && val < 0) {
          doc.setTextColor(PDF_COLORS.success.r, PDF_COLORS.success.g, PDF_COLORS.success.b);
          doc.text(`-€${Math.abs(val).toFixed(0)}`, tableX + 60 + i * costColWidth, y + 5);
        } else if (val !== 0) {
          doc.setTextColor(PDF_COLORS.dark.r, PDF_COLORS.dark.g, PDF_COLORS.dark.b);
          doc.text(`€${val.toFixed(0)}`, tableX + 60 + i * costColWidth, y + 5);
        } else {
          doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
          doc.text("-", tableX + 60 + i * costColWidth, y + 5);
        }
      });
      y += 7;
    });
    
    // Totals row
    doc.setFillColor(PDF_COLORS.primary.r, PDF_COLORS.primary.g, PDF_COLORS.primary.b);
    doc.rect(tableX, y, tableWidth, 8, "F");
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("TOTALE COSTI", tableX + 3, y + 5);
    data.results.forEach((r, i) => {
      doc.text(`€${r.cost.toFixed(0)}`, tableX + 60 + i * costColWidth, y + 5);
    });
    y += 8;
    
    // Margin row
    doc.setFillColor(PDF_COLORS.successLight.r, PDF_COLORS.successLight.g, PDF_COLORS.successLight.b);
    doc.rect(tableX, y, tableWidth, 8, "F");
    
    doc.setTextColor(PDF_COLORS.success.r, PDF_COLORS.success.g, PDF_COLORS.success.b);
    doc.text("MARGINE", tableX + 3, y + 5);
    data.results.forEach((r, i) => {
      const marginColor = r.margin > 0 ? PDF_COLORS.success : PDF_COLORS.danger;
      doc.setTextColor(marginColor.r, marginColor.g, marginColor.b);
      doc.text(`${r.margin > 0 ? "+" : ""}€${r.margin.toFixed(0)}`, tableX + 60 + i * costColWidth, y + 5);
    });

    // ==================== FOOTER ====================
    doc.setFillColor(PDF_COLORS.mutedLight.r, PDF_COLORS.mutedLight.g, PDF_COLORS.mutedLight.b);
    doc.rect(0, pageHeight - 15, pageWidth, 15, "F");
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(PDF_COLORS.muted.r, PDF_COLORS.muted.g, PDF_COLORS.muted.b);
    doc.text("📊 Calcolo EPP - Documento generato automaticamente", margin, pageHeight - 6);
    doc.text(format(new Date(), "dd/MM/yyyy HH:mm", { locale: it }), pageWidth - margin - 30, pageHeight - 6);

    const fileName = `EPP_${data.clientName.replace(/\s+/g, "_")}_${format(new Date(data.date), "yyyy-MM-dd")}.pdf`;
    doc.save(fileName);
    toast.success("PDF esportato");
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const lines = content.split("\n").filter(l => l.trim());
        const newInkData: InkData[] = [];

        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(/[,;\t]/);
          if (cols.length >= 5) {
            newInkData.push({
              code: cols[0].trim(),
              color: cols[1].trim().toLowerCase() as InkData["color"],
              family: cols[2].trim(),
              price: parseFloat(cols[3].replace(",", ".").replace("€", "")),
              yield5: parseInt(cols[4].replace(/\D/g, "")),
              size: (cols[5]?.trim() as "L" | "XL" | "XXL") || "XL",
              description: cols[6]?.trim() || `${cols[0].trim()} - ${cols[2].trim()}`,
            });
          }
        }

        if (newInkData.length > 0) {
          setInkData(prev => [...prev, ...newInkData]);
          toast.success(`Importati ${newInkData.length} inchiostri`);
        } else {
          toast.error("Nessun dato valido trovato nel file");
        }
      } catch {
        toast.error("Errore durante l'importazione del file");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="calculator" className="gap-2">
            <Calculator className="h-4 w-4" />
            {!isMobile && "Calcolatore"}
          </TabsTrigger>
          <TabsTrigger value="eppprices" className="gap-2">
            <Percent className="h-4 w-4" />
            {!isMobile && "CPP EPP"}
          </TabsTrigger>
          <TabsTrigger value="coefficients" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            {!isMobile && "Coefficienti"}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="h-4 w-4" />
            {!isMobile && "Storico"}
            {savedSimulations.length > 0 && (
              <Badge variant="secondary" className="ml-1 text-xs">{savedSimulations.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="inkdata" className="gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            {!isMobile && "Inchiostri"}
          </TabsTrigger>
          <TabsTrigger value="help" className="gap-2">
            <HelpCircle className="h-4 w-4" />
            {!isMobile && "Guida"}
          </TabsTrigger>
        </TabsList>

        {/* CALCULATOR TAB */}
        <TabsContent value="calculator" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Input Form */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Parametri
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Cliente */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Ragione Sociale Cliente
                  </Label>
                  <Input
                    value={input.clientName}
                    onChange={(e) => setInput(prev => ({ ...prev, clientName: e.target.value }))}
                    placeholder="es. Azienda S.r.l."
                  />
                </div>

                <Separator />

                {/* Machine Model - EPP FY25 */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    🖨️ Modello Stampante
                    <Badge variant="outline" className="text-xs">EPP FY25</Badge>
                  </Label>
                  <Select 
                    value={input.eppModelId} 
                    onValueChange={(v) => {
                      setInput(prev => ({ ...prev, eppModelId: v }));
                      updateEppPricing(v, input.eppContractType);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona modello" />
                    </SelectTrigger>
                    <SelectContent>
                      {EPP_MODELS.map(model => (
                        <SelectItem key={model.id} value={model.id}>
                          {model.model} {model.category === "mono" ? "(Mono)" : "(Colore)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {input.model && PRINTER_COSTS[input.model] && (
                    <div className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm mt-2">
                      <span className="text-muted-foreground">Costo stampante:</span>
                      <span className="font-semibold">€{PRINTER_COSTS[input.model].toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* EPP Contract Type */}
                {selectedEppModel && (
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      📋 Tipo Contratto EPP
                      {bestEppContract && bestEppContract.type === input.eppContractType && (
                        <Badge variant="default" className="text-xs bg-green-600">Consigliato</Badge>
                      )}
                    </Label>
                    <Select 
                      value={input.eppContractType} 
                      onValueChange={(v) => {
                        const newType = v as EPPContractType;
                        setInput(prev => ({ ...prev, eppContractType: newType }));
                        updateEppPricing(input.eppModelId, newType);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedEppModel.standard && (
                          <SelectItem value="standard">
                            EPP Standard - Consumabile + Garanzia
                          </SelectItem>
                        )}
                        {selectedEppModel.standardFixed && (
                          <SelectItem value="standard_fixed">
                            EPP Standard Fixed - Con Fee Mensile
                          </SelectItem>
                        )}
                        {selectedEppModel.flex && (
                          <SelectItem value="flex">
                            EPP Flex - Solo Consumabile
                          </SelectItem>
                        )}
                        {selectedEppModel.flexFixed && (
                          <SelectItem value="flex_fixed">
                            EPP Flex Fixed - Con Fee Mensile
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    
                    {/* EPP Contract Comparison */}
                    {eppContractComparison.length > 1 && (
                      <div className="mt-3 space-y-2">
                        <Label className="text-xs text-muted-foreground">Confronto Contratti EPP (costo mensile)</Label>
                        <div className="grid gap-2">
                          {eppContractComparison.map(({ type, cost }) => {
                            if (!cost) return null;
                            const info = getEPPContractInfo(type);
                            const isBest = bestEppContract?.type === type;
                            const isSelected = input.eppContractType === type;
                            
                            return (
                              <div 
                                key={type}
                                className={`p-2 rounded border cursor-pointer transition-colors ${
                                  isSelected 
                                    ? "border-primary bg-primary/10" 
                                    : isBest 
                                      ? "border-green-500/50 bg-green-500/5 hover:bg-green-500/10" 
                                      : "border-border hover:bg-muted/50"
                                }`}
                                onClick={() => {
                                  setInput(prev => ({ ...prev, eppContractType: type }));
                                  updateEppPricing(input.eppModelId, type);
                                }}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium">{info.name}</span>
                                    {isBest && <Badge className="text-[10px] h-4 px-1 bg-green-600">Migliore</Badge>}
                                  </div>
                                  <span className={`font-bold text-sm ${isBest ? "text-green-600" : ""}`}>
                                    €{cost.total.toFixed(2)}/mese
                                  </span>
                                </div>
                                <div className="text-[10px] text-muted-foreground mt-1 flex gap-2">
                                  <span>CPP M: €{cost.costMono.toFixed(2)}</span>
                                  {cost.costColor > 0 && <span>CPP C: €{cost.costColor.toFixed(2)}</span>}
                                  {cost.monthlyFee > 0 && <span>Fee: €{cost.monthlyFee}</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <Separator />

                {/* Contract Duration & Billing */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 flex-wrap">
                    📋 Contratto DLL
                    <Badge variant="outline" className="text-xs font-normal">De Lage Landen</Badge>
                  </Label>
                  
                  <div>
                    <Label className="text-xs text-muted-foreground">Durata</Label>
                    <Select 
                      value={input.durationMonths.toString()} 
                      onValueChange={(v) => setInput(prev => ({ ...prev, durationMonths: parseInt(v) as 24 | 36 | 48 | 60 | 72 }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="24">24 mesi</SelectItem>
                        <SelectItem value="36">36 mesi</SelectItem>
                        <SelectItem value="48">48 mesi</SelectItem>
                        <SelectItem value="60">60 mesi</SelectItem>
                        <SelectItem value="72">72 mesi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Fatturazione</Label>
                      <Select 
                        value={input.billingType} 
                        onValueChange={(v) => handleBillingTypeChange(v as BillingType)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mensile">Mensile (€3/rata)</SelectItem>
                          <SelectItem value="trimestrale">Trimestrale (€4/rata)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Pagamento</Label>
                      <Select 
                        value={input.paymentTerms} 
                        onValueChange={(v) => setInput(prev => ({ ...prev, paymentTerms: v as PaymentTerms }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="aVista">A vista</SelectItem>
                          <SelectItem value="30gg">30 giorni</SelectItem>
                          {input.billingType === "trimestrale" && (
                            <>
                              <SelectItem value="60gg">60 giorni</SelectItem>
                              <SelectItem value="90gg">90 giorni</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Canone */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    💰 Canone {input.billingType === "mensile" ? "Mensile" : "Trimestrale"}
                    <Badge variant="default" className="text-xs font-normal bg-green-600">INPUT</Badge>
                  </Label>
                  <Input
                    type="number"
                    value={input.fee}
                    onChange={(e) => setInput(prev => ({ ...prev, fee: parseFloat(e.target.value) || 0 }))}
                    placeholder={input.billingType === "mensile" ? "es. 50" : "es. 150"}
                    className="text-lg font-semibold"
                  />
                  <div className="p-2 bg-muted/50 rounded text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Numero rate:</span>
                      <span className="font-medium">{numeroRate} rate {input.billingType === "mensile" ? "mensili" : "trimestrali"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Totale dal cliente:</span>
                      <span className="font-semibold">€{totaleRate.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* DLL Calculation Summary */}
                {dllCalculation && selectedBank && (
                  <Card className="border-blue-500/30 bg-blue-500/5">
                    <CardHeader className="py-3 px-4">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Banknote className="h-4 w-4 text-blue-600" />
                        Riepilogo {selectedBank.shortName}
                        <span 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: selectedBank.color || '#0066cc' }}
                        />
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="py-2 px-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Banca:</span>
                        <span className="font-medium">{selectedBank.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Coefficiente:</span>
                        <span className="font-semibold text-blue-600">{dllCalculation.coefficient.toFixed(3)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Fascia importo:</span>
                        <span className="font-medium text-xs">{dllCalculation.band}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Valore Finanziato:</span>
                        <span className="font-bold text-blue-700">€{dllCalculation.financedValue.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Formula: (€{input.fee} / {dllCalculation.coefficient.toFixed(3)}%) × 100</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Spese copia conforme:</span>
                        <span className="font-medium text-red-600">-€{selectedBank.fees.contractFee}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>Capitale Netto:</span>
                        <span className="text-green-600">€{capitaleNetto.toFixed(2)}</span>
                      </div>
                      <Separator className="my-1" />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Spese incasso (cliente):</span>
                        <span>€{speseIncassoCliente} ({numeroRate} × €{input.billingType === "mensile" ? selectedBank.fees.mensile.collectionFee : selectedBank.fees.trimestrale.collectionFee})</span>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Confronto Banche */}
                {allBanksCalculations.length > 1 && (
                  <Card className="border-purple-500/30 bg-purple-500/5">
                    <CardHeader className="py-3 px-4">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Landmark className="h-4 w-4 text-purple-600" />
                        Confronto Banche ({allBanksCalculations.length})
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Simulazione per tutte le banche configurate
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="py-2 px-4 space-y-2">
                      {allBanksCalculations
                        .sort((a, b) => b.capitaleNetto - a.capitaleNetto)
                        .map((bankCalc, idx) => {
                          const isBest = bestBank && bankCalc.bank.id === bestBank.bank.id;
                          const diffFromBest = bestBank ? bankCalc.capitaleNetto - bestBank.capitaleNetto : 0;
                          
                          return (
                            <div 
                              key={bankCalc.bank.id}
                              className={`p-2 rounded border transition-colors cursor-pointer ${
                                bankCalc.isSelected 
                                  ? "border-primary bg-primary/10" 
                                  : isBest 
                                    ? "border-green-500/50 bg-green-500/5" 
                                    : "border-border bg-background hover:bg-muted/50"
                              }`}
                              onClick={() => selectBank(bankCalc.bank.id)}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                  <span 
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: bankCalc.bank.color || '#6b7280' }}
                                  />
                                  <span className="font-medium text-sm">{bankCalc.bank.shortName}</span>
                                  {isBest && (
                                    <Badge variant="default" className="text-[10px] h-4 px-1 bg-green-600">
                                      Migliore
                                    </Badge>
                                  )}
                                  {bankCalc.isSelected && (
                                    <Badge variant="outline" className="text-[10px] h-4 px-1">
                                      Selezionata
                                    </Badge>
                                  )}
                                </div>
                                <span className="font-bold text-green-600 text-sm">
                                  €{bankCalc.capitaleNetto.toFixed(0)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Coeff: {bankCalc.calculation.coefficient.toFixed(3)}%</span>
                                <span>Val.fin: €{bankCalc.calculation.financedValue.toFixed(0)}</span>
                                {!isBest && diffFromBest !== 0 && (
                                  <span className="text-red-500">
                                    {diffFromBest.toFixed(0)}€
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded mt-2">
                        💡 Clicca su una banca per selezionarla nel calcolo
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Canone Consigliato */}
                {recommendedFees && recommendedFees.length > 0 && (
                  <Card className="border-green-500/30 bg-green-500/5">
                    <CardHeader className="py-3 px-4">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-green-600" />
                        Canone Consigliato
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Per ottenere un margine del {targetMarginPercent}%
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="py-2 px-4 space-y-3 text-sm">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Margine Obiettivo</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min={0}
                            max={80}
                            value={targetMarginPercent}
                            onChange={(e) => setTargetMarginPercent(Math.min(80, Math.max(0, parseInt(e.target.value) || 0)))}
                            className="w-20 h-8"
                          />
                          <span className="text-muted-foreground">%</span>
                        </div>
                      </div>
                      
                      <Separator />
                      
                      <div className="space-y-2">
                        {recommendedFees.map((rec, idx) => (
                          <div key={idx} className="p-2 rounded bg-background border">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs text-muted-foreground truncate flex-1">{rec.scenario}</span>
                              <Button 
                                variant="outline" 
                                size="sm"
                                className="text-xs h-6 px-2"
                                onClick={() => setInput(prev => ({ ...prev, fee: rec.fee }))}
                              >
                                Usa
                              </Button>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-green-600">
                                €{rec.fee.toLocaleString()}
                                <span className="text-xs font-normal text-muted-foreground ml-1">
                                  /{input.billingType === "mensile" ? "mese" : "trim"}
                                </span>
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              Costi: €{rec.totalCosts.toFixed(0)} → Margine: €{rec.margin.toFixed(0)} ({rec.marginPercent.toFixed(1)}%)
                            </div>
                          </div>
                        ))}
                      </div>
                      
                      <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                        💡 Clicca "Usa" per applicare il canone al calcolo
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Separator />

                {/* Volumes */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    📊 Volumi Mensili Stimati
                    <Badge variant="secondary" className="text-xs font-normal">Solo costo</Badge>
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Mono</Label>
                      <Input
                        type="number"
                        value={input.monthlyMono}
                        onChange={(e) => setInput(prev => ({ ...prev, monthlyMono: parseInt(e.target.value) || 0 }))}
                      />
                    </div>
                    {isColorModel && (
                      <div>
                        <Label className="text-xs text-muted-foreground">Colore</Label>
                        <Input
                          type="number"
                          value={input.monthlyColor}
                          onChange={(e) => setInput(prev => ({ ...prev, monthlyColor: parseInt(e.target.value) || 0 }))}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Coverage */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    Copertura Media (%)
                    <Badge variant={avgCoverage > 10 ? "destructive" : avgCoverage > 6 ? "secondary" : "outline"} className="text-xs">
                      {avgCoverage.toFixed(1)}% media
                    </Badge>
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Nero</Label>
                      <Input
                        type="number"
                        step="0.5"
                        value={input.coverageBlack}
                        onChange={(e) => setInput(prev => ({ ...prev, coverageBlack: parseFloat(e.target.value) || 5 }))}
                      />
                    </div>
                    {isColorModel && (
                      <>
                        <div>
                          <Label className="text-xs text-muted-foreground">Ciano</Label>
                          <Input
                            type="number"
                            step="0.5"
                            value={input.coverageCyan}
                            onChange={(e) => setInput(prev => ({ ...prev, coverageCyan: parseFloat(e.target.value) || 5 }))}
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Magenta</Label>
                          <Input
                            type="number"
                            step="0.5"
                            value={input.coverageMagenta}
                            onChange={(e) => setInput(prev => ({ ...prev, coverageMagenta: parseFloat(e.target.value) || 5 }))}
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Giallo</Label>
                          <Input
                            type="number"
                            step="0.5"
                            value={input.coverageYellow}
                            onChange={(e) => setInput(prev => ({ ...prev, coverageYellow: parseFloat(e.target.value) || 5 }))}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <Separator />

                {/* EPP Costs - Auto-calculated from EPP FY25 */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    📉 Costi EPP Epson
                    <Badge variant={selectedEppModel ? "default" : "secondary"} className={`text-xs font-normal ${selectedEppModel ? "bg-blue-600" : ""}`}>
                      {selectedEppModel ? "Auto FY25" : "Manuale"}
                    </Badge>
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">CPP Mono €</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={input.cppMonoEpson}
                        onChange={(e) => setInput(prev => ({ ...prev, cppMonoEpson: parseFloat(e.target.value) || 0 }))}
                        className={selectedEppModel ? "bg-muted" : ""}
                      />
                    </div>
                    {(selectedEppModel?.category === "color" || isColorModel) && (
                      <div>
                        <Label className="text-xs text-muted-foreground">CPP Colore €</Label>
                        <Input
                          type="number"
                          step="0.0001"
                          value={input.cppColorEpson}
                          onChange={(e) => setInput(prev => ({ ...prev, cppColorEpson: parseFloat(e.target.value) || 0 }))}
                          className={selectedEppModel ? "bg-muted" : ""}
                        />
                      </div>
                    )}
                  </div>
                  {input.eppMonthlyFee > 0 && (
                    <div className="flex items-center justify-between p-2 bg-blue-500/10 rounded text-sm mt-2 border border-blue-500/30">
                      <span className="text-muted-foreground">Fee mensile EPP:</span>
                      <span className="font-semibold text-blue-600">€{input.eppMonthlyFee}/mese</span>
                    </div>
                  )}
                  {selectedEppModel && (
                    <div className="p-2 bg-muted/50 rounded text-xs text-muted-foreground mt-2">
                      💡 CPP calcolato automaticamente dal listino EPP FY25 per {getEPPContractInfo(input.eppContractType).name}
                    </div>
                  )}
                </div>

                <Separator />

                {/* Assistenza - Nostro Tecnico o Epson */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    🔧 Assistenza Tecnica
                  </Label>
                  <Select 
                    value={input.ourTechnician ? "our" : "epson"}
                    onValueChange={(v) => setInput(prev => ({ ...prev, ourTechnician: v === "our" }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="our">Nostro Tecnico (+€100 bonus/intervento)</SelectItem>
                      <SelectItem value="epson">Epson (intervento incluso)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Alert className="py-2">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      {input.ourTechnician 
                        ? `Bonus Epson: €${EPSON_INTERVENTION_BONUS}/intervento. Stimati ${estimatedInterventions} interventi/anno.`
                        : "Intervento Epson incluso nel contratto, nessun costo aggiuntivo."}
                    </AlertDescription>
                  </Alert>
                </div>

                <Separator />

                {/* Assistance Info */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    Costi Tecnico
                    <Badge variant="secondary" className="text-xs font-normal">Auto</Badge>
                  </Label>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-muted-foreground text-xs">€/intervento</div>
                      <div className="font-semibold">€{TECH_COST_PER_INTERVENTION}</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-muted-foreground text-xs">Interventi/anno</div>
                      <div className="font-semibold">{estimatedInterventions}</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-muted-foreground text-xs">Parti €/anno</div>
                      <div className="font-semibold">€{estimatedPartsCost}</div>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Actions */}
                <div className="flex gap-2">
                  <Button onClick={handleSaveSimulation} className="flex-1" variant="default">
                    <History className="h-4 w-4 mr-2" />
                    Salva
                  </Button>
                  <Button onClick={() => generatePDF()} variant="outline" className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    PDF
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Results */}
            <div className="lg:col-span-2 space-y-6">
              {/* Recommendation */}
              {recommendedResult && (
                <Alert className={recommendedResult.name.includes("EPP") ? "border-green-500 bg-green-500/10" : "border-amber-500 bg-amber-500/10"}>
                  <CheckCircle className={`h-5 w-5 ${recommendedResult.name.includes("EPP") ? "text-green-500" : "text-amber-500"}`} />
                  <AlertTitle className="text-lg font-semibold">
                    Consigliato: {recommendedResult.name}
                  </AlertTitle>
                  <AlertDescription className="mt-2 space-y-1">
                    <p>Copertura media: <strong>{avgCoverage.toFixed(1)}%</strong></p>
                    <p>Margine stimato: <strong className={recommendedResult.margin > 0 ? "text-green-600" : "text-red-600"}>
                      {recommendedResult.margin > 0 ? "+" : ""}€{recommendedResult.margin.toFixed(2)}
                    </strong> ({recommendedResult.marginPercent.toFixed(1)}%)</p>
                  </AlertDescription>
                </Alert>
              )}

              {avgCoverage > 10 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-5 w-5" />
                  <AlertTitle>COPERTURA CRITICA</AlertTitle>
                  <AlertDescription>
                    Con copertura superiore al 10%, i contratti NON-EPP sono ad alto rischio di perdita. 
                    EPP è fortemente consigliato.
                  </AlertDescription>
                </Alert>
              )}

              {/* Multi-Bank Comparison Card */}
              {allBanksCalculations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Landmark className="h-5 w-5" />
                      Confronto Finanziamento Banche
                    </CardTitle>
                    <CardDescription>
                      Simulazione del canone €{input.fee} {input.billingType === "mensile" ? "mensile" : "trimestrale"} per {input.durationMonths} mesi
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isMobile ? (
                      <div className="space-y-3">
                        {allBanksCalculations
                          .sort((a, b) => b.capitaleNetto - a.capitaleNetto)
                          .map((bankCalc, idx) => {
                            const isBest = bestBank && bankCalc.bank.id === bestBank.bank.id;
                            return (
                              <div 
                                key={bankCalc.bank.id}
                                className={`p-3 rounded-lg border ${
                                  isBest ? "border-green-500 bg-green-500/5" : 
                                  bankCalc.isSelected ? "border-primary bg-primary/5" : "border-border"
                                }`}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <span 
                                      className="w-3 h-3 rounded-full"
                                      style={{ backgroundColor: bankCalc.bank.color || '#6b7280' }}
                                    />
                                    <span className="font-semibold">{bankCalc.bank.name}</span>
                                    {isBest && <Badge className="text-xs bg-green-600">Migliore</Badge>}
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  <div>
                                    <div className="text-muted-foreground text-xs">Coefficiente</div>
                                    <div className="font-medium">{bankCalc.calculation.coefficient.toFixed(3)}%</div>
                                  </div>
                                  <div>
                                    <div className="text-muted-foreground text-xs">Valore Finanziato</div>
                                    <div className="font-medium">€{bankCalc.calculation.financedValue.toFixed(0)}</div>
                                  </div>
                                  <div>
                                    <div className="text-muted-foreground text-xs">Spese Contratto</div>
                                    <div className="font-medium text-red-600">-€{bankCalc.speseContratto}</div>
                                  </div>
                                  <div>
                                    <div className="text-muted-foreground text-xs">Capitale Netto</div>
                                    <div className="font-bold text-green-600">€{bankCalc.capitaleNetto.toFixed(0)}</div>
                                  </div>
                                </div>
                                {!bankCalc.isSelected && (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="w-full mt-2"
                                    onClick={() => selectBank(bankCalc.bank.id)}
                                  >
                                    Usa questa banca
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Banca</TableHead>
                            <TableHead className="text-right">Coefficiente</TableHead>
                            <TableHead className="text-right">Valore Finanziato</TableHead>
                            <TableHead className="text-right">Spese Contratto</TableHead>
                            <TableHead className="text-right">Spese Incasso</TableHead>
                            <TableHead className="text-right">Capitale Netto</TableHead>
                            <TableHead className="text-center">Azione</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {allBanksCalculations
                            .sort((a, b) => b.capitaleNetto - a.capitaleNetto)
                            .map((bankCalc, idx) => {
                              const isBest = bestBank && bankCalc.bank.id === bestBank.bank.id;
                              const diffFromBest = bestBank ? bankCalc.capitaleNetto - bestBank.capitaleNetto : 0;
                              
                              return (
                                <TableRow 
                                  key={bankCalc.bank.id} 
                                  className={
                                    isBest ? "bg-green-500/10" : 
                                    bankCalc.isSelected ? "bg-primary/5" : ""
                                  }
                                >
                                  <TableCell className="font-medium">
                                    <div className="flex items-center gap-2">
                                      <span 
                                        className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: bankCalc.bank.color || '#6b7280' }}
                                      />
                                      {bankCalc.bank.name}
                                      {isBest && (
                                        <Badge className="text-xs bg-green-600">Migliore</Badge>
                                      )}
                                      {bankCalc.isSelected && !isBest && (
                                        <Badge variant="outline" className="text-xs">Selezionata</Badge>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right font-mono">
                                    {bankCalc.calculation.coefficient.toFixed(3)}%
                                  </TableCell>
                                  <TableCell className="text-right">
                                    €{bankCalc.calculation.financedValue.toFixed(2)}
                                  </TableCell>
                                  <TableCell className="text-right text-red-600">
                                    -€{bankCalc.speseContratto}
                                  </TableCell>
                                  <TableCell className="text-right text-muted-foreground">
                                    €{bankCalc.speseIncasso}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-2">
                                      <span className={`font-bold ${isBest ? "text-green-600" : ""}`}>
                                        €{bankCalc.capitaleNetto.toFixed(2)}
                                      </span>
                                      {!isBest && diffFromBest !== 0 && (
                                        <span className="text-xs text-red-500">
                                          ({diffFromBest.toFixed(0)})
                                        </span>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-center">
                                    {bankCalc.isSelected ? (
                                      <Badge variant="secondary" className="text-xs">In uso</Badge>
                                    ) : (
                                      <Button 
                                        variant="ghost" 
                                        size="sm"
                                        onClick={() => selectBank(bankCalc.bank.id)}
                                      >
                                        Usa
                                      </Button>
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Comparison Table */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Confronto Scenari ({input.durationMonths} mesi)
                    {selectedBank && (
                      <Badge variant="outline" className="ml-2 text-xs font-normal">
                        <span 
                          className="w-2 h-2 rounded-full mr-1 inline-block"
                          style={{ backgroundColor: selectedBank.color || '#6b7280' }}
                        />
                        {selectedBank.shortName}
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Capitale netto da {selectedBank?.shortName || 'DLL'}: €{capitaleNetto.toLocaleString('it-IT', { minimumFractionDigits: 2 })} 
                    <span className="text-muted-foreground ml-2">(Valore fin. €{dllCalculation?.financedValue.toFixed(0)} - €{selectedBank?.fees.contractFee || 60} spese)</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isMobile ? (
                    <div className="space-y-3">
                      {results.map((result) => (
                        <div 
                          key={result.name} 
                          className={`p-3 rounded-lg border ${result.recommended ? "border-primary bg-primary/5" : "border-border"}`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm">{result.name}</span>
                              {result.recommended && (
                                <Badge variant="default" className="text-xs">✓</Badge>
                              )}
                            </div>
                            <Badge 
                              variant="outline"
                              className={`text-xs ${
                                result.risk === "low" ? "bg-green-500/10 text-green-600 border-green-500/30" 
                                : result.risk === "medium" ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                : "bg-red-500/10 text-red-600 border-red-500/30"
                              }`}
                            >
                              {result.risk === "low" ? "🟢" : result.risk === "medium" ? "🟠" : "🔴"}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-sm">
                            <div>
                              <div className="text-muted-foreground text-xs">Capitale</div>
                              <div className="font-medium">€{result.revenue.toFixed(0)}</div>
                            </div>
                            <div>
                              <div className="text-muted-foreground text-xs">Costi</div>
                              <div className="font-medium">€{result.cost.toFixed(0)}</div>
                            </div>
                            <div>
                              <div className="text-muted-foreground text-xs">Margine</div>
                              <div className={`font-semibold ${result.margin > 0 ? "text-green-600" : "text-red-600"}`}>
                                {result.margin > 0 ? "+" : ""}€{result.margin.toFixed(0)}
                              </div>
                            </div>
                          </div>
                          {result.breakdown.epsonBonus !== 0 && (
                            <div className="mt-2 text-xs text-green-600">
                              Bonus Epson incluso: €{Math.abs(result.breakdown.epsonBonus).toFixed(0)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Scenario</TableHead>
                          <TableHead className="text-right">Capitale Netto</TableHead>
                          <TableHead className="text-right">Costi Totali</TableHead>
                          <TableHead className="text-right">Margine</TableHead>
                          <TableHead className="text-center">Rischio</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {results.map((result) => (
                          <TableRow key={result.name} className={result.recommended ? "bg-primary/5" : ""}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2 flex-wrap">
                                {result.name}
                                {result.recommended && (
                                  <Badge variant="default" className="text-xs">Consigliato</Badge>
                                )}
                                {result.breakdown.epsonBonus !== 0 && (
                                  <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/30">
                                    +€{Math.abs(result.breakdown.epsonBonus).toFixed(0)} bonus
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">€{result.revenue.toFixed(0)}</TableCell>
                            <TableCell className="text-right">€{result.cost.toFixed(0)}</TableCell>
                            <TableCell className="text-right">
                              <span className={`font-semibold ${result.margin > 0 ? "text-green-600" : "text-red-600"}`}>
                                {result.margin > 0 ? <TrendingUp className="inline h-4 w-4 mr-1" /> : <TrendingDown className="inline h-4 w-4 mr-1" />}
                                {result.margin > 0 ? "+" : ""}€{result.margin.toFixed(0)}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge 
                                variant="outline"
                                className={
                                  result.risk === "low" ? "bg-green-500/10 text-green-600 border-green-500/30" 
                                  : result.risk === "medium" ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                  : "bg-red-500/10 text-red-600 border-red-500/30"
                                }
                              >
                                {result.risk === "low" ? "🟢 Basso" : result.risk === "medium" ? "🟠 Medio" : "🔴 Alto"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* Breakdown Bar Chart */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                    <BarChart3 className="h-4 w-4 md:h-5 md:w-5" />
                    Breakdown Costi
                  </CardTitle>
                  <CardDescription className="text-xs md:text-sm">
                    Dettaglio voci di costo in € (durata contratto)
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-2 md:p-6">
                  <ResponsiveContainer width="100%" height={isMobile ? 280 : 350}>
                    <BarChart data={barChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        type="number" 
                        tickFormatter={(v) => isMobile ? `${(v/1000).toFixed(0)}k` : `€${v}`}
                        tick={{ fontSize: isMobile ? 10 : 12 }}
                      />
                      <YAxis 
                        type="category" 
                        dataKey="name" 
                        width={isMobile ? 80 : 120}
                        tick={{ fontSize: isMobile ? 10 : 12 }}
                      />
                      <Tooltip 
                        formatter={(value: number) => `€${value.toLocaleString()}`}
                        contentStyle={{ 
                          backgroundColor: "hsl(var(--card))", 
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                          fontSize: isMobile ? "12px" : "14px"
                        }}
                      />
                      {!isMobile && <Legend />}
                      <Bar dataKey="Stampante" stackId="a" fill={CHART_COLORS.stampante} />
                      <Bar dataKey="EPP/Inchiostri" stackId="a" fill={CHART_COLORS.eppInk} />
                      <Bar dataKey="Assistenza" stackId="a" fill={CHART_COLORS.assistenza} />
                      <Bar dataKey="Parti" stackId="a" fill={CHART_COLORS.parti} />
                      <Bar dataKey="CoverPlus" stackId="a" fill={CHART_COLORS.coverplus} />
                      <Bar dataKey="Consegne" stackId="a" fill={CHART_COLORS.consegne} />
                      <Bar dataKey="Spese DLL" stackId="a" fill={CHART_COLORS.dll} />
                    </BarChart>
                  </ResponsiveContainer>
                  {isMobile && (
                    <div className="flex flex-wrap gap-2 mt-3 justify-center">
                      <div className="flex items-center gap-1 text-xs"><div className="w-3 h-3 rounded" style={{backgroundColor: CHART_COLORS.stampante}} /><span>Stamp.</span></div>
                      <div className="flex items-center gap-1 text-xs"><div className="w-3 h-3 rounded" style={{backgroundColor: CHART_COLORS.eppInk}} /><span>EPP/Ink</span></div>
                      <div className="flex items-center gap-1 text-xs"><div className="w-3 h-3 rounded" style={{backgroundColor: CHART_COLORS.assistenza}} /><span>Assist.</span></div>
                      <div className="flex items-center gap-1 text-xs"><div className="w-3 h-3 rounded" style={{backgroundColor: CHART_COLORS.parti}} /><span>Parti</span></div>
                      <div className="flex items-center gap-1 text-xs"><div className="w-3 h-3 rounded" style={{backgroundColor: CHART_COLORS.dll}} /><span>DLL</span></div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Detailed Breakdown Table - Desktop only */}
              {results.length > 0 && !isMobile && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Truck className="h-5 w-5" />
                      Dettaglio Voci di Costo
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Voce</TableHead>
                          {results.map(r => <TableHead key={r.name} className="text-right">{r.name}</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell className="font-medium">Stampante</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">€{r.breakdown.printerCost.toFixed(0)}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">EPP Costo Copie</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.eppCost > 0 ? `€${r.breakdown.eppCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Inchiostri</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.inkCost > 0 ? `€${r.breakdown.inkCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Assistenza Tecnica</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.assistanceCost > 0 ? `€${r.breakdown.assistanceCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Parti di Ricambio</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.partsCost > 0 ? `€${r.breakdown.partsCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">CoverPlus</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.coverPlusCost > 0 ? `€${r.breakdown.coverPlusCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium flex items-center gap-2">
                            <Truck className="h-4 w-4 text-muted-foreground" />
                            Consegne Inchiostri
                          </TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">{r.breakdown.deliveryCost > 0 ? `€${r.breakdown.deliveryCost.toFixed(0)}` : "-"}</TableCell>)}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Spese DLL (copia conforme)</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">€{r.breakdown.dllContractFee.toFixed(0)}</TableCell>)}
                        </TableRow>
                        <TableRow className="bg-green-500/10">
                          <TableCell className="font-medium text-green-700">Bonus Epson (interventi)</TableCell>
                          {results.map(r => (
                            <TableCell key={r.name} className="text-right text-green-600 font-medium">
                              {r.breakdown.epsonBonus !== 0 ? `€${Math.abs(r.breakdown.epsonBonus).toFixed(0)}` : "-"}
                            </TableCell>
                          ))}
                        </TableRow>
                        <TableRow className="bg-muted/50 font-semibold">
                          <TableCell>TOTALE COSTI</TableCell>
                          {results.map(r => <TableCell key={r.name} className="text-right">€{r.cost.toFixed(0)}</TableCell>)}
                        </TableRow>
                        <TableRow className="bg-primary/5 font-semibold">
                          <TableCell>MARGINE</TableCell>
                          {results.map(r => (
                            <TableCell key={r.name} className={`text-right ${r.margin > 0 ? "text-green-600" : "text-red-600"}`}>
                              {r.margin > 0 ? "+" : ""}€{r.margin.toFixed(0)}
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
              
              {/* Mobile: Collapsible breakdown */}
              {results.length > 0 && isMobile && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Truck className="h-4 w-4" />
                      Dettaglio Costi
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3">
                    {results.map(result => (
                      <div key={result.name} className="border rounded-lg p-3">
                        <div className="font-semibold mb-2">{result.name}</div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between"><span className="text-muted-foreground">Stampante</span><span>€{result.breakdown.printerCost.toFixed(0)}</span></div>
                          {result.breakdown.eppCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">EPP Copie</span><span>€{result.breakdown.eppCost.toFixed(0)}</span></div>}
                          {result.breakdown.inkCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Inchiostri</span><span>€{result.breakdown.inkCost.toFixed(0)}</span></div>}
                          {result.breakdown.assistanceCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Assistenza</span><span>€{result.breakdown.assistanceCost.toFixed(0)}</span></div>}
                          {result.breakdown.partsCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Parti</span><span>€{result.breakdown.partsCost.toFixed(0)}</span></div>}
                          {result.breakdown.coverPlusCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">CoverPlus</span><span>€{result.breakdown.coverPlusCost.toFixed(0)}</span></div>}
                          {result.breakdown.deliveryCost > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Consegne</span><span>€{result.breakdown.deliveryCost.toFixed(0)}</span></div>}
                          <div className="flex justify-between"><span className="text-muted-foreground">Spese DLL</span><span>€{result.breakdown.dllContractFee.toFixed(0)}</span></div>
                          {result.breakdown.epsonBonus !== 0 && (
                            <div className="flex justify-between text-green-600"><span>Bonus Epson</span><span>€{Math.abs(result.breakdown.epsonBonus).toFixed(0)}</span></div>
                          )}
                        </div>
                        <div className="mt-2 pt-2 border-t flex justify-between font-semibold">
                          <span>Totale</span>
                          <span>€{result.cost.toFixed(0)}</span>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* EPP PRICES TAB */}
        <TabsContent value="eppprices" className="space-y-4">
          <EPPPricesManager />
        </TabsContent>

        {/* COEFFICIENTS TAB */}
        <TabsContent value="coefficients" className="space-y-4">
          <BankManager
            banks={banks}
            selectedBankId={selectedBankId}
            onSelectBank={selectBank}
            onAddBank={addBank}
            onUpdateBank={updateBank}
            onDeleteBank={deleteBank}
            onDuplicateBank={duplicateBank}
            onResetBank={resetBank}
            onResetAllBanks={resetAllBanks}
            onUpdateCoefficients={updateBankCoefficients}
            onUpdateFees={updateBankFees}
          />
        </TabsContent>

        {/* HISTORY TAB */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Storico Simulazioni
              </CardTitle>
              <CardDescription>
                Calcoli salvati con ragione sociale e data
              </CardDescription>
            </CardHeader>
            <CardContent>
              {savedSimulations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nessuna simulazione salvata</p>
                  <p className="text-sm">Usa il pulsante "Salva" nel calcolatore per salvare una simulazione</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {savedSimulations.map(sim => (
                    <div key={sim.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            {sim.clientName}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(sim.date), "dd/MM/yyyy HH:mm", { locale: it })}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => generatePDF(sim)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700" onClick={() => handleDeleteSimulation(sim.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">Modello:</span>
                          <span className="ml-2 font-medium">{sim.model}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Durata:</span>
                          <span className="ml-2 font-medium">{sim.durationMonths} mesi</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Canone:</span>
                          <span className="ml-2 font-medium">€{sim.fee}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Capitale:</span>
                          <span className="ml-2 font-medium">€{sim.dllInfo.capitaleNetto.toFixed(0)}</span>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t flex flex-wrap gap-2">
                        {sim.results.map(r => (
                          <Badge 
                            key={r.name} 
                            variant={r.recommended ? "default" : "outline"}
                            className={r.margin > 0 ? "" : "text-red-600"}
                          >
                            {r.name.substring(0, 15)}: {r.margin > 0 ? "+" : ""}€{r.margin.toFixed(0)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* INK DATA TAB */}
        <TabsContent value="inkdata" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <FileSpreadsheet className="h-5 w-5" />
                    Database Inchiostri
                  </CardTitle>
                  <CardDescription>
                    Gestisci i prezzi e le rese degli inchiostri per ogni famiglia di stampanti
                  </CardDescription>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => { setShowAddInkForm(true); setEditingInkIndex(null); }}>
                    <Plus className="h-4 w-4 mr-1" />
                    Aggiungi
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <label className="cursor-pointer">
                      <Upload className="h-4 w-4 mr-1" />
                      Importa CSV
                      <input type="file" accept=".csv,.txt" onChange={handleFileImport} className="hidden" />
                    </label>
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleResetInkData}>
                    Ripristina
                  </Button>
                  <Button size="sm" onClick={handleSaveInkData} className="gap-1">
                    <Save className="h-4 w-4" />
                    Salva
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Form per aggiungere/modificare inchiostro */}
              {showAddInkForm && (
                <Card className="mb-4 border-primary/50 bg-primary/5">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">
                      {editingInkIndex !== null ? "Modifica Inchiostro" : "Nuovo Inchiostro"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Codice *</Label>
                        <Input
                          placeholder="es. C13T01C100"
                          value={newInk.code}
                          onChange={(e) => setNewInk(prev => ({ ...prev, code: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Colore *</Label>
                        <Select value={newInk.color} onValueChange={(v) => setNewInk(prev => ({ ...prev, color: v as InkData["color"] }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="black">Black</SelectItem>
                            <SelectItem value="cyan">Cyan</SelectItem>
                            <SelectItem value="magenta">Magenta</SelectItem>
                            <SelectItem value="yellow">Yellow</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Famiglia *</Label>
                        <Input
                          placeholder="es. WF-C5XXX"
                          value={newInk.family}
                          onChange={(e) => setNewInk(prev => ({ ...prev, family: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Taglia</Label>
                        <Select value={newInk.size} onValueChange={(v) => setNewInk(prev => ({ ...prev, size: v as InkData["size"] }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="L">L</SelectItem>
                            <SelectItem value="XL">XL</SelectItem>
                            <SelectItem value="XXL">XXL</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Prezzo (€) *</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newInk.price}
                          onChange={(e) => setNewInk(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Resa @5% *</Label>
                        <Input
                          type="number"
                          min="0"
                          value={newInk.yield5}
                          onChange={(e) => setNewInk(prev => ({ ...prev, yield5: parseInt(e.target.value) || 0 }))}
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <Label className="text-xs">Descrizione</Label>
                        <Input
                          placeholder="Descrizione opzionale"
                          value={newInk.description}
                          onChange={(e) => setNewInk(prev => ({ ...prev, description: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" size="sm" onClick={handleCancelInkForm}>
                        <X className="h-4 w-4 mr-1" />
                        Annulla
                      </Button>
                      <Button size="sm" onClick={handleAddInk}>
                        {editingInkIndex !== null ? (
                          <>
                            <Save className="h-4 w-4 mr-1" />
                            Salva Modifiche
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-1" />
                            Aggiungi
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codice</TableHead>
                      <TableHead>Colore</TableHead>
                      <TableHead>Famiglia</TableHead>
                      <TableHead>Taglia</TableHead>
                      <TableHead className="text-right">Prezzo €</TableHead>
                      <TableHead className="text-right">Resa @5%</TableHead>
                      <TableHead className="text-right">Costo/pag</TableHead>
                      <TableHead className="text-center w-20">Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inkData.map((ink, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-mono text-xs">{ink.code}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={
                            ink.color === "black" ? "bg-gray-900 text-white" :
                            ink.color === "cyan" ? "bg-cyan-500 text-white" :
                            ink.color === "magenta" ? "bg-pink-500 text-white" :
                            "bg-yellow-400 text-black"
                          }>{ink.color}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">{ink.family}</TableCell>
                        <TableCell><Badge variant="secondary" className="text-xs">{ink.size}</Badge></TableCell>
                        <TableCell className="text-right font-medium">€{ink.price.toFixed(2)}</TableCell>
                        <TableCell className="text-right">{ink.yield5.toLocaleString()}</TableCell>
                        <TableCell className="text-right text-muted-foreground">€{(ink.price / ink.yield5).toFixed(4)}</TableCell>
                        <TableCell className="text-center">
                          <div className="flex gap-1 justify-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => handleEditInk(idx)}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
                              onClick={() => handleDeleteInk(idx)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              
              <div className="mt-4 p-3 bg-muted rounded-lg flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm text-muted-foreground">
                  <strong>Totale inchiostri:</strong> {inkData.length} • 
                  <strong className="ml-2">Famiglie:</strong> {[...new Set(inkData.map(i => i.family))].length}
                </p>
                <div className="flex gap-2 flex-wrap">
                  {[...new Set(inkData.map(i => i.family))].slice(0, 5).map(fam => (
                    <Badge key={fam} variant="outline" className="text-xs">{fam}</Badge>
                  ))}
                  {[...new Set(inkData.map(i => i.family))].length > 5 && (
                    <Badge variant="outline" className="text-xs">+{[...new Set(inkData.map(i => i.family))].length - 5} altre</Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* HELP TAB */}
        <TabsContent value="help" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5" />
                Guida Contratti EPP - FY25
              </CardTitle>
              <CardDescription>Nuove condizioni commerciali valide da Aprile 2025</CardDescription>
            </CardHeader>
            <CardContent className="prose dark:prose-invert max-w-none space-y-6">
              
              {/* EPP Contract Types */}
              <div className="grid md:grid-cols-2 gap-4">
                <Card className="border-2 border-blue-200 dark:border-blue-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Badge variant="default" className="bg-blue-600">Standard</Badge>
                      EPP Standard
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Canone fisso mensile obbligatorio</li>
                      <li>Volume copie minimo garantito</li>
                      <li>CPP Mono e Colore variabile per modello</li>
                      <li>Fatturazione copie eccedenti a consuntivo</li>
                    </ul>
                    <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-xs">
                      <strong>Ideale per:</strong> Clienti con volumi stabili e prevedibili
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2 border-green-200 dark:border-green-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Badge variant="default" className="bg-green-600">Fixed Fees</Badge>
                      EPP Standard Fixed Fees
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Canone fisso mensile tutto incluso</li>
                      <li>Nessun costo copia aggiuntivo</li>
                      <li>Volume massimo copie incluse nel canone</li>
                      <li>Prevedibilità totale dei costi</li>
                    </ul>
                    <div className="mt-3 p-2 bg-green-50 dark:bg-green-900/20 rounded text-xs">
                      <strong>Ideale per:</strong> Clienti che vogliono costo fisso mensile
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2 border-purple-200 dark:border-purple-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Badge variant="default" className="bg-purple-600">Flex</Badge>
                      EPP Flex
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Canone mensile ridotto o nullo</li>
                      <li>CPP leggermente più alto</li>
                      <li>Flessibilità sui volumi</li>
                      <li>Paghi solo per quello che stampi</li>
                    </ul>
                    <div className="mt-3 p-2 bg-purple-50 dark:bg-purple-900/20 rounded text-xs">
                      <strong>Ideale per:</strong> Clienti con volumi variabili o stagionali
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2 border-orange-200 dark:border-orange-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Badge variant="default" className="bg-orange-600">Flex FF</Badge>
                      EPP Flex Fixed Fees
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Combinazione di flessibilità e prevedibilità</li>
                      <li>Canone fisso con banda di copie incluse</li>
                      <li>Eccedenze fatturate a CPP vantaggioso</li>
                      <li>Adattabile a picchi di lavoro</li>
                    </ul>
                    <div className="mt-3 p-2 bg-orange-50 dark:bg-orange-900/20 rounded text-xs">
                      <strong>Ideale per:</strong> Clienti con volumi variabili che vogliono un budget
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Separator />

              {/* DLL Formula */}
              <div>
                <h3 className="text-lg font-semibold mb-2">💰 Formula DLL (De Lage Landen)</h3>
                <pre className="bg-muted p-3 rounded text-sm">Valore Finanziato = (Canone / Coefficiente) × 100</pre>
                <p className="text-sm text-muted-foreground mt-2">
                  Esempio: Canone €150 trimestrale con coefficiente 5.983% → Valore Finanziato = (150 / 5.983) × 100 = €2.507,11
                </p>
              </div>

              {/* DLL Coefficients */}
              <div>
                <h3 className="text-lg font-semibold mb-2">📋 Coefficienti DLL</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-muted p-3 rounded">
                    <h4 className="font-medium mb-2">Fatturazione Mensile</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm">
                      <li>Spese incasso: €3/rata</li>
                      <li>Pagamento: a vista o 30gg</li>
                    </ul>
                  </div>
                  <div className="bg-muted p-3 rounded">
                    <h4 className="font-medium mb-2">Fatturazione Trimestrale</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm">
                      <li>Spese incasso: €4/rata</li>
                      <li>Pagamento: a vista, 30gg, 60gg, 90gg</li>
                    </ul>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  <strong>Spese copia conforme:</strong> €60 una tantum (a nostro carico) • Le spese di incasso sono a carico del cliente
                </p>
              </div>

              {/* Epson Bonus */}
              <div>
                <h3 className="text-lg font-semibold mb-2">🔧 Bonus Intervento Epson</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded border border-green-200 dark:border-green-800">
                    <h4 className="font-medium text-green-700 dark:text-green-300">✓ Nostro Tecnico</h4>
                    <p className="text-sm mt-1">Bonus €100 da Epson per ogni intervento</p>
                  </div>
                  <div className="p-3 bg-muted rounded border">
                    <h4 className="font-medium">Tecnico Epson</h4>
                    <p className="text-sm mt-1">Intervento incluso, nessun costo né bonus</p>
                  </div>
                </div>
              </div>

              {/* Financial Flow */}
              <div>
                <h3 className="text-lg font-semibold mb-2">💵 Flusso Finanziario</h3>
                <ol className="list-decimal pl-5 space-y-2 text-sm">
                  <li><strong>Cliente paga:</strong> Canone × Numero rate = Totale Rate</li>
                  <li><strong>DLL ci anticipa:</strong> Valore Finanziato (calcolato con formula inversa)</li>
                  <li><strong>Noi paghiamo:</strong> €60 spese copia conforme + costi operativi</li>
                  <li><strong>Capitale Netto:</strong> Valore Finanziato - €60</li>
                  <li><strong>Margine:</strong> Capitale Netto - Costi Operativi + Bonus Epson (se applicabile)</li>
                </ol>
              </div>

              {/* Scenarios */}
              <div>
                <h3 className="text-lg font-semibold mb-2">🖨️ Scenari a Confronto</h3>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="p-3 bg-muted rounded">
                    <h4 className="font-medium mb-2">EPP</h4>
                    <ul className="text-xs space-y-1">
                      <li>✓ Costo fisso per copia</li>
                      <li>✓ Inchiostri inclusi</li>
                      <li>✓ Assistenza inclusa</li>
                    </ul>
                  </div>
                  <div className="p-3 bg-muted rounded">
                    <h4 className="font-medium mb-2">Parti + Assistenza</h4>
                    <ul className="text-xs space-y-1">
                      <li>• Acquisti inchiostri separatamente</li>
                      <li>• CoverPlus OSSE incluso</li>
                      <li>• Bonus €100 se tecnico nostro</li>
                    </ul>
                  </div>
                  <div className="p-3 bg-muted rounded">
                    <h4 className="font-medium mb-2">Solo Parti</h4>
                    <ul className="text-xs space-y-1">
                      <li>• Solo garanzia parti</li>
                      <li>• Nessuna assistenza</li>
                      <li>• Costo minimo</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Yield Formula */}
              <div>
                <h3 className="text-lg font-semibold mb-2">📊 Formula Resa Reale Inchiostri</h3>
                <pre className="bg-muted p-3 rounded text-sm">resa_reale = resa_5% × (5 / copertura_reale)</pre>
                <p className="text-sm text-muted-foreground mt-2">
                  Esempio: Resa 20.000 @5%, Copertura 10% → resa_reale = 20.000 × (5/10) = 10.000 pagine
                </p>
              </div>

              {/* Insurance Info */}
              <div>
                <h3 className="text-lg font-semibold mb-2">🛡️ Assicurazione Annuale</h3>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded border border-green-200 dark:border-green-800">
                    <h4 className="font-medium text-green-700 dark:text-green-300">Gratuita</h4>
                    <p className="text-xs mt-1">Nessun costo per azienda né cliente</p>
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded border border-blue-200 dark:border-blue-800">
                    <h4 className="font-medium text-blue-700 dark:text-blue-300">Omaggiata</h4>
                    <p className="text-xs mt-1">Costo a carico azienda (calcolato nel margine)</p>
                  </div>
                  <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded border border-orange-200 dark:border-orange-800">
                    <h4 className="font-medium text-orange-700 dark:text-orange-300">Cliente</h4>
                    <p className="text-xs mt-1">Costo addebitato al cliente</p>
                  </div>
                </div>
              </div>

            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
