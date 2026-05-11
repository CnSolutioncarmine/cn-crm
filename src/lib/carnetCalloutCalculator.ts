/**
 * Calcola i minuti di diritto di chiamata per contratti carnet.
 * 
 * Regole:
 * - Napoli e provincia (NA): 0 minuti (esente)
 * - Fuori provincia: 1 minuto per km, formula: km andata + mezzo ritorno
 *   Esempio: 50 km → 50 + 25 = 75 minuti
 */

export function calculateCarnetCalloutMinutes(
  province: string | null | undefined,
  distanceKm: number
): number {
  // Napoli e provincia: esente
  if (!province || province.toUpperCase() === "NA") {
    return 0;
  }

  // Fuori provincia: andata + mezzo ritorno
  return Math.ceil(distanceKm + distanceKm / 2);
}

export function formatCalloutInfo(
  province: string | null | undefined,
  distanceKm: number | null
): { minutes: number; label: string; isExempt: boolean } {
  if (!province || province.toUpperCase() === "NA") {
    return {
      minutes: 0,
      label: "Napoli e provincia: esente",
      isExempt: true,
    };
  }

  const minutes = distanceKm ? calculateCarnetCalloutMinutes(province, distanceKm) : 0;

  return {
    minutes,
    label: distanceKm
      ? `Fuori provincia: ${minutes} min (${Math.round(distanceKm)} km x 1.5)`
      : "Fuori provincia: calcolo distanza non disponibile",
    isExempt: false,
  };
}

export function calloutMinutesToHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}
