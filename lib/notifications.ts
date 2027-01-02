import {Platform} from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import {callMemberFunction} from "./activation";
export type MemberNotification={id:string;notification_type:"market_news"|"signal"|"account"|"system";title:string;body:string;data:Record<string,unknown>;created_at:string;read_at:string|null};
export type NotificationPreferences={in_app_enabled:boolean;push_enabled:boolean;news_enabled:boolean;signals_enabled:boolean;account_enabled:boolean};
export async function enablePushNotifications(){
 if(Platform.OS==="web")throw new Error("Push notifications are available in the installed mobile app, not the web preview.");
 if(Platform.OS==="android")await Notifications.setNotificationChannelAsync("northbridge-alerts",{name:"Northbridge alerts",importance:Notifications.AndroidImportance.HIGH,sound:"default",vibrationPattern:[0,250,250,250]});
 let permission=await Notifications.getPermissionsAsync();
 if(!permission.granted)permission=await Notifications.requestPermissionsAsync();
 if(!permission.granted)throw new Error("Notification permission was not granted. Enable it in Android app settings to receive alerts.");
 const projectId=Constants.expoConfig?.extra?.eas?.projectId??Constants.easConfig?.projectId;
 if(!projectId)throw new Error("Expo project ID is missing from the app configuration.");
 const token=await Notifications.getExpoPushTokenAsync({projectId});
 await callMemberFunction("member-notifications",{action:"register_push",expo_push_token:token.data});
 await callMemberFunction("member-notifications",{action:"preferences",push_enabled:true});
 return true;
}
export async function disablePushNotifications(){
 await callMemberFunction("member-notifications",{action:"disable_push"});
 await callMemberFunction("member-notifications",{action:"preferences",push_enabled:false});
}
