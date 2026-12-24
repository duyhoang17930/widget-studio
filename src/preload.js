const { contextBridge, ipcRenderer } = require("electron");

const EVENTS = ["config", "music", "cover", "audio", "system", "mouse", "paused", "region", "video"];
contextBridge.exposeInMainWorld("api", {
  init: () => ipcRenderer.invoke("init"),
  setConfig: (config) => ipcRenderer.invoke("config:set", config),
  music: (action, value) => ipcRenderer.invoke("music", action, value),
  poster: (src) => ipcRenderer.invoke("poster", src),
  weather: (city) => ipcRenderer.invoke("weather", city),
  todo: (id, index) => ipcRenderer.invoke("todo", id, index),
  region: () => ipcRenderer.invoke("region"),
  shape: (rects) => ipcRenderer.invoke("shape", rects),
  pick: (kind) => ipcRenderer.invoke("pick", kind),
  folder: (dir) => ipcRenderer.invoke("folder", dir),
  video: (src) => ipcRenderer.invoke("video", src),
  exportPreset: (preset) => ipcRenderer.invoke("preset:export", preset),
  importPreset: () => ipcRenderer.invoke("preset:import"),
  on: (event, fn) => { if (EVENTS.includes(event)) ipcRenderer.on(event, (_, data) => fn(data)); },
});
