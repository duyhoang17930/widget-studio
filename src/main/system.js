const os = require("os");

function cpuTimes() {
  let idle = 0, total = 0;
  for (const { times } of os.cpus()) {
    idle += times.idle;
    for (const t of Object.values(times)) total += t;
  }
  return { idle, total };
}
function netBytes(raw) {
  let rx = 0, tx = 0;
  for (const line of raw.split("\n")) {
    const m = line.match(/^\s*([^:\s]+):\s*(.*)$/);
    // Skip loopback and virtual interfaces, whose traffic is already counted on the real one.
    if (!m || /^(lo|docker|br-|veth|virbr|tun|tap|wg)/.test(m[1])) continue;
    const n = m[2].trim().split(/\s+/).map(Number);
    rx += n[0]; tx += n[8];
  }
  return { rx, tx };
}
function memory(raw) {
  const kb = (k) => Number((raw.match(new RegExp(`^${k}:\\s+(\\d+)`, "m")) || [])[1]) * 1024 || 0;
  const total = kb("MemTotal");
  return { total, used: total - kb("MemAvailable") };
}
// "netstat -e": the first line holding just two numbers is bytes received and sent, in any language.
function netstatBytes(raw) {
  const m = raw.match(/^[^\d\r\n]*(\d+)\s+(\d+)\s*$/m);
  return { rx: m ? Number(m[1]) : 0, tx: m ? Number(m[2]) : 0 };
}
class System {
  constructor(platform, onData) { this.platform = platform; this.onData = onData; }
  setEnabled(on) {
    if (on === Boolean(this.timer)) return;
    if (!on) { clearInterval(this.timer); this.timer = null; return; }
    const read = async () => ({ cpu: cpuTimes(), net: await this.platform.net(), at: Date.now() });
    let last = null;
    const tick = async () => {
      const now = await read(), mem = await this.platform.memory();
      if (!last) { last = now; return; }
      const s = (now.at - last.at) / 1000 || 1, total = now.cpu.total - last.cpu.total;
      this.onData({
        cpu: total ? 1 - (now.cpu.idle - last.cpu.idle) / total : 0,
        mem,
        down: Math.max(0, now.net.rx - last.net.rx) / s, up: Math.max(0, now.net.tx - last.net.tx) / s,
      });
      last = now;
    };
    this.timer = setInterval(() => tick().catch(() => {}), 2000);
    tick().catch(() => {});
  }
}
module.exports = { System, netBytes, netstatBytes, memory };
