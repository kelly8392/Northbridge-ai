create table if not exists public.research_methodologies (
  id text not null,
  version text not null,
  domain text not null check (domain in ('technical','fundamental','quantitative','market_intelligence','strategy','risk')),
  display_name text not null,
  description text not null default '',
  specification jsonb not null default '{}'::jsonb check (jsonb_typeof(specification) = 'object'),
  status text not null default 'draft' check (status in ('draft','validated','retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id, version)
);

create table if not exists public.research_records (
  id uuid primary key default gen_random_uuid(),
  domain text not null check (domain in ('technical','fundamental','quantitative','market_intelligence','strategy','risk')),
  status text not null default 'draft' check (status in ('draft','in_review','approved','published','rejected','invalidated')),
  subject_type text not null,
  subject_name text not null,
  symbol text,
  timeframe text,
  methodology_id text not null,
  methodology_version text not null,
  observed_at timestamptz not null,
  expires_at timestamptz,
  thesis text not null,
  evidence jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence) = 'array'),
  counter_evidence jsonb not null default '[]'::jsonb check (jsonb_typeof(counter_evidence) = 'array'),
  uncertainty text[] not null default '{}',
  limitations text[] not null default '{}',
  invalidation_conditions text[] not null default '{}',
  quality_label text not null check (quality_label in ('low','moderate','high')),
  quality_rationale text not null,
  review jsonb check (review is null or jsonb_typeof(review) = 'object'),
  created_by uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint research_records_methodology_fk
    foreign key (methodology_id, methodology_version)
    references public.research_methodologies(id, version)
);

create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.research_records(id) on delete cascade,
  source_key text not null,
  publisher text not null,
  url text,
  published_at timestamptz,
  retrieved_at timestamptz not null,
  dataset_version text,
  created_at timestamptz not null default now(),
  unique (record_id, source_key)
);

create table if not exists public.research_jobs (
  id uuid primary key default gen_random_uuid(),
  domain text not null check (domain in ('technical','fundamental','quantitative','market_intelligence','strategy','risk')),
  job_type text not null,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
  requested_by uuid,
  input jsonb not null default '{}'::jsonb check (jsonb_typeof(input) = 'object'),
  output_record_id uuid references public.research_records(id) on delete set null,
  error_summary text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists research_records_domain_status_created_idx
  on public.research_records(domain, status, created_at desc);
create index if not exists research_records_symbol_observed_idx
  on public.research_records(symbol, observed_at desc) where symbol is not null;
create index if not exists research_sources_record_idx
  on public.research_sources(record_id);
create index if not exists research_jobs_status_created_idx
  on public.research_jobs(status, created_at);

alter table public.research_methodologies enable row level security;
alter table public.research_records enable row level security;
alter table public.research_sources enable row level security;
alter table public.research_jobs enable row level security;

revoke all on table public.research_methodologies, public.research_records, public.research_sources, public.research_jobs from anon, authenticated;
grant all on table public.research_methodologies, public.research_records, public.research_sources, public.research_jobs to service_role;

insert into public.research_methodologies (id, version, domain, display_name, description, specification, status)
values (
  'alchemist-msnr',
  'annotated-v1',
  'technical',
  'Alchemist / MSNR',
  'Analyst-annotated MSNR setup validation and historical testing. This version does not automatically detect proprietary structures from raw candles.',
  '{"automation":"analyst_annotated_only","minimum_tp1_reward_risk":2,"supports":["ocl","a_resistance","v_support","sbr","rbs","freshness","higher_timeframe_storyline","market_structure","confirmation"]}'::jsonb,
  'draft'
)
on conflict (id, version) do nothing;

comment on table public.research_methodologies is 'Versioned methodology registry for the central Northbridge Research authority.';
comment on table public.research_records is 'Source-aware, reviewed research outputs shared across Northbridge departments.';
comment on table public.research_sources is 'Source and dataset provenance attached to each research record.';
comment on table public.research_jobs is 'Queue and lifecycle records for asynchronous research tasks.';
