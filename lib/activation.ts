import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import * as SecureStore from "./secure-storage";

// These values are injected by Expo at build time from GitHub Actions secrets.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const DEVICE_KEY = "northbridge_device_id";
const SESSION_KEY = "northbridge_access_token";
const SCOPE_KEY = "northbridge_licence_scope";

async function getDeviceId(): Promise<string> {
  let id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!id) {
    id = Crypto.randomUUID();
    await SecureStore.setItemAsync(DEVICE_KEY, id);
  }
  return id;
}

async function callFunction(name: string, body: Record<string, unknown>) {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Northbridge is missing its Supabase configuration. Rebuild with the required GitHub Secrets.");
  }
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

export async function activateWithCode(code: string) {
  const deviceId = await getDeviceId();
  const result = await callFunction("activate-device", {
    code: code.trim().toUpperCase(),
    device_id: deviceId,
    device_label: Platform.OS === "web" ? "Web browser" : "Desktop app",
  });
  if (!result.activated || !result.access_token) throw new Error("Activation was not completed.");
  await SecureStore.setItemAsync(SESSION_KEY, result.access_token);
  await SecureStore.setItemAsync(SCOPE_KEY, result.licence_scope ?? "full_ecosystem");
  return { scope: result.licence_scope as string, expiresAt: result.expires_at as string };
}

export async function validateStoredSession() {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  const deviceId = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!token || !deviceId) return { valid: false as const };
  try {
    const result = await callFunction("validate-device-session", {
      access_token: token,
      device_id: deviceId,
    });
    if (result.valid) return { valid: true as const, scope: result.licence_scope as string };
  } catch {
    // A network failure is not proof that the licence is invalid. Keep the token for retry.
    throw new Error("Could not verify access. Check your internet connection and try again.");
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.deleteItemAsync(SCOPE_KEY);
  return { valid: false as const };
}

export async function getStoredAccessCredentials() {
  const accessToken = await SecureStore.getItemAsync(SESSION_KEY);
  const deviceId = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!accessToken || !deviceId) throw new Error("Activate this device to access Northbridge content.");
  return { accessToken, deviceId };
}

export async function clearStoredSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.deleteItemAsync(SCOPE_KEY);
}
