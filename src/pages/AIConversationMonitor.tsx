import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  MessageCircle,
  Bot,
  UserCheck,
  Search,
  RefreshCw,
  Clock,
  User,
  Printer,
  Building2,
  Calendar,
  ShoppingCart,
  Headphones,
  Euro,
} from 'lucide-react';
import { format, formatDistanceToNow, startOfDay, subDays, subMonths } from 'date-fns';
import { it } from 'date-fns/locale';
import { LiveChatViewer } from '@/components/admin/LiveChatViewer';
import { SalesLiveChatViewer } from '@/components/admin/SalesLiveChatViewer';

interface AIConversation {
  id: string;
  conversation_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  client_id: string | null;
  is_anonymous: boolean | null;
  has_contract: boolean | null;
  is_human_controlled: boolean | null;
  taken_over_by: string | null;
  taken_over_at: string | null;
  message_count: number | null;
  sentiment_score: number | null;
  ai_summary: string | null;
  machine_id: string | null;
  created_at: string;
  updated_at: string;
  client?: {
    company_name: string;
  } | null;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    model_id?: string;
  } | null;
}

type FilterStatus = 'all' | 'live' | 'takeover' | 'archived';
type FilterPeriod = 'today' | 'week' | 'month' | 'all';
type MonitorTab = 'support' | 'sales';

interface SalesAIConversation {
  id: string;
  customer_name: string | null;
  customer_email: string;
  client_id: string | null;
  price_list_id: string | null;
  is_human_controlled: boolean | null;
  taken_over_by: string | null;
  taken_over_at: string | null;
  message_count: number | null;
  cart_value: number | null;
  conversion_completed: boolean | null;
  status: string | null;
  created_at: string;
  updated_at: string;
  client?: {
    company_name: string;
  } | null;
  price_list?: {
    name: string;
  } | null;
}

