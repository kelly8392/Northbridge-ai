create table if not exists public.market_calendar_sync_runs (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null,
  status text not null default 'offline' check (status in ('healthy','degraded','offline')),
  events_received integer not null default 0,
  events_upserted integer not null default 0,
  error_summary text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists market_calendar_sync_runs_provider_started_idx
  on public.market_calendar_sync_runs (provider_key, started_at desc);

alter table public.market_calendar_sync_runs enable row level security;
revoke all on table public.market_calendar_sync_runs from anon, authenticated;
grant all on table public.market_calendar_sync_runs to service_role;
