alter table public.market_economic_events
  add column if not exists is_cancelled boolean not null default false;
