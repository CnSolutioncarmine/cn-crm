import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AuditLog {
  id: string;
  company_id: string | null;
  table_name: string;
  record_id: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  user_id: string | null;
  user_email: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AuditLogFilters {
  tableName?: string;
  action?: "INSERT" | "UPDATE" | "DELETE";
  userId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  searchQuery?: string;
  page?: number;
  limit?: number;
}

export const useAuditLogs = (
  tableName?: string,
  recordId?: string,
  limit: number = 50
) => {
  return useQuery({
    queryKey: ["audit_logs", tableName, recordId, limit],
    queryFn: async () => {
      let query = supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (tableName) {
        query = query.eq("table_name", tableName);
      }

      if (recordId) {
        query = query.eq("record_id", recordId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as AuditLog[];
    },
  });
};

export const useAuditLogsPaginated = (filters: AuditLogFilters) => {
  const { tableName, action, userId, dateFrom, dateTo, searchQuery, page = 1, limit = 50 } = filters;
  
  return useQuery({
    queryKey: ["audit_logs_paginated", tableName, action, userId, dateFrom, dateTo, searchQuery, page, limit],
    queryFn: async () => {
      let query = supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .range((page - 1) * limit, page * limit - 1);

      if (tableName) {
        query = query.eq("table_name", tableName);
      }

      if (action) {
        query = query.eq("action", action);
      }

      if (userId) {
        query = query.eq("user_id", userId);
      }

      if (dateFrom) {
        query = query.gte("created_at", dateFrom.toISOString());
      }

      if (dateTo) {
        const endOfDay = new Date(dateTo);
        endOfDay.setHours(23, 59, 59, 999);
        query = query.lte("created_at", endOfDay.toISOString());
      }

      if (searchQuery) {
        query = query.ilike("user_email", `%${searchQuery}%`);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as AuditLog[];
    },
  });
};

export const useClientAuditLogs = (clientId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "clients", clientId],
    queryFn: async () => {
      if (!clientId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "clients")
        .eq("record_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!clientId,
  });
};

export const useMachineAuditLogs = (machineId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "machines", machineId],
    queryFn: async () => {
      if (!machineId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "machines")
        .eq("record_id", machineId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!machineId,
  });
};

export const useContractAuditLogs = (contractId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "contracts", contractId],
    queryFn: async () => {
      if (!contractId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "contracts")
        .eq("record_id", contractId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!contractId,
  });
};

export const useInvoiceAuditLogs = (invoiceId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "invoices", invoiceId],
    queryFn: async () => {
      if (!invoiceId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "invoices")
        .eq("record_id", invoiceId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!invoiceId,
  });
};

export const useProductAuditLogs = (productId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "products", productId],
    queryFn: async () => {
      if (!productId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "products")
        .eq("record_id", productId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!productId,
  });
};

export const useEmployeeAuditLogs = (employeeId: string | null) => {
  return useQuery({
    queryKey: ["audit_logs", "employees", employeeId],
    queryFn: async () => {
      if (!employeeId) return [];

      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("table_name", "employees")
        .eq("record_id", employeeId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AuditLog[];
    },
    enabled: !!employeeId,
  });
};
