import { useCallback, useEffect, useState } from "react";
import { Linking, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { Pressable, ScrollView, Text, View } from "../lib/theme-ui";
import { useRouter } from "expo-router";
import { getPublicContent, postPublicContent } from "../lib/market";
import { validateSignalDraft } from "../lib/signal-risk";

type Signal = { id:string; symbol:string; direction:string; timeframe:string; entry_min:number|null; entry_max:number|null; stop_loss:number|null; take_profit_1:number|null; take_profit_2:number|null; risk_reward:number|null; rationale:string|null; methodology:string|null; status:string; valid_until:string|null; published_at:string|null; research_record_id:string|null; research:{id:string;domain:string;methodology_id:string;methodology_version:string;thesis:string;evidence:{id:string;statement:string;kind:string}[];counter_evidence:{id:string;statement:string;kind:string}[];sources:{source_key:string;publisher:string;url:string|null}[];quality_label:string;observed_at:string;expires_at:string|null;status:string;published_at:string|null}|null };
type Result = { signals:Signal[] };
type PaperPosition={id:string;signal_id:string;symbol:string;direction:string;entry_price:number;stop_loss:number;take_profit_1:number;quantity:number;risk_amount:number;status:string;opened_at:string;exit_price:number|null;realized_pnl:number|null;exit_reason:string|null};
type PaperResult={account:{balance:number;starting_balance:number;currency:string;max_risk_percent:number;max_total_risk_percent:number}|null;positions:PaperPosition[];open_risk:number;latest_market:{price:number;observed_at:string;source_key:string}|null;notice:string};

export default function SignalsScreen(){
 const router=useRouter(); const [items,setItems]=useState<Signal[]>([]); const [paper,setPaper]=useState<PaperResult|null>(null); const [busy,setBusy]=useState(true); const [paperBusy,setPaperBusy]=useState(""); const [error,setError]=useState("");
 const load=useCallback(async()=>{setError("");try{const [r,p]=await Promise.all([getPublicContent<Result>("list-market-content?section=signals"),getPublicContent<PaperResult>("paper-trading")]);setItems(r.signals??[]);setPaper(p);}catch(e){setError(e instanceof Error?e.message:"Signals unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 async function openPaper(signalId:string){setPaperBusy(signalId);setError("");try{await postPublicContent("paper-trading",{action:"open",signal_id:signalId,risk_percent:1});await load();}catch(e){setError(e instanceof Error?e.message:"Paper position could not be opened.");}finally{setPaperBusy("");}}
 async function closePaper(positionId:string){setPaperBusy(positionId);setError("");try{await postPublicContent("paper-trading",{action:"close",position_id:positionId});await load();}catch(e){setError(e instanceof Error?e.message:"Paper position could not be closed.");}finally{setPaperBusy("");}}

 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#2563EB"/>}>
  <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable>
  <Text style={s.eyebrow}>NORTHBRIDGE · EXECUTION DESK</Text><Text style={s.title}>Signals & automation</Text>
  <Text style={s.sub}>Structured trade ideas published by Northbridge. Always verify price and risk before execution.</Text>
  <View style={s.notice}><Text style={s.noticeTitle}>PAPER MODE · NO BROKER CONNECTED</Text><Text style={s.note}>Paper execution is simulated for BTCUSDT Spot only, using the last closed 1H Binance candle. No real orders are sent. Broker execution remains disabled.</Text></View>
  {!!paper?.account&&<View style={s.paperCard}>
   <Text style={s.noticeTitle}>NORTHBRIDGE PAPER ACCOUNT</Text>
   <Text style={s.paperBalance}>{paper.account.currency} {Number(paper.account.balance).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</Text>
   <Text style={s.meta}>Starting balance: {Number(paper.account.starting_balance).toLocaleString()} · Open risk: {Number(paper.open_risk??0).toFixed(2)} · Latest BTC price: {paper.latest_market?Number(paper.latest_market.price).toLocaleString():"Unavailable"}</Text>
   <Text style={s.note}>Per-position risk limit {paper.account.max_risk_percent}% · Total open-risk limit {paper.account.max_total_risk_percent}%. Gross P/L excludes fees and slippage.</Text>
   {paper.positions.map(position=><View key={position.id} style={s.paperPosition}>
    <View style={s.row}><Text style={s.cardTitle}>{position.symbol} · {position.direction.toUpperCase()}</Text><Text style={s.meta}>{position.status.toUpperCase()}</Text></View>
    <Text style={s.meta}>Entry {position.entry_price} · SL {position.stop_loss} · TP1 {position.take_profit_1}</Text>
    <Text style={s.meta}>Quantity {Number(position.quantity).toFixed(6)} · Risk {Number(position.risk_amount).toFixed(2)}{position.realized_pnl!==null?" · Realised P/L "+Number(position.realized_pnl).toFixed(2):""}</Text>
    {position.status==="open"&&<Pressable onPress={()=>closePaper(position.id)} disabled={!!paperBusy} style={s.paperButton}><Text style={s.paperButtonText}>{paperBusy===position.id?"CLOSING...":"CLOSE PAPER POSITION"}</Text></Pressable>}
   </View>)}
  </View>}
  <View style={s.row}><Text style={s.section}>PUBLISHED SIGNALS</Text><Text style={s.count}>{items.length} ITEMS</Text></View>
  {busy?<ActivityIndicator color="#2563EB" style={{marginTop:30}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>No active signals</Text><Text style={s.note}>New signals will appear here after an administrator publishes them.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
   <View style={s.row}><Text style={s.symbol}>{x.symbol}</Text><Text style={[s.direction,{color:x.direction.toLowerCase()==="buy"?"#15803D":x.direction.toLowerCase()==="sell"?"#B91C1C":"#334155"}]}>{x.direction.toLowerCase()==="buy"?"↑ BUY":x.direction.toLowerCase()==="sell"?"↓ SELL":"• "+x.direction.toUpperCase()}</Text></View>
   <Text style={s.meta}>{x.timeframe} · {x.methodology||"Northbridge"} · {x.status.toUpperCase()}</Text>
   <View style={s.grid}>
    <View style={s.cell}><Text style={s.label}>ENTRY ZONE</Text><Text style={s.value}>{x.entry_min??"—"} {x.entry_max!==null?"– "+x.entry_max:""}</Text></View>
    <View style={s.cell}><Text style={s.label}>STOP LOSS</Text><Text style={s.value}>{x.stop_loss??"—"}</Text></View>
    <View style={s.cell}><Text style={s.label}>TAKE PROFIT 1</Text><Text style={s.value}>{x.take_profit_1??"—"}</Text></View>
    <View style={s.cell}><Text style={s.label}>TAKE PROFIT 2</Text><Text style={s.value}>{x.take_profit_2??"—"}</Text></View>
   </View>
   {!!x.risk_reward&&<Text style={s.meta}>Risk / Reward: 1:{x.risk_reward}</Text>}
   {!!x.research&&<View style={s.researchBasis}><Text style={s.researchTitle}>RESEARCH BASIS · {x.research.domain.replace(/_/g," ").toUpperCase()}</Text><Text style={s.rationale}>{x.research.thesis}</Text>{x.research.evidence.slice(0,2).map(item=><Text key={item.id} style={s.meta}>• {item.statement}</Text>)}{!!x.research.counter_evidence.length&&<Text style={s.meta}>Contrary evidence: {x.research.counter_evidence.map(item=>item.statement).join(" · ")}</Text>}{!!x.research.sources.length&&<View><Text style={s.meta}>SOURCES</Text>{x.research.sources.map(item=>item.url?<Pressable key={item.source_key} onPress={()=>Linking.openURL(item.url!)}><Text style={s.meta}>{item.publisher} ↗</Text></Pressable>:<Text key={item.source_key} style={s.meta}>{item.publisher}</Text>)}</View>}<Text style={s.meta}>{x.research.methodology_id} · {x.research.methodology_version} · {x.research.quality_label.toUpperCase()} QUALITY</Text><Text style={s.meta}>Research observed: {new Date(x.research.observed_at).toLocaleString()} · {x.research.status.toUpperCase()}</Text>{(x.research.status!=="published"||(x.research.expires_at!==null&&new Date(x.research.expires_at).getTime()<=Date.now()))&&<Text style={s.riskWarning}>RESEARCH BASIS EXPIRED OR INVALIDATED · REVIEW THIS SIGNAL BEFORE ACTING</Text>}</View>}
   {!!x.rationale&&<Text style={s.rationale}>{x.rationale}</Text>}
   {!!x.valid_until&&<Text style={s.meta}>Valid until: {new Date(x.valid_until).toLocaleString()}</Text>}
   {x.status==="active"&&x.symbol==="BTCUSDT"&&!paper?.positions.some(p=>p.signal_id===x.id)&&<Pressable onPress={()=>openPaper(x.id)} disabled={!!paperBusy} style={s.paperButton}><Text style={s.paperButtonText}>{paperBusy===x.id?"OPENING...":"OPEN 1% RISK PAPER POSITION"}</Text></Pressable>}
   {x.status==="active"&&x.symbol!=="BTCUSDT"&&<Text style={s.meta}>Paper execution for this instrument is pending its verified market-data feed.</Text>}
   {x.status === "active" ? (() => {
    const check = validateSignalDraft({
     direction: x.direction, entryMin: x.entry_min, entryMax: x.entry_max,
     stopLoss: x.stop_loss, takeProfit1: x.take_profit_1, takeProfit2: x.take_profit_2,
    }, true);
    return check.valid
     ? <Text style={s.meta}>Validated TP1 risk / reward: 1:{check.calculatedRiskReward?.toFixed(2)}</Text>
     : <Text style={s.riskWarning}>RISK REVIEW REQUIRED · {check.errors.join(" ")}</Text>;
   })() : null}
  </View>)}
  <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
 </ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#F5F7FA"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#2563EB",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#2563EB",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#0F172A",fontSize:29,fontWeight:"700",marginTop:9},sub:{color:"#64748B",fontSize:12,lineHeight:19,marginTop:8},notice:{backgroundColor:"#EFF6FF",borderWidth:1,borderColor:"#BFDBFE",padding:14,marginTop:20,borderRadius:5},noticeTitle:{color:"#2563EB",fontSize:9,fontWeight:"900",letterSpacing:1},note:{color:"#64748B",fontSize:11,lineHeight:17,marginTop:7},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},section:{color:"#1E293B",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:10},count:{color:"#64748B",fontSize:9,marginTop:14},card:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E2E8F0",borderRadius:6,padding:11,marginTop:8},paperCard:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#BFDBFE",borderRadius:6,padding:15,marginTop:18},paperBalance:{color:"#0F172A",fontSize:24,fontWeight:"800",marginTop:10},paperPosition:{borderTopWidth:1,borderTopColor:"#E2E8F0",marginTop:12,paddingTop:10},paperButton:{borderWidth:1,borderColor:"#2563EB",padding:11,alignItems:"center",marginTop:12,borderRadius:4},paperButtonText:{color:"#2563EB",fontSize:9,fontWeight:"900",letterSpacing:1},symbol:{color:"#0F172A",fontSize:19,fontWeight:"800"},direction:{fontSize:10,fontWeight:"900",letterSpacing:1},meta:{color:"#64748B",fontSize:9,marginTop:7},grid:{flexDirection:"row",flexWrap:"wrap",marginTop:13},cell:{width:"50%",paddingVertical:5},label:{color:"#64748B",fontSize:8,letterSpacing:1},value:{color:"#0F172A",fontSize:13,fontWeight:"700",marginTop:5},rationale:{color:"#334155",fontSize:11,lineHeight:18,marginTop:10},researchBasis:{backgroundColor:"#EFF6FF",borderWidth:1,borderColor:"#BFDBFE",borderRadius:4,padding:11,marginTop:12},researchTitle:{color:"#2563EB",fontSize:8,fontWeight:"900",letterSpacing:1},error:{color:"#E58D8D",fontSize:12,marginTop:20},cardTitle:{color:"#0F172A",fontSize:14,fontWeight:"700"},riskWarning:{color:"#E5A06F",fontSize:10,lineHeight:16,marginTop:10},footer:{color:"#94A3B8",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
