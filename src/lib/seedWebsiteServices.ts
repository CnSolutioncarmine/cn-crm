import type { CreateServiceCatalogData } from "@/hooks/useWebsiteServiceCatalog";
import type { WebsiteItemCategory, RecurringPeriod } from "@/hooks/useWebsiteQuoteItems";

export interface ServiceSeedData extends CreateServiceCatalogData {
  category: WebsiteItemCategory;
  name: string;
  description: string;
  default_price: number;
  is_recurring: boolean;
  recurring_period?: RecurringPeriod;
  is_active: boolean;
}

export const PREDEFINED_SERVICES: ServiceSeedData[] = [
  // SVILUPPO
  {
    category: "sviluppo",
    name: "Sito Vetrina Base con Blog",
    description: "Homepage interattiva, fino a 15 pagine servizi, mappa interattiva sedi, blog/notizie categorizzabili, area 'Lavora con noi', modulo contatti + Chat WhatsApp, certificato SSL, SEO base + Google Analytics, 30 giorni assistenza post-lancio, 2 ore formazione back-end",
    default_price: 6000,
    is_recurring: false,
    is_active: true,
  },
  
  // HOSTING
  {
    category: "hosting",
    name: "Hosting SDD 10 + Dominio + 10 Email",
    description: "Hosting SDD 10GB ad alte prestazioni, dominio .it/.com incluso, 10 caselle email da 2GB ciascuna, Privacy e Cookie Policy conformi GDPR, certificato SSL incluso",
    default_price: 620,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  {
    category: "hosting",
    name: "Hosting Cloud 30 + Dominio + 15 Email",
    description: "Hosting Cloud 30GB ad alte prestazioni, dominio .it/.com incluso, 15 caselle email da 2GB ciascuna, Privacy e Cookie Policy conformi GDPR, certificato SSL incluso",
    default_price: 720,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  
  // MANUTENZIONE - SITI BASE
  {
    category: "manutenzione",
    name: "Assistenza Relax (Siti Base) - Mensile",
    description: "Gestione Dominio/Hosting/Email, Pronto soccorso (risposta <1h), Sicurezza 24/7 (monitoraggio e prevenzione attacchi), Manutenzione regolare (aggiornamenti WordPress/Plugin, pulizia database), Backup in Cloud (giornalieri), Controllo uptime e SSL, Report mensile, 20% sconto su ticket extra",
    default_price: 75,
    is_recurring: true,
    recurring_period: "mensile",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Relax (Siti Base) - Annuale",
    description: "Gestione Dominio/Hosting/Email, Pronto soccorso (risposta <1h), Sicurezza 24/7, Manutenzione regolare, Backup in Cloud, Controllo uptime e SSL, Report mensile, 20% sconto ticket. Sconto annuale incluso (listino €852)",
    default_price: 549,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Top (Siti Base) - Mensile",
    description: "Include tutti i servizi Relax + Modifiche illimitate testi/immagini forniti dal cliente (risposta <4h, 90% richieste evase in 48h), Ottimizzazione velocità continua (caricamento ottimizzato, prestazioni mantenute nel tempo)",
    default_price: 135,
    is_recurring: true,
    recurring_period: "mensile",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Top (Siti Base) - Annuale",
    description: "Include tutti i servizi Relax + Modifiche illimitate, Ottimizzazione velocità continua. Sconto annuale incluso (listino €1.596)",
    default_price: 1049,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  
  // MANUTENZIONE - SITI AVANZATI (WooCommerce, Prestashop, E-learning)
  {
    category: "manutenzione",
    name: "Assistenza Relax+ (Siti Avanzati) - Mensile",
    description: "Per WooCommerce, Prestashop, E-learning. Gestione Dominio/Hosting/Email, Pronto soccorso prioritario, Sicurezza 24/7, Supporto funzionalità avanzate (e-commerce, formazione online), Test su ambiente staging, Manutenzione regolare, Backup in Cloud (ogni 12h), Controllo uptime e SSL, Report mensile, 20% sconto ticket",
    default_price: 109,
    is_recurring: true,
    recurring_period: "mensile",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Relax+ (Siti Avanzati) - Annuale",
    description: "Per siti avanzati. Tutti i servizi Relax+ con sconto annuale (listino €1.276)",
    default_price: 949,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Advanced (Siti Avanzati) - Mensile",
    description: "Per siti avanzati. Include tutti i servizi Relax+ + Modifiche illimitate testi/immagini, Ottimizzazione velocità continua, Supporto avanzato e-commerce/piattaforme, Risposta prioritaria",
    default_price: 189,
    is_recurring: true,
    recurring_period: "mensile",
    is_active: true,
  },
  {
    category: "manutenzione",
    name: "Assistenza Advanced (Siti Avanzati) - Annuale",
    description: "Per siti avanzati. Tutti i servizi Advanced con sconto annuale (listino €2.236)",
    default_price: 1649,
    is_recurring: true,
    recurring_period: "annuale",
    is_active: true,
  },
  
  // FORMAZIONE
  {
    category: "formazione",
    name: "Formazione CMS (2 ore)",
    description: "2 ore di formazione sull'utilizzo della piattaforma (back-end WordPress/CMS) - Inclusa nel pacchetto sviluppo sito, da conteggiare separatamente per contratti solo assistenza",
    default_price: 0,
    is_recurring: false,
    is_active: true,
  },
];
