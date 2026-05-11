import jsPDF from "jspdf";
import { format, eachDayOfInterval, startOfMonth, endOfMonth, isWeekend } from "date-fns";
import { it } from "date-fns/locale";

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  department: string | null;
}

interface AttendanceData {
  employee_id: string;
  work_date: string;
  status: string;
  total_hours: number | null;
  first_entry: string | null;
  last_exit: string | null;
}

const statusLabels: Record<string, string> = {
  presente: "P",
  assente: "A",
  ferie: "F",
  permesso: "PE",
  malattia: "M",
  smart_working: "SW",
  trasferta: "T",
};

export function generateAttendanceReportPdf(
  employees: Employee[],
  attendanceData: AttendanceData[],
  year: number,
  month: number
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  
  const monthDate = new Date(year, month - 1, 1);
  const title = `Report Presenze - ${format(monthDate, "MMMM yyyy", { locale: it })}`;
  
  const daysInMonth = eachDayOfInterval({
    start: startOfMonth(monthDate),
    end: endOfMonth(monthDate),
  });

  // Header
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, 15);
  
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Generato il: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 22);

  // Legend
  doc.setFontSize(7);
  const legendItems = Object.entries(statusLabels).map(([key, val]) => {
    const labels: Record<string, string> = {
      presente: "Presente",
      assente: "Assente", 
      ferie: "Ferie",
      permesso: "Permesso",
      malattia: "Malattia",
      smart_working: "Smart Working",
      trasferta: "Trasferta",
    };
    return `${val}=${labels[key]}`;
  });
  doc.text(`Legenda: ${legendItems.join(" | ")}`, 14, 28);

  // Table settings
  const startY = 34;
  const rowHeight = 6;
  const nameColWidth = 40;
  const dayColWidth = 7;
  const hoursColWidth = 12;
  const startX = 10;

  // Table header
  doc.setFillColor(51, 51, 51);
  doc.rect(startX, startY, nameColWidth + (daysInMonth.length * dayColWidth) + hoursColWidth, rowHeight, "F");
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("Dipendente", startX + 2, startY + 4);

  // Day headers
  daysInMonth.forEach((day, index) => {
    const x = startX + nameColWidth + (index * dayColWidth);
    const dayNum = format(day, "d");
    const dayName = format(day, "EEE", { locale: it }).substring(0, 2);
    
    if (isWeekend(day)) {
      doc.setFillColor(100, 100, 100);
      doc.rect(x, startY, dayColWidth, rowHeight, "F");
    }
    
    doc.setTextColor(255, 255, 255);
    doc.text(dayNum, x + dayColWidth / 2, startY + 3, { align: "center" });
    doc.setFontSize(5);
    doc.text(dayName, x + dayColWidth / 2, startY + 5.5, { align: "center" });
    doc.setFontSize(7);
  });

  // Hours column header
  const hoursX = startX + nameColWidth + (daysInMonth.length * dayColWidth);
  doc.text("Ore", hoursX + hoursColWidth / 2, startY + 4, { align: "center" });

  // Employee rows
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");

  employees.forEach((employee, empIndex) => {
    const y = startY + ((empIndex + 1) * rowHeight);
    
    // Alternate row background
    if (empIndex % 2 === 0) {
      doc.setFillColor(245, 245, 245);
      doc.rect(startX, y, nameColWidth + (daysInMonth.length * dayColWidth) + hoursColWidth, rowHeight, "F");
    }

    // Employee name
    doc.setFontSize(6);
    const fullName = `${employee.last_name} ${employee.first_name}`;
    doc.text(fullName.substring(0, 22), startX + 2, y + 4);

    // Daily statuses
    let totalHours = 0;
    
    daysInMonth.forEach((day, dayIndex) => {
      const x = startX + nameColWidth + (dayIndex * dayColWidth);
      const dateStr = format(day, "yyyy-MM-dd");
      const attendance = attendanceData.find(
        a => a.employee_id === employee.id && a.work_date === dateStr
      );

      if (isWeekend(day)) {
        doc.setFillColor(230, 230, 230);
        doc.rect(x, y, dayColWidth, rowHeight, "F");
      }

      if (attendance) {
        const status = statusLabels[attendance.status] || "-";
        totalHours += attendance.total_hours || 0;

        // Color coding
        const colors: Record<string, [number, number, number]> = {
          P: [34, 197, 94],     // green
          A: [239, 68, 68],     // red
          F: [59, 130, 246],    // blue
          PE: [168, 85, 247],   // purple
          M: [249, 115, 22],    // orange
          SW: [6, 182, 212],    // cyan
          T: [245, 158, 11],    // amber
        };

        if (colors[status]) {
          doc.setTextColor(...colors[status]);
        } else {
          doc.setTextColor(100, 100, 100);
        }
        
        doc.setFontSize(6);
        doc.text(status, x + dayColWidth / 2, y + 4, { align: "center" });
        doc.setTextColor(0, 0, 0);
      } else if (!isWeekend(day)) {
        doc.setTextColor(200, 200, 200);
        doc.text("-", x + dayColWidth / 2, y + 4, { align: "center" });
        doc.setTextColor(0, 0, 0);
      }
    });

    // Total hours
    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.text(totalHours.toFixed(1), hoursX + hoursColWidth / 2, y + 4, { align: "center" });
    doc.setFont("helvetica", "normal");
  });

  // Table border
  const tableHeight = (employees.length + 1) * rowHeight;
  const tableWidth = nameColWidth + (daysInMonth.length * dayColWidth) + hoursColWidth;
  doc.setDrawColor(150, 150, 150);
  doc.rect(startX, startY, tableWidth, tableHeight);

  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(6);
  doc.setTextColor(100, 100, 100);
  doc.text("CN Solution - Sistema Gestionale", startX, pageHeight - 8);
  doc.text(`Pagina 1 di 1`, doc.internal.pageSize.width - 30, pageHeight - 8);

  // Save
  const filename = `report_presenze_${format(monthDate, "yyyy_MM")}.pdf`;
  doc.save(filename);

  return filename;
}
