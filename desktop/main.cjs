const { app, BrowserWindow, net, protocol, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Register the scheme before app.whenReady(). Standard URL behaviour is
// important because Expo's web export uses root-relative asset URLs.
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

const APP_HOST = "northbridge";

async function serveApp(request) {
  const url = new URL(request.url);
  if (url.hostname !== APP_HOST) {
    return new Response("Not found", { status: 404 });
  }

  const appRoot = path.resolve(process.resourcesPath, "app", "dist");
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const requestedPath = path.resolve(appRoot, `.${pathname}`);
  if (
    requestedPath !== appRoot &&
    !requestedPath.startsWith(appRoot + path.sep)
  ) {
    return new Response("Forbidden", { status: 403 });
  }

  let filePath = requestedPath;
  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) filePath = path.join(filePath, "index.html");
  } catch {
    // Expo Router routes are client-side. Unknown paths should load the
    // exported entry point, while known static assets are served directly.
    filePath = path.join(appRoot, "index.html");
  }

  try {
    await fs.access(filePath);
    return net.fetch(pathToFileURL(filePath).toString());
  } catch {
    return new Response("Northbridge application files are missing.", {
      status: 404
    });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#080D18",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.loadURL(`app://${APP_HOST}/`);
}

app.whenReady().then(() => {
  protocol.handle("app", serveApp);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
