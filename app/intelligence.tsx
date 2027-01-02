import { useCallback, useEffect, useState } from "react";
import { Linking, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { Pressable, ScrollView, Text, TextInput, View } from "../lib/theme-ui";
import { useRouter } from "expo-router";
import { getMarketOverview, MarketOverview, MarketCandle } from "../lib/market";

function price(value: number | string) {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 });
}

type OclLevel={kind:"A-shaped resistance"|"V-shaped support";firstClose:number;secondOpen:number;time:string};
function findOclLevels(candles:MarketCandle[]):OclLevel[]{
 const rows=candles.slice(0,48).reverse(),levels:OclLevel[]=[];
 for(let i=1;i<rows.length;i++){
  const first=rows[i-1],second=rows[i],firstOpen=Number(first.open),firstClose=Number(first.close),secondOpen=Number(second.open),secondClose=Number(second.close);
  if(firstClose>firstOpen&&secondClose<secondOpen)levels.push({kind:"A-shaped resistance",firstClose,secondOpen,time:second.candle_open});
  else if(firstClose<firstOpen&&secondClose>secondOpen)levels.push({kind:"V-shaped support",firstClose,secondOpen,time:second.candle_open});
 }
 return levels.slice(-6);
}

function CandlestickChart({ candles }: { candles: MarketCandle[] }) {
  const rows = candles.slice(0, 48).reverse();
  if (!rows.length) return <Text style={s.note}>No validated candles for this instrument and timeframe yet.</Text>;
  const high = Math.max(...rows.map(c => Number(c.high)));
  const low = Math.min(...rows.map(c => Number(c.low)));
  const span = Math.max(high - low, Number.EPSILON);
  const height = 150;
  const oclLevels = findOclLevels(candles);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={s.chartPlot}>
        {rows.map((candle, index) => {
          const open = Number(candle.open), close = Number(candle.close);
          const top = ((high - Math.max(open, close)) / span) * height;
          const bodyHeight = Math.max(2, (Math.abs(close - open) / span) * height);
          const wickTop = ((high - Number(candle.high)) / span) * height;
          const wickHeight = Math.max(1, ((Number(candle.high) - Number(candle.low)) / span) * height);
          const rising = close >= open;
          return (
            <View key={candle.candle_open + index} style={s.candleColumn}>
              <View style={[s.candleWick, { top: wickTop, height: wickHeight, backgroundColor: rising ? "#2563EB" : "#64748B" }]} />
              <View style={[s.candleBody, { top, height: bodyHeight, backgroundColor: rising ? "#2563EB" : "#64748B" }]} />
            </View>
          );
        })}
        {oclLevels.flatMap((level,index)=>[
          <View key={"ocl-close-"+index} style={[s.oclLine,{top:7+((high-level.firstClose)/span)*height,width:rows.length*10,backgroundColor:"#7C3AED"}]}/>,
          <View key={"ocl-open-"+index} style={[s.oclLine,{top:7+((high-level.secondOpen)/span)*height,width:rows.length*10,backgroundColor:"#2563EB"}]}/>
        ])}
      </View>
    </ScrollView>
  );
}

