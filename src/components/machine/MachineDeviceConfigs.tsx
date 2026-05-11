import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Monitor, ChevronDown, Loader2, Eye, EyeOff, Plus, Trash2, Save, Edit2, FolderOpen, FileUp } from "lucide-react";
import { useMachineDeviceConfigs, useUpsertDeviceConfig, useDeleteDeviceConfig, TicketDeviceConfig } from "@/hooks/useTicketDeviceConfigs";
import { ImportPcFromPdfDialog } from "./ImportPcFromPdfDialog";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface MachineDeviceConfigsProps {
  machineId: string;
  ticketId?: string;
}

function ConfigForm({
  config,
  machineId,
  ticketId,
  onSaved,
  onCancel,
}: {
  config?: Partial<TicketDeviceConfig>;
  machineId: string;
  ticketId?: string;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const upsert = useUpsertDeviceConfig();
  const [showPwd, setShowPwd] = useState(false);
  const [form, setForm] = useState({
    device_default_user: config?.device_default_user || "",
    device_default_password: config?.device_default_password || "",
    device_changed_user: config?.device_changed_user || "",
    device_changed_password: config?.device_changed_password || "",
    pc_name: config?.pc_name || "",
    pc_username: config?.pc_username || "",
    pc_ip: config?.pc_ip || "",
    driver_installed: config?.driver_installed || "",
    mps_installed: config?.mps_installed || false,
    mps_pc_name: config?.mps_pc_name || "",
    scan_protocol: config?.scan_protocol || "",
    shared_folder_name: config?.shared_folder_name || "",
    shared_folder_path: config?.shared_folder_path || "",
    notes: config?.notes || "",
  });

  const set = (key: string, value: any) => setForm((p) => ({ ...p, [key]: value }));

  const handleSave = () => {
    upsert.mutate(
      {
        ...(config?.id ? { id: config.id } : {}),
        ticket_id: config?.ticket_id || ticketId || null,
        machine_id: machineId,
        ...form,
      },
      { onSuccess: () => onSaved?.() }
    );
  };

  return (
    <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium flex items-center gap-2">
          <Monitor className="h-4 w-4" />
          {form.pc_name || "Nuovo Computer"}
        </h4>
        <Button variant="ghost" size="sm" onClick={() => setShowPwd(!showPwd)} type="button">
          {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </Button>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Credenziali dispositivo (default)</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Utente</Label>
            <Input value={form.device_default_user} onChange={(e) => set("device_default_user", e.target.value)} placeholder="admin" className="h-8 text-sm" />
          </div>
          <div>
            <Label className="text-xs">Password</Label>
            <Input type={showPwd ? "text" : "password"} value={form.device_default_password} onChange={(e) => set("device_default_password", e.target.value)} placeholder="••••" className="h-8 text-sm" />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Credenziali modificate</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Utente</Label>
            <Input value={form.device_changed_user} onChange={(e) => set("device_changed_user", e.target.value)} className="h-8 text-sm" />
          </div>
          <div>
            <Label className="text-xs">Password</Label>
            <Input type={showPwd ? "text" : "password"} value={form.device_changed_password} onChange={(e) => set("device_changed_password", e.target.value)} className="h-8 text-sm" />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Dati Computer</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <Label className="text-xs">Nome PC</Label>
            <Input value={form.pc_name} onChange={(e) => set("pc_name", e.target.value)} placeholder="PC-UFFICIO01" className="h-8 text-sm" />
          </div>
          <div>
            <Label className="text-xs">Utente PC</Label>
            <Input value={form.pc_username} onChange={(e) => set("pc_username", e.target.value)} placeholder="mario.rossi" className="h-8 text-sm" />
          </div>
          <div>
            <Label className="text-xs">IP</Label>
            <Input value={form.pc_ip} onChange={(e) => set("pc_ip", e.target.value)} placeholder="192.168.1.x" className="h-8 text-sm" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Driver installato</Label>
          <Input value={form.driver_installed} onChange={(e) => set("driver_installed", e.target.value)} placeholder="KX Driver v8.1" className="h-8 text-sm" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 mt-4">
            <Switch
              checked={form.mps_installed}
              onCheckedChange={(v) => setForm((p) => ({ ...p, mps_installed: v, mps_pc_name: v ? (p.mps_pc_name || p.pc_name) : p.mps_pc_name }))}
            />
            <Label className="text-xs">MPS Monitor</Label>
          </div>
        </div>
      </div>

      {form.mps_installed && (
        <div>
          <Label className="text-xs">PC con MPS Monitor</Label>
          <Input value={form.mps_pc_name} onChange={(e) => set("mps_pc_name", e.target.value)} placeholder="Nome PC dove è installato" className="h-8 text-sm" />
        </div>
      )}

      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
          <FolderOpen className="h-3 w-3" /> Scansione
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <Label className="text-xs">Protocollo scansione</Label>
            <Select value={form.scan_protocol} onValueChange={(v) => set("scan_protocol", v)}>
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Seleziona..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SMB">SMB</SelectItem>
                <SelectItem value="FTP">FTP</SelectItem>
                <SelectItem value="EMAIL">EMAIL</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Nome cartella condivisa</Label>
            <Input value={form.shared_folder_name} onChange={(e) => set("shared_folder_name", e.target.value)} placeholder="Scansioni" className="h-8 text-sm" />
          </div>
          <div>
            <Label className="text-xs">Percorso cartella</Label>
            <Input value={form.shared_folder_path} onChange={(e) => set("shared_folder_path", e.target.value)} placeholder="\\\\server\\scansioni" className="h-8 text-sm" />
          </div>
        </div>
      </div>

      <div>
        <Label className="text-xs">Note</Label>
        <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Note aggiuntive..." className="text-sm min-h-[40px]" />
      </div>

      <div className="flex gap-2 justify-end">
        {onCancel && <Button variant="ghost" size="sm" onClick={onCancel}>Annulla</Button>}
        <Button size="sm" onClick={handleSave} disabled={upsert.isPending}>
          {upsert.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
          Salva
        </Button>
      </div>
    </div>
  );
}

export function MachineDeviceConfigs({ machineId, ticketId }: MachineDeviceConfigsProps) {
  const { data: configs = [], isLoading } = useMachineDeviceConfigs(machineId);
  const deleteConfig = useDeleteDeviceConfig();
  const [showPasswords, setShowPasswords] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Monitor className="h-4 w-4" />
            Configurazioni PC
            {configs.length > 0 && <Badge variant="secondary" className="text-xs">{configs.length}</Badge>}
          </CardTitle>
          <div className="flex gap-1 shrink-0">
            {configs.length > 0 && (
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowPasswords(!showPasswords)}>
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setAdding(true)} className="shrink-0">
              <Plus className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Aggiungi PC</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} className="shrink-0">
              <FileUp className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Importa PDF</span>
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {configs.length === 0 && !adding && (
          <p className="text-sm text-muted-foreground text-center py-3">
            Nessuna configurazione PC registrata per questo dispositivo
          </p>
        )}

        {configs.map((c) =>
          editingId === c.id ? (
            <ConfigForm
              key={c.id}
              config={c}
              machineId={machineId}
              ticketId={ticketId}
              onSaved={() => setEditingId(null)}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <Collapsible key={c.id}>
              <div className="flex items-center gap-2 p-2 border rounded-lg bg-muted/20">
                <CollapsibleTrigger className="flex-1 flex items-center gap-2 text-left">
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform" />
                  <Monitor className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{c.pc_name || "PC"}</span>
                  {c.pc_ip && <span className="text-xs text-muted-foreground">{c.pc_ip}</span>}
                  {c.mps_installed && <Badge variant="outline" className="text-[10px] h-5">MPS</Badge>}
                  {c.scan_protocol && <Badge variant="outline" className="text-[10px] h-5">{c.scan_protocol}</Badge>}
                </CollapsibleTrigger>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-muted-foreground">
                    {format(new Date(c.created_at), "dd/MM/yy", { locale: it })}
                  </span>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingId(c.id)}>
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteConfig.mutate(c)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <CollapsibleContent className="pt-2 pl-6 space-y-1 text-sm">
                {(c.device_default_user || c.device_default_password) && (
                  <p><span className="text-muted-foreground">Cred. default:</span> {c.device_default_user} / {showPasswords ? c.device_default_password : "••••"}</p>
                )}
                {(c.device_changed_user || c.device_changed_password) && (
                  <p><span className="text-muted-foreground">Cred. modificate:</span> {c.device_changed_user} / {showPasswords ? c.device_changed_password : "••••"}</p>
                )}
                {c.pc_username && <p><span className="text-muted-foreground">Utente PC:</span> {c.pc_username}</p>}
                {c.driver_installed && <p><span className="text-muted-foreground">Driver:</span> {c.driver_installed}</p>}
                {c.mps_installed && c.mps_pc_name && (
                  <p><span className="text-muted-foreground">MPS su:</span> {c.mps_pc_name}</p>
                )}
                {c.scan_protocol && <p><span className="text-muted-foreground">Protocollo scan:</span> {c.scan_protocol}</p>}
                {c.shared_folder_name && <p><span className="text-muted-foreground">Cartella:</span> {c.shared_folder_name}</p>}
                {c.shared_folder_path && <p><span className="text-muted-foreground">Percorso:</span> {c.shared_folder_path}</p>}
                {c.notes && <p><span className="text-muted-foreground">Note:</span> {c.notes}</p>}
              </CollapsibleContent>
            </Collapsible>
          )
        )}

        {adding && (
          <ConfigForm
            machineId={machineId}
            ticketId={ticketId}
            onSaved={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        )}
      </CardContent>
      <ImportPcFromPdfDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        machineId={machineId}
        ticketId={ticketId}
      />
    </Card>
  );
}
