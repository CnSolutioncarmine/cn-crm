import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Bot, 
  MessageCircle, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Search,
  ThumbsUp,
  ThumbsDown,
  Phone,
  RefreshCw
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { AIConversationDetail } from '@/components/admin/AIConversationDetail';

interface AIConversation {
  id: string;
  customer_name: string | null;
  customer_email: string | null;
  client_id: string | null;
  has_contract: boolean | null;
  resolved_by_ai: boolean | null;
  escalated: boolean | null;
  escalation_summary: string | null;
  escalation_reason: string | null;
  resolution_rating: number | null;
  feedback_comment: string | null;
  created_at: string;
  updated_at: string;
  clients?: {
    company_name: string;
  } | null;
}

export default function CustomerSupportAdmin() {
  const { currentCompany } = useCompanyContext();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'escalated' | 'resolved' | 'pending'>('all');
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);

  const { data: conversations, isLoading, refetch } = useQuery({
    queryKey: ['ai-conversations', currentCompany?.id, statusFilter, searchQuery],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_ai_conversations')
        .select('*, clients (company_name)')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      return (data || []) as unknown as AIConversation[];
    },
    enabled: !!currentCompany?.id,
  });

  const { data: stats } = useQuery({
    queryKey: ['ai-conversations-stats', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_ai_conversations')
        .select('id, escalated, resolved_by_ai, resolution_rating, has_contract');

      if (error) throw error;
      if (!data) return null;

      const total = data.length;
      const escalated = data.filter(c => c.escalated).length;
      const resolvedByAi = data.filter(c => c.resolved_by_ai).length;
      const positive = data.filter(c => c.resolution_rating && c.resolution_rating >= 4).length;
      const negative = data.filter(c => c.resolution_rating && c.resolution_rating < 3).length;
      const withContract = data.filter(c => c.has_contract).length;

      return {
        total,
        escalated,
        resolvedByAi,
        positive,
        negative,
        withContract,
        resolutionRate: total > 0 ? Math.round((resolvedByAi / total) * 100) : 0,
        escalationRate: total > 0 ? Math.round((escalated / total) * 100) : 0,
        satisfactionRate: positive + negative > 0 ? Math.round((positive / (positive + negative)) * 100) : 0,
      };
    },
    enabled: !!currentCompany?.id,
  });

  const getStatusBadge = (conv: AIConversation) => {
    if (conv.escalated === true) {
      return <Badge variant="destructive" className="gap-1"><Phone className="h-3 w-3" /> Escalato</Badge>;
    }
    if (conv.resolved_by_ai === true) {
      return <Badge variant="default" className="gap-1 bg-green-600"><CheckCircle className="h-3 w-3" /> Risolto AI</Badge>;
    }
    return <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" /> In corso</Badge>;
  };

  const getRatingIcon = (rating: number | null) => {
    if (rating && rating >= 4) return <ThumbsUp className="h-4 w-4 text-green-600" />;
    if (rating && rating < 3) return <ThumbsDown className="h-4 w-4 text-red-600" />;
    return null;
  };

  if (selectedConversation) {
    return (
      <AIConversationDetail 
        conversationId={selectedConversation} 
        onBack={() => setSelectedConversation(null)} 
      />
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bot className="h-6 w-6" />
            Assistenza AI Clienti
          </h1>
          <p className="text-muted-foreground">
            Monitora e gestisci le conversazioni AI con i clienti
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Aggiorna
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Totale Conversazioni</p>
                <p className="text-2xl font-bold">{stats?.total || 0}</p>
              </div>
              <MessageCircle className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Risolte da AI</p>
                <p className="text-2xl font-bold text-green-600">{stats?.resolutionRate || 0}%</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600/50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Escalate</p>
                <p className="text-2xl font-bold text-amber-600">{stats?.escalated || 0}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-amber-600/50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Soddisfazione</p>
                <p className="text-2xl font-bold">{stats?.satisfactionRate || 0}%</p>
              </div>
              <ThumbsUp className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca per nome o email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filtra per stato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte</SelectItem>
                <SelectItem value="pending">In corso</SelectItem>
                <SelectItem value="resolved">Risolte AI</SelectItem>
                <SelectItem value="escalated">Escalate</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {/* Conversations List */}
      <Card>
        <CardHeader>
          <CardTitle>Conversazioni</CardTitle>
          <CardDescription>
            {conversations?.length || 0} conversazioni trovate
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Caricamento...
            </div>
          ) : conversations?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nessuna conversazione trovata
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="space-y-2">
                {conversations?.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => setSelectedConversation(conv.id)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                        <Bot className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{conv.customer_name || 'Cliente'}</span>
                          {conv.clients?.company_name && (
                            <span className="text-sm text-muted-foreground">
                              • {conv.clients.company_name}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>
                            {formatDistanceToNow(new Date(conv.created_at), { 
                              addSuffix: true, 
                              locale: it 
                            })}
                          </span>
                          {!conv.has_contract && (
                            <Badge variant="outline" className="text-xs">Senza contratto</Badge>
                          )}
                        </div>
                        {conv.escalation_summary && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {conv.escalation_summary}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getRatingIcon(conv.resolution_rating)}
                      {getStatusBadge(conv)}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
