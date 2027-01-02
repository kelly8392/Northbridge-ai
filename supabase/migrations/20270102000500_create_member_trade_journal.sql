create table if not exists public.member_trade_journal (
 id uuid primary key default gen_random_uuid(),
 device_id uuid not null references public.license_devices(id) on delete cascade,
 symbol text not null check (symbol ~ '^[A-Z0-9._/-]{2,24}$'),
 direction text not null check (direction in ('buy','sell')),
 timeframe text, strategy text,
 entry_price numeric(24,10) not null check (entry_price > 0),
 exit_price numeric(24,10) check (exit_price is null or exit_price > 0),
 stop_loss numeric(24,10) check (stop_loss is null or stop_loss > 0),
 take_profit numeric(24,10) check (take_profit is null or take_profit > 0),
 quantity numeric(24,10) not null check (quantity > 0),
 fees numeric(24,10) not null default 0 check (fees >= 0),
 pnl numeric(24,10) generated always as (case when exit_price is null then null when direction='buy' then ((exit_price-entry_price)*quantity)-fees else ((entry_price-exit_price)*quantity)-fees end) stored,
 risk_amount numeric(24,10) generated always as (case when stop_loss is null then null else abs(entry_price-stop_loss)*quantity end) stored,
 r_multiple numeric(24,10) generated always as (case when exit_price is null or stop_loss is null or abs(entry_price-stop_loss)*quantity=0 then null when direction='buy' then (((exit_price-entry_price)*quantity)-fees)/(abs(entry_price-stop_loss)*quantity) else (((entry_price-exit_price)*quantity)-fees)/(abs(entry_price-stop_loss)*quantity) end) stored,
 opened_at timestamptz not null default now(), closed_at timestamptz,
 setup_notes text not null default '', execution_notes text not null default '', lesson_learned text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint member_trade_journal_exit_time_check check ((exit_price is null and closed_at is null) or (exit_price is not null and closed_at is not null))
);
create index if not exists member_trade_journal_device_opened_idx on public.member_trade_journal(device_id,opened_at desc);
alter table public.member_trade_journal enable row level security;
revoke all on public.member_trade_journal from anon,authenticated;
grant all on public.member_trade_journal to service_role;