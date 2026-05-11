import { useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  ChevronDown, 
  Settings, 
  RefreshCw, 
  Package,
  Trash2,
  Flame,
  Disc,
  ArrowRightLeft,
  Wrench,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CustomerMPSDeviceData, ConsumableInfo, ConsumableType, SUPPLY_TYPE_MAP, ModelWearComponent } from '@/hooks/useMPSCacheForCustomer';
import { format, addDays } from 'date-fns';
import { it } from 'date-fns/locale';

interface ConsumablesSectionProps {
  mpsData: CustomerMPSDeviceData;
  monthlyVolume: number;
  onRequestConsumable?: (consumables: string[]) => void;
  wearComponents?: ModelWearComponent[];
}

interface ParsedConsumableStats {
  replacements: Record<string, number>;
  stock: Record<string, number>;
}

// Parse alerts_data to get stats for non-toner consumables
function parseConsumableStats(alertsData: any[]): ParsedConsumableStats {
  const result: ParsedConsumableStats = {
    replacements: {},
    stock: {},
  };

  if (!alertsData || alertsData.length === 0) return result;

  alertsData.forEach((alert: any) => {
    const supplyType = alert.SupplyType;
    const typeName = SUPPLY_TYPE_MAP[supplyType];
    
    // Skip toner (handled separately)
    if (!typeName || typeName === 'toner') return;

    if (!result.replacements[typeName]) {
      result.replacements[typeName] = 0;
      result.stock[typeName] = 0;
    }

    if (alert.IsShipped === true) {
      if (alert.TonerInstalled === true) {
        result.replacements[typeName] += (alert.ShippedSupplyQuantity || 1);
      } else {
        result.stock[typeName] += (alert.ShippedSupplyQuantity || 1);
      }
    }
  });

  return result;
}

// Calculate exhaustion estimate for wear components
function calculateWearExhaustion(
  currentLevel: number | null,
  monthlyVolume: number,
  lifecyclePages: number = 100000 // Default lifecycle
): string | null {
  if (currentLevel === null || monthlyVolume <= 0) return null;
  
  const remainingPages = (currentLevel / 100) * lifecyclePages;
  const daysRemaining = Math.round((remainingPages / monthlyVolume) * 30);
  
  if (daysRemaining <= 0 || daysRemaining > 365) return null;
  
  const exhaustionDate = addDays(new Date(), daysRemaining);
  return format(exhaustionDate, 'dd MMM', { locale: it });
}

// Get status color based on level (high = good for all, including waste = remaining capacity)
function getStatusColor(level: number): string {
  if (level > 50) return 'text-emerald-600';
  if (level > 20) return 'text-amber-600';
  return 'text-red-600';
}

// Get progress bar color based on level
function getProgressColor(level: number): string {
  if (level > 50) return 'bg-emerald-500';
  if (level > 20) return 'bg-amber-500';
  return 'bg-red-500';
}

