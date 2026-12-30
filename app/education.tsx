import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getPublicContent } from "../lib/market";
type Resource={id:string;title:string;description:string|null;content_type:string;external_url:string|null;storage_path:string|null;department:string;published_at:string|null};
type Result={content:Resource[]};
export default function EducationScreen(){
 const router=useRouter();const [items,setItems]=useState<Resource[]>([]);const [busy,setBusy]=useState(true);const [error,setError]=useState("");
 const load=useCallback(async()=>{setError("");try{const r=await getPublicContent<Result>("list-education");setItems(r.content??[]);}catch(e){setError(e instanceof Error?e.message:"Education resources unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 async function open(url:string|null){if(!url)return;try{await Linking.openURL(url);}catch{setError("This resource link could not be opened.");}}
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#D5AD62"/>}>
 <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable><Text style={s.eyebrow}>NORTHBRIDGE · LEARNING DIVISION</Text><Text style={s.title}>Education centre</Text><Text style={s.sub}>Structured learning resources published by Northbridge administrators.</Text>
 <View style={s.notice}><Text style={s.noticeTitle}>ADMIN-CURATED LIBRARY</Text><Text style={s.note}>Only authorised administrators can publish learning materials. Members can browse published resources here.</Text></View>
 <Text style={s.section}>LEARNING LIBRARY</Text>
 {busy?<ActivityIndicator color="#D5AD62" style={{marginTop:25}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<View style={s.card}><Text style={s.cardTitle}>The library is being prepared</Text><Text style={s.note}>Videos, PDFs, courses and articles will appear here when an administrator publishes them.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
 <View style={s.row}><Text style={s.type}>{x.content_type.toUpperCase()}</Text><Text style={s.meta}>{x.published_at?new Date(x.published_at).toLocaleDateString():""}</Text></View>
 <Text style={s.cardTitle}>{x.title}</Text><Text style={s.note}>{x.description||"Northbridge learning resource."}</Text>
 {x.external_url?<Pressable onPress={()=>open(x.external_url)} style={s.open}><Text style={s.openText}>OPEN RESOURCE ↗</Text></Pressable>:<Text style={s.meta}>Resource file not yet attached.</Text>}
 </View>)}
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080D18"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#D5AD62",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#D5AD62",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#F4F1E9",fontSize:29,fontWeight:"700",marginTop:9},sub:{color:"#929DB0",fontSize:12,lineHeight:19,marginTop:8},notice:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#80683B",padding:14,marginTop:20,borderRadius:5},noticeTitle:{color:"#D5AD62",fontSize:9,fontWeight:"900",letterSpacing:1},note:{color:"#929DB0",fontSize:11,lineHeight:17,marginTop:7},section:{color:"#E8E5DD",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:4},card:{backgroundColor:"#0D1422",borderWidth:1,borderColor:"#263247",borderRadius:6,padding:15,marginTop:10},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},type:{color:"#D5AD62",fontSize:8,fontWeight:"900",letterSpacing:1},meta:{color:"#8792A6",fontSize:9,marginTop:8},cardTitle:{color:"#F4F1E9",fontSize:14,fontWeight:"700",marginTop:10},open:{borderWidth:1,borderColor:"#D5AD62",padding:11,alignItems:"center",marginTop:13,borderRadius:4},openText:{color:"#D5AD62",fontSize:9,fontWeight:"900",letterSpacing:1},error:{color:"#E58D8D",fontSize:12,marginTop:20},footer:{color:"#657086",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
