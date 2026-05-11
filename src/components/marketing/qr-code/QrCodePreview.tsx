import { useRef, forwardRef, useImperativeHandle } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";
import type { QrStyle } from "@/hooks/useQrCodes";

interface QrCodePreviewProps {
  value: string;
  style?: QrStyle;
  size?: number;
  asSvg?: boolean;
  className?: string;
}

export interface QrPreviewHandle {
  getCanvas: () => HTMLCanvasElement | null;
  getSvg: () => SVGSVGElement | null;
}

export const QrCodePreview = forwardRef<QrPreviewHandle, QrCodePreviewProps>(
  ({ value, style, size = 256, asSvg = false, className }, ref) => {
    const canvasRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
      getCanvas: () => canvasRef.current?.querySelector("canvas") || null,
      getSvg: () => svgRef.current?.querySelector("svg") || null,
    }));

    const fg = style?.fg || "#000000";
    const bg = style?.bg || "#FFFFFF";
    const ec = style?.ec_level || "M";
    const margin = style?.margin ?? 4;
    const safeValue = value || " ";

    const imageSettings = style?.logo_url
      ? {
          src: style.logo_url,
          height: Math.round(size * 0.18),
          width: Math.round(size * 0.18),
          excavate: true,
        }
      : undefined;

    return (
      <div
        className={cn("inline-block rounded-lg shadow-sm", className)}
        style={{ background: bg, padding: margin * 2 }}
      >
        {asSvg ? (
          <div ref={svgRef}>
            <QRCodeSVG
              value={safeValue}
              size={size}
              fgColor={fg}
              bgColor={bg}
              level={ec}
              marginSize={margin}
              imageSettings={imageSettings as any}
            />
          </div>
        ) : (
          <div ref={canvasRef}>
            <QRCodeCanvas
              value={safeValue}
              size={size}
              fgColor={fg}
              bgColor={bg}
              level={ec}
              marginSize={margin}
              imageSettings={imageSettings as any}
            />
          </div>
        )}
      </div>
    );
  }
);

QrCodePreview.displayName = "QrCodePreview";