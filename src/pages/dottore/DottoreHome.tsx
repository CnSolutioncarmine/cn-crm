import { useEffect, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import {
  FilePlus2,
  FileText,
  Briefcase,
  UsersRound,
  CheckCircle2,
  Bell,
  CheckCheck,
  TrendingUp,
  Wallet,
  Building2,
} from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";
import { useDottoreProspects } from "@/hooks/dottore/useDottoreProspects";
import { useDottorePreventivi } from "@/hooks/dottore/useDottorePreventivi";
import {
  useDottorePratiche,
  PRATICA_STATUS_LABELS,
} from "@/hooks/dottore/useDottorePratiche";
import { useDottoreVendors } from "@/hooks/dottore/useDottoreVendors";
import {
  useDottoreNotifications,
  useMarkDottoreNotificationRead,
  useMarkAllDottoreNotificationsRead,
} from "@/hooks/dottore/useDottoreNotifications";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

/* ----------------- Helpers ----------------- */

// Stati pratica considerati "chiusi" / non più in lavorazione
const PRATICA_FINAL_STATUSES = new Set([
  "installata",
  "collaudo",
  "attiva",
  "chiusa",
  "rifiutata_finanziaria",
]);

const PRATICA_OPEN_STATUSES = new Set([
  "in_attesa_documenti",
  "documenti_ricevuti",
  "invio_finanziaria",
  "in_valutazione_finanziaria",
  "approvata_finanziaria",
  "ordine_macchina",
  "macchina_in_arrivo",
  "macchina_disponibile",
  "installazione_pianificata",
  "sospesa",
]);

function fmtEuro(n: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n || 0);
}

/* ----------------- Page ----------------- */

