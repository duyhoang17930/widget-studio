const { app, screen } = require("electron");
const { execFile } = require("child_process");
const os = require("os");
const koffi = require("koffi");
const { Smtc } = require("./smtc");
const { captureLoopback } = require("./loopback");
const { netstatBytes } = require("../system");

const user32 = koffi.load("user32.dll");
const RECT = koffi.struct("RECT", { left: "long", top: "long", right: "long", bottom: "long" });
koffi.struct("MONITORINFO", { cbSize: "uint32", rcMonitor: RECT, rcWork: RECT, dwFlags: "uint32" });
const FindWindow = user32.func("intptr __stdcall FindWindowA(const char *cls, const char *name)");
const FindWindowEx = user32.func("intptr __stdcall FindWindowExA(intptr parent, intptr after, const char *cls, const char *name)");
const SendMessageTimeout = user32.func("intptr __stdcall SendMessageTimeoutA(intptr w, uint32 msg, uintptr wp, intptr lp, uint32 flags, uint32 ms, _Out_ uintptr *result)");
const SetParent = user32.func("intptr __stdcall SetParent(intptr child, intptr parent)");
const GetStyle = user32.func("intptr __stdcall GetWindowLongPtrA(intptr w, int index)");
const SetStyle = user32.func("intptr __stdcall SetWindowLongPtrA(intptr w, int index, intptr value)");
const SetLayered = user32.func("bool __stdcall SetLayeredWindowAttributes(intptr w, uint32 key, uint8 alpha, uint32 flags)");
const SetWindowPos = user32.func("bool __stdcall SetWindowPos(intptr w, intptr after, int x, int y, int cx, int cy, uint32 flags)");
const IsWindow = user32.func("bool __stdcall IsWindow(intptr w)");
const IsZoomed = user32.func("bool __stdcall IsZoomed(intptr w)");
const GetMetric = user32.func("int __stdcall GetSystemMetrics(int index)");
const GetForeground = user32.func("intptr __stdcall GetForegroundWindow()");
const GetClassName = user32.func("int __stdcall GetClassNameA(intptr w, _Out_ uint8 *buffer, int size)");
const GetWindowRect = user32.func("bool __stdcall GetWindowRect(intptr w, _Out_ RECT *rect)");
const MonitorFrom = user32.func("intptr __stdcall MonitorFromWindow(intptr w, uint32 flags)");
const GetMonitorInfo = user32.func("bool __stdcall GetMonitorInfoA(intptr monitor, _Inout_ MONITORINFO *info)");
const SystemParameters = user32.func("bool __stdcall SystemParametersInfoA(uint32 action, uint32 param, void *data, uint32 flags)");

const GWL_STYLE = -16, GWL_EXSTYLE = -20, GWLP_OWNER = -8;
const WS_CHILD = 0x40000000, WS_POPUP = 0x80000000, WS_EX_LAYERED = 0x80000, WS_EX_TOOLWINDOW = 0x80, WS_EX_NOACTIVATE = 0x8000000;
const HWND_TOP = 0, HWND_BOTTOM = 1, NOSIZE = 1, NOMOVE = 2, NOACTIVATE = 0x10, FRAMECHANGED = 0x20;
const hwnd = (win) => {
  const b = win.getNativeWindowHandle();
  return b.length === 8 ? Number(b.readBigInt64LE(0)) : b.readInt32LE(0);
};
const bits = (value, set, clear = 0) => Number((BigInt.asUintN(32, BigInt(value)) | BigInt(set)) & ~BigInt(clear));

