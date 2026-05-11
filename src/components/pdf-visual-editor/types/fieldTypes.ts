// Phase 2: Conditional Logic Types
// Phase 5: Advanced Field Types

export type FieldDataType = 
  | "text" | "number" | "date" | "time" | "email" | "phone"
  | "currency" | "percentage" | "boolean" | "select" | "textarea";

export type ConditionOperator = 
  | "equals" | "not_equals" | "contains" | "not_contains"
  | "greater_than" | "less_than" | "greater_equal" | "less_equal"
  | "is_empty" | "is_not_empty" | "in_list";

export type ConditionAction = 
  | "show" | "hide" | "require" | "unrequire"
  | "set_value" | "set_color" | "set_style" | "calculate";

export interface FieldCondition {
  id: string;
  sourceFieldName: string;
  operator: ConditionOperator;
  value: string;
  action: ConditionAction;
  actionValue?: string; // for set_value, set_color, etc.
}

export interface FieldValidation {
  type: "required" | "min_length" | "max_length" | "min_value" | "max_value" | "regex" | "custom";
  value: string;
  message: string;
}

export interface FieldFormula {
  expression: string; // e.g., "{field_price} * {field_quantity}"
  resultType: FieldDataType;
  format?: string; // e.g., "€ #,##0.00"
}

export interface InputMask {
  type: "phone" | "fiscal_code" | "vat" | "iban" | "date" | "time" | "currency" | "custom";
  pattern?: string; // regex pattern for custom
  placeholder?: string;
}

export interface FieldConfig {
  fieldName: string;
  label: string;
  dataType: FieldDataType;
  placeholder?: string;
  defaultValue?: string;
  required: boolean;
  readonly: boolean;
  
  // Validation (Phase 5)
  validations: FieldValidation[];
  inputMask?: InputMask;
  
  // Conditional logic (Phase 2)
  conditions: FieldCondition[];
  
  // Formulas (Phase 5)
  formula?: FieldFormula;
  
  // Concatenation (Phase 5)
  concatenation?: {
    fields: string[];
    separator: string;
  };
  
  // Select options
  selectOptions?: { label: string; value: string }[];
  
  // CRM variable binding
  crmVariable?: string;
}

// Default field config
export function createDefaultFieldConfig(fieldName: string): FieldConfig {
  return {
    fieldName,
    label: fieldName,
    dataType: "text",
    required: false,
    readonly: false,
    validations: [],
    conditions: [],
  };
}

// Evaluate a single condition
export function evaluateCondition(
  condition: FieldCondition,
  fieldValues: Record<string, string>
): boolean {
  const sourceValue = fieldValues[condition.sourceFieldName] ?? "";
  const compareValue = condition.value;

  switch (condition.operator) {
    case "equals": return sourceValue === compareValue;
    case "not_equals": return sourceValue !== compareValue;
    case "contains": return sourceValue.includes(compareValue);
    case "not_contains": return !sourceValue.includes(compareValue);
    case "greater_than": return Number(sourceValue) > Number(compareValue);
    case "less_than": return Number(sourceValue) < Number(compareValue);
    case "greater_equal": return Number(sourceValue) >= Number(compareValue);
    case "less_equal": return Number(sourceValue) <= Number(compareValue);
    case "is_empty": return !sourceValue || sourceValue.trim() === "";
    case "is_not_empty": return !!sourceValue && sourceValue.trim() !== "";
    case "in_list": return compareValue.split(",").map(s => s.trim()).includes(sourceValue);
    default: return false;
  }
}

// Evaluate formula expression
export function evaluateFormula(
  formula: FieldFormula,
  fieldValues: Record<string, string>
): string {
  try {
    let expression = formula.expression;
    // Replace field references with values
    const fieldRefs = expression.match(/\{([^}]+)\}/g) || [];
    for (const ref of fieldRefs) {
      const fieldName = ref.slice(1, -1);
      const value = fieldValues[fieldName] ?? "0";
      expression = expression.replace(ref, String(Number(value) || 0));
    }
    // Safe eval using Function constructor
    const result = new Function(`return (${expression})`)();
    
    if (formula.format && formula.resultType === "currency") {
      return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(result);
    }
    if (formula.resultType === "percentage") {
      return `${Number(result).toFixed(2)}%`;
    }
    return String(result);
  } catch {
    return "ERRORE";
  }
}

// Validate a field value
export function validateField(
  value: string,
  config: FieldConfig
): string | null {
  for (const v of config.validations) {
    switch (v.type) {
      case "required":
        if (!value || !value.trim()) return v.message || "Campo obbligatorio";
        break;
      case "min_length":
        if (value.length < Number(v.value)) return v.message || `Minimo ${v.value} caratteri`;
        break;
      case "max_length":
        if (value.length > Number(v.value)) return v.message || `Massimo ${v.value} caratteri`;
        break;
      case "min_value":
        if (Number(value) < Number(v.value)) return v.message || `Valore minimo: ${v.value}`;
        break;
      case "max_value":
        if (Number(value) > Number(v.value)) return v.message || `Valore massimo: ${v.value}`;
        break;
      case "regex":
        if (!new RegExp(v.value).test(value)) return v.message || "Formato non valido";
        break;
    }
  }
  return null;
}

// Input mask patterns
export const INPUT_MASKS: Record<string, { pattern: string; placeholder: string }> = {
  phone: { pattern: "\\+?[0-9\\s\\-]{8,15}", placeholder: "+39 XXX XXX XXXX" },
  fiscal_code: { pattern: "[A-Z]{6}[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}[A-Z]", placeholder: "RSSMRA80A01H501U" },
  vat: { pattern: "[0-9]{11}", placeholder: "01234567890" },
  iban: { pattern: "[A-Z]{2}[0-9]{2}[A-Z0-9]{23,27}", placeholder: "IT60X0542811101000000123456" },
  date: { pattern: "[0-9]{2}/[0-9]{2}/[0-9]{4}", placeholder: "GG/MM/AAAA" },
  time: { pattern: "[0-9]{2}:[0-9]{2}", placeholder: "HH:MM" },
  currency: { pattern: "[0-9]+([,.][0-9]{1,2})?", placeholder: "0,00" },
};
