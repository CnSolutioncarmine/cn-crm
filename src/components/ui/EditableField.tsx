import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditableFieldProps {
  label?: string;
  value: string | number | boolean | null | undefined;
  type?: "text" | "number" | "date" | "select" | "textarea" | "currency" | "switch";
  options?: { value: string; label: string }[];
  onSave: (value: any) => Promise<void>;
  editable?: boolean;
  suffix?: string;
  prefix?: string;
  className?: string;
  valueClassName?: string;
  placeholder?: string;
  formatValue?: (value: any) => string;
}

export function EditableField({
  label,
  value,
  type = "text",
  options = [],
  onSave,
  editable = true,
  suffix,
  prefix,
  className,
  valueClassName,
  placeholder,
  formatValue,
}: EditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState<any>(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setEditValue(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if (inputRef.current instanceof HTMLInputElement) {
        inputRef.current.select();
      }
    }
  }, [isEditing]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let saveValue = editValue;
      if (type === "number" || type === "currency") {
        saveValue = parseFloat(editValue) || 0;
      }
      await onSave(saveValue);
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving:", error);
      setEditValue(value);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && type !== "textarea") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  const displayValue = () => {
    if (formatValue) {
      return formatValue(value);
    }
    if (type === "switch") {
      return value ? "Sì" : "No";
    }
    if (type === "currency") {
      const numValue = typeof value === "number" ? value : parseFloat(value as string) || 0;
      return `€ ${numValue.toLocaleString("it-IT", { minimumFractionDigits: 2 })}`;
    }
    if (type === "select") {
      const option = options.find((o) => o.value === value);
      return option?.label || value;
    }
    if (value === null || value === undefined || value === "") {
      return <span className="text-muted-foreground italic">{placeholder || "Non specificato"}</span>;
    }
    return String(value);
  };

  if (!editable) {
    return (
      <div className={cn("space-y-1", className)}>
        {label && <p className="text-sm text-muted-foreground">{label}</p>}
        <p className={cn("font-medium", valueClassName)}>
          {prefix}
          {displayValue()}
          {suffix}
        </p>
      </div>
    );
  }

  if (type === "switch") {
    return (
      <div className={cn("flex items-center justify-between", className)}>
        {label && <p className="text-sm">{label}</p>}
        <Switch
          checked={!!value}
          onCheckedChange={async (checked) => {
            setIsSaving(true);
            try {
              await onSave(checked);
            } finally {
              setIsSaving(false);
            }
          }}
          disabled={isSaving}
        />
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className={cn("space-y-1", className)}>
        {label && <p className="text-sm text-muted-foreground">{label}</p>}
        <div className="flex items-center gap-2">
          {type === "select" ? (
            <Select value={String(editValue)} onValueChange={(v) => setEditValue(v)}>
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : type === "textarea" ? (
            <Textarea
              ref={inputRef as React.RefObject<HTMLTextAreaElement>}
              value={editValue ?? ""}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="min-h-[80px]"
            />
          ) : (
            <Input
              ref={inputRef as React.RefObject<HTMLInputElement>}
              type={type === "currency" ? "number" : type}
              step={type === "currency" || type === "number" ? "0.01" : undefined}
              value={editValue ?? ""}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-8"
            />
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4 text-green-600" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleCancel}
            disabled={isSaving}
          >
            <X className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-1 group", className)}>
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
      <div
        className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded-md px-2 py-1 -mx-2 transition-colors"
        onClick={() => setIsEditing(true)}
      >
        <p className={cn("font-medium flex-1", valueClassName)}>
          {prefix}
          {displayValue()}
          {suffix}
        </p>
        <Pencil className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </div>
  );
}
