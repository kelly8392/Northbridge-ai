-- Auditable multi-agent Research job stages with retry-safe outputs.
create table if not exists public.research_agent_runs(
 id uuid primary key default gen_random_uuid(),job_id uuid not null references public.research_jobs(id) on delete cascade,
 agent_name text not null check(agent_name in ('evidence_extractor','adversarial_reviewer','research_synthesizer')),
 status text not null default 'queued' check(status in ('queued','running','completed','failed')),
 model text,input_hash text,output jsonb,error_summary text,started_at timestamptz,completed_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(job_id,agent_name)
);
create index if not exists research_agent_runs_job_idx on public.research_agent_runs(job_id,created_at);
alter table public.research_agent_runs enable row level security;
revoke all on public.research_agent_runs from anon,authenticated;
