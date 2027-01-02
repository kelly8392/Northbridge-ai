import {Stack} from "expo-router";
import {StatusBar} from "react-native";
import * as Notifications from "expo-notifications";
import {ThemeProvider,useAppTheme} from "../lib/theme";
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:true})});
function Navigation(){const {isDark}=useAppTheme();return <><StatusBar barStyle={isDark?"light-content":"dark-content"}/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:isDark?"#0B1220":"#F5F7FA"},animation:"fade"}}/></>}
export default function RootLayout(){return <ThemeProvider><Navigation/></ThemeProvider>}
