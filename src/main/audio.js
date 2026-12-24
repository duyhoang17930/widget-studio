// Captures what the speakers are playing (PulseAudio/PipeWire monitor) and turns it into frequency bands.
const { spawn } = require("child_process");
const { EventEmitter } = require("events");

const RATE = 22050, SIZE = 1024, HOP = 735, BANDS = 48;
const HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (SIZE - 1)));

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const j = i + half;
        const xr = re[j] * wr - im[j] * wi, xi = re[j] * wi + im[j] * wr;
        re[j] = re[i] - xr; im[j] = im[i] - xi;
        re[i] += xr; im[i] += xi;
      }
    }
  }
}

// samples: SIZE floats in -1..1 → BANDS values in 0..1, spaced logarithmically from 40 Hz to 10 kHz
function bands(samples) {
  const re = Float64Array.from(samples, (s, i) => s * HANN[i]);
  const im = new Float64Array(SIZE);
  fft(re, im);
  const out = new Array(BANDS);
  const edge = (i) => (40 * Math.pow(10000 / 40, i / BANDS) * SIZE) / RATE;
  for (let b = 0; b < BANDS; b++) {
    const lo = Math.floor(edge(b)), hi = Math.max(lo + 1, Math.ceil(edge(b + 1)));
    let peak = 0;
    for (let k = Math.max(1, lo); k < hi; k++) peak = Math.max(peak, Math.hypot(re[k], im[k]));
    const db = 20 * Math.log10(peak / (SIZE / 4) + 1e-9) + (b / BANDS) * 14; // tilt: highs are naturally quieter
    out[b] = Math.min(1, Math.max(0, (db + 62) / 58));
  }
  return out;
}

class Audio extends EventEmitter {
  proc = null;
  wanted = false;
  setEnabled(on) {
    if (on === this.wanted) return;
    this.wanted = on;
    if (on) this.spawn();
    else {
      clearTimeout(this.retry);
      if (this.proc) this.proc.kill();
    }
  }
  spawn() {
    if (this.proc) return;
    const ring = new Float64Array(SIZE);
    let pending = Buffer.alloc(0);
    let level = new Array(BANDS).fill(0);
    let silent = false;
    const proc = (this.proc = spawn("parec", ["-d", "@DEFAULT_MONITOR@", "--format=s16le", `--rate=${RATE}`,
      "--channels=1", "--latency-msec=30", "--client-name=Widget Studio"], { stdio: ["ignore", "pipe", "ignore"] }));
    proc.stdout.on("data", (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      // After a stall only the newest audio matters.
      if (pending.length > HOP * 2 * 6) pending = pending.subarray((pending.length - HOP * 2) & ~1);
      while (pending.length >= HOP * 2) {
        ring.copyWithin(0, HOP);
        for (let i = 0; i < HOP; i++) ring[SIZE - HOP + i] = pending.readInt16LE(i * 2) / 32768;
        pending = pending.subarray(HOP * 2);
        const next = bands(ring);
        level = level.map((old, i) => Math.max(next[i], old * 0.82 - 0.004, 0));
        const quiet = level.every((v) => v < 0.005);
        if (!(quiet && silent)) this.emit("data", level.map((v) => Math.round(v * 1000) / 1000));
        silent = quiet;
      }
    });
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      this.proc = null;
      if (this.wanted) this.retry = setTimeout(() => this.wanted && this.spawn(), 3000);
    };
    proc.on("error", end);
    proc.on("exit", end);
  }
}
module.exports = { Audio, bands, BANDS, SIZE, RATE };
