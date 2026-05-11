import React, { useState } from "react";
import { 
  useTicketResponseTemplates, 
  useIncrementTemplateUsage 
} from "@/hooks/useTicketResponseTemplates";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { FileText, Zap } from "lucide-react";

interface TicketResponseTemplateSelectorProps {
  onSelect: (content: string) => void;
}

const categoryLabels: Record<string, string> = {
  generale: "Generale",
  saluto: "Saluto",
  diagnosi: "Diagnosi",
  soluzione: "Soluzione",
  chiusura: "Chiusura",
  escalation: "Escalation",
};

export function TicketResponseTemplateSelector({ onSelect }: TicketResponseTemplateSelectorProps) {
  const [open, setOpen] = useState(false);
  const { data: templates = [], isLoading } = useTicketResponseTemplates();
  const incrementUsage = useIncrementTemplateUsage();

  const handleSelect = (template: { id: string; content: string }) => {
    onSelect(template.content);
    incrementUsage.mutate(template.id);
    setOpen(false);
  };

  // Group templates by category
  const groupedTemplates = templates.reduce((acc, template) => {
    const category = template.category || "generale";
    if (!acc[category]) acc[category] = [];
    acc[category].push(template);
    return acc;
  }, {} as Record<string, typeof templates>);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Zap className="h-4 w-4" />
          Risposte Rapide
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[350px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Cerca template..." />
          <CommandList>
            <CommandEmpty>
              {isLoading ? "Caricamento..." : "Nessun template trovato"}
            </CommandEmpty>
            {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => (
              <CommandGroup key={category} heading={categoryLabels[category] || category}>
                {categoryTemplates.map((template) => (
                  <CommandItem
                    key={template.id}
                    onSelect={() => handleSelect(template)}
                    className="flex flex-col items-start gap-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{template.name}</span>
                      </div>
                      {template.shortcut && (
                        <Badge variant="secondary" className="text-xs">
                          /{template.shortcut}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 pl-6">
                      {template.content.substring(0, 100)}...
                    </p>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
