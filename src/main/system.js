const os = require("os");
const fs = require("fs");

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
class System {
  constructor(onData) { this.onData = onData; }
  setEnabled(on) {
    if (on === Boolean(this.timer)) return;
    if (!on) { clearInterval(this.timer); this.timer = null; return; }
    const read = () => ({ cpu: cpuTimes(), net: netBytes(fs.readFileSync("/proc/net/dev", "utf8")), at: Date.now() });
    let last = read();
    this.timer = setInterval(() => {
      const now = read(), s = (now.at - last.at) / 1000 || 1, total = now.cpu.total - last.cpu.total;
      this.onData({
        cpu: total ? 1 - (now.cpu.idle - last.cpu.idle) / total : 0,
        mem: memory(fs.readFileSync("/proc/meminfo", "utf8")),
        down: Math.max(0, now.net.rx - last.net.rx) / s, up: Math.max(0, now.net.tx - last.net.tx) / s,
      });
      last = now;
    }, 2000);
  }
}
module.exports = { System, netBytes, memory };
