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
function parse(stdout, ignore = []) {
  const players = stdout.split(RS).map((r) => r.replace(/^\n/, "")).filter(Boolean).map((record) => {
    const [player, status, position, length, art, title, artist, album] = record.split(FS);
    return { player, status, position: Number(position) / 1e6 || 0, length: Number(length) / 1e6 || 0,
      art: art || "", title: title || "", artist: artist || "", album: album || "" };
  }).filter((p) => !ignore.some((word) => p.title.toLowerCase().includes(word)));
  return players.find((p) => p.status === "Playing") || players.find((p) => p.status === "Paused") || players[0] || null;
}

class Music extends EventEmitter {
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
      this.target = parse(await playerctl(["-a", "metadata", "--format", FORMAT]), this.ignore);
      this.state = this.visible(this.target);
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
  stop() { clearTimeout(this.timer); }
  async control(action, value) {
    if (!this.target) return;
    const target = ["-p", this.target.player];
    if (["previous", "play-pause", "next"].includes(action)) await playerctl([...target, action]);
    else if (action === "seek" && Number.isFinite(value) && value >= 0) await playerctl([...target, "position", String(value)]);
  }
}
module.exports = { Music, parse, FORMAT };
