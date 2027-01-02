alter table public.market_economic_events
  add column if not exists is_all_day boolean not null default false;
