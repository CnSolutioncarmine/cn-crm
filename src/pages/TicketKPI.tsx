import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TicketKPIDashboard } from "@/components/ticket/TicketKPIDashboard";
import { WeeklyKPIReport } from "@/components/ticket/WeeklyKPIReport";

export default function TicketKPI() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/ticket')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-xl md:text-2xl font-bold">KPI Ticket</h1>
          <p className="text-sm text-muted-foreground">
            Dashboard performance assistenza tecnica
          </p>
        </div>
      </div>

      {/* Weekly KPI Report (D) */}
      <WeeklyKPIReport />

      {/* KPI Dashboard */}
      <TicketKPIDashboard />
    </div>
  );
}
