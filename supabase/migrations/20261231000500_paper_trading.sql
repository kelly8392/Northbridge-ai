-- Private per-device paper accounts and server-side risk controls.
create table if not exists public.paper_accounts(id uuid primary key default gen_random_uuid(),device_id uuid not null unique references public.license_devices(id) on delete cascade,currency text not null default 'USD',starting_balance numeric(20,8) not null default 10000 check(starting_balance>0),balance numeric(20,8) not null default 10000 check(balance>=0),max_risk_percent numeric(6,3) not null default 2 check(max_risk_percent between 0.1 and 2),max_total_risk_percent numeric(6,3) not null default 5 check(max_total_risk_percent between 0.1 and 10),status text not null default 'active' check(status in ('active','disabled')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.paper_positions(id uuid primary key default gen_random_uuid(),account_id uuid not null references public.paper_accounts(id) on delete cascade,signal_id uuid not null references public.market_signals(id) on delete restrict,symbol text not null,market_type text not null default 'spot' check(market_type in ('spot','perpetual','futures')),venue text not null,direction text not null check(direction in ('buy','sell')),entry_price numeric(30,12) not null check(entry_price>0),stop_loss numeric(30,12) not null check(stop_loss>0),take_profit_1 numeric(30,12) not null check(take_profit_1>0),take_profit_2 numeric(30,12),quantity numeric(30,12) not null check(quantity>0),risk_amount numeric(20,8) not null check(risk_amount>0),entry_observed_at timestamptz not null,status text not null default 'open' check(status in ('open','closed','cancelled')),opened_at timestamptz not null default now(),closed_at timestamptz,exit_price numeric(30,12),realized_pnl numeric(20,8),exit_reason text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(account_id,signal_id));
create index if not exists paper_positions_account_status_idx on public.paper_positions(account_id,status,opened_at desc);
alter table public.paper_accounts enable row level security;alter table public.paper_positions enable row level security;
revoke all on public.paper_accounts from anon,authenticated;revoke all on public.paper_positions from anon,authenticated;
create or replace function public.open_paper_position(p_account_id uuid,p_signal_id uuid,p_entry_price numeric,p_risk_percent numeric,p_venue text,p_market_type text,p_observed_at timestamptz) returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare a public.paper_accounts%rowtype;s public.market_signals%rowtype;openrisk numeric;risk numeric;qty numeric;rr numeric;pos public.paper_positions%rowtype;
begin
 select * into a from public.paper_accounts where id=p_account_id for update;
 if not found or a.status<>'active' then raise exception 'Paper account is not active';end if;
 if p_risk_percent<0.1 or p_risk_percent>a.max_risk_percent then raise exception 'Risk percent exceeds account limit';end if;
 select * into s from public.market_signals where id=p_signal_id for update;
 if not found or s.status<>'active' then raise exception 'Signal is not active';end if;
 if s.valid_until is not null and s.valid_until<=now() then raise exception 'Signal has expired';end if;
 if s.symbol<>'BTCUSDT' or p_market_type<>'spot' or p_venue<>'binance' then raise exception 'Only Binance BTCUSDT Spot is supported';end if;
 if s.direction not in ('buy','sell') or s.entry_min is null or s.entry_max is null or s.stop_loss is null or s.take_profit_1 is null then raise exception 'Signal levels are incomplete';end if;
 if p_entry_price<s.entry_min or p_entry_price>s.entry_max then raise exception 'Current price is outside signal entry zone';end if;
 if s.direction='buy' then
  if s.stop_loss>=s.entry_min or s.take_profit_1<=s.entry_max then raise exception 'BUY signal levels invalid';end if;
  rr:=(s.take_profit_1-s.entry_max)/(s.entry_max-s.stop_loss);
 else
  if s.stop_loss<=s.entry_max or s.take_profit_1>=s.entry_min then raise exception 'SELL signal levels invalid';end if;
  rr:=(s.entry_min-s.take_profit_1)/(s.stop_loss-s.entry_min);
 end if;
 if rr<2 then raise exception 'TP1 risk/reward must be at least 1:2';end if;
 if exists(select 1 from public.paper_positions where account_id=p_account_id and signal_id=p_signal_id) then raise exception 'Signal already used in this paper account';end if;
 select coalesce(sum(risk_amount),0) into openrisk from public.paper_positions where account_id=p_account_id and status='open';
 risk:=a.balance*p_risk_percent/100;
 if openrisk+risk>a.balance*a.max_total_risk_percent/100 then raise exception 'Total open risk exceeds account limit';end if;
 qty:=risk/abs(p_entry_price-s.stop_loss);
 insert into public.paper_positions(account_id,signal_id,symbol,market_type,venue,direction,entry_price,stop_loss,take_profit_1,take_profit_2,quantity,risk_amount,entry_observed_at) values(p_account_id,p_signal_id,s.symbol,p_market_type,p_venue,s.direction,p_entry_price,s.stop_loss,s.take_profit_1,s.take_profit_2,qty,risk,p_observed_at) returning * into pos;
 return to_jsonb(pos);
end;$$;
revoke all on function public.open_paper_position(uuid,uuid,numeric,numeric,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.open_paper_position(uuid,uuid,numeric,numeric,text,text,timestamptz) to service_role;
create or replace function public.close_paper_position(p_account_id uuid,p_position_id uuid,p_exit_price numeric,p_reason text) returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare a public.paper_accounts%rowtype;p public.paper_positions%rowtype;pnl numeric;
begin
 select * into a from public.paper_accounts where id=p_account_id for update;if not found or a.status<>'active' then raise exception 'Paper account is not active';end if;
 select * into p from public.paper_positions where id=p_position_id and account_id=p_account_id for update;if not found or p.status<>'open' then raise exception 'Open paper position not found';end if;
 if p_exit_price<=0 then raise exception 'Exit price must be positive';end if;
 pnl:=case when p.direction='buy' then (p_exit_price-p.entry_price)*p.quantity else (p.entry_price-p_exit_price)*p.quantity end;
 update public.paper_positions set status='closed',closed_at=now(),exit_price=p_exit_price,realized_pnl=pnl,exit_reason=left(coalesce(p_reason,'manual'),120),updated_at=now() where id=p.id returning * into p;
 update public.paper_accounts set balance=balance+pnl,updated_at=now() where id=p_account_id returning * into a;
 return jsonb_build_object('position',to_jsonb(p),'account',to_jsonb(a));
end;$$;
revoke all on function public.close_paper_position(uuid,uuid,numeric,text) from public,anon,authenticated;
grant execute on function public.close_paper_position(uuid,uuid,numeric,text) to service_role;
