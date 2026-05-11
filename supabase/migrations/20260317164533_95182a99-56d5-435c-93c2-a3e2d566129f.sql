ALTER TABLE public.ticket_closure
DROP CONSTRAINT IF EXISTS ticket_closure_resolution_type_check;

ALTER TABLE public.ticket_closure
ADD CONSTRAINT ticket_closure_resolution_type_check
CHECK (
  resolution_type = ANY (
    ARRAY[
      'fixed'::text,
      'replaced_part'::text,
      'replaced_machine'::text,
      'installation'::text,
      'not_reproducible'::text,
      'user_error'::text,
      'deferred'::text,
      'external'::text
    ]
  )
);