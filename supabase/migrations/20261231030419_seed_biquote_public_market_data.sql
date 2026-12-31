insert into public.market_data_sources(source_key,display_name,is_enabled)
values ('biquote-public-mt5','Biquote public MT5 market data · XAUUSD/EURUSD/GBPUSD',true)
on conflict (source_key) do update set display_name=excluded.display_name,is_enabled=true;

insert into public.market_provider_symbols(instrument_id,source_id,provider_symbol)
select i.id,s.id,i.symbol
from public.market_instruments i
cross join public.market_data_sources s
where i.symbol in ('XAUUSD','EURUSD','GBPUSD')
  and s.source_key='biquote-public-mt5'
on conflict (instrument_id,source_id)
do update set provider_symbol=excluded.provider_symbol;