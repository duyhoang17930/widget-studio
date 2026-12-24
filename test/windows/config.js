const S = require("../../src/shared/schema"), fs = require("fs"), path = require("path");
const dir = process.argv[2];
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(S.cleanConfig({
  wallpaper: process.argv[3] ? { type: "video", props: { video: { src: process.argv[3] } } } : { type: "spectrum" }, settings: { pause: "maximized", autostart: true }, widgets: S.layoutWidgets("Bảng điều khiển", "#ffffff", "#ff5577") })));
