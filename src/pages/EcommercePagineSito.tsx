import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileText, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { SitePageEditor } from '@/components/ecommerce/SitePageEditor';

interface SitePage {
  id: string;
  slug: string;
  title: string;
  seo_title: string | null;
  seo_description: string | null;
  content: Record<string, any>;
  is_active: boolean;
  sort_order: number;
  updated_at: string;
  company_id: string;
}

export default function EcommercePagineSito() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const [editingPage, setEditingPage] = useState<SitePage | null>(null);

  const { data: pages, isLoading } = useQuery({
    queryKey: ['site-pages', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('site_pages')
        .select('*')
        .eq('company_id', currentCompany!.id)
        .order('sort_order');
      if (error) throw error;
      return data as SitePage[];
    },
    enabled: !!currentCompany?.id,
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await (supabase as any)
        .from('site_pages')
        .update({ is_active })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-pages'] });
      toast.success('Stato aggiornato');
    },
  });

  const savePage = useMutation({
    mutationFn: async (page: Partial<SitePage> & { id: string }) => {
      const { id, ...updates } = page;
      const { error } = await (supabase as any)
        .from('site_pages')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-pages'] });
      setEditingPage(null);
      toast.success('Pagina salvata');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" />
            Pagine Sito
          </h1>
          <p className="text-muted-foreground">Gestisci i contenuti delle pagine informative dello storefront</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titolo</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Ultimo aggiornamento</TableHead>
                <TableHead className="w-[100px]">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pages?.map((page) => (
                <TableRow key={page.id}>
                  <TableCell className="font-medium">{page.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">{page.slug}</Badge>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={page.is_active}
                      onCheckedChange={(checked) => toggleActive.mutate({ id: page.id, is_active: checked })}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(page.updated_at).toLocaleDateString('it-IT')}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => setEditingPage(page)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editingPage && (
        <SitePageEditor
          page={editingPage}
          open={!!editingPage}
          onClose={() => setEditingPage(null)}
          onSave={(updates) => savePage.mutate({ id: editingPage.id, ...updates })}
          saving={savePage.isPending}
        />
      )}
    </div>
  );
}
