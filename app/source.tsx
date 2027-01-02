import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, RefreshControl, Share, StyleSheet } from "react-native";
import { Pressable, ScrollView, Text, TextInput, View } from "../lib/theme-ui";
import { useRouter } from "expo-router";
import { ownerRequest, ownerSignIn, ownerSignOut } from "../lib/owner";

const GOLD = "#2563EB";
const BG = "#F5F7FA";
const PANEL = "#FFFFFF";
const MUTED = "#64748B";
const scopes = [
  ["full_ecosystem", "Full ecosystem"],
  ["market_intelligence", "Market intelligence"],
  ["signals", "Signals"],
  ["fundamental_news", "Fundamental news"],
  ["quant_lab", "Quant research"],
  ["education", "Education"],
] as const;

type Device = { id: string; device_label: string | null; activated_at: string; last_seen_at: string; revoked_at: string | null };
type AuditEvent = { id: number; event_type: string; license_id: string | null; details: Record<string, unknown>; created_at: string };
type Licence = {
  id: string; code_prefix: string; label: string | null; scope: string;
  status: "active" | "suspended" | "revoked"; max_devices: number;
  expires_at: string | null; created_at: string; devices?: Device[];
};
type LicenceResponse = { licenses: Licence[]; audit_events: AuditEvent[] };
type IssueResponse = { license: Licence; activation_code: string };

function ActionButton({ title, onPress, muted = false }: { title: string; onPress: () => void; muted?: boolean }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.action, muted && styles.actionMuted, pressed && { opacity: 0.7 }]}><Text style={[styles.actionText, muted && { color: "#475569" }]}>{title}</Text></Pressable>;
}

