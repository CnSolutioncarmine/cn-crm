import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, ShoppingCart, FileSignature } from "lucide-react";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PreventiviVendita = lazy(() => import("./PreventiviVendita"));
const PreventiviNoleggio = lazy(() => import("./PreventiviNoleggio"));

export default function Preventivi() {
  const navigate = useNavigate();
  const [typeDialogOpen, setTypeDialogOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Preventivi</h1>
          <p className="text-muted-foreground text-sm">Gestione preventivi vendita e noleggio</p>
        </div>
        <Button onClick={() => setTypeDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Nuovo Preventivo
        </Button>
      </div>

      <Tabs defaultValue="vendita" className="w-full">
        <TabsList>
          <TabsTrigger value="vendita">Vendita</TabsTrigger>
          <TabsTrigger value="noleggio">Noleggio</TabsTrigger>
        </TabsList>
        <TabsContent value="vendita" className="mt-4">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PreventiviVendita />
          </Suspense>
        </TabsContent>
        <TabsContent value="noleggio" className="mt-4">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PreventiviNoleggio />
          </Suspense>
        </TabsContent>
      </Tabs>

      {/* Type Selection Dialog */}
      <Dialog open={typeDialogOpen} onOpenChange={setTypeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tipo di Preventivo</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <button
              onClick={() => { setTypeDialogOpen(false); navigate("/preventivi/vendita/nuovo"); }}
              className="flex flex-col items-center gap-3 p-6 rounded-lg border-2 border-border hover:border-primary hover:bg-primary/5 transition-all cursor-pointer"
            >
              <ShoppingCart className="w-10 h-10 text-primary" />
              <span className="font-semibold">Vendita</span>
              <span className="text-xs text-muted-foreground text-center">Preventivo per vendita prodotti</span>
            </button>
            <button
              onClick={() => { setTypeDialogOpen(false); navigate("/preventivi/noleggio/nuovo"); }}
              className="flex flex-col items-center gap-3 p-6 rounded-lg border-2 border-border hover:border-primary hover:bg-primary/5 transition-all cursor-pointer"
            >
              <FileSignature className="w-10 h-10 text-primary" />
              <span className="font-semibold">Noleggio</span>
              <span className="text-xs text-muted-foreground text-center">Preventivo per noleggio apparecchiature</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
