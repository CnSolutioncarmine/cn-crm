-- Rimuovo il trigger obsoleto che crea automaticamente ticket per ogni consegna.
-- Causava un errore "operator does not exist: uuid = text" perché confrontava
-- machines.company_id (uuid) con agent_supply_deliveries.company_id (text).
-- La logica di creazione ticket è già gestita dal form (campo auto_create_ticket)
-- tramite la RPC create_log_with_activity, quindi il trigger duplicava il lavoro.
DROP TRIGGER IF EXISTS trg_auto_create_delivery_ticket ON public.agent_supply_deliveries;
DROP FUNCTION IF EXISTS public.auto_create_delivery_ticket();