import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface ExtractedImage {
  name: string;
  path: string;
  url: string;
  size: number;
  context?: string;
}

export interface MachineManual {
  id: string;
  company_id: string;
  machine_id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  file_type: string | null;
  manual_type: string;
  description: string | null;
  parsed_content: string | null;
  is_parsed: boolean;
  parsed_at: string | null;
  uploaded_by: string | null;
  extracted_images: ExtractedImage[] | null;
  extraction_status: string | null;
  created_at: string;
  updated_at: string;
}

export function useMachineManuals(machineId: string | null) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['machine-manuals', machineId],
    queryFn: async () => {
      if (!machineId) return [];
      
      const { data, error } = await supabase
        .from('machine_manuals')
        .select('*')
        .eq('machine_id', machineId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Transform the data to match our interface
      return (data || []).map(item => ({
        ...item,
        extracted_images: (item.extracted_images as unknown) as ExtractedImage[] | null
      })) as MachineManual[];
    },
    enabled: !!machineId && !!currentCompany,
  });
}

export function useUploadMachineManual() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ 
      machineId, 
      file, 
      manualType = 'general',
      description,
      onProgress
    }: { 
      machineId: string; 
      file: File; 
      manualType?: string;
      description?: string;
      onProgress?: (progress: number) => void;
    }) => {
      if (!currentCompany) throw new Error('No company selected');

      // Upload file to storage with progress tracking using XMLHttpRequest
      const fileName = `${machineId}/${Date.now()}-${file.name}`;
      
      // Get upload URL
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');
      
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const uploadUrl = `${supabaseUrl}/storage/v1/object/machine-manuals/${fileName}`;
      
      // Upload with progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable && onProgress) {
            const percentComplete = Math.round((event.loaded / event.total) * 100);
            onProgress(percentComplete);
          }
        });
        
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed: ${xhr.statusText}`));
          }
        });
        
        xhr.addEventListener('error', () => reject(new Error('Upload failed')));
        xhr.addEventListener('abort', () => reject(new Error('Upload aborted')));
        
        xhr.open('POST', uploadUrl);
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
        xhr.setRequestHeader('x-upsert', 'true');
        xhr.send(file);
      });

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      // Create record in database
      const { data, error } = await supabase
        .from('machine_manuals')
        .insert({
          company_id: currentCompany.id,
          machine_id: machineId,
          file_name: file.name,
          file_path: fileName,
          file_size: file.size,
          file_type: file.type,
          manual_type: manualType,
          description,
          uploaded_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      
      // Trigger automatic extraction for ZIP files
      if (file.name.toLowerCase().endsWith('.zip')) {
        // Extract ZIP to storage for fast serving
        supabase.functions.invoke('extract-zip-to-storage', {
          body: { manualId: data.id, manualType: 'machine' }
        }).catch(err => console.error('ZIP extraction error:', err));
        
        // Also extract content for AI
        supabase.functions.invoke('extract-manual-content', {
          body: { manualId: data.id }
        }).catch(err => console.error('Content extraction error:', err));
      }
      
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['machine-manuals', variables.machineId] });
      toast.success('Manuale caricato con successo. Estrazione contenuti in corso...');
    },
    onError: (error) => {
      console.error('Upload error:', error);
      toast.error('Errore nel caricamento del manuale');
    },
  });
}

export function useDeleteMachineManual() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath, machineId }: { id: string; filePath: string; machineId: string }) => {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('machine-manuals')
        .remove([filePath]);

      if (storageError) {
        console.warn('Storage delete error:', storageError);
      }

      // Delete from database
      const { error } = await supabase
        .from('machine_manuals')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return { machineId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['machine-manuals', data.machineId] });
      toast.success('Manuale eliminato');
    },
    onError: (error) => {
      console.error('Delete error:', error);
      toast.error('Errore nell\'eliminazione del manuale');
    },
  });
}

export function useUpdateManualContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, parsedContent }: { id: string; parsedContent: string }) => {
      const { data, error } = await supabase
        .from('machine_manuals')
        .update({
          parsed_content: parsedContent,
          is_parsed: true,
          parsed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['machine-manuals', data.machine_id] });
    },
  });
}

export function useExtractManualContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ manualId, machineId }: { manualId: string; machineId: string }) => {
      // Update status to extracting
      await supabase
        .from('machine_manuals')
        .update({ extraction_status: 'extracting' })
        .eq('id', manualId);

      // Trigger extraction
      const { data, error } = await supabase.functions.invoke('extract-manual-content', {
        body: { manualId }
      });

      if (error) throw error;
      return { ...data, machineId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['machine-manuals', data.machineId] });
      toast.success('Estrazione contenuti completata');
    },
    onError: (error) => {
      console.error('Extraction error:', error);
      toast.error('Errore nell\'estrazione dei contenuti');
    },
  });
}

export function getManualDownloadUrl(filePath: string): string {
  const { data } = supabase.storage
    .from('machine-manuals')
    .getPublicUrl(filePath);
  
  return data.publicUrl;
}

export async function getManualSignedUrl(filePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('machine-manuals')
    .createSignedUrl(filePath, 3600); // 1 hour expiry

  if (error) {
    console.error('Error getting signed URL:', error);
    return null;
  }
  
  return data.signedUrl;
}
