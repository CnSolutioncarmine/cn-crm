/**
 * Regola unica per stabilire quando mostrare l'azione "Registra cartaceo"
 * (recupero a posteriori di un intervento svolto offline).
 *
 * Usata sia in TecnicoTicketPreview che in TecnicoTicketDetail per evitare
 * divergenze tra lista e dettaglio.
 */

interface CanRegisterPaperArgs {
  isTicketClosed: boolean;
  hasActiveSessionOnThisTicket: boolean;
  hasOtherActiveSession?: boolean;
}

export function canRegisterPaperIntervention({
  isTicketClosed,
  hasActiveSessionOnThisTicket,
  hasOtherActiveSession = false,
}: CanRegisterPaperArgs): boolean {
  // Si può registrare cartaceo solo se:
  // - il ticket NON è già chiuso
  // - non c'è una sessione attiva sullo stesso ticket
  // - non c'è una sessione attiva altrove (per evitare doppi conteggi)
  if (isTicketClosed) return false;
  if (hasActiveSessionOnThisTicket) return false;
  if (hasOtherActiveSession) return false;
  return true;
}

export function useCanRegisterPaper(args: CanRegisterPaperArgs): boolean {
  return canRegisterPaperIntervention(args);
}