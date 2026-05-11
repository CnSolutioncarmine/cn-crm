import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Copy, Check, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { TRAINING_TYPES, SAMPLE_PHRASES, SalesTrainingType } from "@/hooks/useAISalesTraining";

interface SalesPhrasesLibraryProps {
  onSelectPhrase?: (phrase: string) => void;
}

export function SalesPhrasesLibrary({ onSelectPhrase }: SalesPhrasesLibraryProps) {
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SalesTrainingType>("upsell");

  const handleCopy = async (phrase: string, index: string) => {
    await navigator.clipboard.writeText(phrase);
    setCopiedIndex(index);
    toast.success("Frase copiata negli appunti");
    setTimeout(() => setCopiedIndex(null), 2000);
    
    if (onSelectPhrase) {
      onSelectPhrase(phrase);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <BookOpen className="h-5 w-5" />
          Libreria Frasi Predefinite
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as SalesTrainingType)}>
          <TabsList className="grid grid-cols-3 lg:grid-cols-6 h-auto mb-4">
            {TRAINING_TYPES.map((type) => (
              <TabsTrigger 
                key={type.value} 
                value={type.value}
                className="text-xs py-2"
              >
                <span className="mr-1">{type.icon}</span>
                <span className="hidden sm:inline">{type.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {TRAINING_TYPES.map((type) => (
            <TabsContent key={type.value} value={type.value}>
              <ScrollArea className="h-[200px]">
                <div className="space-y-2">
                  {SAMPLE_PHRASES[type.value].map((phrase, idx) => {
                    const phraseKey = `${type.value}-${idx}`;
                    return (
                      <div 
                        key={phraseKey}
                        className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                      >
                        <p className="flex-1 text-sm italic">"{phrase}"</p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleCopy(phrase, phraseKey)}
                        >
                          {copiedIndex === phraseKey ? (
                            <Check className="h-4 w-4 text-green-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
              
              <div className="mt-3 p-3 rounded-lg border border-dashed border-border">
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Variabili disponibili:</strong>{" "}
                  {"{prodotto}"}, {"{quantità}"}, {"{sconto}"}, {"{prezzo}"}, {"{categoria}"}, {"{risparmio}"}
                </p>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
