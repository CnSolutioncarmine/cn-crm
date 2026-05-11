import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Globe,
  Loader2,
  Clock,
  CheckCircle,
  FileText,
  Image,
  Palette,
  Building,
  Server,
  Calendar,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useWebsiteProject } from "@/hooks/useWebsiteProjects";
import { useWebsiteMaterials } from "@/hooks/useWebsiteMaterials";

const statusConfig: Record<string, { label: string; color: string }> = {
  attesa_materiali: { label: "Attesa Materiali", color: "bg-orange-500" },
  in_lavorazione: { label: "In Lavorazione", color: "bg-blue-500" },
  revisione_cliente: { label: "Revisione Cliente", color: "bg-purple-500" },
  completato: { label: "Completato", color: "bg-green-500" },
  online: { label: "Online", color: "bg-emerald-500" },
};

export default function ProgettoWebDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading } = useWebsiteProject(id || null);
  const { data: materials } = useWebsiteMaterials(id || null);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Progetto non trovato</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/progetti-web")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Torna alla lista
        </Button>
      </div>
    );
  }

  const completionSections = materials?.completion_sections || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/progetti-web")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Globe className="h-6 w-6 text-primary" />
            {project.project_name}
          </h1>
          <p className="text-muted-foreground">
            {project.clients?.company_name}
          </p>
        </div>
        <Badge
          className={`${statusConfig[project.status]?.color} text-white`}
        >
          {statusConfig[project.status]?.label}
        </Badge>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Data Inizio
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">
              {project.start_date
                ? format(new Date(project.start_date), "dd MMM yyyy", { locale: it })
                : "-"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Scadenza Stimata
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">
              {project.estimated_end_date
                ? format(new Date(project.estimated_end_date), "dd MMM yyyy", { locale: it })
                : "-"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Materiali Completati
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p className="text-2xl font-bold">{project.materials_completion_percent || 0}%</p>
              <Progress value={project.materials_completion_percent || 0} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Server className="h-4 w-4" />
              Dominio
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{project.domain || "Non configurato"}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="materials" className="space-y-4">
        <TabsList>
          <TabsTrigger value="materials">Materiali Cliente</TabsTrigger>
          <TabsTrigger value="quote">Dettaglio Preventivo</TabsTrigger>
        </TabsList>

        <TabsContent value="materials" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Stato Raccolta Materiali</CardTitle>
              <CardDescription>
                Ultimo aggiornamento:{" "}
                {project.last_material_update
                  ? format(new Date(project.last_material_update), "dd MMM yyyy HH:mm", { locale: it })
                  : "Mai"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-5">
                {/* Branding */}
                <div className={`p-4 rounded-lg border ${completionSections.branding ? "bg-green-50 border-green-200" : "bg-muted/50"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Palette className="h-5 w-5" />
                    <span className="font-medium">Branding</span>
                  </div>
                  <Badge variant={completionSections.branding ? "default" : "secondary"}>
                    {completionSections.branding ? "Completato" : "In attesa"}
                  </Badge>
                </div>

                {/* Content */}
                <div className={`p-4 rounded-lg border ${completionSections.content ? "bg-green-50 border-green-200" : "bg-muted/50"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="h-5 w-5" />
                    <span className="font-medium">Contenuti</span>
                  </div>
                  <Badge variant={completionSections.content ? "default" : "secondary"}>
                    {completionSections.content ? "Completato" : "In attesa"}
                  </Badge>
                </div>

                {/* Technical */}
                <div className={`p-4 rounded-lg border ${completionSections.technical ? "bg-green-50 border-green-200" : "bg-muted/50"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Server className="h-5 w-5" />
                    <span className="font-medium">Dati Tecnici</span>
                  </div>
                  <Badge variant={completionSections.technical ? "default" : "secondary"}>
                    {completionSections.technical ? "Completato" : "In attesa"}
                  </Badge>
                </div>

                {/* Company */}
                <div className={`p-4 rounded-lg border ${completionSections.company ? "bg-green-50 border-green-200" : "bg-muted/50"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Building className="h-5 w-5" />
                    <span className="font-medium">Azienda</span>
                  </div>
                  <Badge variant={completionSections.company ? "default" : "secondary"}>
                    {completionSections.company ? "Completato" : "In attesa"}
                  </Badge>
                </div>

                {/* Media */}
                <div className={`p-4 rounded-lg border ${completionSections.media ? "bg-green-50 border-green-200" : "bg-muted/50"}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Image className="h-5 w-5" />
                    <span className="font-medium">Media</span>
                  </div>
                  <Badge variant={completionSections.media ? "default" : "secondary"}>
                    {completionSections.media ? "Completato" : "In attesa"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {materials && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Branding Details */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    Branding
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <label className="text-sm text-muted-foreground">Logo</label>
                    <p className="font-medium">{materials.logo_url ? "Caricato ✓" : "Non caricato"}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Colori Brand</label>
                    <div className="flex gap-2 mt-1">
                      {materials.brand_colors?.length > 0 ? (
                        materials.brand_colors.map((color, i) => (
                          <div
                            key={i}
                            className="w-8 h-8 rounded border"
                            style={{ backgroundColor: color.hex }}
                            title={color.name}
                          />
                        ))
                      ) : (
                        <p className="text-muted-foreground text-sm">Non specificati</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Font Preferiti</label>
                    <p className="font-medium">
                      {materials.preferred_fonts?.length
                        ? materials.preferred_fonts.join(", ")
                        : "Non specificati"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Company Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Dati Azienda
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <label className="text-sm text-muted-foreground">Indirizzo</label>
                    <p className="font-medium">{materials.company_address || "Non fornito"}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Telefono</label>
                    <p className="font-medium">{materials.company_phone || "Non fornito"}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Email</label>
                    <p className="font-medium">{materials.company_email || "Non fornita"}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">P.IVA</label>
                    <p className="font-medium">{materials.vat_number || "Non fornita"}</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="quote">
          {project.website_quotes ? (
            <Card>
              <CardHeader>
                <CardTitle>Preventivo #{project.website_quotes.quote_number}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <label className="text-sm text-muted-foreground">Tipo Sito</label>
                    <p className="font-medium capitalize">{project.website_quotes.website_type}</p>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Pacchetto</label>
                    <Badge variant="outline" className="capitalize">
                      {project.website_quotes.package}
                    </Badge>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Valore</label>
                    <p className="text-xl font-bold">€{Number(project.website_quotes.price).toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Nessun preventivo collegato
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
