-- Enable scheduled, authenticated ingestion of public market and official institutional data.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.cron_job_secrets (
  job_name text primary key,
  secret_hash text not null check (secret_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.cron_job_secrets enable row level security;
revoke all on public.cron_job_secrets from anon, authenticated;
grant select on public.cron_job_secrets to service_role;

do $$
declare
  generated_token text;
begin
  generated_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.cron_job_secrets(job_name, secret_hash)
  values ('scheduled-ingestion', encode(extensions.digest(generated_token, 'sha256'), 'hex'));
  perform vault.create_secret(generated_token, 'northbridge_ingestion_cron_token', 'Private token used only by the scheduled Northbridge market ingestion job');
end;
$$;

select cron.schedule(
  'northbridge-scheduled-ingestion',
  '*/15 * * * *',
  $job$
    select net.http_post(
      url := 'https://mjvtlknqesdwcuhyqxte.supabase.co/functions/v1/scheduled-ingestion',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_FBYyFBJZcjtkQLyIXFQDFA_NgX97Ezt',
        'x-northbridge-cron-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'northbridge_ingestion_cron_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $job$
);

select cron.schedule(
  'northbridge-cron-history-cleanup',
  '0 3 * * *',
  $job$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $job$
);
