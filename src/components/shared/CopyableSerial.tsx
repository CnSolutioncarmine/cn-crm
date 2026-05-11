import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Props {
  value: string;
  /** Etichetta usata nel toast, es. "Matricola macchina" o "S/N optional". Default: "Matricola" */
  label?: string;
  className?: string;
  /** Mostra la sigla "S/N " come prefisso. Default false */
  showPrefix?: boolean;
}

/**
 * Visualizza una matricola in font monospace con un pulsantino per copiarla
 * negli appunti. Pensato per liste/anteprime ticket dove serve poter
 * recuperare velocemente il S/N senza aprire il dettaglio.
 */
export function CopyableSerial({ value, label = "Matricola", className, showPrefix = false }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copiata`, { description: value });
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Impossibile copiare negli appunti");
    }
  };

  return (
    <span className={cn("inline-flex items-center gap-1 max-w-full", className)}>
      {showPrefix && <span className="text-muted-foreground">S/N</span>}
      <span className="font-mono break-all">{value}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        aria-label={`Copia ${label}`}
        title={`Copia ${label}`}
      >
        {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
      </button>
    </span>
  );
}