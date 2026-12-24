// Starts Electron, and explains the one setup step Ubuntu needs instead of crashing.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const electron = require("electron");
const sandbox = path.join(path.dirname(electron), "chrome-sandbox");

function usernsRestricted() {
  try {
    return fs.readFileSync("/proc/sys/kernel/apparmor_restrict_unprivileged_userns", "utf8").trim() === "1";
  } catch {
    return false;
  }
}
const st = fs.existsSync(sandbox) && fs.statSync(sandbox);
if (usernsRestricted() && !(st && st.uid === 0 && st.mode & 0o4000)) {
  console.error("Ubuntu blocks Electron's sandbox when running from source.\nRun this once, then try again:\n\n  npm run setup:sandbox\n");
  process.exit(1);
}
const child = spawn(electron, [path.join(__dirname, ".."), ...process.argv.slice(2)], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
