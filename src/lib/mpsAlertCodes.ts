/**
 * MPS Monitor Alert Codes - Dizionario completo con traduzioni italiane
 * Basato su codici standard MIB per stampanti multifunzione
 */

// Suffissi comuni per le unità (offset 3-38 rispetto al base code)
const suffixTranslations: Record<number, string> = {
  3: "coperchio aperto",
  4: "coperchio chiuso",
  5: "interblocco aperto",
  6: "interblocco chiuso",
  7: "cambio configurazione",
  8: "inceppamento",
  9: "mancante",
  10: "vita quasi esaurita",
  11: "vita esaurita",
  12: "quasi vuoto/a",
  13: "vuoto/a",
  14: "quasi pieno/a",
  15: "pieno/a",
  16: "vicino al limite",
  17: "al limite",
  18: "aperto/a",
  19: "chiuso/a",
  20: "acceso/a",
  21: "spento/a",
  22: "offline",
  23: "risparmio energetico",
  24: "in riscaldamento",
  25: "aggiunto/a",
  26: "rimosso/a",
  27: "risorsa aggiunta",
  28: "risorsa rimossa",
  29: "errore recuperabile",
  30: "errore irreversibile",
  31: "errore di archiviazione recuperabile",
  32: "errore di archiviazione irreversibile",
  33: "guasto motore",
  34: "memoria esaurita",
  35: "temperatura troppo bassa",
  36: "temperatura troppo alta",
  37: "errore di temporizzazione",
  38: "guasto termistore",
};

// Nomi dispositivi finisher (base code → nome italiano)
const finisherDevices: Record<number, string> = {
  302: "Cucitrice",        // Stapler
  303: "Cucitrice a filo",  // Stitcher
  304: "Piegatrice",        // Folder
  305: "Rilegatrice",       // Binder
  306: "Taglierina",        // Trimmer
  307: "Fustellatrice",     // Die Cutter
  308: "Perforatrice",      // Puncher
  309: "Perforatore",       // Perforater
  310: "Taglierina longitudinale", // Slitter
  311: "Taglierina di separazione", // Separation Cutter
  312: "Stampante ausiliaria", // Imprinter
  313: "Confezionatrice",   // Wrapper
  314: "Fascettatrice",     // Bander
  315: "Crea buste",        // Make Envelope
  316: "Impilatore",        // Stacker
  317: "Rotatore fogli",    // Sheet Rotator
  318: "Inseritore",        // Inserter
};

// Codici base (1-1801) - traduzioni specifiche
const baseCodes: Record<number, string> = {
  1: "Altro",
  2: "Sconosciuto",
  3: "Coperchio aperto",
  4: "Coperchio chiuso",
  5: "Interblocco aperto",
  6: "Interblocco chiuso",
  7: "Cambio configurazione",
  8: "Inceppamento carta",
  9: "Componente mancante",
  10: "Componente quasi esaurito",
  11: "Componente esaurito",
  12: "Componente quasi vuoto",
  13: "Componente vuoto",
  14: "Componente quasi pieno",
  15: "Componente pieno",
  16: "Componente vicino al limite",
  17: "Componente al limite",
  18: "Componente aperto",
  19: "Componente chiuso",
  20: "Componente acceso",
  21: "Componente spento",
  22: "Componente offline",
  23: "Componente in risparmio energetico",
  24: "Componente in riscaldamento",
  25: "Componente aggiunto",
  26: "Componente rimosso",
  27: "Risorsa componente aggiunta",
  28: "Risorsa componente rimossa",
  29: "Guasto componente recuperabile",
  30: "Guasto componente irreversibile",
  31: "Errore archiviazione recuperabile",
  32: "Errore archiviazione irreversibile",
  33: "Guasto motore componente",
  34: "Memoria componente esaurita",
  35: "Temperatura componente troppo bassa",
  36: "Temperatura componente troppo alta",
  37: "Errore temporizzazione componente",
  38: "Guasto termistore componente",
  // Printer events (501-507)
  501: "Sportello aperto",
  502: "Sportello chiuso",
  503: "Accensione",
  504: "Spegnimento",
  505: "Reset NMS stampante",
  506: "Reset manuale stampante",
  507: "Stampante pronta",
  // Input media (801-813)
  801: "Vassoio carta mancante",
  802: "Cambio formato carta",
  803: "Cambio grammatura carta",
  804: "Cambio tipo carta",
  805: "Cambio colore carta",
  806: "Cambio modulo carta",
  807: "Carta in esaurimento",
  808: "Carta esaurita",
  809: "Richiesta cambio carta",
  810: "Richiesta alimentazione manuale",
  811: "Guasto posizione vassoio",
  812: "Guasto elevazione vassoio",
  813: "Impossibile alimentare il formato selezionato",
  // Output (901-904)
  901: "Vassoio uscita mancante",
  902: "Vassoio uscita quasi pieno",
  903: "Vassoio uscita pieno",
  904: "Errore selezione cassetta postale",
  // Marker/Fuser (1001-1005)
  1001: "Fusore sotto temperatura",
  1002: "Fusore surriscaldato",
  1003: "Errore temporizzazione fusore",
  1004: "Guasto termistore fusore",
  1005: "Regolazione qualità di stampa",
  // Consumables (1101-1115)
  1101: "Toner esaurito",
  1102: "Inchiostro esaurito",
  1103: "Nastro di stampa esaurito",
  1104: "Toner quasi esaurito",
  1105: "Inchiostro quasi esaurito",
  1106: "Nastro di stampa quasi esaurito",
  1107: "Vaschetta recupero toner quasi piena",
  1108: "Vaschetta recupero inchiostro quasi piena",
  1109: "Vaschetta recupero toner piena",
  1110: "Vaschetta recupero inchiostro piena",
  1111: "Tamburo quasi esaurito",
  1112: "Tamburo esaurito",
  1113: "Sviluppatore quasi esaurito",
  1114: "Sviluppatore esaurito",
  1115: "Cartuccia toner mancante",
  // Media path (1301-1304)
  1301: "Vassoio percorso carta mancante",
  1302: "Vassoio percorso carta quasi pieno",
  1303: "Vassoio percorso carta pieno",
  1304: "Impossibile stampare fronte-retro con la carta selezionata",
  // Interpreter (1501-1509)
  1501: "Aumento memoria interprete",
  1502: "Riduzione memoria interprete",
  1503: "Cartuccia interprete aggiunta",
  1504: "Cartuccia interprete rimossa",
  1505: "Risorsa interprete aggiunta",
  1506: "Risorsa interprete rimossa",
  1507: "Risorsa interprete non disponibile",
  1509: "Pagina complessa rilevata",
  // Alert (1801)
  1801: "Rimozione voce di modifica binaria",
};