export default function AIConversationMonitor() {
  const [activeTab, setActiveTab] = useState<MonitorTab>('support');
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [salesConversations, setSalesConversations] = useState<SalesAIConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [salesLoading, setSalesLoading] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState<AIConversation | null>(null);
  const [selectedSalesConversation, setSelectedSalesConversation] = useState<SalesAIConversation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>('all');
  const [refreshing, setRefreshing] = useState(false);

  const getDateFilter = (period: FilterPeriod): Date | null => {
    const now = new Date();
    switch (period) {
      case 'today':
        return startOfDay(now);
      case 'week':
        return subDays(now, 7);
      case 'month':
        return subMonths(now, 1);
      default:
        return null;
    }
  };

  const fetchConversations = useCallback(async () => {
    try {
      // Build query with filters - only use columns that exist in the table
      let query = supabase
        .from('customer_ai_conversations')
        .select(`
          id,
          conversation_id,
          customer_name,
          customer_email,
          client_id,
          is_anonymous,
          has_contract,
          is_human_controlled,
          taken_over_by,
          taken_over_at,
          message_count,
          sentiment_score,
          ai_summary,
          created_at,
          updated_at,
          machine_id,
          client:clients(company_name, business_sign)
        `)
        .order('updated_at', { ascending: false });

      // Apply date filter
      const dateFilter = getDateFilter(filterPeriod);
      if (dateFilter) {
        query = query.gte('created_at', dateFilter.toISOString());
      }

      // Limit results
      query = query.limit(200);

      const { data: convData, error } = await query;

      if (error) throw error;

      // Fetch machine info for conversations with machine_id
      const machineIds = ((convData || []) as any[])
        .filter(c => c.machine_id)
        .map(c => c.machine_id);

      let machinesMap: Record<string, { id: string; brand: string; model: string; serial_number: string; model_id?: string }> = {};
      
      if (machineIds.length > 0) {
        const uniqueMachineIds = [...new Set(machineIds)];
        const { data: machines } = await supabase
          .from('machines')
          .select('id, brand, model, serial_number, model_id')
          .in('id', uniqueMachineIds);
        
        if (machines) {
          machinesMap = machines.reduce((acc, m) => {
            acc[m.id] = { id: m.id, brand: m.brand, model: m.model, serial_number: m.serial_number, model_id: m.model_id || undefined };
            return acc;
          }, {} as Record<string, { id: string; brand: string; model: string; serial_number: string; model_id?: string }>);
        }
      }

      // Map data to AIConversation type
      const conversationsWithMachines: AIConversation[] = ((convData || []) as any[]).map((conv) => ({
        id: conv.id,
        conversation_id: conv.conversation_id,
        customer_name: conv.customer_name,
        customer_email: conv.customer_email,
        client_id: conv.client_id,
        is_anonymous: conv.is_anonymous,
        has_contract: conv.has_contract,
        is_human_controlled: conv.is_human_controlled,
        taken_over_by: conv.taken_over_by,
        taken_over_at: conv.taken_over_at,
        message_count: conv.message_count,
        sentiment_score: conv.sentiment_score,
        ai_summary: conv.ai_summary,
        created_at: conv.created_at,
        updated_at: conv.updated_at,
        machine_id: conv.machine_id,
        client: conv.client as { company_name: string } | null,
        machine: conv.machine_id && machinesMap[conv.machine_id] 
          ? machinesMap[conv.machine_id]
          : null,
      }));

      setConversations(conversationsWithMachines);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterPeriod]);

  // Fetch Sales AI conversations
  const fetchSalesConversations = useCallback(async () => {
    setSalesLoading(true);
    try {
      let query = supabase
        .from('sales_ai_conversations')
        .select(`
          id,
          customer_name,
          customer_email,
          client_id,
          price_list_id,
          is_human_controlled,
          taken_over_by,
          taken_over_at,
          message_count,
          cart_value,
          conversion_completed,
          status,
          created_at,
          updated_at,
          client:clients(company_name, business_sign)
        `)
        .order('updated_at', { ascending: false });

      const dateFilter = getDateFilter(filterPeriod);
      if (dateFilter) {
        query = query.gte('created_at', dateFilter.toISOString());
      }

      query = query.limit(200);

      const { data, error } = await query;
      if (error) throw error;

      setSalesConversations((data || []) as unknown as SalesAIConversation[]);
    } catch (error) {
      console.error('Error fetching sales conversations:', error);
    } finally {
      setSalesLoading(false);
    }
  }, [filterPeriod]);

  useEffect(() => {
    fetchConversations();
    fetchSalesConversations();

    const interval = setInterval(() => {
      fetchConversations();
      fetchSalesConversations();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchConversations, fetchSalesConversations]);

  // Subscribe to realtime updates for support conversations
  useEffect(() => {
    const channel = supabase
      .channel('ai-conversations-list')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'customer_ai_conversations',
        },
        () => {
          fetchConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchConversations]);

  // Subscribe to realtime updates for sales conversations
  useEffect(() => {
    const salesChannel = supabase
      .channel('sales-ai-conversations-list')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sales_ai_conversations',
        },
        () => {
          fetchSalesConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(salesChannel);
    };
  }, [fetchSalesConversations]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchConversations();
    fetchSalesConversations();
    setTimeout(() => setRefreshing(false), 500);
  };

  const getConversationStatus = (conv: AIConversation | SalesAIConversation): 'live' | 'takeover' | 'archived' => {
    const updatedAt = new Date(conv.updated_at);
    const now = new Date();
    const minutesAgo = (now.getTime() - updatedAt.getTime()) / (1000 * 60);

    if (conv.is_human_controlled) return 'takeover';
    if (minutesAgo <= 5) return 'live';
    return 'archived';
  };

  const filteredConversations = conversations.filter((conv) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      conv.customer_name?.toLowerCase().includes(searchLower) ||
      conv.customer_email?.toLowerCase().includes(searchLower) ||
      conv.machine?.brand?.toLowerCase().includes(searchLower) ||
      conv.machine?.model?.toLowerCase().includes(searchLower) ||
      conv.machine?.serial_number?.toLowerCase().includes(searchLower) ||
      conv.client?.company_name?.toLowerCase().includes(searchLower) ||
      (conv.client as any)?.business_sign?.toLowerCase().includes(searchLower) ||
      conv.ai_summary?.toLowerCase().includes(searchLower);

    const status = getConversationStatus(conv);
    const matchesStatus = filterStatus === 'all' || status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const filteredSalesConversations = salesConversations.filter((conv) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      conv.customer_name?.toLowerCase().includes(searchLower) ||
      conv.customer_email?.toLowerCase().includes(searchLower) ||
      conv.client?.company_name?.toLowerCase().includes(searchLower) ||
      (conv.client as any)?.business_sign?.toLowerCase().includes(searchLower);

    const status = getConversationStatus(conv);
    const matchesStatus = filterStatus === 'all' || status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: conversations.length,
    live: conversations.filter((c) => getConversationStatus(c) === 'live').length,
    takeover: conversations.filter((c) => getConversationStatus(c) === 'takeover').length,
  };

  const salesStats = {
    total: salesConversations.length,
    live: salesConversations.filter((c) => getConversationStatus(c) === 'live').length,
    takeover: salesConversations.filter((c) => getConversationStatus(c) === 'takeover').length,
    totalCartValue: salesConversations.reduce((sum, c) => sum + (c.cart_value || 0), 0),
    conversions: salesConversations.filter((c) => c.conversion_completed).length,
  };

  // Render selected conversation viewer
  if (selectedConversation) {
    return (
      <div className="h-[calc(100vh-4rem)]">
        <LiveChatViewer
          conversation={selectedConversation}
          onBack={() => setSelectedConversation(null)}
        />
      </div>
    );
  }

  if (selectedSalesConversation) {
    return (
      <div className="h-[calc(100vh-4rem)]">
        <SalesLiveChatViewer
          conversation={selectedSalesConversation}
          onBack={() => setSelectedSalesConversation(null)}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="h-6 w-6" />
            Monitor Chat AI
          </h1>
          <p className="text-muted-foreground">
            Monitora e intervieni nelle conversazioni clienti-AI
          </p>
        </div>
        <Button onClick={handleRefresh} variant="outline" className="gap-2">
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Aggiorna
        </Button>
      </div>

      {/* Main Tabs: Supporto / Vendite */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MonitorTab)} className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="support" className="gap-2">
            <Headphones className="h-4 w-4" />
            Supporto
            {stats.live > 0 && (
              <Badge variant="secondary" className="ml-1">{stats.live}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="sales" className="gap-2">
            <ShoppingCart className="h-4 w-4" />
            Vendite
            {salesStats.live > 0 && (
              <Badge variant="secondary" className="ml-1">{salesStats.live}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* SUPPORTO TAB */}
        <TabsContent value="support" className="space-y-4">

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Totali</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <MessageCircle className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">In corso</p>
                <p className="text-2xl font-bold text-green-600">{stats.live}</p>
              </div>
              <div className="relative">
                <Bot className="h-8 w-8 text-green-600" />
                {stats.live > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Prese in carico</p>
                <p className="text-2xl font-bold text-orange-600">{stats.takeover}</p>
              </div>
              <UserCheck className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca per cliente, email, macchina, azienda..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterPeriod} onValueChange={(v) => setFilterPeriod(v as FilterPeriod)}>
              <SelectTrigger className="w-40">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Periodo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte</SelectItem>
                <SelectItem value="today">📅 Oggi</SelectItem>
                <SelectItem value="week">📆 Ultima settimana</SelectItem>
                <SelectItem value="month">🗓️ Ultimo mese</SelectItem>
              </SelectContent>
            </Select>
            <Tabs value={filterStatus} onValueChange={(v) => setFilterStatus(v as FilterStatus)}>
              <TabsList>
                <TabsTrigger value="all">Tutte</TabsTrigger>
                <TabsTrigger value="live" className="gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                  </span>
                  Live
                </TabsTrigger>
                <TabsTrigger value="takeover">👤 Operatore</TabsTrigger>
                <TabsTrigger value="archived">📋 Archiviate</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {/* Conversations List */}
      <Card>
        <CardHeader>
          <CardTitle>Conversazioni ({filteredConversations.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex gap-4 p-4 border rounded-lg">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Nessuna conversazione trovata</p>
                <p className="text-sm mt-2">Prova a modificare i filtri o avvia una chat dal portale clienti</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredConversations.map((conv) => {
                  const status = getConversationStatus(conv);
                  const machineBrand = conv.machine?.brand;
                  const machineModel = conv.machine?.model;
                  
                  return (
                    <button
                      key={conv.id}
                      onClick={() => setSelectedConversation(conv)}
                      className="w-full text-left p-4 border rounded-lg hover:bg-muted/50 transition-colors flex items-start gap-4"
                    >
                      {/* Status indicator */}
                      <div className="flex-shrink-0">
                        {status === 'live' && (
                          <div className="relative h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                            <Bot className="h-5 w-5 text-green-600" />
                            <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                            </span>
                          </div>
                        )}
                        {status === 'takeover' && (
                          <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                            <UserCheck className="h-5 w-5 text-orange-600" />
                          </div>
                        )}
                        {status === 'archived' && (
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                            <MessageCircle className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium truncate">
                            {conv.customer_name || 'Cliente Anonimo'}
                          </span>
                          {conv.is_anonymous ? (
                            <Badge variant="outline" className="text-xs">🎭 Anonimo</Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">👤 Loggato</Badge>
                          )}
                          {conv.has_contract && (
                            <Badge variant="default" className="text-xs bg-success">Contratto</Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          {conv.client?.company_name && (
                            <span className="flex items-center gap-1">
                              <Building2 className="h-3 w-3" />
                              {conv.client.company_name}
                            </span>
                          )}
                          {(machineBrand || machineModel) && (
                            <span className="flex items-center gap-1">
                              <Printer className="h-3 w-3" />
                              {machineBrand} {machineModel}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <MessageCircle className="h-3 w-3" />
                            {conv.message_count || 0} messaggi
                          </span>
                        </div>
                        
                        {/* AI Summary preview */}
                        {conv.ai_summary && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {conv.ai_summary}
                          </p>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div className="flex-shrink-0 text-right text-sm">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatDistanceToNow(new Date(conv.updated_at), {
                            addSuffix: true,
                            locale: it,
                          })}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {format(new Date(conv.created_at), 'dd/MM HH:mm')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
        </TabsContent>

        {/* VENDITE TAB */}
        <TabsContent value="sales" className="space-y-4">
          {/* Sales Stats */}
          <div className="grid grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Chat Vendita</p>
                    <p className="text-2xl font-bold">{salesStats.total}</p>
                  </div>
                  <ShoppingCart className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">In corso</p>
                    <p className="text-2xl font-bold text-green-600">{salesStats.live}</p>
                  </div>
                  <Bot className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Valore Carrelli</p>
                    <p className="text-2xl font-bold text-primary">€{salesStats.totalCartValue.toFixed(0)}</p>
                  </div>
                  <Euro className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Conversioni</p>
                    <p className="text-2xl font-bold text-success">{salesStats.conversions}</p>
                  </div>
                  <UserCheck className="h-8 w-8 text-success" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sales Conversations List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Chat Vendita E-commerce ({filteredSalesConversations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
                {salesLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex gap-4 p-4 border rounded-lg">
                        <Skeleton className="h-12 w-12 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-1/3" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredSalesConversations.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Nessuna chat vendita trovata</p>
                    <p className="text-sm mt-2">Le conversazioni dall'e-commerce appariranno qui</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredSalesConversations.map((conv) => {
                      const status = getConversationStatus(conv);
                      
                      return (
                        <button
                          key={conv.id}
                          onClick={() => setSelectedSalesConversation(conv)}
                          className="w-full text-left p-4 border rounded-lg hover:bg-muted/50 transition-colors flex items-start gap-4"
                        >
                          <div className="flex-shrink-0">
                            {status === 'live' && (
                              <div className="relative h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                                <ShoppingCart className="h-5 w-5 text-green-600" />
                                <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                                </span>
                              </div>
                            )}
                            {status === 'takeover' && (
                              <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                <UserCheck className="h-5 w-5 text-orange-600" />
                              </div>
                            )}
                            {status === 'archived' && (
                              <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                                <ShoppingCart className="h-5 w-5 text-muted-foreground" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium truncate">
                                {conv.customer_name || conv.customer_email}
                              </span>
                              {conv.conversion_completed && (
                                <Badge className="bg-success text-xs">Convertito</Badge>
                              )}
                              {(conv.cart_value || 0) > 0 && (
                                <Badge variant="outline" className="text-xs">
                                  €{(conv.cart_value || 0).toFixed(2)}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                              {conv.client?.company_name && (
                                <span className="flex items-center gap-1">
                                  <Building2 className="h-3 w-3" />
                                  {conv.client.company_name}
                                </span>
                              )}
                              <span className="flex items-center gap-1">
                                <MessageCircle className="h-3 w-3" />
                                {conv.message_count || 0} messaggi
                              </span>
                            </div>
                          </div>

                          <div className="flex-shrink-0 text-right text-sm">
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {formatDistanceToNow(new Date(conv.updated_at), {
                                addSuffix: true,
                                locale: it,
                              })}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}