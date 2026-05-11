import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { 
  PdfTemplateElement, 
  PdfStyleConfig, 
  PdfHeaderConfig, 
  PdfFooterConfig,
  PdfPageSettings,
} from "@/types/pdfTemplate";

interface PdfPreviewPanelProps {
  elements: PdfTemplateElement[];
  styleConfig: PdfStyleConfig;
  headerConfig: PdfHeaderConfig;
  footerConfig: PdfFooterConfig;
  pageSettings: PdfPageSettings;
  onClose: () => void;
}

export function PdfPreviewPanel({
  elements,
  styleConfig,
  headerConfig,
  footerConfig,
  pageSettings,
  onClose,
}: PdfPreviewPanelProps) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold">Anteprima Template PDF</h3>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex-1 overflow-auto p-8 bg-gray-100">
          <div 
            className="bg-white shadow-lg mx-auto"
            style={{
              width: "210mm",
              minHeight: "297mm",
              padding: `${pageSettings.marginTop}mm ${pageSettings.marginRight}mm ${pageSettings.marginBottom}mm ${pageSettings.marginLeft}mm`,
              fontFamily: styleConfig.fontFamily,
            }}
          >
            {/* Header */}
            {headerConfig.showLogo && (
              <div 
                className="flex items-center gap-4 pb-4 mb-4 border-b"
                style={{ borderColor: styleConfig.borderColor }}
              >
                <div 
                  className="w-16 h-10 rounded flex items-center justify-center text-xs font-bold"
                  style={{ 
                    backgroundColor: styleConfig.primaryColor,
                    color: "white",
                  }}
                >
                  LOGO
                </div>
                <div>
                  <div 
                    className="font-bold"
                    style={{ 
                      color: styleConfig.primaryColor,
                      fontSize: `${styleConfig.fontSize.title}pt`,
                    }}
                  >
                    Nome Azienda
                  </div>
                  <div 
                    style={{ 
                      color: styleConfig.mutedColor,
                      fontSize: `${styleConfig.fontSize.small}pt`,
                    }}
                  >
                    One Partner. Every Solution.
                  </div>
                </div>
                {headerConfig.showContractNumber && (
                  <div className="ml-auto text-right">
                    <div 
                      className="font-semibold"
                      style={{ 
                        color: styleConfig.textColor,
                        fontSize: `${styleConfig.fontSize.body}pt`,
                      }}
                    >
                      Contratto: NL/2025/001
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Content */}
            <div className="space-y-4">
              {elements.map((element) => (
                <div key={element.id}>
                  {element.type === "section" && (
                    <div>
                      <div 
                        className="font-semibold border-b pb-1 mb-2"
                        style={{ 
                          color: styleConfig.primaryColor,
                          borderColor: styleConfig.borderColor,
                          fontSize: `${styleConfig.fontSize.header}pt`,
                        }}
                      >
                        {element.label}
                      </div>
                      <div 
                        style={{ 
                          color: styleConfig.textColor,
                          fontSize: `${styleConfig.fontSize.body}pt`,
                        }}
                      >
                        Contenuto della sezione...
                      </div>
                    </div>
                  )}
                  
                  {element.type === "table" && (
                    <table 
                      className="w-full border-collapse"
                      style={{ fontSize: `${styleConfig.fontSize.body}pt` }}
                    >
                      <thead>
                        <tr style={{ backgroundColor: styleConfig.headerBgColor }}>
                          <th className="p-2 text-left border" style={{ borderColor: styleConfig.borderColor }}>Colonna 1</th>
                          <th className="p-2 text-left border" style={{ borderColor: styleConfig.borderColor }}>Colonna 2</th>
                          <th className="p-2 text-left border" style={{ borderColor: styleConfig.borderColor }}>Colonna 3</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-2 border" style={{ borderColor: styleConfig.borderColor }}>Dato 1</td>
                          <td className="p-2 border" style={{ borderColor: styleConfig.borderColor }}>Dato 2</td>
                          <td className="p-2 border" style={{ borderColor: styleConfig.borderColor }}>Dato 3</td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                  
                  {element.type === "text" && (
                    <div 
                      style={{ 
                        color: styleConfig.textColor,
                        fontSize: `${styleConfig.fontSize.body}pt`,
                      }}
                    >
                      {(element.config?.content as string) || "Testo personalizzabile..."}
                    </div>
                  )}
                  
                  {element.type === "signature" && (
                    <div 
                      className="p-4 rounded-lg mt-4"
                      style={{ 
                        backgroundColor: styleConfig.headerBgColor,
                        borderColor: styleConfig.borderColor,
                      }}
                    >
                      <div 
                        className="font-bold mb-2"
                        style={{ fontSize: `${styleConfig.fontSize.body}pt` }}
                      >
                        FIRMA E TIMBRO DEL CLIENTE
                      </div>
                      <div 
                        className="mb-2"
                        style={{ 
                          color: styleConfig.mutedColor,
                          fontSize: `${styleConfig.fontSize.small}pt`,
                        }}
                      >
                        Per accettazione delle condizioni di cui alla presente pagina
                      </div>
                      <div className="flex gap-8 mt-4">
                        <div className="flex-1">
                          <div 
                            className="border-b mb-1 h-8" 
                            style={{ borderColor: styleConfig.textColor }}
                          />
                          <div 
                            style={{ 
                              color: styleConfig.mutedColor,
                              fontSize: `${styleConfig.fontSize.small}pt`,
                            }}
                          >
                            Firma
                          </div>
                        </div>
                        <div className="flex-1">
                          <div 
                            className="border-b mb-1 h-8" 
                            style={{ borderColor: styleConfig.textColor }}
                          />
                          <div 
                            style={{ 
                              color: styleConfig.mutedColor,
                              fontSize: `${styleConfig.fontSize.small}pt`,
                            }}
                          >
                            Data
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {elements.length === 0 && (
                <div 
                  className="text-center py-12"
                  style={{ color: styleConfig.mutedColor }}
                >
                  Nessun elemento nel template
                </div>
              )}
            </div>

            {/* Footer */}
            {footerConfig.showPageNumbers && (
              <div 
                className="absolute bottom-4 left-0 right-0 text-center"
                style={{ 
                  color: styleConfig.mutedColor,
                  fontSize: `${styleConfig.fontSize.small}pt`,
                }}
              >
                Pagina 1 di 1
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
