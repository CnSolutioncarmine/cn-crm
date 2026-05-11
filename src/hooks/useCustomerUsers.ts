import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CustomerUser {
  id: string;
  client_id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  is_primary_contact: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateCustomerUserData {
  client_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  is_primary_contact?: boolean;
  password: string;
}

export const useCustomerUsers = (clientId: string | null) => {
  return useQuery({
    queryKey: ["customer-users", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from("customer_users")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as CustomerUser[];
    },
    enabled: !!clientId,
  });
};

export const useCreateCustomerUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userData: CreateCustomerUserData) => {
      // Get the current admin session BEFORE creating the new user
      const { data: currentSession } = await supabase.auth.getSession();
      const adminSession = currentSession.session;

      if (!adminSession) {
        throw new Error("Sessione admin non trovata");
      }

      let userId: string;

      // Try to create the auth user (this changes the current session!)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: userData.email,
        password: userData.password,
        options: {
          data: {
            first_name: userData.first_name,
            last_name: userData.last_name,
            user_type: "customer",
          },
        },
      });

      if (authError) {
        // If user already exists in auth, look up their ID to link as customer_user
        if (authError.message?.includes("already registered") || (authError as any).code === "user_already_exists") {
          // Restore admin session first
          await supabase.auth.setSession({
            access_token: adminSession.access_token,
            refresh_token: adminSession.refresh_token,
          });

          // Look up existing user by email via edge function or profiles table
          const { data: existingProfile, error: profileError } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("email", userData.email)
            .maybeSingle();

          if (profileError || !existingProfile) {
            throw new Error("Utente auth esistente ma profilo non trovato. Contattare l'amministratore.");
          }

          // Check if customer_users record already exists
          const { data: existingCu } = await supabase
            .from("customer_users")
            .select("id")
            .eq("user_id", existingProfile.user_id)
            .eq("client_id", userData.client_id)
            .maybeSingle();

          if (existingCu) {
            throw new Error("Questo utente è già collegato a questo cliente");
          }

          userId = existingProfile.user_id;
        } else {
          throw authError;
        }
      } else {
        if (!authData.user) throw new Error("Errore nella creazione dell'utente");
        userId = authData.user.id;
      }

      // Restore the admin session immediately
      await supabase.auth.setSession({
        access_token: adminSession.access_token,
        refresh_token: adminSession.refresh_token,
      });

      // Fetch client data for storefront sync
      const { data: clientData } = await supabase
        .from("clients")
        .select("vat_number, company_name, fiscal_code, pec, sdi, phone")
        .eq("id", userData.client_id)
        .maybeSingle();

      // Get primary location for provincia
      const { data: primaryLocation } = await supabase
        .from("client_locations")
        .select("province")
        .eq("client_id", userData.client_id)
        .eq("is_primary", true)
        .maybeSingle();

      // Update profile with all client data for storefront matching
      if (clientData) {
        await supabase
          .from("profiles")
          .update({
            vat_number: clientData.vat_number || null,
            company_name: clientData.company_name || null,
            fiscal_code: clientData.fiscal_code || null,
            pec: clientData.pec || null,
            sdi: clientData.sdi || null,
            phone: clientData.phone || userData.phone || null,
            provincia: primaryLocation?.province || null,
          })
          .eq("user_id", userId);
      }

      // Sync client_locations → addresses for storefront
      const { data: locations } = await supabase
        .from("client_locations")
        .select("location_name, address, city, postal_code, province, phone, is_primary, is_billing_address, is_shipping_address")
        .eq("client_id", userData.client_id);

      if (locations && locations.length > 0) {
        const addressRows = locations.map((loc: any) => ({
          user_id: userId,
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

      // Now create the customer_users record with admin privileges
      const { data, error } = await supabase
        .from("customer_users")
        .insert({
          client_id: userData.client_id,
          user_id: userId,
          first_name: userData.first_name,
          last_name: userData.last_name,
          email: userData.email,
          phone: userData.phone || null,
          is_primary_contact: userData.is_primary_contact || false,
        })
        .select()
        .single();

      if (error) throw error;
      return data as CustomerUser;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["customer-users", variables.client_id],
      });
      toast.success("Utente cliente creato con successo");
    },
    onError: (error: Error) => {
      if (error.message.includes("già collegato")) {
        toast.error("Questo utente è già collegato a questo cliente");
      } else if (error.message.includes("profilo non trovato")) {
        toast.error("Utente esistente ma profilo non trovato. Contattare l'amministratore.");
      } else if (error.message.includes("already registered")) {
        toast.error("Email già registrata");
      } else {
        toast.error("Errore nella creazione dell'utente");
      }
      console.error(error);
    },
  });
};

export const useUpdateCustomerUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...userData }: Partial<CustomerUser> & { id: string }) => {
      const { data, error } = await supabase
        .from("customer_users")
        .update(userData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as CustomerUser;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["customer-users", data.client_id] });
      toast.success("Utente aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento dell'utente");
      console.error(error);
    },
  });
};

export const useDeleteCustomerUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("customer_users")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-users"] });
      toast.success("Utente eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione dell'utente");
      console.error(error);
    },
  });
};
