import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { uploadWithTus, uploadWithXhr } from './upload/useTusUpload';

export interface ExtractedImage {
  name: string;
  path: string;
  url: string;
  size: number;
  context?: string;
}

export interface ModelManualWithExtraction {
  id: string;
  model_id: string;
  company_id: string;
  manual_type: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  version: string | null;
  description: string | null;
  parsed_content: string | null;
  extracted_images: ExtractedImage[] | null;
  extraction_status: string | null;
  created_at: string;
  updated_at: string;
}

export function useModelManualsWithExtraction(modelId: string | undefined) {
  return useQuery({
    queryKey: ['model-manuals-extraction', modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from('model_manuals')
        .select('*')
        .eq('model_id', modelId)
        .order('manual_type')
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []).map(item => ({
        ...item,
        extracted_images: (item.extracted_images as unknown) as ExtractedImage[] | null
      })) as ModelManualWithExtraction[];
    },
    enabled: !!modelId,
  });
}

// Threshold for using TUS resumable upload (50MB)
const TUS_THRESHOLD = 50 * 1024 * 1024;

export function useUploadModelManual() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      modelId,
      companyId,
      file,
      manualType = 'user',
      version,
      description,
      onProgress
    }: {
      modelId: string;
      companyId: string;
      file: File;
      manualType?: string;
      version?: string;
      description?: string;
      onProgress?: (progress: number) => void;
    }) => {
      const fileName = `manuals/${modelId}/${Date.now()}-${file.name}`;
      const bucketName = 'model-documents';
      
      // Use TUS for large files (>50MB), XHR for smaller files
      const useTus = file.size > TUS_THRESHOLD;
      
      console.log(`Uploading ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB) using ${useTus ? 'TUS resumable' : 'XHR'}`);

      if (useTus) {
        await uploadWithTus({
          file,
          fileName,
          bucketName,
          onProgress
        });
      } else {
        await uploadWithXhr({
          file,
          fileName,
          bucketName,
          onProgress
        });
      }
      // Create record in database
      const { data, error } = await supabase
        .from('model_manuals')
        .insert({
          model_id: modelId,
          company_id: companyId,
          file_name: file.name,
          file_path: fileName,
          file_size: file.size,
          manual_type: manualType,
          version: version || null,
          description: description || null,
          extraction_status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;

      // Trigger automatic extraction for ZIP files
      if (file.name.toLowerCase().endsWith('.zip')) {
        // Extract ZIP to storage for fast serving
        supabase.functions.invoke('extract-zip-to-storage', {
          body: { manualId: data.id, manualType: 'model' }
        }).catch(err => console.error('ZIP extraction error:', err));
        
        // Also extract content for AI
        supabase.functions.invoke('extract-model-manual-content', {
          body: { manualId: data.id }
        }).catch(err => console.error('Content extraction error:', err));
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['model-manuals-extraction', variables.modelId] });
      queryClient.invalidateQueries({ queryKey: ['model-manuals', variables.modelId] });
      toast.success('Manuale caricato con successo. Estrazione contenuti in corso...');
    },
    onError: (error: Error) => {
      console.error('Upload error:', error);
      toast.error(`Errore nel caricamento: ${error.message}`);
    },
  });
}

export function useDeleteModelManualWithStorage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, filePath, modelId }: { id: string; filePath: string; modelId: string }) => {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('model-documents')
        .remove([filePath]);

      if (storageError) {
        console.warn('Storage delete error:', storageError);
      }

      // Delete from database
      const { error } = await supabase
        .from('model_manuals')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['model-manuals-extraction', data.modelId] });
      queryClient.invalidateQueries({ queryKey: ['model-manuals', data.modelId] });
      toast.success('Manuale eliminato');
    },
    onError: (error) => {
      console.error('Delete error:', error);
      toast.error('Errore nell\'eliminazione del manuale');
    },
  });
}

export function useUpdateModelManualContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, parsedContent }: { id: string; parsedContent: string }) => {
      const { data, error } = await supabase
        .from('model_manuals')
        .update({
          parsed_content: parsedContent,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['model-manuals-extraction', data.model_id] });
      toast.success('Contenuto salvato per analisi AI');
    },
  });
}

export function useExtractModelManualContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ manualId, modelId, forceReExtract = false }: { manualId: string; modelId: string; forceReExtract?: boolean }) => {
      // If force re-extract, first reset the parsed content
      if (forceReExtract) {
        const { error: resetError } = await supabase
          .from('model_manuals')
          .update({ 
            parsed_content: null,
            extracted_images: null,
            extraction_status: 'pending' 
          })
          .eq('id', manualId);
        
        if (resetError) {
          console.error('Reset error:', resetError);
          throw resetError;
        }
      }

      // Update status to extracting
      await supabase
        .from('model_manuals')
        .update({ extraction_status: 'extracting' })
        .eq('id', manualId);

      // Trigger extraction
      const { data, error } = await supabase.functions.invoke('extract-model-manual-content', {
        body: { manualId }
      });

      if (error) throw error;
      return { ...data, modelId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['model-manuals-extraction', data.modelId] });
      toast.success('Estrazione contenuti completata');
    },
    onError: (error) => {
      console.error('Extraction error:', error);
      toast.error('Errore nell\'estrazione dei contenuti');
    },
  });
}

export async function getModelManualSignedUrl(filePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('model-documents')
    .createSignedUrl(filePath, 3600); // 1 hour expiry

  if (error) {
    console.error('Error getting signed URL:', error);
    return null;
  }

  return data.signedUrl;
}
