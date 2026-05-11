/**
 * Conversione formato pagina per contratti stampanti.
 * La MFP conta sempre in click A4. I gruppi A5 esprimono incluse/eccedenze/prezzi
 * in pagine A5: 1 A4 = 2 A5.
 */
export type PageFormat = "a4" | "a5";

export const FORMAT_FACTOR: Record<PageFormat, number> = { a4: 1, a5: 2 };

export const formatLabel = (f: PageFormat | string | null | undefined): string =>
  (f ?? "a4") === "a5" ? "A5" : "A4";

export const normalizeFormat = (f: string | null | undefined): PageFormat =>
  f === "a5" ? "a5" : "a4";

/** Converte un delta di click A4 (lettura MFP) nelle unità di fatturazione del gruppo. */
export const a4ToBilled = (a4Delta: number, fmt: PageFormat | string | null | undefined): number =>
  Math.round((a4Delta || 0) * FORMAT_FACTOR[normalizeFormat(fmt)]);

/** Converte una quantità nelle unità di fatturazione del gruppo in click A4 equivalenti. */
export const billedToA4 = (qty: number, fmt: PageFormat | string | null | undefined): number =>
  (qty || 0) / FORMAT_FACTOR[normalizeFormat(fmt)];

/** Suffisso da appendere a label quantità (es. "Copie incluse (A5)"). */
export const formatSuffix = (f: PageFormat | string | null | undefined): string =>
  normalizeFormat(f) === "a5" ? " (A5)" : "";

/** Etichetta descrittiva per PDF/UI (es. "2.000 stampe formato A5"). */
export const formatCopies = (qty: number, f: PageFormat | string | null | undefined): string =>
  `${(qty || 0).toLocaleString("it-IT")} stampe formato ${formatLabel(f)}`;
