-- Add GDELT headline provenance and ingestion audit.
alter table public.market_news
 add column if not exists provider_key text not null default 'admin',
 add column if not exists external_id text,
 add column if not exists source_language text,
 add column if not exists source_country text,
 add column if not exists provider_tone numeric,
 add column if not exists ingested_at timestamptz;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='market_news_provider_external_id_unique') then
  alter table public.market_news add constraint market_news_provider_external_id_unique unique(provider_key,external_id);
 end if;
end $$;
create table if not exists public.market_news_ingestion_runs(
 id uuid primary key default gen_random_uuid(),provider_key text not null,
 status text not null check(status in ('healthy','degraded','offline')),
 articles_received integer not null default 0,articles_inserted integer not null default 0,
 error_summary text,started_at timestamptz not null default now(),completed_at timestamptz
);
alter table public.market_news_ingestion_runs enable row level security;
revoke all on public.market_news_ingestion_runs from anon,authenticated;
