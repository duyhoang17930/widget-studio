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
  console.error("Hãy thoát Widget Studio từ khay hệ thống rồi chạy lại, nếu không app sẽ ghi đè preset.");
  process.exit(1);
}
fs.mkdirSync(videos, { recursive: true });
if (!process.argv.includes("--presets-only")) {
  try {
    execFileSync("gh", ["release", "download", "wallpapers", "--repo", "duyhoang17930/widget-studio", "--dir", videos, "--skip-existing", "--pattern", "*.mp4"], { stdio: "inherit" });
  } catch {
    console.error("Không tải được video. Cần GitHub CLI đã đăng nhập vào tài khoản xem được repo: gh auth login");
    process.exit(1);
  }
}
const store = new Store(configDir), config = structuredClone(store.config);
let added = 0;
for (const preset of require("../presets/wallpapers.json")) {
  if (config.presets.some((p) => p.name === preset.name)) continue;
  const video = preset.wallpaper.props.video;
  if (video) video.src = path.normalize(video.src.replace(/^~/, () => home));
  config.presets.push(preset);
  added++;
}
store.set(config);
store.flush();
console.log(`Xong: thêm ${added} preset, video nằm ở ${videos}`);
