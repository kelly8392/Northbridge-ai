import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { validateStoredSession } from "../lib/activation";

const departments = [
  { number: "01", title: "Market Intelligence", detail: "Market scanning, technical analysis and AI insights.", tag: "ANALYSIS" },
  { number: "02", title: "Signals & Automation", detail: "Structured signals and optional connected-account execution.", tag: "SIGNALS" },
  { number: "03", title: "News & Quant Research", detail: "Fundamental news, economic events and strategy research.", tag: "RESEARCH" },
  { number: "04", title: "Education Centre", detail: "Administrator-published videos, PDFs and learning resources.", tag: "LEARNING" },
];

export default function DashboardScreen() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [scope, setScope] = useState("full_ecosystem");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    validateStoredSession().then((session) => {
      if (!mounted) return;
      if (!session.valid) {
        router.replace("/");
        return;
      }
      setScope(session.scope);
      setChecking(false);
    }).catch((reason: unknown) => {
      if (!mounted) return;
      setError(reason instanceof Error ? reason.message : "Access verification failed.");
      setChecking(false);
    });
    return () => { mounted = false; };
  }, [router]);

  if (checking) return <View style={styles.loading}><ActivityIndicator color="#D5AD62" /><Text style={styles.loadingText}>VERIFYING PRIVATE ACCESS</Text></View>;
  if (error) return <View style={styles.loading}><Text style={styles.error}>{error}</Text></View>;

  const allowed = (department: string) => scope === "full_ecosystem" || scope === department;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.overline}>NORTHBRIDGE · PRIVATE ECOSYSTEM</Text>
      <Text style={styles.title}>Intelligence{"\n"}at a higher standard.</Text>
      <Text style={styles.subtitle}>Your central command for market intelligence, signals, research and education.</Text>
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>ECOSYSTEM STATUS</Text>
        <Text style={styles.statusValue}>FOUNDATION BUILD</Text>
        <Text style={styles.statusNote}>Private licence verified. Live market services remain under development.</Text>
      </View>
      <Text style={styles.sectionTitle}>YOUR DEPARTMENTS</Text>
      {departments.map((item, index) => {
        const scopes = ["market_intelligence", "signals", "quant_lab", "education"];
        const permitted = allowed(scopes[index]) || (index === 2 && allowed("fundamental_news"));
        return (
          <View key={item.number} style={[styles.card, !permitted && styles.lockedCard]}>
            <View style={styles.cardTop}>
              <Text style={styles.number}>{item.number}</Text>
              <Text style={styles.tag}>{permitted ? item.tag : "NOT INCLUDED"}</Text>
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDetail}>{item.detail}</Text>
            <View style={styles.cardLine} />
            <Text style={styles.openLabel}>{permitted ? "MODULE FRAMEWORK · IN DEVELOPMENT" : "LICENCE UPGRADE REQUIRED"}</Text>
          </View>
        );
      })}
      <Text style={styles.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#080D18" },
  loading: { flex: 1, backgroundColor: "#080D18", alignItems: "center", justifyContent: "center", padding: 28 },
  loadingText: { color: "#D5AD62", fontSize: 10, letterSpacing: 1.8, marginTop: 14 },
  error: { color: "#E8E5DD", fontSize: 14, textAlign: "center" },
  content: { padding: 22, paddingTop: 34, paddingBottom: 40 },
  overline: { color: "#D5AD62", fontSize: 9, fontWeight: "700", letterSpacing: 2.1 },
  title: { color: "#F4F1E9", fontSize: 34, lineHeight: 39, fontWeight: "700", marginTop: 18 },
  subtitle: { color: "#929DB0", fontSize: 13, lineHeight: 21, marginTop: 12, maxWidth: 320 },
  statusCard: { borderWidth: 1, borderColor: "#354157", backgroundColor: "#0D1422", padding: 17, marginTop: 27, borderRadius: 7 },
  statusLabel: { color: "#8792A6", fontSize: 9, letterSpacing: 1.7, fontWeight: "700" },
  statusValue: { color: "#D5AD62", fontSize: 15, fontWeight: "700", letterSpacing: 1.1, marginTop: 9 },
  statusNote: { color: "#8792A6", fontSize: 11, lineHeight: 17, marginTop: 7 },
  sectionTitle: { color: "#E8E5DD", fontSize: 11, fontWeight: "700", letterSpacing: 1.8, marginTop: 32, marginBottom: 13 },
  card: { backgroundColor: "#0D1422", borderWidth: 1, borderColor: "#263247", borderRadius: 7, padding: 17, marginBottom: 12 },
  lockedCard: { opacity: 0.55 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  number: { color: "#D5AD62", fontSize: 25, fontWeight: "300" },
  tag: { color: "#A7B0BE", borderWidth: 1, borderColor: "#354157", paddingHorizontal: 9, paddingVertical: 5, fontSize: 8, letterSpacing: 1.2 },
  cardTitle: { color: "#F4F1E9", fontSize: 17, fontWeight: "600", marginTop: 12 },
  cardDetail: { color: "#929DB0", fontSize: 11, lineHeight: 18, marginTop: 7 },
  cardLine: { height: 1, backgroundColor: "#263247", marginTop: 17, marginBottom: 11 },
  openLabel: { color: "#D5AD62", fontSize: 8, fontWeight: "700", letterSpacing: 1.2 },
  footer: { color: "#657086", fontSize: 9, textAlign: "center", letterSpacing: 1.7, marginTop: 22 },
});
