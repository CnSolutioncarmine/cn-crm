import { Canvas, Textbox, Rect, Circle, Line, FabricImage, Group, FabricObject } from "fabric";

export type ElementType = 
  | "text" 
  | "heading" 
  | "paragraph" 
  | "rectangle" 
  | "circle" 
  | "line" 
  | "image" 
  | "field_text" 
  | "field_checkbox" 
  | "field_signature" 
  | "field_date"
  | "variable";

export interface ElementConfig {
  type: ElementType;
  label: string;
  icon: string;
  category: string;
}

export const ELEMENT_PALETTE: ElementConfig[] = [
  // Testi
  { type: "heading", label: "Titolo", icon: "Type", category: "Testi" },
  { type: "text", label: "Testo", icon: "AlignLeft", category: "Testi" },
  { type: "paragraph", label: "Paragrafo", icon: "FileText", category: "Testi" },
  // Forme
  { type: "rectangle", label: "Rettangolo", icon: "Square", category: "Forme" },
  { type: "circle", label: "Cerchio", icon: "Circle", category: "Forme" },
  { type: "line", label: "Linea", icon: "Minus", category: "Forme" },
  // Media
  { type: "image", label: "Immagine", icon: "Image", category: "Media" },
  // Campi Form
  { type: "field_text", label: "Campo Testo", icon: "TextCursorInput", category: "Campi" },
  { type: "field_checkbox", label: "Checkbox", icon: "CheckSquare", category: "Campi" },
  { type: "field_signature", label: "Firma", icon: "PenTool", category: "Campi" },
  { type: "field_date", label: "Data", icon: "Calendar", category: "Campi" },
  // Variabili
  { type: "variable", label: "Variabile CRM", icon: "Database", category: "Dati" },
];

export function createElement(type: ElementType, options?: { text?: string; x?: number; y?: number }): FabricObject {
  const x = options?.x ?? 100;
  const y = options?.y ?? 100;

  switch (type) {
    case "heading":
      return new Textbox(options?.text || "Titolo", {
        left: x, top: y, width: 300,
        fontSize: 24, fontWeight: "bold",
        fontFamily: "Helvetica",
        fill: "#1a1a1a",
        editable: true,
      });

    case "text":
      return new Textbox(options?.text || "Testo", {
        left: x, top: y, width: 200,
        fontSize: 14,
        fontFamily: "Helvetica",
        fill: "#333333",
        editable: true,
      });

    case "paragraph":
      return new Textbox(
        options?.text || "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
        {
          left: x, top: y, width: 400,
          fontSize: 11,
          fontFamily: "Helvetica",
          fill: "#444444",
          lineHeight: 1.4,
          editable: true,
        }
      );

    case "rectangle":
      return new Rect({
        left: x, top: y,
        width: 150, height: 80,
        fill: "transparent",
        stroke: "#333333",
        strokeWidth: 1,
        rx: 4, ry: 4,
      });

    case "circle":
      return new Circle({
        left: x, top: y,
        radius: 40,
        fill: "transparent",
        stroke: "#333333",
        strokeWidth: 1,
      });

    case "line":
      return new Line([x, y, x + 200, y], {
        stroke: "#333333",
        strokeWidth: 1,
      });

    case "field_text": {
      const border = new Rect({
        width: 200, height: 30,
        fill: "#f9f9f9",
        stroke: "#cccccc",
        strokeWidth: 1,
        rx: 3, ry: 3,
      });
      const label = new Textbox("Campo di testo", {
        width: 190, fontSize: 10,
        fill: "#999999",
        fontFamily: "Helvetica",
        left: 5, top: 8,
        editable: true,
      });
      const group = new Group([border, label], {
        left: x, top: y,
        subTargetCheck: true,
      });
      (group as any).__elementType = "field_text";
      (group as any).__fieldName = "field_" + Date.now();
      return group;
    }

    case "field_checkbox": {
      const box = new Rect({
        width: 18, height: 18,
        fill: "#ffffff",
        stroke: "#666666",
        strokeWidth: 1.5,
        rx: 3, ry: 3,
      });
      const labelText = new Textbox("Opzione", {
        width: 150, fontSize: 11,
        fill: "#333333",
        fontFamily: "Helvetica",
        left: 24, top: 2,
        editable: true,
      });
      const group = new Group([box, labelText], {
        left: x, top: y,
        subTargetCheck: true,
      });
      (group as any).__elementType = "field_checkbox";
      (group as any).__fieldName = "checkbox_" + Date.now();
      return group;
    }

    case "field_signature": {
      const border = new Rect({
        width: 250, height: 80,
        fill: "#fafafa",
        stroke: "#aaaaaa",
        strokeWidth: 1,
        strokeDashArray: [4, 4],
      });
      const label = new Textbox("Firma qui", {
        width: 240, fontSize: 10,
        fill: "#aaaaaa",
        fontFamily: "Helvetica",
        left: 5, top: 60,
        textAlign: "center",
        editable: true,
      });
      const group = new Group([border, label], {
        left: x, top: y,
        subTargetCheck: true,
      });
      (group as any).__elementType = "field_signature";
      (group as any).__fieldName = "signature_" + Date.now();
      return group;
    }

    case "field_date": {
      const border = new Rect({
        width: 140, height: 30,
        fill: "#f9f9f9",
        stroke: "#cccccc",
        strokeWidth: 1,
        rx: 3, ry: 3,
      });
      const label = new Textbox("GG/MM/AAAA", {
        width: 130, fontSize: 10,
        fill: "#999999",
        fontFamily: "Helvetica",
        left: 5, top: 8,
        editable: true,
      });
      const group = new Group([border, label], {
        left: x, top: y,
        subTargetCheck: true,
      });
      (group as any).__elementType = "field_date";
      (group as any).__fieldName = "date_" + Date.now();
      return group;
    }

    case "variable":
      return new Textbox(options?.text || "{{variabile}}", {
        left: x, top: y, width: 180,
        fontSize: 12,
        fontFamily: "Helvetica",
        fill: "#2962FF",
        backgroundColor: "#E3F2FD",
        editable: true,
      });

    default:
      return new Textbox("Elemento", {
        left: x, top: y, width: 100,
        fontSize: 12,
      });
  }
}
