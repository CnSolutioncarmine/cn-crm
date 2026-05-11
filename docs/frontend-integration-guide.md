# Guida Integrazione Frontend E-commerce — CN Solution

**Versione:** 2.0 — Backend Unificato  
**Ultimo aggiornamento:** 2026-02-17

---

## Indice

1. [Setup Iniziale — Backend Unificato](#1-setup-iniziale--backend-unificato)
2. [Autenticazione](#2-autenticazione)
3. [Flusso Utente Completo](#3-flusso-utente-completo)
4. [Catalogo Prodotti](#4-catalogo-prodotti)
5. [Dettaglio Prodotto](#5-dettaglio-prodotto)
6. [Carrello e Vincoli di Acquisto](#6-carrello-e-vincoli-di-acquisto)
7. [Profilo Cliente e Prezzi Personalizzati](#7-profilo-cliente-e-prezzi-personalizzati)
8. [Indirizzi](#8-indirizzi)
9. [Metodi di Pagamento](#9-metodi-di-pagamento)
10. [Calcolo Spedizione](#10-calcolo-spedizione)
11. [Checkout](#11-checkout)
12. [Verifica Pagamento e Pagina di Successo](#12-verifica-pagamento-e-pagina-di-successo)
13. [Storico Ordini](#13-storico-ordini)
14. [Pagine CMS](#14-pagine-cms)
15. [Checklist Implementazione](#15-checklist-implementazione)

---

## 1. Setup Iniziale — Backend Unificato

### ⚠️ IMPORTANTE: Configurazione Supabase

Lo storefront **deve** usare le stesse credenziali Supabase del backend CRM. Questo elimina tutti i problemi di token incrociati e garantisce accesso diretto ai dati.

#### Variabili d'ambiente

```env
VITE_SUPABASE_URL=https://rfkvdqxtgozshtmypwis.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM
```

#### Inizializzazione client Supabase

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: localStorage,
      persistSession: true,
      autoRefreshToken: true,
    }
  }
);
```

#### Base URL per le Edge Functions

```
https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1
```

#### Company ID (obbligatorio per tutte le chiamate al catalogo)

```
aaf43813-6d3c-471f-abe2-eeb95dd743aa
```

#### Headers per le chiamate alle Edge Functions

```typescript
const headers = {
  'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  'Content-Type': 'application/json',
  // Per endpoint autenticati, aggiungere:
  'Authorization': `Bearer ${session.access_token}`,
};
```

---

## 2. Autenticazione

Poiché il frontend usa lo **stesso progetto Supabase**, l'autenticazione è nativa tramite SDK.

### 2.1 Registrazione

```typescript
const { data, error } = await supabase.auth.signUp({
  email: 'utente@azienda.it',
  password: 'password123',
  options: {
    data: {
      // Metadati salvati automaticamente nel profilo tramite trigger DB
      company_name: 'Azienda SRL',
      vat_number: 'IT12345678901',
      phone: '+39 081 1234567',
    },
    emailRedirectTo: window.location.origin, // Redirect dopo conferma email
  }
});
```

> **Nota:** La conferma email è **obbligatoria**. L'utente riceve un'email con link di conferma. Il link reindirizza al dominio configurato come Site URL in Supabase Auth.

### 2.2 Login

```typescript
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'utente@azienda.it',
  password: 'password123',
});

if (data.session) {
  // L'utente è autenticato
  // data.session.access_token contiene il JWT
  // data.session.user contiene i dati dell'utente
}
```

### 2.3 Recupero password

```typescript
// Step 1: Richiesta reset
await supabase.auth.resetPasswordForEmail('utente@azienda.it', {
  redirectTo: `${window.location.origin}/reset-password`,
});

// Step 2: Nella pagina /reset-password, aggiornare la password
await supabase.auth.updateUser({ password: 'nuova-password' });
```

### 2.4 Sessione e stato auth

```typescript
// Listener per cambi di stato auth (setup all'avvio dell'app)
supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    // Utente autenticato — salvare session nello state
  } else {
    // Utente disconnesso — pulire lo state
  }
});

// Controllare sessione esistente
const { data: { session } } = await supabase.auth.getSession();
```

### 2.5 Logout

```typescript
await supabase.auth.signOut();
```

### 2.6 Token JWT per le Edge Functions

Il token si ottiene direttamente dalla sessione:

```typescript
const { data: { session } } = await supabase.auth.getSession();
const token = session?.access_token;

// Usare nelle chiamate alle Edge Functions
const response = await fetch(`${SUPABASE_URL}/functions/v1/ecommerce-customer-profile`, {
  headers: {
    'apikey': ANON_KEY,
    'Authorization': `Bearer ${token}`,
  }
});
```

---

## 3. Flusso Utente Completo

```
┌─────────────────────────────────────────────────┐
│                 VISITATORE (GUEST)                │
│                                                   │
│  1. Navigazione catalogo (pubblico)               │
│  2. Ricerca e filtri                              │
│  3. Visualizzazione prodotti (prezzi base)        │
│  4. Aggiunta al carrello (localStorage)           │
│  5. Checkout come guest                           │
│     └─> Pagamento Stripe o Bonifico              │
│  6. Pagina conferma ordine                        │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│              UTENTE REGISTRATO                    │
│                                                   │
│  1. Registrazione / Login                         │
│  2. GET profilo → salva client_id                 │
│  3. Sync ordini guest (una tantum)                │
│  4. Navigazione catalogo con prezzi personalizzati│
│     └─> Passa client_id al catalogo              │
│  5. Carrello con vincoli di acquisto              │
│  6. Checkout con indirizzi/pagamenti salvati      │
│  7. Storico ordini nel profilo                    │
└─────────────────────────────────────────────────┘
```

### Sequenza API raccomandata dopo il login

```
1. GET /ecommerce-customer-profile
   └─> Salva: profile, client.id, priceList, addresses, paymentMethods
   
2. POST /ecommerce-customer-profile { action: "sync_guest_orders" }
   └─> Solo al primo login (flag in localStorage)

3. GET /ecommerce-catalog?company_id=...&client_id={client.id}
   └─> Catalogo con prezzi personalizzati
```

---

## 4. Catalogo Prodotti

### Endpoint

```
GET /ecommerce-catalog?company_id=aaf43813-6d3c-471f-abe2-eeb95dd743aa
```

### Parametri

| Parametro | Tipo | Descrizione |
|-----------|------|-------------|
| `company_id` | string | **Obbligatorio** — sempre `aaf43813-6d3c-471f-abe2-eeb95dd743aa` |
| `page` | int | Pagina (default: 1) |
| `limit` | int | Prodotti per pagina (default: 24, max: 100) |
| `search` | string | Ricerca testo (nome, SKU, descrizione, brand) |
| `category` | string | Macro-categoria (es. `cancelleria`, `carta`) |
| `group` | string | Gruppo (sotto-categoria) |
| `subgroup` | string | Sotto-gruppo |
| `brand` | string | Marca (valori multipli separati da virgola) |
| `colore` | string | Filtro attributo |
| `formato` | string | Filtro attributo |
| `materiale` | string | Filtro attributo |
| `grammatura` | string | Filtro attributo |
| `punta` | string | Filtro attributo |
| `capacita` | string | Filtro attributo |
| `fogli` | string | Filtro attributo |
| `dimensione` | string | Filtro attributo |
| `client_id` | string | ID client CRM per prezzi personalizzati |
| `promo` | `true` | Solo prodotti in promozione |

### Implementazione consigliata — Helper di chiamata

```typescript
const COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';
const BASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

interface CatalogParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  group?: string;
  subgroup?: string;
  brand?: string;
  client_id?: string;
  promo?: boolean;
  [key: string]: any; // Per filtri attributo dinamici
}

async function fetchCatalog(params: CatalogParams) {
  const searchParams = new URLSearchParams();
  searchParams.set('company_id', COMPANY_ID);
  
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  const response = await fetch(
    `${BASE_URL}/functions/v1/ecommerce-catalog?${searchParams}`,
    { headers: { 'apikey': ANON_KEY } }
  );
  
  return response.json();
}
```

### Risposta — Struttura

```typescript
interface CatalogResponse {
  products: Product[];
  total: number;
  filters: {
    categories: CategoryFilter[];
    colore: FilterOption[];
    formato: FilterOption[];
    grammatura: FilterOption[];
    materiale: FilterOption[];
    punta: FilterOption[];
    capacita: FilterOption[];
    fogli: FilterOption[];
    dimensione: FilterOption[];
    brand: FilterOption[];
  };
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
  };
  priceList: { id: string; name: string } | null;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  brand: string;
  product_category: string;
  image_url: string | null;
  price_ex_vat: number;        // Prezzo IVA esclusa
  vat_rate: number;             // Aliquota IVA (es. 22)
  vat_amount: number;           // Importo IVA
  recommended_sale_price: number; // Prezzo IVA inclusa (consigliato)
  has_custom_price: boolean;    // true se prezzo personalizzato
  stock_quantity: number;
  product_status: 'stock' | 'low_stock' | 'out_of_stock' | 'arriving';
  next_arrival_date: string | null;
  is_new: boolean;
  is_promo: boolean;
  promo_end_date: string | null;
  discount_percent: number;
  regular_price_ex_vat: number | null; // Prezzo originale se in promo
  technical_specs: {
    attributes: Record<string, string>;
    filters: Record<string, string>;
    group_name: string;
    subgroup_name: string;
    min_qty: number;
    qty_per_unit: number;
    selling_unit: string;
    multiple_qty: number;
  };
}

interface CategoryFilter {
  id: string;
  label: string;
  count: number;
  groups: {
    value: string;
    count: number;
    subgroups: { value: string; count: number }[];
  }[];
}

interface FilterOption {
  value: string;
  count: number;
}
```

### Navigazione filtri gerarchica

I filtri categorie sono **gerarchici a 3 livelli**:

```
Categoria (category)
  └─ Gruppo (group)
       └─ Sotto-gruppo (subgroup)
```

**Comportamento atteso:**
1. Mostrare le categorie con conteggio
2. Quando l'utente seleziona una categoria → mostrare i gruppi di quella categoria
3. Quando l'utente seleziona un gruppo → mostrare i sotto-gruppi
4. Il cambio di livello superiore deve resettare i livelli inferiori

```typescript
// Esempio: cambio categoria
function onCategoryChange(category: string) {
  setParams({ category, group: undefined, subgroup: undefined, page: 1 });
}

// Esempio: cambio gruppo
function onGroupChange(group: string) {
  setParams(prev => ({ ...prev, group, subgroup: undefined, page: 1 }));
}
```

### Filtri attributo

I filtri attributo (colore, formato, materiale, ecc.) supportano **valori multipli separati da virgola**:

```typescript
// Filtro per colore: Blu e Rosso
fetchCatalog({ colore: 'Blu,Rosso' });

// Toggle filtro
function toggleFilter(filterName: string, value: string) {
  const current = params[filterName]?.split(',').filter(Boolean) || [];
  const updated = current.includes(value)
    ? current.filter(v => v !== value)
    : [...current, value];
  setParams({ [filterName]: updated.join(',') || undefined, page: 1 });
}
```

---

## 5. Dettaglio Prodotto

### Endpoint

```
GET /ecommerce-catalog?company_id=...&product_id={UUID}&client_id={CLIENT_ID}
```

### Risposta

```typescript
interface ProductDetailResponse {
  product: Product; // Come sopra, ma con dati completi
  price_tiers: PriceTier[];
}

interface PriceTier {
  min_quantity: number;
  unit_price: number;       // Prezzo unitario IVA esclusa
  discount_percent: number;
  savings_percent: number;
}
```

### Implementazione UI del dettaglio

```
┌──────────────────────────────────────────────┐
│  [Immagine]          Nome Prodotto           │
│                      SKU: ABC123             │
│                      Brand: BIC              │
│                                              │
│                      €0.85 + IVA             │
│                      (€1.04 IVA inclusa)     │
│                                              │
│  ┌── Prezzi a scaglioni ──┐                  │
│  │  1+   → €0.85/pz       │                  │
│  │  10+  → €0.75/pz  -12% │                  │
│  │  50+  → €0.65/pz  -24% │                  │
│  └─────────────────────────┘                  │
│                                              │
│  Quantità: [─ 5 ─] scatola(e)               │
│            min: 1 · multipli di: 5           │
│                                              │
│  [AGGIUNGI AL CARRELLO]                      │
│                                              │
│  Badge: [In Stock] [Nuovo] [Promo -25%]      │
└──────────────────────────────────────────────┘
```

### Badge prodotto — Logica

```typescript
function getProductBadges(product: Product) {
  const badges = [];
  
  // Disponibilità
  switch (product.product_status) {
    case 'stock': badges.push({ label: 'Disponibile', color: 'green' }); break;
    case 'low_stock': badges.push({ label: 'Ultime disponibilità', color: 'orange' }); break;
    case 'out_of_stock': badges.push({ label: 'Non disponibile', color: 'red' }); break;
    case 'arriving': 
      const date = product.next_arrival_date 
        ? new Date(product.next_arrival_date).toLocaleDateString('it-IT')
        : '';
      badges.push({ label: `In arrivo ${date}`, color: 'blue' }); 
      break;
  }
  
  // Novità
  if (product.is_new) badges.push({ label: 'Nuovo', color: 'purple' });
  
  // Promozione
  if (product.is_promo && product.discount_percent > 0) {
    badges.push({ label: `-${product.discount_percent}%`, color: 'red' });
  }
  
  // Prezzo personalizzato
  if (product.has_custom_price) {
    badges.push({ label: 'Prezzo riservato', color: 'gold' });
  }
  
  return badges;
}
```

### Prezzo barrato per promozioni

```typescript
function renderPrice(product: Product) {
  if (product.is_promo && product.regular_price_ex_vat) {
    return (
      <>
        <span className="line-through text-muted">
          €{product.regular_price_ex_vat.toFixed(2)}
        </span>
        <span className="text-destructive font-bold">
          €{product.price_ex_vat.toFixed(2)}
        </span>
        <span className="text-sm text-muted">+ IVA {product.vat_rate}%</span>
      </>
    );
  }
  return (
    <>
      <span className="font-bold">€{product.price_ex_vat.toFixed(2)}</span>
      <span className="text-sm text-muted">+ IVA {product.vat_rate}%</span>
    </>
  );
}
```

---

## 6. Carrello e Vincoli di Acquisto

### Vincoli di acquisto (CRITICI)

Ogni prodotto ha vincoli nel campo `technical_specs`:

| Campo | Significato | Esempio |
|-------|-------------|---------|
| `min_qty` | Quantità minima ordinabile | `1` |
| `multiple_qty` | Incrementi obbligatori | `5` → 5, 10, 15, 20... |
| `qty_per_unit` | Pezzi per unità di vendita | `50` (scatola da 50 pezzi) |
| `selling_unit` | Unità di vendita | `"scatola"`, `"risma"`, `"pezzo"` |

### Logica di validazione quantità

```typescript
function validateAndRoundQuantity(
  requestedQty: number, 
  product: Product
): number {
  const specs = product.technical_specs;
  const minQty = specs?.min_qty || 1;
  const multipleQty = specs?.multiple_qty || 1;
  
  // Clamp al minimo
  const clamped = Math.max(requestedQty, minQty);
  
  // Arrotonda al multiplo superiore
  if (multipleQty <= 1) return clamped;
  return Math.ceil(clamped / multipleQty) * multipleQty;
}
```

### Selettore quantità — Componente

```typescript
function QuantitySelector({ product, value, onChange }) {
  const specs = product.technical_specs;
  const minQty = specs?.min_qty || 1;
  const step = specs?.multiple_qty || 1;
  const unit = specs?.selling_unit || 'pz';

  return (
    <div>
      <button onClick={() => onChange(Math.max(minQty, value - step))}>−</button>
      <input type="number" value={value} min={minQty} step={step}
        onChange={e => onChange(validateAndRoundQuantity(+e.target.value, product))} />
      <button onClick={() => onChange(value + step)}>+</button>
      <span>{unit}</span>
      
      {/* Info vincoli */}
      <small>Min: {minQty} · Multipli di: {step}</small>
      
      {/* Se l'unità contiene più pezzi, mostrare il dettaglio */}
      {specs?.qty_per_unit > 1 && (
        <small>= {value * specs.qty_per_unit} pezzi totali</small>
      )}
    </div>
  );
}
```

### Calcolo prezzo con scaglioni

```typescript
function getPriceForQuantity(
  product: Product, 
  quantity: number, 
  priceTiers?: PriceTier[]
): number {
  if (!priceTiers || priceTiers.length === 0) {
    return product.price_ex_vat;
  }
  
  // Ordina gli scaglioni per quantità decrescente
  const sortedTiers = [...priceTiers].sort((a, b) => b.min_quantity - a.min_quantity);
  
  // Trova lo scaglione applicabile
  const tier = sortedTiers.find(t => quantity >= t.min_quantity);
  return tier ? tier.unit_price : product.price_ex_vat;
}
```

### Carrello — Persistenza in localStorage

```typescript
interface CartItem {
  product: Product;
  quantity: number;
}

const CART_KEY = 'ecommerce_cart';

function saveCart(items: CartItem[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}

function loadCart(): CartItem[] {
  try {
    const stored = localStorage.getItem(CART_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}
```

### Calcolo totali carrello

```typescript
function calculateCartTotals(items: CartItem[]) {
  let subtotal = 0;   // Totale IVA esclusa
  let vatAmount = 0;   // Totale IVA

  for (const item of items) {
    const lineSubtotal = item.product.price_ex_vat * item.quantity;
    const lineVat = lineSubtotal * (item.product.vat_rate / 100);
    subtotal += lineSubtotal;
    vatAmount += lineVat;
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    vatAmount: Math.round(vatAmount * 100) / 100,
    total: Math.round((subtotal + vatAmount) * 100) / 100,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
  };
}
```

> **⚠️ IMPORTANTE:** L'IVA viene calcolata **per riga prodotto** (ogni prodotto ha la propria `vat_rate`), NON come percentuale fissa globale.

---

## 7. Profilo Cliente e Prezzi Personalizzati

### Endpoint

```
GET /ecommerce-customer-profile
Authorization: Bearer {JWT}
```

### Flusso prezzi personalizzati

```
1. Login utente
2. GET /ecommerce-customer-profile
3. Se response.client !== null:
   └─> client.id è il client_id da passare al catalogo
   └─> priceList contiene info listino assegnato
4. GET /ecommerce-catalog?company_id=...&client_id={client.id}
   └─> I prezzi nella risposta sono GIÀ personalizzati
   └─> has_custom_price = true indica prezzo personalizzato
```

### Stato del profilo — Logica

```typescript
interface ProfileState {
  profile: Profile | null;
  client: CRMClient | null;
  priceList: PriceList | null;
  addresses: Address[];
  paymentMethods: PaymentMethod[];
  orders: Order[];
}

// Dopo GET /ecommerce-customer-profile:
const isLinkedClient = response.client !== null;
const clientId = response.client?.id || null;
const isBlocked = response.client?.status?.is_blocked || false;

// Usa clientId per tutte le chiamate catalogo successive
if (clientId) {
  fetchCatalog({ client_id: clientId, ...otherParams });
}
```

### Aggiornamento profilo

```typescript
const response = await fetch(`${BASE_URL}/functions/v1/ecommerce-customer-profile`, {
  method: 'POST',
  headers: {
    'apikey': ANON_KEY,
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    action: 'update_profile',
    data: {
      company_name: 'Nuova Ragione SRL',
      vat_number: 'IT10553711218',
      phone: '+39 081 9876543',
    }
  })
});
```

> **Nota sulla P.IVA:** Il frontend può salvare con o senza prefisso paese (es. `IT12345678901` o `12345678901`). Il backend normalizza automaticamente rimuovendo il prefisso prima del matching con il CRM.

---

## 8. Indirizzi

### Operazioni disponibili

| Azione | Body `action` | Dati richiesti |
|--------|---------------|----------------|
| Aggiungi | `add_address` | `address`, `city`, `postal_code`, `province` |
| Modifica | `update_address` | `id` + campi da aggiornare |
| Elimina | `delete_address` | `id` |
| Imposta default | `set_default_address` | `id`, `type` (`"shipping"` o `"billing"`) |

### Esempio — Aggiunta indirizzo

```typescript
await fetch(`${BASE_URL}/functions/v1/ecommerce-customer-profile`, {
  method: 'POST',
  headers: { 'apikey': ANON_KEY, 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'add_address',
    data: {
      label: 'Magazzino',
      address: 'Via Industriale 5',
      city: 'Caserta',
      postal_code: '81100',
      province: 'CE',
      country: 'IT',
      is_default_shipping: true,
    }
  })
});
```

### Tipi di indirizzo

Ogni indirizzo ha due flag indipendenti:
- `is_default_shipping` — Default per la spedizione
- `is_default_billing` — Default per la fatturazione

Un indirizzo può essere default per entrambi. Nel checkout, pre-selezionare gli indirizzi di default.

---

## 9. Metodi di Pagamento

### Fonte dati

I metodi di pagamento vengono restituiti nella risposta di `GET /ecommerce-customer-profile` nel campo `paymentMethods`.

### Fallback

Se l'utente non è collegato a un client CRM o il client non ha metodi configurati, il sistema restituisce:
1. **Carta di Credito/Debito** (Stripe)
2. **Bonifico Bancario Anticipato**

### Struttura

```typescript
interface PaymentMethod {
  id: string;
  type: 'stripe' | 'bonifico' | 'riba' | 'rid' | 'paypal' | 'contanti';
  label: string;
  isDefault: boolean;
  maxOrderAmount: number | null;  // Limite importo ordine
  requiresApproval: boolean;       // Ordine richiede approvazione
  bankDetails?: {
    iban: string;
    bic: string;
    accountHolder: string;
    bankName: string;
  };
}
```

### Logica UI

```typescript
// Filtra metodi disponibili in base all'importo
function getAvailableMethods(methods: PaymentMethod[], orderTotal: number) {
  return methods.filter(m => 
    !m.maxOrderAmount || orderTotal <= m.maxOrderAmount
  );
}

// Metodo di default pre-selezionato
const defaultMethod = methods.find(m => m.isDefault) || methods[0];
```

### Account bloccato

Se `response.client?.status?.is_blocked === true`:
- **Non permettere il checkout**
- Mostrare un messaggio: "Il tuo account è bloccato. Contatta l'assistenza."
- Motivo blocco in `response.client.status.block_reason`

---

## 10. Calcolo Spedizione

### Endpoint

```
POST /ecommerce-shipping
```

### Quando chiamare

Chiamare nel checkout quando l'utente ha:
1. Articoli nel carrello
2. Un indirizzo di spedizione (almeno `postal_code` e `province`)

### Body

```typescript
const shippingRequest = {
  company_id: COMPANY_ID,
  cart_items: cartItems.map(item => ({
    weight_kg: item.product.technical_specs?.weight_kg || 0.5, // default 0.5kg
    quantity: item.quantity,
    price: item.product.price_ex_vat,
  })),
  postal_code: '80100',
  province: 'NA',
};
```

### Risposta

```typescript
interface ShippingResponse {
  success: boolean;
  cart_summary: { total: number; weight_kg: number; items_count: number };
  zone: { name: string; extra_cost: number };
  shipping_options: ShippingOption[];
  free_shipping_threshold: number;
}

interface ShippingOption {
  id: string;
  name: string;
  carrier: string;
  description: string;
  cost: number;
  is_free: boolean;
  free_reason: string | null;
  delivery_estimate: string;
  is_default: boolean;
}
```

### UI — Barra spedizione gratuita

```typescript
function FreeShippingBar({ cartTotal, threshold }) {
  const remaining = threshold - cartTotal;
  const progress = Math.min((cartTotal / threshold) * 100, 100);
  
  if (remaining <= 0) {
    return <div>✅ Spedizione gratuita!</div>;
  }
  return (
    <div>
      <progress value={progress} max={100} />
      <span>Mancano €{remaining.toFixed(2)} per la spedizione gratuita</span>
    </div>
  );
}
```

---

## 11. Checkout

### Endpoint

```
POST /ecommerce-checkout
```

### Body completo

```typescript
const checkoutBody = {
  company_id: COMPANY_ID,
  
  // Dati cliente
  customer_email: 'mario@azienda.it',
  customer_name: 'Mario Rossi SRL',
  customer_phone: '+39 081 1234567',
  customer_vat: 'IT12345678901',        // Opzionale
  customer_fiscal_code: 'RSSMRA80A01H501Z', // Opzionale
  
  // Fatturazione
  billing_address: 'Via Roma 1',
  billing_city: 'Napoli',
  billing_postal_code: '80100',
  billing_province: 'NA',
  billing_country: 'IT',
  
  // Spedizione (se diverso da fatturazione)
  shipping_address: 'Via Industriale 5',
  shipping_city: 'Caserta',
  shipping_postal_code: '81100',
  shipping_province: 'CE',
  shipping_notes: 'Consegnare al magazzino, piano terra',
  
  // Carrello
  cart_items: cartItems.map(item => ({
    product_id: item.product.id,
    sku: item.product.sku,
    name: item.product.name,
    quantity: item.quantity,
    unit_price: item.product.recommended_sale_price,  // IVA inclusa
    unit_price_ex_vat: item.product.price_ex_vat,     // IVA esclusa
    vat_rate: item.product.vat_rate,                   // Aliquota per riga
  })),
  
  // Spedizione
  shipping_cost: selectedShipping.cost,
  
  // Pagamento
  payment_method: 'stripe',  // oppure 'bank_transfer'
  
  // URL di redirect (Stripe)
  success_url: `${window.location.origin}/order-success?order_id={order_id}&session_id={CHECKOUT_SESSION_ID}`,
  cancel_url: `${window.location.origin}/checkout?cancelled=true`,
};
```

### Gestione risposta — Stripe

```typescript
const response = await fetch(...);
const data = await response.json();

if (data.success && data.payment_method === 'stripe') {
  // Redirect a Stripe Checkout
  window.location.href = data.checkout_url;
}
```

### Gestione risposta — Bonifico

```typescript
if (data.success && data.payment_method === 'bank_transfer') {
  // Mostra pagina con coordinate bancarie
  navigate('/order-success', { 
    state: { 
      orderNumber: data.order_number,
      bankTransfer: data.bank_transfer,
      // {
      //   reference: "ORD-20260215-000457",
      //   iban: "IT60X0542811101000000123456",
      //   beneficiary: "CN Solution SRL",
      //   bic: "BPPIITRRXXX",
      //   amount: 127.64,
      //   currency: "EUR"
      // }
    } 
  });
}
```

### Checkout Guest vs Autenticato

Il checkout è **sempre pubblico** (non richiede autenticazione). Ma:

| | Guest | Autenticato |
|---|---|---|
| Dati cliente | Inseriti manualmente | Pre-compilati dal profilo |
| Indirizzi | Inseriti manualmente | Selezionabili da lista salvata |
| Metodi pagamento | Solo Stripe + Bonifico | Metodi CRM personalizzati |
| Storico ordini | Non visibile | Visibile nel profilo |
| Associazione ordine | Per email/P.IVA | Per user_id |

---

## 12. Verifica Pagamento e Pagina di Successo

### Pagina `/order-success`

Questa pagina gestisce 2 scenari:

#### Scenario 1: Ritorno da Stripe

L'URL contiene `order_id` e `session_id` come query params.

```typescript
// Nella pagina /order-success
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('order_id');
  const sessionId = params.get('session_id');
  
  if (orderId || sessionId) {
    verifyPayment(orderId, sessionId);
  }
}, []);

async function verifyPayment(orderId?: string, sessionId?: string) {
  const response = await fetch(`${BASE_URL}/functions/v1/ecommerce-verify-payment`, {
    method: 'POST',
    headers: { 'apikey': ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      order_id: orderId, 
      session_id: sessionId 
    }),
  });
  
  const data = await response.json();
  
  switch (data.payment_status) {
    case 'paid':
      // ✅ Mostrare conferma ordine
      showSuccess(data.order_number);
      clearCart();
      break;
    case 'pending':
      // ⏳ Pagamento in elaborazione
      showPending(data.order_number);
      break;
    case 'failed':
      // ❌ Pagamento fallito
      showError(data.message);
      break;
  }
}
```

#### Scenario 2: Bonifico Bancario

I dati vengono passati via `navigate state` dal checkout.

```typescript
// Nella pagina /order-success
const { state } = useLocation();

if (state?.bankTransfer) {
  // Mostrare le coordinate bancarie
  return (
    <div>
      <h2>Ordine {state.orderNumber} confermato!</h2>
      <p>Effettua il bonifico con i seguenti dati:</p>
      <table>
        <tr><td>IBAN:</td><td>{state.bankTransfer.iban}</td></tr>
        <tr><td>Beneficiario:</td><td>{state.bankTransfer.beneficiary}</td></tr>
        <tr><td>Causale:</td><td>{state.bankTransfer.reference}</td></tr>
        <tr><td>Importo:</td><td>€{state.bankTransfer.amount}</td></tr>
        <tr><td>BIC/SWIFT:</td><td>{state.bankTransfer.bic}</td></tr>
      </table>
    </div>
  );
}
```

---

## 13. Storico Ordini

Gli ordini sono disponibili nel campo `orders` della risposta di `GET /ecommerce-customer-profile`.

### Fonti ordini

Il backend unifica gli ordini da **2 tabelle**:
- `orders` (ordini CRM) — campo `source: "crm"`
- `ecommerce_orders` (ordini e-commerce) — campo `source: "ecommerce"`

### Sync ordini guest

Al primo login, chiamare:

```typescript
// Solo una volta (flag in localStorage)
if (!localStorage.getItem('guest_orders_synced')) {
  await fetch(`${BASE_URL}/functions/v1/ecommerce-customer-profile`, {
    method: 'POST',
    headers: { 'apikey': ANON_KEY, 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'sync_guest_orders' }),
  });
  localStorage.setItem('guest_orders_synced', 'true');
}
```

Questo associa automaticamente al profilo utente tutti gli ordini precedenti effettuati come guest con la stessa email o P.IVA.

### Struttura ordine

```typescript
interface Order {
  id: string;
  order_number: string;
  status: 'pending' | 'confirmed' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'failed';
  total: number;
  created_at: string;
  source: 'crm' | 'ecommerce';
  items: OrderItem[];
}

interface OrderItem {
  id: string;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}
```

### Mappa stati per UI

```typescript
const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: 'In attesa', color: 'yellow' },
  confirmed: { label: 'Confermato', color: 'blue' },
  paid: { label: 'Pagato', color: 'green' },
  processing: { label: 'In lavorazione', color: 'blue' },
  shipped: { label: 'Spedito', color: 'purple' },
  delivered: { label: 'Consegnato', color: 'green' },
  cancelled: { label: 'Annullato', color: 'red' },
  failed: { label: 'Fallito', color: 'red' },
};
```

---

## 14. Pagine CMS

### Endpoint

```
GET /ecommerce-catalog?company_id=...&page_slug={SLUG}
```

### Slug disponibili

Le pagine vengono configurate nel CRM. Slug comuni:
- `chi-siamo`
- `condizioni-vendita`
- `privacy-policy`
- `spedizioni-e-resi`
- `faq`

### Risposta

```typescript
interface CMSPage {
  slug: string;
  title: string;
  seo_title: string;
  seo_description: string;
  content: { blocks: any[] }; // Contenuto strutturato
  updated_at: string;
}
```

---

## 15. Checklist Implementazione

### Setup

- [ ] Configurare le variabili d'ambiente Supabase (stesse del backend)
- [ ] Inizializzare il client Supabase con `persistSession: true`
- [ ] Configurare il router con le pagine necessarie

### Autenticazione

- [ ] Pagina di registrazione con campi: email, password, ragione sociale, P.IVA, telefono
- [ ] Pagina di login
- [ ] Pagina di reset password (`/reset-password`)
- [ ] Gestione sessione con `onAuthStateChange`
- [ ] Guard per route protette (profilo, storico ordini)

### Catalogo

- [ ] Lista prodotti con paginazione
- [ ] Barra di ricerca con debounce (300ms consigliato)
- [ ] Sidebar filtri con navigazione gerarchica (categoria → gruppo → sotto-gruppo)
- [ ] Filtri attributo multi-valore (colore, formato, ecc.)
- [ ] Conteggi nei filtri (dal campo `filters` della risposta)
- [ ] Badge prodotto (disponibilità, nuovo, promo, prezzo riservato)
- [ ] Prezzo barrato per promozioni
- [ ] Passaggio `client_id` per prezzi personalizzati (se utente autenticato)

### Dettaglio prodotto

- [ ] Immagine prodotto
- [ ] Informazioni complete (SKU, brand, descrizione, attributi)
- [ ] Tabella prezzi a scaglioni
- [ ] Selettore quantità con vincoli (`min_qty`, `multiple_qty`)
- [ ] Indicazione unità di vendita (`selling_unit`, `qty_per_unit`)
- [ ] Bottone "Aggiungi al carrello"

### Carrello

- [ ] Persistenza in `localStorage`
- [ ] Validazione vincoli quantità su ogni modifica
- [ ] Calcolo totali con IVA per riga
- [ ] Aggiornamento quantità / rimozione articoli
- [ ] Barra progresso spedizione gratuita

### Profilo utente

- [ ] Visualizzazione dati profilo
- [ ] Modifica profilo (ragione sociale, P.IVA, telefono)
- [ ] Gestione indirizzi (CRUD + default)
- [ ] Visualizzazione listino assegnato
- [ ] Sync ordini guest (al primo login)

### Checkout

- [ ] Form dati fatturazione (pre-compilato se autenticato)
- [ ] Form spedizione (opzionale se diverso da fatturazione)
- [ ] Selezione indirizzo da lista salvata (se autenticato)
- [ ] Calcolo spedizione in tempo reale
- [ ] Selezione metodo di pagamento
- [ ] Riepilogo ordine con totali dettagliati
- [ ] Gestione redirect Stripe
- [ ] Mostra coordinate bancarie per bonifico
- [ ] Controllo account bloccato (non permettere checkout)

### Post-checkout

- [ ] Pagina `/order-success` con verifica pagamento Stripe
- [ ] Pagina `/order-success` con coordinate bonifico
- [ ] Svuotamento carrello dopo ordine confermato
- [ ] Storico ordini nel profilo con stati colorati

### SEO

- [ ] Meta tags dinamici per pagine CMS
- [ ] Tag `<title>` con keyword prodotto nel dettaglio
- [ ] Alt text su immagini prodotti
- [ ] Structured data (JSON-LD) per i prodotti

---

> **Contatti:** Per supporto tecnico sull'integrazione, contattare il team CN Solution.
