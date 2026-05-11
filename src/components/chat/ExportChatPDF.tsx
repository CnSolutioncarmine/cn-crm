import jsPDF from 'jspdf';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

interface MachineInfo {
  brand?: string;
  model?: string;
  serial?: string;
}

interface ExportChatPDFProps {
  messages: Message[];
  customerName?: string;
  machineInfo?: MachineInfo;
  companyName?: string;
}

export function exportChatToPDF({ 
  messages, 
  customerName, 
  machineInfo, 
  companyName = 'Assistenza Tecnica' 
}: ExportChatPDFProps) {
  const doc = new jsPDF();
  let y = 20;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const maxWidth = pageWidth - (margin * 2);
  
  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Conversazione Assistenza', margin, y);
  y += 10;
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(companyName, margin, y);
  y += 8;
  
  doc.text(`Data: ${format(new Date(), "dd MMMM yyyy 'alle' HH:mm", { locale: it })}`, margin, y);
  y += 6;
  
  if (customerName) {
    doc.text(`Cliente: ${customerName}`, margin, y);
    y += 6;
  }
  
  if (machineInfo && (machineInfo.brand || machineInfo.model)) {
    const machineText = [
      machineInfo.brand,
      machineInfo.model,
      machineInfo.serial ? `(${machineInfo.serial})` : ''
    ].filter(Boolean).join(' ');
    doc.text(`Macchina: ${machineText}`, margin, y);
    y += 6;
  }
  
  // Separator line
  y += 5;
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;
  
  // Reset text color
  doc.setTextColor(0);
  
  // Messages
  for (const msg of messages) {
    const isUser = msg.role === 'user';
    const prefix = isUser ? 'Tu: ' : 'Assistente: ';
    const fullText = prefix + msg.content;
    
    // Set font style
    doc.setFont('helvetica', isUser ? 'bold' : 'normal');
    doc.setFontSize(10);
    
    // Add timestamp if available
    if (msg.timestamp) {
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(format(msg.timestamp, 'HH:mm', { locale: it }), margin, y);
      doc.setTextColor(0);
      y += 5;
      doc.setFontSize(10);
    }
    
    // Wrap text
    const lines = doc.splitTextToSize(fullText, maxWidth);
    
    // Check page break
    const lineHeight = 5;
    const blockHeight = lines.length * lineHeight + 8;
    
    if (y + blockHeight > 280) {
      doc.addPage();
      y = 20;
    }
    
    // Draw background for assistant messages
    if (!isUser) {
      doc.setFillColor(245, 245, 245);
      doc.roundedRect(margin - 2, y - 3, maxWidth + 4, blockHeight - 2, 2, 2, 'F');
    }
    
    // Draw text
    doc.text(lines, margin, y);
    y += blockHeight;
  }
  
  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 15;
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text('Documento generato automaticamente dal sistema di assistenza', margin, footerY);
  
  // Save the file
  const fileName = `conversazione-${format(new Date(), 'yyyyMMdd-HHmm')}.pdf`;
  doc.save(fileName);
}

interface ExportButtonProps {
  messages: Message[];
  customerName?: string;
  machineInfo?: MachineInfo;
  companyName?: string;
  disabled?: boolean;
}

export function ExportChatButton({ 
  messages, 
  customerName, 
  machineInfo, 
  companyName,
  disabled 
}: ExportButtonProps) {
  const handleExport = () => {
    exportChatToPDF({ messages, customerName, machineInfo, companyName });
  };
  
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleExport}
      disabled={disabled || messages.length === 0}
      title="Esporta conversazione in PDF"
    >
      <Download className="h-4 w-4" />
    </Button>
  );
}
