import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: {
    mps_device_id: string;
    serial_number?: string | null;
    product_brand?: string | null;
    product_model?: string | null;
    customer_description?: string | null;
    ip_address?: string | null;
  };
}

/**
 * Etichetta QR formato Brother/Dymo 62x29mm.
 * 1mm ≈ 3.78px → 62mm ≈ 234px, 29mm ≈ 110px
 */
export function DeviceQRLabelDialog({ open, onOpenChange, device }: Props) {
  const labelRef = useRef<HTMLDivElement>(null);

  const qrPayload = JSON.stringify({
    type: "mif",
    id: device.mps_device_id,
    sn: device.serial_number,
  });

  const handlePrint = () => {
    if (!labelRef.current) return;
    const printWindow = window.open("", "", "width=400,height=300");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Etichetta MIF</title>
          <style>
            @page { size: 62mm 29mm; margin: 0; }
            body { margin: 0; font-family: Arial, sans-serif; }
            .label {
              width: 62mm; height: 29mm; padding: 1.5mm;
              display: flex; gap: 2mm; box-sizing: border-box;
            }
            .qr { flex-shrink: 0; }
            .info { flex: 1; font-size: 7pt; line-height: 1.15; overflow: hidden; }
            .info .brand { font-weight: bold; font-size: 8pt; }
            .info .sn { font-family: monospace; font-size: 7pt; }
          </style>
        </head>
        <body>${labelRef.current.innerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const handleDownloadPNG = async () => {
    if (!labelRef.current) return;
    const html2canvas = (await import("html2canvas")).default;
    const canvas = await html2canvas(labelRef.current, { scale: 4, backgroundColor: "#ffffff" });
    const link = document.createElement("a");
    link.download = `etichetta_${device.serial_number || device.mps_device_id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Etichetta inventario QR (62×29mm)</DialogTitle>
        </DialogHeader>

        <div className="flex justify-center p-4 bg-muted/30 rounded-md">
          <div
            ref={labelRef}
            className="bg-white border border-dashed border-muted-foreground"
            style={{ width: "234px", height: "110px", padding: "5px" }}
          >
            <div className="label flex gap-2 h-full" style={{ display: "flex", gap: "8px", height: "100%" }}>
              <div className="qr" style={{ flexShrink: 0 }}>
                <QRCodeSVG value={qrPayload} size={95} level="M" />
              </div>
              <div className="info" style={{ flex: 1, fontSize: "9px", lineHeight: 1.2, color: "#000", overflow: "hidden" }}>
                <div className="brand" style={{ fontWeight: "bold", fontSize: "10px" }}>
                  {device.product_brand} {device.product_model}
                </div>
                {device.serial_number && (
                  <div className="sn" style={{ fontFamily: "monospace", fontSize: "9px" }}>
                    S/N: {device.serial_number}
                  </div>
                )}
                {device.ip_address && <div>IP: {device.ip_address}</div>}
                {device.customer_description && (
                  <div style={{ marginTop: "2px", fontSize: "8px" }}>
                    {device.customer_description.substring(0, 40)}
                  </div>
                )}
                <div style={{ marginTop: "auto", paddingTop: "4px", fontSize: "7px", color: "#666" }}>
                  CN Solution
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Compatibile Brother QL-810W / Dymo LabelWriter su carta 62×29mm
        </p>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleDownloadPNG}>
            <Download className="h-4 w-4 mr-1" />
            PNG
          </Button>
          <Button onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" />
            Stampa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
