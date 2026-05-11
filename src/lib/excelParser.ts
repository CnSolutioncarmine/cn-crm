import * as XLSX from "xlsx";

export interface ParsedIncomeStatement {
  year: number;
  month: number;
  category: "revenue" | "variable_cost" | "fixed_cost" | "depreciation";
  subcategory: string;
  description: string | null;
  amount: number;
  is_budget: boolean;
}

export interface ParsedCoachingSession {
  session_number: number;
  week_start: string;
  week_end: string;
  successes: string | null;
  actions: {
    area: "organizzazione" | "gestione_controllo" | "vendite_scalare";
    description: string;
  }[];
}

export interface ExcelParseResult {
  incomeStatements: ParsedIncomeStatement[];
  coachingSessions: ParsedCoachingSession[];
  years: number[];
  errors: string[];
}

// Complete mapping of Italian row names to our subcategories
const ROW_MAPPING: Record<string, { category: string; subcategory: string }> = {
  // Revenue
  "noleggio operativo": { category: "revenue", subcategory: "noleggio_operativo" },
  "noleggio operativo copie": { category: "revenue", subcategory: "noleggio_operativo_copie" },
  "noleggio diretto": { category: "revenue", subcategory: "noleggio_diretto" },
  "noleggio diretto copie": { category: "revenue", subcategory: "noleggio_diretto_copie" },
  "vendita servizi": { category: "revenue", subcategory: "vendita_servizi" },
  "vendita prodotti": { category: "revenue", subcategory: "vendita_prodotti" },
  "prv": { category: "revenue", subcategory: "provvigioni" },
  "provvigioni": { category: "revenue", subcategory: "provvigioni" },
  
  // Variable Costs
  "toner": { category: "variable_cost", subcategory: "toner" },
  "informatica": { category: "variable_cost", subcategory: "informatica" },
  "ricambi": { category: "variable_cost", subcategory: "ricambi" },
  "multifunzioni toshiba": { category: "variable_cost", subcategory: "multifunzioni_toshiba" },
  "multifunzioni epson": { category: "variable_cost", subcategory: "multifunzioni_epson" },
  "multifunzioni brother": { category: "variable_cost", subcategory: "multifunzioni_brother" },
  "multifunzioni canon": { category: "variable_cost", subcategory: "multifunzioni_canon" },
  "multifunzioni usate": { category: "variable_cost", subcategory: "multifunzioni_usate" },
  "arredamento": { category: "variable_cost", subcategory: "arredamento" },
  "cancelleria": { category: "variable_cost", subcategory: "cancelleria" },
  "interventi tecnici tcs": { category: "variable_cost", subcategory: "interventi_tecnici_tcs" },
  "leasing": { category: "variable_cost", subcategory: "leasing" },
  "costo copie": { category: "variable_cost", subcategory: "costo_copie" },
  "costo prodotti": { category: "variable_cost", subcategory: "costo_prodotti" },
  "costo servizi": { category: "variable_cost", subcategory: "costo_servizi" },
  
  // Fixed Costs
  "affitto": { category: "fixed_cost", subcategory: "affitto" },
  "carburante": { category: "fixed_cost", subcategory: "carburante" },
  "noleggio autocarro": { category: "fixed_cost", subcategory: "noleggio_autocarro" },
  "commercialista": { category: "fixed_cost", subcategory: "commercialista" },
  "consulente del lavoro": { category: "fixed_cost", subcategory: "consulente_lavoro" },
  "consulente lavoro": { category: "fixed_cost", subcategory: "consulente_lavoro" },
  "stipendi a": { category: "fixed_cost", subcategory: "stipendi_a" },
  "stipendi b": { category: "fixed_cost", subcategory: "stipendi_b" },
  "stipendi c": { category: "fixed_cost", subcategory: "stipendi_c" },
  "inps": { category: "fixed_cost", subcategory: "inps" },
  "locazioni reali": { category: "fixed_cost", subcategory: "locazioni_reali" },
  "telepass": { category: "fixed_cost", subcategory: "telepass" },
  "autostrade": { category: "fixed_cost", subcategory: "autostrade" },
  "utenze": { category: "fixed_cost", subcategory: "utenze" },
  "utenze luce gas telefono": { category: "fixed_cost", subcategory: "utenze" },
  "condominio": { category: "fixed_cost", subcategory: "condominio" },
  "consulenza legale": { category: "fixed_cost", subcategory: "consulenza_legale" },
  "pulizie": { category: "fixed_cost", subcategory: "pulizie" },
  "business coaching": { category: "fixed_cost", subcategory: "business_coaching" },
  "tecnici esterni": { category: "fixed_cost", subcategory: "tecnici_esterni" },
  "marketing": { category: "fixed_cost", subcategory: "marketing" },
  "software": { category: "fixed_cost", subcategory: "software" },
  "assicurazioni": { category: "fixed_cost", subcategory: "assicurazioni" },
  "formazione": { category: "fixed_cost", subcategory: "formazione" },
  
  // Depreciation / Rateizzi
  "rateizzi": { category: "depreciation", subcategory: "rateizzi" },
  "iva": { category: "depreciation", subcategory: "iva" },
  "rottamazione": { category: "depreciation", subcategory: "rottamazione" },
  "finanziamento": { category: "depreciation", subcategory: "finanziamento" },
  "locazioni": { category: "depreciation", subcategory: "locazioni_finanziamento" },
  "tfr": { category: "depreciation", subcategory: "tfr" },
  "ammortamenti": { category: "depreciation", subcategory: "ammortamento_beni" },
  "ammortamento beni": { category: "depreciation", subcategory: "ammortamento_beni" },
};

