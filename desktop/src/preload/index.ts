import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("northbridge", {
  deviceId: () => ipcRenderer.invoke("device:id") as Promise<string>,
  readSession: () => ipcRenderer.invoke("session:read") as Promise<{ token?: string; scope?: string }>,
  saveSession: (value: { token: string; scope: string }) => ipcRenderer.invoke("session:write", value) as Promise<void>,
  clearSession: () => ipcRenderer.invoke("session:clear") as Promise<void>,
  openExternal: (url: string) => ipcRenderer.invoke("shell:openExternal", url) as Promise<void>,
  version: process.env.npm_package_version ?? "0.1.0"
});

declare global {
  interface Window {
    northbridge: {
      deviceId(): Promise<string>;
      readSession(): Promise<{ token?: string; scope?: string }>;
      saveSession(value: { token: string; scope: string }): Promise<void>;
      clearSession(): Promise<void>;
      openExternal(url: string): Promise<void>;
      version: string;
    };
  }
}