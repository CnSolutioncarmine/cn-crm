import React from 'react';
import { History, MessageCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export interface StoredSession {
  conversationId: string;
  customerName?: string;
  serialNumber?: string;
  lastActivity: number;
  contractStatus?: string;
}

interface ConversationResumeProps {
  session: StoredSession;
  onResume: () => void;
  onNewChat: () => void;
  primaryColor?: string;
}

export function ConversationResume({
  session,
  onResume,
  onNewChat,
  primaryColor,
}: ConversationResumeProps) {
  const lastActivityDate = new Date(session.lastActivity);
  const timeAgo = getTimeAgo(lastActivityDate);

  return (
    <div className="flex-1 p-4 flex flex-col items-center justify-center">
      <Card className="w-full max-w-sm p-6 text-center space-y-4">
        <div 
          className="h-14 w-14 rounded-full mx-auto flex items-center justify-center"
          style={{ backgroundColor: `${primaryColor || 'hsl(var(--primary))'}20` }}
        >
          <History 
            className="h-7 w-7" 
            style={{ color: primaryColor || 'hsl(var(--primary))' }}
          />
        </div>

        <div>
          <h4 className="font-semibold text-lg">Conversazione precedente</h4>
          <p className="text-sm text-muted-foreground mt-1">
            Hai una chat aperta da {timeAgo}
          </p>
        </div>

        {(session.customerName || session.serialNumber) && (
          <div className="bg-muted/50 rounded-lg p-3 text-sm">
            {session.customerName && (
              <p><strong>Nome:</strong> {session.customerName}</p>
            )}
            {session.serialNumber && (
              <p><strong>Matricola:</strong> {session.serialNumber}</p>
            )}
          </div>
        )}

        <div className="space-y-2 pt-2">
          <Button 
            onClick={onResume}
            className="w-full"
            style={primaryColor ? { backgroundColor: primaryColor } : undefined}
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            Continua conversazione
          </Button>
          <Button 
            variant="outline"
            onClick={onNewChat}
            className="w-full"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Inizia nuova chat
          </Button>
        </div>
      </Card>
    </div>
  );
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  
  if (diffMins < 1) return 'pochi secondi';
  if (diffMins < 60) return `${diffMins} minut${diffMins === 1 ? 'o' : 'i'}`;
  if (diffHours < 24) return `${diffHours} or${diffHours === 1 ? 'a' : 'e'}`;
  
  return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}
