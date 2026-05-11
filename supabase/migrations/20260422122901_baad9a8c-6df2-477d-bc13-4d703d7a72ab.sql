
ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS console_display TEXT,
  ADD COLUMN IF NOT EXISTS rfc_alerts JSONB,
  ADD COLUMN IF NOT EXISTS printer_status INTEGER,
  ADD COLUMN IF NOT EXISTS printer_error_state TEXT;

COMMENT ON COLUMN public.mps_device_cache.console_display IS 'LCD display panel buffer text (RFC 3805 OID .43.16.5.1.2)';
COMMENT ON COLUMN public.mps_device_cache.rfc_alerts IS 'Structured alerts from RFC 3805 alert table: [{index, severity, severity_label, description}]';
COMMENT ON COLUMN public.mps_device_cache.printer_status IS 'hrPrinterStatus: 1=other, 2=unknown, 3=idle, 4=printing, 5=warmup';
COMMENT ON COLUMN public.mps_device_cache.printer_error_state IS 'hrPrinterDetectedErrorState bit field';
