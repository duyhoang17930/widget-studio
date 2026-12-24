// Keeps the desktop layers in order: wallpaper, then GNOME's desktop icons, then the widgets.
const { execFile } = require("child_process");

const xprop = (args) => new Promise((resolve) => execFile("xprop", args, { timeout: 2000 }, (e, out) => resolve(e ? "" : out)));

// Electron cannot place a window below another one, so ask the window manager directly.
const RESTACK = `
import ctypes as C, sys
x=C.CDLL("libX11.so.6"); P=C.c_void_p; U=C.c_ulong
x.XOpenDisplay.restype=P; x.XDefaultRootWindow.argtypes=[P]; x.XDefaultRootWindow.restype=U
x.XInternAtom.argtypes=[P,C.c_char_p,C.c_int]; x.XInternAtom.restype=U
x.XSendEvent.argtypes=[P,U,C.c_int,C.c_long,P]; x.XSync.argtypes=[P,C.c_int]
class M(C.Structure): _fields_=[("type",C.c_int),("serial",U),("send",C.c_int),("dpy",P),("win",U),("mt",U),("fmt",C.c_int),("l",C.c_long*5)]
class E(C.Union): _fields_=[("m",M),("pad",C.c_long*24)]
d=x.XOpenDisplay(None)
if not d: sys.exit(1)
a=[int(v) for v in sys.argv[1:]]
for win,sib,mode in zip(a[0::3],a[1::3],a[2::3]):
    e=E(); e.m.type=33; e.m.win=win; e.m.mt=x.XInternAtom(d,b"_NET_RESTACK_WINDOW",0); e.m.fmt=32
    e.m.l[0]=2; e.m.l[1]=sib; e.m.l[2]=mode
    x.XSendEvent(d,x.XDefaultRootWindow(d),0,(1<<19)|(1<<20),C.byref(e))
x.XSync(d,0)
`;
const ABOVE = 0, BELOW = 1;
// order: window ids bottom to top. Returns [window, sibling, mode] moves.
function moves(order, icons, wallpapers, widgets) {
  const at = (id) => order.indexOf(id), out = [];
  if (at(icons) < 0) return out;
  for (const w of wallpapers) if (at(w) > at(icons)) out.push([w, icons, BELOW]);
  for (const w of widgets) if (at(w) >= 0 && at(w) < at(icons)) out.push([w, icons, ABOVE]);
  return out;
}
class Stacking {
  classes = new Map();
  // stacking: value of _NET_CLIENT_LIST_STACKING, which the pause check reads anyway
  async fix(stacking, wallpapers, widgets) {
    const order = (stacking.match(/0x[0-9a-f]+/gi) || []).map(Number);
    for (const id of this.classes.keys()) if (!order.includes(id)) this.classes.delete(id);
    for (const id of order) {
      if (this.classes.has(id) || wallpapers.includes(id) || widgets.includes(id)) continue;
      const info = await xprop(["-id", String(id), "WM_CLASS", "_NET_WM_WINDOW_TYPE"]);
      this.classes.set(id, /TYPE_DESKTOP/.test(info) && /"gjs"/i.test(info));
    }
    const icons = order.find((id) => this.classes.get(id));
    const list = icons ? moves(order, icons, wallpapers, widgets) : [];
    if (list.length) execFile("python3", ["-c", RESTACK, ...list.flat().map(String)], { timeout: 3000 }, () => {});
  }
}
module.exports = { Stacking, moves, xprop };
