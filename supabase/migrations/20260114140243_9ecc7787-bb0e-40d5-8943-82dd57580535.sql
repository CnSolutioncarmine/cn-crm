-- Add elevenlabs_api_key to app_settings
INSERT INTO public.app_settings (key, value, description)
VALUES ('elevenlabs_api_key', '', 'API key ElevenLabs per trascrizione vocale')
ON CONFLICT (key) DO NOTHING;