export default function IntelligenceScreen() {
  const router = useRouter();
  const [data, setData] = useState<MarketOverview | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [selectedMarket, setSelectedMarket] = useState("all");
  const [marketSearch, setMarketSearch] = useState("");
  const [selectedInstrument, setSelectedInstrument] = useState("BTCUSDT");
  const [selectedTimeframe, setSelectedTimeframe] = useState("1h");

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const result = await getMarketOverview();
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Market intelligence is unavailable.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const marketCategories = Array.from(new Set((data?.instruments ?? []).map(item => (item.market_group ?? item.asset_class).toLowerCase()))).sort();
  const marketLabels: Record<string, string> = { forex: "Forex", crypto: "Crypto", precious_metals: "Precious Metals", energy_commodities: "Energy & Commodities", commodity: "Commodities", commodities: "Commodities", index: "Indices", indices: "Indices", stock: "Stocks", stocks: "Stocks", other: "Other" };
  const activeChartInstrument = (data?.instruments ?? []).find(item => item.symbol === selectedInstrument) ?? data?.instruments?.[0] ?? null;
  const activeChartCandles = activeChartInstrument?.chart_candles?.[selectedTimeframe] ?? [];
  const activeOclLevels = findOclLevels(activeChartCandles);

  const filteredInstruments = (data?.instruments ?? []).filter(item =>
    (selectedMarket === "all" || (item.market_group ?? item.asset_class).toLowerCase() === selectedMarket) &&
    (!marketSearch.trim() || item.symbol.toLowerCase().includes(marketSearch.trim().toLowerCase()) ||
      (item.base_asset ?? "").toLowerCase().includes(marketSearch.trim().toLowerCase()) ||
      (item.quote_asset ?? "").toLowerCase().includes(marketSearch.trim().toLowerCase()))
  );

  const providerMissingCount = (data?.instruments ?? []).filter(item => item.market_status === "provider_not_configured").length;
  const statusTitle = data?.data_status === "available"
    ? "MARKET DATA AVAILABLE FOR CONNECTED MARKETS"
    : data?.data_status === "awaiting_market_data"
      ? "PROVIDER ENABLED · WAITING FOR CANDLES"
      : "DATA PROVIDER NOT CONFIGURED";

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#2563EB" />}
    >
      <Pressable onPress={() => router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable>
      <Text style={s.eyebrow}>NORTHBRIDGE · MARKET INTELLIGENCE</Text>
      <Text style={s.title}>Market intelligence</Text>
      <Text style={s.sub}>A structured workspace for analysing market context before making a decision.</Text>

      <View style={s.status}>
        <Text style={s.statusTitle}>{statusTitle}</Text>
        <Text style={s.note}>
          {data?.data_status === "available"
            ? `Stored one-hour candles are available for connected markets. ${providerMissingCount} listed instruments still need a data provider. Every displayed price is tied to its source and timestamp.`
            : data?.data_status === "awaiting_market_data"
              ? "A data source is enabled, but no validated one-hour candles have reached the database yet."
              : "The secure data pipeline is ready. A market-data provider still needs to be configured before live prices can appear."}
        </Text>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>ORDER FLOW INTELLIGENCE · BINANCE SPOT</Text>
        {data?.order_flow ? <>
          <Text style={s.note}>Venue: {data.order_flow.venue} · {data.order_flow.symbol} · {data.order_flow.market_type.toUpperCase()}</Text>
          <View style={s.row}><Text style={s.meta}>BUY VOLUME</Text><Text style={s.price}>{price(data.order_flow.buy_volume)}</Text></View>
          <View style={s.row}><Text style={s.meta}>SELL VOLUME</Text><Text style={s.price}>{price(data.order_flow.sell_volume)}</Text></View>
          <View style={s.row}><Text style={s.meta}>DELTA</Text><Text style={s.price}>{price(data.order_flow.delta)}</Text></View>
          <View style={s.row}><Text style={s.meta}>CUMULATIVE DELTA · WINDOW</Text><Text style={s.price}>{price(data.order_flow.cumulative_delta)}</Text></View>
          <Text style={s.note}>Trades analysed: {data.order_flow.trade_count} · Bid/ask: {data.order_flow.best_bid===null?"—":price(data.order_flow.best_bid)} / {data.order_flow.best_ask===null?"—":price(data.order_flow.best_ask)} · Spread: {data.order_flow.spread===null?"—":price(data.order_flow.spread)}</Text>
          <Text style={s.meta}>Snapshot: {data.order_flow.observed_at ? new Date(data.order_flow.observed_at).toLocaleString() : "Not available"} · Exchange aggregated trades; buyer-maker flag used as aggressor-side proxy.</Text>
          <Text style={s.meta}>DEPTH IMBALANCE · {(data.order_flow.depth_imbalance===null?"—":(data.order_flow.depth_imbalance*100).toFixed(1)+"%")}</Text>
          <Text style={s.meta}>PRICE FOOTPRINT · $10 BUCKETS</Text>
          {data.order_flow.price_footprint.slice(0,5).map(level=><View key={level.price} style={s.row}><Text style={s.meta}>{price(level.price)}</Text><Text style={s.meta}>Buy {price(level.buy_volume)} · Sell {price(level.sell_volume)} · Δ {price(level.delta)}</Text></View>)}
        </> : <Text style={s.note}>Awaiting the first venue-specific order-flow sync. No global Forex or Gold order book is implied.</Text>}
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>ORDER FLOW INTELLIGENCE · BINANCE USD-M PERPETUAL</Text>
        {data?.order_flow_perpetual ? <>
          <Text style={s.note}>Venue: {data.order_flow_perpetual.venue} · {data.order_flow_perpetual.symbol} · USD-M perpetual contract</Text>
          <View style={s.row}><Text style={s.meta}>BUY VOLUME</Text><Text style={s.price}>{price(data.order_flow_perpetual.buy_volume)}</Text></View>
          <View style={s.row}><Text style={s.meta}>SELL VOLUME</Text><Text style={s.price}>{price(data.order_flow_perpetual.sell_volume)}</Text></View>
          <View style={s.row}><Text style={s.meta}>DELTA</Text><Text style={s.price}>{price(data.order_flow_perpetual.delta)}</Text></View>
          <View style={s.row}><Text style={s.meta}>CUMULATIVE DELTA · WINDOW</Text><Text style={s.price}>{price(data.order_flow_perpetual.cumulative_delta)}</Text></View>
          <Text style={s.note}>Trades analysed: {data.order_flow_perpetual.trade_count} · Bid/ask: {data.order_flow_perpetual.best_bid===null?"—":price(data.order_flow_perpetual.best_bid)} / {data.order_flow_perpetual.best_ask===null?"—":price(data.order_flow_perpetual.best_ask)}</Text>
          <Text style={s.meta}>Snapshot: {data.order_flow_perpetual.observed_at ? new Date(data.order_flow_perpetual.observed_at).toLocaleString() : "Not available"} · Aggressor-side proxy from Binance aggregate trades.</Text>
          <Text style={s.meta}>This is Binance USD-M perpetual activity only. It is not consolidated market flow; funding, liquidation and cross-exchange positioning are not included.</Text>
        </> : <Text style={s.note}>No Binance BTCUSDT USD-M perpetual sync has been recorded. Run the owner-controlled Order Flow sync with market_type set to perpetual.</Text>}
      </View>
      <View style={s.row}>
        <Text style={s.section}>MARKET EXPLORER</Text>
        <Text style={s.count}>{filteredInstruments.length} OF {data?.instruments.length ?? 0}</Text>
      </View>
      <View style={s.marketPicker}>
        <Text style={s.pickerLabel}>CHOOSE A MARKET</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.marketTabs}>
          <Pressable onPress={() => setSelectedMarket("all")} style={[s.marketTab, selectedMarket === "all" && s.marketTabActive]}>
            <Text style={[s.marketTabText, selectedMarket === "all" && s.marketTabTextActive]}>All markets</Text>
          </Pressable>
          {marketCategories.map(category => (
            <Pressable key={category} onPress={() => setSelectedMarket(category)} style={[s.marketTab, selectedMarket === category && s.marketTabActive]}>
              <Text style={[s.marketTabText, selectedMarket === category && s.marketTabTextActive]}>{marketLabels[category] ?? category}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <TextInput value={marketSearch} onChangeText={setMarketSearch} placeholder="Search symbol (e.g. BTCUSDT, XAUUSD)" placeholderTextColor="#94A3B8" autoCapitalize="characters" style={s.marketSearch} />
        <Text style={s.marketHint}>Only registered instruments are shown with their actual feed status. More symbols appear as data providers are connected.</Text>
      </View>

      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.cardTitle}>CANDLESTICK CHART · {activeChartInstrument?.symbol ?? "SELECT MARKET"}</Text>
          <Text style={s.count}>{activeChartCandles.length} BARS</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.marketTabs}>
          {["1m","5m","15m","1h","4h","1d"].map(tf => (
            <Pressable key={tf} onPress={() => setSelectedTimeframe(tf)} style={[s.marketTab, selectedTimeframe === tf && s.marketTabActive]}>
              <Text style={[s.marketTabText, selectedTimeframe === tf && s.marketTabTextActive]}>{tf.toUpperCase()}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {activeChartInstrument ? <Text style={s.note}>Selected timeframe status: {(activeChartInstrument.timeframe_status?.[selectedTimeframe] ?? "awaiting_data").replaceAll("_", " ").toUpperCase()} · Chart data is historical candles, not a streaming quote.</Text> : null}
        {activeChartInstrument ? <CandlestickChart candles={activeChartCandles} /> : <Text style={s.note}>Select a market below to view its candles.</Text>}
        <View style={s.chartLegend}>
          <Text style={s.meta}>BLUE · CLOSE ABOVE OPEN</Text>
          <Text style={s.meta}>SLATE · CLOSE BELOW OPEN</Text>
        </View>
        <View style={s.oclPanel}><Text style={s.oclTitle}>ALCHEMIST / MSNR · OCL MARKINGS</Text>
          {activeOclLevels.length ? activeOclLevels.slice().reverse().map((level,index)=><View key={level.time+index} style={s.oclRow}><Text style={s.oclKind}>{level.kind}</Text><Text style={s.oclValue}>First close {price(level.firstClose)} · Second open {price(level.secondOpen)}</Text><Text style={s.meta}>{new Date(level.time).toLocaleString()}</Text></View>) : <Text style={s.note}>No adjacent A-shaped resistance or V-shaped support pair detected in the latest 48 bars.</Text>}
          <Text style={s.note}>Purple line = first candle close. Blue line = second candle open. These are OCL reference levels, not trade signals. Freshness and entry validity are not inferred.</Text>
        </View>
        <Text style={s.note}>Tap any instrument below to load its chart. Only stored, validated OHLC candles are displayed.</Text>
        {activeChartCandles[0]&&<><View style={s.ohlc}><Text style={s.ohlcText}>OPEN {price(activeChartCandles[0].open)}</Text><Text style={s.ohlcText}>HIGH {price(activeChartCandles[0].high)}</Text><Text style={s.ohlcText}>LOW {price(activeChartCandles[0].low)}</Text><Text style={s.ohlcText}>CLOSE {price(activeChartCandles[0].close)}</Text></View><Text style={s.meta}>Latest candle: {new Date(activeChartCandles[0].candle_open).toLocaleString()} · {selectedTimeframe.toUpperCase()}</Text></>}
      </View>
      {busy && !data ? <ActivityIndicator color="#2563EB" style={{ marginTop: 24 }} /> : null}
      {error ? <View style={s.card}><Text style={s.error}>{error}</Text><Text style={s.note}>Pull down to retry. No placeholder prices are shown.</Text></View> : null}

      {filteredInstruments.map((instrument) => (
        <Pressable key={instrument.id} onPress={() => setSelectedInstrument(instrument.symbol)} style={[s.card, selectedInstrument === instrument.symbol && s.selectedMarketCard]}>
          <View style={s.row}>
            <Text style={s.symbol}>{instrument.symbol}</Text>
            <Text style={s.asset}>{(marketLabels[instrument.market_group] ?? instrument.market_group ?? instrument.asset_class).toUpperCase()}</Text>
          </View>
          <Text style={[s.marketStatus, instrument.market_status === "live" ? s.live : instrument.market_status === "market_closed" ? s.closed : instrument.market_status === "feed_error" ? s.feedError : s.delayed]}>{instrument.market_status === "live" ? "● LIVE" : instrument.market_status === "market_closed" ? "◷ MARKET CLOSED" : instrument.market_status === "delayed" ? "◷ DELAYED" : instrument.market_status === "feed_error" ? "⚠ FEED ERROR" : instrument.market_status === "provider_not_configured" ? "PROVIDER NOT CONFIGURED" : instrument.market_status === "awaiting_data" ? "AWAITING DATA" : "DATA DEGRADED"}</Text>
          {instrument.latest_1h ? (
            <>
              <Text style={s.price}>{price(instrument.latest_1h.close)}</Text>
              <Text style={s.meta}>LAST 1H CLOSE · {new Date(instrument.latest_1h.candle_open).toLocaleString()}</Text>
              <View style={s.ohlc}>
                <Text style={s.ohlcText}>O {price(instrument.latest_1h.open)}</Text>
                <Text style={s.ohlcText}>H {price(instrument.latest_1h.high)}</Text>
                <Text style={s.ohlcText}>L {price(instrument.latest_1h.low)}</Text>
                <Text style={s.ohlcText}>C {price(instrument.latest_1h.close)}</Text>
              </View>
              <Text style={s.meta}>{instrument.latest_1h.is_final ? "CLOSED CANDLE" : "FORMING CANDLE"}</Text>
              <View style={s.ohlc}>
                {["1m","5m","15m","1h","4h","1d"].map(tf => <Text key={tf} style={s.ohlcText}>{tf.toUpperCase()} {instrument.latest_timeframes?.[tf] ? price(instrument.latest_timeframes[tf]!.close) : "—"}</Text>)}
              </View>
              <Text style={s.meta}>Provider: {instrument.latest_1h.source_name ?? "Source not identified"} · {instrument.latest_1h.source_key ?? "Unknown source"}</Text>
              <Text style={s.meta}>MULTI-TIMEFRAME WINDOW · LAST 20 CLOSED CANDLES</Text>
              {["1m","5m","15m","1h","4h","1d"].map(tf => {
                const metric=instrument.timeframe_metrics?.[tf];
                return <View key={tf} style={s.row}><Text style={s.ohlcText}>{tf.toUpperCase()}</Text><Text style={s.meta}>{metric ? (metric.change_pct>=0?"+":"")+metric.change_pct.toFixed(2)+"% · range "+metric.range_pct.toFixed(2)+"%" : "Awaiting data"}</Text></View>;
              })}
            </>
          ) : (
            <Text style={s.note}>Awaiting the first validated market-data candle.</Text>
          )}
        </Pressable>
      ))}

      {!busy && !error && filteredInstruments.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>No matching markets</Text><Text style={s.note}>Try another symbol or choose All markets.</Text></View> : null}

      <View style={s.row}>
        <Text style={s.section}>CENTRAL RESEARCH OUTPUTS</Text>
        <Text style={s.count}>{data?.research.length ?? 0} PUBLISHED</Text>
      </View>
      {(data?.research ?? []).length === 0 ? (
        <View style={s.card}>
          <Text style={s.cardTitle}>No approved research outputs yet</Text>
          <Text style={s.note}>Published technical, market-intelligence and risk research will appear here after owner review. No draft or unverified research is shown.</Text>
        </View>
      ) : (data?.research ?? []).map((item) => (
        <View key={item.id} style={s.card}>
          <View style={s.row}>
            <Text style={s.asset}>{item.domain.replace(/_/g, " ").toUpperCase()}</Text>
            <Text style={s.count}>{item.quality_label.toUpperCase()} QUALITY</Text>
          </View>
          <Text style={s.cardTitle}>{item.subject_name}{item.symbol ? " · " + item.symbol : ""}{item.timeframe ? " · " + item.timeframe : ""}</Text>
          <Text style={s.note}>{item.thesis}</Text>
          <Text style={s.meta}>{item.methodology_id} · {item.methodology_version} · Observed {new Date(item.observed_at).toLocaleString()}</Text>
          {item.evidence.slice(0, 2).map((evidence) => <Text key={evidence.id} style={s.note}>• {evidence.statement}</Text>)}
          {!!item.counter_evidence.length && <Text style={s.meta}>Contrary evidence: {item.counter_evidence.map(evidence => evidence.statement).join(" · ")}</Text>}
          {!!item.sources.length && <><Text style={s.meta}>SOURCES</Text>{item.sources.map(source => source.url?<Pressable key={source.source_key} onPress={()=>Linking.openURL(source.url!)}><Text style={s.meta}>{source.publisher} ↗</Text></Pressable>:<Text key={source.source_key} style={s.meta}>{source.publisher}</Text>)}</>}
          {!!item.invalidation_conditions.length && <Text style={s.meta}>Invalidation: {item.invalidation_conditions.join(" · ")}</Text>}
          <Text style={s.meta}>{item.quality_rationale}</Text>
        </View>
      ))}

      <Text style={s.section}>ANALYSIS WORKSPACE</Text>
      <View style={s.card}>
        <Text style={s.cardTitle}>Multi-timeframe structure</Text>
        <Text style={s.note}>Trend, swing structure, key levels and directional context across the selected timeframes.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Price action & levels</Text>
        <Text style={s.note}>Support and resistance, Open-Close Levels, market reaction and invalidation context.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Session context</Text>
        <Text style={s.note}>London and New York session preparation, volatility and session range behaviour.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Analysis discipline</Text>
        <Text style={s.note}>Every published view must state its instrument, timeframe, directional bias, evidence, invalidation level and risk context. No unverified price or entry will be invented.</Text>
      </View>
      <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 20, paddingTop: 38, paddingBottom: 45, width: "100%", maxWidth: 1180, alignSelf: "center" },
  back: { color: "#2563EB", fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 25 },
  eyebrow: { color: "#2563EB", fontSize: 9, fontWeight: "800", letterSpacing: 2 },
  title: { color: "#0F172A", fontSize: 29, fontWeight: "700", marginTop: 9 },
  sub: { color: "#64748B", fontSize: 12, lineHeight: 19, marginTop: 8 },
  status: { backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#BFDBFE", padding: 14, marginTop: 20, borderRadius: 5 },
  statusTitle: { color: "#2563EB", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  note: { color: "#64748B", fontSize: 11, lineHeight: 18, marginTop: 7 },
  section: { color: "#1E293B", fontSize: 10, fontWeight: "800", letterSpacing: 1.3, marginTop: 25, marginBottom: 4 },
  count: { color: "#64748B", fontSize: 9, marginTop: 19 },
  marketPicker: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 12, marginTop: 10 },
  pickerLabel: { color: "#64748B", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  marketTabs: { flexDirection: "row", gap: 7, paddingVertical: 10 },
  marketTab: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 5, paddingVertical: 8, paddingHorizontal: 12 },
  marketTabActive: { backgroundColor: "#EFF6FF", borderColor: "#2563EB" },
  marketTabText: { color: "#475569", fontSize: 10, fontWeight: "700" },
  marketTabTextActive: { color: "#1D4ED8" },
  marketSearch: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 5, color: "#0F172A", paddingHorizontal: 11, paddingVertical: 10, fontSize: 12 },
  marketHint: { color: "#64748B", fontSize: 9, lineHeight: 15, marginTop: 8 },
  selectedMarketCard: { borderColor: "#2563EB", borderWidth: 2 },
  chartPlot: { height: 164, flexDirection: "row", alignItems: "stretch", paddingHorizontal: 4, paddingTop: 7, gap: 3, position: "relative" },
  oclLine:{position:"absolute",left:4,height:1,zIndex:3},
  oclPanel:{marginTop:10,padding:10,backgroundColor:"#F8FAFC",borderWidth:1,borderColor:"#E2E8F0",borderRadius:5},
  oclTitle:{color:"#1E293B",fontSize:9,fontWeight:"900",letterSpacing:1},
  oclRow:{paddingVertical:7,borderBottomWidth:1,borderBottomColor:"#E2E8F0"},
  oclKind:{color:"#1E293B",fontSize:10,fontWeight:"800"},
  oclValue:{color:"#334155",fontSize:10,marginTop:3},
  candleColumn: { width: 7, height: 150, position: "relative" },
  candleWick: { position: "absolute", left: 3, width: 1 },
  candleBody: { position: "absolute", left: 1, width: 5, borderRadius: 1 },
  chartLegend: { flexDirection: "row", justifyContent: "space-between", marginTop: 5 },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 15, marginTop: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  symbol: { color: "#0F172A", fontSize: 17, fontWeight: "800" },
  asset: { color: "#2563EB", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  marketStatus: { fontSize: 9, fontWeight: "800", letterSpacing: 0.7, marginTop: 7 },
  live: { color: "#15803D" },
  closed: { color: "#64748B" },
  delayed: { color: "#B45309" },
  feedError: { color: "#B91C1C" },
  price: { color: "#0F172A", fontSize: 23, fontWeight: "700", marginTop: 13 },
  meta: { color: "#64748B", fontSize: 9, marginTop: 7 },
  ohlc: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 12 },
  ohlcText: { color: "#334155", fontSize: 10, width: "48%", marginTop: 5 },
  cardTitle: { color: "#0F172A", fontSize: 13, fontWeight: "700" },
  error: { color: "#E58D8D", fontSize: 12, lineHeight: 18 },
  footer: { color: "#94A3B8", fontSize: 9, textAlign: "center", letterSpacing: 1.4, marginTop: 30 },
});
