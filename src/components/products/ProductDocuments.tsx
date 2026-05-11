import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Shield, BookOpen, ExternalLink, Download } from "lucide-react";

interface ProductDocumentsProps {
  datasheetUrl?: string | null;
  safetyDatasheetUrl?: string | null;
  manualUrl?: string | null;
}

interface DocumentLinkProps {
  url: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

function DocumentLink({ url, label, description, icon }: DocumentLinkProps) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent transition-colors group"
    >
      <div className="flex-shrink-0 p-2 rounded-md bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{label}</p>
        <p className="text-sm text-muted-foreground truncate">{description}</p>
      </div>
      <ExternalLink className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </a>
  );
}

export function ProductDocuments({ datasheetUrl, safetyDatasheetUrl, manualUrl }: ProductDocumentsProps) {
  const hasDocuments = datasheetUrl || safetyDatasheetUrl || manualUrl;

  if (!hasDocuments) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Documenti e Risorse
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {datasheetUrl && (
          <DocumentLink
            url={datasheetUrl}
            label="Scheda Tecnica"
            description="Specifiche del prodotto (PDF)"
            icon={<FileText className="h-5 w-5" />}
          />
        )}
        
        {safetyDatasheetUrl && (
          <DocumentLink
            url={safetyDatasheetUrl}
            label="Scheda Sicurezza"
            description="Informazioni di sicurezza (PDF)"
            icon={<Shield className="h-5 w-5" />}
          />
        )}
        
        {manualUrl && (
          <DocumentLink
            url={manualUrl}
            label="Manuale / Istruzioni"
            description="Guida all'uso del prodotto (PDF)"
            icon={<BookOpen className="h-5 w-5" />}
          />
        )}
      </CardContent>
    </Card>
  );
}
