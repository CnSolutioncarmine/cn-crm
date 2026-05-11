import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator,
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { MoreVertical, Edit, Trash2, Copy, TrendingUp, Tag } from "lucide-react";
import { AISalesTraining, TRAINING_TYPES } from "@/hooks/useAISalesTraining";

interface SalesTrainingCardProps {
  training: AISalesTraining;
  onEdit: (training: AISalesTraining) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string, isActive: boolean) => void;
  onDuplicate: (training: AISalesTraining) => void;
}

export function SalesTrainingCard({
  training,
  onEdit,
  onDelete,
  onToggle,
  onDuplicate,
}: SalesTrainingCardProps) {
  const typeInfo = TRAINING_TYPES.find(t => t.value === training.training_type);
  
  const conversionRate = training.times_used > 0 
    ? ((training.conversion_count / training.times_used) * 100).toFixed(1)
    : 0;

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'upsell': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      case 'crosssell': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'offer': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'product_pitch': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
      case 'price_objection': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'bundle': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card className={`transition-all hover:shadow-md ${!training.is_active ? 'opacity-60' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xl">{typeInfo?.icon}</span>
              <Badge className={getTypeColor(training.training_type)}>
                {typeInfo?.label}
              </Badge>
              {training.priority > 0 && (
                <Badge variant="outline" className="text-xs">
                  Priorità: {training.priority}
                </Badge>
              )}
            </div>
            
            <h4 className="font-semibold text-base mb-1 truncate">{training.name}</h4>
            
            {training.description && (
              <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                {training.description}
              </p>
            )}

            {training.trigger_keywords && training.trigger_keywords.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap mb-2">
                <Tag className="h-3 w-3 text-muted-foreground" />
                {training.trigger_keywords.slice(0, 4).map((keyword, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {keyword}
                  </Badge>
                ))}
                {training.trigger_keywords.length > 4 && (
                  <Badge variant="secondary" className="text-xs">
                    +{training.trigger_keywords.length - 4}
                  </Badge>
                )}
              </div>
            )}

            <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
              <span className="flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                {training.times_used} utilizzi
              </span>
              <span>
                {conversionRate}% conversione
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              checked={training.is_active}
              onCheckedChange={(checked) => onToggle(training.id, checked)}
            />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(training)}>
                  <Edit className="h-4 w-4 mr-2" />
                  Modifica
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDuplicate(training)}>
                  <Copy className="h-4 w-4 mr-2" />
                  Duplica
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => onDelete(training.id)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Elimina
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
