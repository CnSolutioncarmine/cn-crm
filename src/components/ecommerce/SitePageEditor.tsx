import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2, GripVertical } from 'lucide-react';

interface SitePage {
  id: string;
  slug: string;
  title: string;
  seo_title: string | null;
  seo_description: string | null;
  content: Record<string, any>;
  is_active: boolean;
}

interface Props {
  page: SitePage;
  open: boolean;
  onClose: () => void;
  onSave: (updates: Partial<SitePage>) => void;
  saving: boolean;
}

export function SitePageEditor({ page, open, onClose, onSave, saving }: Props) {
  const [title, setTitle] = useState(page.title);
  const [seoTitle, setSeoTitle] = useState(page.seo_title || '');
  const [seoDescription, setSeoDescription] = useState(page.seo_description || '');
  const [content, setContent] = useState<Record<string, any>>(page.content || {});

  useEffect(() => {
    setTitle(page.title);
    setSeoTitle(page.seo_title || '');
    setSeoDescription(page.seo_description || '');
    setContent(page.content || {});
  }, [page]);

  const handleSave = () => {
    onSave({ title, seo_title: seoTitle, seo_description: seoDescription, content });
  };

  const updateContentField = (key: string, value: any) => {
    setContent(prev => ({ ...prev, [key]: value }));
  };

  const renderContactEditor = () => (
    <div className="space-y-4">
      <Field label="Introduzione" value={content.intro} onChange={v => updateContentField('intro', v)} multiline />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email Commerciale" value={content.email_commerciale} onChange={v => updateContentField('email_commerciale', v)} />
        <Field label="Email Assistenza" value={content.email_assistenza} onChange={v => updateContentField('email_assistenza', v)} />
        <Field label="Email Privacy" value={content.email_privacy} onChange={v => updateContentField('email_privacy', v)} />
        <Field label="Telefono" value={content.telefono} onChange={v => updateContentField('telefono', v)} />
        <Field label="Fax" value={content.fax} onChange={v => updateContentField('fax', v)} />
        <Field label="Cellulare" value={content.cellulare} onChange={v => updateContentField('cellulare', v)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Ragione Sociale" value={content.ragione_sociale} onChange={v => updateContentField('ragione_sociale', v)} />
        <Field label="Indirizzo" value={content.indirizzo} onChange={v => updateContentField('indirizzo', v)} />
        <Field label="CAP" value={content.cap} onChange={v => updateContentField('cap', v)} />
        <Field label="Città" value={content.citta} onChange={v => updateContentField('citta', v)} />
        <Field label="Provincia" value={content.provincia} onChange={v => updateContentField('provincia', v)} />
        <Field label="Paese" value={content.paese} onChange={v => updateContentField('paese', v)} />
        <Field label="P.IVA" value={content.partita_iva} onChange={v => updateContentField('partita_iva', v)} />
        <Field label="Codice Fiscale" value={content.codice_fiscale} onChange={v => updateContentField('codice_fiscale', v)} />
        <Field label="Codice SDI" value={content.codice_sdi} onChange={v => updateContentField('codice_sdi', v)} />
        <Field label="PEC" value={content.pec} onChange={v => updateContentField('pec', v)} />
        <Field label="REA" value={content.rea} onChange={v => updateContentField('rea', v)} />
        <Field label="Capitale Sociale" value={content.capitale_sociale} onChange={v => updateContentField('capitale_sociale', v)} />
      </div>
      <div className="space-y-2">
        <Label className="font-medium">Orari</Label>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Lun-Ven" value={content.orari?.lun_ven} onChange={v => updateContentField('orari', { ...content.orari, lun_ven: v })} />
          <Field label="Sabato" value={content.orari?.sabato} onChange={v => updateContentField('orari', { ...content.orari, sabato: v })} />
          <Field label="Domenica" value={content.orari?.domenica} onChange={v => updateContentField('orari', { ...content.orari, domenica: v })} />
        </div>
      </div>
    </div>
  );

  const renderFaqEditor = () => {
    const items = content.items || [];
    return (
      <div className="space-y-4">
        <Field label="Introduzione" value={content.intro} onChange={v => updateContentField('intro', v)} multiline />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="font-medium">Domande ({items.length})</Label>
            <Button size="sm" variant="outline" onClick={() => {
              updateContentField('items', [...items, { question: '', answer: '', sort_order: items.length + 1 }]);
            }}>
              <Plus className="h-4 w-4 mr-1" /> Aggiungi
            </Button>
          </div>
          {items.map((item: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">#{idx + 1}</span>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => {
                  updateContentField('items', items.filter((_: any, i: number) => i !== idx));
                }}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
              <Input placeholder="Domanda" value={item.question} onChange={e => {
                const updated = [...items];
                updated[idx] = { ...updated[idx], question: e.target.value };
                updateContentField('items', updated);
              }} />
              <Textarea placeholder="Risposta" rows={2} value={item.answer} onChange={e => {
                const updated = [...items];
                updated[idx] = { ...updated[idx], answer: e.target.value };
                updateContentField('items', updated);
              }} />
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderShippingEditor = () => {
    const metodi = content.metodi_spedizione || [];
    return (
      <div className="space-y-4">
        <Field label="Introduzione" value={content.intro} onChange={v => updateContentField('intro', v)} multiline />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="font-medium">Metodi di Spedizione</Label>
            <Button size="sm" variant="outline" onClick={() => {
              updateContentField('metodi_spedizione', [...metodi, { nome: '', tempi: '', costo: '', soglia_gratuita: null, note: '' }]);
            }}>
              <Plus className="h-4 w-4 mr-1" /> Aggiungi
            </Button>
          </div>
          {metodi.map((m: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{m.nome || 'Nuovo metodo'}</span>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => {
                  updateContentField('metodi_spedizione', metodi.filter((_: any, i: number) => i !== idx));
                }}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Nome" value={m.nome} onChange={e => {
                  const updated = [...metodi]; updated[idx] = { ...m, nome: e.target.value }; updateContentField('metodi_spedizione', updated);
                }} />
                <Input placeholder="Tempi" value={m.tempi} onChange={e => {
                  const updated = [...metodi]; updated[idx] = { ...m, tempi: e.target.value }; updateContentField('metodi_spedizione', updated);
                }} />
                <Input placeholder="Costo" value={m.costo} onChange={e => {
                  const updated = [...metodi]; updated[idx] = { ...m, costo: e.target.value }; updateContentField('metodi_spedizione', updated);
                }} />
                <Input placeholder="Soglia gratuita" value={m.soglia_gratuita || ''} onChange={e => {
                  const updated = [...metodi]; updated[idx] = { ...m, soglia_gratuita: e.target.value || null }; updateContentField('metodi_spedizione', updated);
                }} />
              </div>
              <Input placeholder="Note" value={m.note} onChange={e => {
                const updated = [...metodi]; updated[idx] = { ...m, note: e.target.value }; updateContentField('metodi_spedizione', updated);
              }} />
            </div>
          ))}
        </div>
        <Field label="Zone di consegna" value={content.zone_consegna} onChange={v => updateContentField('zone_consegna', v)} multiline />
        <Field label="Tracciamento" value={content.tracciamento} onChange={v => updateContentField('tracciamento', v)} multiline />
        <Field label="Orari consegna" value={content.orari_consegna} onChange={v => updateContentField('orari_consegna', v)} multiline />
        <Field label="Problemi consegna" value={content.problemi_consegna} onChange={v => updateContentField('problemi_consegna', v)} multiline />
      </div>
    );
  };

  const renderSectionsEditor = () => {
    const sections = content.sections || [];
    return (
      <div className="space-y-4">
        {content.ultimo_aggiornamento !== undefined && (
          <Field label="Ultimo aggiornamento" value={content.ultimo_aggiornamento} onChange={v => updateContentField('ultimo_aggiornamento', v)} />
        )}
        {content.intro !== undefined && (
          <Field label="Introduzione" value={content.intro} onChange={v => updateContentField('intro', v)} multiline />
        )}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="font-medium">Sezioni ({sections.length})</Label>
            <Button size="sm" variant="outline" onClick={() => {
              updateContentField('sections', [...sections, { title: '', content: '', sort_order: sections.length + 1 }]);
            }}>
              <Plus className="h-4 w-4 mr-1" /> Aggiungi
            </Button>
          </div>
          {sections.map((s: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Sezione #{idx + 1}</span>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => {
                  updateContentField('sections', sections.filter((_: any, i: number) => i !== idx));
                }}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
              <Input placeholder="Titolo" value={s.title} onChange={e => {
                const updated = [...sections]; updated[idx] = { ...s, title: e.target.value }; updateContentField('sections', updated);
              }} />
              <Textarea placeholder="Contenuto" rows={4} value={s.content} onChange={e => {
                const updated = [...sections]; updated[idx] = { ...s, content: e.target.value }; updateContentField('sections', updated);
              }} />
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderContentEditor = () => {
    switch (page.slug) {
      case 'contact': return renderContactEditor();
      case 'faq': return renderFaqEditor();
      case 'shipping': return renderShippingEditor();
      case 'privacy':
      case 'terms':
      case 'sales-conditions':
        return renderSectionsEditor();
      default: return renderSectionsEditor();
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifica: {page.title}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="content">
          <TabsList>
            <TabsTrigger value="content">Contenuto</TabsTrigger>
            <TabsTrigger value="seo">SEO & Metadati</TabsTrigger>
          </TabsList>

          <TabsContent value="seo" className="space-y-4 mt-4">
            <Field label="Titolo pagina (H1)" value={title} onChange={setTitle} />
            <Field label="SEO Title" value={seoTitle} onChange={setSeoTitle} />
            <Field label="SEO Description" value={seoDescription} onChange={setSeoDescription} multiline />
          </TabsContent>

          <TabsContent value="content" className="mt-4">
            {renderContentEditor()}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvataggio...' : 'Salva'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value, onChange, multiline }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  return (
    <div className="space-y-1">
      <Label className="text-sm">{label}</Label>
      {multiline ? (
        <Textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={3} />
      ) : (
        <Input value={value || ''} onChange={e => onChange(e.target.value)} />
      )}
    </div>
  );
}
