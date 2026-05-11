-- Increase file size limit for model-documents bucket to 2GB
UPDATE storage.buckets 
SET file_size_limit = 2147483648  -- 2GB in bytes
WHERE id = 'model-documents';