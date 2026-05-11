import { AlertTriangle, Ban, CreditCard, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ClientBlockType = 'none' | 'administrative' | 'payment_due' | 'other';

export interface ClientBlockInfo {
  block_type: ClientBlockType | null;
  block_reason: string | null;
  block_amount: number | null;
  blocked_at: string | null;
}

interface ClientBlockAlertProps {
  blockInfo: ClientBlockInfo;
  className?: string;
  compact?: boolean;
}

const blockConfig: Record<Exclude<ClientBlockType, 'none'>, {
  icon: typeof AlertTriangle;
  title: string;
  color: string;
  bgColor: string;
  borderColor: string;
}> = {
  administrative: {
    icon: Ban,
    title: "Blocco Amministrativo",
    color: "text-orange-600",
    bgColor: "bg-orange-50 dark:bg-orange-950/20",
    borderColor: "border-orange-300 dark:border-orange-800",
  },
  payment_due: {
    icon: CreditCard,
    title: "Blocco per Insoluto",
    color: "text-red-600",
    bgColor: "bg-red-50 dark:bg-red-950/20",
    borderColor: "border-red-300 dark:border-red-800",
  },
  other: {
    icon: AlertCircle,
    title: "Blocco Anagrafica",
    color: "text-yellow-600",
    bgColor: "bg-yellow-50 dark:bg-yellow-950/20",
    borderColor: "border-yellow-300 dark:border-yellow-800",
  },
};

export function ClientBlockAlert({ blockInfo, className, compact = false }: ClientBlockAlertProps) {
  const { block_type, block_reason, block_amount } = blockInfo;
  
  if (!block_type || block_type === 'none') return null;
  
  const config = blockConfig[block_type];
  const Icon = config.icon;
  
  if (compact) {
    return (
      <Badge 
        variant="outline" 
        className={cn(
          "gap-1.5 font-medium",
          config.color,
          config.bgColor,
          config.borderColor,
          className
        )}
      >
        <Icon className="h-3 w-3" />
        {config.title}
        {block_type === 'payment_due' && block_amount && (
          <span className="font-bold">€{block_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        )}
      </Badge>
    );
  }
  
  return (
    <Alert 
      variant="destructive" 
      className={cn(
        config.bgColor,
        config.borderColor,
        "border-2",
        className
      )}
    >
      <Icon className={cn("h-5 w-5", config.color)} />
      <AlertTitle className={cn("font-semibold", config.color)}>
        {config.title}
        {block_type === 'payment_due' && block_amount && (
          <span className="ml-2 text-lg">
            Importo: €{block_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </span>
        )}
      </AlertTitle>
      <AlertDescription className="text-foreground/80">
        {block_reason || "Cliente bloccato. Contattare l'amministrazione prima di procedere."}
      </AlertDescription>
    </Alert>
  );
}

export function ClientBlockBadge({ blockInfo, className }: { blockInfo: ClientBlockInfo; className?: string }) {
  return <ClientBlockAlert blockInfo={blockInfo} compact className={className} />;
}
