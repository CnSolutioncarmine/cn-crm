import { Clock, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow, differenceInMinutes, isPast } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface SLAWidgetProps {
  responseDueAt: string | null;
  resolutionDueAt: string | null;
  responseMetAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  className?: string;
}

export function SLAWidget({
  responseDueAt,
  resolutionDueAt,
  responseMetAt,
  resolvedAt,
  createdAt,
  className
}: SLAWidgetProps) {
  const now = new Date();
  
  // Calculate response SLA status
  const getResponseStatus = () => {
    if (responseMetAt) {
      const metTime = new Date(responseMetAt);
      const dueTime = responseDueAt ? new Date(responseDueAt) : null;
      if (dueTime && metTime <= dueTime) {
        return { status: 'met', label: 'Rispettato', color: 'text-green-500' };
      }
      return { status: 'breached', label: 'Violato', color: 'text-destructive' };
    }
    if (!responseDueAt) return { status: 'none', label: 'Non definito', color: 'text-muted-foreground' };
    
    const dueTime = new Date(responseDueAt);
    if (isPast(dueTime)) {
      return { status: 'breached', label: 'Scaduto', color: 'text-destructive' };
    }
    
    const minutesLeft = differenceInMinutes(dueTime, now);
    if (minutesLeft <= 30) {
      return { status: 'warning', label: 'In scadenza', color: 'text-yellow-500' };
    }
    return { status: 'ok', label: 'In tempo', color: 'text-green-500' };
  };

  // Calculate resolution SLA status
  const getResolutionStatus = () => {
    if (resolvedAt) {
      const resolvedTime = new Date(resolvedAt);
      const dueTime = resolutionDueAt ? new Date(resolutionDueAt) : null;
      if (dueTime && resolvedTime <= dueTime) {
        return { status: 'met', label: 'Rispettato', color: 'text-green-500' };
      }
      return { status: 'breached', label: 'Violato', color: 'text-destructive' };
    }
    if (!resolutionDueAt) return { status: 'none', label: 'Non definito', color: 'text-muted-foreground' };
    
    const dueTime = new Date(resolutionDueAt);
    if (isPast(dueTime)) {
      return { status: 'breached', label: 'Scaduto', color: 'text-destructive' };
    }
    
    const minutesLeft = differenceInMinutes(dueTime, now);
    if (minutesLeft <= 60) {
      return { status: 'warning', label: 'In scadenza', color: 'text-yellow-500' };
    }
    return { status: 'ok', label: 'In tempo', color: 'text-green-500' };
  };

  const responseStatus = getResponseStatus();
  const resolutionStatus = getResolutionStatus();

  // Calculate progress percentage
  const getProgress = (dueAt: string | null, completedAt: string | null) => {
    if (!dueAt) return 0;
    if (completedAt) return 100;
    
    const start = new Date(createdAt).getTime();
    const due = new Date(dueAt).getTime();
    const current = now.getTime();
    
    const total = due - start;
    const elapsed = current - start;
    
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'met':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'breached':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getProgressColor = (status: string) => {
    switch (status) {
      case 'met':
        return 'bg-green-500';
      case 'breached':
        return 'bg-destructive';
      case 'warning':
        return 'bg-yellow-500';
      default:
        return 'bg-primary';
    }
  };

  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="h-4 w-4" />
          SLA Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Response SLA */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Prima Risposta</span>
            <div className="flex items-center gap-2">
              {getStatusIcon(responseStatus.status)}
              <Badge variant={responseStatus.status === 'breached' ? 'destructive' : responseStatus.status === 'warning' ? 'outline' : 'secondary'}>
                {responseStatus.label}
              </Badge>
            </div>
          </div>
          <Progress 
            value={getProgress(responseDueAt, responseMetAt)} 
            className="h-2"
          />
          {responseDueAt && !responseMetAt && (
            <p className="text-xs text-muted-foreground">
              Scadenza: {formatDistanceToNow(new Date(responseDueAt), { addSuffix: true, locale: it })}
            </p>
          )}
        </div>

        {/* Resolution SLA */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Risoluzione</span>
            <div className="flex items-center gap-2">
              {getStatusIcon(resolutionStatus.status)}
              <Badge variant={resolutionStatus.status === 'breached' ? 'destructive' : resolutionStatus.status === 'warning' ? 'outline' : 'secondary'}>
                {resolutionStatus.label}
              </Badge>
            </div>
          </div>
          <Progress 
            value={getProgress(resolutionDueAt, resolvedAt)} 
            className="h-2"
          />
          {resolutionDueAt && !resolvedAt && (
            <p className="text-xs text-muted-foreground">
              Scadenza: {formatDistanceToNow(new Date(resolutionDueAt), { addSuffix: true, locale: it })}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