/**
 * Traduce un codice numerico MPS nel messaggio italiano corrispondente
 */
function translateCode(code: number): string | null {
  // Check base codes first
  if (baseCodes[code]) return baseCodes[code];

  // Check finisher devices (30203-31838)
  if (code >= 30203 && code <= 31838) {
    const deviceBase = Math.floor(code / 100);
    const suffix = code % 100;
    const deviceName = finisherDevices[deviceBase];
    const suffixText = suffixTranslations[suffix];
    if (deviceName && suffixText) {
      return `${deviceName}: ${suffixText}`;
    }
  }

  return null;
}

// Mappa testo inglese → italiano per matching esatto (case-insensitive)
const textTranslations: Record<string, string> = {
  // Device status from MPS Monitor API
  "ready": "Pronta",
  "idle": "Inattiva",
  "printing": "In stampa",
  "warming up": "In riscaldamento",
  "power save": "Risparmio energetico",
  "power saver": "Risparmio energetico",
  "sleep": "In sospensione",
  "sleep mode": "Modalità sospensione",
  "standby": "Standby",
  "offline": "Non in linea",
  "online": "In linea",
  "running": "In funzione",
  "busy": "Occupata",
  "waiting": "In attesa",
  "stopped": "Ferma",
  "shutdown": "Spenta",
  "down": "Non disponibile",
  "other": "Altro",
  "unknown": "Sconosciuto",
  "testing": "In test",
  "not available": "Non disponibile",
  "energy saving": "Risparmio energetico",
  "energy save": "Risparmio energetico",
  "deep sleep": "Sospensione profonda",
  "scanning": "In scansione",
  "copying": "In copia",
  "faxing": "Invio fax",
  // Errors
  "jam": "Inceppamento carta",
  "paper jam": "Inceppamento carta",
  "cover open": "Coperchio aperto",
  "door open": "Sportello aperto",
  "toner empty": "Toner esaurito",
  "toner low": "Toner in esaurimento",
  "toner almost empty": "Toner quasi esaurito",
  "ink empty": "Inchiostro esaurito",
  "ink low": "Inchiostro in esaurimento",
  "paper empty": "Carta esaurita",
  "paper low": "Carta in esaurimento",
  "load paper": "Caricare carta",
  "add paper": "Aggiungere carta",
  "no paper": "Carta assente",
  "out of paper": "Carta esaurita",
  "paper out": "Carta esaurita",
  "replace toner": "Sostituire toner",
  "replace drum": "Sostituire tamburo",
  "replace fuser": "Sostituire fusore",
  "waste toner full": "Vaschetta recupero toner piena",
  "waste toner almost full": "Vaschetta recupero toner quasi piena",
  "waste toner near full": "Vaschetta recupero toner quasi piena",
  "drum life over": "Tamburo esaurito",
  "drum almost over": "Tamburo quasi esaurito",
  "fuser life over": "Fusore esaurito",
  "maintenance required": "Manutenzione necessaria",
  "service required": "Assistenza necessaria",
  "error": "Errore",
  "fatal error": "Errore critico",
  "hardware error": "Errore hardware",
  "scanner error": "Errore scanner",
  // Common panel messages
  "ready to print": "Pronta per la stampa",
  "processing": "In elaborazione",
  "canceling": "Annullamento in corso",
  "initializing": "Inizializzazione",
  "calibrating": "Calibrazione in corso",
  "cleaning": "Pulizia in corso",
  "supply low": "Materiale in esaurimento",
  "supply empty": "Materiale esaurito",
  "mismatch": "Formato non corrispondente",
  "paper mismatch": "Formato carta non corrispondente",
  "size mismatch": "Formato non corrispondente",
  "tray empty": "Vassoio vuoto",
  "output full": "Vassoio uscita pieno",
  "output tray full": "Vassoio uscita pieno",
  "check paper path": "Controllare percorso carta",
  "close cover": "Chiudere coperchio",
  "close door": "Chiudere sportello",
  "open cover": "Aprire coperchio",
};