const MONTH_COLUMNS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

export async function parseExcelFile(file: File): Promise<ExcelParseResult> {
  const result: ExcelParseResult = {
    incomeStatements: [],
    coachingSessions: [],
    years: [],
    errors: [],
  };

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });

    // Parse Conto Economico sheets (2022, 2023, 2024, 2025, Budget 2026)
    for (const sheetName of workbook.SheetNames) {
      const yearMatch = sheetName.match(/(\d{4})/);
      if (yearMatch) {
        const year = parseInt(yearMatch[1]);
        const isBudget = sheetName.toLowerCase().includes("budget");
        
        if (!result.years.includes(year)) {
          result.years.push(year);
        }

        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as unknown[][];

        // Find header row with months
        let headerRowIdx = -1;
        let monthColumns: Record<number, number> = {};

        for (let i = 0; i < Math.min(15, jsonData.length); i++) {
          const row = jsonData[i];
          if (Array.isArray(row)) {
            const foundMonths: number[] = [];
            row.forEach((cell, colIdx) => {
              if (typeof cell === "string") {
                const cellLower = cell.toLowerCase().trim();
                const monthIdx = MONTH_COLUMNS.findIndex(m => cellLower === m || cellLower.startsWith(m));
                if (monthIdx !== -1 && !monthColumns[colIdx]) {
                  foundMonths.push(colIdx);
                  monthColumns[colIdx] = monthIdx + 1; // 1-indexed month
                }
              }
            });
            if (foundMonths.length >= 6) {
              headerRowIdx = i;
              break;
            }
          }
        }

        if (headerRowIdx === -1) {
          // Try to map columns by position (assume first column is label, then 12 months)
          for (let m = 1; m <= 12; m++) {
            monthColumns[m] = m;
          }
          headerRowIdx = 0;
        }

        // Parse data rows
        for (let rowIdx = headerRowIdx + 1; rowIdx < jsonData.length; rowIdx++) {
          const row = jsonData[rowIdx];
          if (!Array.isArray(row) || row.length === 0) continue;

          const rowLabel = String(row[0] || "").trim().toLowerCase();
          if (!rowLabel) continue;

          // Skip total/summary rows
          if (rowLabel.includes("totale") || rowLabel.includes("mdc") || rowLabel.includes("ebitda") || rowLabel.includes("ebit")) {
            continue;
          }

          // Find matching category
          const mapping = Object.entries(ROW_MAPPING).find(([key]) => 
            rowLabel.includes(key) || key.includes(rowLabel)
          );

          if (mapping) {
            const [, { category, subcategory }] = mapping;

            Object.entries(monthColumns).forEach(([colIdxStr, month]) => {
              const colIdx = parseInt(colIdxStr);
              const cellValue = row[colIdx];
              let amount = 0;

              if (typeof cellValue === "number") {
                amount = cellValue;
              } else if (typeof cellValue === "string") {
                // Handle Italian number format (1.234,56 or 1234.56)
                const cleaned = cellValue.replace(/[€\s]/g, "").replace(/\./g, "").replace(",", ".");
                amount = parseFloat(cleaned) || 0;
              }

              if (amount !== 0) {
                result.incomeStatements.push({
                  year,
                  month: month as number,
                  category: category as "revenue" | "variable_cost" | "fixed_cost" | "depreciation",
                  subcategory,
                  description: String(row[0] || "").trim(),
                  amount: Math.abs(amount), // Store as positive, category indicates cost/revenue
                  is_budget: isBudget,
                });
              }
            });
          }
        }
      }

      // Parse Business Coaching sheet
      if (sheetName.toLowerCase().includes("coaching") || sheetName.toLowerCase().includes("business")) {
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as unknown[][];

        // Look for session patterns
        let currentSession: ParsedCoachingSession | null = null;

        for (const row of jsonData) {
          if (!Array.isArray(row) || row.length === 0) continue;

          const firstCell = String(row[0] || "").trim();
          
          // Check for session header (e.g., "Sessione n.14")
          const sessionMatch = firstCell.match(/[Ss]essione\s*n?\.?\s*(\d+)/);
          if (sessionMatch) {
            if (currentSession) {
              result.coachingSessions.push(currentSession);
            }
            currentSession = {
              session_number: parseInt(sessionMatch[1]),
              week_start: new Date().toISOString().split("T")[0],
              week_end: new Date().toISOString().split("T")[0],
              successes: null,
              actions: [],
            };
          }

          // Check for week dates
          if (currentSession && firstCell.toLowerCase().includes("settimana")) {
            const dateMatch = String(row[1] || row[0]).match(/(\d{1,2})[\/\-](\d{1,2})[\/\-]?(\d{2,4})?/g);
            if (dateMatch && dateMatch.length >= 2) {
              // Parse Italian date format
            }
          }

          // Check for successes
          if (currentSession && firstCell.toLowerCase().includes("successi")) {
            currentSession.successes = String(row[1] || "").substring(0, 1000);
          }

          // Check for actions by area
          if (currentSession) {
            if (firstCell.toLowerCase().includes("organizzazione")) {
              currentSession.actions.push({
                area: "organizzazione",
                description: String(row[1] || row[0]).substring(0, 500),
              });
            } else if (firstCell.toLowerCase().includes("gestione") || firstCell.toLowerCase().includes("controllo")) {
              currentSession.actions.push({
                area: "gestione_controllo",
                description: String(row[1] || row[0]).substring(0, 500),
              });
            } else if (firstCell.toLowerCase().includes("vendite") || firstCell.toLowerCase().includes("scalare")) {
              currentSession.actions.push({
                area: "vendite_scalare",
                description: String(row[1] || row[0]).substring(0, 500),
              });
            }
          }
        }

        if (currentSession) {
          result.coachingSessions.push(currentSession);
        }
      }
    }

    result.years.sort((a, b) => b - a);

  } catch (error) {
    result.errors.push(`Errore parsing: ${error instanceof Error ? error.message : "Errore sconosciuto"}`);
  }

  return result;
}

export function getSheetNames(file: File): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const workbook = XLSX.read(buffer, { type: "array" });
        resolve(workbook.SheetNames);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
