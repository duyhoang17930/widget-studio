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
const seen = [];
Enum((w) => {
  const c = str(Cls, w), t = str(Txt, w);
  if (["Progman", "WorkerW"].includes(c) || t.startsWith("Widget Studio")) {
    console.log(line(w)); if (Vis(w)) seen.push(t);
    EnumChild(w, (k) => { if (Parent(k, 1) === w) { console.log("   └", line(k)); seen.push(str(Txt, k)); } return true; }, 0);
  }
  return true;
}, 0);
const ok = seen.includes("Widget Studio wallpaper") && seen.includes("Widget Studio widgets");
console.log(ok ? "both layers present" : "LAYER MISSING");
process.exit(ok ? 0 : 1);
