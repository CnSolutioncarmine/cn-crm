/**
 * Generates a QR code as a data URL using a canvas element.
 * Uses the qrcode.react library rendered off-screen.
 */
export async function generateQrCodeDataUrl(url: string, size: number = 150): Promise<string> {
  // Use a simple QR code generation via canvas
  // We'll use a lightweight approach with the qr-code generation
  const { QRCodeCanvas } = await import('qrcode.react');
  const { createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');

  return new Promise((resolve) => {
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    document.body.appendChild(container);

    const root = createRoot(container);
    root.render(
      createElement(QRCodeCanvas, {
        value: url,
        size,
        level: 'M',
        includeMargin: false,
      })
    );

    // Wait for render
    setTimeout(() => {
      const canvas = container.querySelector('canvas');
      if (canvas) {
        resolve(canvas.toDataURL('image/png'));
      } else {
        resolve('');
      }
      root.unmount();
      document.body.removeChild(container);
    }, 100);
  });
}

/**
 * Draws the portal credentials section on a jsPDF document.
 */
export async function drawPortalCredentialsSection(
  doc: any,
  y: number,
  marginLeft: number,
  contentWidth: number,
  customerCode: string,
  vatNumber: string,
  portalUrl: string,
  colors: {
    primary: { r: number; g: number; b: number };
    text: { r: number; g: number; b: number };
    muted: { r: number; g: number; b: number };
    border: { r: number; g: number; b: number };
    lightBg: { r: number; g: number; b: number };
  }
): Promise<number> {
  const qrDataUrl = await generateQrCodeDataUrl(portalUrl, 200);
  
  const boxHeight = 15;
  
  // Section title
  doc.setFontSize(5.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
  doc.text("PORTALE CLIENTI", marginLeft, y);
  y += 2.5;

  // Box background
  doc.setDrawColor(colors.border.r, colors.border.g, colors.border.b);
  doc.setFillColor(colors.lightBg.r, colors.lightBg.g, colors.lightBg.b);
  doc.roundedRect(marginLeft, y, contentWidth, boxHeight, 1.5, 1.5, "FD");

  // QR Code on the left (smaller)
  if (qrDataUrl) {
    try {
      doc.addImage(qrDataUrl, "PNG", marginLeft + 1.5, y + 1.5, 12, 12);
    } catch (e) {
      console.warn("QR code rendering failed:", e);
    }
  }

  // Text on the right
  const textX = marginLeft + 15;
  let textY = y + 3.5;

  doc.setFontSize(6);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(colors.text.r, colors.text.g, colors.text.b);
  doc.text(`Accedi al Portale Clienti   |   Codice: ${customerCode}   |   Password: ${vatNumber}`, textX, textY);
  textY += 3;

  doc.setFontSize(5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(colors.muted.r, colors.muted.g, colors.muted.b);
  doc.text(`Scansiona il QR o visita ${portalUrl} - Password modificabile al primo accesso.`, textX, textY);

  return y + boxHeight + 2;
}
