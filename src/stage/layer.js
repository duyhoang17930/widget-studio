(async () => {
  const role = new URLSearchParams(location.search).get("role");
  const root = document.getElementById("root");
  const stage = new Stage(root, { layer: role });
  let config = null, region = null;
  const apply = () => {
    if (!config || (role === "widgets" && !region)) return;
    stage.setConfig(region ? { ...config, widgets: config.widgets.filter((w) => region.ids.includes(w.id)) } : config);
  };
  if (role === "widgets") {
    stage.vignette.remove();
    let sent = "", queued = false;
    const report = () => {
      if (queued) return;
      queued = true;
      setTimeout(() => { // not rAF: it never fires while the window is hidden
        queued = false;
        const pad = 14, origin = root.getBoundingClientRect();
        const rects = [...stage.nodes].map(([id, n]) => {
          const r = n.el.getBoundingClientRect();
          if (!r.width) return { id, x: 0, y: 0, width: 0, height: 0 };
          const x = Math.max(0, Math.round(r.x - origin.x - pad)), y = Math.max(0, Math.round(r.y - origin.y - pad));
          return { id, x, y, width: Math.round(r.right - origin.x + pad) - x, height: Math.round(r.bottom - origin.y + pad) - y };
        });
        const key = JSON.stringify(rects);
        if (key === sent) return;
        sent = key;
        api.shape(rects);
      }, 16);
    };
    stage.onlayout = report;
    document.fonts.addEventListener("loadingdone", report);
    // The window shows a cut-out of the screen, so the full-size stage is shifted to match.
    api.on("region", (r) => {
      region = r;
      Object.assign(root.style, { position: "absolute", width: `${r.width}px`, height: `${r.height}px`, left: `${-r.x}px`, top: `${-r.y}px` });
      stage.resize();
      apply();
    });
  }
  // Listen before asking for the first state, so nothing that changes in between is lost.
  stage.connect();
  api.on("config", (c) => { config = c; apply(); });
  const { config: first, live } = await api.init();
  stage.live.music = live.music;
  stage.live.cover = live.cover;
  config = config || first;
  if (role === "widgets") await api.region();
  apply();
  stage.setPaused(live.paused);
})();
