---
name: Force Billable Override
description: Override "Forza addebito" su ticket coperti da contratto/carnet con trigger DB e fallback voci billing
type: feature
---

Trigger BEFORE UPDATE `sync_force_billable_override` su tickets:
- Override ON (false→true): salva `billable` in `force_billable_previous_billable`, imposta `billable=true`, `billing_status='pending'` (se non 'billed'), `force_billable_at=now()`.
- Override OFF (true→false): ripristina `billable` originale, azzera reason/at/by/previous.

UI `TicketBillingPanel.tsx`:
- `forceBillableOverride=true` salta i branch contract/carnet → cade nel ramo standard `BillableItemsList`.
- Se nessun labor/material registrato → voce placeholder "Manodopera intervento (addebito forzato)" basata su `labor_hours` (fallback 1h) × hourly_rate del listino.
- Banner ambra con motivo + pulsante "Annulla".

Aggregazioni costi (mps-billing-sync, useAgentRevenue) leggono `billable` standard → trigger rende l'override trasparente.
