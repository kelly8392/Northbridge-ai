create table if not exists public.market_instrument_feed_health (
  instrument_id uuid not null references public.market_instruments(id) on delete cascade,
  source_id uuid not null references public.market_data_sources(id) on delete cascade,
  status text not null default 'awaiting_data'
    check (status in ('healthy','market_closed','delayed','degraded','offline','awaiting_data')),
  last_quote_at timestamptz,
  quote_age_seconds integer,
  market_state text,
  last_success_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now(),
  primary key (instrument_id, source_id)
);

create index if not exists market_instrument_feed_health_source_status_idx
  on public.market_instrument_feed_health (source_id, status);
create index if not exists market_instrument_feed_health_instrument_updated_idx
  on public.market_instrument_feed_health (instrument_id, updated_at desc);

alter table public.market_instrument_feed_health enable row level security;
revoke all on table public.market_instrument_feed_health from anon, authenticated;
grant all on table public.market_instrument_feed_health to service_role;

update public.market_data_sources
set display_name = 'Biquote public MT5 indicative feed · validated registered instruments across supported markets'
where source_key = 'biquote-public-mt5';