export default function SourceScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [licenses, setLicenses] = useState<Licence[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [label, setLabel] = useState("");
  const [scope, setScope] = useState("full_ecosystem");
  const [deviceLimit, setDeviceLimit] = useState("1");
  const [expiry, setExpiry] = useState("");
  const [newCode, setNewCode] = useState("");

  const loadLicences = useCallback(async () => {
    const data = await ownerRequest<LicenceResponse>("list-licenses", {});
    setLicenses(data.licenses ?? []);
    setAuditEvents(data.audit_events ?? []);
    setSignedIn(true);
  }, []);

  useEffect(() => {
    let active = true;
    ownerRequest<LicenceResponse>("list-licenses", {}).then((data) => {
      if (active) { setLicenses(data.licenses ?? []); setAuditEvents(data.audit_events ?? []); setSignedIn(true); }
    }).catch(() => {
      if (active) setSignedIn(false);
    });
    return () => { active = false; };
  }, []);

  async function signIn() {
    if (!email.trim() || !password) { setError("Enter your owner email and password."); return; }
    setLoading(true); setError("");
    try {
      await ownerSignIn(email, password);
      await loadLicences();
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally { setLoading(false); }
  }

  async function refresh() {
    setRefreshing(true); setError("");
    try { await loadLicences(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not refresh licences."); }
    finally { setRefreshing(false); }
  }

  async function issueLicence() {
    const devices = Number(deviceLimit);
    if (!label.trim()) { setError("Add a client or cohort label before issuing a code."); return; }
    if (!Number.isInteger(devices) || devices < 1 || devices > 20) { setError("Device limit must be between 1 and 20."); return; }
    if (expiry.trim() && Number.isNaN(Date.parse(expiry))) { setError("Use a valid expiry date, for example 2027-12-31."); return; }
    setLoading(true); setError(""); setNewCode("");
    try {
      const result = await ownerRequest<IssueResponse>("manage-licenses", {
        action: "issue", label: label.trim(), scope, max_devices: devices,
        expires_at: expiry.trim() ? new Date(expiry + "T23:59:59").toISOString() : null,
      });
      setNewCode(result.activation_code);
      setLabel(""); setExpiry("");
      await loadLicences();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not issue licence."); }
    finally { setLoading(false); }
  }

  async function revokeDevice(item:Licence,device:Device){
    Alert.alert("Revoke registered device","This immediately revokes the device session. The member must activate again on an authorised device.",[
      {text:"Cancel",style:"cancel"},
      {text:"Revoke device",style:"destructive",onPress:async()=>{setLoading(true);setError("");try{await ownerRequest("manage-licenses",{action:"revoke_device",license_id:item.id,device_id:device.id});await loadLicences();}catch(e){setError(e instanceof Error?e.message:"Could not revoke device.");}finally{setLoading(false);}}}
    ]);
  }

  async function changeStatus(item: Licence, status: "active" | "suspended" | "revoked") {
    const message = status === "revoked"
      ? "This permanently closes the licence and revokes its active device sessions. A new licence will be needed."
      : status === "suspended" ? "This temporarily blocks access for this licence." : "This restores access for this suspended licence.";
    Alert.alert("Confirm licence change", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", style: status === "revoked" ? "destructive" : "default", onPress: async () => {
        setLoading(true); setError("");
        try {
          await ownerRequest("manage-licenses", { action: "set_status", license_id: item.id, status });
          await loadLicences();
        } catch (e) { setError(e instanceof Error ? e.message : "Could not update licence."); }
        finally { setLoading(false); }
      } },
    ]);
  }

  async function signOut() {
    await ownerSignOut();
    setSignedIn(false); setLicenses([]); setNewCode(""); setPassword("");
  }

  if (!signedIn) return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.loginWrap} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ BACK TO APPLICATION</Text></Pressable>
      <View style={styles.mark}><Text style={styles.markN}>N</Text></View>
      <Text style={styles.eyebrow}>NORTHBRIDGE SOURCE</Text>
      <Text style={styles.title}>Owner console</Text>
      <Text style={styles.subtitle}>Private control of licences, activation and platform access.</Text>
      <View style={styles.rule} />
      <Text style={styles.fieldLabel}>OWNER EMAIL</Text>
      <TextInput value={email} onChangeText={setEmail} placeholder="owner@northbridge..." placeholderTextColor="#94A3B8" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
      <Text style={styles.fieldLabel}>PASSWORD</Text>
      <TextInput value={password} onChangeText={setPassword} placeholder="Enter owner password" placeholderTextColor="#94A3B8" secureTextEntry style={styles.input} onSubmitEditing={signIn} />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Pressable onPress={signIn} disabled={loading} style={styles.primary}>{loading ? <ActivityIndicator color={BG} /> : <Text style={styles.primaryText}>SECURE SIGN IN</Text>}</Pressable>
      <Text style={styles.footnote}>Access is restricted to accounts explicitly authorised in the Northbridge owner registry. Ordinary activation codes cannot access this console.</Text>
    </ScrollView>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={GOLD} />}>
      <View style={styles.topRow}>
        <View><Text style={styles.eyebrow}>NORTHBRIDGE SOURCE</Text><Text style={styles.title}>Owner console</Text></View>
        <View style={styles.topActions}><Pressable onPress={()=>router.push("/settings")}><Text style={styles.signOut}>APPEARANCE</Text></Pressable><Pressable onPress={signOut}><Text style={styles.signOut}>SIGN OUT</Text></Pressable></View>
      </View>
      <Text style={styles.subtitle}>Licence administration · Private owner access</Text>
      <Pressable onPress={() => router.push("/admin")} style={[styles.primary, { marginTop: 16 }]}><Text style={styles.primaryText}>OPEN ADMIN WORKSPACE</Text></Pressable>
      <View style={styles.statsRow}>
        <View style={styles.stat}><Text style={styles.statValue}>{licenses.length}</Text><Text style={styles.statLabel}>TOTAL LICENCES</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{licenses.filter(x => x.status === "active").length}</Text><Text style={styles.statLabel}>ACTIVE</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{licenses.filter(x => x.status === "suspended").length}</Text><Text style={styles.statLabel}>SUSPENDED</Text></View>
      </View>
      <View style={styles.panel}>
        <Text style={styles.section}>ISSUE ACTIVATION LICENCE</Text>
        <Text style={styles.helper}>Create a unique, device-bound access code for a customer or cohort.</Text>
        <Text style={styles.fieldLabel}>CLIENT / COHORT LABEL</Text>
        <TextInput value={label} onChangeText={setLabel} placeholder="e.g. Private Client 001" placeholderTextColor="#94A3B8" style={styles.input} />
        <Text style={styles.fieldLabel}>ACCESS SCOPE</Text>
        <View style={styles.scopeGrid}>{scopes.map(([value, title]) => <Pressable key={value} onPress={() => setScope(value)} style={[styles.scopeChip, scope === value && styles.scopeSelected]}><Text style={[styles.scopeText, scope === value && styles.scopeTextSelected]}>{title}</Text></Pressable>)}</View>
        <Text style={styles.fieldLabel}>MAXIMUM DEVICES (1–20)</Text>
        <TextInput value={deviceLimit} onChangeText={setDeviceLimit} keyboardType="number-pad" style={styles.input} placeholderTextColor="#94A3B8" />
        <Text style={styles.fieldLabel}>EXPIRY DATE (OPTIONAL, YYYY-MM-DD)</Text>
        <TextInput value={expiry} onChangeText={setExpiry} placeholder="Leave blank for no expiry" placeholderTextColor="#94A3B8" style={styles.input} autoCapitalize="none" />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable onPress={issueLicence} disabled={loading} style={styles.primary}>{loading ? <ActivityIndicator color={BG} /> : <Text style={styles.primaryText}>GENERATE ACTIVATION CODE</Text>}</Pressable>
      </View>
      {!!newCode && <View style={styles.codePanel}><Text style={styles.section}>NEW ACTIVATION CODE</Text><Text style={styles.code}>{newCode}</Text><Text style={styles.helper}>This code is shown only once. Share it securely with its intended recipient.</Text><ActionButton title="SHARE ACTIVATION CODE" onPress={() => Share.share({ message: `Northbridge activation code: ${newCode}` })} /></View>}
      <View style={styles.listHeader}><Text style={styles.section}>LICENCE REGISTER</Text><ActionButton title="REFRESH" muted onPress={refresh} /></View>
      {licenses.length === 0 ? <View style={styles.panel}><Text style={styles.helper}>No licences have been issued yet.</Text></View> : licenses.map(item => (
        <View key={item.id} style={styles.licenseCard}>
          <View style={styles.licenseTop}><Text style={styles.codePrefix}>{item.code_prefix}••••</Text><Text style={[styles.status, item.status === "active" ? styles.active : item.status === "suspended" ? styles.suspended : styles.revoked]}>{item.status.toUpperCase()}</Text></View>
          <Text style={styles.licenseName}>{item.label || "Unlabelled licence"}</Text>
          <Text style={styles.licenseMeta}>{scopes.find(s => s[0] === item.scope)?.[1] ?? item.scope} · {item.max_devices} device(s)</Text>
          <Text style={styles.licenseMeta}>Expires: {item.expires_at ? new Date(item.expires_at).toLocaleDateString() : "Never"}</Text>
          {!!item.devices?.length && <View style={styles.deviceBlock}><Text style={styles.section}>REGISTERED DEVICES</Text>{item.devices.map(device=><View key={device.id} style={styles.deviceRow}><View style={{flex:1}}><Text style={styles.deviceName}>{device.device_label||"Member device"}</Text><Text style={styles.licenseMeta}>Last seen: {new Date(device.last_seen_at).toLocaleString()}</Text><Text style={styles.licenseMeta}>{device.revoked_at?"REVOKED":"ACTIVE"} · Activated {new Date(device.activated_at).toLocaleDateString()}</Text></View>{!device.revoked_at&&<ActionButton title="REVOKE DEVICE" muted onPress={()=>revokeDevice(item,device)}/>}</View>)}</View>}
          {item.status !== "revoked" && <View style={styles.actions}>{item.status === "active" ? <ActionButton title="SUSPEND" muted onPress={() => changeStatus(item, "suspended")} /> : <ActionButton title="REACTIVATE" onPress={() => changeStatus(item, "active")} />}<ActionButton title="REVOKE" muted onPress={() => changeStatus(item, "revoked")} /></View>}
        </View>
      ))}
      <View style={styles.auditBlock}><Text style={styles.section}>RECENT ADMIN AUDIT</Text>{auditEvents.length?auditEvents.map(event=><View key={event.id} style={styles.auditRow}><Text style={styles.auditType}>{event.event_type.replaceAll("_"," ").toUpperCase()}</Text><Text style={styles.licenseMeta}>{new Date(event.created_at).toLocaleString()}</Text><Text style={styles.licenseMeta}>{event.license_id?"Licence "+event.license_id.slice(0,8):"Platform event"}</Text></View>):<Text style={styles.helper}>No administrative events recorded yet.</Text>}</View>
      <Text style={styles.footer}>MARKETS. INTELLIGENCE. DISCIPLINE.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  loginWrap: { flexGrow: 1, justifyContent: "center", padding: 26, paddingTop: 42, paddingBottom: 48, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { padding: 20, paddingTop: 42, paddingBottom: 50, width: "100%", maxWidth: 1120, alignSelf: "center" },
  back: { color: GOLD, fontSize: 10, fontWeight: "700", letterSpacing: 1.4, marginBottom: 35 },
  mark: { width: 54, height: 54, borderWidth: 1, borderColor: GOLD, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  markN: { color: GOLD, fontSize: 32, fontWeight: "300" },
  eyebrow: { color: GOLD, fontSize: 9, fontWeight: "700", letterSpacing: 2.2 },
  title: { color: "#0F172A", fontSize: 30, fontWeight: "700", marginTop: 8 },
  subtitle: { color: MUTED, fontSize: 12, lineHeight: 19, marginTop: 8 },
  rule: { height: 1, backgroundColor: "#E2E8F0", marginVertical: 28 },
  fieldLabel: { color: "#475569", fontSize: 9, fontWeight: "700", letterSpacing: 1.4, marginTop: 17, marginBottom: 8 },
  input: { minHeight: 49, borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 5, color: "#0F172A", paddingHorizontal: 13, backgroundColor: PANEL, fontSize: 13 },
  primary: { minHeight: 52, backgroundColor: GOLD, borderRadius: 5, alignItems: "center", justifyContent: "center", marginTop: 18 },
  primaryText: { color: BG, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  footnote: { color: "#64748B", fontSize: 10, lineHeight: 16, marginTop: 24 },
  error: { color: "#F0A29A", fontSize: 11, lineHeight: 17, marginTop: 12 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, topActions:{flexDirection:"row",alignItems:"center",gap:12},
  signOut: { color: GOLD, fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  statsRow: { flexDirection: "row", gap: 9, marginTop: 24, marginBottom: 18 },
  stat: { flex: 1, backgroundColor: PANEL, borderWidth: 1, borderColor: "#E2E8F0", padding: 13, borderRadius: 5 },
  statValue: { color: GOLD, fontSize: 23, fontWeight: "700" },
  statLabel: { color: MUTED, fontSize: 8, letterSpacing: 1, marginTop: 5 },
  panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 16, marginTop: 12 },
  section: { color: "#0F172A", fontSize: 11, fontWeight: "800", letterSpacing: 1.3 },
  helper: { color: MUTED, fontSize: 10, lineHeight: 16, marginTop: 8 },
  scopeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  scopeChip: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 4, paddingHorizontal: 10, paddingVertical: 9 },
  scopeSelected: { borderColor: GOLD, backgroundColor: "#DBEAFE" },
  scopeText: { color: MUTED, fontSize: 9 },
  scopeTextSelected: { color: GOLD, fontWeight: "700" },
  codePanel: { backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: GOLD, borderRadius: 6, padding: 16, marginTop: 14 },
  code: { color: GOLD, fontSize: 19, fontWeight: "800", letterSpacing: 1.2, marginTop: 12, marginBottom: 4 },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: 8 },
  action: { borderWidth: 1, borderColor: GOLD, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 4 },
  actionMuted: { borderColor: "#48546A" },
  actionText: { color: GOLD, fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  deviceBlock:{marginTop:14,borderTopWidth:1,borderTopColor:"#DCE3EC",paddingTop:10},deviceRow:{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:8,borderBottomWidth:1,borderBottomColor:"#E2E8F0"},deviceName:{color:"#17243A",fontSize:11,fontWeight:"800"},auditBlock:{marginTop:20,backgroundColor:PANEL,borderWidth:1,borderColor:"#E2E8F0",borderRadius:6,padding:14},auditRow:{paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#E2E8F0"},auditType:{color:"#17243A",fontSize:10,fontWeight:"800"},licenseCard: { backgroundColor: PANEL, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 6, padding: 15, marginTop: 9 },
  licenseTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  codePrefix: { color: GOLD, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  status: { fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  active: { color: "#7BC6A1" }, suspended: { color: "#E5BD72" }, revoked: { color: "#E58D8D" },
  licenseName: { color: "#0F172A", fontSize: 14, fontWeight: "600", marginTop: 12 },
  licenseMeta: { color: MUTED, fontSize: 10, marginTop: 5 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  footer: { color: "#94A3B8", fontSize: 9, textAlign: "center", letterSpacing: 1.5, marginTop: 30 },
});
