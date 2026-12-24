(async () => {
  const S = window.Schema, $ = (id) => document.getElementById(id);
  const { tr } = I18n;
  // Every string goes through the translation; names the user typed are wrapped in raw() to stay as they are.
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    for (const key of ["title", "placeholder"]) if (props[key]) node[key] = tr(props[key]);
    node.append(...kids.map((k) => (typeof k === "string" ? tr(k) : k)));
    return node;
  };
  const raw = (text) => document.createTextNode(text);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const { config: initial, live, screen: size } = await api.init();
  let config = initial, tab = "wallpaper", selected = null;

  // ---------- preview ----------
  const frame = $("frame"), holder = $("holder"), preview = $("preview");
  const fitFrame = () => {
    const k = Math.min(holder.clientWidth / size.width, holder.clientHeight / size.height);
    frame.style.width = `${Math.floor(size.width * k)}px`;
    frame.style.height = `${Math.floor(size.height * k)}px`;
  };
  new ResizeObserver(fitFrame).observe(holder);
  fitFrame();
  const stage = new Stage(preview, { preview: true });
  Object.assign(stage.live, { music: live.music, cover: live.cover });
  stage.setConfig(config);
  stage.connect();
  let livePaused = live.paused;
  const syncPause = () => stage.setPaused(document.hidden);
  api.on("paused", (p) => { livePaused = p; syncPause(); showStatus(); });
  document.addEventListener("visibilitychange", syncPause);
  syncPause();
  const showStatus = (text) => {
    $("status").textContent = text || tr(livePaused ? "The wallpaper is paused" : "Changes apply to the desktop right away");
    clearTimeout(showStatus.timer);
    if (text) showStatus.timer = setTimeout(() => showStatus(), 4000);
  };
  showStatus();
  // The desktop can change things too: ticking off a to-do.
  api.on("config", (c) => { config = c; settled = clone(c); stage.setConfig(c); render(); });

  // ---------- state ----------
  const past = [], future = [];
  let settled = clone(config), sendTimer, settleTimer;
  const send = () => { clearTimeout(sendTimer); sendTimer = null; api.setConfig(config); };
  const settle = () => {
    clearTimeout(settleTimer);
    settleTimer = null;
    if (JSON.stringify(settled) === JSON.stringify(config)) return;
    past.push(settled);
    if (past.length > 100) past.shift();
    future.length = 0;
    settled = clone(config);
    buttons();
  };
  function changed() {
    stage.setConfig(config);
    if (!sendTimer) sendTimer = setTimeout(send, 60);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 400);
  }
  function travel(from, to) {
    settle();
    if (!from.length) return;
    to.push(settled);
    settled = from.pop();
    config = clone(settled);
    stage.setConfig(config);
    send();
    buttons();
    render();
  }
  const buttons = () => { $("undo").disabled = !past.length; $("redo").disabled = !future.length; };
  $("undo").onclick = () => travel(past, future);
  $("redo").onclick = () => travel(future, past);
  buttons();
  addEventListener("beforeunload", () => { if (sendTimer) send(); });

  // ---------- fields ----------
  function field(prop, values, onchange = changed) {
    const id = `f-${prop.key}-${Math.random().toString(36).slice(2, 7)}`;
    const update = (v) => { values[prop.key] = v; onchange(); };
    const label = el("label", { htmlFor: id }, prop.label);
    const value = values[prop.key];
    if (prop.type === "range") {
      const out = el("output"), show = (v) => { out.textContent = `${Number(v.toFixed(2))}${tr(prop.unit)}`; };
      const input = el("input", { id, type: "range", min: prop.min, max: prop.max, step: prop.step, value });
      input.oninput = () => { show(input.valueAsNumber); update(input.valueAsNumber); };
      input.ondblclick = () => { input.value = prop.def; input.oninput(); };
      input.title = tr("Double-click to reset");
      input.dataset.key = prop.key;
      show(value);
      label.append(out);
      return el("div", { className: "field" }, label, input);
    }
    if (prop.type === "color" || prop.type === "toggle") {
      const input = el("input", prop.type === "color" ? { id, type: "color", value } : { id, type: "checkbox", checked: value });
      input.oninput = () => update(prop.type === "color" ? input.value : input.checked);
      return el("div", { className: "field inline" }, label, input);
    }
    if (prop.type === "select") {
      const input = el("select", { id }, ...prop.options.map(([v, name]) => el("option", { value: v }, name)));
      input.value = value;
      input.onchange = () => update(input.value);
      return el("div", { className: "field" }, label, input);
    }
    if (prop.type === "file") {
      const shown = el("span", {}, value ? raw(value.split(/[\\/]/).pop()) : "Not set");
      shown.title = value;
      const pick = el("button", { id, className: "btn" }, "Choose");
      pick.onclick = async () => { const p = await api.pick(prop.kind); if (p) { update(p); render(); } };
      const row = el("div", { className: "path" }, shown, pick);
      if (value) row.append(el("button", { className: "btn", title: "Clear", onclick: () => { update(""); render(); } }, "Clear"));
      return el("div", { className: "field" }, label, row);
    }
    const input = prop.multiline ? el("textarea", { id, value }) : el("input", { id, type: "text", value, spellcheck: false, placeholder: { ignore: "TikTok, Facebook", url: "https://", city: "For example: London" }[prop.key] || "" });
    input.oninput = () => update(input.value);
    return el("div", { className: "field" }, label, input);
  }
  const fields = (props, values, cb) => props.map((p) => field(p, values, cb));

  // ---------- thumbnails: one real frame of each effect ----------
  const thumbs = {};
  function thumb(type, own) {
    const p = S.cleanProps(S.WALLPAPERS[type].props, own), key = type + JSON.stringify(p);
    if (key in thumbs) return thumbs[key];
    thumbs[key] = "";
    if (type === "gradient") return (thumbs[key] = `linear-gradient(${p.angle}deg, ${p.c1}, ${p.c2}, ${p.c3})`);
    const host = el("div");
    const wave = Array.from({ length: 48 }, () => 0.3);
    const scene = Scenes[type](host, { p, preview: true, still: true, live: stage.live, audio: wave, level: () => 0.3 });
    const canvas = host.querySelector("canvas");
    if (canvas && scene.frame) {
      scene.resize(256, 144, 1);
      scene.frame(0.03);
      scene.frame(0.03);
      thumbs[key] = `url(${canvas.toDataURL("image/jpeg", 0.85)})`;
    }
    if (scene.destroy) scene.destroy();
    return thumbs[key];
  }
  const PLAIN = { none: "Transparent", image: "JPG, PNG, WebP", slideshow: "Folder", video: "MP4, WebM", web: "URL, HTML", cover: "Cover art" };

  // ---------- panels ----------
  const TABS = { wallpaper: "Wallpaper", layouts: "Layouts", widgets: "Widgets", presets: "Presets", settings: "Settings" };
  function select(id) {
    selected = id;
    for (const [key, node] of stage.nodes) node.el.classList.toggle("sel", key === id);
  }
  const current = () => config.widgets.find((w) => w.id === selected);

  function renderTabs() {
    $("tabs").replaceChildren(...Object.entries(TABS).map(([key, name]) => {
      const b = el("button", { onclick: () => { tab = key; if (key !== "widgets") select(null); render(); } }, name);
      b.setAttribute("aria-current", key === tab);
      return b;
    }));
  }
  function tile(name, background, caption, pressed, onclick) {
    const t = el("div", { className: "thumb" }, background ? "" : caption || "");
    if (background) t.style.background = background.startsWith("url") ? `${background} center/cover` : background;
    const b = el("button", { className: "tile", onclick }, t, name);
    b.setAttribute("aria-pressed", pressed);
    return b;
  }
  function wallpaperLibrary() {
    const groups = {};
    for (const [type, def] of Object.entries(S.WALLPAPERS)) (groups[def.group] ||= []).push([type, def]);
    return [el("h2", {}, "Wallpaper"), ...Object.entries(groups).flatMap(([group, items]) => [el("h3", {}, group),
      el("div", { className: "tiles" }, ...items.map(([type, def]) => tile(def.name, PLAIN[type] ? "" : thumb(type), PLAIN[type],
        config.wallpaper.type === type, () => {
          config.wallpaper.props[type] ||= S.cleanProps(def.props, {});
          config.wallpaper.type = type;
          changed();
          render();
        })))])];
  }
  function wallpaperInspector() {
    const w = config.wallpaper, def = S.WALLPAPERS[w.type];
    const out = [el("h2", {}, def.name)];
    if (def.hint) out.push(el("p", { className: "hint" }, def.hint));
    out.push(...fields(def.props, w.props[w.type]));
    if (w.type === "none") return out;
    out.push(el("h3", {}, "Adjustments"), ...fields(S.EFFECTS, w.effects));
    out.push(el("button", { className: "btn wide", onclick: () => {
      w.props[w.type] = { ...S.cleanProps(def.props, {}), ...Object.fromEntries(def.props.filter((p) => p.type === "file" || p.key === "url").map((p) => [p.key, w.props[w.type][p.key]])) };
      w.effects = S.cleanProps(S.EFFECTS, {});
      changed(); render();
    } }, "Reset"));
    return out;
  }
  function removeWidget(id) {
    config.widgets = config.widgets.filter((w) => w.id !== id);
    if (selected === id) select(null);
    changed(); render();
  }
  function addWidget(w) { config.widgets.push(w); changed(); select(w.id); render(); }
  // Gallery pictures are the real widgets, mounted once with sample data and scaled to fit.
  const SAMPLE = {
    music: { status: "Paused", position: 74, length: 203, title: "Light rain this afternoon", artist: "Widget Studio" },
    cover: { accent: "#ff8a6b", src: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#ff9a76"/><stop offset="1" stop-color="#6a3fb5"/></linearGradient></defs><rect width="90" height="90" fill="url(#g)"/><circle cx="62" cy="30" r="13" fill="#ffe0b8"/><path d="M0 68l26-24 20 18 16-12 28 22v18H0z" fill="#2b1a4d"/></svg>') },
    audio: Array.from({ length: 48 }, (_, i) => 0.18 + 0.62 * Math.abs(Math.sin(i * 0.42 + 0.6) * Math.cos(i * 0.13)) * (1 - i / 90)),
    sys: { cpu: 0.32, mem: { used: 11 * 2 ** 30, total: 32 * 2 ** 30 }, down: 2.4e6, up: 3.1e5 },
    weather: { city: "London", temp: 19, feels: 18, humidity: 74, wind: 7, kind: "partly", night: false,
      days: ["partly", "rain", "clear", "storm", "cloudy"].map((kind, i) => ({ date: `2026-01-0${i + 1}`, kind, max: 24 - i, min: 15 })) },
  };
  function mini(widgets, single) {
    const thumb = el("div", { className: "thumb mini stage" }), front = el("div", { className: "widgets" });
    thumb.append(front);
    const fake = Object.assign(Object.create(Stage.prototype), { front, preview: true, nodes: new Map(), audio: SAMPLE.audio, sys: SAMPLE.sys,
      live: { music: SAMPLE.music, cover: SAMPLE.cover }, sampleWeather: SAMPLE.weather });
    fake.applyWidgets(widgets.map((w) => (single ? { ...w, x: 50, y: 50 } : w)));
    const scale = () => {
      if (!thumb.isConnected) return;
      const w = thumb.clientWidth, h = thumb.clientHeight;
      let k = h / 1080;
      if (single) {
        const node = [...fake.nodes.values()][0].el;
        k = Math.min(1.1, (w * 0.84) / node.offsetWidth, (h * 0.8) / node.offsetHeight);
      }
      Object.assign(front.style, { width: `${w / k}px`, height: `${h / k}px`, transform: `scale(${k})` });
    };
    fake.onlayout = scale;
    minis.push(scale);
    return thumb;
  }
  // Built-in looks and the wallpaper collection follow the chosen language: their dates and sample text too.
  // Presets the user made stay as saved.
  const builtIn = (p) => S.PRESETS.includes(p) || S.LAYOUTS.includes(p);
  const nameOf = (p) => (builtIn(p) ? tr(p.name) : I18n.collectionName(p) || p.name);
  const localise = (w) => {
    const props = { ...w.props };
    if (props.locale) props.locale = I18n.language();
    for (const key of ["title", "items", "text"]) if (props[key]) props[key] = tr(I18n.original(props[key]));
    return { ...w, props };
  };
  const widgetsOf = (p) => (builtIn(p) || I18n.collectionName(p) ? p.widgets.map(localise) : p.widgets);
  let minis = [], group = "All";
  const rescale = () => minis.forEach((f) => f());
  document.fonts.addEventListener("loadingdone", rescale);
  new ResizeObserver(rescale).observe($("library"));

  function gallery() {
    const names = ["All", ...new Set(S.STYLES.map((s) => s.group))];
    const chips = el("div", { className: "chips" }, ...names.map((name) => {
      const b = el("button", { onclick: () => { group = name; render(); } }, name);
      b.setAttribute("aria-pressed", name === group);
      return b;
    }));
    const tiles = S.STYLES.filter((s) => group === "All" || s.group === group).map((s) => el("button", { className: "tile", title: tr("Add {0}", tr(s.name)),
      onclick: () => addWidget(localise(S.makeWidget(s.type, {}, s.props))) }, mini([localise(S.makeWidget(s.type, {}, s.props))], true), s.name));
    return [chips, el("div", { className: "tiles" }, ...tiles)];
  }
  function palettes() {
    return el("div", { className: "palettes" }, ...S.PALETTES.map((p) => {
      const b = el("button", { title: p.name, onclick: () => {
        for (const { props } of config.widgets) {
          if (props.color) props.color = p.color;
          if (props.accent) Object.assign(props, { accent: p.accent, coverAccent: false });
          if (props.color2) props.color2 = p.accent;
        }
        changed(); render();
        showStatus(tr("Recoloured every widget to “{0}”", tr(p.name)));
      } });
      b.setAttribute("aria-label", tr(p.name));
      b.style.background = `linear-gradient(135deg, ${p.color} 50%, ${p.accent} 50%)`;
      return b;
    }));
  }
  function widgetLibrary() {
    // Topmost first, like any layers list.
    const rows = config.widgets.map((w, i) => {
      const move = () => { config.widgets.splice(i, 1); config.widgets.splice(i + 1, 0, w); changed(); render(); };
      const row = el("div", { className: `layer${w.id === selected ? " on" : ""}` },
        el("button", { onclick: () => { select(w.id); render(); } }, S.WIDGETS[w.type].name));
      if (i < config.widgets.length - 1) row.append(el("button", { title: "Bring forward", onclick: move }, "↑"));
      row.append(el("button", { title: "Delete", onclick: () => removeWidget(w.id) }, "✕"));
      return row;
    }).reverse();
    return [el("h2", {}, "Widgets"),
      ...(rows.length ? [el("h3", {}, "In use"), ...rows, el("h3", {}, "Recolour everything"), palettes()] : []),
      el("h3", {}, "Click to add"), ...gallery()];
  }
  function layoutLibrary() {
    const use = (l) => {
      const list = S.cleanPreset({ widgets: clone(widgetsOf(l)) }).widgets;
      list.forEach((w) => { w.id = S.newId(); });
      config.widgets = list;
      select(null);
      changed(); render();
      showStatus(tr("Layout “{0}” applied", nameOf(l)));
    };
    const tiles = (list) => el("div", { className: "tiles" }, ...list.map((l) => el("button", { className: "tile", onclick: () => use(l) }, mini(widgetsOf(l), false), raw(nameOf(l)))));
    return [el("h2", {}, "Layouts"), el("p", { className: "hint" }, "Replaces all widgets and keeps the wallpaper."), tiles(S.LAYOUTS), el("h3", {}, "From presets"),
      tiles([...S.PRESETS, ...config.presets])];
  }
  function widgetInspector() {
    const w = current();
    if (!w) return [el("h2", {}, "Properties"), el("p", { className: "hint" }, "Click a widget in the preview to edit it. Drag to move it, use the arrow keys to nudge it, and hold Alt to turn off snapping.")];
    return [el("h2", {}, S.WIDGETS[w.type].name), ...fields(S.WIDGETS[w.type].props, w.props), el("h3", {}, "Position"), ...fields(S.LAYOUT, w),
      el("div", { className: "btnrow" },
        el("button", { className: "btn", onclick: () => { const c = clone(w); c.id = S.newId(); c.x = Math.min(100, c.x + 3); c.y = Math.min(100, c.y + 3); addWidget(c); } }, "Duplicate"),
        el("button", { className: "btn", onclick: () => removeWidget(w.id) }, "Delete"))];
  }
  function applyPreset(p) {
    const c = S.cleanPreset(clone({ ...p, widgets: widgetsOf(p) }));
    // Settings of the other wallpaper types survive a preset change.
    c.wallpaper.props = { ...config.wallpaper.props, ...c.wallpaper.props };
    c.widgets.forEach((w) => { w.id = S.newId(); });
    config.wallpaper = c.wallpaper;
    config.widgets = c.widgets;
    select(null);
    changed(); render();
    showStatus(tr("“{0}” applied", nameOf(p)));
  }
  // Without ffmpeg the page takes the picture itself, one video at a time.
  const stills = new Map();
  let stillQueue = Promise.resolve();
  function still(src) {
    if (!stills.has(src)) stills.set(src, (stillQueue = stillQueue.then(() => new Promise((resolve) => {
      const v = document.createElement("video"), done = (url) => { clearTimeout(timer); v.removeAttribute("src"); v.load(); resolve(url); };
      const timer = setTimeout(done, 5000, "");
      v.muted = true;
      v.onerror = () => done("");
      v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 2 || 0); };
      v.onseeked = () => {
        const c = document.createElement("canvas");
        c.width = 360; c.height = Math.round((360 * v.videoHeight) / v.videoWidth) || 200;
        try { c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); done(c.toDataURL("image/jpeg", 0.8)); } catch { done(""); }
      };
      v.src = Util.fileUrl(src);
    }))));
    return stills.get(src);
  }
  function presetTile(p) {
    const { type, props } = p.wallpaper, src = (props[type] || {}).src;
    const picture = mini(widgetsOf(p), false), plain = PLAIN[type] ? "" : thumb(type, props[type]);
    const paint = (value) => picture.style.setProperty("background", value, "important");
    if (plain) paint(plain.startsWith("url") ? `${plain} center/cover` : plain);
    const node = tile(raw(nameOf(p)), "", "", type === config.wallpaper.type && Boolean(src) && src === config.wallpaper.props[type].src, () => applyPreset(p));
    const show = (file) => {
      if (file) paint(`url("${Util.fileUrl(file)}") center/cover`);
    };
    node.querySelector(".thumb").replaceWith(picture);
    if (type === "image") show(src);
    if (type === "video" && src) api.poster(src).then((file) => (file ? show(file) : still(src).then((url) => url && paint(`url("${url}") center/cover`))));
    return node;
  }
  function presetLibrary() {
    return [el("h2", {}, "Presets"), el("h3", {}, "Built in"), el("div", { className: "tiles" }, ...S.PRESETS.map(presetTile)),
      el("h3", {}, "Yours"), config.presets.length ? el("div", { className: "tiles" }, ...config.presets.map(presetTile))
        : el("p", { className: "hint" }, "No saved presets yet. Enter a name in the right column to save the current look.")];
  }
  function presetInspector() {
    const name = el("input", { type: "text", id: "preset-name", maxLength: 60 });
    const save = () => {
      const label = name.value.trim();
      if (!label) return name.focus();
      const p = clone({ name: label, wallpaper: { ...config.wallpaper, props: { [config.wallpaper.type]: config.wallpaper.props[config.wallpaper.type] } }, widgets: config.widgets });
      const at = config.presets.findIndex((x) => nameOf(x) === label);
      if (at < 0) config.presets.push(p); else config.presets[at] = p;
      changed(); render();
      showStatus(tr(at < 0 ? "“{0}” saved" : "“{0}” updated", label));
    };
    name.onkeydown = (e) => { if (e.key === "Enter") save(); };
    const load = async () => {
      const p = await api.importPreset();
      if (!p) return;
      if (p.error) return showStatus(tr(p.error));
      config.presets.push(p);
      changed(); render();
      showStatus(tr("“{0}” imported", p.name));
    };
    return [el("h2", {}, "Save & share"),
      el("div", { className: "field" }, el("label", { htmlFor: "preset-name" }, "Preset name"), name),
      el("button", { className: "btn primary wide", onclick: save }, "Save current look"),
      el("div", { className: "btnrow" }, el("button", { className: "btn", onclick: load }, "Import from file")),
      ...(config.presets.length ? [el("h3", {}, "Manage")] : []),
      ...config.presets.map((p, i) => el("div", { className: "layer" }, el("button", { onclick: () => applyPreset(p) }, raw(nameOf(p))),
        el("button", { onclick: async () => { if (await api.exportPreset({ ...p, name: nameOf(p), widgets: widgetsOf(p) })) showStatus(tr("Preset exported")); } }, "Export"),
        el("button", { title: "Delete", onclick: () => { config.presets.splice(i, 1); changed(); render(); } }, "✕")))];
  }
  function render() {
    if (document.documentElement.lang !== I18n.language()) { document.documentElement.lang = I18n.language(); showStatus(); }
    $("undo").textContent = tr("Undo");
    $("redo").textContent = tr("Redo");
    $("tabs").setAttribute("aria-label", tr("Sections"));
    renderTabs();
    const lib = $("library"), ins = $("inspector"), keep = lib.scrollTop;
    const views = {
      wallpaper: () => [wallpaperLibrary(), wallpaperInspector()], widgets: () => [widgetLibrary(), widgetInspector()], layouts: () => [layoutLibrary(), widgetInspector()],
      presets: () => [presetLibrary(), presetInspector()],
      settings: () => [[el("h2", {}, "Settings"), ...fields(S.SETTINGS, config.settings, () => { const before = I18n.language(); changed();
        if (before === I18n.language()) return;
        // Widgets already on the desktop switch too. Text the user wrote is not in the dictionary and stays.
        config.widgets = config.widgets.map(localise);
        changed(); render();
      })],
        [el("h2", {}, "Running in the background"), el("p", { className: "hint" }, "The wallpaper and widgets keep running when you close this window. Reopen it, pause or quit from the tray icon.")]],
    };
    minis = [];
    const [a, b] = views[tab]();
    lib.replaceChildren(...a);
    ins.replaceChildren(...b);
    rescale();
    lib.scrollTop = render.tab === tab ? keep : 0;
    ins.scrollTop = 0;
    render.tab = tab;
    select(selected);
  }

  // ---------- drag, snap, keyboard ----------
  let drag = null;
  const syncXY = (w) => {
    for (const key of ["x", "y"]) {
      const input = $("inspector").querySelector(`input[data-key="${key}"]`);
      if (input) { input.value = w[key]; input.previousElementSibling.querySelector("output").textContent = `${Number(w[key].toFixed(2))}%`; }
    }
  };
  preview.addEventListener("pointerdown", (e) => {
    const node = e.target.closest(".widget");
    if (!node) { if (tab === "widgets") { select(null); render(); } return; }
    tab = "widgets";
    select(node.dataset.id);
    render();
    const w = current();
    drag = { w, px: e.clientX, py: e.clientY, x: w.x, y: w.y };
    preview.setPointerCapture(e.pointerId);
  });
  preview.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const place = (axis, delta, full, guide) => {
      let v = drag[axis] + (delta / full) * 100;
      const snap = !e.altKey && Math.abs(v - 50) < 0.8;
      if (snap) v = 50;
      guide.style.display = snap ? "block" : "none";
      drag.w[axis] = Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    };
    place("x", e.clientX - drag.px, preview.clientWidth, $("gx"));
    place("y", e.clientY - drag.py, preview.clientHeight, $("gy"));
    syncXY(drag.w);
    changed();
  });
  const drop = () => { drag = null; $("gx").style.display = $("gy").style.display = "none"; };
  preview.addEventListener("pointerup", drop);
  preview.addEventListener("pointercancel", drop);
  addEventListener("keydown", (e) => {
    if (e.target.matches("input:not([type=range]):not([type=checkbox]), textarea, select")) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey && key === "z") { e.preventDefault(); return e.shiftKey ? travel(future, past) : travel(past, future); }
    if (e.ctrlKey && key === "y") { e.preventDefault(); return travel(future, past); }
    const w = current();
    if (!w || e.target.matches("input")) return;
    if (e.key === "Delete") return removeWidget(w.id);
    const step = e.shiftKey ? 2 : 0.2;
    const move = { ArrowLeft: ["x", -step], ArrowRight: ["x", step], ArrowUp: ["y", -step], ArrowDown: ["y", step] }[e.key];
    if (!move) return;
    e.preventDefault();
    w[move[0]] = Math.min(100, Math.max(0, w[move[0]] + move[1]));
    syncXY(w);
    changed();
  });
  render();
})();
