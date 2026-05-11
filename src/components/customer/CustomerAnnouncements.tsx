import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Bell, Megaphone, Info, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  priority: string;
  published_at: string;
}

export function CustomerAnnouncements() {
  const { data: announcements, isLoading } = useQuery({
    queryKey: ['customer-announcements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_announcements')
        .select('*')
        .order('published_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data as Announcement[];
    }
  });

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'urgente':
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case 'novita':
        return <Megaphone className="h-4 w-4 text-primary" />;
      case 'info':
        return <Info className="h-4 w-4 text-accent-foreground" />;
      default:
        return <Bell className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'alta':
        return <Badge variant="destructive" className="text-[10px]">Importante</Badge>;
      case 'media':
        return <Badge variant="secondary" className="text-[10px]">Avviso</Badge>;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            Notizie e Comunicazioni
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0 space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="p-3 rounded-lg border">
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-full mb-1" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!announcements || announcements.length === 0) {
    return (
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            Notizie e Comunicazioni
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          <div className="text-center py-6 text-muted-foreground">
            <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nessuna comunicazione al momento</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-xs sm:text-base flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" />
          Notizie
          {announcements.length > 0 && (
            <Badge variant="secondary" className="text-[9px] ml-auto">
              {announcements.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-1.5">
        {announcements.map(announcement => (
          <div 
            key={announcement.id} 
            className="p-2.5 rounded-lg border hover:bg-accent/50 active:bg-accent transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-2">
              {getCategoryIcon(announcement.category)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <h4 className="font-medium text-xs sm:text-sm truncate">{announcement.title}</h4>
                  {getPriorityBadge(announcement.priority)}
                </div>
                <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-2">
                  {announcement.content}
                </p>
                <p className="text-[9px] text-muted-foreground mt-1">
                  {format(new Date(announcement.published_at), 'd MMM', { locale: it })}
                </p>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
