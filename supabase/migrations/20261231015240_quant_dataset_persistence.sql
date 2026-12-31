-- Persistent, licence-scoped historical datasets for Quant Lab.
create table if not exists public.quant_datasets (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.license_devices(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  symbol text not null check (char_length(symbol) between 1 and 32),
  timeframe text not null check (char_length(timeframe) between 1 and 16),
  source_label text not null default 'user_csv' check (source_label in ('user_csv','provider_import')),
  candle_count integer not null check (candle_count between 2 and 20000),
  start_time timestamptz not null,
  end_time timestamptz not null,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists quant_datasets_device_created_idx
  on public.quant_datasets(device_id, created_at desc);

create table if not exists public.quant_dataset_chunks (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.quant_datasets(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  candles jsonb not null check (jsonb_typeof(candles) = 'array' and jsonb_array_length(candles) between 1 and 250),
  created_at timestamptz not null default now(),
  unique(dataset_id, chunk_index)
);
create index if not exists quant_dataset_chunks_dataset_idx
  on public.quant_dataset_chunks(dataset_id, chunk_index);

alter table public.quant_datasets enable row level security;
alter table public.quant_dataset_chunks enable row level security;
revoke all on public.quant_datasets from anon, authenticated;
revoke all on public.quant_dataset_chunks from anon, authenticated;
grant select, insert, update, delete on public.quant_datasets to service_role;
grant select, insert, update, delete on public.quant_dataset_chunks to service_role;
