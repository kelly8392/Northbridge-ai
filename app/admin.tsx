import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { ownerRequest } from "../lib/owner";
import { validateSignalDraft } from "../lib/signal-risk";

const BG = "#080D18";
const PANEL = "#0D1422";
const GOLD = "#D5AD62";
const MUTED = "#8792A6";

type Module = "signals" | "news" | "education";
const types = ["video", "pdf", "article", "audio", "image", "course", "quiz", "assignment", "announcement"];

function Field({ label, value, onChangeText, placeholder, multiline = false, keyboardType }: any) {
  return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#657086" multiline={multiline} keyboardType={keyboardType} style={[s.input, multiline && s.multiline]} /></View>;
}
function Choice({ values, selected, onSelect }: { values: string[]; selected: string; onSelect: (v: string) => void }) {
  return <View style={s.choices}>{values.map(v => <Pressable key={v} onPress={() => onSelect(v)} style={[s.choice, selected === v && s.choiceOn]}><Text style={[s.choiceText, selected === v && { color: GOLD }]}>{v.replaceAll("_", " ").toUpperCase()}</Text></Pressable>)}</View>;
}

export default function AdminWorkspace() {
  const router = useRouter();
  const [module, setModule] = useState<Module>("signals");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [symbol, setSymbol] = useState("XAUUSD");
  const [direction, setDirection] = useState("buy");
  const [timeframe, setTimeframe] = useState("H1");
  const [entryMin, setEntryMin] = useState("");
  const [entryMax, setEntryMax] = useState("");
  const [sl, setSl] = useState("");
  const [tp1, setTp1] = useState("");
  const [tp2, setTp2] = useState("");
  const [rr, setRr] = useState("");
  const [rationale, setRationale] = useState("");
  const [signalStatus, setSignalStatus] = useState("draft");
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [region, setRegion] = useState("Global");
  const [assetTags, setAssetTags] = useState("Forex, Gold, Crypto");
  const [impact, setImpact] = useState("medium");
  const [publishNews, setPublishNews] = useState(false);
  const [eduTitle, setEduTitle] = useState("");
  const [eduDescription, setEduDescription] = useState("");
  const [eduType, setEduType] = useState("video");
  const [eduUrl, setEduUrl] = useState("");
  const [publishEducation, setPublishEducation] = useState(false);

  async function save() {
    setBusy(true); setMessage("");
    try {
      if (module === "signals") {
        if (!symbol.trim() || !timeframe.trim()) throw new Error("Enter the trading pair and timeframe.");
        const numeric = (v: string) => v.trim() ? Number(v) : null;
        const values = [entryMin, entryMax, sl, tp1, tp2, rr].filter(v => v.trim()).map(Number);
        if (values.some(v => !Number.isFinite(v))) throw new Error("Price and risk/reward fields must be valid numbers.");
        const signalCheck = validateSignalDraft({
          direction,
          entryMin: numeric(entryMin),
          entryMax: numeric(entryMax),
          stopLoss: numeric(sl),
          takeProfit1: numeric(tp1),
          takeProfit2: numeric(tp2),
        }, signalStatus === "active");
        if (!signalCheck.valid) throw new Error(signalCheck.errors.join(" "));
        await ownerRequest("manage-market-content", {
          action: "signal", symbol, direction, timeframe, entry_min: numeric(entryMin), entry_max: numeric(entryMax),
          stop_loss: numeric(sl), take_profit_1: numeric(tp1), take_profit_2: numeric(tp2),
          risk_reward: signalCheck.calculatedRiskReward ?? numeric(rr),
          rationale, methodology: "Northbridge", status: signalStatus,
        });
        setMessage("Signal saved successfully.");
        setRationale("");
      } else if (module === "news") {
        if (!headline.trim()) throw new Error("Enter a news headline.");
        if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) throw new Error("Source URL must begin with https:// or http://.");
        await ownerRequest("manage-market-content", {
          action: "news", headline, summary, source_name: sourceName, source_url: sourceUrl,
          region, asset_tags: assetTags.split(",").map(x => x.trim()).filter(Boolean), impact, publish: publishNews,
        });
        setMessage(publishNews ? "News saved and published." : "News saved as a draft.");
        setHeadline(""); setSummary("");
      } else {
        if (!eduTitle.trim()) throw new Error("Enter a content title.");
        if (!eduUrl.trim()) throw new Error("Add a public content URL for now. Direct file uploads will be added with storage integration.");
        if (!/^https?:\/\//i.test(eduUrl)) throw new Error("Content URL must begin with https:// or http://.");
        await ownerRequest("manage-education", {
          action: "save", title: eduTitle, description: eduDescription, content_type: eduType,
          external_url: eduUrl, is_published: publishEducation,
        });
        setMessage(publishEducation ? "Education resource published." : "Education resource saved as a draft.");
        setEduTitle(""); setEduDescription(""); setEduUrl("");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "The content could not be saved.");
    } finally { setBusy(false); }
  }

  const tabs: { key: Module; title: string; sub: string }[] = [
    { key: "signals", title: "Signals", sub: "Create structured trade ideas" },
    { key: "news", title: "Fundamental news", sub: "Publish market developments" },
    { key: "education", title: "Education", sub: "Admin-only learning content" },
  ];

  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => router.back()}><Text style={s.back}>‹ BACK TO SOURCE</Text></Pressable>
    <Text style={s.eyebrow}>NORTHBRIDGE · PRIVATE ADMINISTRATION</Text>
    <Text style={s.title}>Admin workspace</Text>
    <Text style={s.subtitle}>Manage member-facing research, signals and education content.</Text>
    <View style={s.tabs}>{tabs.map(t => <Pressable key={t.key} onPress={() => { setModule(t.key); setMessage(""); }} style={[s.tab, module === t.key && s.tabOn]}><Text style={[s.tabTitle, module === t.key && { color: GOLD }]}>{t.title}</Text><Text style={s.tabSub}>{t.sub}</Text></Pressable>)}</View>
    <View style={s.panel}>
      {module === "signals" ? <>
        <Text style={s.section}>PUBLISH A MARKET SIGNAL</Text>
        <Field label="INSTRUMENT" value={symbol} onChangeText={setSymbol} placeholder="XAUUSD" />
        <Text style={s.label}>DIRECTION</Text><Choice values={["buy", "sell", "neutral"]} selected={direction} onSelect={setDirection} />
        <Field label="TIMEFRAME" value={timeframe} onChangeText={setTimeframe} placeholder="H1" />
        <View style={s.two}><View style={s.half}><Field label="ENTRY MIN" value={entryMin} onChangeText={setEntryMin} placeholder="Optional" keyboardType="decimal-pad" /></View><View style={s.half}><Field label="ENTRY MAX" value={entryMax} onChangeText={setEntryMax} placeholder="Optional" keyboardType="decimal-pad" /></View></View>
        <Field label="STOP LOSS" value={sl} onChangeText={setSl} placeholder="Price" keyboardType="decimal-pad" />
        <View style={s.two}><View style={s.half}><Field label="TAKE PROFIT 1" value={tp1} onChangeText={setTp1} placeholder="Price" keyboardType="decimal-pad" /></View><View style={s.half}><Field label="TAKE PROFIT 2" value={tp2} onChangeText={setTp2} placeholder="Price" keyboardType="decimal-pad" /></View></View>
        <Field label="RISK / REWARD (DRAFT ONLY)" value={rr} onChangeText={setRr} placeholder="Auto-calculated for active signals" keyboardType="decimal-pad" />
        <Text style={s.helper}>Active BUY/SELL signals are checked against the full entry zone and must achieve at least 1:2 at TP1. The displayed ratio is calculated by Northbridge.</Text>
        <Field label="ANALYST RATIONALE" value={rationale} onChangeText={setRationale} placeholder="Structure, confirmation, invalidation and risk notes..." multiline />
        <Text style={s.label}>PUBLICATION STATE</Text><Choice values={["draft", "active"]} selected={signalStatus} onSelect={setSignalStatus} />
      </> : module === "news" ? <>
        <Text style={s.section}>ADD FUNDAMENTAL NEWS</Text>
        <Field label="HEADLINE" value={headline} onChangeText={setHeadline} placeholder="News headline" />
        <Field label="SUMMARY / MARKET IMPLICATION" value={summary} onChangeText={setSummary} placeholder="Explain what happened and why markets may care..." multiline />
        <Field label="SOURCE NAME" value={sourceName} onChangeText={setSourceName} placeholder="Official source / publication" />
        <Field label="SOURCE URL" value={sourceUrl} onChangeText={setSourceUrl} placeholder="https://..." />
        <Field label="REGION" value={region} onChangeText={setRegion} placeholder="Global / US / UK..." />
        <Field label="ASSET TAGS (COMMA SEPARATED)" value={assetTags} onChangeText={setAssetTags} placeholder="Forex, Gold, BTC" />
        <Text style={s.label}>EXPECTED IMPACT</Text><Choice values={["low", "medium", "high"]} selected={impact} onSelect={setImpact} />
        <Text style={s.label}>PUBLISH NOW?</Text><Choice values={["draft", "publish"]} selected={publishNews ? "publish" : "draft"} onSelect={v => setPublishNews(v === "publish")} />
      </> : <>
        <Text style={s.section}>PUBLISH EDUCATION RESOURCE</Text>
        <Field label="RESOURCE TITLE" value={eduTitle} onChangeText={setEduTitle} placeholder="e.g. Understanding Market Structure" />
        <Field label="DESCRIPTION" value={eduDescription} onChangeText={setEduDescription} placeholder="What members will learn..." multiline />
        <Text style={s.label}>CONTENT TYPE</Text><Choice values={types} selected={eduType} onSelect={setEduType} />
        <Field label="CONTENT URL" value={eduUrl} onChangeText={setEduUrl} placeholder="https://... (video, PDF or article link)" />
        <Text style={s.helper}>This first version accepts hosted links. Secure in-app PDF/video uploads require a separate storage integration.</Text>
        <Text style={s.label}>PUBLISH NOW?</Text><Choice values={["draft", "publish"]} selected={publishEducation ? "publish" : "draft"} onSelect={v => setPublishEducation(v === "publish")} />
      </>}
      {!!message && <Text style={s.message}>{message}</Text>}
      <Pressable onPress={save} disabled={busy} style={s.save}>{busy ? <ActivityIndicator color={BG} /> : <Text style={s.saveText}>SAVE {module === "signals" ? "SIGNAL" : module === "news" ? "NEWS ITEM" : "RESOURCE"}</Text>}</Pressable>
    </View>
    <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
  </ScrollView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG }, content: { padding: 20, paddingTop: 40, paddingBottom: 50, width: "100%", maxWidth: 1080, alignSelf: "center" },
  back: { color: GOLD, fontSize: 10, fontWeight: "800", letterSpacing: 1.3, marginBottom: 26 },
  eyebrow: { color: GOLD, fontSize: 9, fontWeight: "800", letterSpacing: 2 },
  title: { color: "#F4F1E9", fontSize: 29, fontWeight: "700", marginTop: 8 },
  subtitle: { color: MUTED, fontSize: 12, lineHeight: 19, marginTop: 7 },
  tabs: { gap: 8, marginTop: 22 }, tab: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#263247", borderRadius: 5, padding: 13 },
  tabOn: { borderColor: GOLD, backgroundColor: "#171A20" }, tabTitle: { color: "#E8E5DD", fontSize: 12, fontWeight: "700" }, tabSub: { color: MUTED, fontSize: 9, marginTop: 4 },
  panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#263247", borderRadius: 6, padding: 15, marginTop: 15 },
  section: { color: "#F4F1E9", fontSize: 11, fontWeight: "900", letterSpacing: 1.2, marginBottom: 5 },
  field: { marginTop: 13, flex: 1 }, label: { color: "#B8C0CE", fontSize: 9, fontWeight: "800", letterSpacing: 1.1, marginTop: 14, marginBottom: 7 },
  input: { minHeight: 46, borderWidth: 1, borderColor: "#354157", borderRadius: 4, color: "#F4F1E9", paddingHorizontal: 11, backgroundColor: BG, fontSize: 12 },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 11 },
  two: { flexDirection: "row", gap: 9 }, half: { flex: 1 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 2 },
  choice: { borderWidth: 1, borderColor: "#354157", borderRadius: 4, paddingHorizontal: 9, paddingVertical: 8 },
  choiceOn: { borderColor: GOLD, backgroundColor: "#282317" }, choiceText: { color: MUTED, fontSize: 8, fontWeight: "800" },
  helper: { color: MUTED, fontSize: 10, lineHeight: 16, marginTop: 9 },
  message: { color: GOLD, fontSize: 11, lineHeight: 17, marginTop: 14 },
  save: { minHeight: 49, backgroundColor: GOLD, borderRadius: 4, alignItems: "center", justifyContent: "center", marginTop: 18 },
  saveText: { color: BG, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  footer: { color: "#657086", fontSize: 9, textAlign: "center", letterSpacing: 1.4, marginTop: 28 },
});
