(async () => {
  const role = new URLSearchParams(location.search).get("role");
  const stage = new Stage(document.getElementById("root"), { layer: role });
  if (role === "widgets") {
    stage.vignette.remove();
    let sent = "", queued = false;
    const report = (force) => {
      if (queued) return;
      queued = true;
      setTimeout(() => { // not rAF: it never fires while the window is hidden
        queued = false;
        const pad = 14;
        const rects = [...stage.nodes.values()].map((n) => n.el.getBoundingClientRect()).filter((r) => r.width)
          .map((r) => ({ x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.width + pad * 2, height: r.height + pad * 2 }))
          .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)])));
        const key = JSON.stringify(rects);
        if (key === sent && force !== true) return;
        sent = key;
        api.shape(rects);
      }, 16);
    };
    stage.onlayout = report;
    api.on("reshape", () => report(true));
    document.fonts.addEventListener("loadingdone", report);
  }
  // Listen before asking for the first state, so nothing that changes in between is lost.
  stage.connect();
  api.on("config", (c) => stage.setConfig(c));
  const { config, live } = await api.init();
  stage.live.music = live.music;
  stage.live.cover = live.cover;
  if (!stage.config) stage.setConfig(config);
  stage.setPaused(live.paused);
})();
