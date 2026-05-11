import { Badge } from "@/components/ui/badge";
import { Building2, Headphones, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  location: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Visualizza il tipo di intervento del ticket:
 *  - on_site     → On-site (al cliente)
 *  - remoto      → Hotline / Remoto
 *  - laboratorio → Laboratorio
 */
export function InterventionLocationBadge({ location, size = "sm", className }: Props) {
  if (!location) return null;

  // Normalizza varianti storiche: "on-site" / "on_site" / "onsite",
  // "remoto" / "remote" / "hotline", "laboratorio" / "lab" / "laboratory"
  const normalized = location.toLowerCase().replace(/[-\s]/g, "_");

  const config = (() => {
    switch (normalized) {
      case "on_site":
      case "onsite":
        return {
          label: "On-site",
          Icon: Building2,
          // verde: tecnico va al cliente
          classes: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
        };
      case "remoto":
      case "hotline":
      case "remote":
        return {
          label: "Hotline",
          Icon: Headphones,
          // blu: assistenza remota
          classes: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
        };
      case "laboratorio":
      case "lab":
      case "laboratory":
        return {
          label: "Laboratorio",
          Icon: Wrench,
          // ambra: macchina in officina
          classes: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
        };
      default:
        return null;
    }
  })();

  if (!config) return null;
  const { Icon, label, classes } = config;

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 font-medium whitespace-nowrap",
        size === "sm" ? "text-[10px] px-1.5 py-0 h-5" : "text-xs px-2 py-0.5",
        classes,
        className
      )}
    >
      <Icon className={cn(size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />
      {label}
    </Badge>
  );
}