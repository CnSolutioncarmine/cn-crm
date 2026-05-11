import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from "@/components/ui/popover";
import { 
  useClientTags, 
  useClientTagAssignments, 
  useAssignTag, 
  useUnassignTag,
  useCreateClientTag 
} from "@/hooks/useClientTags";
import { Plus, X, Tag, Check } from "lucide-react";

interface ClientTagsManagerProps {
  clientId: string;
}

const tagColors = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", 
  "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899",
];

export const ClientTagsManager = ({ clientId }: ClientTagsManagerProps) => {
  const { data: allTags } = useClientTags();
  const { data: assignments } = useClientTagAssignments(clientId);
  const assignTag = useAssignTag();
  const unassignTag = useUnassignTag();
  const createTag = useCreateClientTag();
  
  const [open, setOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [selectedColor, setSelectedColor] = useState(tagColors[0]);

  const assignedTagIds = new Set(assignments?.map(a => a.tag_id) || []);
  const availableTags = allTags?.filter(t => !assignedTagIds.has(t.id)) || [];

  const handleAssign = (tagId: string) => {
    assignTag.mutate({ clientId, tagId });
  };

  const handleUnassign = (tagId: string) => {
    unassignTag.mutate({ clientId, tagId });
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;
    const newTag = await createTag.mutateAsync({ name: newTagName.trim(), color: selectedColor });
    if (newTag) {
      assignTag.mutate({ clientId, tagId: newTag.id });
    }
    setNewTagName("");
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {assignments?.map((assignment) => (
        <Badge 
          key={assignment.tag_id}
          style={{ backgroundColor: assignment.client_tags.color }}
          className="text-white gap-1 pr-1"
        >
          {assignment.client_tags.name}
          <button
            onClick={() => handleUnassign(assignment.tag_id)}
            className="ml-1 hover:bg-white/20 rounded-full p-0.5"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-6 gap-1">
            <Tag className="h-3 w-3" />
            <Plus className="h-3 w-3" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-3" align="start">
          <div className="space-y-3">
            {availableTags.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Tag esistenti</p>
                <div className="flex flex-wrap gap-1">
                  {availableTags.map((tag) => (
                    <Badge
                      key={tag.id}
                      style={{ backgroundColor: tag.color }}
                      className="text-white cursor-pointer hover:opacity-80"
                      onClick={() => {
                        handleAssign(tag.id);
                        setOpen(false);
                      }}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      {tag.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            
            <div className="border-t pt-3">
              <p className="text-xs font-medium text-muted-foreground mb-2">Nuovo tag</p>
              <div className="space-y-2">
                <Input
                  placeholder="Nome tag"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="h-8"
                />
                <div className="flex gap-1">
                  {tagColors.map((color) => (
                    <button
                      key={color}
                      className="w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: color }}
                      onClick={() => setSelectedColor(color)}
                    >
                      {selectedColor === color && <Check className="h-3 w-3 text-white" />}
                    </button>
                  ))}
                </div>
                <Button 
                  size="sm" 
                  className="w-full"
                  onClick={handleCreateTag}
                  disabled={!newTagName.trim() || createTag.isPending}
                >
                  Crea e Assegna
                </Button>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};
