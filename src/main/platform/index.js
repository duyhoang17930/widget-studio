// Everything that differs between operating systems sits behind this interface:
//   windowOptions(role)      extra BrowserWindow options for a desktop layer
//   attach(role, win, area)  puts a shown window in its place on the desktop
//   check(mode, layers)      keeps the layers in order; true when a window covers the desktop
//   music                    { poll() → players, control(player, action, value), stop() }
//   captureAudio(handlers)   starts capturing what is playing, returns a stop function
//   net(), memory()          system readings
//   setAutostart(on), quit()
module.exports = process.platform === "win32" ? require("./win32") : require("./linux");
