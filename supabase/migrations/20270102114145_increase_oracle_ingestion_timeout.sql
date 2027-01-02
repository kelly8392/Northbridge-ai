select cron.schedule(
  'northbridge-oracle-market-data',
  '*/15 * * * *',
  $cron$
    select net.http_post(
      url := 'https://mjvtlknqesdwcuhyqxte.supabase.co/functions/v1/ingest-oracle-market-data',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-northbridge-cron-secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'northbridge_ingestion_cron_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cron$
);
