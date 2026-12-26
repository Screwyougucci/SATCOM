const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const fsSync = require("node:fs");
const { spawn } = require("node:child_process");

const ISS_URL = "https://api.wheretheiss.at/v1/satellites/25544";
const SATNOGS_URL = "https://network.satnogs.org/api/observations/";
const ALLOWED_DOWNLOAD_HOSTS = new Set(["cdn.star.nesdis.noaa.gov", "wvs.earthdata.nasa.gov"]);
const ALLOWED_EXTERNAL_HOSTS = new Set([
  "github.com", "network.satnogs.org", "docs.satnogs.org", "www.nasa.gov",
  "spotthestation.nasa.gov", "worldview.earthdata.nasa.gov", "www.star.nesdis.noaa.gov",
  "www.goes.noaa.gov", "goes.noaa.gov"
]);
let satelliteUtilsPromise;

async function satelliteUtils() {
  satelliteUtilsPromise ||= import("../shared/satellite-utils.mjs");
  return satelliteUtilsPromise;
}

function timeoutSignal(ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

async function fetchJson(url) {
  const timed = timeoutSignal();
  try {
    const response = await fetch(url, {
      signal: timed.signal,
      headers: { Accept: "application/json", "User-Agent": "SATCOMMAND/0.1.0 (public satellite data client)" }
    });
    if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
    return await response.json();
  } finally { timed.done(); }
}

function buildImages() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 1);
  const day = date.toISOString().slice(0, 10);
  const worldview = new URL("https://wvs.earthdata.nasa.gov/api/v1/snapshot");
  worldview.search = new URLSearchParams({
    REQUEST: "GetSnapshot", TIME: day, BBOX: "-180,-90,180,90", CRS: "EPSG:4326",
    LAYERS: "MODIS_Terra_CorrectedReflectance_TrueColor", FORMAT: "image/jpeg",
    WIDTH: "1800", HEIGHT: "900", WRAP: "day"
  }).toString();
  return [
    {
      id: "goes19-geocolor", title: "GOES-19 · Full Disk GeoColor", source: "NOAA / NESDIS",
      region: "Western Hemisphere", url: "https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/1808x1808.jpg",
      credit: "CIRA / NOAA", description: "GOES-19 full-disk GeoColor imagery. Daytime true color and nighttime multispectral infrared."
    },
    {
      id: "goes18-geocolor", title: "GOES-18 · Full Disk GeoColor", source: "NOAA / NESDIS",
      region: "Pacific / Western U.S.", url: "https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/1808x1808.jpg",
      credit: "CIRA / NOAA", description: "GOES-18 full-disk GeoColor imagery for the Pacific region."
    },
    {
      id: "nasa-worldview", title: "NASA Worldview · True Color", source: "NASA EOSDIS",
      region: `Global · ${day}`, url: worldview.toString(),
      credit: "NASA EOSDIS / GIBS", description: "Daily global MODIS true-color snapshot from NASA's public Worldview imagery service."
    }
  ];
}

function bloodExecutablePath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "blood", "satcommand-core.exe")
    : path.join(__dirname, "..", "resources", "blood", "satcommand-core.exe");
}

function runBloodCore() {
  return new Promise((resolve) => {
    const executable = bloodExecutablePath();
    if (!fsSync.existsSync(executable)) {
      resolve({ available: false, message: "Blood source is included; compile it with npm run build:blood." });
      return;
    }
    const child = spawn(executable, [], { windowsHide: true });
    let output = "";
    let settled = false;
    child.stdout.on("data", (chunk) => { output += chunk.toString(); });
    child.on("error", () => {
      if (!settled) { settled = true; resolve({ available: false, message: "Blood helper could not start." }); }
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      const message = output.trim();
      resolve({ available: code === 0 && message.includes("SATCOMMAND_BLOOD_CORE_READY"), message: message || "Blood helper exited without a status message." });
    });
  });
}

const libraryDirectory = () => path.join(app.getPath("documents"), "SATCOMMAND", "library");

ipcMain.handle("sat:health", async () => ({
  appVersion: app.getVersion(),
  core: await runBloodCore()
}));

ipcMain.handle("sat:images", async () => buildImages());

ipcMain.handle("sat:iss", async () => {
  const data = await fetchJson(ISS_URL);
  const { normalizeIss } = await satelliteUtils();
  return { name: "International Space Station", ...normalizeIss(data), timestamp: Number(data.timestamp) || Math.floor(Date.now() / 1000) };
});

ipcMain.handle("sat:observations", async () => {
  const url = new URL(SATNOGS_URL);
  url.searchParams.set("satellite__norad_cat_id", "25544");
  url.searchParams.set("page", "1");
  const payload = await fetchJson(url.toString());
  const rows = Array.isArray(payload) ? payload : (payload.results || []);
  const { normalizeObservation } = await satelliteUtils();
  return rows.map(normalizeObservation).slice(0, 25);
});

ipcMain.handle("sat:download-image", async (_event, image) => {
  if (!image || typeof image.url !== "string") throw new Error("Invalid image selection.");
  const url = new URL(image.url);
  if (url.protocol !== "https:" || !ALLOWED_DOWNLOAD_HOSTS.has(url.hostname)) {
    throw new Error("Downloads are only allowed from approved NASA and NOAA imagery hosts.");
  }
  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Image download failed: HTTP ${response.status}`);
  const type = response.headers.get("content-type") || "image/jpeg";
  if (!type.startsWith("image/")) throw new Error("Provider did not return an image.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 40 * 1024 * 1024) throw new Error("Image is larger than the 40 MB safety limit.");
  const safeName = String(image.id || "satellite-image").replace(/[^a-z0-9_-]/gi, "_") + ".jpg";
  const directory = libraryDirectory();
  await fs.mkdir(directory, { recursive: true });
  const choice = await dialog.showSaveDialog({
    defaultPath: path.join(directory, safeName),
    filters: [{ name: "Image", extensions: ["jpg", "jpeg", "png"] }]
  });
  if (choice.canceled || !choice.filePath) return { saved: false, canceled: true };
  await fs.writeFile(choice.filePath, bytes);
  return { saved: true, path: choice.filePath };
});

ipcMain.handle("sat:list-library", async () => {
  const directory = libraryDirectory();
  await fs.mkdir(directory, { recursive: true });
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const output = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(jpe?g|png|webp)$/i.test(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    const stat = await fs.stat(fullPath);
    if (stat.size > 20 * 1024 * 1024) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    const data = await fs.readFile(fullPath);
    output.push({ name: entry.name, dataUrl: `data:${mime};base64,${data.toString("base64")}` });
  }
  return output;
});

ipcMain.handle("sat:open-external", async (_event, rawUrl) => {
  const url = new URL(String(rawUrl));
  if (url.protocol !== "https:" || !ALLOWED_EXTERNAL_HOSTS.has(url.hostname)) return false;
  await shell.openExternal(url.toString());
  return true;
});

function createWindow() {
  const window = new BrowserWindow({
    width: 1440, height: 940, minWidth: 1024, minHeight: 700,
    backgroundColor: "#080d16", title: "SATCOMMAND",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
    }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname)) void shell.openExternal(parsed.toString());
    } catch { /* reject malformed URLs */ }
    return { action: "deny" };
  });
  if (!app.isPackaged) void window.loadURL(process.env.VITE_DEV_SERVER_URL || "http://127.0.0.1:5173");
  else void window.loadFile(path.join(__dirname, "..", "dist", "index.html"));
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
