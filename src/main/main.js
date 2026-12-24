const { app, BrowserWindow, ipcMain, screen, dialog, Tray, Menu, nativeImage, net, powerMonitor } = require("electron");
const fs = require("fs");
const path = require("path");
const { fileURLToPath, pathToFileURL } = require("url");
const { cleanPreset, toggleTodo } = require("../shared/schema");
const { Store } = require("./store");
const { Music } = require("./music");
const { Audio } = require("./audio");
const { System } = require("./system");
const { VideoCache } = require("./video");
const { Stacking, xprop } = require("./stacking");
const { split } = require("./regions");
const { Weather } = require("./weather");

const SRC = path.join(__dirname, "..");
const ASSETS = path.join(SRC, "..", "assets");
const IMAGE = /\.(jpe?g|png|webp|gif|avif|bmp|svg)$/i;

app.setPath("userData", process.env.WIDGET_STUDIO_DATA || path.join(app.getPath("appData"), "widget-studio"));
if (!app.requestSingleInstanceLock()) app.exit(0);
// Wallpaper videos with sound have to start without a click.
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
// Memory: the wallpaper, widget and editor pages share one renderer process, no idle spare one is kept.
app.commandLine.appendSwitch("process-per-site");
app.commandLine.appendSwitch("enable-features", "NetworkServiceInProcess2");
app.commandLine.appendSwitch("disable-features", "SpareRendererForSitePerProcess");
app.commandLine.appendSwitch("js-flags", "--optimize-for-size --max-semi-space-size=1");
app.commandLine.appendSwitch("disk-cache-size", "20000000");

let store, studio, tray;
let layers = []; // [{ role: "wallpaper" | "widgets", win }]
let userPaused = false, autoPaused = false, widgetsHidden = false;
const live = { music: null, cover: null, paused: false };
const music = new Music();
const audio = new Audio();
audio.on("data", (levels) => { if (!live.paused) broadcast("audio", levels); });
const weather = new Weather((url, options) => net.fetch(url, options));
const stacking = new Stacking();
const videos = new VideoCache(path.join(app.getPath("userData"), "video-cache"), (src) => broadcast("video", src));
const system = new System((data) => broadcast("system", data));

// ---------- messaging ----------
function broadcast(channel, data, except) {
  for (const win of [studio, ...layers.map((l) => l.win)]) {
    if (win && !win.isDestroyed() && win.webContents !== except) win.webContents.send(channel, data);
  }
}
function refreshPaused() {
  const paused = userPaused || autoPaused;
  if (paused === live.paused) return;
  live.paused = paused;
  updateSources();
  broadcast("paused", paused);
}

// ---------- windows ----------
function lockDown(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_, __, done) => done(false));
}
const prefs = () => ({ preload: path.join(SRC, "preload.js"), backgroundThrottling: false });

