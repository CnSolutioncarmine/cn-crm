import { useState, useEffect } from "react";
import { isToday, format } from "date-fns";

interface PlanningCurrentTimeLineProps {
  days: Date[];
  techCount: number;
  hourStart: number;
  hourEnd: number;
  slotHeight: number;
  colMinWidth: number;
}

export function PlanningCurrentTimeLine({ days, techCount, hourStart, hourEnd, slotHeight, colMinWidth }: PlanningCurrentTimeLineProps) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  const todayIndex = days.findIndex((d) => isToday(d));
  if (todayIndex < 0) return null;

  const hours = now.getHours();
  const minutes = now.getMinutes();
  if (hours < hourStart || hours >= hourEnd) return null;

  const topPx = ((hours - hourStart) * 60 + minutes) / 60 * slotHeight;
  const leftPx = 64 + todayIndex * techCount * colMinWidth;
  const widthPx = techCount * colMinWidth;
  const timeLabel = format(now, "HH:mm");

  return (
    <div
      className="absolute pointer-events-none z-20"
      style={{ top: topPx, left: leftPx, width: widthPx }}
    >
      <div className="relative">
        {/* Time label */}
        <div className="absolute -left-14 -top-2.5 text-[10px] font-bold text-red-500 bg-background/90 px-1 rounded">
          {timeLabel}
        </div>
        {/* Pulsing dot */}
        <div className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full bg-red-500 animate-pulse shadow-[0_0_6px_2px_rgba(239,68,68,0.4)]" />
        {/* Line with shadow */}
        <div className="h-[2px] bg-red-500 w-full shadow-[0_1px_4px_rgba(239,68,68,0.5)]" />
      </div>
    </div>
  );
}
