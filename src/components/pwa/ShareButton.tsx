import { Share2, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useState } from 'react';
import { useAdvancedPWA } from '@/hooks/useAdvancedPWA';

interface ShareButtonProps {
  title: string;
  text?: string;
  url?: string;
  files?: File[];
  className?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  showLabel?: boolean;
}

export function ShareButton({
  title,
  text,
  url,
  files,
  className = '',
  variant = 'outline',
  size = 'default',
  showLabel = true,
}: ShareButtonProps) {
  const { shareSupported, share, canShare, vibrateTap } = useAdvancedPWA();
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    vibrateTap();

    const shareData: ShareData = {
      title,
      text,
      url: url || window.location.href,
    };

    // Add files if supported
    if (files && files.length > 0 && canShare({ files })) {
      shareData.files = files;
    }

    if (shareSupported && canShare(shareData)) {
      const success = await share(shareData);
      if (success) {
        toast.success('Condiviso con successo');
      }
    } else {
      // Fallback: copy to clipboard
      await fallbackCopy();
    }
  };

  const fallbackCopy = async () => {
    const textToCopy = `${title}\n${text || ''}\n${url || window.location.href}`.trim();
    
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast.success('Copiato negli appunti');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Impossibile copiare');
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleShare}
      className={className}
    >
      {copied ? (
        <Check className="h-4 w-4" />
      ) : shareSupported ? (
        <Share2 className="h-4 w-4" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
      {showLabel && (
        <span className="ml-2">
          {copied ? 'Copiato!' : shareSupported ? 'Condividi' : 'Copia link'}
        </span>
      )}
    </Button>
  );
}