function createLayer(role, display, bounds = display.bounds) {
  const win = new BrowserWindow({
    ...bounds, type: "desktop", frame: false, resizable: false, movable: false, show: false,
    skipTaskbar: true, hasShadow: false, transparent: role === "widgets",
    backgroundColor: role === "widgets" ? "#00000000" : "#000000",
    title: `Widget Studio ${role}`, webPreferences: prefs(),
  });
  lockDown(win);
  // Clicks on the wallpaper belong to the desktop underneath.
  if (role === "wallpaper") win.setIgnoreMouseEvents(true);
  win.loadFile(path.join(SRC, "stage", "layer.html"), { query: { role } });
  // A window that joins an already running renderer can miss its transparent background and
  // paint white. Setting it again to a different value and back makes the page pick it up.
  if (role === "widgets") win.webContents.on("did-finish-load", () => {
    win.setBackgroundColor("#01000000");
    win.setBackgroundColor("#00000000");
  });
  if (role === "wallpaper") win.once("ready-to-show", () => { win.showInactive(); win.setBounds(display.bounds); });
  const layer = { role, win, display, bounds, ids: [] };
  win.on("closed", () => { layers = layers.filter((l) => l !== layer); });
  layers.push(layer);
  return layer;
}
// ---------- widget windows ----------
let rects = new Map(); // widget id → where it is on screen
let regionTimer = null;
const widgetLayers = () => layers.filter((l) => l.role === "widgets");
function sendRegion(layer) {
  const { width, height } = layer.display.bounds;
  layer.win.webContents.send("region", { x: layer.bounds.x - layer.display.bounds.x, y: layer.bounds.y - layer.display.bounds.y, width, height, ids: layer.ids });
}
function arrange() {
  regionTimer = null;
  const display = screen.getPrimaryDisplay(), wanted = store.config.widgets.map((w) => w.id);
  const known = wanted.filter((id) => rects.has(id)).map((id) => ({ id, ...rects.get(id) }));
  const visible = widgetsHidden ? [] : known.filter((r) => r.width);
  const groups = split(visible, display.bounds);
  // Widgets not measured yet, or showing nothing now, stay loaded in the first window so they can report.
  const rest = wanted.filter((id) => !groups.some((g) => g.ids.includes(id)));
  if (!groups.length) groups.push({ ids: [], bounds: null });
  groups[0].ids.push(...rest);
  const current = widgetLayers();
  for (const extra of current.splice(groups.length)) extra.win.destroy();
  groups.forEach((g, i) => {
    const b = g.bounds && { ...g.bounds, x: g.bounds.x + display.bounds.x, y: g.bounds.y + display.bounds.y };
    const layer = current[i] || createLayer("widgets", display, b || { ...display.bounds, width: 32, height: 32 });
    layer.ids = g.ids;
    if (b) layer.bounds = b;
    layer.shape = visible.filter((r) => g.ids.includes(r.id)).map((r) => ({ x: r.x - g.bounds.x, y: r.y - g.bounds.y, width: r.width, height: r.height }));
    sendRegion(layer);
    place(layer);
  });
}
function place({ win, bounds, shape }) {
  // Only the widgets themselves catch clicks; the rest of the window lets them through.
  // An empty shape would mean "the whole window", so hide it instead.
  if (!shape.length) return win.hide();
  const now = win.getBounds();
  if (["x", "y", "width", "height"].some((k) => now[k] !== bounds[k])) win.setBounds(bounds);
  win.setShape(shape);
  if (!win.isVisible()) { win.showInactive(); win.setBounds(bounds); win.setShape(shape); }
}
const arrangeSoon = () => { regionTimer = regionTimer || setTimeout(arrange, 100); };
function rebuildLayers() {
  for (const { win } of [...layers]) win.destroy();
  layers = [];
  if (store.config.wallpaper.type !== "none") {
    for (const display of screen.getAllDisplays()) createLayer("wallpaper", display);
  }
  rects = new Map();
  arrange();
}
function openStudio() {
  if (studio) { studio.show(); studio.focus(); return; }
  studio = new BrowserWindow({ width: 1440, height: 900, minWidth: 1080, minHeight: 660, backgroundColor: "#111116",
    title: "Widget Studio", icon: path.join(ASSETS, "icon.png"), autoHideMenuBar: true, webPreferences: prefs() });
  studio.setMenu(null);
  lockDown(studio);
  studio.loadFile(path.join(SRC, "studio", "index.html"));
  studio.on("closed", () => { studio = null; });
}