export default function DottoreHome() {
  const { user, isVendorEsterno, isBackofficeDottore, isAdmin, isResponsabileCommerciale } =
    useAuthContext();
  const isStaff = isAdmin || isBackofficeDottore || isResponsabileCommerciale;

  const { data: prospects = [] } = useDottoreProspects();
  const { data: preventivi = [] } = useDottorePreventivi();
  const { data: pratiche = [] } = useDottorePratiche();
  const { data: vendors = [] } = useDottoreVendors();
  const { data: notifications = [] } = useDottoreNotifications(15);
  const markRead = useMarkDottoreNotificationRead();
  const markAllRead = useMarkAllDottoreNotificationsRead();
  const navigate = useNavigate();
  const qc = useQueryClient();

  /* Realtime: aggiorna pratiche/preventivi senza refresh */
  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel(`dottore-dash-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dottore_pratiche" },
        () => qc.invalidateQueries({ queryKey: ["dottore", "pratiche"] })
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dottore_preventivi" },
        () => qc.invalidateQueries({ queryKey: ["dottore", "preventivi"] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, qc]);

  const currentVendor = useMemo(
    () => vendors.find((v) => v.user_id === user?.id),
    [vendors, user?.id]
  );
  const greetingName =
    currentVendor?.display_name ||
    (user?.email ? user.email.split("@")[0] : "");
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  /* Vendor del team (per backoffice manager) */
  const teamVendorIds = useMemo(() => {
    if (isAdmin || isResponsabileCommerciale) {
      return new Set(vendors.map((v) => v.id));
    }
    if (isBackofficeDottore && user?.id) {
      return new Set(
        vendors.filter((v) => v.manager_user_id === user.id).map((v) => v.id)
      );
    }
    return new Set<string>();
  }, [vendors, isAdmin, isResponsabileCommerciale, isBackofficeDottore, user?.id]);

  /* Stats personali (vendor) o staff (vede tutto) */
  const stats = useMemo(() => {
    // Provvigione MATURATA = pratica installata/collaudo/attiva + firmata dal cliente
    const isEarned = (pr: any) =>
      ["installata", "collaudo", "attiva"].includes(pr?.status) &&
      !!pr?.customer_signed_at;
    const earnedPratiche = pratiche.filter(isEarned);
    const earnedPreventivoIds = new Set(
      earnedPratiche.map((pr: any) => pr.preventivo_id).filter(Boolean)
    );
    const earnedPreventivi = preventivi.filter((p: any) =>
      earnedPreventivoIds.has(p.id)
    );

    const accepted = earnedPreventivi.length;
    const pending = preventivi.filter(
      (p: any) => p.status === "bozza" || p.status === "inviato"
    ).length;
    const totMonthlyFee = earnedPreventivi.reduce(
      (s: number, p: any) => s + (Number(p.monthly_fee) || 0),
      0
    );
    const totCompensation = earnedPreventivi.reduce(
      (s: number, p: any) => s + (Number(p.vendor_compensation) || 0),
      0
    );
    const pendingSignature = pratiche.filter(
      (pr: any) =>
        ["installata", "collaudo", "attiva"].includes(pr.status) &&
        !pr.customer_signed_at
    ).length;
    const installed = pratiche.filter((p: any) =>
      ["installata", "collaudo", "attiva"].includes(p.status)
    ).length;
    const open = pratiche.filter((p: any) =>
      PRATICA_OPEN_STATUSES.has(p.status)
    ).length;
    const closed = pratiche.filter((p: any) =>
      PRATICA_FINAL_STATUSES.has(p.status)
    ).length;
    const conversion = preventivi.length
      ? Math.round((accepted / preventivi.length) * 100)
      : 0;
    return {
      accepted,
      pending,
      pendingSignature,
      totMonthlyFee,
      totCompensation,
      installed,
      open,
      closed,
      conversion,
    };
  }, [preventivi, pratiche]);

  /* Stats team (solo per backoffice/staff) */
  const teamStats = useMemo(() => {
    if (!teamVendorIds.size) return null;
    const teamPreventivi = preventivi.filter((p: any) =>
      teamVendorIds.has(p.vendor_id)
    );
    const teamPratiche = pratiche.filter((p: any) =>
      teamVendorIds.has(p.vendor_id)
    );
    const earnedTeamPratiche = teamPratiche.filter(
      (pr: any) =>
        ["installata", "collaudo", "attiva"].includes(pr.status) &&
        !!pr.customer_signed_at
    );
    const earnedTeamPrevIds = new Set(
      earnedTeamPratiche.map((pr: any) => pr.preventivo_id).filter(Boolean)
    );
    const earnedTeamPreventivi = teamPreventivi.filter((p: any) =>
      earnedTeamPrevIds.has(p.id)
    );
    const accepted = earnedTeamPreventivi.length;
    const totFee = earnedTeamPreventivi.reduce(
      (s: number, p: any) => s + (Number(p.monthly_fee) || 0),
      0
    );
    const installed = teamPratiche.filter((p: any) =>
      ["installata", "collaudo", "attiva"].includes(p.status)
    ).length;
    const open = teamPratiche.filter((p: any) =>
      PRATICA_OPEN_STATUSES.has(p.status)
    ).length;
    const conversion = teamPreventivi.length
      ? Math.round((accepted / teamPreventivi.length) * 100)
      : 0;
    return {
      vendors: teamVendorIds.size,
      preventivi: teamPreventivi.length,
      pratiche: teamPratiche.length,
      accepted,
      totFee,
      installed,
      open,
      conversion,
    };
  }, [preventivi, pratiche, teamVendorIds]);

  /* Top vendor per fatturato accettato */
  const topVendors = useMemo(() => {
    if (!teamStats) return [];
    const acc = new Map<string, { name: string; fee: number; count: number }>();
    const earnedPrevIds = new Set(
      pratiche
        .filter(
          (pr: any) =>
            ["installata", "collaudo", "attiva"].includes(pr.status) &&
            !!pr.customer_signed_at
        )
        .map((pr: any) => pr.preventivo_id)
        .filter(Boolean)
    );
    preventivi.forEach((p: any) => {
      if (!teamVendorIds.has(p.vendor_id)) return;
      if (!earnedPrevIds.has(p.id)) return;
      const v = vendors.find((x) => x.id === p.vendor_id);
      const name = v?.display_name || "—";
      const cur = acc.get(p.vendor_id) || { name, fee: 0, count: 0 };
      cur.fee += Number(p.monthly_fee) || 0;
      cur.count += 1;
      acc.set(p.vendor_id, cur);
    });
    return [...acc.values()].sort((a, b) => b.fee - a.fee).slice(0, 5);
  }, [preventivi, vendors, teamVendorIds, teamStats]);

  /* Pratiche team per stato */
  const teamPraticheByStatus = useMemo(() => {
    if (!teamStats) return [];
    const map = new Map<string, number>();
    pratiche
      .filter((p: any) => teamVendorIds.has(p.vendor_id))
      .forEach((p: any) =>
        map.set(p.status, (map.get(p.status) || 0) + 1)
      );
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([status, count]) => ({
        status,
        count,
        label:
          PRATICA_STATUS_LABELS[status as keyof typeof PRATICA_STATUS_LABELS] ||
          status,
      }));
  }, [pratiche, teamVendorIds, teamStats]);

  /* Ultime pratiche team */
  const recentTeamPratiche = useMemo(() => {
    if (!teamStats) return [];
    return pratiche
      .filter((p: any) => teamVendorIds.has(p.vendor_id))
      .slice(0, 6)
      .map((p: any) => ({
        ...p,
        vendor_name:
          vendors.find((v) => v.id === p.vendor_id)?.display_name || "—",
      }));
  }, [pratiche, vendors, teamVendorIds, teamStats]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Benvenuto{greetingName ? `, ${greetingName}` : ""} 👋
        </h1>
        <p className="text-sm text-muted-foreground">
          {teamStats
            ? "Panoramica del tuo team di vendor."
            : "Configura un preventivo guidato per il tuo cliente in pochi passi."}
        </p>
      </div>

      {/* Stats personali */}
      <div className="grid gap-2.5 grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<UsersRound className="w-4 h-4" />}
          label="Clienti"
          value={prospects.length}
          accent="bg-blue-50 text-blue-700"
        />
        <StatCard
          icon={<FileText className="w-4 h-4" />}
          label="Preventivi"
          value={preventivi.length}
          sub={`${stats.pending} in lavorazione`}
          accent="bg-violet-50 text-violet-700"
        />
        <StatCard
          icon={<CheckCircle2 className="w-4 h-4" />}
          label="Maturati"
          value={stats.accepted}
          sub={
            stats.pendingSignature > 0
              ? `${fmtEuro(stats.totMonthlyFee)}/mese · ${stats.pendingSignature} in attesa firma`
              : `${fmtEuro(stats.totMonthlyFee)}/mese`
          }
          accent="bg-emerald-50 text-emerald-700"
        />
        <StatCard
          icon={<Briefcase className="w-4 h-4" />}
          label="Pratiche"
          value={pratiche.length}
          sub={`${stats.installed} installate · ${stats.open} aperte`}
          accent="bg-amber-50 text-amber-700"
        />
      </div>

      {/* Riga secondaria: conversione + provvigioni */}
      <div className="grid gap-2.5 grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<TrendingUp className="w-4 h-4" />}
          label="Conversione"
          value={`${stats.conversion}%`}
          sub="Accettati / Preventivi"
          accent="bg-cyan-50 text-cyan-700"
        />
        <StatCard
          icon={<Wallet className="w-4 h-4" />}
          label="Provvigione"
          value={fmtEuro(stats.totCompensation)}
          sub="installate e firmate dal cliente"
          accent="bg-pink-50 text-pink-700"
        />
        {teamStats && (
          <>
            <StatCard
              icon={<Building2 className="w-4 h-4" />}
              label="Vendor team"
              value={teamStats.vendors}
              sub={`${teamStats.open} pratiche aperte`}
              accent="bg-indigo-50 text-indigo-700"
            />
            <StatCard
              icon={<Briefcase className="w-4 h-4" />}
              label="Fatturato team"
              value={`${fmtEuro(teamStats.totFee)}/m`}
              sub={`${teamStats.accepted} accettati · conv ${teamStats.conversion}%`}
              accent="bg-emerald-50 text-emerald-700"
            />
          </>
        )}
      </div>

      {/* Notifiche */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="w-5 h-5 text-primary" />
              Notifiche
              {unreadCount > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">
                  {unreadCount}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Aggiornamenti su pratiche, preventivi e messaggi.
            </CardDescription>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              <CheckCheck className="w-4 h-4 mr-1" />
              Segna tutte
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Nessuna notifica al momento.
            </p>
          ) : (
            <div className="space-y-2 max-h-[60vh] sm:max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read) markRead.mutate(n.id);
                    if (n.link) navigate(n.link);
                  }}
                  className={`w-full text-left p-3 rounded-md border transition-colors flex items-start gap-3 hover:bg-muted/50 ${
                    n.is_read ? "bg-background" : "bg-primary/5 border-primary/20"
                  }`}
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${
                      n.is_read ? "bg-muted-foreground/30" : "bg-primary"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{n.title}</p>
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(n.created_at), {
                          addSuffix: true,
                          locale: it,
                        })}
                      </span>
                    </div>
                    {n.message && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sezione TEAM (solo backoffice/staff) */}
      {teamStats && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="w-5 h-5 text-primary" />
                Top vendor
              </CardTitle>
              <CardDescription>
                Per fatturato mensile dei contratti accettati.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topVendors.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessun preventivo accettato dal team.
                </p>
              ) : (
                <ol className="space-y-2">
                  {topVendors.map((v, i) => (
                    <li
                      key={v.name + i}
                      className="flex items-center justify-between p-2 rounded-md bg-muted/30"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {i + 1}
                        </span>
                        <span className="text-sm font-medium truncate">
                          {v.name}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold">
                          {fmtEuro(v.fee)}/m
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {v.count} preventivi
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="w-5 h-5 text-primary" />
                Pratiche team per stato
              </CardTitle>
              <CardDescription>
                Distribuzione per workflow.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {teamPraticheByStatus.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessuna pratica.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {teamPraticheByStatus.map((s) => (
                    <li
                      key={s.status}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-muted-foreground">{s.label}</span>
                      <Badge variant="secondary" className="font-mono">
                        {s.count}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Briefcase className="w-5 h-5 text-primary" />
                  Ultime pratiche del team
                </CardTitle>
                <CardDescription>
                  Le 6 più recenti, con vendor e stato.
                </CardDescription>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to="/venditori-esterni">Vai al backoffice</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentTeamPratiche.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessuna pratica recente.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentTeamPratiche.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2 rounded-md border bg-background gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">
                          {p.numero}{" "}
                          <span className="text-muted-foreground font-normal">
                            · {p.vendor_name}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatDistanceToNow(new Date(p.updated_at || p.created_at), {
                            addSuffix: true,
                            locale: it,
                          })}
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {PRATICA_STATUS_LABELS[
                          p.status as keyof typeof PRATICA_STATUS_LABELS
                        ] || p.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Azioni rapide */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FilePlus2 className="w-4 h-4 text-primary" />
              Nuovo preventivo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full" size="sm">
              <Link to="/dottore/nuovo-preventivo">Inizia</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <UsersRound className="w-4 h-4 text-primary" />
              Clienti
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full" size="sm">
              <Link to="/dottore/clienti">Apri</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="w-4 h-4 text-primary" />
              Preventivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full" size="sm">
              <Link to="/dottore/preventivi">Apri</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Briefcase className="w-4 h-4 text-primary" />
              Pratiche
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full" size="sm">
              <Link to="/dottore/pratiche">Apri</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  accent: string;
}

function StatCard({ icon, label, value, sub, accent }: StatCardProps) {
  return (
    <Card>
      <CardContent className="py-3 px-3 sm:py-4 sm:px-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
            {label}
          </span>
          <span
            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md flex items-center justify-center flex-shrink-0 ${accent}`}
          >
            {icon}
          </span>
        </div>
        <div className="text-xl sm:text-2xl font-bold leading-tight">{value}</div>
        {sub && (
          <div className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5 truncate">
            {sub}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