// Keywords parziali per matching nel testo (ordinate per lunghezza decrescente per match più specifico)
const partialTranslations: [RegExp, string][] = [
  // Consumabili
  [/\bmarker toner empty\b/i, "Toner esaurito"],
  [/\bmarker toner almost empty\b/i, "Toner quasi esaurito"],
  [/\bmarker ink empty\b/i, "Inchiostro esaurito"],
  [/\bmarker ink almost empty\b/i, "Inchiostro quasi esaurito"],
  [/\bmarker opc life over\b/i, "Tamburo esaurito"],
  [/\bmarker opc life almost over\b/i, "Tamburo quasi esaurito"],
  [/\bmarker developer empty\b/i, "Sviluppatore esaurito"],
  [/\bmarker developer almost empty\b/i, "Sviluppatore quasi esaurito"],
  [/\bmarker waste toner.+full\b/i, "Vaschetta recupero toner piena"],
  [/\bmarker waste toner.+almost full\b/i, "Vaschetta recupero toner quasi piena"],
  [/\bmarker waste ink.+full\b/i, "Vaschetta recupero inchiostro piena"],
  [/\bmarker fuser under temperature\b/i, "Fusore sotto temperatura"],
  [/\bmarker fuser over temperature\b/i, "Fusore surriscaldato"],
  [/\bmarker fuser\b/i, "Errore fusore"],
  [/\bmarker adjusting\b/i, "Regolazione qualità di stampa"],
  [/\btoner cartridge missing\b/i, "Cartuccia toner mancante"],
  [/\bprint ribbon\b/i, "Nastro di stampa"],
  // Input
  [/\binput media supply low\b/i, "Carta in esaurimento"],
  [/\binput media supply empty\b/i, "Carta esaurita"],
  [/\binput media tray missing\b/i, "Vassoio carta mancante"],
  [/\binput manual input request\b/i, "Richiesta alimentazione manuale"],
  [/\binput.+size change\b/i, "Cambio formato carta"],
  [/\binput.+type change\b/i, "Cambio tipo carta"],
  [/\binput.+cannot feed\b/i, "Impossibile alimentare il formato selezionato"],
  // Output
  [/\boutput.+tray full\b/i, "Vassoio uscita pieno"],
  [/\boutput.+almost full\b/i, "Vassoio uscita quasi pieno"],
  [/\boutput.+tray missing\b/i, "Vassoio uscita mancante"],
  // Media path
  [/\bmedia path.+cannot duplex\b/i, "Impossibile stampare fronte-retro"],
  // Generic
  [/\bsubunit life almost over\b/i, "Componente quasi esaurito"],
  [/\bsubunit life over\b/i, "Componente esaurito"],
  [/\bsubunit missing\b/i, "Componente mancante"],
  [/\bsubunit.+failure\b/i, "Guasto componente"],
  [/\bcover open\b/i, "Coperchio aperto"],
  [/\bcover closed\b/i, "Coperchio chiuso"],
  [/\bdoor open\b/i, "Sportello aperto"],
  [/\bdoor closed\b/i, "Sportello chiuso"],
  [/\bjam\b/i, "Inceppamento carta"],
  [/\bpower up\b/i, "Accensione"],
  [/\bpower down\b/i, "Spegnimento"],
  [/\bwarming up\b/i, "In riscaldamento"],
  [/\bpower sav/i, "Risparmio energetico"],
];

/**
 * Traduce un messaggio MPS in italiano.
 * Gestisce:
 * - Codici numerici (es. "1101" → "Toner esaurito")
 * - Testi inglesi noti (es. "Cover Open" → "Coperchio aperto")
 * - Matching parziale per testi liberi dal pannello
 * - Restituisce il testo originale se non trova corrispondenze
 */
export function translateMPSMessage(message: string | null | undefined): string {
  if (!message) return "";

  const trimmed = message.trim();
  if (!trimmed) return "";

  // 1. Prova come codice numerico
  const numCode = parseInt(trimmed, 10);
  if (!isNaN(numCode) && String(numCode) === trimmed) {
    const translated = translateCode(numCode);
    if (translated) return translated;
  }

  // 2. Match esatto (case-insensitive)
  const lower = trimmed.toLowerCase();
  if (textTranslations[lower]) {
    return textTranslations[lower];
  }

  // 3. Match parziale
  for (const [regex, translation] of partialTranslations) {
    if (regex.test(trimmed)) {
      return translation;
    }
  }

  // 4. Fallback: restituisce il testo originale
  return trimmed;
}
