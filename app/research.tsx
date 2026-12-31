import { useCallback, useEffect, useState } from "react";
import { Linking, ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { parseHistoricalCsv } from "../lib/historical-data";
import type { Candle, BacktestConfig, BacktestResult } from "../lib/backtest";
import { runBacktest } from "../lib/backtest";
import { createMsnrEvaluator, type MsnrSetup } from "../lib/msnr";
import { useRouter } from "expo-router";
import { getPublicContent } from "../lib/market";
type News={id:string;headline:string;summary:string|null;source_name:string|null;source_url:string|null;region:string|null;asset_tags:string[];impact:string|null;published_at:string|null;provider_key?:string;source_language?:string|null;source_country?:string|null;provider_tone?:number|null;ingested_at?:string|null};
type Result={news:News[]};
type PublishedResearch={
 id:string;domain:string;subject_type:string;subject_name:string;symbol:string|null;timeframe:string|null;
 methodology_id:string;methodology_version:string;observed_at:string;expires_at:string|null;thesis:string;
 evidence:{id:string;kind:string;statement:string;sourceIds:string[]}[];counter_evidence:{id:string;kind:string;statement:string;sourceIds:string[]}[];
 uncertainty:string[];limitations:string[];invalidation_conditions:string[];quality_label:string;quality_rationale:string;
 published_at:string|null;sources:{id:string;source_key:string;publisher:string;url:string|null;published_at:string|null;retrieved_at:string;dataset_version:string|null}[];
};
type ResearchResult={records:PublishedResearch[]};
const researchDomains=[
 {title:"Technical research",scope:"MSNR / Alchemist, price action, structure",status:"ANNOTATED MSNR PROTOTYPE"},
 {title:"Fundamental research",scope:"News, macro events, central-bank policy",status:"CURATED NEWS FEED"},
 {title:"Quantitative research",scope:"Historical data, backtests, performance statistics",status:"CSV + BACKTEST PROTOTYPE"},
 {title:"Market intelligence",scope:"Multi-asset scans, regimes, correlations",status:"NOT CONNECTED"},
 {title:"Strategy research",scope:"Methodology registry, versioning, comparison",status:"NOT CONNECTED"},
 {title:"Risk research",scope:"Exposure, drawdown, scenario analysis",status:"PARTIAL · BACKTEST RISK MODEL"},
 {title:"Order Flow research",scope:"Venue-specific trades, delta, footprint and order-book depth",status:"BINANCE SPOT DATA PIPELINE"},
];
const setupExample = JSON.stringify([{
 signalTime:"2026-01-01T00:00:00.000Z",side:"long",entryZone:{low:100,high:101},stopLoss:98,takeProfit1:107,
 level:{kind:"ocl",timeframe:"4H",freshness:"fresh",price:100},
 context:{higherTimeframeStoryline:"4H bullish storyline",marketStructure:"Bullish structure confirmed",confirmation:"Lower-timeframe rejection at the level"}
}],null,2);
export default function ResearchScreen(){
 const router=useRouter();const [items,setItems]=useState<News[]>([]);const [records,setRecords]=useState<PublishedResearch[]>([]);const [busy,setBusy]=useState(true);const [error,setError]=useState("");const [researchError,setResearchError]=useState("");
 const [csv,setCsv]=useState("");const [dataset,setDataset]=useState<Candle[]|null>(null);const [importError,setImportError]=useState("");const [importWarnings,setImportWarnings]=useState<string[]>([]);
 const [setupJson,setSetupJson]=useState(setupExample);const [initialCapital,setInitialCapital]=useState("1000");const [riskPercent,setRiskPercent]=useState("1");const [spread,setSpread]=useState("0");const [slippage,setSlippage]=useState("0");const [commission,setCommission]=useState("0");
 const [backtest,setBacktest]=useState<BacktestResult|null>(null);const [backtestError,setBacktestError]=useState("");
 const importDataset=()=>{setImportError("");setImportWarnings([]);setBacktest(null);try{const result=parseHistoricalCsv(csv);setDataset(result.candles);setImportWarnings(result.warnings);}catch(e){setDataset(null);setImportError(e instanceof Error?e.message:"CSV import failed.");}};
 const runMsnrBacktest=()=>{setBacktestError("");setBacktest(null);try{if(!dataset)throw new Error("Import and validate a historical dataset first.");const setups=JSON.parse(setupJson) as MsnrSetup[];if(!Array.isArray(setups))throw new Error("MSNR setups must be a JSON array.");const values=[initialCapital,riskPercent,spread,slippage,commission].map(Number);if(values.some(v=>!Number.isFinite(v)))throw new Error("All backtest configuration fields must be valid numbers.");const config:BacktestConfig={initialCapital:values[0],riskPercent:values[1],spread:values[2],slippage:values[3],commissionPerUnit:values[4]};const evaluator=createMsnrEvaluator(setups);setBacktest(runBacktest(dataset,evaluator,config));}catch(e){setBacktestError(e instanceof Error?e.message:"MSNR backtest failed.");}};
 const load=useCallback(async()=>{setBusy(true);setError("");setResearchError("");const [newsResult,researchResult]=await Promise.allSettled([getPublicContent<Result>("list-market-content?section=news"),getPublicContent<ResearchResult>("list-research")]);if(newsResult.status==="fulfilled")setItems(newsResult.value.news??[]);else setError(newsResult.reason instanceof Error?newsResult.reason.message:"Research feed unavailable.");if(researchResult.status==="fulfilled")setRecords(researchResult.value.records??[]);else setResearchError(researchResult.reason instanceof Error?researchResult.reason.message:"Published research is unavailable.");setBusy(false);},[]);
 useEffect(()=>{load();},[load]);
 const metric=(value:number)=>Number.isFinite(value)?value.toFixed(2):"—";
 const configFields=[{label:"Initial capital",value:initialCapital,set:setInitialCapital},{label:"Risk per trade (%)",value:riskPercent,set:setRiskPercent},{label:"Spread (price)",value:spread,set:setSpread},{label:"Slippage (price)",value:slippage,set:setSlippage},{label:"Commission per unit",value:commission,set:setCommission}];
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#D5AD62"/>}>
 <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable><Text style={s.eyebrow}>NORTHBRIDGE · CENTRAL INTELLIGENCE AUTHORITY</Text><Text style={s.title}>Research command</Text><Text style={s.sub}>Research discovers, tests, validates and records intelligence for every Northbridge department. MSNR is one technical methodology within a wider research system.</Text>
 <Text style={s.section}>RESEARCH DOMAINS</Text>
 <View style={s.domainGrid}>{researchDomains.map(domain=><View key={domain.title} style={s.domainCard}><Text style={s.domainTitle}>{domain.title}</Text><Text style={s.note}>{domain.scope}</Text><Text style={s.domainStatus}>{domain.status}</Text></View>)}</View>
 <View style={s.card}><Text style={s.cardTitle}>Central research workflow</Text><Text style={s.note}>Observe → Validate data → Form hypotheses → Analyse → Test → Review → Publish → Learn.</Text><Text style={s.meta}>Research outputs should retain sources, timestamps, evidence, uncertainty, limitations and invalidation conditions. Department screens consume approved outputs through permission-checked services.</Text></View>
 <Text style={s.section}>FUNDAMENTAL RESEARCH · MARKET NEWS</Text>
 {busy?<ActivityIndicator color="#D5AD62" style={{marginTop:25}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>No published news yet</Text><Text style={s.note}>Administrator-published news will appear here.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
 <View style={s.row}><Text style={s.tag}>{(x.impact||"UPDATE").toUpperCase()} IMPACT</Text><Text style={s.meta}>{x.region||"Global"}</Text></View>
 <Text style={s.headline}>{x.headline}</Text><Text style={s.note}>{x.summary||"No summary supplied."}</Text>
 <Text style={s.meta}>{x.source_name||"Source not specified"}{x.published_at?" · "+new Date(x.published_at).toLocaleString():""}</Text>
 {!!x.source_url&&<Pressable onPress={()=>Linking.openURL(x.source_url!)}><Text style={s.domainStatus}>READ ORIGINAL PUBLISHER ↗</Text></Pressable>}
 {!!x.provider_key&&<Text style={s.meta}>Indexed via {x.provider_key.toUpperCase()}{x.source_language?" · "+x.source_language:""}{x.provider_tone!==null&&x.provider_tone!==undefined?" · GDELT tone "+x.provider_tone:""}</Text>}
 {!!x.asset_tags?.length&&<Text style={s.tags}>{x.asset_tags.join("  ·  ")}</Text>}
 </View>)}
 <Text style={s.meta}>Global headlines indexed by GDELT DOC 2.0. Headlines and links only; follow the publisher for full reporting. Attribution: gdeltproject.org.</Text>
 <Text style={s.section}>PUBLISHED RESEARCH OUTPUTS</Text>
 {researchError?<Text style={s.error}>{researchError}</Text>:records.length===0?<View style={s.card}><Text style={s.cardTitle}>No approved research published</Text><Text style={s.note}>Research records will appear here after source attribution, review and publication. Drafts remain private to the owner workspace.</Text></View>:records.map(record=><View key={record.id} style={s.card}>
 <View style={s.row}><Text style={s.tag}>{record.domain.replaceAll("_"," ").toUpperCase()}</Text><Text style={s.meta}>{record.quality_label.toUpperCase()} QUALITY</Text></View>
 <Text style={s.headline}>{record.subject_name}{record.symbol?" · "+record.symbol:""}{record.timeframe?" · "+record.timeframe:""}</Text>
 <Text style={s.note}>{record.thesis}</Text>
 <Text style={s.meta}>{record.methodology_id} · {record.methodology_version} · Observed {new Date(record.observed_at).toLocaleString()}</Text>
 {record.evidence.slice(0,3).map(item=><Text key={item.id} style={s.note}>• {item.statement}</Text>)}
 {!!record.counter_evidence.length&&<Text style={s.meta}>Contrary evidence: {record.counter_evidence.map(item=>item.statement).join(" · ")}</Text>}
 {!!record.sources.length&&<><Text style={s.meta}>SOURCES</Text>{record.sources.map(source=>source.url?<Pressable key={source.id} onPress={()=>Linking.openURL(source.url!)}><Text style={s.meta}>{source.publisher} ↗</Text></Pressable>:<Text key={source.id} style={s.meta}>{source.publisher}</Text>)}</>}
 {!!record.uncertainty.length&&<Text style={s.meta}>Uncertainty: {record.uncertainty.join(" · ")}</Text>}
 {!!record.invalidation_conditions.length&&<Text style={s.meta}>Review / invalidation: {record.invalidation_conditions.join(" · ")}</Text>}
 <Text style={s.meta}>{record.quality_rationale}</Text>
 </View>)}
 <View style={s.divider}/><Text style={s.eyebrow}>SPECIALIST WORKSPACE · TECHNICAL + QUANTITATIVE</Text><Text style={s.titleSmall}>Alchemist / MSNR Quant Lab</Text><Text style={s.sub}>One specialised methodology inside Northbridge Research. Test analyst-annotated MSNR setups against historical OHLCV data. This validates supplied observations; it does not fabricate OCL, structure or entry signals from candles.</Text>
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
 <Text style={s.tradeHeading}>TRADE-BY-TRADE RESULTS</Text>
 {backtest.trades.length===0?<Text style={s.note}>No trades were executed. Check that setup timestamps match the dataset and next-bar opens fall inside the supplied entry zones.</Text>:backtest.trades.map((trade,index)=><View key={index} style={s.tradeRow}><View style={{flex:1}}><Text style={s.tradeTitle}>{trade.side.toUpperCase()} · {new Date(trade.entryTime).toLocaleString()}</Text><Text style={s.meta}>Entry {metric(trade.entryPrice)} → Exit {metric(trade.exitPrice)} · {trade.exitReason.replace("_"," ")}</Text></View><View><Text style={s.tradePnl}>{metric(trade.netPnl)}</Text><Text style={s.meta}>{metric(trade.rMultiple)}R</Text></View></View>)}
 </View>}
 </View>
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},content:{padding:20,paddingTop:38,paddingBottom:45,width:"100%",maxWidth:1200,alignSelf:"center"},back:{color:"#D5AD62",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#D5AD62",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#F4F1E9",fontSize:29,fontWeight:"700",marginTop:9},titleSmall:{color:"#F4F1E9",fontSize:22,fontWeight:"700",marginTop:22},sub:{color:"#929DB0",fontSize:12,lineHeight:19,marginTop:8},section:{color:"#E8E5DD",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:4},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:15,marginTop:10},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},tag:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:1},meta:{color:"#8792A6",fontSize:9,marginTop:9},headline:{color:"#F4F1E9",fontSize:15,fontWeight:"700",lineHeight:22,marginTop:12},note:{color:"#AAB3C1",fontSize:11,lineHeight:18,marginTop:8},tags:{color:"#D5AD62",fontSize:9,marginTop:11},cardTitle:{color:"#F4F1E9",fontSize:13,fontWeight:"700"},divider:{height:1,backgroundColor:"#263247",marginTop:25},csvInput:{minHeight:150,maxHeight:280,borderWidth:1,borderColor:"#344158",borderRadius:5,padding:12,color:"#E8E5DD",fontSize:11,lineHeight:18,textAlignVertical:"top",marginTop:14},importButton:{backgroundColor:"#D5AD62",padding:13,alignItems:"center",borderRadius:4,marginTop:12},importButtonText:{color:"#080D18",fontSize:10,fontWeight:"900",letterSpacing:1},dataset:{backgroundColor:"#101D2D",borderWidth:1,borderColor:"#496044",padding:12,marginTop:13,borderRadius:4},datasetTitle:{color:"#B6D19A",fontSize:9,fontWeight:"900",letterSpacing:1},datasetMetric:{color:"#F4F1E9",fontSize:23,fontWeight:"700",marginTop:6},warning:{color:"#D5AD62",fontSize:10,marginTop:8},error:{color:"#E58D8D",fontSize:12,marginTop:20},configGrid:{flexDirection:"row",flexWrap:"wrap",gap:10,marginTop:12},configField:{width:"47%",minWidth:125},fieldLabel:{color:"#AAB3C1",fontSize:9,marginBottom:6},configInput:{borderWidth:1,borderColor:"#344158",borderRadius:4,padding:10,color:"#F4F1E9",fontSize:12},metricGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:12},metricCell:{width:"31%",minWidth:90,backgroundColor:"#0D1422",padding:9,borderRadius:4},metricValue:{color:"#F4F1E9",fontSize:14,fontWeight:"700"},tradeHeading:{color:"#D5AD62",fontSize:9,fontWeight:"900",letterSpacing:1,marginTop:16},tradeRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderTopWidth:1,borderTopColor:"#263247",paddingVertical:10},tradeTitle:{color:"#F4F1E9",fontSize:10,fontWeight:"700"},tradePnl:{color:"#F4F1E9",fontSize:13,fontWeight:"800",textAlign:"right"},domainGrid:{flexDirection:"row",flexWrap:"wrap",gap:9,marginTop:10},domainCard:{width:"48%",minWidth:145,flexGrow:1,backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:12},domainTitle:{color:"#F4F1E9",fontSize:12,fontWeight:"700"},domainStatus:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:.6,marginTop:10},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
