import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, FileImage, FileText, Check, X, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface SharedFile {
  name: string;
  type: string;
  size: number;
  data?: ArrayBuffer;
}

export default function ShareTarget() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [sharedData, setSharedData] = useState<{
    title?: string;
    text?: string;
    url?: string;
    files: SharedFile[];
  }>({
    files: [],
  });
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    const processSharedData = async () => {
      try {
        // Get URL params (for text shares)
        const title = searchParams.get('title') || undefined;
        const text = searchParams.get('text') || undefined;
        const url = searchParams.get('url') || undefined;

        // Process files from POST request if available
        const files: SharedFile[] = [];
        
        // Check for files in the cache (set by service worker)
        if ('caches' in window) {
          try {
            const cache = await caches.open('share-target-cache');
            const keys = await cache.keys();
            
            for (const request of keys) {
              const response = await cache.match(request);
              if (response) {
                const blob = await response.blob();
                const arrayBuffer = await blob.arrayBuffer();
                const fileName = request.url.split('/').pop() || 'shared-file';
                
                files.push({
                  name: fileName,
                  type: blob.type,
                  size: blob.size,
                  data: arrayBuffer,
                });
              }
            }

            // Clear the cache after processing
            for (const request of keys) {
              await cache.delete(request);
            }
          } catch (err) {
            console.error('Error processing cached files:', err);
          }
        }

        setSharedData({ title, text, url, files });
        setIsProcessing(false);

        if (!title && !text && !url && files.length === 0) {
          toast.info('Nessun contenuto condiviso rilevato');
          setTimeout(() => navigate('/tecnico'), 2000);
        }
      } catch (err) {
        console.error('Error processing shared data:', err);
        toast.error('Errore nel processare i dati condivisi');
        setIsProcessing(false);
      }
    };

    processSharedData();
  }, [searchParams, navigate]);

  const handleCreateTicket = () => {
    // Navigate to ticket creation with shared data
    const params = new URLSearchParams();
    if (sharedData.title) params.set('title', sharedData.title);
    if (sharedData.text) params.set('description', sharedData.text);
    if (sharedData.url) params.set('url', sharedData.url);
    
    navigate(`/tecnico?action=new-ticket&${params.toString()}`);
    toast.success('Contenuto pronto per nuovo ticket');
  };

  const handleAttachToTicket = () => {
    navigate('/tecnico?action=attach-shared');
    toast.success('Seleziona un ticket esistente per allegare');
  };

  const handleCancel = () => {
    navigate('/tecnico');
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <FileImage className="h-8 w-8 text-blue-500" />;
    if (type === 'application/pdf') return <FileText className="h-8 w-8 text-red-500" />;
    return <Upload className="h-8 w-8 text-muted-foreground" />;
  };

  if (isProcessing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Elaborazione contenuto condiviso...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-md mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Contenuto Condiviso
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {sharedData.title && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Titolo</label>
                <p className="mt-1">{sharedData.title}</p>
              </div>
            )}

            {sharedData.text && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Testo</label>
                <p className="mt-1 text-sm whitespace-pre-wrap">{sharedData.text}</p>
              </div>
            )}

            {sharedData.url && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">URL</label>
                <a 
                  href={sharedData.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="mt-1 text-sm text-primary hover:underline block truncate"
                >
                  {sharedData.url}
                </a>
              </div>
            )}

            {sharedData.files.length > 0 && (
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-2 block">
                  File ({sharedData.files.length})
                </label>
                <div className="space-y-2">
                  {sharedData.files.map((file, index) => (
                    <div 
                      key={index} 
                      className="flex items-center gap-3 p-3 bg-muted rounded-lg"
                    >
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {file.type} • {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Button onClick={handleCreateTicket} className="w-full" size="lg">
            <Check className="h-4 w-4 mr-2" />
            Crea Nuovo Ticket
          </Button>
          
          <Button onClick={handleAttachToTicket} variant="outline" className="w-full">
            Allega a Ticket Esistente
          </Button>

          <Button onClick={handleCancel} variant="ghost" className="w-full">
            <X className="h-4 w-4 mr-2" />
            Annulla
          </Button>
        </div>
      </div>
    </div>
  );
}
