import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Mail, Users } from "lucide-react";
import { InvoiceTemplatesList } from "@/components/fatture/InvoiceTemplatesList";
import { InvoiceTemplateEditor } from "@/components/fatture/InvoiceTemplateEditor";
import { EmailTemplatesList } from "@/components/fatture/EmailTemplatesList";
import { EmailTemplateEditor } from "@/components/fatture/EmailTemplateEditor";
import { InvoiceTemplate, InvoiceEmailTemplate } from "@/hooks/useInvoiceTemplates";

type ViewMode = "list" | "edit-pdf" | "create-pdf" | "edit-email" | "create-email";

export default function InvoiceTemplates() {
  const [activeTab, setActiveTab] = useState("pdf");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selectedPdfTemplate, setSelectedPdfTemplate] = useState<InvoiceTemplate | null>(null);
  const [selectedEmailTemplate, setSelectedEmailTemplate] = useState<InvoiceEmailTemplate | null>(null);

  const handleEditPdf = (template: InvoiceTemplate) => {
    setSelectedPdfTemplate(template);
    setViewMode("edit-pdf");
  };

  const handleCreatePdf = () => {
    setSelectedPdfTemplate(null);
    setViewMode("create-pdf");
  };

  const handleEditEmail = (template: InvoiceEmailTemplate) => {
    setSelectedEmailTemplate(template);
    setViewMode("edit-email");
  };

  const handleCreateEmail = () => {
    setSelectedEmailTemplate(null);
    setViewMode("create-email");
  };

  const handleBack = () => {
    setViewMode("list");
    setSelectedPdfTemplate(null);
    setSelectedEmailTemplate(null);
  };

  // Show editor if in edit/create mode
  if (viewMode === "edit-pdf" || viewMode === "create-pdf") {
    return (
      <div className="container mx-auto p-6">
        <InvoiceTemplateEditor 
          template={selectedPdfTemplate} 
          onBack={handleBack} 
        />
      </div>
    );
  }

  if (viewMode === "edit-email" || viewMode === "create-email") {
    return (
      <div className="container mx-auto p-6">
        <EmailTemplateEditor 
          template={selectedEmailTemplate} 
          onBack={handleBack} 
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Template Fatture</h1>
        <p className="text-muted-foreground">
          Gestisci i template PDF ed email per le fatture
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pdf" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Template PDF
          </TabsTrigger>
          <TabsTrigger value="email" className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Template Email
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pdf" className="mt-6">
          <InvoiceTemplatesList 
            onEdit={handleEditPdf} 
            onCreate={handleCreatePdf} 
          />
        </TabsContent>

        <TabsContent value="email" className="mt-6">
          <EmailTemplatesList 
            onEdit={handleEditEmail} 
            onCreate={handleCreateEmail} 
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
