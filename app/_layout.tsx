import {Stack} from "expo-router";
import {StatusBar} from "react-native";
import {ThemeProvider,useAppTheme} from "../lib/theme";
function Navigation(){const {isDark}=useAppTheme();return <><StatusBar barStyle={isDark?"light-content":"dark-content"} backgroundColor={isDark?"#0B1220":"#F5F7FA"}/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:isDark?"#0B1220":"#F5F7FA"},animation:"fade"}}/></>}
export default function RootLayout(){return <ThemeProvider><Navigation/></ThemeProvider>}
