import { useEffect, useRef } from "react";
import { FilePlus, FileCheck, CalendarCheck } from "lucide-react";

export interface EmptySlotPreset {
  type: "log_processare" | "log_evadere" | "disponibilita";
  label: string;
}

interface PlanningEmptySlotMenuProps {
  x: number;
  y: number;
  techId: string;
  date: string;
  time: string;
  onClose: () => void;
  onSelect: (preset: EmptySlotPreset) => void;
}

const menuItems: { preset: EmptySlotPreset; icon: React.ElementType }[] = [
  { preset: { type: "log_processare", label: "Apri nuovo log da processare" }, icon: FilePlus },
  { preset: { type: "log_evadere", label: "Apri nuovo log da evadere" }, icon: FileCheck },
  { preset: { type: "disponibilita", label: "Pianifica disponibilità" }, icon: CalendarCheck },
];

export function PlanningEmptySlotMenu({ x, y, onClose, onSelect }: PlanningEmptySlotMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const adjustedX = Math.min(x, window.innerWidth - 280);
  const adjustedY = Math.min(y, window.innerHeight - 200);

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-popover border rounded-lg shadow-xl py-1 min-w-[250px] text-sm animate-in fade-in-0 zoom-in-95"
      style={{ left: adjustedX, top: adjustedY }}
    >
      {menuItems.map(({ preset, icon: Icon }) => (
        <button
          key={preset.type}
          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-accent transition-colors text-left"
          onClick={() => { onSelect(preset); onClose(); }}
        >
          <Icon className="h-4 w-4" />
          {preset.label}
        </button>
      ))}
    </div>
  );
}
