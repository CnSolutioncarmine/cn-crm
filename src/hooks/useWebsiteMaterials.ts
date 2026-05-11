import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface BrandColor {
  name: string;
  hex: string;
}

export interface EmailAddress {
  address: string;
  type: "principale" | "info" | "supporto" | "altro";
}

export interface MediaFile {
  name: string;
  url: string;
  type: string;
  size?: number;
  uploaded_at?: string;
}

export interface SocialNetworks {
  facebook?: string;
  instagram?: string;
  linkedin?: string;
  twitter?: string;
  youtube?: string;
  tiktok?: string;
}

export interface WebsiteMaterials {
  id: string;
  project_id: string;
  client_id: string;
  
  // Branding
  logo_url: string | null;
  brand_guidelines_url: string | null;
  brand_colors: BrandColor[];
  preferred_fonts: string[] | null;
  
  // Content
  content_home: string | null;
  content_about: string | null;
  content_services: string | null;
  content_contacts: string | null;
  content_files: MediaFile[];
  
  // Technical
  domain: string | null;
  has_hosting: boolean;
  hosting_provider: string | null;
  email_addresses: EmailAddress[];
  email_provider: string | null;
  
  // Credentials (sensitive)
  hosting_credentials: Record<string, string> | null;
  domain_credentials: Record<string, string> | null;
  cms_credentials: Record<string, string> | null;
  
  // Company info
  company_address: string | null;
  company_phone: string | null;
  company_email: string | null;
  social_networks: SocialNetworks;
  google_maps_link: string | null;
  vat_number: string | null;
  
  // Media
  media_images: MediaFile[];
  media_videos: MediaFile[];
  marketing_materials: MediaFile[];
  
  // Tracking
  completion_sections: Record<string, boolean>;
  last_updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export const useWebsiteMaterials = (projectId: string | null) => {
  return useQuery({
    queryKey: ["website-materials", projectId],
    queryFn: async () => {
      if (!projectId) return null;

      const { data, error } = await supabase
        .from("website_materials")
        .select("*")
        .eq("project_id", projectId)
        .single();

      if (error) {
        if (error.code === "PGRST116") return null; // No rows found
        throw error;
      }
      return data as unknown as WebsiteMaterials;
    },
    enabled: !!projectId,
  });
};

export const useCustomerWebsiteMaterials = (clientId: string | null) => {
  return useQuery({
    queryKey: ["customer-website-materials", clientId],
    queryFn: async () => {
      if (!clientId) return [];

      const { data, error } = await supabase
        .from("website_materials")
        .select(`
          *,
          website_projects!inner (
            id,
            project_name,
            status
          )
        `)
        .eq("client_id", clientId);

      if (error) throw error;
      return data as unknown as (WebsiteMaterials & { website_projects: { id: string; project_name: string; status: string } })[];
    },
    enabled: !!clientId,
  });
};

export const useUpdateWebsiteMaterials = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, projectId, ...data }: Partial<WebsiteMaterials> & { id: string; projectId: string }) => {
      const { data: session } = await supabase.auth.getSession();
      
      // Calculate completion percentage
      const sections: Record<string, boolean> = {};
      
      // Check branding completion
      sections.branding = !!(data.logo_url || data.brand_colors?.length);
      
      // Check content completion
      sections.content = !!(data.content_home || data.content_about || data.content_services);
      
      // Check technical completion
      sections.technical = !!(data.domain || data.email_addresses?.length);
      
      // Check company completion
      sections.company = !!(data.company_address || data.company_phone || data.company_email);
      
      // Check media completion
      sections.media = !!(data.media_images?.length || data.media_videos?.length);
      
      const completedSections = Object.values(sections).filter(Boolean).length;
      const totalSections = Object.keys(sections).length;
      const completionPercent = Math.round((completedSections / totalSections) * 100);

      // Prepare update data with proper JSON casting
      const updateData: Record<string, unknown> = {
        ...data,
        completion_sections: sections,
        last_updated_by: session.session?.user?.id,
      };

      const { data: result, error } = await supabase
        .from("website_materials")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      // Update project completion percentage
      await supabase
        .from("website_projects")
        .update({
          materials_completion_percent: completionPercent,
          last_material_update: new Date().toISOString(),
        })
        .eq("id", projectId);

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["website-materials", variables.projectId] });
      queryClient.invalidateQueries({ queryKey: ["customer-website-materials"] });
      queryClient.invalidateQueries({ queryKey: ["website-projects"] });
      queryClient.invalidateQueries({ queryKey: ["website-project", variables.projectId] });
      toast.success("Materiali salvati");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio");
      console.error(error);
    },
  });
};

export const useUploadMaterialFile = () => {
  return useMutation({
    mutationFn: async ({ 
      file, 
      projectId, 
      folder 
    }: { 
      file: File; 
      projectId: string; 
      folder: "logo" | "guidelines" | "images" | "videos" | "content" | "marketing" 
    }) => {
      const fileExt = file.name.split(".").pop();
      const fileName = `${projectId}/${folder}/${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from("website-materials")
        .upload(fileName, file);

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from("website-materials")
        .getPublicUrl(data.path);

      return {
        url: publicUrl,
        name: file.name,
        type: file.type,
        size: file.size,
        uploaded_at: new Date().toISOString(),
      };
    },
    onError: (error) => {
      toast.error("Errore nel caricamento del file");
      console.error(error);
    },
  });
};
