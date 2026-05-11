import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

export type ClosedDateFilter = 
  | { type: "today" }
  | { type: "yesterday" }
  | { type: "date"; date: Date }
  | { type: "range"; from: Date; to: Date };

interface TecnicoClosedTicketsFilterProps {
  value: ClosedDateFilter;
  onChange: (filter: ClosedDateFilter) => void;
}

export function TecnicoClosedTicketsFilter({ value, onChange }: TecnicoClosedTicketsFilterProps) {
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [rangePickerOpen, setRangePickerOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(
    value.type === "range" ? { from: value.from, to: value.to } : undefined
  );

  const getFilterLabel = () => {
    switch (value.type) {
      case "today":
        return "Oggi";
      case "yesterday":
        return "Ieri";
      case "date":
        return format(value.date, "d MMM yyyy", { locale: it });
      case "range":
        return `${format(value.from, "d MMM", { locale: it })} - ${format(value.to, "d MMM yyyy", { locale: it })}`;
    }
  };

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      onChange({ type: "date", date });
      setDatePickerOpen(false);
    }
  };

  const handleRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range);
    if (range?.from && range?.to) {
      onChange({ type: "range", from: range.from, to: range.to });
      setRangePickerOpen(false);
    }
  };

  return (
    <div className="flex gap-2 flex-wrap">
      <Button
        variant={value.type === "today" ? "default" : "outline"}
        size="sm"
        onClick={() => onChange({ type: "today" })}
      >
        Oggi
      </Button>
      
      <Button
        variant={value.type === "yesterday" ? "default" : "outline"}
        size="sm"
        onClick={() => onChange({ type: "yesterday" })}
      >
        Ieri
      </Button>

      {/* Single date picker */}
      <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
        <PopoverTrigger asChild>
          <Button
            variant={value.type === "date" ? "default" : "outline"}
            size="sm"
            className="gap-1"
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {value.type === "date" 
              ? format(value.date, "d MMM", { locale: it })
              : "Data"
            }
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value.type === "date" ? value.date : undefined}
            onSelect={handleDateSelect}
            locale={it}
            disabled={(date) => date > new Date()}
            initialFocus
          />
        </PopoverContent>
      </Popover>

      {/* Date range picker */}
      <Popover open={rangePickerOpen} onOpenChange={setRangePickerOpen}>
        <PopoverTrigger asChild>
          <Button
            variant={value.type === "range" ? "default" : "outline"}
            size="sm"
            className="gap-1"
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {value.type === "range" 
              ? `${format(value.from, "d/M", { locale: it })} - ${format(value.to, "d/M", { locale: it })}`
              : "Intervallo"
            }
            <ChevronDown className="h-3 w-3" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="range"
            selected={dateRange}
            onSelect={handleRangeSelect}
            locale={it}
            disabled={(date) => date > new Date()}
            numberOfMonths={1}
            initialFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function getDateRangeFromFilter(filter: ClosedDateFilter): { from: Date; to: Date } {
  const today = new Date();
  
  switch (filter.type) {
    case "today":
      return { from: startOfDay(today), to: endOfDay(today) };
    case "yesterday":
      const yesterday = subDays(today, 1);
      return { from: startOfDay(yesterday), to: endOfDay(yesterday) };
    case "date":
      return { from: startOfDay(filter.date), to: endOfDay(filter.date) };
    case "range":
      return { from: startOfDay(filter.from), to: endOfDay(filter.to) };
  }
}
