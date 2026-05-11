import {
  Globe,
  ShoppingCart,
  Layers,
  Palette,
  Megaphone,
  Target,
  Share2,
  Mail,
  Server,
  Link2,
  Search,
} from "lucide-react";

// Configurazione tipi preventivo con icone, colori e gruppi
export const quoteTypeConfig: Record<
  string,
  {
    label: string;
    icon: React.ElementType;
    color: string;
    bgColor: string;
    group: "web" | "marketing" | "servizi";
  }
> = {
  // Web
  vetrina: {
    label: "Sito Vetrina",
    icon: Globe,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    group: "web",
  },
  ecommerce: {
    label: "E-Commerce",
    icon: ShoppingCart,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100 dark:bg-emerald-900/30",
    group: "web",
  },
  landing_page: {
    label: "Landing Page",
    icon: Layers,
    color: "text-purple-600",
    bgColor: "bg-purple-100 dark:bg-purple-900/30",
    group: "web",
  },
  portale_custom: {
    label: "Portale Custom",
    icon: Palette,
    color: "text-orange-600",
    bgColor: "bg-orange-100 dark:bg-orange-900/30",
    group: "web",
  },
  // Marketing
  marketing: {
    label: "Servizi Marketing",
    icon: Megaphone,
    color: "text-pink-600",
    bgColor: "bg-pink-100 dark:bg-pink-900/30",
    group: "marketing",
  },
  ads: {
    label: "Sponsorizzate / Ads",
    icon: Target,
    color: "text-red-600",
    bgColor: "bg-red-100 dark:bg-red-900/30",
    group: "marketing",
  },
  social_media: {
    label: "Social Media",
    icon: Share2,
    color: "text-indigo-600",
    bgColor: "bg-indigo-100 dark:bg-indigo-900/30",
    group: "marketing",
  },
  email_marketing: {
    label: "Email Marketing",
    icon: Mail,
    color: "text-cyan-600",
    bgColor: "bg-cyan-100 dark:bg-cyan-900/30",
    group: "marketing",
  },
  // Servizi
  hosting: {
    label: "Hosting",
    icon: Server,
    color: "text-slate-600",
    bgColor: "bg-slate-100 dark:bg-slate-900/30",
    group: "servizi",
  },
  dominio: {
    label: "Gestione Domini",
    icon: Link2,
    color: "text-teal-600",
    bgColor: "bg-teal-100 dark:bg-teal-900/30",
    group: "servizi",
  },
  seo: {
    label: "Servizi SEO",
    icon: Search,
    color: "text-amber-600",
    bgColor: "bg-amber-100 dark:bg-amber-900/30",
    group: "servizi",
  },
};

export const quoteGroupConfig = {
  web: {
    label: "Web",
    icon: Globe,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    gradient: "from-blue-500 to-blue-600",
  },
  marketing: {
    label: "Marketing",
    icon: Megaphone,
    color: "text-pink-600",
    bgColor: "bg-pink-100 dark:bg-pink-900/30",
    gradient: "from-pink-500 to-purple-600",
  },
  servizi: {
    label: "Servizi",
    icon: Server,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100 dark:bg-emerald-900/30",
    gradient: "from-emerald-500 to-teal-600",
  },
};

export function getQuoteTypeGroup(type: string): "web" | "marketing" | "servizi" {
  return quoteTypeConfig[type]?.group || "web";
}

export function isWebType(type: string): boolean {
  return getQuoteTypeGroup(type) === "web";
}
