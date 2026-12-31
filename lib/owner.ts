import * as SecureStore from "./secure-storage";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./activation";

const ACCESS_KEY = "northbridge_owner_access";
const REFRESH_KEY = "northbridge_owner_refresh";
const EXPIRY_KEY = "northbridge_owner_expiry";

type OwnerSession = { access_token: string; refresh_token: string; expires_at: number };

function assertSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Northbridge is missing its Supabase configuration. Rebuild with the required GitHub Secrets.");
  }
}

async function saveSession(session: OwnerSession) {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, session.access_token),
    SecureStore.setItemAsync(REFRESH_KEY, session.refresh_token),
    SecureStore.setItemAsync(EXPIRY_KEY, String(session.expires_at)),
  ]);
}

export async function clearOwnerSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(EXPIRY_KEY),
  ]);
}

export async function ownerSignOut() {
  const access = await SecureStore.getItemAsync(ACCESS_KEY);
  try {
    if (access) {
      assertSupabaseConfig();
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: "POST",
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${access}` },
      });
    }
  } finally {
    await clearOwnerSession();
  }
}

async function refreshOwnerSession(): Promise<string> {
  assertSupabaseConfig();
  const refresh_token = await SecureStore.getItemAsync(REFRESH_KEY);
  if (!refresh_token) throw new Error("Your owner session has expired. Sign in again.");
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({ refresh_token }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token || !data.refresh_token) {
    await clearOwnerSession();
    throw new Error("Your owner session has expired. Sign in again.");
  }
  await saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in ?? 3600),
  });
  return data.access_token as string;
}

export async function ownerSignIn(email: string, password: string) {
  assertSupabaseConfig();
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token || !data.refresh_token) {
    throw new Error(data.msg || data.message || data.error_description || "Sign-in failed. Check your details.");
  }
  await saveSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in ?? 3600),
  });
  return data.user;
}

async function getAccessToken() {
  const access = await SecureStore.getItemAsync(ACCESS_KEY);
  const expiry = Number(await SecureStore.getItemAsync(EXPIRY_KEY) ?? 0);
  if (!access) throw new Error("Sign in to Northbridge Source.");
  if (expiry <= Math.floor(Date.now() / 1000) + 60) return refreshOwnerSession();
  return access;
}

export async function ownerRequest<T>(functionName: string, body: Record<string, unknown>): Promise<T> {
  assertSupabaseConfig();
  let token = await getAccessToken();
  const send = (accessToken: string) => fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });
  let response = await send(token);
  if (response.status === 401) {
    token = await refreshOwnerSession();
    response = await send(token);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || "The owner request could not be completed.");
  return data as T;
}
