-- Run authenticated owner-created research jobs from the protected queue.
-- The worker verifies requested_by against owner_admins before processing.
insert into public.cron_job_secrets(job_name, secret_hash)
select 'scheduled-research-worker', s.secret_hash
from public.cron_job_secrets s
where s.job_name = 'scheduled-ingestion'
  and not exists (
    select 1 from public.cron_job_secrets x
    where x.job_name = 'scheduled-research-worker'
  );

select cron.schedule(
  'northbridge-research-worker',
  '*/2 * * * *',
  $command$
    select net.http_post(
      url := 'https://mjvtlknqesdwcuhyqxte.supabase.co/functions/v1/process-research-jobs',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-northbridge-cron-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'northbridge_ingestion_cron_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $command$
)
where not exists (
  select 1 from cron.job where jobname = 'northbridge-research-worker'
);
