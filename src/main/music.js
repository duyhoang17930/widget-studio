const { execFile } = require("child_process");
const { EventEmitter } = require("events");

const FS = "\x1f", RS = "\x1e";
const FIELDS = ["playerInstance", "status", "position", "mpris:length", "mpris:artUrl", "title", "artist", "album"];
const FORMAT = FIELDS.map((f) => `{{${f}}}`).join(FS) + RS;

function playerctl(args) {
  return new Promise((resolve) => {
    execFile("playerctl", args, { encoding: "utf8", timeout: 3000 }, (error, stdout) => resolve(error ? "" : stdout));
  });
}

// Prefers whichever player is actually playing, then a paused one.
// Players whose title contains an ignored word (a TikTok tab, say) are skipped.
function choose(all, ignore = []) {
  const players = all.filter((p) => !ignore.some((word) => p.title.toLowerCase().includes(word)));
  return players.find((p) => p.status === "Playing") || players.find((p) => p.status === "Paused") || players[0] || null;
}
function read(stdout) {
  return stdout.split(RS).map((r) => r.replace(/^\n/, "")).filter(Boolean).map((record) => {
    const [player, status, position, length, art, title, artist, album] = record.split(FS);
    return { player, status, position: Number(position) / 1e6 || 0, length: Number(length) / 1e6 || 0,
      art: art || "", title: title || "", artist: artist || "", album: album || "" };
  });
}
const parse = (stdout, ignore) => choose(read(stdout), ignore);

class Playerctl {
  async poll() { return read(await playerctl(["-a", "metadata", "--format", FORMAT])); }
  control(player, action, value) { return playerctl(["-p", player, ...(action === "seek" ? ["position", String(value)] : [action])]); }
  stop() {}
}

class Music extends EventEmitter {
  constructor(backend) { super(); this.backend = backend; }
  state = null;
  target = null; // what the buttons control, even while a long-paused song is hidden
  ignore = [];
  idle = 0; // ms, 0 = never hide
  configure({ ignore, idle }) {
    this.ignore = ignore.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    this.idle = idle * 60000;
  }
  // Hides a song once it has been paused for too long.
  visible(player, now = Date.now()) {
    const key = player && player.status !== "Playing" ? `${player.player}|${player.title}` : null;
    if (key !== this.pausedKey) { this.pausedKey = key; this.pausedAt = now; }
    return key && this.idle && now - this.pausedAt >= this.idle ? null : player;
  }
  start() {
    const poll = this.poll = async () => {
      clearTimeout(this.timer);
      this.target = choose(await this.backend.poll(), this.ignore);
      this.state = this.visible(this.target);
      if (this.stopped) return;
      this.emit("change", this.state);
      this.timer = setTimeout(poll, this.slow ? 5000 : 1000);
    };
    poll();
  }
  setSlow(on) {
    if (Boolean(this.slow) === on) return;
    this.slow = on;
    if (!on) this.poll();
  }
  stop() { this.stopped = true; clearTimeout(this.timer); this.backend.stop(); }
  async control(action, value) {
    if (!this.target) return;
    const seek = action === "seek" && Number.isFinite(value) && value >= 0;
    if (seek || ["previous", "play-pause", "next"].includes(action)) await this.backend.control(this.target.player, action, value);
  }
}
module.exports = { Music, Playerctl, parse, FORMAT };
