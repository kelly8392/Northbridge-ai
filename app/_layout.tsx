import { Stack } from "expo-router";
import { StatusBar } from "react-native";

export default function RootLayout() {
  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#080D18" />
      <Stack screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#080D18" },
        animation: "fade",
      }} />
    </>
  );
}
