-- Thread bidirezionale Vendor <-> Backoffice sulle pratiche Dottore
-- Conserva storico cronologico di ogni messaggio.

CREATE TABLE IF NOT EXISTS public.dottore_pratiche_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pratica_id uuid NOT NULL REFERENCES public.dottore_pratiche(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  author_role text NOT NULL CHECK (author_role IN ('vendor','backoffice')),
  author_name text,
  body text NOT NULL CHECK (length(btrim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dottore_pratiche_messages_pratica
  ON public.dottore_pratiche_messages(pratica_id, created_at);

ALTER TABLE public.dottore_pratiche_messages ENABLE ROW LEVEL SECURITY;

-- SELECT: vendor della pratica oppure manager (admin / backoffice_dottore / responsabile_commerciale)
DROP POLICY IF EXISTS "select pratiche messages" ON public.dottore_pratiche_messages;
CREATE POLICY "select pratiche messages"
  ON public.dottore_pratiche_messages FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR EXISTS (
      SELECT 1 FROM public.dottore_pratiche p
      WHERE p.id = pratica_id AND p.vendor_id = auth.uid()
    )
  );

-- INSERT: vendor della pratica può inserire messaggi 'vendor'; manager può inserire 'backoffice'
DROP POLICY IF EXISTS "insert pratiche messages" ON public.dottore_pratiche_messages;
CREATE POLICY "insert pratiche messages"
  ON public.dottore_pratiche_messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      (
        author_role = 'backoffice'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'backoffice_dottore')
          OR public.has_role(auth.uid(), 'responsabile_commerciale')
        )
      )
      OR (
        author_role = 'vendor'
        AND EXISTS (
          SELECT 1 FROM public.dottore_pratiche p
          WHERE p.id = pratica_id AND p.vendor_id = auth.uid()
        )
      )
    )
  );

-- I messaggi sono immutabili: niente UPDATE / DELETE da parte degli utenti.
-- (assenza di policy UPDATE/DELETE = nessuno può modificare/cancellare con RLS attivo)

