import { QRCodeSVG } from "qrcode.react";
import { Download, QrCode, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useRef } from "react";

interface MachineQRCodeProps {
  machineId: string;
  serialNumber?: string;
  brand?: string;
  model?: string;
  lastReadingDate?: string | null;
  counterBw?: number;
  counterColor?: number;
  size?: number;
  /**
   * Mode for the QR code:
   * - 'technician': Links to /tecnico/macchina/{id} for technician access
   * - 'customer_support': Links to /assistenza?serial={serial}&company={companyId} for customer support
   */
  mode?: 'technician' | 'customer_support';
  companyId?: string;
}

export function MachineQRCode({ 
  machineId, 
  serialNumber, 
  brand, 
  model,
  lastReadingDate,
  counterBw,
  counterColor,
  size = 200,
  mode = 'technician',
  companyId
}: MachineQRCodeProps) {
  const qrRef = useRef<HTMLDivElement>(null);
  
  // Generate the QR code value based on mode
  const baseUrl = window.location.origin;
  const qrValue = mode === 'customer_support' && serialNumber
    ? `${baseUrl}/assistenza?serial=${encodeURIComponent(serialNumber)}${companyId ? `&company=${encodeURIComponent(companyId)}` : ''}`
    : `${baseUrl}/tecnico/macchina/${machineId}`;
  
  const handleDownload = () => {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) return;
    
    // Create a canvas to convert SVG to PNG
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    
    img.onload = () => {
      canvas.width = size * 2;
      canvas.height = size * 2;
      ctx?.fillRect(0, 0, canvas.width, canvas.height);
      ctx!.fillStyle = "white";
      ctx?.fillRect(0, 0, canvas.width, canvas.height);
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      const link = document.createElement("a");
      link.download = `QR-${serialNumber || machineId}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  };
  
  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) return;
    
    const svgData = new XMLSerializer().serializeToString(svg);
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Code - ${serialNumber || machineId}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              font-family: system-ui, -apple-system, sans-serif;
            }
            .qr-container {
              text-align: center;
              padding: 20px;
              border: 2px solid #000;
              border-radius: 8px;
            }
            .machine-info {
              margin-top: 16px;
              font-size: 14px;
            }
            .machine-info h3 {
              margin: 0 0 8px 0;
              font-size: 18px;
            }
            .machine-info p {
              margin: 4px 0;
              color: #666;
            }
            .serial {
              font-family: monospace;
              font-size: 16px;
              font-weight: bold;
              margin-top: 12px !important;
            }
            @media print {
              body { -webkit-print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            ${svgData}
            <div class="machine-info">
              ${brand && model ? `<h3>${brand} ${model}</h3>` : ''}
              ${serialNumber ? `<p class="serial">S/N: ${serialNumber}</p>` : ''}
              <p>Scansiona per info e assistenza</p>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <QrCode className="h-4 w-4" />
          QR Code
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            QR Code Macchina
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col items-center gap-4 py-4">
          <div 
            ref={qrRef}
            className="bg-white p-4 rounded-lg border"
          >
            <QRCodeSVG
              value={qrValue}
              size={size}
              level="H"
              includeMargin
            />
          </div>
          
          <div className="text-center text-sm text-muted-foreground">
            {brand && model && (
              <p className="font-medium text-foreground">{brand} {model}</p>
            )}
            {serialNumber && (
              <p className="font-mono">S/N: {serialNumber}</p>
            )}
            {(counterBw !== undefined || counterColor !== undefined) && (
              <div className="flex justify-center gap-4 mt-2 text-xs">
                {counterBw !== undefined && (
                  <span>B/N: <span className="font-mono font-medium">{counterBw.toLocaleString()}</span></span>
                )}
                {counterColor !== undefined && counterColor > 0 && (
                  <span>Colore: <span className="font-mono font-medium">{counterColor.toLocaleString()}</span></span>
                )}
              </div>
            )}
            {lastReadingDate && (
              <p className="text-xs mt-1">
                Ultima lettura: {format(new Date(lastReadingDate), "d MMM yyyy", { locale: it })}
              </p>
            )}
            <p className="mt-2">
              {mode === 'customer_support' 
                ? 'Scansiona per accedere all\'assistenza clienti'
                : 'Scansiona per visualizzare info macchina e creare ticket'
              }
            </p>
          </div>
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleDownload} className="gap-2">
              <Download className="h-4 w-4" />
              Scarica PNG
            </Button>
            <Button variant="outline" onClick={handlePrint} className="gap-2">
              <Printer className="h-4 w-4" />
              Stampa
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
