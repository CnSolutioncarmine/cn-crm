import { Plus, Users, FileText, Printer, Calculator } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuickAction {
  label: string;
  description: string;
  icon: React.ElementType;
  href: string;
  variant: "primary" | "default";
}

const actions: QuickAction[] = [
  {
    label: "Nuovo Preventivo Noleggio",
    description: "Crea un preventivo per noleggio stampante",
    icon: Calculator,
    href: "/preventivi/noleggio/nuovo",
    variant: "primary"
  },
  {
    label: "Nuovo Cliente",
    description: "Aggiungi un nuovo cliente",
    icon: Users,
    href: "/clienti/nuovo",
    variant: "default"
  },
  {
    label: "Nuovo Preventivo Vendita",
    description: "Crea un preventivo di vendita",
    icon: FileText,
    href: "/preventivi/vendita/nuovo",
    variant: "default"
  },
  {
    label: "Registra Macchina",
    description: "Aggiungi una nuova macchina installata",
    icon: Printer,
    href: "/macchine/nuova",
    variant: "default"
  },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-2 gap-4 animate-slide-up" style={{ animationDelay: "0.15s" }}>
      {actions.map((action, index) => (
        <button
          key={action.label}
          className={cn(
            "relative overflow-hidden p-5 rounded-xl text-left transition-all duration-300 group",
            action.variant === "primary"
              ? "bg-gradient-primary text-primary-foreground hover:shadow-lg hover:scale-[1.02]"
              : "bg-card shadow-card hover:shadow-lg hover:border-primary/20 border border-transparent"
          )}
          style={{ animationDelay: `${index * 0.05}s` }}
        >
          {/* Background decoration */}
          <div className={cn(
            "absolute -right-6 -bottom-6 w-20 h-20 rounded-full opacity-10 transition-transform group-hover:scale-150",
            action.variant === "primary" ? "bg-primary-foreground" : "bg-primary"
          )} />
          
          <div className="relative">
            <div className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center mb-3",
              action.variant === "primary" 
                ? "bg-primary-foreground/20" 
                : "bg-muted"
            )}>
              <action.icon className={cn(
                "w-5 h-5",
                action.variant === "primary" ? "text-primary-foreground" : "text-muted-foreground"
              )} />
            </div>
            
            <p className={cn(
              "font-medium mb-1",
              action.variant === "primary" ? "text-primary-foreground" : "text-foreground"
            )}>
              {action.label}
            </p>
            <p className={cn(
              "text-sm",
              action.variant === "primary" ? "text-primary-foreground/70" : "text-muted-foreground"
            )}>
              {action.description}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}
