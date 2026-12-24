const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("send", (samples) => ipcRenderer.send("loopback", samples));
