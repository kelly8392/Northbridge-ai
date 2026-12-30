// Browser storage is intentionally session-scoped for credentials.
// The device identifier persists so licence device limits remain stable across visits.
function storageFor(key: string): Storage {
  if (typeof window === "undefined") {
    throw new Error("Browser storage is unavailable outside the browser.");
  }
  return key === "northbridge_device_id" ? window.localStorage : window.sessionStorage;
}

export async function getItemAsync(key: string): Promise<string | null> {
  return storageFor(key).getItem(key);
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  storageFor(key).setItem(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  storageFor(key).removeItem(key);
}
