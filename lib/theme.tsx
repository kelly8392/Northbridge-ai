import React,{createContext,useContext,useEffect,useMemo,useState} from "react";
import {Appearance,useColorScheme} from "react-native";
import * as SecureStore from "./secure-storage";
export type ThemeMode="light"|"dark"|"system";
type ThemeContextValue={mode:ThemeMode;isDark:boolean;setMode:(mode:ThemeMode)=>void};
const ThemeContext=createContext<ThemeContextValue>({mode:"system",isDark:false,setMode:()=>{}});
const KEY="northbridge_theme_mode";
export function ThemeProvider({children}:{children:React.ReactNode}){
 const system=useColorScheme(),[mode,setModeState]=useState<ThemeMode>("system"),[hydrated,setHydrated]=useState(false);
 useEffect(()=>{let live=true;SecureStore.getItemAsync(KEY).then(value=>{if(live&&["light","dark","system"].includes(value??""))setModeState(value as ThemeMode);if(live)setHydrated(true);}).catch(()=>{});return()=>{live=false;};},[]);
 useEffect(()=>{if(!hydrated)return;Appearance.setColorScheme(mode==="system"?"unspecified":mode);SecureStore.setItemAsync(KEY,mode).catch(()=>{});},[mode,hydrated]);
 const value=useMemo(()=>({mode,isDark:mode==="dark"||(mode==="system"&&system==="dark"),setMode:setModeState}),[mode,system]);
 return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function useAppTheme(){return useContext(ThemeContext);}
