create table if not exists public.market_economic_events (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null,
  external_id text not null,
  title text not null,
  scheduled_at timestamptz not null,
  source_timezone text not null default 'UTC',
  country text not null,
  region text,
  currency text[] not null default '{}',
  event_type text not null default 'economic_release',
  importance text not null default 'unrated' check (importance in ('unrated','low','medium','high')),
  source_url text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider_key, external_id)
);

create index if not exists market_economic_events_scheduled_at_idx
  on public.market_economic_events (scheduled_at);
create index if not exists market_economic_events_country_scheduled_idx
  on public.market_economic_events (country, scheduled_at);

alter table public.market_economic_events enable row level security;
revoke all on table public.market_economic_events from anon, authenticated;
grant all on table public.market_economic_events to service_role;
