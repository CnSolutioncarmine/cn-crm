---
name: page-format-a4-a5
description: Contratti stampanti supportano formato di conteggio A5 con conversione automatica 1 A4 = 2 A5
type: feature
---

I contratti stampanti (diretti/finanziati) possono fatturare in A4 (default) o A5. La MFP conta sempre in click A4: 1 click = 1 A4 = 2 A5.

Schema:
- `contracts.default_page_format` ('a4'|'a5')
- `copy_counter_groups.page_format` ('a4'|'a5')

Helper `src/lib/pageFormatConversion.ts`: `a4ToBilled`, `billedToA4`, `formatLabel`, `formatSuffix`, `formatCopies`.

Conversione applicata in `useCopyBillingMeterReadings.calculateCopiesWithValidation` e `useEstimatedCopies.calculateEstimatedCopiesForGroup`: il delta MFP (A4) viene moltiplicato per il fattore del gruppo prima di scrivere `copies_produced`.

`copy_billing_rows.copies_*` sono SEMPRE nell'unità del gruppo (A5 se gruppo A5). PDF contratto aggiunge "(formato A5)" alle righe copie.

Contratti esistenti restano 'a4' senza modifiche.
