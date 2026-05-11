import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Wrench, CheckCircle, AlertTriangle, AlertCircle, Search, CheckSquare, Square } from "lucide-react";
import { useKBTools } from "@/hooks/useKBTools";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface TecnicoToolsCheckProps {
  onBack: () => void;
}

interface ToolCheck {
  toolId: string;
  checked: boolean;
}

interface ToolReport {
  toolId: string;
  toolName: string;
  type: string;
  notes: string;
  date: string;
}

function getStorageKey(employeeId?: string) {
  const today = format(new Date(), "yyyy-MM-dd");
  return employeeId ? `tools_check_${today}_${employeeId}` : null;
}

function getReportsKey(employeeId?: string) {
  return employeeId ? `tools_reports_${employeeId}` : null;
}

function getCompletionTimeKey(employeeId?: string) {
  const today = format(new Date(), "yyyy-MM-dd");
  return employeeId ? `tools_completed_${today}_${employeeId}` : null;
}

export function TecnicoToolsCheck({ onBack }: TecnicoToolsCheckProps) {
  const { data: tools = [], isLoading } = useKBTools();
  const { data: employee } = useCurrentEmployee();
  const { toast } = useToast();

  const [checks, setChecks] = useState<ToolCheck[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [reportDialog, setReportDialog] = useState<string | null>(null);
  const [reportType, setReportType] = useState("Mancante");
  const [reportNotes, setReportNotes] = useState("");
  const [completionTime, setCompletionTime] = useState<string | null>(null);

  // Load saved state
  useEffect(() => {
    const key = getStorageKey(employee?.id);
    if (!key) return;
    try {
      const saved = localStorage.getItem(key);
      if (saved) { setChecks(JSON.parse(saved)); return; }
    } catch {}
    if (tools.length > 0) setChecks(tools.map((t) => ({ toolId: t.id, checked: false })));
  }, [tools, employee?.id]);

  // Load completion time
  useEffect(() => {
    const key = getCompletionTimeKey(employee?.id);
    if (key) {
      const saved = localStorage.getItem(key);
      if (saved) setCompletionTime(saved);
    }
  }, [employee?.id]);

  // Save state
  useEffect(() => {
    const key = getStorageKey(employee?.id);
    if (key && checks.length > 0) localStorage.setItem(key, JSON.stringify(checks));
  }, [checks, employee?.id]);

  const toggleCheck = (toolId: string) => {
    setChecks(prev => prev.map(c => c.toolId === toolId ? { ...c, checked: !c.checked } : c));
  };

  const selectAll = () => setChecks(prev => prev.map(c => ({ ...c, checked: true })));
  const deselectAll = () => setChecks(prev => prev.map(c => ({ ...c, checked: false })));

  const checkedCount = checks.filter(c => c.checked).length;
  const totalCount = tools.length;
  const isComplete = totalCount > 0 && checkedCount === totalCount;

  // Save completion time
  useEffect(() => {
    if (isComplete && !completionTime) {
      const time = format(new Date(), "HH:mm");
      setCompletionTime(time);
      const key = getCompletionTimeKey(employee?.id);
      if (key) localStorage.setItem(key, time);
    }
  }, [isComplete, completionTime, employee?.id]);

  // Group by category
  const groupedTools = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const filtered = tools.filter(t => !q || t.name.toLowerCase().includes(q) || (t.category || "").toLowerCase().includes(q));
    const groups: Record<string, typeof tools> = {};
    filtered.forEach(t => {
      const cat = t.category || "Altro";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(t);
    });
    return groups;
  }, [tools, searchQuery]);

  // Reports count
  const reportsCount = useMemo(() => {
    const key = getReportsKey(employee?.id);
    if (!key) return 0;
    try { return JSON.parse(localStorage.getItem(key) || "[]").length; } catch { return 0; }
  }, [employee?.id, reportDialog]);

  const handleReport = () => {
    if (!reportDialog || !employee?.id) return;
    const tool = tools.find(t => t.id === reportDialog);
    if (!tool) return;
    const report: ToolReport = { toolId: reportDialog, toolName: tool.name, type: reportType, notes: reportNotes, date: new Date().toISOString() };
    const key = getReportsKey(employee.id);
    if (key) {
      try {
        const existing = JSON.parse(localStorage.getItem(key) || "[]");
        existing.unshift(report);
        localStorage.setItem(key, JSON.stringify(existing.slice(0, 50)));
      } catch {}
    }
    toast({ title: "Segnalazione inviata", description: `${tool.name}: ${reportType}` });
    setReportDialog(null);
    setReportType("Mancante");
    setReportNotes("");
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <Wrench className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Verifica Attrezzi</h1>
          </div>
          <Badge variant={isComplete ? "default" : "secondary"} className={cn(isComplete && "bg-green-500")}>
            {isComplete ? (
              <span className="flex items-center gap-1"><CheckCircle className="h-3 w-3" /> {completionTime ? `Alle ${completionTime}` : "Completata"}</span>
            ) : (`${checkedCount}/${totalCount}`)}
          </Badge>
        </div>
      </div>

      {/* Search + select all */}
      <div className="p-4 pb-0 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Cerca attrezzo..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={selectAll}>
            <CheckSquare className="h-3 w-3 mr-1" /> Tutti
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={deselectAll}>
            <Square className="h-3 w-3 mr-1" /> Nessuno
          </Button>
          {reportsCount > 0 && (
            <Badge variant="secondary" className="flex items-center">{reportsCount} segnalaz.</Badge>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {isLoading ? (
            [1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 w-full" />)
          ) : tools.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Nessun attrezzo registrato</p>
            </div>
          ) : (
            <>
              {!isComplete && (
                <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-950/30 p-3 rounded-md">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span>Verifica di avere tutti gli attrezzi prima di partire</span>
                </div>
              )}

              {Object.entries(groupedTools).map(([category, categoryTools]) => (
                <div key={category}>
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase">{category}</p>
                  {categoryTools.map(tool => {
                    const check = checks.find(c => c.toolId === tool.id);
                    const isChecked = check?.checked || false;
                    return (
                      <Card key={tool.id} className={cn("mb-2", isChecked && "border-green-200 dark:border-green-800")}>
                        <CardContent className="p-3">
                          <div className="flex items-center gap-3">
                            <Checkbox checked={isChecked} onCheckedChange={() => toggleCheck(tool.id)} />
                            <div className="flex-1 min-w-0">
                              <p className={cn("text-sm font-medium", isChecked && "line-through text-muted-foreground")}>{tool.name}</p>
                            </div>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setReportDialog(tool.id)}>
                              <AlertCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ))}
            </>
          )}
        </div>
      </ScrollArea>

      <Dialog open={!!reportDialog} onOpenChange={() => setReportDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Segnala Problema</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Tipo problema</label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mancante">Mancante</SelectItem>
                  <SelectItem value="Guasto">Guasto</SelectItem>
                  <SelectItem value="Da sostituire">Da sostituire</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Note</label>
              <Textarea placeholder="Descrivi il problema..." value={reportNotes} onChange={e => setReportNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportDialog(null)}>Annulla</Button>
            <Button onClick={handleReport}>Invia Segnalazione</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
