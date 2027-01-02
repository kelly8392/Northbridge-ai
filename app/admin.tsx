import { useState } from "react";
import { ActivityIndicator, Alert, StyleSheet } from "react-native";
import { Pressable, ScrollView, Text, TextInput, View } from "../lib/theme-ui";
import { useRouter } from "expo-router";
import { ownerRequest } from "../lib/owner";
import { validateSignalDraft } from "../lib/signal-risk";

const BG = "#F5F7FA";
const PANEL = "#FFFFFF";
const GOLD = "#2563EB";
const MUTED = "#64748B";

type Module = "market" | "signals" | "news" | "education" | "research";
const types = ["video", "pdf", "article", "audio", "image", "course", "quiz", "assignment", "announcement"];
const researchMethodOptions: Record<string, { id: string; version: string }[]> = {
  technical: [
    { id: "alchemist-msnr", version: "annotated-v1" },
    { id: "northbridge-technical-review", version: "template-v1" },
  ],
  fundamental: [{ id: "fundamental-event-analysis", version: "template-v1" }],
  quantitative: [{ id: "quantitative-study", version: "template-v1" }],
  market_intelligence: [{ id: "market-regime-review", version: "template-v1" }],
  strategy: [{ id: "strategy-evaluation", version: "template-v1" }],
  risk: [{ id: "risk-scenario-review", version: "template-v1" }],
  order_flow: [{ id: "exchange-order-flow", version: "venue-v1" }],
};

