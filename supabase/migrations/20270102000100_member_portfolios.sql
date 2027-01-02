create table if not exists public.member_portfolios (
 id uuid primary key default gen_random_uuid(),
 license_id uuid not null unique references public.licenses(id) on delete cascade,
 starting_capital numeric(20,2) not null check(starting_capital>0),
 currency text not null default 'USD' check(currency in ('USD','NGN','EUR','GBP')),
 allocations jsonb not null default '[]'::jsonb check(jsonb_typeof(allocations)='array'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.member_portfolios enable row level security;
revoke all on public.member_portfolios from anon,authenticated;
