-- Rate-limit activation attempts without retaining raw IP addresses or activation codes.
create table if not exists public.activation_rate_limits (
  bucket_hash text primary key check (bucket_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 1),
  updated_at timestamptz not null default now()
);
create index if not exists activation_rate_limits_updated_idx
  on public.activation_rate_limits(updated_at);
alter table public.activation_rate_limits enable row level security;
revoke all on public.activation_rate_limits from anon, authenticated;
grant select, insert, update, delete on public.activation_rate_limits to service_role;

create or replace function public.consume_activation_attempt(
  p_bucket_hash text,
  p_max_attempts integer default 5,
  p_window_seconds integer default 900
) returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_attempts integer;
  v_window_started_at timestamptz;
begin
  if p_bucket_hash !~ '^[a-f0-9]{64}$' or p_max_attempts < 1 or p_max_attempts > 100
    or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'INVALID_RATE_LIMIT_ARGUMENTS';
  end if;

  insert into public.activation_rate_limits as current_bucket(bucket_hash, window_started_at, attempts, updated_at)
  values (p_bucket_hash, now(), 1, now())
  on conflict (bucket_hash) do update
    set window_started_at = case
          when current_bucket.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
          else current_bucket.window_started_at
        end,
        attempts = case
          when current_bucket.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
          else current_bucket.attempts + 1
        end,
        updated_at = now()
  returning current_bucket.attempts, current_bucket.window_started_at
  into v_attempts, v_window_started_at;

  return query select
    v_attempts <= p_max_attempts,
    greatest(0, ceil(extract(epoch from (v_window_started_at + make_interval(secs => p_window_seconds) - now())))::integer);
end;
$$;
revoke all on function public.consume_activation_attempt(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_activation_attempt(text, integer, integer) to service_role;
