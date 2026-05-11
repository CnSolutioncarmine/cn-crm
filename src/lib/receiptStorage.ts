import { supabase } from "@/integrations/supabase/client";

export async function uploadReceipt(
  employeeId: string,
  expenseItemId: string,
  file: File
): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${employeeId}/${expenseItemId}-${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('receipts')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Errore upload: ${uploadError.message}`);
  }

  return fileName;
}

export async function getReceiptUrl(filePath: string): Promise<string | null> {
  const { data } = await supabase.storage
    .from('receipts')
    .createSignedUrl(filePath, 3600); // 1 hour expiry

  return data?.signedUrl || null;
}

export async function deleteReceipt(filePath: string): Promise<void> {
  const { error } = await supabase.storage
    .from('receipts')
    .remove([filePath]);

  if (error) {
    throw new Error(`Errore eliminazione: ${error.message}`);
  }
}
