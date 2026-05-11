
-- Add optional machine_id to copy_counter_groups for per-machine copy counters
ALTER TABLE public.copy_counter_groups
ADD COLUMN machine_id uuid REFERENCES public.contract_machines(id) ON DELETE SET NULL;

-- Index for fast lookup by machine
CREATE INDEX idx_copy_counter_groups_machine_id ON public.copy_counter_groups(machine_id);

-- Comment for clarity
COMMENT ON COLUMN public.copy_counter_groups.machine_id IS 'If set, this counter group applies only to this specific machine. If NULL, applies to all machines in the contract.';
