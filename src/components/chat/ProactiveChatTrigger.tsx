import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ProactiveChatTriggerProps {
  delay?: number; // Seconds before showing popup (default: 30)
  message?: string; // Custom popup message
  pages?: string[]; // Routes where to activate (default: all)
  onTrigger: () => void; // Callback to open chat
  className?: string;
}

const STORAGE_KEY = 'proactive_chat_shown';

export function ProactiveChatTrigger({
  delay = 30,
  message = "Hai bisogno di assistenza? Sono qui per aiutarti!",
  pages,
  onTrigger,
  className,
}: ProactiveChatTriggerProps) {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Check if already shown in this session
    if (sessionStorage.getItem(STORAGE_KEY)) {
      return;
    }

    // Check if we're on an allowed page
    if (pages && pages.length > 0) {
      const isAllowedPage = pages.some(p => location.pathname.startsWith(p));
      if (!isAllowedPage) {
        return;
      }
    }

    // Set timer to show popup
    const timer = setTimeout(() => {
      setShow(true);
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, [delay, pages, location.pathname]);

  const handleAccept = () => {
    setShow(false);
    setDismissed(true);
    sessionStorage.setItem(STORAGE_KEY, 'true');
    onTrigger();
  };

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
    sessionStorage.setItem(STORAGE_KEY, 'true');
  };

  if (!show || dismissed) {
    return null;
  }

  return (
    <div
      className={cn(
        "fixed bottom-20 right-6 z-40 animate-in slide-in-from-bottom-4 fade-in duration-300",
        className
      )}
    >
      <Card className="w-72 shadow-lg border-primary/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <MessageCircle className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-foreground mb-3">{message}</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAccept}>
                  Sì, aiutami
                </Button>
                <Button size="sm" variant="ghost" onClick={handleDismiss}>
                  No, grazie
                </Button>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
