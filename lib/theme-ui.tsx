import React from "react";
import {ActivityIndicator as RNActivityIndicator,Pressable as RNPressable,ScrollView as RNScrollView,Text as RNText,TextInput as RNTextInput,View as RNView,SafeAreaView as RNSafeAreaView,StyleSheet} from "react-native";
import type {ActivityIndicatorProps,PressableProps,ScrollViewProps,TextProps,TextInputProps,ViewProps,ViewStyle,PressableStateCallbackType} from "react-native";
import {useAppTheme} from "./theme";
const backgrounds:Record<string,string>={"#F5F7FA":"#0B1220","#FFFFFF":"#172235","#FFF":"#172235","#fff":"#172235","#EFF6FF":"#1E3A5F","#DBEAFE":"#1E3A5F"};
const borders:Record<string,string>={"#DCE3EC":"#334155","#E2E8F0":"#334155","#CBD5E1":"#475569","#D5DDE7":"#475569","#E7EBF1":"#334155"};
const texts:Record<string,string>={"#17243A":"#F1F5F9","#0F172A":"#F1F5F9","#1E293B":"#E2E8F0","#334155":"#CBD5E1","#475569":"#CBD5E1","#526176":"#CBD5E1","#5D6B7E":"#AAB8CA","#64748B":"#AAB8CA","#66758A":"#AAB8CA","#7C8999":"#94A3B8","#8995A5":"#94A3B8","#94A3B8":"#94A3B8","#2456A6":"#93C5FD","#2563EB":"#60A5FA","#A77B2C":"#D6B66D"};
function mapped(style:any,dark:boolean){if(!dark)return style;const flat=StyleSheet.flatten(style);if(!flat)return style;const out:any={...flat};for(const key of ["backgroundColor","borderColor","borderTopColor","borderBottomColor","borderLeftColor","borderRightColor"]){const v=out[key];if(typeof v==="string")out[key]=backgrounds[v]??borders[v]??v;}if(typeof out.color==="string")out.color=texts[out.color]??out.color;return out;}
export function Text(props:TextProps){const {isDark}=useAppTheme();return <RNText {...props} style={mapped(props.style,isDark)}/>;}
export function View(props:ViewProps){const {isDark}=useAppTheme();return <RNView {...props} style={mapped(props.style,isDark)}/>;}
export function ScrollView(props:ScrollViewProps){const {isDark}=useAppTheme();return <RNScrollView {...props} style={mapped(props.style,isDark)} contentContainerStyle={mapped(props.contentContainerStyle,isDark)}/>;}
export function SafeAreaView(props:ViewProps){const {isDark}=useAppTheme();return <RNSafeAreaView {...props} style={mapped(props.style,isDark)}/>;}
export function TextInput(props:TextInputProps){const {isDark}=useAppTheme();return <RNTextInput {...props} style={mapped(props.style,isDark)} placeholderTextColor={isDark&&(!props.placeholderTextColor||props.placeholderTextColor==="#94A3B8")?"#94A3B8":props.placeholderTextColor}/>;}
export function Pressable(props:PressableProps){const {isDark}=useAppTheme();const sourceStyle=props.style;const style=typeof sourceStyle==="function"?(state:PressableStateCallbackType)=>mapped(sourceStyle(state),isDark):mapped(sourceStyle,isDark);return <RNPressable {...props} style={style}/>;}
export function ActivityIndicator(props:ActivityIndicatorProps){return <RNActivityIndicator {...props}/>;}
