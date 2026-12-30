import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { validateStoredSession } from "../lib/activation";

const departments = [
  { number:"01", title:"Market Intelligence", detail:"Market structure, technical analysis, watchlists and AI-assisted research framework.", tag:"ANALYSIS", route:"/intelligence", scope:"market_intelligence" },
  { number:"02", title:"Signals & Automation", detail:"Published entries, stop loss, take-profit levels and future broker execution tools.", tag:"EXECUTION", route:"/signals", scope:"signals" },
  { number:"03", title:"Research & Fundamental Intelligence", detail:"Central research outputs, fundamental news, Alchemist/MSNR and quantitative testing.", tag:"RESEARCH", route:"/research", scope:"quant_lab" },
  { number:"04", title:"Education Centre", detail:"Administrator-published videos, PDFs, courses and learning resources.", tag:"LEARNING", route:"/education", scope:"education" },
];

export default function DashboardScreen(){
 const router=useRouter();const [checking,setChecking]=useState(true);const [scope,setScope]=useState("full_ecosystem");const [error,setError]=useState("");
 useEffect(()=>{let mounted=true;validateStoredSession().then(session=>{if(!mounted)return;if(!session.valid){router.replace("/");return;}setScope(session.scope);setChecking(false);}).catch(reason=>{if(!mounted)return;setError(reason instanceof Error?reason.message:"Access verification failed.");setChecking(false);});return()=>{mounted=false;};},[router]);
 if(checking)return <View style={s.loading}><ActivityIndicator color="#D5AD62"/><Text style={s.loadingText}>VERIFYING PRIVATE ACCESS</Text></View>;
 if(error)return <View style={s.loading}><Text style={s.error}>{error}</Text></View>;
 const allowed=(item:{scope:string})=>scope==="full_ecosystem"||scope===item.scope||(item.scope==="quant_lab"&&scope==="fundamental_news");
 return <ScrollView style={s.screen} contentContainerStyle={s.content}>
 <Text style={s.overline}>NORTHBRIDGE · PRIVATE ECOSYSTEM</Text><Text style={s.title}>Intelligence{"\n"}at a higher standard.</Text><Text style={s.subtitle}>Your central command for market intelligence, signals, research and education.</Text>
 <View style={s.statusCard}><Text style={s.statusLabel}>ECOSYSTEM STATUS</Text><Text style={s.statusValue}>MEMBER PORTAL</Text><Text style={s.statusNote}>Your private licence has been verified. Some live services are still being integrated.</Text></View>
 <Text style={s.sectionTitle}>YOUR DEPARTMENTS</Text>
 {departments.map(item=>{const permitted=allowed(item);return <Pressable key={item.number} disabled={!permitted} onPress={()=>router.push(item.route as never)} style={({pressed})=>[s.card,!permitted&&s.lockedCard,pressed&&{opacity:.75}]}>
 <View style={s.cardTop}><Text style={s.number}>{item.number}</Text><Text style={s.tag}>{permitted?item.tag:"NOT INCLUDED"}</Text></View>
 <Text style={s.cardTitle}>{item.title}</Text><Text style={s.cardDetail}>{item.detail}</Text><View style={s.cardLine}/><Text style={s.openLabel}>{permitted?"OPEN DEPARTMENT  →":"LICENCE UPGRADE REQUIRED"}</Text>
 </Pressable>;})}
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},loading:{flex:1,backgroundColor:"#080D18",alignItems:"center",justifyContent:"center",padding:28},loadingText:{color:"#D5AD62",fontSize:10,letterSpacing:1.8,marginTop:14},error:{color:"#E8E5DD",fontSize:14,textAlign:"center"},content:{padding:22,paddingTop:34,paddingBottom:40,width:"100%",maxWidth:1120,alignSelf:"center"},overline:{color:"#D5AD62",fontSize:9,fontWeight:"700",letterSpacing:2.1},title:{color:"#F4F1E9",fontSize:34,lineHeight:39,fontWeight:"700",marginTop:18},subtitle:{color:"#929DB0",fontSize:13,lineHeight:21,marginTop:12,maxWidth:320},statusCard:{borderWidth:1,borderColor:"#354157",backgroundColor:"#0D1422",padding:17,marginTop:27,borderRadius:7},statusLabel:{color:"#8792A6",fontSize:9,letterSpacing:1.7,fontWeight:"700"},statusValue:{color:"#D5AD62",fontSize:15,fontWeight:"700",letterSpacing:1.1,marginTop:9},statusNote:{color:"#8792A6",fontSize:11,lineHeight:17,marginTop:7},sectionTitle:{color:"#E8E5DD",fontSize:11,fontWeight:"700",letterSpacing:1.8,marginTop:32,marginBottom:13},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:7,padding:17,marginBottom:12},lockedCard:{opacity:.55},cardTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},number:{color:"#D5AD62",fontSize:25,fontWeight:"300"},tag:{color:"#A7B0BE",borderWidth:1,borderColor:"#354157",paddingHorizontal:9,paddingVertical:5,fontSize:8,letterSpacing:1.2},cardTitle:{color:"#F4F1E9",fontSize:17,fontWeight:"600",marginTop:12},cardDetail:{color:"#929DB0",fontSize:11,lineHeight:18,marginTop:7},cardLine:{height:1,backgroundColor:"#263247",marginTop:17,marginBottom:11},openLabel:{color:"#D5AD62",fontSize:8,fontWeight:"700",letterSpacing:1.2},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.7,marginTop:22}});
