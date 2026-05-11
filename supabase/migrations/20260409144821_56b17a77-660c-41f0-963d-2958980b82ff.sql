
ALTER TABLE public.ticket_device_configs
ADD COLUMN scan_protocol TEXT DEFAULT NULL,
ADD COLUMN shared_folder_name TEXT DEFAULT NULL,
ADD COLUMN shared_folder_path TEXT DEFAULT NULL;
