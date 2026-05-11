---
name: RT Admin Close Override
description: Bypass OTP per chiusura amministrativa ticket lato Resp. Tecnico con motivazione obbligatoria
type: feature
---

`RTCloseTicketWizard.tsx` step `confirm`: se `billable=true` e OTP non verificato, card ambra con Switch "Chiusura amministrativa (skip OTP)".

- Switch ON → step `otp` rimosso da visibleSteps
- Motivazione obbligatoria min 10 char (preset rapidi disponibili)
- Submit: `close_log_with_otp` con `p_closure_method='override_admin'` (enum closure_method_type)
- Note chiusura includono `[CHIUSURA AMMINISTRATIVA] Motivazione: ...`
- Activity chiusura: subject "Chiusura amministrativa LOG ...", `activity_origin='admin_override_closure'`

Step `counters` nascosto se `!effectiveMachineId` o `ticket_type IN ('formazione','altro','ritiro')`.

`canProceedFromIntervention` rilassato per `resolution_type IN ('installation','deferred')`: `solution_applied` opzionale.

RPC `close_log_with_otp` aggiornata: `override_admin` richiede motivazione min 10 char nelle note, bypassa check OTP.
