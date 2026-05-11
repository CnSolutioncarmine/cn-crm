import { useState } from "react";
import { useCommissionRealtimeNotifications } from "@/hooks/useCommissionRealtimeNotifications";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Search, FileText, CheckCircle, Clock, XCircle, FileDown, Mail, Send, Loader2, Link, Trash2, PenTool, Paperclip, Download, ExternalLink, ArrowRightCircle, Copy, CheckSquare } from "lucide-react";
import { useGenerateUploadToken, useCommissionAttachments, ATTACHMENT_CATEGORIES } from "@/hooks/useCommissionAttachments";
import { useSalesCommissions } from "@/hooks/useSalesCommissions";
import { generateCommissionPdf } from "@/lib/commissionPdfGenerator";
import { loadCommissionServiceOptions } from "@/lib/commissionPdfServiceLoader";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }> = {
  bozza: { label: "Bozza", variant: "secondary", icon: Clock },
  compilata: { label: "Compilata", variant: "outline", icon: FileText },
  firmata: { label: "Firmata", variant: "default", icon: CheckCircle },
  annullata: { label: "Annullata", variant: "destructive", icon: XCircle },
};

export default function Commissioni() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { commissions, isLoading, deleteCommission } = useSalesCommissions();
  useCommissionRealtimeNotifications();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailCommission, setEmailCommission] = useState<any>(null);
  const generateToken = useGenerateUploadToken();
  const [generatingLinkId, setGeneratingLinkId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [showSignLinkDialog, setShowSignLinkDialog] = useState(false);
  const [signLinkEmail, setSignLinkEmail] = useState("");
  const [sendingSignLink, setSendingSignLink] = useState(false);
  const [signLinkCommission, setSignLinkCommission] = useState<any>(null);
  
  // Client documents dialog
  const [showDocsDialog, setShowDocsDialog] = useState(false);
  const [docsCommission, setDocsCommission] = useState<any>(null);
  const { data: attachments, isLoading: loadingAttachments } = useCommissionAttachments(docsCommission?.id || null);

  const filtered = commissions.filter((c: any) => {
    const matchesSearch = !searchQuery || 
      c.ragione_sociale?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.commission_number?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c: any) => c.id)));
    }
  };

  const handleBulkDelete = async () => {
    for (const id of selectedIds) {
      await deleteCommission.mutateAsync(id);
    }
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
  };

  const stats = {
    bozze: commissions.filter((c: any) => c.status === "bozza").length,
    firmate: commissions.filter((c: any) => c.status === "firmata").length,
    totale: commissions.length,
  };

  const getCommissionValue = (commission: any) => {
    const lines = commission.sales_commission_lines || [];
    return lines.reduce((sum: number, l: any) => sum + (l.totale || 0), 0);
  };

  const getMonthlyFee = (commission: any) => {
    const lines = commission.sales_commission_lines || [];
    return lines.filter((l: any) => (l.tipo || "noleggio") === "noleggio").reduce((sum: number, l: any) => {
      const mult: Record<string, number> = { M: 1, T: 1/3, S: 1/6, A: 1/12 };
      return sum + ((l.importo_rata || 0) * (mult[l.frequenza_fatturazione] || 1));
    }, 0);
  };

  const getTotalCopies = (commission: any, type: "bw" | "color") => {
    // If contatore_unico, use commission-level copies, else sum from lines
    if (commission.contatore_unico !== false) {
      return type === "bw" ? commission.copie_bw_incluse || 0 : commission.copie_colore_incluse || 0;
    }
    const lines = commission.sales_commission_lines || [];
    return lines.reduce((sum: number, l: any) => sum + ((type === "bw" ? l.copie_bw_incluse : l.copie_colore_incluse) || 0), 0);
  };

  const getAgentName = (commission: any) => {
    const emp = commission.employees;
    if (emp) return [emp.first_name, emp.last_name].filter(Boolean).join(" ");
    return null;
  };

  const handleOpenSignLinkDialog = (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setSignLinkCommission(commission);
    setSignLinkEmail(commission.email || "");
    setShowSignLinkDialog(true);
  };

  const handleSendSignLink = async () => {
    if (!signLinkEmail.trim() || !signLinkCommission) return;
    setSendingSignLink(true);
    try {
      const { data: tokenData, error: tokenError } = await supabase.functions.invoke("generate-commission-sign-token", {
        body: { commission_id: signLinkCommission.id, signer_email: signLinkEmail.trim(), company_id: signLinkCommission.company_id },
      });
      if (tokenError) throw tokenError;
      if (!tokenData?.success) throw new Error(tokenData?.error || "Errore generazione token");

      const signLink = `https://crmcnsolution.lovable.app/commissione/firma/${tokenData.token}`;

      // Build agent name and summary
      const agentFullName = getAgentName(signLinkCommission) || "";
      const commLines = signLinkCommission.sales_commission_lines || [];
      const commSummary = commLines.map((l: any) => l.description).filter(Boolean).join(", ");

      const { data: emailData, error: emailError } = await supabase.functions.invoke("send-commission-sign-link", {
        body: {
          to_email: signLinkEmail.trim(),
          sign_link: signLink,
          ragione_sociale: signLinkCommission.ragione_sociale || "",
          commission_number: signLinkCommission.commission_number || "",
          agent_name: agentFullName,
          commission_summary: commSummary,
        },
      });
      if (emailError) throw emailError;
      if (!emailData?.success) throw new Error(emailData?.error || "Errore invio email");

      toast({ title: "Link firma inviato!", description: `Email inviata a ${signLinkEmail}` });
      setShowSignLinkDialog(false);
      setSignLinkEmail("");
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSendingSignLink(false);
    }
  };

  const handleOpenDocsDialog = (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setDocsCommission(commission);
    setShowDocsDialog(true);
  };

  const handleDownloadPdf = async (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const lines = (commission.sales_commission_lines || []).sort((a: any, b: any) => a.line_number - b.line_number);
    const serviceOpts = await loadCommissionServiceOptions(commission.id);
    generateCommissionPdf(commission, lines, serviceOpts);
  };

  const handleDownloadSignedPdf = async (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const lines = (commission.sales_commission_lines || []).sort((a: any, b: any) => a.line_number - b.line_number);
    const serviceOpts = await loadCommissionServiceOptions(commission.id);
    generateCommissionPdf(commission, lines, serviceOpts);
  };

  const handleDuplicate = async (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const { id: _id, commission_number: _cn, created_at: _ca, updated_at: _ua, status: _st, signature_data: _sd, signed_at: _sa, signer_name: _sn, device_info: _di, ip_address: _ip, document_hash: _dh, otp_verified: _ov, otp_email: _oe, upload_token: _ut, upload_token_expires_at: _ute, sales_commission_lines, employees: _emp, ...rest } = commission;
      const user = (await supabase.auth.getUser()).data.user;
      const { data, error } = await supabase.from("sales_commissions").insert({
        ...rest,
        created_by: user?.id,
        status: "bozza",
      } as any).select().single();
      if (error) throw error;
      const lines = (sales_commission_lines || []) as any[];
      if (lines.length > 0 && data) {
        await supabase.from("sales_commission_lines").insert(
          lines.map(({ id: _lid, commission_id: _cid, ...l }: any) => ({ ...l, commission_id: data.id }))
        );
      }
      toast({ title: "Commissione duplicata", description: "Nuova bozza creata." });
      navigate(`/commissioni/${data.id}`);
    } catch (err: any) {
      toast({ title: "Errore", description: err.message, variant: "destructive" });
    }
  };

  const getCategoryLabel = (value: string) => {
    return ATTACHMENT_CATEGORIES.find(c => c.value === value)?.label || value;
  };

  const handleOpenEmailDialog = (commission: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEmailCommission(commission);
    setEmailRecipients([commission.email, "amministrazione@cnsolution.it"].filter(Boolean).join(", "));
    setShowEmailDialog(true);
  };

  const handleSendEmail = async () => {
    if (!emailRecipients.trim() || !emailCommission) return;
    setSendingEmail(true);
    try {
      const lines = (emailCommission.sales_commission_lines || []).sort((a: any, b: any) => a.line_number - b.line_number);
      const serviceOpts = await loadCommissionServiceOptions(emailCommission.id);
      const base64 = generateCommissionPdf(emailCommission, lines, { returnBase64: true, ...serviceOpts }) as string;
      const emails = emailRecipients.split(",").map((e: string) => e.trim()).filter(Boolean);

      if (!base64) throw new Error("Errore generazione PDF");

      const { data, error } = await supabase.functions.invoke("send-commission-email", {
        body: {
          to_emails: emails,
          commission_number: emailCommission.commission_number || "",
          ragione_sociale: emailCommission.ragione_sociale || "",
          pdf_base64: base64,
        },
      });

      if (error) throw new Error(error.message || "Errore di connessione al server. Riprova.");
      if (data?.success === false) throw new Error(data.error || "Errore invio email");

      toast({ title: "Email inviata con successo" });
      setShowEmailDialog(false);
    } catch (e: any) {
      toast({ title: "Errore invio email", description: e.message, variant: "destructive" });
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Bozze</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.bozze}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Firmate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.firmate}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Totale</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totale}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-3 flex-1 w-full sm:w-auto">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cerca commissione..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti</SelectItem>
              <SelectItem value="bozza">Bozza</SelectItem>
              <SelectItem value="compilata">Compilata</SelectItem>
              <SelectItem value="firmata">Firmata</SelectItem>
              <SelectItem value="annullata">Annullata</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => navigate("/commissioni/nuova")}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Commissione
        </Button>
      </div>

      {/* Mobile FAB */}
      {isMobile && (
        <Button
          onClick={() => navigate("/commissioni/nuova")}
          className="fixed bottom-20 right-4 z-50 h-14 w-14 rounded-full shadow-lg"
          size="icon"
        >
          <Plus className="w-6 h-6" />
        </Button>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="p-6 space-y-3">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Nessuna commissione trovata</p>
        </div>
      ) : isCompact ? (
        /* Card view for mobile + tablet */
        <div className="space-y-3">
          {filtered.map((commission: any) => {
            const status = statusConfig[commission.status] || statusConfig.bozza;
            const StatusIcon = status.icon;
            const value = getCommissionValue(commission);
            const agentName = getAgentName(commission);
            return (
              <Card 
                key={commission.id} 
                className="cursor-pointer active:scale-[0.99] transition-transform"
                onClick={() => navigate(`/commissioni/${commission.id}`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-muted-foreground font-mono">{commission.commission_number}</p>
                        {commission.commission_type === "vendita" && <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">Vendita</Badge>}
                      </div>
                      <h3 className="font-semibold text-base truncate">{commission.ragione_sociale || "—"}</h3>
                      {agentName && <p className="text-sm text-muted-foreground truncate">{agentName}</p>}
                    </div>
                    <Badge variant={status.variant} className="gap-1 ml-2 shrink-0">
                      <StatusIcon className="w-3 h-3" />
                      {status.label}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-primary">
                      {value > 0 ? `€ ${value.toFixed(2)}` : "—"}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {commission.created_at ? format(new Date(commission.created_at), "dd MMM yyyy", { locale: it }) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1 mt-2 pt-2 border-t border-border" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="gap-2">
                          <MoreHorizontal className="w-4 h-4" />
                          Azioni
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        {commission.status === "firmata" && (
                          <DropdownMenuItem onClick={() => navigate(`/contratti/nuovo?from_commission=${commission.id}`)}>
                            <ArrowRightCircle className="w-4 h-4 mr-2 text-primary" />
                            Trasforma in Contratto
                          </DropdownMenuItem>
                        )}
                        {commission.status === "firmata" ? (
                          <DropdownMenuItem onClick={(e) => handleDownloadSignedPdf(commission, e as any)}>
                            <CheckCircle className="w-4 h-4 mr-2 text-emerald-600" />
                            Scarica PDF Firmato
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onClick={(e) => handleDownloadPdf(commission, e as any)}>
                            <FileDown className="w-4 h-4 mr-2" />
                            Scarica PDF
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={(e) => handleOpenDocsDialog(commission, e as any)}>
                          <Paperclip className="w-4 h-4 mr-2" />
                          Documenti Cliente
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => handleOpenEmailDialog(commission, e as any)}>
                          <Mail className="w-4 h-4 mr-2" />
                          Invia PDF via Email
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => handleOpenSignLinkDialog(commission, e as any)}>
                          <PenTool className="w-4 h-4 mr-2" />
                          Invia Link Firma Remota
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          disabled={generatingLinkId === commission.id}
                          onClick={async (e) => {
                            e.stopPropagation();
                            setGeneratingLinkId(commission.id);
                            try {
                              const result = await generateToken.mutateAsync(commission.id);
                              const link = `${window.location.origin}/commissione/documenti/${result.token}`;
                              await navigator.clipboard.writeText(link);
                              toast({ title: "Link copiato negli appunti!" });
                            } catch (err: any) {
                              toast({ title: "Errore", description: err.message, variant: "destructive" });
                            } finally {
                              setGeneratingLinkId(null);
                            }
                          }}
                        >
                          {generatingLinkId === commission.id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link className="w-4 h-4 mr-2" />}
                          Copia Link Upload
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => handleDuplicate(commission, e as any)}>
                          <Copy className="w-4 h-4 mr-2" />
                          Duplica
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={(e) => { e.stopPropagation(); setDeleteTarget(commission); }}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Elimina
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Desktop Table */
        <Card>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-3 px-4 py-2.5 bg-muted/50 border-b">
              <Checkbox checked onCheckedChange={() => setSelectedIds(new Set())} />
              <span className="text-sm font-medium">{selectedIds.size} selezionat{selectedIds.size === 1 ? "a" : "e"}</span>
              <Button variant="destructive" size="sm" className="ml-auto gap-1.5" onClick={() => setBulkDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Elimina selezionate
              </Button>
            </div>
          )}
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={filtered.length > 0 && selectedIds.size === filtered.length}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Numero</TableHead>
                  <TableHead>Ragione Sociale</TableHead>
                  <TableHead>Agente</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Canone/mese</TableHead>
                  <TableHead className="text-right">Copie B/N</TableHead>
                  <TableHead className="text-right">Copie Colore</TableHead>
                  <TableHead>Firmato da</TableHead>
                  <TableHead>Data Firma</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((commission: any) => {
                  const status = statusConfig[commission.status] || statusConfig.bozza;
                  const StatusIcon = status.icon;
                  const monthlyFee = getMonthlyFee(commission);
                  const copiesBw = getTotalCopies(commission, "bw");
                  const copiesColor = getTotalCopies(commission, "color");
                  const agentName = getAgentName(commission);
                  return (
                    <TableRow 
                      key={commission.id} 
                      className="cursor-pointer"
                      onClick={() => navigate(`/commissioni/${commission.id}`)}
                    >
                      <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(commission.id)}
                          onCheckedChange={() => toggleSelect(commission.id)}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        <span>{commission.commission_number}</span>
                        {commission.commission_type === "vendita" && <Badge variant="outline" className="ml-1.5 text-[10px] px-1.5 py-0 h-4">Vendita</Badge>}
                      </TableCell>
                      <TableCell className="font-medium">{commission.ragione_sociale || "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{agentName || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant} className="gap-1">
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {monthlyFee > 0 ? `€ ${monthlyFee.toFixed(2)}` : "—"}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {copiesBw > 0 ? copiesBw.toLocaleString("it-IT") : "—"}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {copiesColor > 0 ? copiesColor.toLocaleString("it-IT") : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {commission.signer_name || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {commission.signed_at ? format(new Date(commission.signed_at), "dd/MM/yyyy HH:mm", { locale: it }) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              {commission.status === "firmata" && (
                                <DropdownMenuItem onClick={() => navigate(`/contratti/nuovo?from_commission=${commission.id}`)}>
                                  <ArrowRightCircle className="w-4 h-4 mr-2 text-primary" />
                                  Trasforma in Contratto
                                </DropdownMenuItem>
                              )}
                              {commission.status === "firmata" ? (
                                <DropdownMenuItem onClick={(e) => handleDownloadSignedPdf(commission, e as any)}>
                                  <CheckCircle className="w-4 h-4 mr-2 text-emerald-600" />
                                  Scarica PDF Firmato
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={(e) => handleDownloadPdf(commission, e as any)}>
                                  <FileDown className="w-4 h-4 mr-2" />
                                  Scarica PDF
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={(e) => handleOpenDocsDialog(commission, e as any)}>
                                <Paperclip className="w-4 h-4 mr-2" />
                                Documenti Cliente
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => handleOpenEmailDialog(commission, e as any)}>
                                <Mail className="w-4 h-4 mr-2" />
                                Invia PDF via Email
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => handleOpenSignLinkDialog(commission, e as any)}>
                                <PenTool className="w-4 h-4 mr-2" />
                                Invia Link Firma Remota
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                disabled={generatingLinkId === commission.id}
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  setGeneratingLinkId(commission.id);
                                  try {
                                    const result = await generateToken.mutateAsync(commission.id);
                                    const link = `${window.location.origin}/commissione/documenti/${result.token}`;
                                    await navigator.clipboard.writeText(link);
                                    toast({ title: "Link copiato negli appunti!" });
                                  } catch (err: any) {
                                    toast({ title: "Errore", description: err.message, variant: "destructive" });
                                  } finally {
                                    setGeneratingLinkId(null);
                                  }
                                }}
                              >
                                {generatingLinkId === commission.id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link className="w-4 h-4 mr-2" />}
                                Copia Link Upload
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => handleDuplicate(commission, e as any)}>
                                <Copy className="w-4 h-4 mr-2" />
                                Duplica
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={(e) => { e.stopPropagation(); setDeleteTarget(commission); }}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" />Invia Commissione via Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {emailCommission && (
              <p className="text-sm text-muted-foreground">
                Commissione: <strong>{emailCommission.commission_number}</strong> — {emailCommission.ragione_sociale}
              </p>
            )}
            <div>
              <Label>Destinatari (separati da virgola)</Label>
              <Textarea rows={3} value={emailRecipients} onChange={e => setEmailRecipients(e.target.value)} placeholder="email1@esempio.it, email2@esempio.it" />
            </div>
            <p className="text-xs text-muted-foreground">Il PDF della commissione verrà allegato all'email.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailDialog(false)}>Annulla</Button>
            <Button onClick={handleSendEmail} disabled={sendingEmail}>
              {sendingEmail ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sendingEmail ? "Invio..." : "Invia"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign Link Dialog */}
      <Dialog open={showSignLinkDialog} onOpenChange={setShowSignLinkDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><PenTool className="w-5 h-5" />Invia Link Firma Remota</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {signLinkCommission && (
              <p className="text-sm text-muted-foreground">
                Commissione: <strong>{signLinkCommission.commission_number}</strong> — {signLinkCommission.ragione_sociale}
              </p>
            )}
            <div>
              <Label>Email destinatario</Label>
              <Input type="email" value={signLinkEmail} onChange={e => setSignLinkEmail(e.target.value)} placeholder="email@esempio.it" />
            </div>
            <p className="text-xs text-muted-foreground">Verrà generato un link sicuro per la firma remota e inviato via email.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSignLinkDialog(false)}>Annulla</Button>
            <Button onClick={handleSendSignLink} disabled={sendingSignLink || !signLinkEmail.trim()}>
              {sendingSignLink ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sendingSignLink ? "Invio..." : "Invia Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa commissione?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && <>Commissione <strong>{deleteTarget.commission_number}</strong> — {deleteTarget.ragione_sociale || "Senza nome"}. Questa azione è irreversibile.</>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteTarget) {
                  deleteCommission.mutate(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare {selectedIds.size} commission{selectedIds.size === 1 ? "e" : "i"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per eliminare <strong>{selectedIds.size}</strong> commission{selectedIds.size === 1 ? "e" : "i"} selezionat{selectedIds.size === 1 ? "a" : "e"}. Questa azione è irreversibile.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleBulkDelete}
            >
              Elimina {selectedIds.size} commission{selectedIds.size === 1 ? "e" : "i"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showDocsDialog} onOpenChange={setShowDocsDialog}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader className="pb-2">
            <DialogTitle className="flex items-center gap-2 text-base">
              <div className="p-1.5 rounded-md bg-primary/10">
                <Paperclip className="w-4 h-4 text-primary" />
              </div>
              Documenti Cliente
            </DialogTitle>
            {docsCommission && (
              <p className="text-xs text-muted-foreground mt-1 truncate">
                <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-[10px]">{docsCommission.commission_number}</span>
                <span className="mx-1.5">•</span>
                <span className="truncate">{docsCommission.ragione_sociale}</span>
              </p>
            )}
          </DialogHeader>
          
          <div className="py-2">
            {loadingAttachments ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-primary/50" />
              </div>
            ) : attachments && attachments.length > 0 ? (
              <ScrollArea className="max-h-[320px]">
                <div className="space-y-2 pr-3">
                  {attachments.map((att) => {
                    const isImage = att.file_name?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                    const isPdf = att.file_name?.match(/\.pdf$/i);
                    
                    const getCategoryIcon = () => {
                      if (att.category === 'carta_identita') return '🪪';
                      if (att.category === 'codice_fiscale') return '💳';
                      if (att.category === 'visura_camerale') return '📋';
                      return '📄';
                    };
                    
                    const getCategoryColor = () => {
                      if (att.category === 'carta_identita') return 'bg-blue-50 text-blue-600 dark:bg-blue-500/10';
                      if (att.category === 'codice_fiscale') return 'bg-green-50 text-green-600 dark:bg-green-500/10';
                      if (att.category === 'visura_camerale') return 'bg-amber-50 text-amber-600 dark:bg-amber-500/10';
                      return 'bg-muted text-muted-foreground';
                    };
                    
                    return (
                      <div
                        key={att.id}
                        className="group flex items-center gap-3 p-3 bg-muted/30 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        {/* Document Preview/Icon */}
                        <div className="shrink-0">
                          {isImage ? (
                            <div className="w-10 h-10 rounded-md overflow-hidden bg-muted border">
                              <img 
                                src={att.file_url} 
                                alt={att.file_name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className={`w-10 h-10 rounded-md flex items-center justify-center text-lg ${isPdf ? 'bg-red-50 dark:bg-red-500/10' : 'bg-muted'}`}>
                              {isPdf ? '📕' : getCategoryIcon()}
                            </div>
                          )}
                        </div>
                        
                        {/* Document Info */}
                        <div className="flex-1 min-w-0 overflow-hidden">
                          <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                            {att.file_name}
                          </p>
                          <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded mt-1 ${getCategoryColor()}`}>
                            {getCategoryLabel(att.category)}
                          </span>
                        </div>
                        
                        {/* Actions */}
                        <div className="flex items-center shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => window.open(att.file_url, '_blank')}
                            title="Apri"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Button>
                          <a href={att.file_url} download={att.file_name}>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8" 
                              title="Scarica"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            ) : (
              <div className="text-center py-10">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-muted/50 flex items-center justify-center">
                  <Paperclip className="w-6 h-6 text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">Nessun documento caricato</p>
              </div>
            )}
          </div>
          
          <DialogFooter className="flex-row justify-between items-center border-t pt-3">
            {attachments && attachments.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {attachments.length} document{attachments.length !== 1 ? 'i' : 'o'}
              </p>
            )}
            <Button variant="outline" size="sm" onClick={() => setShowDocsDialog(false)} className="ml-auto">
              Chiudi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
