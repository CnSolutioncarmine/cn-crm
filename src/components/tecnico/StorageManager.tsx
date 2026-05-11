import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  HardDrive, 
  Trash2, 
  RefreshCw, 
  Camera, 
  FileText, 
  PenTool,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { getStorageUsage, cleanupSyncedData, clearStore } from '@/utils/indexedDB';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface StorageStats {
  tickets: number;
  photos: number;
  signatures: number;
  pendingActions: number;
  totalBytes: number;
}

export const StorageManager: React.FC = () => {
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCleaning, setIsCleaning] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [clearTarget, setClearTarget] = useState<'all' | 'photos' | 'signatures' | null>(null);

  const fetchStats = async () => {
    setIsLoading(true);
    try {
      const usage = await getStorageUsage();
      setStats(usage);
    } catch (error) {
      console.error('Errore lettura storage:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleCleanup = async () => {
    setIsCleaning(true);
    try {
      const deleted = await cleanupSyncedData(7);
      toast.success(`Pulizia completata`, {
        description: `${deleted} elementi rimossi`,
      });
      await fetchStats();
    } catch (error) {
      console.error('Errore pulizia:', error);
      toast.error('Errore durante la pulizia');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleClearStore = async () => {
    if (!clearTarget) return;
    
    setIsCleaning(true);
    try {
      if (clearTarget === 'all') {
        await Promise.all([
          clearStore('photos'),
          clearStore('signatures'),
          clearStore('tickets'),
        ]);
        toast.success('Tutti i dati offline cancellati');
      } else if (clearTarget === 'photos') {
        await clearStore('photos');
        toast.success('Foto offline cancellate');
      } else if (clearTarget === 'signatures') {
        await clearStore('signatures');
        toast.success('Firme offline cancellate');
      }
      await fetchStats();
    } catch (error) {
      console.error('Errore cancellazione:', error);
      toast.error('Errore durante la cancellazione');
    } finally {
      setIsCleaning(false);
      setShowClearDialog(false);
      setClearTarget(null);
    }
  };

  const openClearDialog = (target: 'all' | 'photos' | 'signatures') => {
    setClearTarget(target);
    setShowClearDialog(true);
  };

  // Calculate storage quota percentage
  const storageQuota = 50 * 1024 * 1024; // 50 MB soft limit
  const usagePercent = stats ? Math.min((stats.totalBytes / storageQuota) * 100, 100) : 0;
  const isStorageHigh = usagePercent > 80;
  const isStorageCritical = usagePercent > 95;

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4" />
              Gestione Storage Offline
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchStats}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Storage usage bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Spazio utilizzato</span>
              <span className={isStorageCritical ? 'text-destructive font-medium' : ''}>
                {stats ? formatBytes(stats.totalBytes) : '...'} / 50 MB
              </span>
            </div>
            <Progress 
              value={usagePercent} 
              className={`h-2 ${isStorageCritical ? '[&>div]:bg-destructive' : isStorageHigh ? '[&>div]:bg-amber-500' : ''}`}
            />
            {isStorageHigh && (
              <div className="flex items-center gap-2 text-xs text-amber-600">
                <AlertCircle className="h-3 w-3" />
                {isStorageCritical 
                  ? 'Spazio quasi esaurito! Pulisci i dati sincronizzati.'
                  : 'Spazio in esaurimento. Considera una pulizia.'
                }
              </div>
            )}
          </div>

          {/* Stats breakdown */}
          {stats && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <FileText className="h-4 w-4 text-blue-500" />
                <div>
                  <p className="text-sm font-medium">{stats.tickets}</p>
                  <p className="text-xs text-muted-foreground">Ticket</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <Camera className="h-4 w-4 text-green-500" />
                <div>
                  <p className="text-sm font-medium">{stats.photos}</p>
                  <p className="text-xs text-muted-foreground">Foto</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <PenTool className="h-4 w-4 text-purple-500" />
                <div>
                  <p className="text-sm font-medium">{stats.signatures}</p>
                  <p className="text-xs text-muted-foreground">Firme</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <RefreshCw className="h-4 w-4 text-amber-500" />
                <div>
                  <p className="text-sm font-medium">{stats.pendingActions}</p>
                  <p className="text-xs text-muted-foreground">Azioni pendenti</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={handleCleanup}
              disabled={isCleaning}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Pulisci dati sincronizzati (&gt;7 giorni)
            </Button>
            
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openClearDialog('photos')}
                disabled={isCleaning || !stats?.photos}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Foto
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openClearDialog('signatures')}
                disabled={isCleaning || !stats?.signatures}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Firme
              </Button>
            </div>
            
            <Button
              variant="destructive"
              size="sm"
              className="w-full"
              onClick={() => openClearDialog('all')}
              disabled={isCleaning}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Cancella tutti i dati offline
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            I dati non sincronizzati andranno persi se cancellati
          </p>
        </CardContent>
      </Card>

      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma cancellazione</AlertDialogTitle>
            <AlertDialogDescription>
              {clearTarget === 'all' 
                ? 'Stai per cancellare TUTTI i dati offline (ticket, foto, firme). I dati non sincronizzati andranno persi permanentemente.'
                : clearTarget === 'photos'
                ? 'Stai per cancellare tutte le foto offline. Le foto non sincronizzate andranno perse.'
                : 'Stai per cancellare tutte le firme offline. Le firme non sincronizzate andranno perse.'
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleClearStore}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancella
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
