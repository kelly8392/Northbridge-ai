-- Course structure and per-device education progress.
alter table public.education_content
 add column if not exists course_id uuid references public.education_content(id) on delete cascade,
 add column if not exists lesson_order integer not null default 0,
 add column if not exists duration_minutes integer,
 add column if not exists learning_objectives jsonb not null default '[]'::jsonb;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='education_content_lesson_order_check') then alter table public.education_content add constraint education_content_lesson_order_check check(lesson_order>=0 and lesson_order<=10000); end if;
 if not exists(select 1 from pg_constraint where conname='education_content_duration_check') then alter table public.education_content add constraint education_content_duration_check check(duration_minutes is null or duration_minutes between 0 and 10000); end if;
 if not exists(select 1 from pg_constraint where conname='education_content_objectives_check') then alter table public.education_content add constraint education_content_objectives_check check(jsonb_typeof(learning_objectives)='array'); end if;
end $$;
create index if not exists education_content_course_order_idx on public.education_content(course_id,lesson_order) where course_id is not null;
create table if not exists public.education_progress(
 id uuid primary key default gen_random_uuid(),lesson_id uuid not null references public.education_content(id) on delete cascade,
 device_id uuid not null references public.license_devices(id) on delete cascade,
 status text not null default 'not_started' check(status in ('not_started','in_progress','completed')),
 progress_seconds integer not null default 0 check(progress_seconds>=0),completed_at timestamptz,
 updated_at timestamptz not null default now(),unique(lesson_id,device_id)
);
alter table public.education_progress enable row level security;
revoke all on public.education_progress from anon,authenticated;
