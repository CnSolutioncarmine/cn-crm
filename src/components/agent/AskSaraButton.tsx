import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface Props {
  device: {
    product_brand?: string | null;
    product_model?: string | null;
    serial_number?: string | null;
    customer_description?: string | null;
    mps_device_id?: string;
  };
}

export function AskSaraButton({ device }: Props) {
  const navigate = useNavigate();

  const handleClick = () => {
    const context = [
      `Sto analizzando una stampante:`,
      `- Modello: ${device.product_brand || "?"} ${device.product_model || ""}`,
      device.serial_number ? `- S/N: ${device.serial_number}` : null,
      device.customer_description ? `- Cliente: ${device.customer_description}` : null,
      device.mps_device_id ? `- ID: ${device.mps_device_id}` : null,
      ``,
      `Aiutami ad analizzare lo stato e suggerisci eventuali azioni da intraprendere.`,
    ]
      .filter(Boolean)
      .join("\n");

    const params = new URLSearchParams({ prompt: context });
    navigate(`/chat?${params.toString()}`);
  };

  return (
    <Button size="sm" variant="outline" onClick={handleClick} className="gap-1">
      <Sparkles className="h-4 w-4 text-purple-600" />
      Chiedi a Sara
    </Button>
  );
}
