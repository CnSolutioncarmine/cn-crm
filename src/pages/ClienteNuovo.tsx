import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  ArrowLeft, 
  ArrowRight, 
  Building2, 
  Briefcase, 
  Receipt, 
  MapPin, 
  Users, 
  CheckCircle,
  Loader2,
  Check
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCreateClient } from "@/hooks/useClients";
import { useCreateClientLocation } from "@/hooks/useClientLocations";
import { useCreateClientContact } from "@/hooks/useClientContacts";
import { toast } from "sonner";

import { 
  type ClientWizardData, 
  type WizardLocation, 
  type WizardContact,
  defaultWizardData,
  wizardSteps 
} from "@/components/clienti/wizard/types";
import { ClientWizardStep1 } from "@/components/clienti/wizard/ClientWizardStep1";
import { ClientWizardStep2 } from "@/components/clienti/wizard/ClientWizardStep2";
import { ClientWizardStep3 } from "@/components/clienti/wizard/ClientWizardStep3";
import { ClientWizardStep4 } from "@/components/clienti/wizard/ClientWizardStep4";
import { ClientWizardStep5 } from "@/components/clienti/wizard/ClientWizardStep5";
import { ClientWizardStep6 } from "@/components/clienti/wizard/ClientWizardStep6";

const stepIcons = [Building2, Briefcase, Receipt, MapPin, Users, CheckCircle];

const ClienteNuovo = () => {
  const navigate = useNavigate();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<ClientWizardData>(defaultWizardData);
  const [locations, setLocations] = useState<WizardLocation[]>([]);
  const [contacts, setContacts] = useState<WizardContact[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const createClient = useCreateClient();
  const createLocation = useCreateClientLocation();
  const createContact = useCreateClientContact();

  const handleDataChange = (data: Partial<ClientWizardData>) => {
    setFormData(prev => ({ ...prev, ...data }));
  };

  const canProceed = () => {
    if (currentStep === 0) {
      return formData.company_name?.trim().length > 0;
    }
    return true;
  };

  const handleNext = () => {
    if (currentStep < wizardSteps.length - 1) {
      setCurrentStep(s => s + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(s => s - 1);
    } else {
      navigate("/clienti");
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // 1. Crea cliente
      const client = await createClient.mutateAsync({
        company_name: formData.company_name,
        business_sign: formData.business_sign || undefined,
        vat_number: formData.vat_number || undefined,
        fiscal_code: formData.fiscal_code || undefined,
        pec: formData.pec || undefined,
        sdi: formData.sdi || undefined,
        phone: formData.phone || undefined,
        phone2: formData.phone2 || undefined,
        email: formData.email || undefined,
        website: formData.website || undefined,
        status: formData.status,
        sector: formData.sector || undefined,
        company_size: formData.company_size || undefined,
        ateco_code: formData.ateco_code || undefined,
        foundation_date: formData.foundation_date || undefined,
        activity_start_date: formData.activity_start_date || undefined,
        employee_count: formData.employee_count ?? undefined,
        revenue_year: formData.revenue_year ?? undefined,
        revenue_amount: formData.revenue_amount ?? undefined,
        revenue_trend: formData.revenue_trend || undefined,
        rea_number: formData.rea_number || undefined,
        rea_date: formData.rea_date || undefined,
        rea_province: formData.rea_province || undefined,
        share_capital_approved: formData.share_capital_approved ?? undefined,
        share_capital_subscribed: formData.share_capital_subscribed ?? undefined,
        share_capital_paid: formData.share_capital_paid ?? undefined,
        representative1_name: formData.representative1_name || undefined,
        representative1_role: formData.representative1_role || undefined,
        representative1_fiscal_code: formData.representative1_fiscal_code || undefined,
        representative2_name: formData.representative2_name || undefined,
        representative2_role: formData.representative2_role || undefined,
        representative2_fiscal_code: formData.representative2_fiscal_code || undefined,
        belongs_to_group: formData.belongs_to_group || undefined,
        group_name: formData.group_name || undefined,
        notes: formData.notes || undefined,
      });

      // 2. Crea sedi
      for (const loc of locations) {
        await createLocation.mutateAsync({
          client_id: client.id,
          location_name: loc.location_name,
          location_code: loc.location_code,
          location_type: loc.location_type as any,
          is_primary: loc.is_primary,
          is_billing_address: loc.is_billing_address,
          is_shipping_address: loc.is_shipping_address,
          address: loc.address,
          city: loc.city,
          province: loc.province,
          postal_code: loc.postal_code,
          phone: loc.phone,
          contact_name: loc.contact_name,
          contact_email: loc.contact_email,
          delivery_notes: loc.delivery_notes,
        });
      }

      // 3. Crea contatti
      for (const contact of contacts) {
        await createContact.mutateAsync({
          client_id: client.id,
          first_name: contact.first_name,
          last_name: contact.last_name,
          email: contact.email,
          phone: contact.phone,
          mobile: contact.mobile,
          role: contact.role,
          department: contact.department,
          is_primary: contact.is_primary,
        });
      }

      toast.success("Cliente creato con successo!");
      navigate(`/clienti/${client.id}`);
    } catch (error) {
      console.error("Error creating client:", error);
      toast.error("Errore nella creazione del cliente");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate("/clienti")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Nuovo Cliente</h1>
          <p className="text-sm text-muted-foreground">
            Crea una nuova anagrafica cliente
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="mb-8 overflow-x-auto pb-2 -mx-4 px-4">
        <div className="flex items-center gap-2 min-w-max">
          {wizardSteps.map((step, index) => {
            const Icon = stepIcons[index];
            const isActive = index === currentStep;
            const isCompleted = index < currentStep;
            
            return (
              <div key={step.id} className="flex items-center">
                <button
                  onClick={() => index < currentStep && setCurrentStep(index)}
                  disabled={index > currentStep}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg transition-all",
                    isActive && "bg-primary text-primary-foreground",
                    isCompleted && "bg-primary/10 text-primary cursor-pointer hover:bg-primary/20",
                    !isActive && !isCompleted && "text-muted-foreground"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center",
                    isActive && "bg-primary-foreground/20",
                    isCompleted && "bg-primary/20",
                    !isActive && !isCompleted && "bg-muted"
                  )}>
                    {isCompleted ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-sm font-medium hidden sm:inline">{step.title}</span>
                </button>
                {index < wizardSteps.length - 1 && (
                  <div className={cn(
                    "w-8 h-0.5 mx-1",
                    index < currentStep ? "bg-primary" : "bg-border"
                  )} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <Card>
        <CardContent className="p-6">
          {currentStep === 0 && (
            <ClientWizardStep1 data={formData} onChange={handleDataChange} />
          )}
          {currentStep === 1 && (
            <ClientWizardStep2 data={formData} onChange={handleDataChange} />
          )}
          {currentStep === 2 && (
            <ClientWizardStep3 data={formData} onChange={handleDataChange} />
          )}
          {currentStep === 3 && (
            <ClientWizardStep4 locations={locations} onChange={setLocations} />
          )}
          {currentStep === 4 && (
            <ClientWizardStep5 contacts={contacts} locations={locations} onChange={setContacts} />
          )}
          {currentStep === 5 && (
            <ClientWizardStep6 data={formData} locations={locations} contacts={contacts} />
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6 pt-6 border-t">
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          {currentStep === 0 ? "Annulla" : "Indietro"}
        </Button>
        
        {currentStep < wizardSteps.length - 1 ? (
          <Button onClick={handleNext} disabled={!canProceed()}>
            Avanti
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={isSubmitting || !canProceed()}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creazione...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Crea Cliente
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ClienteNuovo;
