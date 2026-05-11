---
name: MIF Transfer Counter Snapshots
description: Snapshot baseline+current contatori per ogni trasferimento MIF nei 3 scenari, con lettura di chiusura collegata
type: feature
---
RPC `transfer_machine_v2` salva sempre snapshot before/after dei contatori in `machine_history.metadata.snapshot` e crea una `meter_readings` di chiusura linkata via `meter_readings.transfer_history_id`. Baseline reset: subentro=opt-in (default OFF, continuità fatturazione), termina_e_nuovo & solo_macchina=default ON (azzera initial_counter_bw/color al valore corrente). RPC `get_machine_transfer_snapshot(machine_id)` restituisce timeline. UI: `MachineTransferSnapshots` nel tab History di MIFDettaglio mostra baseline origine/al-trasferimento/destinazione + copie usate.
