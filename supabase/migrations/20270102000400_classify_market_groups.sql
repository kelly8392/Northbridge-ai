-- Split the catalogue into the user-facing market groups while preserving asset_class for existing trading logic.
alter table public.market_instruments add column if not exists market_group text;
update public.market_instruments
set market_group = case
  when asset_class = 'forex' then 'forex'
  when asset_class = 'crypto' then 'crypto'
  when asset_class = 'index' then 'indices'
  when asset_class = 'stock' then 'stocks'
  when symbol in ('XAUUSD','XAGUSD','XAUEUR','XPTUSD','XPDUSD') then 'precious_metals'
  when asset_class = 'commodity' then 'energy_commodities'
  else 'other'
end;
alter table public.market_instruments alter column market_group set default 'other';
alter table public.market_instruments alter column market_group set not null;
alter table public.market_instruments drop constraint if exists market_instruments_market_group_check;
alter table public.market_instruments add constraint market_instruments_market_group_check
check (market_group = any (array['forex','crypto','precious_metals','indices','stocks','energy_commodities','other']));
