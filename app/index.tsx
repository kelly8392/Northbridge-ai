import { useState } from "react";
import {
  ActivityIndicator, Alert, Keyboard, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useRouter } from "expo-router";
import { activateWithCode } from "../lib/activation";

const GOLD = "#D5AD62";
const MUTED = "#8792A6";

export default function ActivationScreen() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleActivate() {
    Keyboard.dismiss();
    if (!code.trim()) {
      Alert.alert("Activation code required", "Enter the code issued by Northbridge Source.");
      return;
    }
    setLoading(true);
    try {
      await activateWithCode(code);
      router.replace("/dashboard");
    } catch (error) {
      Alert.alert("Activation unsuccessful", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.brandMark}>
          <Text style={styles.brandN}>N</Text>
          <View style={styles.markLine} />
        </View>
        <Text style={styles.eyebrow}>NORTHBRIDGE</Text>
        <Text style={styles.title}>MARKET{"\n"}ECOSYSTEM</Text>
        <Text style={styles.subtitle}>Markets. Intelligence. Discipline.</Text>
        <View style={styles.rule} />
        <Text style={styles.sectionLabel}>PRIVATE ACCESS</Text>
        <Text style={styles.heading}>Activate your application</Text>
        <Text style={styles.description}>
          Enter the activation code issued directly by Northbridge Source to unlock your authorised modules.
        </Text>
        <Text style={styles.inputLabel}>ACTIVATION CODE</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="NB-XXXXXXXX-XXXXXXXX-XXXXXXXX"
          placeholderTextColor="#657086"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={32}
          editable={!loading}
          returnKeyType="done"
          onSubmitEditing={handleActivate}
          style={styles.input}
        />
        <Pressable accessibilityRole="button" onPress={handleActivate} disabled={loading}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.buttonDisabled]}>
          {loading ? <ActivityIndicator color="#111722" /> : <Text style={styles.buttonText}>VERIFY ACTIVATION</Text>}
        </Pressable>
        <View style={styles.footer}>
          <View style={styles.statusDot} />
          <Text style={styles.footerText}>PRIVATE DISTRIBUTION · OWNER AUTHORISED</Text>
        </View>
        <Text style={styles.version}>NORTHBRIDGE · BUILD 0.1.0</Text>
        <Pressable onPress={() => router.push("/source")} style={styles.ownerLink}>
          <Text style={styles.ownerLinkText}>NORTHBRIDGE SOURCE · OWNER ACCESS</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080D18" },
  container: { flex: 1, justifyContent: "center", paddingHorizontal: 28, paddingVertical: 30 },
  brandMark: { width: 58, height: 58, borderWidth: 1, borderColor: GOLD, alignItems: "center", justifyContent: "center", marginBottom: 22 },
  brandN: { color: GOLD, fontSize: 34, fontWeight: "300", letterSpacing: 2 },
  markLine: { position: "absolute", width: 36, height: 1, backgroundColor: GOLD, bottom: 10 },
  eyebrow: { color: GOLD, fontSize: 11, fontWeight: "700", letterSpacing: 4 },
  title: { color: "#F4F1E9", fontSize: 35, lineHeight: 39, fontWeight: "700", letterSpacing: 1.5, marginTop: 9 },
  subtitle: { color: MUTED, fontSize: 12, letterSpacing: 1.1, marginTop: 12 },
  rule: { height: 1, backgroundColor: "#263044", marginVertical: 34 },
  sectionLabel: { color: GOLD, fontSize: 10, fontWeight: "700", letterSpacing: 2.5 },
  heading: { color: "#F4F1E9", fontSize: 23, fontWeight: "600", marginTop: 10 },
  description: { color: MUTED, fontSize: 13, lineHeight: 21, marginTop: 9, marginBottom: 27 },
  inputLabel: { color: "#B8C0CE", fontSize: 10, fontWeight: "700", letterSpacing: 1.8, marginBottom: 10 },
  input: { height: 56, borderWidth: 1, borderColor: "#354157", borderRadius: 5, color: "#F4F1E9", paddingHorizontal: 16, fontSize: 14, letterSpacing: 1.2, backgroundColor: "#0D1422" },
  button: { height: 54, backgroundColor: GOLD, borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 16 },
  buttonPressed: { opacity: 0.82 },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: "#111722", fontSize: 11, fontWeight: "800", letterSpacing: 1.8 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 42 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: GOLD, marginRight: 9 },
  footerText: { color: "#8993A4", fontSize: 9, letterSpacing: 1.1 },
  version: { color: "#566174", fontSize: 9, textAlign: "center", letterSpacing: 1.4, marginTop: 24 },
  ownerLink: { alignSelf: "center", padding: 12, marginTop: 4 },
  ownerLinkText: { color: "#8792A6", fontSize: 8, fontWeight: "700", letterSpacing: 1.2 },
});
