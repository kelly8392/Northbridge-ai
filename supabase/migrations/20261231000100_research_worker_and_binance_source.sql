-- Research worker retry/lease metadata and public Binance Spot BTCUSDT source.
-- This migration mirrors the schema change applied to the project during the
-- Research Authority worker rollout.

alter table public.research_records add column if not exists source_job_id uuid references public.research_jobs(id) on delete set null;
create unique index if not exists research_records_source_job_id_key on public.research_records(source_job_id) where source_job_id is not null;

alter table public.research_jobs
  add column if not exists attempt_count integer not null default 0,
  add column if not exists max_attempts integer not null default 4,
  add column if not exists priority integer not null default 0,
  add column if not exists next_attempt_at timestamptz not null default now(),
  add column if not exists locked_at timestamptz,
  add column if not exists locked_by text,
  add column if not exists last_error text,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname='research_jobs_attempt_count_check') then
    alter table public.research_jobs add constraint research_jobs_attempt_count_check
      check (attempt_count >= 0 and max_attempts between 1 and 10 and attempt_count <= max_attempts);
  end if;
end $$;

create index if not exists research_jobs_ready_idx
  on public.research_jobs (priority desc, next_attempt_at, created_at)
  where status in ('queued','running');

create or replace function public.claim_research_job(p_worker_id text)
returns setof public.research_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_job_id uuid;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  update public.research_jobs
  set status='failed',
      error_summary=coalesce(error_summary,'Worker lease expired after maximum attempts.'),
      last_error=coalesce(last_error,'Worker lease expired after maximum attempts.'),
      completed_at=now(), locked_at=null, locked_by=null, updated_at=now()
  where status='running' and locked_at < now() - interval '10 minutes' and attempt_count >= max_attempts;

  select id into v_job_id from public.research_jobs
  where attempt_count < max_attempts
    and ((status='queued' and next_attempt_at <= now())
      or (status='running' and locked_at < now() - interval '10 minutes'))
  order by priority desc, created_at asc
  for update skip locked limit 1;
  if v_job_id is null then return; end if;
  update public.research_jobs
  set status='running', attempt_count=attempt_count+1, locked_at=now(),
      locked_by=left(coalesce(nullif(trim(p_worker_id),''),'research-worker'),100),
      started_at=coalesce(started_at,now()), updated_at=now(), last_error=null
  where id=v_job_id;
  return query select * from public.research_jobs where id=v_job_id;
end;
$$;

revoke all on function public.claim_research_job(text) from public, anon, authenticated;
grant execute on function public.claim_research_job(text) to service_role;

insert into public.market_data_sources(source_key,display_name,is_enabled)
values ('binance-spot-public','Binance Spot public REST · BTCUSDT',true)
on conflict (source_key) do update set display_name=excluded.display_name,is_enabled=true;

insert into public.market_provider_symbols(instrument_id,source_id,provider_symbol)
select i.id,s.id,'BTCUSDT' from public.market_instruments i
cross join public.market_data_sources s
where i.symbol='BTCUSDT' and s.source_key='binance-spot-public'
on conflict (instrument_id,source_id) do update set provider_symbol=excluded.provider_symbol;

insert into public.market_feed_health(source_id,status)
select id,'not_configured' from public.market_data_sources where source_key='binance-spot-public'
on conflict (source_id) do nothing;
