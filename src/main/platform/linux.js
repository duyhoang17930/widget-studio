const { app } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Playerctl } = require("../music");
const { RATE } = require("../audio");
const { Stacking, xprop } = require("../stacking");
const { netBytes, memory } = require("../system");

const stacking = new Stacking();
const xid = (win) => win.getNativeWindowHandle().readUInt32LE(0);

async function check(mode, { wallpapers, widgets }) {
  const root = await xprop(["-root", "_NET_ACTIVE_WINDOW", "_NET_CLIENT_LIST_STACKING"]);
  const [active = "", order = ""] = root.split("\n");
  await stacking.fix(order.slice(order.indexOf("#")), wallpapers.map(xid), widgets.map(xid));
  if (mode === "never") return false;
  const id = (active.match(/0x[0-9a-f]+/i) || [])[0];
  if (!id || /^0x0+$/.test(id)) return false;
  const state = await xprop(["-id", id, "_NET_WM_STATE"]);
  const maximized = state.includes("MAXIMIZED_VERT") && state.includes("MAXIMIZED_HORZ");
  return !state.includes("_HIDDEN") && (state.includes("_FULLSCREEN") || (mode === "maximized" && maximized));
}
function captureAudio({ onPcm, onEnd }) {
  const proc = spawn("parec", ["-d", "@DEFAULT_MONITOR@", "--format=s16le", `--rate=${RATE}`,
    "--channels=1", "--latency-msec=30", "--client-name=Widget Studio"], { stdio: ["ignore", "pipe", "ignore"] });
  proc.stdout.on("data", onPcm);
  proc.on("error", onEnd);
  proc.on("exit", onEnd);
  return () => proc.kill();
}
function setAutostart(on) {
  const file = path.join(app.getPath("appData"), "autostart", "widget-studio.desktop");
  if (!on) return fs.rmSync(file, { force: true });
  const quote = (s) => `"${s.replace(/(["`$\\])/g, "\\$1").replace(/%/g, "%%")}"`;
  const command = [process.execPath, ...(app.isPackaged ? [] : [app.getAppPath()])].map(quote).join(" ");
  const entry = `[Desktop Entry]\nType=Application\nName=Widget Studio\nExec=${command} --hidden\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, entry);
}
module.exports = {
  disabledFeatures: [],
  windowOptions: () => ({ type: "desktop" }),
  attach() {},
  check,
  music: new Playerctl(),
  captureAudio,
  net: async () => netBytes(await fs.promises.readFile("/proc/net/dev", "utf8")),
  memory: async () => memory(await fs.promises.readFile("/proc/meminfo", "utf8")),
  setAutostart,
  quit() {},
};