// ---------- config ----------
const usesParallax = () => store.config.wallpaper.effects.parallax > 0;
function applyConfig(previousType) {
  const { wallpaper, settings } = store.config;
  if (previousType !== undefined && (previousType === "none") !== (wallpaper.type === "none")) rebuildLayers();
  updateSources();
  setAutostart(settings.autostart);
  arrangeSoon();
}
// Nothing is captured or measured unless something on screen shows it.
function updateSources() {
  music.configure(store.config.settings);
  const { wallpaper, widgets } = store.config;
  const props = wallpaper.props[wallpaper.type];
  audio.setEnabled(!live.paused && (wallpaper.type === "spectrum" || props.audio > 0 || widgets.some((w) => w.type === "visualizer")));
  system.setEnabled(!live.paused && widgets.some((w) => w.type === "system"));
}
let autostart = null;
function setAutostart(on) {
  if (on === autostart) return;
  autostart = on;
  const file = path.join(app.getPath("appData"), "autostart", "widget-studio.desktop");
  if (!on) return fs.rmSync(file, { force: true });
  const quote = (s) => `"${s.replace(/(["`$\\])/g, "\\$1").replace(/%/g, "%%")}"`;
  const command = [process.execPath, ...(app.isPackaged ? [] : [app.getAppPath()])].map(quote).join(" ");
  const entry = `[Desktop Entry]\nType=Application\nName=Widget Studio\nExec=${command} --hidden\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, entry);
}

// ---------- cover art ----------
let coverUrl = null;
async function loadCover(url) {
  let bytes;
  if (url.startsWith("file://")) bytes = await fs.promises.readFile(fileURLToPath(url));
  else if (/^https?:\/\//.test(url)) {
    const res = await net.fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    bytes = Buffer.from(await res.arrayBuffer());
  } else return null;
  if (bytes.length > 15e6) return null;
  let image = nativeImage.createFromBuffer(bytes);
  if (image.isEmpty()) {
    // Formats nativeImage cannot decode (WebP) still display fine in the page.
    const mime = bytes.subarray(8, 12).toString("latin1") === "WEBP" ? "image/webp" : null;
    return mime && { src: `data:${mime};base64,${bytes.toString("base64")}`, accent: null };
  }
  if (image.getSize().width > 400) image = image.resize({ width: 400 });
  // JPEG, not the much larger PNG that toDataURL gives: every window holds a copy of this string.
  return { src: `data:image/jpeg;base64,${image.toJPEG(88).toString("base64")}`, accent: accentOf(image) };
}
// The most vivid common colour, lifted so it stays readable on a dark background.
function accentOf(image) {
  const px = image.resize({ width: 24, height: 24 }).toBitmap();
  let r = 0, g = 0, b = 0, sum = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const max = Math.max(px[i], px[i + 1], px[i + 2]), min = Math.min(px[i], px[i + 1], px[i + 2]);
    const weight = ((max - min) / 255) ** 2 + 0.0005;
    b += px[i] * weight; g += px[i + 1] * weight; r += px[i + 2] * weight; sum += weight;
  }
  const lift = Math.min(6, 215 / Math.max(1, r / sum, g / sum, b / sum));
  return "#" + [r, g, b].map((c) => Math.min(255, Math.round((c / sum) * Math.max(1, lift))).toString(16).padStart(2, "0")).join("");
}
music.on("change", (state) => {
  live.music = state;
  broadcast("music", state);
  const url = (state && state.art) || "";
  if (url === coverUrl) return;
  coverUrl = url;
  loadCover(url).catch(() => null).then((cover) => {
    if (coverUrl !== url) return;
    live.cover = cover;
    broadcast("cover", cover);
  });
});

// ---------- auto pause ----------
const ids = (role) => layers.filter((l) => l.role === role && l.win.isVisible()).map((l) => l.win.getNativeWindowHandle().readUInt32LE(0));
async function checkPause() {
  const { pause, battery } = store.config.settings;
  let result = battery && powerMonitor.isOnBatteryPower();
  const root = await xprop(["-root", "_NET_ACTIVE_WINDOW", "_NET_CLIENT_LIST_STACKING"]);
  const [active = "", order = ""] = root.split("\n");
  await stacking.fix(order.slice(order.indexOf("#")), ids("wallpaper"), ids("widgets"));
  if (!result && pause !== "never") {
    const id = (active.match(/0x[0-9a-f]+/i) || [])[0];
    if (id && !/^0x0+$/.test(id)) {
      const state = await xprop(["-id", id, "_NET_WM_STATE"]);
      const hidden = state.includes("_HIDDEN");
      const maximized = state.includes("MAXIMIZED_VERT") && state.includes("MAXIMIZED_HORZ");
      result = !hidden && (state.includes("_FULLSCREEN") || (pause === "maximized" && maximized));
    }
  }
  autoPaused = Boolean(result);
  // Widgets are covered too, unless the pause is only about the battery.
  music.setSlow(autoPaused && !(battery && powerMonitor.isOnBatteryPower()) && !studio);
  refreshPaused();
  setTimeout(checkPause, 1500);
}
function trackMouse() {
  let last = "";
  setInterval(() => {
    if (!usesParallax() || live.paused) return;
    const p = screen.getCursorScreenPoint(), { bounds: b } = screen.getDisplayNearestPoint(p);
    const at = { x: ((p.x - b.x) / b.width) * 2 - 1, y: ((p.y - b.y) / b.height) * 2 - 1 };
    const key = `${p.x},${p.y}`;
    if (key !== last) broadcast("mouse", at);
    last = key;
  }, 33);
}

// ---------- tray ----------
function buildTray() {
  tray = tray || new Tray(path.join(ASSETS, "tray.png"));
  tray.setToolTip("Widget Studio");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Mở trình chỉnh sửa", click: openStudio },
    { type: "separator" },
    { label: "Tạm dừng hình nền", type: "checkbox", checked: userPaused, click: (i) => { userPaused = i.checked; refreshPaused(); } },
    { label: "Ẩn widget", type: "checkbox", checked: widgetsHidden, click: (i) => { widgetsHidden = i.checked; arrange(); } },
    { type: "separator" },
    { label: "Thoát", click: () => app.quit() },
  ]));
}

// ---------- ipc ----------
const handle = (name, fn) => ipcMain.handle(name, (event, ...args) => {
  // Only the app's own top-level pages may call in, never a web wallpaper's frame.
  if (event.senderFrame !== event.sender.mainFrame) throw new Error("forbidden");
  return fn(event, ...args);
});
const fromStudio = (event) => studio && event.sender === studio.webContents;

handle("init", () => {
  const { width, height } = screen.getPrimaryDisplay().bounds;
  return { config: store.config, live, screen: { width, height } };
});
handle("config:set", (event, next) => {
  if (!fromStudio(event)) return;
  const before = store.config.wallpaper.type, { video, fps } = store.config.settings;
  const config = store.set(next);
  applyConfig(before);
  broadcast("config", config, event.sender);
  const w = config.wallpaper;
  if (w.type === "video" && (video !== config.settings.video || fps !== config.settings.fps)) broadcast("video", w.props.video.src);
});
handle("music", (_, action, value) => music.control(action, value));
handle("shape", (event, list) => {
  const layer = widgetLayers().find((l) => l.win.webContents === event.sender);
  if (!layer || !Array.isArray(list)) return;
  for (const r of list.slice(0, 60)) {
    if (layer.ids.includes(r.id)) rects.set(r.id, { x: r.x | 0, y: r.y | 0, width: Math.max(0, r.width | 0), height: Math.max(0, r.height | 0) });
  }
  arrangeSoon();
});
const FILTERS = {
  image: [{ name: "Ảnh", extensions: ["jpg", "jpeg", "png", "webp", "gif", "avif", "bmp", "svg"] }],
  video: [{ name: "Video", extensions: ["mp4", "webm", "mkv", "mov", "m4v", "ogv"] }],
  html: [{ name: "HTML", extensions: ["html", "htm"] }],
};
handle("pick", async (_, kind) => {
  const folder = kind === "folder";
  const r = await dialog.showOpenDialog(studio, { properties: [folder ? "openDirectory" : "openFile"], filters: folder ? [] : FILTERS[kind] });
  return r.canceled ? null : r.filePaths[0];
});
handle("folder", async (_, dir) => {
  try {
    const names = await fs.promises.readdir(dir);
    return names.filter((n) => IMAGE.test(n)).sort().slice(0, 2000).map((n) => pathToFileURL(path.join(dir, n)).href);
  } catch { return []; }
});
handle("weather", (_, city) => weather.get(city));
handle("todo", (_, id, index) => {
  const next = structuredClone(store.config), widget = next.widgets.find((w) => w.id === id && w.type === "todo");
  if (!widget) return;
  widget.props.items = toggleTodo(widget.props.items, index);
  broadcast("config", store.set(next));
});
handle("region", (event) => {
  const layer = widgetLayers().find((l) => l.win.webContents === event.sender);
  if (layer) sendRegion(layer);
});
handle("video", (_, src) => {
  const { video, fps } = store.config.settings;
  if (video === "original") return src;
  const tallest = Math.max(...screen.getAllDisplays().map((d) => Math.round(d.bounds.height * d.scaleFactor)));
  return videos.best(String(src), video === "screen" ? tallest : Math.min(tallest, Number(video)), Number(fps));
});
handle("poster", (_, src) => videos.poster(String(src)));
handle("preset:export", async (_, preset) => {
  const clean = cleanPreset(preset);
  const r = await dialog.showSaveDialog(studio, { defaultPath: `${clean.name.replace(/[/\\]/g, "-")}.widgetstudio.json` });
  if (r.canceled) return false;
  await fs.promises.writeFile(r.filePath, JSON.stringify(clean, null, 2));
  return true;
});
handle("preset:import", async () => {
  const r = await dialog.showOpenDialog(studio, { properties: ["openFile"], filters: [{ name: "Preset", extensions: ["json"] }] });
  if (r.canceled) return null;
  try {
    const data = JSON.parse(await fs.promises.readFile(r.filePaths[0], "utf8"));
    if (!data || !data.wallpaper || !Array.isArray(data.widgets)) throw new Error();
    return cleanPreset(data);
  } catch { return { error: "Tệp này không phải preset của Widget Studio." }; }
});

// ---------- lifecycle ----------
app.on("second-instance", (_, argv) => { if (!argv.includes("--hidden")) openStudio(); });
app.on("window-all-closed", () => {}); // keeps running in the tray
app.on("will-quit", () => { audio.setEnabled(false); music.stop(); videos.stop(); if (store) store.flush(); });
app.whenReady().then(() => {
  store = new Store(app.getPath("userData"));
  buildTray();
  rebuildLayers();
  applyConfig();
  music.start();
  checkPause();
  trackMouse();
  if (!process.argv.includes("--hidden")) openStudio();
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(rebuildLayers, 800); };
  screen.on("display-added", later);
  screen.on("display-removed", later);
  screen.on("display-metrics-changed", (_, __, changed) => { if (changed.includes("bounds") || changed.includes("scaleFactor")) later(); });
});
