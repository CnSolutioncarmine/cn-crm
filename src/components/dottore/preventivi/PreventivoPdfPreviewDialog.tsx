import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { buildPreventivoDataFromDottore } from "@/lib/dottore/buildDottorePreventivoData";
import { generatePreventivoPdf } from "@/lib/preventivoPdfGenerator";

interface Props {
  preventivoId: string | null;
  numero?: string;
  status?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Nessuna anteprima: alla "apertura" genera il PDF Navy e lo scarica direttamente,
 * poi richiude lo stato. Mantiene la stessa API del vecchio dialog.
 */
export function PreventivoPdfPreviewDialog({
  preventivoId,
  open,
  onOpenChange,
}: Props) {
  const runningRef = useRef(false);

  useEffect(() => {
    if (!open || !preventivoId) return;
    if (runningRef.current) return;
    runningRef.current = true;

    const toastId = toast.loading("Generazione PDF in corso…");
    (async () => {
      try {
        const { data, numero: nr } = await buildPreventivoDataFromDottore(
          preventivoId
        );
        const base64 = (await generatePreventivoPdf(data, {
          returnBase64: true,
        })) as string;
        const byteChars = atob(base64);
        const bytes = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          bytes[i] = byteChars.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const safeName = `Preventivo_Noleggio_${nr || "bozza"}_${
          (data.ragione_sociale || "cliente").replace(/[^a-zA-Z0-9]+/g, "_")
        }.pdf`;

        const a = document.createElement("a");
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        toast.success("PDF scaricato", { id: toastId });
      } catch (err: any) {
        toast.error(err?.message ?? "Errore generazione PDF", { id: toastId });
      } finally {
        runningRef.current = false;
        onOpenChange(false);
      }
    })();
  }, [open, preventivoId, onOpenChange]);

  return null;
}