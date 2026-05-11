import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface TicketPhoto {
  id: string;
  ticket_id: string;
  photo_type: 'before' | 'after' | 'during' | 'issue' | 'solution';
  photo_url: string;
  description?: string;
  taken_at: string;
  latitude?: number;
  longitude?: number;
}

export interface TicketSignature {
  id: string;
  ticket_id: string;
  signature_url: string;
  signer_name: string;
  signer_role?: string;
  signer_email?: string;
  signed_at: string;
}

export interface TicketReport {
  id: string;
  ticket_id: string;
  report_url: string;
  report_type: string;
  generated_at: string;
  sent_to_customer: boolean;
  sent_at?: string;
  customer_email?: string;
}

export function useTicketPhotos(ticketId: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['ticket-photos', ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ticket_photos')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('taken_at', { ascending: true });

      if (error) throw error;
      return data as TicketPhoto[];
    },
    enabled: !!ticketId && !!currentCompany?.id,
  });
}

export function useUploadPhoto() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      ticketId,
      photoType,
      file,
      description,
      latitude,
      longitude,
    }: {
      ticketId: string;
      photoType: TicketPhoto['photo_type'];
      file: File;
      description?: string;
      latitude?: number;
      longitude?: number;
    }) => {
      // Upload to private bucket and create a long-lived signed URL
      const fileName = `${ticketId}/${photoType}_${Date.now()}.${file.name.split('.').pop()}`;
      const { uploadAndGetSignedUrl } = await import('@/lib/storageSignedUrl');
      const publicUrl = await uploadAndGetSignedUrl('ticket-photos', fileName, file);

      // Insert record
      const { data, error } = await supabase
        .from('ticket_photos')
        .insert({
          ticket_id: ticketId,
          company_id: currentCompany?.id,
          photo_type: photoType,
          photo_url: publicUrl,
          description,
          latitude,
          longitude,
          taken_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { ticketId }) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-photos', ticketId] });
      toast.success('Foto caricata con successo');
    },
    onError: (error) => {
      console.error('Error uploading photo:', error);
      toast.error('Errore nel caricamento della foto');
    },
  });
}

export function useDeletePhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ photoId, photoUrl, ticketId }: { photoId: string; photoUrl: string; ticketId: string }) => {
      // Extract file path from URL
      const urlParts = photoUrl.split('/ticket-photos/');
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from('ticket-photos').remove([filePath]);
      }

      const { error } = await supabase
        .from('ticket_photos')
        .delete()
        .eq('id', photoId);

      if (error) throw error;
      return ticketId;
    },
    onSuccess: (ticketId) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-photos', ticketId] });
      toast.success('Foto eliminata');
    },
    onError: (error) => {
      console.error('Error deleting photo:', error);
      toast.error('Errore nell\'eliminazione della foto');
    },
  });
}

export function useTicketSignatures(ticketId: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['ticket-signatures', ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ticket_signatures')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('signed_at', { ascending: false });

      if (error) throw error;
      return data as TicketSignature[];
    },
    enabled: !!ticketId && !!currentCompany?.id,
  });
}

export function useSaveSignature() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      ticketId,
      signatureDataUrl,
      signerName,
      signerRole,
      signerEmail,
    }: {
      ticketId: string;
      signatureDataUrl: string;
      signerName: string;
      signerRole?: string;
      signerEmail?: string;
    }) => {
      // Convert data URL to blob
      const response = await fetch(signatureDataUrl);
      const blob = await response.blob();
      const file = new File([blob], 'signature.png', { type: 'image/png' });

      const fileName = `${ticketId}/signature_${Date.now()}.png`;
      const { uploadAndGetSignedUrl } = await import('@/lib/storageSignedUrl');
      const publicUrl = await uploadAndGetSignedUrl('ticket-signatures', fileName, file);

      // Insert record
      const { data, error } = await supabase
        .from('ticket_signatures')
        .insert({
          ticket_id: ticketId,
          company_id: currentCompany?.id,
          signature_url: publicUrl,
          signer_name: signerName,
          signer_role: signerRole,
          signer_email: signerEmail,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { ticketId }) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-signatures', ticketId] });
      toast.success('Firma salvata con successo');
    },
    onError: (error) => {
      console.error('Error saving signature:', error);
      toast.error('Errore nel salvataggio della firma');
    },
  });
}

export function useTicketReports(ticketId: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['ticket-reports', ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ticket_reports')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('generated_at', { ascending: false });

      if (error) throw error;
      return data as TicketReport[];
    },
    enabled: !!ticketId && !!currentCompany?.id,
  });
}

export function useMarkReportSent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      reportId,
      ticketId,
      customerEmail,
    }: {
      reportId: string;
      ticketId: string;
      customerEmail: string;
    }) => {
      const { data, error } = await supabase
        .from('ticket_reports')
        .update({
          sent_to_customer: true,
          sent_at: new Date().toISOString(),
          customer_email: customerEmail,
        })
        .eq('id', reportId)
        .select()
        .single();

      if (error) throw error;
      return { data, ticketId };
    },
    onSuccess: ({ ticketId }) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-reports', ticketId] });
      toast.success('Report marcato come inviato');
    },
    onError: (error) => {
      console.error('Error marking report as sent:', error);
      toast.error('Errore nell\'aggiornamento del report');
    },
  });
}

export function useSaveReport() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      ticketId,
      pdfBlob,
      reportType = 'intervention',
    }: {
      ticketId: string;
      pdfBlob: Blob;
      reportType?: string;
    }) => {
      const fileName = `${ticketId}/report_${Date.now()}.pdf`;
      const { uploadAndGetSignedUrl } = await import('@/lib/storageSignedUrl');
      const publicUrl = await uploadAndGetSignedUrl(
        'ticket-reports',
        fileName,
        pdfBlob,
        { contentType: 'application/pdf' }
      );

      // Insert record
      const { data, error } = await supabase
        .from('ticket_reports')
        .insert({
          ticket_id: ticketId,
          company_id: currentCompany?.id,
          report_url: publicUrl,
          report_type: reportType,
          generated_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { ticketId }) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-reports', ticketId] });
      toast.success('Report generato con successo');
    },
    onError: (error) => {
      console.error('Error saving report:', error);
      toast.error('Errore nella generazione del report');
    },
  });
}
