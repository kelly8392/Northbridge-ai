import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getPublicContent, postPublicContent } from "../lib/market";
type Resource={id:string;title:string;description:string|null;content_type:string;external_url:string|null;storage_path:string|null;department:string;published_at:string|null;duration_minutes?:number|null;learning_objectives?:string[];lesson_order?:number;progress?:{status:string;progress_seconds:number;completed_at:string|null}};
type Course={id:string;title:string;description:string|null;learning_objectives:string[];published_at:string|null;lessons:Resource[]};
type Result={content:Resource[];courses:Course[]};
export default function EducationScreen(){
 const router=useRouter();const [items,setItems]=useState<Resource[]>([]);const [courses,setCourses]=useState<Course[]>([]);const [busy,setBusy]=useState(true);const [error,setError]=useState("");const [progressBusy,setProgressBusy]=useState("");
 const load=useCallback(async()=>{setError("");try{const r=await getPublicContent<Result>("list-education");setItems(r.content??[]);setCourses(r.courses??[]);}catch(e){setError(e instanceof Error?e.message:"Education resources unavailable.");}finally{setBusy(false);}},[]);
 useEffect(()=>{load();},[load]);
 async function open(url:string|null){if(!url)return;try{await Linking.openURL(url);}catch{setError("This resource link could not be opened.");}}
 async function markComplete(lessonId:string){
  setProgressBusy(lessonId);setError("");
  try{await postPublicContent("update-education-progress",{lesson_id:lessonId,status:"completed",progress_seconds:0});await load();}
  catch(e){setError(e instanceof Error?e.message:"Lesson progress could not be saved.");}
  finally{setProgressBusy("");}
 }
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor="#2563EB"/>}>
 <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ DASHBOARD</Text></Pressable><Text style={s.eyebrow}>NORTHBRIDGE · LEARNING DIVISION</Text><Text style={s.title}>Education centre</Text><Text style={s.sub}>Structured learning resources published by Northbridge administrators.</Text>
 <View style={s.notice}><Text style={s.noticeTitle}>ADMIN-CURATED LIBRARY</Text><Text style={s.note}>Only authorised administrators can publish learning materials. Members can browse published resources here.</Text></View>
 <Text style={s.section}>COURSES & LESSONS</Text>
 {courses.length===0?<View style={s.card}><Text style={s.note}>No published courses yet.</Text></View>:courses.map(course=><View key={course.id} style={s.card}>
  <View style={s.row}><Text style={s.type}>COURSE</Text><Text style={s.meta}>{course.lessons.length} LESSONS</Text></View>
  <Text style={s.cardTitle}>{course.title}</Text><Text style={s.note}>{course.description||"Northbridge structured course."}</Text>
  {!!course.learning_objectives?.length&&course.learning_objectives.map((objective,index)=><Text key={index} style={s.meta}>• {objective}</Text>)}
  {course.lessons.map(lesson=><View key={lesson.id} style={{borderTopWidth:1,borderTopColor:"#E2E8F0",marginTop:12,paddingTop:10}}>
   <View style={s.row}><Text style={s.type}>LESSON {lesson.lesson_order??""} · {lesson.content_type.toUpperCase()}</Text><Text style={s.meta}>{lesson.progress?.status==="completed"?"COMPLETED":lesson.duration_minutes?lesson.duration_minutes+" MIN":""}</Text></View>
   <Text style={s.cardTitle}>{lesson.title}</Text><Text style={s.note}>{lesson.description||"Lesson resource."}</Text>
   {lesson.external_url?<Pressable onPress={()=>open(lesson.external_url)} style={s.open}><Text style={s.openText}>OPEN LESSON ↗</Text></Pressable>:<Text style={s.meta}>Lesson file not yet attached.</Text>}
   {lesson.progress?.status!=="completed"&&<Pressable onPress={()=>markComplete(lesson.id)} disabled={progressBusy===lesson.id} style={s.open}><Text style={s.openText}>{progressBusy===lesson.id?"SAVING...":"MARK COMPLETED"}</Text></Pressable>}
  </View>)}
 </View>)}
 <Text style={s.section}>STANDALONE LEARNING LIBRARY</Text>
 {busy?<ActivityIndicator color="#2563EB" style={{marginTop:25}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0&&courses.length===0?<View style={s.card}><Text style={s.cardTitle}>The library is being prepared</Text><Text style={s.note}>Videos, PDFs, courses and articles will appear here when an administrator publishes them.</Text></View>:items.map(x=><View key={x.id} style={s.card}>
 <View style={s.row}><Text style={s.type}>{x.content_type.toUpperCase()}</Text><Text style={s.meta}>{x.published_at?new Date(x.published_at).toLocaleDateString():""}</Text></View>
 <Text style={s.cardTitle}>{x.title}</Text><Text style={s.note}>{x.description||"Northbridge learning resource."}</Text>
 {x.external_url?<Pressable onPress={()=>open(x.external_url)} style={s.open}><Text style={s.openText}>OPEN RESOURCE ↗</Text></Pressable>:<Text style={s.meta}>Resource file not yet attached.</Text>}
 </View>)}
 <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text></ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#F5F7FA"},content:{padding:20,paddingTop:38,paddingBottom:45},back:{color:"#2563EB",fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:25},eyebrow:{color:"#2563EB",fontSize:9,fontWeight:"800",letterSpacing:2},title:{color:"#0F172A",fontSize:29,fontWeight:"700",marginTop:9},sub:{color:"#64748B",fontSize:12,lineHeight:19,marginTop:8},notice:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#BFDBFE",padding:14,marginTop:20,borderRadius:5},noticeTitle:{color:"#2563EB",fontSize:9,fontWeight:"900",letterSpacing:1},note:{color:"#64748B",fontSize:11,lineHeight:17,marginTop:7},section:{color:"#1E293B",fontSize:10,fontWeight:"800",letterSpacing:1.3,marginTop:25,marginBottom:4},card:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E2E8F0",borderRadius:6,padding:15,marginTop:10},row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},type:{color:"#2563EB",fontSize:8,fontWeight:"900",letterSpacing:1},meta:{color:"#64748B",fontSize:9,marginTop:8},cardTitle:{color:"#0F172A",fontSize:14,fontWeight:"700",marginTop:10},open:{borderWidth:1,borderColor:"#2563EB",padding:11,alignItems:"center",marginTop:13,borderRadius:4},openText:{color:"#2563EB",fontSize:9,fontWeight:"900",letterSpacing:1},error:{color:"#E58D8D",fontSize:12,marginTop:20},footer:{color:"#94A3B8",fontSize:9,textAlign:"center",letterSpacing:1.4,marginTop:30}});
