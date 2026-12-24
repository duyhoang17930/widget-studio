// Lists where the app's windows sit on the Windows desktop.
const koffi = require("koffi");
const u = koffi.load("user32.dll");
const proto = koffi.proto("bool __stdcall EnumProc(intptr w, intptr l)");
const Enum = u.func("bool __stdcall EnumWindows(EnumProc *cb, intptr l)"), EnumChild = u.func("bool __stdcall EnumChildWindows(intptr p, EnumProc *cb, intptr l)");
const Cls = u.func("int __stdcall GetClassNameA(intptr w, _Out_ uint8 *b, int n)"), Txt = u.func("int __stdcall GetWindowTextA(intptr w, _Out_ uint8 *b, int n)");
const Vis = u.func("bool __stdcall IsWindowVisible(intptr w)"), Parent = u.func("intptr __stdcall GetAncestor(intptr w, uint32 f)");
const R = koffi.struct("R", { l: "long", t: "long", r: "long", b: "long" }), Rect = u.func("bool __stdcall GetWindowRect(intptr w, _Out_ R *r)");
const str = (f, w) => { const b = Buffer.alloc(200); return b.toString("latin1", 0, f(w, b, 200)); };
const line = (w) => { const r = {}; Rect(w, r); return `${str(Cls, w)} "${str(Txt, w)}" visible=${Vis(w)} ${r.l},${r.t} ${r.r - r.l}x${r.b - r.t}`; };
// The wallpaper has to be inside the desktop (Progman or WorkerW), the widgets a visible window of their own.
let wallpaper = false, widgets = 0;
Enum((w) => {
  const host = ["Progman", "WorkerW"].includes(str(Cls, w)), ours = str(Txt, w).startsWith("Widget Studio");
  if ((host || ours) && Vis(w)) {
    console.log(line(w));
    if (ours) widgets++;
    if (host) EnumChild(w, (k) => {
      if (Parent(k, 1) !== w) return true;
      console.log("   └", line(k));
      if (str(Txt, k).startsWith("Widget Studio") && Vis(k)) wallpaper = true;
      return true;
    }, 0);
  }
  return true;
}, 0);
console.log(`wallpaper=${wallpaper} widget windows=${widgets}`);
process.exit(wallpaper && widgets ? 0 : 1);
