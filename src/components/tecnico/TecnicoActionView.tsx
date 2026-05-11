import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TecnicoActionViewProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function TecnicoActionView({ title, onClose, children }: TecnicoActionViewProps) {
  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="flex items-center gap-3 p-4">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-lg">{title}</h1>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {children}
        </div>
      </ScrollArea>

      {/* Bottom breadcrumb/nav */}
      <div className="sticky bottom-0 bg-background border-t p-4">
        <Button variant="outline" className="w-full" onClick={onClose}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna al Ticket
        </Button>
      </div>
    </div>
  );
}