function Field({ label, value, onChangeText, placeholder, multiline = false, keyboardType }: any) {
  return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#94A3B8" multiline={multiline} keyboardType={keyboardType} style={[s.input, multiline && s.multiline]} /></View>;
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
  const [orderFlowMarketType, setOrderFlowMarketType] = useState("spot");
  const [direction, setDirection] = useState("buy");
  const [timeframe, setTimeframe] = useState("H1");
  const [entryMin, setEntryMin] = useState("");
  const [entryMax, setEntryMax] = useState("");
  const [sl, setSl] = useState("");
  const [tp1, setTp1] = useState("");
  const [tp2, setTp2] = useState("");
  const [rr, setRr] = useState("");
  const [rationale, setRationale] = useState("");
  const [researchRecordLink, setResearchRecordLink] = useState("");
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
  const [eduCourseId, setEduCourseId] = useState("");
  const [eduLessonOrder, setEduLessonOrder] = useState("1");
  const [eduDuration, setEduDuration] = useState("");
  const [eduObjectives, setEduObjectives] = useState("[]");
  const [publishEducation, setPublishEducation] = useState(false);
  const [researchDomain, setResearchDomain] = useState("technical");
  const [researchMethodId, setResearchMethodId] = useState("alchemist-msnr");
  const [researchSubject, setResearchSubject] = useState("XAUUSD");
  const [researchSubjectType, setResearchSubjectType] = useState("instrument");
  const [researchTimeframe, setResearchTimeframe] = useState("4H");
  const [researchThesis, setResearchThesis] = useState("");
  const [researchEvidence, setResearchEvidence] = useState(JSON.stringify([{ id: "evidence-1", kind: "observation", statement: "Replace with a specific, verifiable observation.", sourceIds: ["source-1"] }], null, 2));
  const [researchCounterEvidence, setResearchCounterEvidence] = useState("[]");
  const [researchSources, setResearchSources] = useState(JSON.stringify([{ source_key: "source-1", publisher: "Northbridge research dataset", retrieved_at: new Date().toISOString(), dataset_version: "dataset-v1" }], null, 2));
  const [researchSourceExcerpts, setResearchSourceExcerpts] = useState("[]");
  const [researchUncertainty, setResearchUncertainty] = useState("Data coverage is limited.");
  const [researchLimitations, setResearchLimitations] = useState("Replace with known limitations.");
  const [researchInvalidation, setResearchInvalidation] = useState("Reassess when new evidence contradicts this finding.");
  const [researchQuality, setResearchQuality] = useState("low");
  const [researchQualityRationale, setResearchQualityRationale] = useState("Initial analyst draft; not independently reviewed.");
  const [researchRecordId, setResearchRecordId] = useState("");
  const [researchStage, setResearchStage] = useState("draft");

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
          rationale, research_record_id: researchRecordLink.trim() || null, methodology: "Northbridge", status: signalStatus,
        });
        setMessage(signalStatus === "active" ? "Signal published successfully. It is now available in the member Signals feed." : "Signal saved as a draft. Publish it by selecting ACTIVE and submitting again.");
        setRationale(""); setResearchRecordLink("");
      } else if (module === "news") {
        if (!headline.trim()) throw new Error("Enter a news headline.");
        if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) throw new Error("Source URL must begin with https:// or http://.");
        await ownerRequest("manage-market-content", {
          action: "news", headline, summary, source_name: sourceName, source_url: sourceUrl,
          region, asset_tags: assetTags.split(",").map(x => x.trim()).filter(Boolean), impact, publish: publishNews,
        });
        setMessage(publishNews ? "News saved and published." : "News saved as a draft.");
        setHeadline(""); setSummary("");
      } else if (module === "education") {
        if (!eduTitle.trim()) throw new Error("Enter a content title.");
        if (eduType !== "course" && !eduUrl.trim()) throw new Error("Add a hosted content URL for this lesson. Direct file uploads will be added with storage integration.");
        if (eduUrl.trim() && !/^https?:\/\//i.test(eduUrl)) throw new Error("Content URL must begin with https:// or http://.");
        const objectives = JSON.parse(eduObjectives);
        if (!Array.isArray(objectives)) throw new Error("Learning objectives must be a JSON array.");
        const saved = await ownerRequest<{item:{id:string;content_type:string}}>("manage-education", {
          action: "save", title: eduTitle, description: eduDescription, content_type: eduType,
          external_url: eduUrl, is_published: publishEducation,
          course_id: eduType === "course" ? null : eduCourseId.trim() || null,
          lesson_order: Number(eduLessonOrder), duration_minutes: eduDuration.trim() ? Number(eduDuration) : null,
          learning_objectives: objectives,
        });
        if (eduType === "course") { setEduCourseId(saved.item.id); setMessage("Course saved. Its ID is ready for attaching lessons: " + saved.item.id); }
        else setMessage(publishEducation ? "Education resource published." : "Education resource saved as a draft.");
        setEduTitle(""); setEduDescription(""); setEduUrl("");
      } else if (module === "research") {
        if (!researchSubject.trim() || !researchThesis.trim()) throw new Error("Enter a research subject and thesis.");
        const evidence = JSON.parse(researchEvidence);
        const counterEvidence = JSON.parse(researchCounterEvidence);
        const sources = JSON.parse(researchSources);
        if (!Array.isArray(evidence) || !Array.isArray(counterEvidence) || !Array.isArray(sources)) throw new Error("Supporting evidence, counter-evidence and sources must each be valid JSON arrays.");
        const method = researchMethodOptions[researchDomain].find(item => item.id === researchMethodId) ?? researchMethodOptions[researchDomain][0];
        const result = await ownerRequest<{ id: string; status: string }>("manage-research", {
          action: "create",
          record: {
            domain: researchDomain, subject_type: researchSubjectType.trim(), subject_name: researchSubject.trim(),
            symbol: ["technical", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"].includes(researchDomain) ? researchSubject.trim().toUpperCase() : null, timeframe: researchTimeframe.trim() || null,
            methodology_id: method.id, methodology_version: method.version, observed_at: new Date().toISOString(),
            thesis: researchThesis, evidence, counter_evidence: counterEvidence, sources,
            uncertainty: researchUncertainty.split(/\r?\n/).map(x => x.trim()).filter(Boolean),
            limitations: researchLimitations.split(/\r?\n/).map(x => x.trim()).filter(Boolean),
            invalidation_conditions: researchInvalidation.split(/\r?\n/).map(x => x.trim()).filter(Boolean),
            quality_label: researchQuality, quality_rationale: researchQualityRationale,
          },
        });
        setResearchRecordId(result.id); setResearchStage(result.status);
        setMessage("Research draft saved. Record ID: " + result.id);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "The content could not be saved.");
    } finally { setBusy(false); }
  }

  function resetResearchDraft() {
    setResearchRecordId("");
    setResearchStage("draft");
    setResearchThesis("");
    setResearchEvidence(JSON.stringify([{ id: "evidence-1", kind: "observation", statement: "Replace with a specific, verifiable observation.", sourceIds: ["source-1"] }], null, 2));
    setResearchCounterEvidence("[]");
    setResearchSources(JSON.stringify([{ source_key: "source-1", publisher: "Northbridge research dataset", retrieved_at: new Date().toISOString(), dataset_version: "dataset-v1" }], null, 2));
    setMessage("New Research draft ready.");
  }

  async function queueResearchGeneration() {
    setBusy(true); setMessage("");
    try {
      const sources = JSON.parse(researchSourceExcerpts);
      if (!Array.isArray(sources) || !sources.length) throw new Error("Add at least one source excerpt as a JSON array.");
      const method = researchMethodOptions[researchDomain].find(item => item.id === researchMethodId) ?? researchMethodOptions[researchDomain][0];
      const result = await ownerRequest<{ id: string; status: string }>("manage-research", {
        action: "enqueue_generation",
        input: { domain: researchDomain, subject_type: researchSubjectType.trim(), subject_name: researchSubject.trim(),
          symbol: ["technical", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"].includes(researchDomain) ? researchSubject.trim().toUpperCase() : null,
          timeframe: researchTimeframe.trim() || null, methodology_id: method.id, methodology_version: method.version,
          observed_at: new Date().toISOString(), sources },
      });
      setMessage("Research job queued: " + result.id + ". It will create a private draft for review.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Research job could not be queued."); }
    finally { setBusy(false); }
  }

  async function processResearchQueue() {
    setBusy(true); setMessage("");
    try {
      const result = await ownerRequest<{ processed: number; status?: string; research_record_id?: string; message?: string; error?: string; agents?: string[] }>("process-research-jobs", {});
      if (result.research_record_id) { setResearchRecordId(result.research_record_id); setResearchStage("draft"); }
      setMessage(result.research_record_id ? "Multi-agent Research draft created: " + result.research_record_id + " · " + (result.agents?.length ?? 3) + " agents. Human review is required." : result.message || result.error || "Research worker completed.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Research worker could not run."); }
    finally { setBusy(false); }
  }

  async function syncOfficialNews() {
    setBusy(true); setMessage("");
    try {
      const result = await ownerRequest<{ provider:string; articles_received:number; articles_inserted:number; status:string; failed_feeds:string[]; economic_calendar?:{status:string;events_received:number;events_upserted:number} }>("ingest-official-news", {});
      const calendar = result.economic_calendar ? " BLS calendar: " + result.economic_calendar.events_received + " events checked, " + result.economic_calendar.events_upserted + " stored (" + result.economic_calendar.status + ")." : "";
      setMessage(result.provider + " sync: " + result.articles_received + " official releases scanned, " + result.articles_inserted + " new records stored. " + (result.failed_feeds.length ? "Feed warnings: " + result.failed_feeds.join("; ") : "Official feeds healthy.") + calendar);
    } catch (e) { setMessage(e instanceof Error ? e.message : "News ingestion failed."); }
    finally { setBusy(false); }
  }

  async function syncGdeltNews() {
    setBusy(true); setMessage("");
    try {
      const result = await ownerRequest<{ provider:string; status:string; articles_received:number; unique_articles:number; articles_inserted:number; failed_topics:number; note:string }>("ingest-gdelt-news", {});
      setMessage(result.provider + " sync: " + result.articles_received + " headlines scanned, " + result.articles_inserted + " new records stored. " + result.note);
    } catch (e) { setMessage(e instanceof Error ? e.message : "GDELT news ingestion failed."); }
    finally { setBusy(false); }
  }

  async function syncOrderFlow() {
    setBusy(true); setMessage("");
    try {
      const result = await ownerRequest<{ symbol:string; market_type:string; trades_received:number; trades_inserted:number; status:string; note:string }>("ingest-binance-order-flow", {symbol:"BTCUSDT",market_type:orderFlowMarketType});
      setMessage("Order Flow sync (" + result.market_type + "): " + result.symbol + " · " + result.trades_received + " aggregated trades received, " + result.trades_inserted + " new trades stored. " + result.note);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Order Flow sync failed."); }
    finally { setBusy(false); }
  }

  async function syncMarketData() {
    setBusy(true); setMessage("");
    try {
      const result = await ownerRequest<{ candles_ingested: number; feed_status: string; failures: string[] }>("ingest-binance-market-data", {});
      setMessage("Binance Spot sync complete: " + result.candles_ingested + " candles. Feed status: " + result.feed_status + (result.failures?.length ? " · " + result.failures.join(" · ") : ""));
    } catch (e) { setMessage(e instanceof Error ? e.message : "Market data sync failed."); }
    finally { setBusy(false); }
  }

  async function advanceResearch(action: "submit_for_review" | "review" | "publish" | "reject" | "invalidate") {
    if (!researchRecordId) { setMessage("Save a research draft first."); return; }
    setBusy(true); setMessage("");
    try {
      const payload: Record<string, unknown> = { action: action === "reject" ? "review" : action, id: researchRecordId };
      if (action === "review" || action === "reject") payload.decision = action === "reject" ? "rejected" : "approved";
      if (action === "invalidate") payload.reason = researchInvalidation;
      const result = await ownerRequest<{ id: string; status: string }>("manage-research", payload);
      setResearchStage(result.status);
      setMessage("Research record " + result.status.replaceAll("_", " ") + ".");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Research workflow action failed.");
    } finally { setBusy(false); }
  }

  const tabs: { key: Module; title: string; sub: string }[] = [
    { key: "market", title: "Market data", sub: "Sync spot candles and venue-specific order flow" },
    { key: "signals", title: "Signals", sub: "Create structured trade ideas" },
    { key: "news", title: "Fundamental news", sub: "Publish market developments" },
    { key: "education", title: "Education", sub: "Admin-only learning content" },
    { key: "research", title: "Research authority", sub: "Create, review and publish evidence-led research" },
  ];

  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => router.back()}><Text style={s.back}>‹ BACK TO SOURCE</Text></Pressable>
    <Text style={s.eyebrow}>NORTHBRIDGE · PRIVATE ADMINISTRATION</Text>
    <Text style={s.title}>Admin workspace</Text>
    <Text style={s.subtitle}>Manage member-facing research, signals and education content.</Text>
    <View style={s.tabs}>{tabs.map(t => <Pressable key={t.key} onPress={() => { setModule(t.key); setMessage(""); }} style={[s.tab, module === t.key && s.tabOn]}><Text style={[s.tabTitle, module === t.key && { color: GOLD }]}>{t.title}</Text><Text style={s.tabSub}>{t.sub}</Text></Pressable>)}</View>
    <View style={s.panel}>
      {module === "market" ? <>
        <Text style={s.section}>MARKET DATA INGESTION</Text>
        <Text style={s.helper}>This adapter retrieves public Binance Spot candles for every registered USDT crypto instrument that Binance currently marks as tradable, across 1m, 5m, 15m, 1h, 4h and 1d. Unsupported or delisted symbols are not mapped. This is spot-market data, not a futures, CFD or broker quote.</Text>
        <Text style={s.helper}>Gold and major FX feeds remain disabled until a provider with the correct redistribution rights is configured. No placeholder prices are used.</Text>
        <Pressable onPress={syncMarketData} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>SYNC BTCUSDT SPOT DATA</Text></Pressable>
        <Text style={s.section}>ORDER FLOW · BINANCE</Text>
        <Text style={s.label}>MARKET TYPE</Text><Choice values={["spot", "perpetual"]} selected={orderFlowMarketType} onSelect={setOrderFlowMarketType} />
        <Pressable onPress={syncOrderFlow} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>SYNC BTCUSDT {orderFlowMarketType.toUpperCase()} ORDER FLOW</Text></Pressable>
      </> : module === "signals" ? <>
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
        <Field label="PUBLISHED RESEARCH RECORD ID (OPTIONAL)" value={researchRecordLink} onChangeText={setResearchRecordLink} placeholder="Paste a published Research record ID from Research Desk" />
        <Text style={s.label}>PUBLICATION STATE</Text><Choice values={["draft", "active"]} selected={signalStatus} onSelect={setSignalStatus} />
      </> : module === "news" ? <>
        <Text style={s.section}>ADD FUNDAMENTAL NEWS</Text>
        <Text style={s.helper}>Official Federal Reserve, ECB, Bank of England, U.S. BLS and BEA releases, plus the verified U.S. BLS economic-release calendar. A separate GDELT global-headline feed supplies headline metadata and source links, not full article text or verified market-impact labels.</Text>
        <Pressable onPress={syncOfficialNews} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>SYNC OFFICIAL NEWS + U.S. ECONOMIC CALENDAR</Text></Pressable>
        <Pressable onPress={syncGdeltNews} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>SYNC GDELT GLOBAL HEADLINES</Text></Pressable>
        <Field label="HEADLINE" value={headline} onChangeText={setHeadline} placeholder="News headline" />
        <Field label="SUMMARY / MARKET IMPLICATION" value={summary} onChangeText={setSummary} placeholder="Explain what happened and why markets may care..." multiline />
        <Field label="SOURCE NAME" value={sourceName} onChangeText={setSourceName} placeholder="Official source / publication" />
        <Field label="SOURCE URL" value={sourceUrl} onChangeText={setSourceUrl} placeholder="https://..." />
        <Field label="REGION" value={region} onChangeText={setRegion} placeholder="Global / US / UK..." />
        <Field label="ASSET TAGS (COMMA SEPARATED)" value={assetTags} onChangeText={setAssetTags} placeholder="Forex, Gold, BTC" />
        <Text style={s.label}>EXPECTED IMPACT</Text><Choice values={["low", "medium", "high"]} selected={impact} onSelect={setImpact} />
        <Text style={s.label}>PUBLISH NOW?</Text><Choice values={["draft", "publish"]} selected={publishNews ? "publish" : "draft"} onSelect={v => setPublishNews(v === "publish")} />
      </> : module === "education" ? <>
        <Text style={s.section}>PUBLISH EDUCATION RESOURCE</Text>
        <Field label="RESOURCE TITLE" value={eduTitle} onChangeText={setEduTitle} placeholder="e.g. Understanding Market Structure" />
        <Field label="DESCRIPTION" value={eduDescription} onChangeText={setEduDescription} placeholder="What members will learn..." multiline />
        <Text style={s.label}>CONTENT TYPE</Text><Choice values={types} selected={eduType} onSelect={setEduType} />
        <Field label="CONTENT URL" value={eduUrl} onChangeText={setEduUrl} placeholder="https://... (video, PDF or article link)" />
        <Field label="COURSE ID (FOR LESSONS)" value={eduCourseId} onChangeText={setEduCourseId} placeholder="Create a course first; ID is filled automatically" />
        <Field label="LESSON ORDER" value={eduLessonOrder} onChangeText={setEduLessonOrder} placeholder="1" keyboardType="numeric" />
        <Field label="DURATION (MINUTES)" value={eduDuration} onChangeText={setEduDuration} placeholder="Optional" keyboardType="numeric" />
        <Field label="LEARNING OBJECTIVES JSON" value={eduObjectives} onChangeText={setEduObjectives} placeholder='["Understand support and resistance"]' multiline />
        <Text style={s.helper}>This first version accepts hosted links. Secure in-app PDF/video uploads require a separate storage integration.</Text>
        <Text style={s.label}>PUBLISH NOW?</Text><Choice values={["draft", "publish"]} selected={publishEducation ? "publish" : "draft"} onSelect={v => setPublishEducation(v === "publish")} />
      </> : <>
        <Text style={s.section}>CENTRAL RESEARCH RECORD</Text>
        <Text style={s.helper}>Research can cover every domain. Each record starts as a private draft, must pass review, and only then can be published to eligible departments.</Text>
        <Text style={s.label}>RESEARCH DOMAIN</Text>
        <Choice values={["technical", "fundamental", "quantitative", "market_intelligence", "strategy", "risk", "order_flow"]} selected={researchDomain} onSelect={v => { setResearchDomain(v); setResearchMethodId(researchMethodOptions[v][0].id); }} />
        <Text style={s.label}>METHODOLOGY</Text>
        <Choice values={researchMethodOptions[researchDomain].map(item => item.id)} selected={researchMethodId} onSelect={setResearchMethodId} />
        <Field label="SUBJECT TYPE" value={researchSubjectType} onChangeText={setResearchSubjectType} placeholder="instrument / event / dataset / strategy / risk_scenario" />
        <Field label="SUBJECT / INSTRUMENT" value={researchSubject} onChangeText={setResearchSubject} placeholder="XAUUSD / US inflation / BTC market regime" />
        <Field label="TIMEFRAME (OPTIONAL)" value={researchTimeframe} onChangeText={setResearchTimeframe} placeholder="4H / Daily / Event" />
        <Text style={s.helper}>Methodology: {researchMethodId} · {researchMethodOptions[researchDomain].find(item => item.id === researchMethodId)?.version}. Draft templates are not validated strategies or automatic detectors.</Text>
        <Field label="RESEARCH THESIS / FINDING" value={researchThesis} onChangeText={setResearchThesis} placeholder="State the finding or hypothesis clearly..." multiline />
        <Field label="SUPPORTING EVIDENCE JSON" value={researchEvidence} onChangeText={setResearchEvidence} placeholder="Evidence array with sourceIds" multiline />
        <Field label="CONTRARY / COUNTER-EVIDENCE JSON" value={researchCounterEvidence} onChangeText={setResearchCounterEvidence} placeholder="[] or evidence array with sourceIds" multiline />
        <Field label="SOURCE / DATASET JSON" value={researchSources} onChangeText={setResearchSources} placeholder="Source array with source_key, publisher, retrieved_at" multiline />
        <Field label="AI SOURCE EXCERPTS JSON" value={researchSourceExcerpts} onChangeText={setResearchSourceExcerpts} placeholder="JSON array: source_key, publisher, HTTPS url, excerpt" multiline />
        <Text style={s.helper}>AI generation uses only the source excerpts supplied here. It creates a private draft and never publishes automatically.</Text>
        <Pressable onPress={queueResearchGeneration} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>QUEUE AI RESEARCH DRAFT</Text></Pressable>
        <Pressable onPress={processResearchQueue} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>PROCESS NEXT RESEARCH JOB</Text></Pressable>
        <Field label="UNCERTAINTY (ONE ITEM PER LINE)" value={researchUncertainty} onChangeText={setResearchUncertainty} placeholder="What is unknown?" multiline />
        <Field label="LIMITATIONS (ONE ITEM PER LINE)" value={researchLimitations} onChangeText={setResearchLimitations} placeholder="Known data or method limitations" multiline />
        <Field label="INVALIDATION / REVIEW CONDITIONS (ONE PER LINE)" value={researchInvalidation} onChangeText={setResearchInvalidation} placeholder="What would invalidate this finding?" multiline />
        <Text style={s.label}>QUALITY LABEL</Text><Choice values={["low", "moderate", "high"]} selected={researchQuality} onSelect={setResearchQuality} />
        <Field label="QUALITY RATIONALE" value={researchQualityRationale} onChangeText={setResearchQualityRationale} placeholder="Why this quality label?" multiline />
        {!!researchRecordId&&<View style={s.researchState}><Text style={s.helper}>RECORD: {researchRecordId}</Text><Text style={s.helper}>STATUS: {researchStage.toUpperCase()}</Text></View>}
        <Pressable onPress={()=>advanceResearch("submit_for_review")} disabled={busy||researchStage!=="draft"||!researchRecordId} style={[s.workflowButton,(researchStage!=="draft"||!researchRecordId)&&s.disabled]}><Text style={s.workflowText}>SUBMIT FOR REVIEW</Text></Pressable>
        <Pressable onPress={()=>advanceResearch("review")} disabled={busy||researchStage!=="in_review"} style={[s.workflowButton,(researchStage!=="in_review")&&s.disabled]}><Text style={s.workflowText}>APPROVE RESEARCH</Text></Pressable>
        <Pressable onPress={()=>advanceResearch("reject")} disabled={busy||researchStage!=="in_review"} style={[s.workflowButton,(researchStage!=="in_review")&&s.disabled]}><Text style={s.workflowText}>REJECT RESEARCH</Text></Pressable>
        <Pressable onPress={()=>advanceResearch("publish")} disabled={busy||researchStage!=="approved"} style={[s.workflowButton,(researchStage!=="approved")&&s.disabled]}><Text style={s.workflowText}>PUBLISH APPROVED RESEARCH</Text></Pressable>
        <Pressable onPress={()=>advanceResearch("invalidate")} disabled={busy||researchStage!=="published"} style={[s.workflowButton,(researchStage!=="published")&&s.disabled]}><Text style={s.workflowText}>INVALIDATE PUBLISHED RESEARCH</Text></Pressable>
        {["published", "rejected", "invalidated"].includes(researchStage)&&<Pressable onPress={resetResearchDraft} disabled={busy} style={s.workflowButton}><Text style={s.workflowText}>START ANOTHER RESEARCH RECORD</Text></Pressable>}
      </>}
      {!!message && <Text style={s.message}>{message}</Text>}
{module !== "market" && <Pressable onPress={save} disabled={busy||(module==="research"&&!!researchRecordId)} style={[s.save,(module==="research"&&!!researchRecordId)&&s.disabled]}>{busy ? <ActivityIndicator color={BG} /> : <Text style={s.saveText}>{module === "signals" ? (signalStatus === "active" ? "PUBLISH SIGNAL" : "SAVE SIGNAL DRAFT") : module === "news" ? "SAVE NEWS ITEM" : module === "education" ? "SAVE RESOURCE" : "SAVE RESEARCH DRAFT"}</Text>}</Pressable>}
    </View>
    <Text style={s.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
  </ScrollView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG }, content: { padding: 20, paddingTop: 40, paddingBottom: 50, width: "100%", maxWidth: 1080, alignSelf: "center" },
  back: { color: GOLD, fontSize: 10, fontWeight: "800", letterSpacing: 1.3, marginBottom: 26 },
  eyebrow: { color: GOLD, fontSize: 9, fontWeight: "800", letterSpacing: 2 },
  title: { color: "#0F172A", fontSize: 29, fontWeight: "700", marginTop: 8 },
  subtitle: { color: MUTED, fontSize: 12, lineHeight: 19, marginTop: 7 },
  tabs: { gap: 8, marginTop: 22 }, tab: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 5, padding: 13 },
  tabOn: { borderColor: GOLD, backgroundColor: "#EFF6FF" }, tabTitle: { color: "#1E293B", fontSize: 12, fontWeight: "700" }, tabSub: { color: MUTED, fontSize: 9, marginTop: 4 },
  panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 15, marginTop: 15 },
  section: { color: "#0F172A", fontSize: 11, fontWeight: "900", letterSpacing: 1.2, marginBottom: 5 },
  field: { marginTop: 13, flex: 1 }, label: { color: "#475569", fontSize: 9, fontWeight: "800", letterSpacing: 1.1, marginTop: 14, marginBottom: 7 },
  input: { minHeight: 46, borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 4, color: "#0F172A", paddingHorizontal: 11, backgroundColor: BG, fontSize: 12 },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 11 },
  two: { flexDirection: "row", gap: 9 }, half: { flex: 1 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 2 },
  choice: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 4, paddingHorizontal: 9, paddingVertical: 8 },
  choiceOn: { borderColor: GOLD, backgroundColor: "#DBEAFE" }, choiceText: { color: MUTED, fontSize: 8, fontWeight: "800" },
  helper: { color: MUTED, fontSize: 10, lineHeight: 16, marginTop: 9 },
  message: { color: GOLD, fontSize: 11, lineHeight: 17, marginTop: 14 },
  save: { minHeight: 49, backgroundColor: GOLD, borderRadius: 4, alignItems: "center", justifyContent: "center", marginTop: 18 },
  saveText: { color: BG, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  workflowButton: { minHeight: 42, borderWidth: 1, borderColor: GOLD, borderRadius: 4, alignItems: "center", justifyContent: "center", marginTop: 9, padding: 10 },
  workflowText: { color: GOLD, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  researchState: { backgroundColor: BG, borderWidth: 1, borderColor: "#CBD5E1", padding: 10, marginTop: 12 },
  disabled: { opacity: 0.35 },
  footer: { color: "#94A3B8", fontSize: 9, textAlign: "center", letterSpacing: 1.4, marginTop: 28 },
});
