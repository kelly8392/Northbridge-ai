create index if not exists education_progress_device_id_idx
  on public.education_progress (device_id);

create index if not exists order_flow_sync_runs_snapshot_id_idx
  on public.order_flow_sync_runs (snapshot_id);

create index if not exists paper_positions_signal_id_idx
  on public.paper_positions (signal_id);