// Finds the window that sits between the static wallpaper and the desktop icons.
let desk = null;
function desktop() {
  if (desk && IsWindow(desk.progman) && IsWindow(desk.parent)) return desk;
  const progman = FindWindow("Progman", null);
  if (!progman) return (desk = null);
  // Asks Explorer to split the wallpaper from the icons. Undocumented, but every wallpaper app relies on it.
  SendMessageTimeout(progman, 0x052c, 0xd, 0x1, 0, 1000, [0]);
  for (let w = 0; (w = FindWindowEx(0, w, "WorkerW", null)); ) {
    if (!FindWindowEx(w, 0, "SHELLDLL_DefView", null)) continue;
    const behind = FindWindowEx(0, w, "WorkerW", null);
    if (behind) return (desk = { progman, parent: behind, icons: 0 });
  }
  // Windows 11 24H2 and later keep the icons inside Progman: go in as a sibling just below them.
  // No icons at all means Explorer is still starting.
  const icons = FindWindowEx(progman, 0, "SHELLDLL_DefView", null);
  return (desk = icons ? { progman, parent: progman, icons } : null);
}
let attachedTo = null;
function attach(role, win, area) {
  const d = desktop(), w = hwnd(win);
  if (!d) return;
  attachedTo = d;
  if (role === "widgets") {
    // Owned by the desktop: stays above the icons, below every app, and survives Win+D.
    SetStyle(w, GWLP_OWNER, d.progman);
    SetStyle(w, GWL_EXSTYLE, bits(GetStyle(w, GWL_EXSTYLE), WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE));
    SetWindowPos(w, HWND_BOTTOM, 0, 0, 0, 0, NOSIZE | NOMOVE | NOACTIVATE);
    return;
  }
  const r = screen.dipToScreenRect(win, area);
  SetStyle(w, GWL_STYLE, bits(GetStyle(w, GWL_STYLE), WS_CHILD, WS_POPUP));
  if (d.icons) {
    SetStyle(w, GWL_EXSTYLE, bits(GetStyle(w, GWL_EXSTYLE), WS_EX_LAYERED));
    SetLayered(w, 0, 255, 2);
  }
  SetParent(w, d.parent);
  // Child positions count from the corner of the whole virtual screen.
  SetWindowPos(w, d.icons || HWND_TOP, r.x - GetMetric(76), r.y - GetMetric(77), r.width, r.height, NOACTIVATE | FRAMECHANGED);
}
const className = (w) => {
  const buffer = Buffer.alloc(128);
  return buffer.toString("latin1", 0, GetClassName(w, buffer, buffer.length));
};
async function check(mode, { widgets, rebuild }) {
  // An Explorer restart takes our wallpaper down with it, and at login we may be up before Explorer.
  const now = desktop();
  if (now && now !== attachedTo) { attachedTo = now; rebuild(); }
  const front = GetForeground();
  if (mode === "never" || !front || widgets.some((win) => hwnd(win) === front)) return false;
  if (["Progman", "WorkerW", "Shell_TrayWnd", "XamlExplorerHostIslandWindow"].includes(className(front))) return false;
  if (mode === "maximized" && IsZoomed(front)) return true;
  const rect = {}, info = { cbSize: koffi.sizeof("MONITORINFO"), rcMonitor: {}, rcWork: {}, dwFlags: 0 };
  if (!GetWindowRect(front, rect) || !GetMonitorInfo(MonitorFrom(front, 2), info)) return false;
  const m = info.rcMonitor;
  return rect.left <= m.left && rect.top <= m.top && rect.right >= m.right && rect.bottom >= m.bottom;
}
module.exports = {
  // Windows reports windows inside the desktop as hidden, which would freeze them.
  disabledFeatures: ["CalculateNativeWinOcclusion"],
  windowOptions: (role) => ({ thickFrame: false, roundedCorners: false, ...(role === "widgets" ? { type: "toolbar", focusable: false } : {}) }),
  attach,
  check,
  music: new Smtc({ WIDGET_STUDIO_EXE: process.execPath, WIDGET_STUDIO_ARGS: app.isPackaged ? "--hidden" : `"${app.getAppPath()}" --hidden` }),
  captureAudio: captureLoopback,
  net: () => new Promise((resolve) => execFile("netstat", ["-e"], { windowsHide: true }, (e, out) => resolve(netstatBytes(e ? "" : out)))),
  memory: async () => ({ total: os.totalmem(), used: os.totalmem() - os.freemem() }),
  setAutostart(on) {
    app.setLoginItemSettings({ openAtLogin: on, name: "Widget Studio", path: process.execPath, args: [...(app.isPackaged ? [] : [app.getAppPath()]), "--hidden"] });
  },
  // Repaints the user's own wallpaper once ours is gone.
  quit() { SystemParameters(20, 0, null, 3); },
};