export function ConsumablesSection({ mpsData, monthlyVolume, onRequestConsumable, wearComponents = [] }: ConsumablesSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  const stats = parseConsumableStats(mpsData.alerts_data || []);
  
  // Build list of available consumables from MPS data
  const consumables: ConsumableInfo[] = [];
  
  // Waste Toner from MPS
  if (mpsData.waste_toner !== null) {
    consumables.push({
      type: 'waste',
      name: 'waste_toner',
      label: 'Vaschetta Recupero',
      level: mpsData.waste_toner,
      bgClass: 'bg-gray-600',
      textClass: 'text-gray-600',
      replacementsCount: stats.replacements['waste_toner'] || 0,
      stockQuantity: stats.stock['waste_toner'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.waste_toner, monthlyVolume, 50000) || undefined,
    });
  }
  
  // Fuser Unit from MPS
  if (mpsData.fuser_unit !== null) {
    consumables.push({
      type: 'fuser',
      name: 'fuser',
      label: 'Fusore',
      level: mpsData.fuser_unit,
      bgClass: 'bg-orange-500',
      textClass: 'text-orange-600',
      replacementsCount: stats.replacements['fuser'] || 0,
      stockQuantity: stats.stock['fuser'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.fuser_unit, monthlyVolume, 200000) || undefined,
    });
  }
  
  // Maintenance Kit Black from MPS
  if (mpsData.maintenance_kit_black !== null) {
    consumables.push({
      type: 'maintenance',
      name: 'maintenance_kit_black',
      label: 'Kit Manutenzione B/N',
      level: mpsData.maintenance_kit_black,
      bgClass: 'bg-slate-600',
      textClass: 'text-slate-600',
      replacementsCount: stats.replacements['maintenance_kit'] || 0,
      stockQuantity: stats.stock['maintenance_kit'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.maintenance_kit_black, monthlyVolume, 300000) || undefined,
    });
  }
  
  // Maintenance Kit Color from MPS
  if (mpsData.maintenance_kit_color !== null) {
    consumables.push({
      type: 'maintenance',
      name: 'maintenance_kit_color',
      label: 'Kit Manutenzione Colore',
      level: mpsData.maintenance_kit_color,
      bgClass: 'bg-violet-500',
      textClass: 'text-violet-600',
      replacementsCount: stats.replacements['maintenance_kit'] || 0,
      stockQuantity: stats.stock['maintenance_kit'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.maintenance_kit_color, monthlyVolume, 300000) || undefined,
    });
  }
  
  // Drums from MPS
  const drums = [
    { key: 'drum_black', level: mpsData.drum_black, label: 'Tamburo Nero', color: 'black', bgClass: 'bg-gray-800', textClass: 'text-gray-800' },
    { key: 'drum_cyan', level: mpsData.drum_cyan, label: 'Tamburo Ciano', color: 'cyan', bgClass: 'bg-cyan-500', textClass: 'text-cyan-600' },
    { key: 'drum_magenta', level: mpsData.drum_magenta, label: 'Tamburo Magenta', color: 'magenta', bgClass: 'bg-pink-500', textClass: 'text-pink-600' },
    { key: 'drum_yellow', level: mpsData.drum_yellow, label: 'Tamburo Giallo', color: 'yellow', bgClass: 'bg-yellow-500', textClass: 'text-yellow-600' },
  ];
  
  drums.forEach(drum => {
    if (drum.level !== null) {
      consumables.push({
        type: 'drum',
        name: drum.key,
        label: drum.label,
        level: drum.level,
        color: drum.color,
        bgClass: drum.bgClass,
        textClass: drum.textClass,
        replacementsCount: stats.replacements['drum'] || 0,
        stockQuantity: stats.stock['drum'] || 0,
        exhaustionDate: calculateWearExhaustion(drum.level, monthlyVolume, 100000) || undefined,
      });
    }
  });
  
  // Transfer Belt from MPS
  if (mpsData.transfer_belt !== null) {
    consumables.push({
      type: 'transfer',
      name: 'transfer_belt',
      label: 'Cinghia Trasferimento',
      level: mpsData.transfer_belt,
      bgClass: 'bg-blue-500',
      textClass: 'text-blue-600',
      replacementsCount: stats.replacements['transfer_belt'] || 0,
      stockQuantity: stats.stock['transfer_belt'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.transfer_belt, monthlyVolume, 150000) || undefined,
    });
  }
  
  // Transfer Roller from MPS
  if (mpsData.transfer_roller !== null) {
    consumables.push({
      type: 'transfer',
      name: 'transfer_roller',
      label: 'Rullo Trasferimento',
      level: mpsData.transfer_roller,
      bgClass: 'bg-indigo-500',
      textClass: 'text-indigo-600',
      replacementsCount: stats.replacements['transfer_roller'] || 0,
      stockQuantity: stats.stock['transfer_roller'] || 0,
      exhaustionDate: calculateWearExhaustion(mpsData.transfer_roller, monthlyVolume, 150000) || undefined,
    });
  }
  
  // Add components from model_wear_components that are not already in the list
  const existingNames = new Set(consumables.map(c => c.name.toLowerCase()));
  
  // Map component_type to our types
  const typeMapping: Record<string, ConsumableType> = {
    'waste_toner': 'waste',
    'fuser': 'fuser',
    'drum': 'drum',
    'transfer_belt': 'transfer',
    'transfer_roller': 'transfer',
    'maintenance_kit': 'maintenance',
    'cleaning_unit': 'maintenance',
    'pickup_roller': 'maintenance',
    'feed_roller': 'maintenance',
    'separation_pad': 'maintenance',
  };
  
  wearComponents.forEach(component => {
    // Skip if already shown from MPS data
    const nameKey = component.component_name.toLowerCase().replace(/\s+/g, '_');
    if (existingNames.has(nameKey)) return;
    
    // Skip toner components (handled separately)
    if (component.component_type === 'toner' || 
        component.component_name.toLowerCase().includes('toner') ||
        component.component_name.toLowerCase().includes('ink cartridge') ||
        component.component_name.toLowerCase().includes('ink pack')) return;
    
    // Skip pickup/feed rollers and generic 'other' components (too technical for customer view)
    if (['pickup_roller', 'feed_roller', 'separation_pad', 'other'].includes(component.component_type || '')) return;
    
    const consumableType = typeMapping[component.component_type || ''] || 'maintenance';
    
    // Determine styling based on type
    let bgClass = 'bg-muted';
    let textClass = 'text-muted-foreground';
    
    if (component.component_type === 'waste_toner') {
      bgClass = 'bg-gray-600';
      textClass = 'text-gray-600';
    } else if (component.component_type === 'fuser') {
      bgClass = 'bg-orange-500';
      textClass = 'text-orange-600';
    } else if (component.component_type === 'cleaning_unit') {
      bgClass = 'bg-purple-500';
      textClass = 'text-purple-600';
    }
    
    consumables.push({
      type: consumableType,
      name: nameKey,
      label: component.component_name,
      level: null, // No real-time level from MPS
      bgClass,
      textClass,
      replacementsCount: 0,
      stockQuantity: 0,
      exhaustionDate: undefined,
      // Store lifecycle info for display
    });
  });
  
  // If no consumables, don't render
  if (consumables.length === 0) return null;
  
  // Find critical items (level < 20%)
  const criticalItems = consumables.filter(c => c.level !== null && c.level < 20);
  
  const getIcon = (type: string) => {
    switch (type) {
      case 'waste': return Trash2;
      case 'fuser': return Flame;
      case 'drum': return Disc;
      case 'transfer': return ArrowRightLeft;
      case 'maintenance': return Wrench;
      default: return Settings;
    }
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="border rounded-lg bg-muted/20">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-2.5 hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-2">
          <Settings className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium">Altri Consumabili</span>
          {criticalItems.length > 0 && (
            <Badge variant="destructive" className="text-[9px] h-4 px-1.5">
              {criticalItems.length} critico
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground">
            {consumables.length} component{consumables.length !== 1 ? 'i' : 'e'}
          </span>
          <ChevronDown className={cn(
            "h-3.5 w-3.5 transition-transform text-muted-foreground",
            isOpen && "rotate-180"
          )} />
        </div>
      </CollapsibleTrigger>
      
      <CollapsibleContent>
        <div className="p-2.5 pt-0 space-y-2">
          {consumables.map((consumable) => {
            const Icon = getIcon(consumable.type);
            
            return (
              <div 
                key={consumable.name}
                className="flex items-center gap-2 p-2 bg-background rounded-lg border"
              >
                {/* Icon */}
                <div className={cn(
                  "p-1.5 rounded",
                  consumable.level !== null && consumable.level < 20 
                    ? "bg-red-100 dark:bg-red-950"
                    : "bg-muted"
                )}>
                  <Icon className={cn(
                    "h-3.5 w-3.5",
                    consumable.level !== null && consumable.level < 20 
                      ? "text-red-600"
                      : "text-muted-foreground"
                  )} />
                </div>
                
                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-medium truncate">{consumable.label}</span>
                    <span className={cn(
                      "text-[10px] font-bold",
                      consumable.level !== null ? getStatusColor(consumable.level) : "text-muted-foreground"
                    )}>
                      {consumable.level !== null ? `${consumable.level}%` : 'N/D'}
                    </span>
                  </div>
                  
                  {/* Progress bar */}
                  {consumable.level !== null && (
                    <div className="h-1 bg-muted rounded-full overflow-hidden mb-1.5">
                      <div 
                        className={cn(
                          "h-full rounded-full transition-all",
                          getProgressColor(consumable.level)
                        )}
                        style={{ width: `${Math.min(100, Math.max(0, consumable.level))}%` }}
                      />
                    </div>
                  )}
                  
                  {/* Stats row - Badge chiari per clienti */}
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted/50">
                      <RefreshCw className="h-3 w-3 text-blue-500" />
                      <span className="text-[10px]">
                        <strong>{consumable.replacementsCount}</strong> cambi
                      </span>
                    </div>
                    <div className={cn(
                      "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full",
                      consumable.stockQuantity > 0 
                        ? "bg-emerald-100 dark:bg-emerald-950/50" 
                        : "bg-red-100 dark:bg-red-950/50"
                    )}>
                      <Package className={cn(
                        "h-3 w-3",
                        consumable.stockQuantity > 0 ? "text-emerald-600" : "text-red-500"
                      )} />
                      <span className={cn(
                        "text-[10px]",
                        consumable.stockQuantity > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"
                      )}>
                        <strong>{consumable.stockQuantity}</strong> scorte
                      </span>
                    </div>
                    {consumable.exhaustionDate && (
                      <span className="text-[9px] text-muted-foreground ml-auto">
                        Esaur. ~{consumable.exhaustionDate}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
