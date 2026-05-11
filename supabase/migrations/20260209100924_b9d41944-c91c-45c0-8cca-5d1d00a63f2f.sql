-- Add new asset-related columns to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS safety_datasheet_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS manual_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_logo_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS assets_last_sync TIMESTAMPTZ;

-- Add asset sync configuration to supplier_ftp_config
ALTER TABLE supplier_ftp_config ADD COLUMN IF NOT EXISTS assets_sync_days INTEGER DEFAULT 30;
ALTER TABLE supplier_ftp_config ADD COLUMN IF NOT EXISTS assets_sync_enabled BOOLEAN DEFAULT true;
ALTER TABLE supplier_ftp_config ADD COLUMN IF NOT EXISTS assets_sync_on_new_products BOOLEAN DEFAULT true;
ALTER TABLE supplier_ftp_config ADD COLUMN IF NOT EXISTS last_assets_sync TIMESTAMPTZ;

-- Add comment for documentation
COMMENT ON COLUMN products.safety_datasheet_url IS 'URL to safety data sheet PDF (SDB type from FTP)';
COMMENT ON COLUMN products.manual_url IS 'URL to manual/instructions PDF (BED type from FTP)';
COMMENT ON COLUMN products.video_url IS 'YouTube video URL from AssetVideo column';
COMMENT ON COLUMN products.brand_logo_url IS 'Brand logo URL (MLO type from FTP)';
COMMENT ON COLUMN products.assets_last_sync IS 'Timestamp of last asset synchronization';
COMMENT ON COLUMN supplier_ftp_config.assets_sync_days IS 'Frequency of asset sync in days (default 30)';
COMMENT ON COLUMN supplier_ftp_config.assets_sync_enabled IS 'Enable/disable automatic asset synchronization';
COMMENT ON COLUMN supplier_ftp_config.assets_sync_on_new_products IS 'Sync assets automatically when new products are added';