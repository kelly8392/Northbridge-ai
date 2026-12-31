import { app, BrowserWindow, ipcMain, safeStorage, shell } from "electron";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const STORE = () => join(app.getPath("userData"), "northbridge-session.bin");
let deviceId = "";

function readStore(): { token?: string; scope?: string } {
  try {
    if (!existsSync(STORE()) || !safeStorage.isEncryptionAvailable()) return {};
    return JSON.parse(safeStorage.decryptString(readFileSync(STORE()))) as { token?: string; scope?: string };
  } catch { return {}; }
}
function writeStore(value: { token: string; scope: string }) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error("Secure Windows credential storage is unavailable.");
  writeFileSync(STORE(), safeStorage.encryptString(JSON.stringify(value)));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 980, minHeight: 680,
    backgroundColor: "#080D18",
    title: "Northbridge",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
}

app.whenReady().then(() => {
  deviceId = randomUUID();
  ipcMain.handle("device:id", () => {
    const saved = readStore();
    // Device identity is stored separately from the session token.
    const path = join(app.getPath("userData"), "device-id.txt");
    if (existsSync(path)) deviceId = readFileSync(path, "utf8");
    else writeFileSync(path, deviceId, { mode: 0o600 });
    return deviceId;
  });
  ipcMain.handle("session:read", () => readStore());
  ipcMain.handle("session:write", (_event, value: { token: string; scope: string }) => writeStore(value));
  ipcMain.handle("shell:openExternal", (_event, value: string) => {\n    const url = new URL(value);\n    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links can be opened.");\n    return shell.openExternal(url.toString());\n  });\n  ipcMain.handle("session:clear", () => {
    const path = STORE();
    if (existsSync(path)) writeFileSync(path, "");
  });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });