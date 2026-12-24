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
function parse(stdout) {
  const players = stdout.split(RS).map((r) => r.replace(/^\n/, "")).filter(Boolean).map((record) => {
    const [player, status, position, length, art, title, artist, album] = record.split(FS);
    return { player, status, position: Number(position) / 1e6 || 0, length: Number(length) / 1e6 || 0,
      art: art || "", title: title || "", artist: artist || "", album: album || "" };
  });
  return players.find((p) => p.status === "Playing") || players.find((p) => p.status === "Paused") || players[0] || null;
}

class Music extends EventEmitter {
  state = null;
  start() {
    const poll = this.poll = async () => {
      clearTimeout(this.timer);
      this.state = parse(await playerctl(["-a", "metadata", "--format", FORMAT]));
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
    const target = this.state ? ["-p", this.state.player] : [];
    if (["previous", "play-pause", "next"].includes(action)) await playerctl([...target, action]);
    else if (action === "seek" && Number.isFinite(value) && value >= 0) await playerctl([...target, "position", String(value)]);
  }
}
module.exports = { Music, parse, FORMAT };
