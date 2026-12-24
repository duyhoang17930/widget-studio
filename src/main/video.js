// Playing a 4K60 file on a 1080p screen wastes hundreds of MB. This keeps a copy sized for the
// screen in the cache folder and never touches the original.
const { execFile, spawn } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const run = (cmd, args) => new Promise((resolve) => execFile(cmd, args, { timeout: 15000, windowsHide: true }, (e, out) => resolve(e ? "" : out)));

// Returns the ffmpeg filter to apply, or null when the file is already light enough.
function plan({ width, height, fps }, maxHeight, maxFps) {
  const filters = [];
  if (height > maxHeight * 1.1 && width > height) filters.push(`scale=-2:${maxHeight}`);
  if (fps > maxFps * 1.2) filters.push(`fps=${maxFps}`);
  return filters.length ? filters.join(",") : null;
}
class VideoCache {
  constructor(dir, onReady) { this.dir = dir; this.onReady = onReady; this.jobs = new Map(); this.failed = new Set(); }
  // The best file to play right now. Starts a conversion if needed and calls onReady(src) when it is done.
  async best(src, maxHeight, maxFps) {
    if (!path.isAbsolute(src)) return src;
    let st;
    try { st = await fs.promises.stat(src); } catch { return src; }
    const id = crypto.createHash("sha1").update([src, st.size, st.mtimeMs, maxHeight, maxFps].join("|")).digest("hex");
    const out = path.join(this.dir, `${id}.mp4`);
    if (fs.existsSync(out)) return out;
    if (this.jobs.has(id) || this.failed.has(id)) return src;
    this.jobs.set(id, null);
    const probe = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,avg_frame_rate", "-of", "json", `file:${src}`]);
    let filter = null;
    try {
      const s = JSON.parse(probe).streams[0], [a, b] = s.avg_frame_rate.split("/").map(Number);
      filter = plan({ width: s.width, height: s.height, fps: a / (b || 1) }, maxHeight, maxFps);
    } catch {}
    if (!filter) { this.jobs.delete(id); this.failed.add(id); return src; }
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = path.join(this.dir, `${id}.part`);
    const job = spawn("ffmpeg", ["-v", "error", "-nostdin", "-y", "-i", `file:${src}`, "-map", "0:v:0", "-map", "0:a:0?",
      "-vf", filter, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "4",
      "-c:a", "aac", "-movflags", "+faststart", "-f", "mp4", tmp], { stdio: "ignore", windowsHide: true });
    if (job.pid) try { os.setPriority(job.pid, os.constants.priority.PRIORITY_LOW); } catch {}
    this.jobs.set(id, job);
    let done = false;
    const end = (code) => {
      if (done) return;
      done = true;
      this.jobs.delete(id);
      if (code === 0) { fs.renameSync(tmp, out); this.onReady(src); }
      else { this.failed.add(id); fs.rmSync(tmp, { force: true }); }
    };
    job.on("error", () => end(1));
    job.on("exit", end);
    return src;
  }
  // A small still of the video for the editor, or null.
  // One at a time: the preset page asks for all of them at once.
  poster(src) { return (this.queue = (this.queue || Promise.resolve()).then(() => this.makePoster(src)).catch(() => null)); }
  async makePoster(src) {
    if (!path.isAbsolute(src)) return null;
    let st;
    try { st = await fs.promises.stat(src); } catch { return null; }
    const out = path.join(this.dir, `${crypto.createHash("sha1").update([src, st.size, st.mtimeMs].join("|")).digest("hex")}.jpg`);
    if (!fs.existsSync(out)) {
      fs.mkdirSync(this.dir, { recursive: true });
      await run("ffmpeg", ["-v", "error", "-nostdin", "-y", "-ss", "1", "-i", `file:${src}`, "-frames:v", "1", "-vf", "scale=360:-2", out]);
    }
    return fs.existsSync(out) ? out : null;
  }
  stop() { for (const job of this.jobs.values()) if (job) job.kill(); }
}
module.exports = { VideoCache, plan };
