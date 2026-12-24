// Windows has no monitor device to record from. Chromium can capture the system's sound itself,
// so a hidden page records it and sends the samples back.
const { BrowserWindow, ipcMain, session } = require("electron");
const path = require("path");
const { RATE, SIZE } = require("../audio");

function captureLoopback({ onFrame, onEnd }) {
  const ses = session.fromPartition("widget-studio-audio");
  ses.setPermissionRequestHandler((_, permission, done) => done(["media", "display-capture"].includes(permission)));
  // A picture is required along with the sound. The hidden page itself will do: capturing the
  // screen would cost memory and make Windows draw a yellow border around it.
  ses.setDisplayMediaRequestHandler((request, done) => done({ video: request.frame, audio: "loopback" }));
  const win = new BrowserWindow({ show: false, width: 100, height: 100, webPreferences: { session: ses, preload: path.join(__dirname, "loopback-preload.js"), backgroundThrottling: false } });
  let ended = false;
  const end = (reason) => {
    if (ended) return;
    ended = true;
    ipcMain.off("loopback", listen);
    if (!win.isDestroyed()) win.destroy();
    onEnd(reason);
  };
  const listen = (event, samples) => {
    if (win.isDestroyed() || event.sender !== win.webContents) return;
    if (samples instanceof Float32Array && samples.length === SIZE) onFrame(samples);
    else end(String(samples));
  };
  ipcMain.on("loopback", listen);
  win.on("closed", () => end("closed"));
  win.loadFile(path.join(__dirname, "loopback.html"))
    .then(() => win.webContents.executeJavaScript(`start(${RATE}, ${SIZE})`, true)) // true: counts as a click, which capture requires
    .catch((error) => end(error.message));
  return () => end("stopped");
}
module.exports = { captureLoopback };
