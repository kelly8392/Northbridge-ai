-- Distinguish provider-confirmed market closures and delayed quotes from feed failures.
alter table public.market_feed_health
  drop constraint if exists market_feed_health_status_check;

alter table public.market_feed_health
  add constraint market_feed_health_status_check
  check (status = any (array[
    'not_configured'::text,
    'healthy'::text,
    'degraded'::text,
    'offline'::text,
    'market_closed'::text,
    'delayed'::text
  ]));
