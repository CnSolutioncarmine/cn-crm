import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useState } from "react";

export function CompanySwitcher() {
  const { companies, currentCompany, setCurrentCompany, loading } = useCompanyContext();
  const [open, setOpen] = useState(false);

  if (loading || companies.length === 0) {
    return null;
  }

  // Se c'è solo un'azienda, non mostrare il switcher
  if (companies.length === 1) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-sidebar-accent/30">
        <Building2 className="w-4 h-4 text-sidebar-foreground/60" />
        <span className="text-sm font-medium text-sidebar-foreground truncate max-w-[140px]">
          {currentCompany?.name || "Azienda"}
        </span>
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between px-3 py-2 h-auto hover:bg-sidebar-accent/50"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="w-4 h-4 shrink-0 text-sidebar-foreground/60" />
            <span className="text-sm font-medium text-sidebar-foreground truncate">
              {currentCompany?.name || "Seleziona azienda"}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-1" align="start">
        <div className="space-y-1">
          {companies.map((membership) => (
            <button
              key={membership.company_id}
              onClick={() => {
                setCurrentCompany(membership.company_id);
                setOpen(false);
              }}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors",
                currentCompany?.id === membership.company_id
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-muted"
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="truncate">{membership.company.name}</span>
              </div>
              {currentCompany?.id === membership.company_id && (
                <Check className="h-4 w-4 shrink-0" />
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
