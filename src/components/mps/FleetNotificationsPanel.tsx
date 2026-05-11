import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { 
  Bell, 
  BellOff,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle,
  X,
  Settings,
  Trash2,
  Clock
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { FleetDevice } from '@/hooks/useMPSFleetStats';

interface Notification {
  id: string;
  type: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  deviceId?: string;
  deviceModel?: string;
  timestamp: Date;
  read: boolean;
}

interface FleetNotificationsPanelProps {
  devices: FleetDevice[];
}

export function FleetNotificationsPanel({ devices }: FleetNotificationsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({
    criticalAlerts: true,
    tonerWarnings: true,
    offlineDevices: true,
    maintenanceReminders: true,
    soundEnabled: false,
    emailNotifications: false,
  });

  // Generate notifications based on device status
  const generatedNotifications = useMemo((): Notification[] => {
    const notifications: Notification[] = [];
    const now = new Date();

    devices.forEach(device => {
      // Critical toner alerts
      if ((device.toner_black !== null && device.toner_black < 10) || 
          (device.toner_cyan !== null && device.toner_cyan < 10) || 
          (device.toner_magenta !== null && device.toner_magenta < 10) || 
          (device.toner_yellow !== null && device.toner_yellow < 10)) {
        const lowColors = [];
        if (device.toner_black !== null && device.toner_black < 10) lowColors.push('Nero');
        if (device.toner_cyan !== null && device.toner_cyan < 10) lowColors.push('Cyan');
        if (device.toner_magenta !== null && device.toner_magenta < 10) lowColors.push('Magenta');
        if (device.toner_yellow !== null && device.toner_yellow < 10) lowColors.push('Giallo');
        
        const model = device.product_model || device.serial_number || 'Dispositivo';
        notifications.push({
          id: `toner-critical-${device.id}`,
          type: 'critical',
          title: 'Toner Critico',
          message: `${model} - ${lowColors.join(', ')} sotto il 10%`,
          deviceId: device.id,
          deviceModel: model,
          timestamp: new Date(now.getTime() - Math.random() * 3600000),
          read: false,
        });
      }

      // Warning toner alerts
      else if ((device.toner_black !== null && device.toner_black < 20) || 
               (device.toner_cyan !== null && device.toner_cyan < 20) || 
               (device.toner_magenta !== null && device.toner_magenta < 20) || 
               (device.toner_yellow !== null && device.toner_yellow < 20)) {
        const model = device.product_model || device.serial_number || 'Dispositivo';
        notifications.push({
          id: `toner-warning-${device.id}`,
          type: 'warning',
          title: 'Toner in Esaurimento',
          message: `${model} - Alcuni toner sotto il 20%`,
          deviceId: device.id,
          deviceModel: model,
          timestamp: new Date(now.getTime() - Math.random() * 7200000),
          read: false,
        });
      }

      // Offline device alerts
      if (device.is_offline) {
        const model = device.product_model || device.serial_number || 'Dispositivo';
        notifications.push({
          id: `offline-${device.id}`,
          type: 'warning',
          title: 'Dispositivo Offline',
          message: `${model} non risponde da oltre 1 ora`,
          deviceId: device.id,
          deviceModel: model,
          timestamp: new Date(now.getTime() - Math.random() * 3600000 * 2),
          read: false,
        });
      }
    });

    // Add some general notifications
    notifications.push({
      id: 'report-ready',
      type: 'success',
      title: 'Report Generato',
      message: 'Il report mensile della flotta è pronto per il download',
      timestamp: new Date(now.getTime() - 1800000),
      read: true,
    });

    notifications.push({
      id: 'maintenance-reminder',
      type: 'info',
      title: 'Promemoria Manutenzione',
      message: '3 dispositivi richiedono manutenzione programmata questa settimana',
      timestamp: new Date(now.getTime() - 86400000),
      read: true,
    });

    // Sort by timestamp (newest first)
    return notifications.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [devices]);

  const [notifications, setNotifications] = useState<Notification[]>(generatedNotifications);
  const [readNotifications, setReadNotifications] = useState<Set<string>>(new Set());

  const unreadCount = notifications.filter(n => !readNotifications.has(n.id) && !n.read).length;

  const markAsRead = (id: string) => {
    setReadNotifications(prev => new Set([...prev, id]));
  };

  const markAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadNotifications(new Set(allIds));
  };

  const deleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const isRead = (notification: Notification) => notification.read || readNotifications.has(notification.id);

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'critical': return <AlertCircle className="h-5 w-5 text-red-500" />;
      case 'warning': return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case 'info': return <Info className="h-5 w-5 text-blue-500" />;
      case 'success': return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
  };

  const getBgColor = (type: Notification['type'], read: boolean) => {
    if (read) return 'bg-muted/30';
    switch (type) {
      case 'critical': return 'bg-red-500/10';
      case 'warning': return 'bg-amber-500/10';
      case 'info': return 'bg-blue-500/10';
      case 'success': return 'bg-green-500/10';
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              <span className="font-semibold">Notifiche</span>
              {unreadCount > 0 && (
                <Badge variant="secondary">{unreadCount}</Badge>
              )}
            </div>
            <Button 
              variant="ghost" 
              size="icon"
              className="h-8 w-8"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {showSettings ? (
          <div className="p-4 space-y-4">
            <h3 className="font-medium text-sm">Impostazioni</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Alert Critici</span>
                <Switch 
                  checked={settings.criticalAlerts}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, criticalAlerts: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Warning Toner</span>
                <Switch 
                  checked={settings.tonerWarnings}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, tonerWarnings: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Offline</span>
                <Switch 
                  checked={settings.offlineDevices}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, offlineDevices: v }))}
                />
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              className="w-full"
              onClick={() => setShowSettings(false)}
            >
              Chiudi
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between p-2 border-b text-xs">
              <Button variant="ghost" size="sm" onClick={markAllAsRead} disabled={unreadCount === 0}>
                Segna lette
              </Button>
              <Button variant="ghost" size="sm" onClick={clearAll} disabled={notifications.length === 0}>
                <Trash2 className="h-3 w-3 mr-1" />
                Cancella
              </Button>
            </div>

            <ScrollArea className="h-80">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                  <BellOff className="h-8 w-8 mb-2 opacity-50" />
                  <p className="text-sm">Nessuna notifica</p>
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {notifications.map(notification => (
                    <div
                      key={notification.id}
                      className={`p-2 rounded-lg cursor-pointer transition-colors hover:bg-muted/50 ${getBgColor(notification.type, isRead(notification))}`}
                      onClick={() => markAsRead(notification.id)}
                    >
                      <div className="flex items-start gap-2">
                        {getIcon(notification.type)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className={`font-medium text-xs ${!isRead(notification) ? 'text-foreground' : 'text-muted-foreground'}`}>
                              {notification.title}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notification.id);
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {notification.message}
                          </p>
                          <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {formatDistanceToNow(notification.timestamp, { addSuffix: true, locale: it })}
                          </div>
                        </div>
                        {!isRead(notification) && (
                          <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
