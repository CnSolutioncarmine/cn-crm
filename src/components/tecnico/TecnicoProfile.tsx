import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Mail, 
  Phone, 
  Building, 
  LogOut, 
  Clock,
  CheckCircle,
  Calendar,
  BookOpen,
  PlayCircle
} from "lucide-react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { useAuthContext } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export function TecnicoProfile() {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions } = useInterventionSessions(employee?.id);
  const { signOut } = useAuthContext();

  const completedToday = sessions?.filter(s => {
    const today = new Date().toISOString().split('T')[0];
    return s.status === 'completed' && s.ended_at?.startsWith(today);
  }).length || 0;

  const completedThisMonth = sessions?.filter(s => {
    const thisMonth = new Date().toISOString().slice(0, 7);
    return s.status === 'completed' && s.ended_at?.startsWith(thisMonth);
  }).length || 0;

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || 'T';
  };

  if (!employee) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        Caricamento profilo...
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 pb-20">
      {/* Profile card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center text-center">
            <Avatar className="h-20 w-20 mb-4">
              <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                {getInitials(employee.first_name, employee.last_name)}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-semibold">
            {employee.first_name} {employee.last_name}
          </h2>
          <Badge variant="secondary" className="mt-2">
            Tecnico
          </Badge>
        </div>
      </CardContent>
    </Card>

    {/* Stats */}
    <div className="grid grid-cols-2 gap-3">
      <Card>
        <CardContent className="pt-4 pb-4 text-center">
          <CheckCircle className="h-6 w-6 mx-auto text-green-500 mb-2" />
          <p className="text-2xl font-bold">{completedToday}</p>
          <p className="text-xs text-muted-foreground">Interventi oggi</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-4 pb-4 text-center">
          <Calendar className="h-6 w-6 mx-auto text-blue-500 mb-2" />
          <p className="text-2xl font-bold">{completedThisMonth}</p>
          <p className="text-xs text-muted-foreground">Questo mese</p>
        </CardContent>
      </Card>
    </div>

    {/* Contact info */}
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Informazioni</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {employee.personal_email && (
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">{employee.personal_email}</span>
          </div>
        )}
          {employee.phone && (
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{employee.phone}</span>
            </div>
          )}
          <Separator />
          <div className="flex items-center gap-3">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">
              Attivo dal {employee.hire_date ? format(new Date(employee.hire_date), "d MMMM yyyy", { locale: it }) : '-'}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Aiuto & guide */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Aiuto & Guide</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            variant="outline"
            className="w-full justify-start"
            asChild
          >
            <a href="/docs/CN-Tecnico-QuickStart.pdf" target="_blank" rel="noopener noreferrer">
              <BookOpen className="h-4 w-4 mr-2" />
              Quick-Start PDF (stampabile)
            </a>
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              try { localStorage.removeItem("tecnico_onboarding_completed_v1"); } catch {}
              // Naviga alla home tecnico e lancia il tour guidato senza reload
              if (window.location.pathname !== "/tecnico") {
                window.location.href = "/tecnico?tab=tickets";
              } else {
                window.dispatchEvent(new CustomEvent("tecnico:start-tour"));
              }
            }}
          >
            <PlayCircle className="h-4 w-4 mr-2" />
            Rivedi tour iniziale
          </Button>
        </CardContent>
      </Card>

      {/* Sign out */}
      <Button
        variant="outline"
        className="w-full"
        onClick={signOut}
      >
        <LogOut className="h-4 w-4 mr-2" />
        Esci
      </Button>
    </div>
  );
}
