// Restores the wallpaper collection on this machine: downloads the videos from the repo's
// "wallpapers" release and adds their presets. Existing files and presets are left alone.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { Store } = require("../src/main/store");

const home = process.env.WALLPAPERS_HOME || os.homedir();
const videos = path.join(home, "Videos", "Widget Studio");
const windows = process.platform === "win32";
const configDir = windows && process.env.APPDATA && home === os.homedir()
  ? path.join(process.env.APPDATA, "widget-studio") : path.join(home, ".config", "widget-studio");
const running = () => (windows
  ? String(spawnSync("tasklist", ["/FI", "IMAGENAME eq Widget Studio.exe"]).stdout).includes("Widget Studio.exe")
  : spawnSync("pgrep", ["-f", "(/opt/Widget Studio/widget-studio|dist/electron .*widget-studio)"]).status === 0);

if (home === os.homedir() && running()) {
  console.error("Quit Widget Studio from the tray and run this again, otherwise the app will overwrite the presets.");
  process.exit(1);
}
fs.mkdirSync(videos, { recursive: true });
if (!process.argv.includes("--presets-only")) {
  try {
    execFileSync("gh", ["release", "download", "wallpapers", "--repo", "duyhoang17930/widget-studio", "--dir", videos, "--skip-existing", "--pattern", "*.mp4"], { stdio: "inherit" });
  } catch {
    console.error("Could not download the videos. This needs GitHub CLI signed in to an account that can see the repo: gh auth login");
    process.exit(1);
  }
}
const store = new Store(configDir), config = structuredClone(store.config);
let added = 0;
for (const preset of require("../presets/wallpapers.json")) {
  const video = preset.wallpaper.props.video;
  // The same video under another name counts as already there.
  const same = (p) => p.name === preset.name || (video && p.wallpaper.props.video && path.basename(p.wallpaper.props.video.src) === path.basename(video.src));
  if (config.presets.some(same)) continue;
  if (video) video.src = path.normalize(video.src.replace(/^~/, () => home));
  config.presets.push(preset);
  added++;
}
store.set(config);
store.flush();
console.log(`Done: added ${added} presets, videos are in ${videos}`);
