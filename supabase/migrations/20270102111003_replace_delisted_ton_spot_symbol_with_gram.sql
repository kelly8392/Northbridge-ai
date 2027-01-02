-- Binance delisted TON spot pairs during its June 2026 rebrand and replaced them with GRAM.
-- Preserve the instrument UUID while correcting its current market symbol and provider mapping.
update public.market_instruments
set symbol = 'GRAMUSDT', base_asset = 'GRAM', updated_at = now()
where id = 'fbafae1f-e1df-4042-a4ab-77a4557e66a9'
  and symbol = 'TONUSDT';

insert into public.market_provider_symbols (instrument_id, source_id, provider_symbol)
select i.id, s.id, 'GRAMUSDT'
from public.market_instruments i
cross join public.market_data_sources s
where i.id = 'fbafae1f-e1df-4042-a4ab-77a4557e66a9'
  and i.symbol = 'GRAMUSDT'
  and s.id = '35df539a-7790-45a4-925f-bdd1602cf497'
  and s.source_key = 'binance-spot-public'
  and s.is_enabled = true
on conflict (instrument_id, source_id)
do update set provider_symbol = excluded.provider_symbol;
