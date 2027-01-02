create or replace function public.get_market_candle_window(p_source_ids uuid[],p_timeframes text[],p_limit_per_series integer default 48)
returns setof public.market_candles
language sql stable security definer set search_path=public,pg_temp
as $$
 with ranked as (
  select c.id,c.instrument_id,c.source_id,c.timeframe,c.candle_open,c.open,c.high,c.low,c.close,c.volume,c.is_final,c.ingested_at,
   row_number() over(partition by c.instrument_id,c.source_id,c.timeframe order by c.candle_open desc) as series_rank
  from public.market_candles c
  where c.source_id=any(coalesce(p_source_ids,'{}'::uuid[]))
   and c.timeframe=any(coalesce(p_timeframes,'{}'::text[]))
 )
 select id,instrument_id,source_id,timeframe,candle_open,open,high,low,close,volume,is_final,ingested_at
 from ranked
 where series_rank<=greatest(1,least(coalesce(p_limit_per_series,48),100))
 order by candle_open desc;
$$;
revoke all on function public.get_market_candle_window(uuid[],text[],integer) from public,anon,authenticated;
grant execute on function public.get_market_candle_window(uuid[],text[],integer) to service_role;
update public.market_data_sources set display_name='Binance Spot public REST · supported USDT crypto markets' where source_key='binance-spot-public';