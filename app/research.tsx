import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { parseHistoricalCsv } from "../lib/historical-data";
import type { Candle, BacktestConfig, BacktestResult } from "../lib/backtest";
import { runBacktest } from "../lib/backtest";
import { createMsnrEvaluator, type MsnrSetup } from "../lib/msnr";
import { useRouter } from "expo-router";
import { getPublicContent } from "../lib/market";
type News={id:string;headline:string;summary:string|null;source_name:string|null;source_url:string|null;region:string|null;asset_tags:string[];impact:string|null;published_at:string|null};
type Result={news:News[]};
const setupExample = JSON.stringify([{
 signalTime:"2026-01-01T00:00:00.000Z",side:"long",entryZone:{low:100,high:101},stopLoss:98,takeProfit1:107,
 level:{kind:"ocl",timeframe:"4H",freshness:"fresh",price:100},
 context:{higherTimeframeStoryline:"4H bullish storyline",marketStructure:"Bullish structure confirmed",confirmation:"Lower-timeframe rejection at the level"}
}],null,2);
export default function ResearchScreen(){
 const router=useRouter();const [items,setItems]=useState<News[]>([]);const [busy,setBusy]=useState(true);const [error,setError]=useState("");
 const [csv,setCsv]=useState("");const [dataset,setDataset]=useState<Candle[]|null>(null);const [importError,setImportError]=useState("");const [importWarnings,setImportWarnings]=useState<string[]>([]);
 const [setupJson,setSetupJson]=useState(setupExample);const [initialCapital,setInitialCapital]=useState("1000");const [riskPercent,setRiskPercent]=useState("1");const [spread,setSpread]=useState("0");const [slippage,setSlippage]=useState("0");const [commission,setCommission]=useState("0");
 const [backtest,setBacktest]=useState<BacktestResult|null>(null);const [backtestError,setBacktestError]=useState("");
 const importDataset=()=>{setImportError("");setImportWarnings([]);setBacktest(null);try{const result=parseHistoricalCsv(csv);setDataset(result.candles);setImportWarnings(result.warnings);}catch(e){setDataset(null);setImportError(e instanceof Error?e.message:"CSV import failed.");}};
 const runMsnrBacktest=()=>{setBacktestError("");setBacktest(null);try{if(!dataset)throw new Error("Import and validate a historical dataset first.");const setups=JSON.parse(setupJson) as MsnrSetup[];if(!Array.isArray(setups))throw new Error("MSNR setups must be a JSON array.");const values=[initialCapital,riskPercent,spread,slippage,commission].map(Number);if(values.some(v=>!Number.isFinite(v)))throw new Error("All backtest configuration fields must be valid numbers.");const config:BacktestConfig={initialCapital:values[0],riskPercent:values[1],spread:values[2],slippage:values[3],commissionPerUnit:values[4]};const evaluator=createMsnrEvaluator(setups);setBacktest(runBacktest(dataset,evaluator,config));}catch(e){setBacktestError(e instanceof Error?e.message:"MSNR backtest failed.");}};
 const load=useCallback(async()=>{setError("");try{const r=await getPublicContent<Result>("list-market-content?section=news");setItems(r.news??[]);}catch(e){setError(e instanceof Error?e.message:"Research feed unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 const metric=(value:number)=>Number.isFinite(value)?value.toFixed(2):"—";
 const configFields=[{label:"Initial capital",value:initialCapital,set:setInitialCapital},{label:"Risk per trade (%)",value:riskPercent,set:setRiskPercent},{label:"Spread (price)",value:spread,set:setSpread},{label:"Slippage (price)",value:slippage,set:setSlippage},{label:"Commission per unit",value:commission,set:setCommission}];
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#D5AD62"/>}>
 <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable><Text style={s.eyebrow}>NORTHBRIDGE · RESEARCH DIVISION</Text><Text style={s.title}>Fundamental news</Text><Text style={s.sub}>Curated market developments and their potential implications for currencies, commodities and digital assets.</Text>
 <Text style={s.section}>MARKET NEWS</Text>
 {busy?<ActivityIndicator color="#D5AD62" style={{marginTop:25}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>No published news yet</Text><Text style={s.note}>Administrator-published news will appear here.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
 <View style={s.row}><Text style={s.tag}>{(x.impact||"UPDATE").toUpperCase()} IMPACT</Text><Text style={s.meta}>{x.region||"Global"}</Text></View>
 <Text style={s.headline}>{x.headline}</Text><Text style={s.note}>{x.summary||"No summary supplied."}</Text>
 <Text style={s.meta}>{x.source_name||"Source not specified"}{x.published_at?" · "+new Date(x.published_at).toLocaleString():""}</Text>
 {!!x.asset_tags?.length&&<Text style={s.tags}>{x.asset_tags.join("  ·  ")}</Text>}
 </View>)}
 <View style={s.divider}/><Text style={s.titleSmall}>Northbridge MSNR Quant Lab</Text><Text style={s.sub}>Test analyst-annotated Alchemist/MSNR setups against historical OHLCV data. This validates and tests supplied setups; it does not fabricate OCL, structure or entry signals from candles.</Text>
 <View style={s.card}><Text style={s.cardTitle}>1 · Historical data import</Text><Text style={s.note}>Paste OHLCV CSV. Required: time/date, open, high, low, close. Volume is optional. Timestamps must be ascending. Maximum 100,000 candles per import.</Text>
 <TextInput multiline value={csv} onChangeText={setCsv} placeholder={"time,open,high,low,close,volume\n2026-01-01T00:00:00Z,100,102,99,101,120\n2026-01-01T01:00:00Z,101,104,100,103,150"} placeholderTextColor="#647086" style={s.csvInput} autoCapitalize="none" autoCorrect={false}/>
 <Pressable style={s.importButton} onPress={importDataset}><Text style={s.importButtonText}>VALIDATE & IMPORT DATASET</Text></Pressable>
 {!!importError&&<Text style={s.error}>{importError}</Text>}
 {dataset&&<View style={s.dataset}><Text style={s.datasetTitle}>DATASET VALIDATED</Text><Text style={s.datasetMetric}>{dataset.length.toLocaleString()} candles</Text><Text style={s.note}>From {new Date(dataset[0].time).toLocaleString()} to {new Date(dataset[dataset.length-1].time).toLocaleString()}</Text><Text style={s.note}>First close: {dataset[0].close} · Latest close: {dataset[dataset.length-1].close}</Text><Text style={s.meta}>Held in this screen session only. Persistent dataset storage is not connected yet.</Text></View>}
 {importWarnings.map((warning,index)=><Text key={index} style={s.warning}>{warning}</Text>)}
 </View>
 <View style={s.card}><Text style={s.cardTitle}>2 · MSNR setup annotations</Text><Text style={s.note}>Add one JSON object per setup. Use the exact timestamp of the completed signal candle in the imported dataset. Required context: higher-timeframe storyline, market structure and entry confirmation. Level types: ocl, a_resistance, v_support, sbr, rbs or other. TP1 must provide at least conservative 1:2 reward-to-risk.</Text>
 <TextInput multiline value={setupJson} onChangeText={setSetupJson} autoCapitalize="none" autoCorrect={false} placeholder="Paste MSNR setup JSON array" placeholderTextColor="#647086" style={[s.csvInput,{minHeight:230}]}/>
 <Text style={s.note}>Example included for structure only. Replace its prices, timestamp and analysis with your actual MSNR observations.</Text>
 </View>
 <View style={s.card}><Text style={s.cardTitle}>3 · Backtest assumptions</Text><Text style={s.note}>Edit the values before running. Spread, slippage and commission use the same price/unit convention as the imported instrument data.</Text>
 <View style={s.configGrid}>
 {configFields.map(field=><View key={field.label} style={s.configField}><Text style={s.fieldLabel}>{field.label}</Text><TextInput value={field.value} onChangeText={field.set} keyboardType="decimal-pad" style={s.configInput}/></View>)}
 </View>
 <Pressable style={[s.importButton,!dataset&&{opacity:0.45}]} onPress={runMsnrBacktest}><Text style={s.importButtonText}>RUN MSNR BACKTEST</Text></Pressable>
 {!!backtestError&&<Text style={s.error}>{backtestError}</Text>}
 {backtest&&<View style={s.dataset}><Text style={s.datasetTitle}>BACKTEST COMPLETE · HISTORICAL SIMULATION</Text><Text style={s.datasetMetric}>{metric(backtest.metrics.returnPercent)}% return</Text>
 <View style={s.metricGrid}>{[["Net P/L",metric(backtest.metrics.netPnl)],["Ending equity",metric(backtest.metrics.endingCapital)],["Trades",String(backtest.metrics.totalTrades)],["Win rate",metric(backtest.metrics.winRatePercent)+"%"],["Profit factor",backtest.metrics.profitFactor===null?"∞":metric(backtest.metrics.profitFactor)],["Expectancy",metric(backtest.metrics.expectancy)],["Average R",metric(backtest.metrics.averageR)],["Max drawdown",metric(backtest.metrics.maxDrawdownPercent)+"%"],["Skipped setups",String(backtest.skippedSignals)]].map(([label,value])=><View key={label} style={s.metricCell}><Text style={s.fieldLabel}>{label}</Text><Text style={s.metricValue}>{value}</Text></View>)}</View>
 <Text style={s.note}>Historical simulation only. Results are not live performance or a promise of future returns.</Text>
 {backtest.assumptions.map((item,index)=><Text key={index} style={s.meta}>• {item}</Text>)}
 </View>}
 </View>
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#D5AD62",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#D5AD62",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#F4F1E9",fontSize:29,fontWeight:"700",marginTop:9},titleSmall:{color:"#F4F1E9",fontSize:22,fontWeight:"700",marginTop:22},sub:{color:"#929DB0",fontSize:12,lineHeight:19,marginTop:8},section:{color:"#E8E5DD",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:4},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:15,marginTop:10},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},tag:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:1},meta:{color:"#8792A6",fontSize:9,marginTop:9},headline:{color:"#F4F1E9",fontSize:15,fontWeight:"700",lineHeight:22,marginTop:12},note:{color:"#AAB3C1",fontSize:11,lineHeight:18,marginTop:8},tags:{color:"#D5AD62",fontSize:9,marginTop:11},cardTitle:{color:"#F4F1E9",fontSize:13,fontWeight:"700"},divider:{height:1,backgroundColor:"#263247",marginTop:25},csvInput:{minHeight:150,maxHeight:280,borderWidth:1,borderColor:"#344158",borderRadius:5,padding:12,color:"#E8E5DD",fontSize:11,lineHeight:18,textAlignVertical:"top",marginTop:14},importButton:{backgroundColor:"#D5AD62",padding:13,alignItems:"center",borderRadius:4,marginTop:12},importButtonText:{color:"#080D18",fontSize:10,fontWeight:"900",letterSpacing:1},dataset:{backgroundColor:"#101D2D",borderWidth:1,borderColor:"#496044",padding:12,marginTop:13,borderRadius:4},datasetTitle:{color:"#B6D19A",fontSize:9,fontWeight:"900",letterSpacing:1},datasetMetric:{color:"#F4F1E9",fontSize:23,fontWeight:"700",marginTop:6},warning:{color:"#D5AD62",fontSize:10,marginTop:8},error:{color:"#E58D8D",fontSize:12,marginTop:20},configGrid:{flexDirection:"row",flexWrap:"wrap",gap:10,marginTop:12},configField:{width:"47%",minWidth:125},fieldLabel:{color:"#AAB3C1",fontSize:9,marginBottom:6},configInput:{borderWidth:1,borderColor:"#344158",borderRadius:4,padding:10,color:"#F4F1E9",fontSize:12},metricGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:12},metricCell:{width:"31%",minWidth:90,backgroundColor:"#0D1422",padding:9,borderRadius:4},metricValue:{color:"#F4F1E9",fontSize:14,fontWeight:"700"},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
