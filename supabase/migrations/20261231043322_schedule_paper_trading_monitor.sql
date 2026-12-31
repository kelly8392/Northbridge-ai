-- Scheduled, paper-only position monitoring.
-- Reuses the existing protected ingestion cron token; only its SHA-256 hash is stored here.
insert into public.cron_job_secrets(job_name, secret_hash)
select 'scheduled-paper-monitor', s.secret_hash
from public.cron_job_secrets s
where s.job_name = 'scheduled-ingestion'
  and not exists (
    select 1 from public.cron_job_secrets x
    where x.job_name = 'scheduled-paper-monitor'
  );

select cron.schedule(
  'northbridge-paper-monitor',
  '*/5 * * * *',
  $command$
    select net.http_post(
      url := 'https://mjvtlknqesdwcuhyqxte.supabase.co/functions/v1/scheduled-paper-monitor',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-northbridge-cron-secret',
          (select decrypted_secret
             from vault.decrypted_secrets
            where name = 'northbridge_ingestion_cron_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $command$
)
where not exists (
  select 1 from cron.job where jobname = 'northbridge-paper-monitor'
);
