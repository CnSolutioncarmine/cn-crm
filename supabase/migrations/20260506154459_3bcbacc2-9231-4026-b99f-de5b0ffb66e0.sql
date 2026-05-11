ALTER TABLE public.copy_counter_groups ADD COLUMN IF NOT EXISTS page_format text NOT NULL DEFAULT 'a4';
ALTER TABLE public.copy_counter_groups DROP CONSTRAINT IF EXISTS copy_counter_groups_page_format_check;
ALTER TABLE public.copy_counter_groups ADD CONSTRAINT copy_counter_groups_page_format_check CHECK (page_format IN ('a4','a5'));

ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS default_page_format text NOT NULL DEFAULT 'a4';
ALTER TABLE public.contracts DROP CONSTRAINT IF EXISTS contracts_default_page_format_check;
ALTER TABLE public.contracts ADD CONSTRAINT contracts_default_page_format_check CHECK (default_page_format IN ('a4','a5'));