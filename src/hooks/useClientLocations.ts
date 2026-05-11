import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Auto-geocode a location address using Mapbox
async function autoGeocodeLocation(locationId: string, address?: string, city?: string, province?: string, postalCode?: string) {
  if (!address && !city) return;

  // Get mapbox token from app_settings
  const { data: setting } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "mapbox_token")
    .maybeSingle();
  
  const mapboxToken = setting?.value;
  if (!mapboxToken) return;

  const parts = [address, postalCode, city, province, "Italy"].filter(Boolean).join(", ");
  const query = encodeURIComponent(parts);

  try {
    const response = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${mapboxToken}&country=IT&limit=1`
    );
    if (!response.ok) return;
    const data = await response.json();
    if (data.features && data.features.length > 0) {
      const [lon, lat] = data.features[0].center;
      await supabase
        .from("client_locations")
        .update({ latitude: lat, longitude: lon })
        .eq("id", locationId);
    }
  } catch (e) {
    console.warn("Auto-geocoding failed:", e);
  }
}

export type LocationType = "legale" | "operativa" | "magazzino" | "punto_vendita" | "altra";

export interface ClientLocation {
  id: string;
  client_id: string;
  location_code: string | null;
  location_name: string | null;
  location_type: LocationType | null;
  is_primary: boolean;
  is_billing_address: boolean;
  is_shipping_address: boolean;
  address: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  phone: string | null;
  phone2: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  latitude: number | null;
  longitude: number | null;
  delivery_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateClientLocationData {
  client_id: string;
  location_code?: string;
  location_name?: string;
  location_type?: LocationType;
  is_primary?: boolean;
  is_billing_address?: boolean;
  is_shipping_address?: boolean;
  address?: string;
  city?: string;
  province?: string;
  postal_code?: string;
  phone?: string;
  phone2?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  latitude?: number;
  longitude?: number;
  delivery_notes?: string;
}

/**
 * Syncs all client_locations → addresses for every portal user (customer_users) of the given client.
 * Deletes existing addresses and re-inserts from current locations.
 */
async function syncLocationsToAddresses(clientId: string) {
  try {
    // Get all portal users for this client
    const { data: customerUsers } = await supabase
      .from("customer_users")
      .select("user_id")
      .eq("client_id", clientId)
      .eq("is_active", true);

    if (!customerUsers || customerUsers.length === 0) return;

    // Get client company_name
    const { data: clientData } = await supabase
      .from("clients")
      .select("company_name")
      .eq("id", clientId)
      .maybeSingle();

    // Get all current locations
    const { data: locations } = await supabase
      .from("client_locations")
      .select("location_name, address, city, postal_code, province, phone, is_billing_address, is_shipping_address")
      .eq("client_id", clientId);

    for (const cu of customerUsers) {
      // Delete existing addresses for this user
      await supabase.from("addresses").delete().eq("user_id", cu.user_id);

      // Re-insert from current locations
      if (locations && locations.length > 0) {
        const addressRows = locations.map((loc: any) => ({
          user_id: cu.user_id,
          label: loc.location_name || "Sede",
          address: loc.address || "",
          city: loc.city || "",
          postal_code: loc.postal_code || "",
          province: loc.province || null,
          phone: loc.phone || null,
          country: "IT",
          is_default_shipping: loc.is_shipping_address || false,
          is_default_billing: loc.is_billing_address || false,
          company_name: clientData?.company_name || null,
        }));
        await supabase.from("addresses").insert(addressRows);
      }
    }
  } catch (err) {
    console.error("Sync locations → addresses failed:", err);
  }
}

export const useClientLocations = (clientId: string | null | undefined) => {
  return useQuery({
    queryKey: ["client-locations", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from("client_locations")
        .select("*")
        .eq("client_id", clientId)
        .order("is_primary", { ascending: false })
        .order("location_name", { ascending: true });

      if (error) throw error;
      return data as ClientLocation[];
    },
    enabled: !!clientId,
  });
};

export const useCreateClientLocation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (locationData: CreateClientLocationData) => {
      const { data, error } = await supabase
        .from("client_locations")
        .insert(locationData)
        .select()
        .single();

      if (error) throw error;
      
      // Auto-geocode if no coordinates provided
      if (!locationData.latitude && !locationData.longitude && (locationData.address || locationData.city)) {
        autoGeocodeLocation(data.id, locationData.address, locationData.city, locationData.province, locationData.postal_code)
          .catch(() => {});
      }

      // Sync to storefront addresses
      await syncLocationsToAddresses(locationData.client_id);
      return data as ClientLocation;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-locations", variables.client_id] });
      toast.success("Sede aggiunta con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta della sede");
      console.error(error);
    },
  });
};

export const useUpdateClientLocation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...locationData }: Partial<ClientLocation> & { id: string }) => {
      const { data, error } = await supabase
        .from("client_locations")
        .update(locationData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      // Re-geocode if address changed and no explicit coordinates provided
      const addressChanged = locationData.address !== undefined || locationData.city !== undefined || locationData.province !== undefined;
      if (addressChanged && !locationData.latitude && !locationData.longitude) {
        const addr = locationData.address ?? data.address;
        const city = locationData.city ?? data.city;
        const prov = locationData.province ?? data.province;
        const pc = locationData.postal_code ?? data.postal_code;
        autoGeocodeLocation(data.id, addr ?? undefined, city ?? undefined, prov ?? undefined, pc ?? undefined)
          .catch(() => {});
      }

      // Sync to storefront addresses
      await syncLocationsToAddresses(data.client_id);
      return data as ClientLocation;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["client-locations", data.client_id] });
      toast.success("Sede aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della sede");
      console.error(error);
    },
  });
};

export const useDeleteClientLocation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, clientId }: { id: string; clientId: string }) => {
      const { error } = await supabase
        .from("client_locations")
        .delete()
        .eq("id", id);
      if (error) throw error;
      // Sync to storefront addresses
      await syncLocationsToAddresses(clientId);
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ["client-locations", clientId] });
      toast.success("Sede eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della sede");
      console.error(error);
    },
  });
};
