// A stand-in music player: plays a quiet tone and announces a song to the system.
const { app, BrowserWindow } = require("electron");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.setPath("userData", require("path").join(require("os").tmpdir(), "ws-player"));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 300, height: 200, show: false, webPreferences: { backgroundThrottling: false } });
  win.webContents.on("console-message", (e) => console.log(e.message));
  await win.loadFile(require("path").join(__dirname, "player.html"));
  await win.webContents.executeJavaScript("play()", true);
});
