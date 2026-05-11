-- Aggiornare i tipi MIME permessi nel bucket per supportare audio
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'image/jpeg', 
  'image/png', 
  'image/webp', 
  'image/heic',
  'audio/webm',
  'audio/mp4', 
  'audio/mpeg',
  'audio/ogg'
]
WHERE id = 'customer-chat-attachments';