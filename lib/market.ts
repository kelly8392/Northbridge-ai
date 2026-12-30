import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, getStoredAccessCredentials } from "./activation";

export async function getPublicContent<T>(path: string): Promise<T> {
  const { accessToken, deviceId } = await getStoredAccessCredentials();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${path}`, {
    method: "GET",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "x-northbridge-session": accessToken,
      "x-northbridge-device": deviceId,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Content could not be loaded.");
  return payload as T;
}
