import { useCallback, useEffect, useState } from "react";
import { Linking, ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getPublicContent } from "../lib/market";
import { validateSignalDraft } from "../lib/signal-risk";

type Signal = { id:string; symbol:string; direction:string; timeframe:string; entry_min:number|null; entry_max:number|null; stop_loss:number|null; take_profit_1:number|null; take_profit_2:number|null; risk_reward:number|null; rationale:string|null; methodology:string|null; status:string; valid_until:string|null; published_at:string|null; research_record_id:string|null; research:{id:string;domain:string;methodology_id:string;methodology_version:string;thesis:string;evidence:{id:string;statement:string;kind:string}[];counter_evidence:{id:string;statement:string;kind:string}[];sources:{source_key:string;publisher:string;url:string|null}[];quality_label:string;observed_at:string;expires_at:string|null;status:string;published_at:string|null}|null };
type Result = { signals:Signal[] };

export default function SignalsScreen(){
 const router=useRouter(); const [items,setItems]=useState<Signal[]>([]); const [busy,setBusy]=useState(true); const [error,setError]=useState("");
 const load=useCallback(async()=>{setError("");try{const r=await getPublicContent<Result>("list-market-content?section=signals");setItems(r.signals??[]);}catch(e){setError(e instanceof Error?e.message:"Signals unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#D5AD62"/>}>
  <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable>
  <Text style={s.eyebrow}>NORTHBRIDGE · EXECUTION DESK</Text><Text style={s.title}>Signals & automation</Text>
  <Text style={s.sub}>Structured trade ideas published by Northbridge. Always verify price and risk before execution.</Text>
  <View style={s.notice}><Text style={s.noticeTitle}>BROKER EXECUTION · NOT CONNECTED</Text><Text style={s.note}>Signals are view-only in this build. Broker linking, automated order execution and account-level risk controls are not yet enabled.</Text></View>
  <View style={s.row}><Text style={s.section}>PUBLISHED SIGNALS</Text><Text style={s.count}>{items.length} ITEMS</Text></View>
  {busy?<ActivityIndicator color="#D5AD62" style={{marginTop:30}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>No active signals</Text><Text style={s.note}>New signals will appear here after an administrator publishes them.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
   <View style={s.row}><Text style={s.symbol}>{x.symbol}</Text><Text style={[s.direction,{color:x.direction==="buy"?"#82C9A4":x.direction==="sell"?"#E58D8D":"#D5AD62"}]}>{x.direction.toUpperCase()}</Text></View>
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
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#D5AD62",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#D5AD62",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#F4F1E9",fontSize:29,fontWeight:"700",marginTop:9},sub:{color:"#929DB0",fontSize:12,lineHeight:19,marginTop:8},notice:{backgroundColor:"#171A20",borderWidth:1,borderColor:"#80683B",padding:14,marginTop:20,borderRadius:5},noticeTitle:{color:"#D5AD62",fontSize:9,fontWeight:"900",letterSpacing:1},note:{color:"#929DB0",fontSize:11,lineHeight:17,marginTop:7},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},section:{color:"#E8E5DD",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:10},count:{color:"#8792A6",fontSize:9,marginTop:14},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:15,marginTop:10},symbol:{color:"#F4F1E9",fontSize:19,fontWeight:"800"},direction:{fontSize:10,fontWeight:"900",letterSpacing:1},meta:{color:"#8792A6",fontSize:9,marginTop:7},grid:{flexDirection:"row",flexWrap:"wrap",marginTop:13},cell:{width:"50%",paddingVertical:8},label:{color:"#8792A6",fontSize:8,letterSpacing:1},value:{color:"#F4F1E9",fontSize:13,fontWeight:"700",marginTop:5},rationale:{color:"#C3CAD5",fontSize:11,lineHeight:18,marginTop:10},researchBasis:{backgroundColor:"#101D2D",borderWidth:1,borderColor:"#80683B",borderRadius:4,padding:11,marginTop:12},researchTitle:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:1},error:{color:"#E58D8D",fontSize:12,marginTop:20},cardTitle:{color:"#F4F1E9",fontSize:14,fontWeight:"700"},riskWarning:{color:"#E5A06F",fontSize:10,lineHeight:16,marginTop:10},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
