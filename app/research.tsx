import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getPublicContent } from "../lib/market";
type News={id:string;headline:string;summary:string|null;source_name:string|null;source_url:string|null;region:string|null;asset_tags:string[];impact:string|null;published_at:string|null};
type Result={news:News[]};
export default function ResearchScreen(){
 const router=useRouter();const [items,setItems]=useState<News[]>([]);const [busy,setBusy]=useState(true);const [error,setError]=useState("");
 const load=useCallback(async()=>{setError("");try{const r=await getPublicContent<Result>("list-market-content?section=news");setItems(r.news??[]);}catch(e){setError(e instanceof Error?e.message:"Research feed unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#D5AD62"/>}>
 <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable><Text style={s.eyebrow}>NORTHBRIDGE · RESEARCH DIVISION</Text><Text style={s.title}>Fundamental news</Text><Text style={s.sub}>Curated market developments and their potential implications for currencies, commodities and digital assets.</Text>
 <Text style={s.section}>MARKET NEWS</Text>
 {busy?<ActivityIndicator color="#D5AD62" style={{marginTop:25}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>No published news yet</Text><Text style={s.note}>Administrator-published news will appear here.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
 <View style={s.row}><Text style={s.tag}>{(x.impact||"UPDATE").toUpperCase()} IMPACT</Text><Text style={s.meta}>{x.region||"Global"}</Text></View>
 <Text style={s.headline}>{x.headline}</Text><Text style={s.note}>{x.summary||"No summary supplied."}</Text>
 <Text style={s.meta}>{x.source_name||"Source not specified"}{x.published_at?" · "+new Date(x.published_at).toLocaleString():""}</Text>
 {!!x.asset_tags?.length&&<Text style={s.tags}>{x.asset_tags.join("  ·  ")}</Text>}
 </View>)}
 <View style={s.divider}/><Text style={s.titleSmall}>Quantitative research lab</Text><Text style={s.sub}>A research workspace for testing hypotheses, measuring strategy performance and examining risk. The calculation core is in place; dataset import and the interactive lab are next.</Text>
 <View style={s.card}><Text style={s.cardTitle}>Research tools · In development</Text><Text style={s.note}>The backtest calculation core now supports OHLCV candles, next-bar entries, stop/target handling, position sizing, spread, slippage, commission, expectancy and drawdown metrics. Historical dataset import, strategy configuration, saved runs and visual reports are still in development. No performance figures are fabricated or presented as live results.</Text></View>
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#D5AD62",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#D5AD62",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#F4F1E9",fontSize:29,fontWeight:"700",marginTop:9},titleSmall:{color:"#F4F1E9",fontSize:22,fontWeight:"700",marginTop:22},sub:{color:"#929DB0",fontSize:12,lineHeight:19,marginTop:8},section:{color:"#E8E5DD",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:4},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:15,marginTop:10},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},tag:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:1},meta:{color:"#8792A6",fontSize:9,marginTop:9},headline:{color:"#F4F1E9",fontSize:15,fontWeight:"700",lineHeight:22,marginTop:12},note:{color:"#AAB3C1",fontSize:11,lineHeight:18,marginTop:8},tags:{color:"#D5AD62",fontSize:9,marginTop:11},cardTitle:{color:"#F4F1E9",fontSize:13,fontWeight:"700"},divider:{height:1,backgroundColor:"#263247",marginTop:25},error:{color:"#E58D8D",fontSize:12,marginTop:20},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
