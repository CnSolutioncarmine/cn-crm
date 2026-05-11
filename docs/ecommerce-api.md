# Documentazione API E-commerce — CN Solution

**Versione:** 1.0  
**Ultimo aggiornamento:** 2026-02-16  
**Base URL:** `https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1`  
**Company ID:** `aaf43813-6d3c-471f-abe2-eeb95dd743aa`

---

## Sommario

1. [Informazioni Generali](#1-informazioni-generali)
2. [ecommerce-catalog](#2-ecommerce-catalog) — Catalogo prodotti, dettaglio, prezzi, CMS
3. [ecommerce-customer-profile](#3-ecommerce-customer-profile) — Profilo cliente unificato (lettura + scrittura)
4. [ecommerce-payment-methods](#4-ecommerce-payment-methods) — Metodi di pagamento autorizzati
5. [ecommerce-shipping](#5-ecommerce-shipping) — Calcolo spedizione in tempo reale
6. [ecommerce-checkout](#6-ecommerce-checkout) — Creazione ordine e pagamento
7. [ecommerce-verify-payment](#7-ecommerce-verify-payment) — Verifica stato pagamento Stripe
8. [Flusso di Integrazione Consigliato](#8-flusso-di-integrazione-consigliato)
9. [Vincoli di Acquisto](#9-vincoli-di-acquisto)
10. [Codici di Errore Comuni](#10-codici-di-errore-comuni)

---

## 1. Informazioni Generali

### Headers comuni

| Header | Valore | Note |
|--------|--------|------|
| `apikey` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM` | Obbligatorio per tutte le chiamate |
| `Authorization` | `Bearer {JWT_TOKEN}` | Solo per endpoint autenticati |
| `Content-Type` | `application/json` | Per richieste POST |

### Formato risposte

- **Formato:** JSON
- **Valuta:** EUR
- **Prezzi:** Decimali (es. `12.50`, NON centesimi)
- **IVA:** Separata — i prezzi base sono sempre **IVA esclusa** (`price_ex_vat`)

### Autenticazione

L'autenticazione avviene tramite Supabase Auth. Il frontend deve:
1. Effettuare signup/login tramite Supabase Auth SDK
2. Ottenere il JWT token dalla sessione
3. Passare il token nell'header `Authorization: Bearer {token}`

### Normalizzazione P.IVA (VAT Number)

> **⚠️ Importante:** Il sistema normalizza automaticamente la Partita IVA rimuovendo il prefisso paese di 2 lettere (es. `IT`, `DE`, `FR`) prima di effettuare il matching con i record CRM.

| Input utente | Valore normalizzato | Match nel CRM |
|-------------|---------------------|---------------|
| `IT10553711218` | `10553711218` | ✅ `10553711218` |
| `DE123456789` | `123456789` | ✅ `123456789` |
| `10553711218` | `10553711218` | ✅ `10553711218` |

**Dove si applica:**
- **`ecommerce-customer-profile`** (GET): risoluzione client CRM, filtro ordini per P.IVA, sync ordini guest
- **`ecommerce-payment-methods`** (GET): risoluzione client CRM per metodi di pagamento
- **Frontend (`useEcommerceAuth`)**: matching client per prezzi personalizzati

**Logica di normalizzazione:**
```javascript
function normalizeVat(vat) {
  if (!vat) return null;
  return vat.replace(/^[A-Z]{2}/i, "").trim();
}
```

**Implicazioni per il frontend esterno:**
- Il frontend può salvare la P.IVA con o senza prefisso paese (es. `IT10553711218` o `10553711218`)
- Il backend normalizzerà automaticamente prima del matching
- Il campo `vat_number` nel profilo utente mantiene il valore originale inserito dall'utente
- Il campo `vat_number` nel CRM clients contiene solo la parte numerica (senza prefisso)

---

## 2. ecommerce-catalog

Catalogo prodotti con filtri, ricerca, dettaglio prodotto, prezzi personalizzati e pagine CMS.

**Endpoint:** `GET /ecommerce-catalog`  
**Autenticazione:** Non richiesta (pubblico)

### 2.1 Catalogo prodotti (lista)

Restituisce una lista paginata di prodotti con filtri gerarchici e per attributo.

#### Parametri query

| Parametro | Tipo | Obbligatorio | Descrizione |
|-----------|------|:---:|-------------|
| `company_id` | string | ✅ | ID azienda (`aaf43813-6d3c-471f-abe2-eeb95dd743aa`) |
| `page` | int | | Pagina corrente (default: `1`) |
| `limit` | int | | Prodotti per pagina (default: `24`, max: `100`) |
| `search` | string | | Ricerca testo su nome, SKU, descrizione, brand |
| `category` | string | | Filtro per macro-categoria (es. `cancelleria`, `carta`) |
| `group` | string | | Filtro per gruppo (sotto-categoria) |
| `subgroup` | string | | Filtro per sotto-gruppo |
| `brand` | string | | Filtro per marca (valori multipli separati da virgola) |
| `colore` | string | | Filtro attributo colore (multipli separati da virgola) |
| `formato` | string | | Filtro attributo formato |
| `materiale` | string | | Filtro attributo materiale |
| `grammatura` | string | | Filtro attributo grammatura |
| `punta` | string | | Filtro attributo punta |
| `capacita` | string | | Filtro attributo capacità |
| `fogli` | string | | Filtro attributo fogli |
| `dimensione` | string | | Filtro attributo dimensione |
| `client_id` | string | | ID cliente CRM per prezzi personalizzati |
| `promo` | `true` | | Mostra solo prodotti in promozione |
| `refresh` | `true` | | Forza refresh cache server |

#### Risposta

```json
{
  "products": [
    {
      "id": "uuid",
      "sku": "ABC123",
      "name": "Penna BIC Cristal",
      "description": "Penna a sfera classica",
      "brand": "BIC",
      "product_category": "scrittura",
      "image_url": "https://...",
      "price_ex_vat": 0.85,
      "vat_rate": 22,
      "vat_amount": 0.19,
      "recommended_sale_price": 1.04,
      "has_custom_price": false,
      "stock_quantity": 150,
      "is_new": false,
      "marked_new_at": null,
      "product_status": "stock",
      "next_arrival_date": null,
      "is_promo": false,
      "promo_end_date": null,
      "discount_percent": 0,
      "regular_price_ex_vat": null,
      "technical_specs": {
        "attributes": { "colore": "Blu", "punta": "Media" },
        "filters": { "colore": "Blu" },
        "group_name": "Penne a Sfera",
        "subgroup_name": "Penne Classiche",
        "min_qty": 1,
        "qty_per_unit": 50,
        "selling_unit": "scatola",
        "multiple_qty": 1
      }
    }
  ],
  "total": 1234,
  "filters": {
    "categories": [
      {
        "id": "cancelleria",
        "label": "Cancelleria",
        "count": 450,
        "groups": [
          {
            "value": "Penne a Sfera",
            "count": 120,
            "subgroups": [
              { "value": "Penne Classiche", "count": 45 }
            ]
          }
        ]
      }
    ],
    "colore": [{ "value": "Blu", "count": 80 }],
    "formato": [],
    "grammatura": [],
    "materiale": [],
    "punta": [{ "value": "Media", "count": 60 }],
    "capacita": [],
    "fogli": [],
    "dimensione": [],
    "brand": [{ "value": "BIC", "count": 95 }]
  },
  "pagination": {
    "page": 1,
    "limit": 24,
    "totalPages": 52
  },
  "priceList": null
}
```

#### cURL esempio — Lista catalogo

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-catalog?company_id=aaf43813-6d3c-471f-abe2-eeb95dd743aa&page=1&limit=24&category=cancelleria&colore=Blu" \
  -H "apikey: YOUR_ANON_KEY"
```

#### cURL esempio — Lista con prezzi personalizzati

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-catalog?company_id=aaf43813-6d3c-471f-abe2-eeb95dd743aa&client_id=CLIENT_UUID" \
  -H "apikey: YOUR_ANON_KEY"
```

### 2.2 Dettaglio singolo prodotto

Restituisce i dettagli completi di un prodotto, inclusi i prezzi a scaglioni.

#### Parametri query

| Parametro | Tipo | Obbligatorio | Descrizione |
|-----------|------|:---:|-------------|
| `company_id` | string | ✅ | ID azienda |
| `product_id` | string | ✅ | UUID del prodotto |
| `client_id` | string | | ID cliente CRM per prezzi personalizzati |

#### Risposta

```json
{
  "product": {
    "id": "uuid",
    "sku": "ABC123",
    "name": "Penna BIC Cristal",
    "price_ex_vat": 0.85,
    "vat_rate": 22,
    "vat_amount": 0.19,
    "recommended_sale_price": 1.04,
    "technical_specs": {
      "attributes": { "colore": "Blu" },
      "filters": { "colore": "Blu" },
      "group_name": "Penne a Sfera",
      "subgroup_name": "Penne Classiche",
      "min_qty": 1,
      "qty_per_unit": 50,
      "selling_unit": "scatola",
      "multiple_qty": 1
    }
  },
  "price_tiers": [
    { "min_quantity": 1, "unit_price": 0.85, "discount_percent": 0, "savings_percent": 0 },
    { "min_quantity": 10, "unit_price": 0.75, "discount_percent": 5, "savings_percent": 12 },
    { "min_quantity": 50, "unit_price": 0.65, "discount_percent": 10, "savings_percent": 24 }
  ]
}
```

#### cURL esempio — Dettaglio prodotto

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-catalog?company_id=aaf43813-6d3c-471f-abe2-eeb95dd743aa&product_id=PRODUCT_UUID" \
  -H "apikey: YOUR_ANON_KEY"
```

### 2.3 Pagine CMS

Restituisce il contenuto di una pagina CMS (es. Chi Siamo, Condizioni, FAQ).

#### Parametri query

| Parametro | Tipo | Obbligatorio | Descrizione |
|-----------|------|:---:|-------------|
| `company_id` | string | ✅ | ID azienda |
| `page_slug` | string | ✅ | Slug della pagina (es. `chi-siamo`, `condizioni-vendita`) |

#### Risposta

```json
{
  "page": {
    "slug": "chi-siamo",
    "title": "Chi Siamo",
    "seo_title": "CN Solution - Chi Siamo",
    "seo_description": "Scopri la nostra azienda...",
    "content": { "blocks": [...] },
    "updated_at": "2026-01-15T10:30:00Z"
  }
}
```

#### cURL esempio — Pagina CMS

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-catalog?company_id=aaf43813-6d3c-471f-abe2-eeb95dd743aa&page_slug=chi-siamo" \
  -H "apikey: YOUR_ANON_KEY"
```

---

## 3. ecommerce-customer-profile

Endpoint unificato per leggere e scrivere dati del profilo cliente, indirizzi, ordini e metodi di pagamento.

**Endpoint:** `/ecommerce-customer-profile`  
**Autenticazione:** ✅ Richiesta (JWT Bearer token)

### 3.1 Lettura profilo completo (GET)

Restituisce in un'unica chiamata: profilo utente, associazione CRM, listino prezzi, indirizzi, metodi di pagamento e storico ordini.

**Metodo:** `GET`

#### Risposta

```json
{
  "success": true,
  "profile": {
    "id": "uuid",
    "user_id": "uuid",
    "company_name": "Azienda SRL",
    "vat_number": "IT12345678901",
    "email": "info@azienda.it",
    "phone": "+39 081 1234567",
    "fiscal_code": "RSSMRA80A01H501Z"
  },
  "client": {
    "id": "crm-client-uuid",
    "company_name": "Azienda SRL",
    "vat_number": "IT12345678901",
    "status": {
      "is_blocked": false,
      "block_type": null,
      "block_reason": null
    }
  },
  "priceList": {
    "id": "uuid",
    "name": "Listino Rivenditori 20%",
    "code": "RIV20",
    "valid_from": "2026-01-01",
    "valid_to": "2026-12-31"
  },
  "addresses": [
    {
      "id": "uuid",
      "label": "Sede Principale",
      "address": "Via Roma 1",
      "city": "Napoli",
      "postal_code": "80100",
      "province": "NA",
      "country": "IT",
      "phone": "+39 081 1234567",
      "is_default_shipping": true,
      "is_default_billing": true,
      "address_type": "both"
    }
  ],
  "paymentMethods": [
    {
      "id": "uuid",
      "type": "bonifico",
      "label": "Bonifico Bancario 30gg",
      "isDefault": true,
      "maxOrderAmount": 5000,
      "requiresApproval": false,
      "bankDetails": {
        "iban": "IT60X0542811101000000123456",
        "bic": "BPPIITRRXXX",
        "accountHolder": "Azienda SRL",
        "bankName": "Banca Popolare"
      }
    }
  ],
  "orders": [
    {
      "id": "uuid",
      "order_number": "ORD-20260215-000123",
      "status": "confirmed",
      "total": 245.50,
      "created_at": "2026-02-15T14:30:00Z",
      "source": "ecommerce",
      "items": [
        {
          "id": "uuid",
          "product_name": "Penna BIC Cristal",
          "product_sku": "ABC123",
          "quantity": 100,
          "unit_price": 0.85,
          "total_price": 85.00
        }
      ]
    }
  ],
  "summary": {
    "total_orders": 15,
    "total_spent": 3450.80,
    "is_linked_client": true
  }
}
```

> **Nota:** Se il `client` è `null`, l'utente non è ancora associato a un cliente CRM. I `paymentMethods` e `priceList` saranno i default. Usare `client.id` come `client_id` nel catalogo per ottenere prezzi personalizzati.
>
> **Nota P.IVA:** La risoluzione del client CRM avviene tramite P.IVA normalizzata (senza prefisso paese). Vedi [Normalizzazione P.IVA](#normalizzazione-piva-vat-number).

#### cURL esempio — Lettura profilo

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN"
```

### 3.2 Azioni di scrittura (POST)

Il body POST deve contenere un campo `action` e un campo `data` (dove richiesto).

#### Azione: `update_profile`

Aggiorna i dati del profilo utente.

| Campo `data` | Tipo | Descrizione |
|--------------|------|-------------|
| `company_name` | string | Ragione sociale |
| `phone` | string | Telefono |
| `vat_number` | string | Partita IVA |
| `fiscal_code` | string | Codice Fiscale |

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "update_profile",
    "data": {
      "company_name": "Nuova Ragione SRL",
      "vat_number": "IT10553711218",
      "phone": "+39 081 9876543"
    }
  }'
```

**Risposta:** `{ "success": true, "profile": { ... } }`

#### Azione: `add_address`

Aggiunge un nuovo indirizzo.

| Campo `data` | Tipo | Obbligatorio | Descrizione |
|--------------|------|:---:|-------------|
| `label` | string | | Etichetta (es. "Magazzino") |
| `address` | string | ✅ | Indirizzo |
| `city` | string | ✅ | Città |
| `postal_code` | string | ✅ | CAP |
| `province` | string | ✅ | Provincia (sigla) |
| `country` | string | | Paese (default: `IT`) |
| `phone` | string | | Telefono |
| `is_default_shipping` | boolean | | Imposta come default spedizione |
| `is_default_billing` | boolean | | Imposta come default fatturazione |

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "add_address",
    "data": {
      "label": "Magazzino",
      "address": "Via Industriale 5",
      "city": "Caserta",
      "postal_code": "81100",
      "province": "CE",
      "is_default_shipping": true
    }
  }'
```

**Risposta:** `{ "success": true, "address": { ... } }`

#### Azione: `update_address`

Modifica un indirizzo esistente. Richiede `id` dell'indirizzo nel `data`.

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "update_address",
    "data": {
      "id": "ADDRESS_UUID",
      "address": "Via Nuova 10",
      "city": "Napoli"
    }
  }'
```

#### Azione: `delete_address`

Elimina un indirizzo. Richiede `id` nel `data`.

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "action": "delete_address", "data": { "id": "ADDRESS_UUID" } }'
```

**Risposta:** `{ "success": true, "deleted": "ADDRESS_UUID" }`

#### Azione: `set_default_address`

Imposta un indirizzo come default per spedizione o fatturazione.

| Campo `data` | Tipo | Descrizione |
|--------------|------|-------------|
| `id` | string | UUID indirizzo |
| `type` | string | `"shipping"` o `"billing"` |

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "action": "set_default_address", "data": { "id": "ADDRESS_UUID", "type": "shipping" } }'
```

#### Azione: `sync_guest_orders`

Associa ordini guest (effettuati senza login) all'utente corrente, cercando per P.IVA o email.

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-customer-profile" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "action": "sync_guest_orders" }'
```

**Risposta:** `{ "success": true, "synced": { "crm_orders": 3, "ecommerce_orders": 2 } }`

---

## 4. ecommerce-payment-methods

Restituisce i metodi di pagamento autorizzati per il cliente autenticato.

**Endpoint:** `GET /ecommerce-payment-methods`  
**Autenticazione:** ✅ Richiesta

### Logica di risoluzione

1. Cerca il profilo utente per recuperare la P.IVA
2. **Normalizza la P.IVA** rimuovendo il prefisso paese (es. `IT12345678901` → `12345678901`). Vedi [Normalizzazione P.IVA](#normalizzazione-piva-vat-number)
3. Cerca il cliente CRM per P.IVA normalizzata (fallback: email)
4. Recupera i metodi di pagamento dal CRM (`sync_to_ecommerce = true`, `ecommerce_enabled = true`)
5. Se nessun metodo trovato → fallback a **Stripe + Bonifico**

### Risposta (successo)

```json
{
  "success": true,
  "clientId": "crm-client-uuid",
  "isLinkedClient": true,
  "paymentMethods": [
    {
      "id": "uuid",
      "type": "bonifico",
      "label": "Bonifico Bancario 30gg",
      "isDefault": true,
      "maxOrderAmount": 5000,
      "requiresApproval": false,
      "bankDetails": {
        "iban": "IT60X0542811101000000123456",
        "bic": "BPPIITRRXXX",
        "accountHolder": "Azienda SRL",
        "bankName": "Banca Popolare"
      }
    },
    {
      "id": "default_stripe",
      "type": "stripe",
      "label": "Carta di Credito/Debito",
      "isDefault": false,
      "maxOrderAmount": null,
      "requiresApproval": false
    }
  ],
  "defaultMethod": "bonifico"
}
```

### Risposta (account bloccato)

```json
{
  "success": false,
  "error": "account_blocked",
  "message": "Il tuo account è attualmente bloccato. Contatta l'assistenza.",
  "paymentMethods": []
}
```
**Status:** `403`

#### cURL esempio

```bash
curl -X GET \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-payment-methods" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer JWT_TOKEN"
```

---

## 5. ecommerce-shipping

Calcolo dei costi di spedizione in tempo reale basato su peso del carrello, zona geografica e soglia spedizione gratuita.

**Endpoint:** `POST /ecommerce-shipping`  
**Autenticazione:** Non richiesta (pubblico)

### Body richiesta

| Campo | Tipo | Obbligatorio | Descrizione |
|-------|------|:---:|-------------|
| `company_id` | string | ✅ | ID azienda |
| `cart_items` | array | ✅ | Articoli del carrello |
| `cart_items[].weight_kg` | number | | Peso unitario in kg |
| `cart_items[].quantity` | number | ✅ | Quantità |
| `cart_items[].price` | number | ✅ | Prezzo unitario |
| `postal_code` | string | | CAP di destinazione |
| `province` | string | | Provincia di destinazione (sigla) |

### Risposta

```json
{
  "success": true,
  "cart_summary": {
    "total": 125.50,
    "weight_kg": 3.2,
    "items_count": 10
  },
  "zone": {
    "name": "Campania",
    "extra_cost": 0
  },
  "shipping_options": [
    {
      "id": "uuid",
      "name": "Spedizione Standard",
      "carrier": "BRT",
      "description": "Consegna standard",
      "cost": 0,
      "is_free": true,
      "free_reason": "Spedizione gratuita sopra €100",
      "delivery_estimate": "3-5 giorni lavorativi",
      "is_default": true
    },
    {
      "id": "uuid",
      "name": "Spedizione Express",
      "carrier": "DHL",
      "description": "Consegna rapida",
      "cost": 12.50,
      "is_free": false,
      "free_reason": null,
      "delivery_estimate": "1-2 giorni lavorativi",
      "is_default": false
    }
  ],
  "free_shipping_threshold": 100
}
```

#### cURL esempio

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-shipping" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "company_id": "aaf43813-6d3c-471f-abe2-eeb95dd743aa",
    "cart_items": [
      { "weight_kg": 0.5, "quantity": 3, "price": 12.50 },
      { "weight_kg": 1.2, "quantity": 1, "price": 45.00 }
    ],
    "postal_code": "80100",
    "province": "NA"
  }'
```

---

## 6. ecommerce-checkout

Crea un ordine e avvia il pagamento (Stripe o Bonifico Bancario).

**Endpoint:** `POST /ecommerce-checkout`  
**Autenticazione:** Non richiesta (pubblico, ma i dati cliente sono nel body)

### Body richiesta

| Campo | Tipo | Obbligatorio | Descrizione |
|-------|------|:---:|-------------|
| `company_id` | string | ✅ | ID azienda |
| `customer_email` | string | ✅ | Email cliente |
| `customer_name` | string | ✅ | Nome/Ragione sociale |
| `customer_phone` | string | | Telefono |
| `customer_vat` | string | | Partita IVA |
| `customer_fiscal_code` | string | | Codice Fiscale |
| `billing_address` | string | ✅ | Indirizzo fatturazione |
| `billing_city` | string | ✅ | Città fatturazione |
| `billing_postal_code` | string | ✅ | CAP fatturazione |
| `billing_province` | string | ✅ | Provincia fatturazione |
| `billing_country` | string | | Paese (default: `IT`) |
| `shipping_address` | string | | Indirizzo spedizione (default = fatturazione) |
| `shipping_city` | string | | Città spedizione |
| `shipping_postal_code` | string | | CAP spedizione |
| `shipping_province` | string | | Provincia spedizione |
| `shipping_country` | string | | Paese spedizione |
| `shipping_notes` | string | | Note spedizione |
| `cart_items` | array | ✅ | Articoli del carrello |
| `shipping_cost` | number | ✅ | Costo spedizione (IVA esclusa) |
| `payment_method` | string | ✅ | `"stripe"` o `"bank_transfer"` |
| `success_url` | string | | URL di redirect dopo pagamento Stripe |
| `cancel_url` | string | | URL di redirect in caso di annullamento Stripe |

#### Formato `cart_items`

```json
{
  "product_id": "uuid",
  "sku": "ABC123",
  "name": "Penna BIC Cristal",
  "quantity": 10,
  "unit_price": 1.04,
  "unit_price_ex_vat": 0.85,
  "vat_rate": 22
}
```

> **Importante:** Ogni riga ha la propria `vat_rate`. L'IVA viene calcolata per riga, non come percentuale fissa globale.

### Risposta — Pagamento Stripe

```json
{
  "success": true,
  "order_id": "uuid",
  "order_number": "ORD-20260215-000456",
  "payment_method": "stripe",
  "checkout_url": "https://checkout.stripe.com/pay/cs_..."
}
```

Il frontend deve **redirigere** l'utente al `checkout_url`. Dopo il pagamento, Stripe redirige al `success_url` con i parametri `order_id` e `session_id`.

### Risposta — Bonifico Bancario

```json
{
  "success": true,
  "order_id": "uuid",
  "order_number": "ORD-20260215-000457",
  "payment_method": "bank_transfer",
  "bank_transfer": {
    "reference": "ORD-20260215-000457",
    "iban": "IT60X0542811101000000123456",
    "beneficiary": "CN Solution SRL",
    "bic": "BPPIITRRXXX",
    "amount": 127.64,
    "currency": "EUR"
  }
}
```

Il frontend deve mostrare le coordinate bancarie e la causale (`reference`) all'utente.

#### cURL esempio — Checkout Stripe

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-checkout" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "company_id": "aaf43813-6d3c-471f-abe2-eeb95dd743aa",
    "customer_email": "mario@azienda.it",
    "customer_name": "Mario Rossi SRL",
    "customer_vat": "IT12345678901",
    "billing_address": "Via Roma 1",
    "billing_city": "Napoli",
    "billing_postal_code": "80100",
    "billing_province": "NA",
    "cart_items": [
      {
        "product_id": "PRODUCT_UUID",
        "sku": "ABC123",
        "name": "Penna BIC Cristal x50",
        "quantity": 2,
        "unit_price": 1.04,
        "unit_price_ex_vat": 0.85,
        "vat_rate": 22
      }
    ],
    "shipping_cost": 5.90,
    "payment_method": "stripe",
    "success_url": "https://shop.example.com/order-success?order_id={order_id}&session_id={CHECKOUT_SESSION_ID}",
    "cancel_url": "https://shop.example.com/checkout?cancelled=true"
  }'
```

---

## 7. ecommerce-verify-payment

Verifica lo stato di un pagamento Stripe dopo il redirect e aggiorna l'ordine.

**Endpoint:** `POST /ecommerce-verify-payment`  
**Autenticazione:** Non richiesta (pubblico)

### Body richiesta

| Campo | Tipo | Obbligatorio | Descrizione |
|-------|------|:---:|-------------|
| `order_id` | string | ⚠️ | UUID ordine (alternativo a `session_id`) |
| `session_id` | string | ⚠️ | ID sessione Stripe (alternativo a `order_id`) |

> Almeno uno tra `order_id` e `session_id` è obbligatorio.

### Risposta — Pagamento completato

```json
{
  "success": true,
  "order_id": "uuid",
  "order_number": "ORD-20260215-000456",
  "payment_status": "paid",
  "order_status": "confirmed"
}
```

### Risposta — Pagamento scaduto/fallito

```json
{
  "success": false,
  "order_id": "uuid",
  "order_number": "ORD-20260215-000456",
  "payment_status": "failed",
  "order_status": "cancelled",
  "message": "Payment session expired"
}
```

### Risposta — Pagamento in attesa

```json
{
  "success": true,
  "order_id": "uuid",
  "order_number": "ORD-20260215-000456",
  "payment_status": "pending",
  "order_status": "pending",
  "message": "Payment pending"
}
```

#### cURL esempio

```bash
curl -X POST \
  "https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ecommerce-verify-payment" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "order_id": "ORDER_UUID" }'
```

---

## 8. Flusso di Integrazione Consigliato

```
1. LOGIN / SIGNUP
   └─> Supabase Auth → ottieni JWT token

2. GET PROFILO COMPLETO
   └─> GET /ecommerce-customer-profile
   └─> Salva client.id (se presente) per prezzi personalizzati
   └─> Salva addresses per checkout
   └─> Salva paymentMethods per checkout

3. SYNC ORDINI GUEST (una tantum dopo primo login)
   └─> POST /ecommerce-customer-profile { action: "sync_guest_orders" }

4. CATALOGO
   └─> GET /ecommerce-catalog?company_id=...&client_id=CLIENT_ID
   └─> Usa filtri gerarchici (category → group → subgroup)
   └─> Usa filtri attributo (colore, formato, ecc.)

5. DETTAGLIO PRODOTTO
   └─> GET /ecommerce-catalog?company_id=...&product_id=...&client_id=...
   └─> Mostra prezzi a scaglioni (price_tiers)
   └─> Rispetta vincoli di acquisto (min_qty, multiple_qty, qty_per_unit)

6. CALCOLO SPEDIZIONE
   └─> POST /ecommerce-shipping { company_id, cart_items, postal_code, province }

7. CHECKOUT
   └─> POST /ecommerce-checkout { ... }
   └─> Stripe: redirect a checkout_url
   └─> Bonifico: mostra coordinate bancarie

8. VERIFICA PAGAMENTO (dopo redirect Stripe)
   └─> POST /ecommerce-verify-payment { order_id, session_id }
   └─> Mostra conferma ordine o errore
```

---

## 9. Vincoli di Acquisto

Ogni prodotto può avere vincoli di vendita nel campo `technical_specs`:

| Campo | Tipo | Descrizione | Esempio |
|-------|------|-------------|---------|
| `selling_unit` | string | Unità di vendita | `"scatola"`, `"risma"`, `"pezzo"` |
| `qty_per_unit` | number | Pezzi per unità di vendita | `50` (scatola da 50) |
| `min_qty` | number | Quantità minima ordinabile | `1` |
| `multiple_qty` | number | Multiplo di quantità | `5` (ordina in multipli di 5) |

### Logica di implementazione frontend

1. **`min_qty`**: Il selettore quantità deve partire da questo valore
2. **`multiple_qty`**: Il selettore deve incrementare per multipli (es. 5, 10, 15, 20...)
3. **`qty_per_unit`**: Se > 1, il prezzo visualizzato è per unità di vendita. Calcolare il prezzo unitario: `price_ex_vat / qty_per_unit`
4. **`selling_unit`**: Mostrare l'unità accanto alla quantità (es. "2 scatole" anziché "100 pezzi")

### Campi prodotto aggiuntivi per il frontend

| Campo API | Descrizione | Uso frontend |
|-----------|-------------|--------------|
| `product_status` | `"stock"`, `"low_stock"`, `"out_of_stock"`, `"arriving"` | Badge di disponibilità |
| `next_arrival_date` | Data prossimo arrivo (se `arriving`) | "Disponibile dal 15/03" |
| `is_new` | Prodotto nuovo | Badge "Nuovo" |
| `is_promo` | In promozione | Badge "Promo" + prezzo barrato |
| `discount_percent` | Sconto promozione | "-25%" |
| `regular_price_ex_vat` | Prezzo originale (se promo) | Prezzo barrato |

---

## 10. Codici di Errore Comuni

### Errori generali (tutti gli endpoint)

| Status | Errore | Descrizione |
|--------|--------|-------------|
| `400` | `company_id is required` | Mancante nei parametri |
| `400` | `Missing required fields` | Campi obbligatori mancanti nel body |
| `401` | `Authorization header required` | Endpoint autenticato senza token |
| `401` | `Invalid or expired token` | JWT scaduto o non valido |
| `403` | `account_blocked` | Account cliente bloccato nel CRM |
| `404` | `E-commerce not configured` | Nessuna configurazione attiva per la company |
| `404` | `Product not found` | Prodotto non trovato o non attivo |
| `404` | `Page not found` | Pagina CMS non trovata |
| `404` | `Order not found` | Ordine non trovato |
| `500` | `Stripe payments not configured` | Chiave Stripe non configurata |
| `500` | `Failed to create order` | Errore nella creazione dell'ordine |

### Errori specifici customer-profile (POST)

| Status | Errore | Descrizione |
|--------|--------|-------------|
| `500` | `Missing 'action' field` | Campo `action` mancante nel body |
| `500` | `Unknown action: xxx` | Azione non supportata |
| `500` | `Missing data for update_profile` | Campo `data` mancante |
| `500` | `No valid fields to update` | Nessun campo valido in `data` |
| `500` | `Missing address id` | `data.id` mancante per update/delete |
| `500` | `Address not found or not owned by user` | Indirizzo non trovato o non di proprietà |
| `500` | `Missing address id or type` | Mancano `id` o `type` per set_default |

---

> **Contatti:** Per supporto tecnico sull'integrazione API, contattare il team CN Solution.
