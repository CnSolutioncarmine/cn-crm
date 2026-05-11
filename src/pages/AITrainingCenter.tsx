import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Brain, Upload, BookOpen, BarChart3, FileText, Gift, Trophy, ShoppingCart, Newspaper } from "lucide-react";
import { ManualTrainingForm } from "@/components/ai-training/ManualTrainingForm";
import { TicketImporter } from "@/components/ai-training/TicketImporter";
import { LearnedSolutionsManager } from "@/components/ai-training/LearnedSolutionsManager";
import { TrainingStats } from "@/components/ai-training/TrainingStats";
import { AIPoliciesManager } from "@/components/ai-training/AIPoliciesManager";
import { AIGiftsManager } from "@/components/ai-training/AIGiftsManager";
import { GamificationPanel } from "@/components/training/GamificationPanel";
import { AISalesTrainingManager } from "@/components/ai-training/AISalesTrainingManager";
import { ArticleGenerator } from "@/components/ai-training/ArticleGenerator";

export default function AITrainingCenter() {
  const [activeTab, setActiveTab] = useState("gamification");

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Brain className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Centro Training AI</h1>
            <p className="text-muted-foreground">
              Insegna all'AI nuove soluzioni e gestisci la conoscenza acquisita
            </p>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex w-full overflow-x-auto h-auto gap-1 p-1">
          <TabsTrigger value="gamification" className="flex items-center gap-2 py-3">
            <Trophy className="h-4 w-4" />
            <span className="hidden sm:inline">Classifica</span>
            <span className="sm:hidden">🏆</span>
          </TabsTrigger>
          <TabsTrigger value="sales" className="flex items-center gap-2 py-3">
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Vendite</span>
            <span className="sm:hidden">🛒</span>
          </TabsTrigger>
          <TabsTrigger value="manual" className="flex items-center gap-2 py-3">
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">Insegna</span>
            <span className="sm:hidden">Insegna</span>
          </TabsTrigger>
          <TabsTrigger value="import" className="flex items-center gap-2 py-3">
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Importa</span>
            <span className="sm:hidden">Importa</span>
          </TabsTrigger>
          <TabsTrigger value="solutions" className="flex items-center gap-2 py-3">
            <Brain className="h-4 w-4" />
            <span className="hidden sm:inline">Soluzioni</span>
            <span className="sm:hidden">Soluzioni</span>
          </TabsTrigger>
          <TabsTrigger value="policies" className="flex items-center gap-2 py-3">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Policy</span>
            <span className="sm:hidden">Policy</span>
          </TabsTrigger>
          <TabsTrigger value="gifts" className="flex items-center gap-2 py-3">
            <Gift className="h-4 w-4" />
            <span className="hidden sm:inline">Omaggi</span>
            <span className="sm:hidden">Omaggi</span>
          </TabsTrigger>
          <TabsTrigger value="articles" className="flex items-center gap-2 py-3">
            <Newspaper className="h-4 w-4" />
            <span className="hidden sm:inline">Articoli</span>
            <span className="sm:hidden">📰</span>
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2 py-3">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Stats</span>
            <span className="sm:hidden">Stats</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gamification">
          <GamificationPanel />
        </TabsContent>

        <TabsContent value="sales">
          <AISalesTrainingManager />
        </TabsContent>

        <TabsContent value="manual">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Insegna una Nuova Soluzione all'AI
              </CardTitle>
              <CardDescription>
                Aggiungi manualmente soluzioni basate sulla tua esperienza. 
                L'AI le utilizzerà per rispondere ai clienti con problemi simili.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ManualTrainingForm />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="import">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Importa Ticket da Altri Sistemi
              </CardTitle>
              <CardDescription>
                Carica file CSV o Excel con ticket storici. L'AI analizzerà 
                le risoluzioni per apprendere nuove soluzioni automaticamente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TicketImporter />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="solutions">
          <LearnedSolutionsManager />
        </TabsContent>

        <TabsContent value="policies">
          <AIPoliciesManager />
        </TabsContent>

        <TabsContent value="gifts">
          <AIGiftsManager />
        </TabsContent>

        <TabsContent value="articles">
          <ArticleGenerator />
        </TabsContent>

        <TabsContent value="stats">
          <TrainingStats />
        </TabsContent>
      </Tabs>
    </div>
  );
}
