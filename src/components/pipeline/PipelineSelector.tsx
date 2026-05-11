import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PipelineWithStages } from "@/hooks/usePipelines";

interface PipelineSelectorProps {
  pipelines: PipelineWithStages[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function PipelineSelector({ pipelines, selectedId, onSelect }: PipelineSelectorProps) {
  return (
    <Select value={selectedId || undefined} onValueChange={onSelect}>
      <SelectTrigger className="w-[250px]">
        <SelectValue placeholder="Seleziona pipeline" />
      </SelectTrigger>
      <SelectContent>
        {pipelines.map((pipeline) => (
          <SelectItem key={pipeline.id} value={pipeline.id}>
            <div className="flex items-center gap-2">
              <span>{pipeline.name}</span>
              {pipeline.is_default && (
                <Badge variant="secondary" className="text-xs">
                  Default
                </Badge>
              )}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
