import React from 'react';
import { MessageCircle, User, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AnonymousWelcomeProps {
  companyName: string;
  primaryColor?: string;
  onQuickStart: () => void;
  onFullForm: () => void;
}

export function AnonymousWelcome({ 
  companyName, 
  primaryColor, 
  onQuickStart, 
  onFullForm 
}: AnonymousWelcomeProps) {
  return (
    <div className="flex-1 p-4 flex flex-col justify-center">
      <div className="text-center mb-6">
        <div 
          className="h-16 w-16 rounded-full mx-auto mb-4 flex items-center justify-center text-white"
          style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
        >
          <MessageCircle className="h-8 w-8" />
        </div>
        <h4 className="font-semibold text-lg">Benvenuto!</h4>
        <p className="text-sm text-muted-foreground mt-1">
          Come possiamo aiutarti oggi?
        </p>
      </div>

      <div className="space-y-3">
        {/* Quick Start - Anonymous */}
        <Button
          onClick={onQuickStart}
          className="w-full h-auto py-4 flex flex-col items-start gap-1"
          style={primaryColor ? { backgroundColor: primaryColor } : undefined}
        >
          <div className="flex items-center gap-2 w-full">
            <Zap className="h-5 w-5" />
            <span className="font-semibold">Inizia subito</span>
          </div>
          <span className="text-xs opacity-80 text-left">
            Assistenza rapida senza registrazione
          </span>
        </Button>

        {/* Full Form */}
        <Button
          onClick={onFullForm}
          variant="outline"
          className="w-full h-auto py-4 flex flex-col items-start gap-1"
        >
          <div className="flex items-center gap-2 w-full">
            <User className="h-5 w-5" />
            <span className="font-semibold">Inserisci i tuoi dati</span>
          </div>
          <span className="text-xs text-muted-foreground text-left">
            Con matricola ricevi supporto personalizzato
          </span>
        </Button>
      </div>

      <div className="mt-6 text-center text-xs text-muted-foreground space-y-1">
        <p>💬 Chat con AI per risolvere problemi comuni</p>
        <p>📸 Puoi allegare foto del problema</p>
        <p>👤 Possibilità di parlare con un operatore</p>
      </div>
    </div>
  );
}
