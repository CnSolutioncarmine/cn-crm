-- Add sender email to app_settings for configurable email
INSERT INTO app_settings (key, value, description)
VALUES ('signature_sender_email', 'no-reply@cnsolution.it', 'Indirizzo email mittente per richieste di firma digitale')
ON CONFLICT (key) DO UPDATE SET value = 'no-reply@cnsolution.it', updated_at = now();

INSERT INTO app_settings (key, value, description)
VALUES ('signature_sender_name', 'CN Solution - Firma Contratti', 'Nome mittente per richieste di firma digitale')
ON CONFLICT (key) DO UPDATE SET value = 'CN Solution - Firma Contratti', updated_at = now();

-- Add document_hash column to contract_signatures for legal compliance
ALTER TABLE contract_signatures ADD COLUMN IF NOT EXISTS document_hash TEXT;

-- Add consent tracking for legal compliance
ALTER TABLE contract_signatures ADD COLUMN IF NOT EXISTS consent_accepted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE contract_signatures ADD COLUMN IF NOT EXISTS consent_text TEXT;

-- Add signature_activity_log improvements for audit trail
ALTER TABLE signature_activity_log ADD COLUMN IF NOT EXISTS document_hash TEXT;
ALTER TABLE signature_activity_log ADD COLUMN IF NOT EXISTS otp_channel TEXT;
ALTER TABLE signature_activity_log ADD COLUMN IF NOT EXISTS device_fingerprint TEXT;