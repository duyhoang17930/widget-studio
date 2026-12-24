// Renders a config. The desktop windows and the editor preview share this exact code.
// Everything is laid out in a space 1080 units high and scaled to the real size.
class Stage {
  constructor(root, { layer = "both", preview = false } = {}) {
    this.root = root;
    this.preview = preview;
    this.layer = layer;
    this.live = { music: null, cover: null };
    this.audio = [];
    this.nodes = new Map();
    this.paused = false;
    root.classList.add("stage");
    const div = (cls, parent) => { const el = document.createElement("div"); el.className = cls; parent.append(el); return el; };
    this.back = div("wallpaper", root);
    this.drift = div("fill drift", this.back);
    this.over = div("fill", root);
    this.vignette = div("fill vignette", root);
    this.front = div("widgets", root);
    new ResizeObserver(() => this.resize()).observe(root);
    this.resize();
    this.last = 0;
    this.loop = (now) => { this.raf = 0; this.frame(now); this.wake(); };
    this.timer = setInterval(() => this.each("second", new Date()), 1000);
  }
  // Runs the frame loop only while something moves: a video or a photo needs none.
  wake() {
    if (this.raf || this.paused || !this.config) return;
    if ((this.scene && this.scene.frame) || this.overlay || this.audioDirty) this.raf = requestAnimationFrame(this.loop);
  }
  setConfig(config) {
    this.config = config;
    I18n.setLanguage(config.settings.language);
    if (this.layer !== "widgets") this.applyWallpaper(config.wallpaper);
    if (this.layer !== "wallpaper") this.applyWidgets(config.widgets);
    this.wake();
  }
  applyOverlay(e) {
    const kind = e.overlay;
    if (kind === "none" || this.sceneType === "none") { this.over.replaceChildren(); this.overlay = this.overlayCtx = null; return; }
    const p = { kind, count: e.overlayCount, wind: 0.3, speed: 1, clear: true, c1: { petals: "#ffc2d6", fireflies: "#ffe48a" }[kind] || "#ffffff" };
    if (this.overlay) { this.overlayCtx.p = p; return; }
    this.overlay = Scenes.overlay(this.over, (this.overlayCtx = { p }));
    this.sizeScene();
  }
  resize() {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    this.unit = h / 1080;
    this.width = w / this.unit;
    this.root.style.setProperty("--unit", this.unit);
    Object.assign(this.front.style, { width: `${this.width}px`, height: "1080px", transform: `scale(${this.unit})` });
    this.sizeScene();
    if (this.config && this.layer !== "widgets") this.applyEffects(this.config.wallpaper.effects);
  }
  sizeScene() {
    if (!this.config) return;
    const dpr = (window.devicePixelRatio || 1) * Number(this.config.settings.quality);
    for (const s of [this.scene, this.overlay]) {
      if (s && s.resize) s.resize(Math.round(this.root.clientWidth), Math.round(this.root.clientHeight), dpr);
    }
  }

  // ---------- wallpaper ----------
  applyWallpaper(w) {
    const p = w.props[w.type], key = JSON.stringify(p), quality = this.config.settings.quality;
    if (w.type !== this.sceneType) {
      if (this.scene && this.scene.destroy) this.scene.destroy();
      this.host = document.createElement("div");
      this.host.className = "fill";
      this.drift.replaceChildren(this.host);
      const stage = this;
      this.ctx = { p, preview: this.preview, still: false, live: this.live, get audio() { return stage.audio; },
        level: (a, b) => stage.level(a, b) };
      this.sceneType = w.type;
      this.scene = Scenes[w.type](this.host, this.ctx);
      this.sizeScene();
      if (this.paused && this.scene.pause) this.scene.pause(true);
      if (this.scene.frame) this.scene.frame(0.016);
    } else {
      this.ctx.p = p;
      if (key !== this.sceneKey && this.scene.changed) this.scene.changed();
      if (quality !== this.quality) this.sizeScene();
    }
    this.sceneKey = key;
    this.quality = quality;
    this.applyOverlay(w.effects);
    this.applyEffects(w.effects);
  }
  applyEffects(e) {
    const f = [];
    if (e.brightness !== 100) f.push(`brightness(${e.brightness}%)`);
    if (e.contrast !== 100) f.push(`contrast(${e.contrast}%)`);
    if (e.saturate !== 100) f.push(`saturate(${e.saturate}%)`);
    if (e.hue) f.push(`hue-rotate(${e.hue}deg)`);
    if (e.blur) f.push(`blur(${e.blur * this.unit}px)`);
    this.back.style.filter = f.join(" ");
    // Overscan hides the soft edge of a blur and the gap parallax would open.
    const over = (e.blur * 2 + e.parallax) * this.unit;
    this.back.style.inset = `${-over}px`;
    this.vignette.style.opacity = e.vignette / 100;
    if (!e.parallax) this.drift.style.transform = "";
  }
  mouse({ x, y }) {
    if (!this.config || this.layer === "widgets") return;
    const d = this.config.wallpaper.effects.parallax * this.unit;
    if (d) this.drift.style.transform = `translate(${-x * d}px, ${-y * d}px)`;
  }

  // ---------- widgets ----------
  applyWidgets(list) {
    const alive = new Set(list.map((w) => w.id));
    for (const [id, node] of this.nodes) if (!alive.has(id)) { if (node.on.destroy) node.on.destroy(); node.el.remove(); this.nodes.delete(id); }
    list.forEach((w, i) => {
      let node = this.nodes.get(w.id);
      const key = I18n.language() + w.type + JSON.stringify(w.props);
      if (!node) {
        const el = document.createElement("div");
        el.dataset.id = w.id;
        this.front.append(el);
        this.nodes.set(w.id, (node = { el }));
      }
      if (node.key !== key) { node.key = key; this.mount(node, w); }
      Object.assign(node.el.style, { left: `${w.x}%`, top: `${w.y}%`, opacity: w.opacity / 100, zIndex: i + 1,
        transform: `translate(-50%, -50%) rotate(${w.rotation}deg) scale(${w.scale})` });
    });
    this.changed();
  }
  mount(node, w) {
    if (node.on && node.on.destroy) node.on.destroy();
    const p = w.props, el = node.el;
    el.className = "widget";
    el.replaceChildren();
    const body = document.createElement("div");
    body.className = "body";
    el.append(body);
    node.w = w;
    if (p.font) body.style.fontFamily = `"${p.font}", "Be Vietnam Pro", sans-serif`;
    body.style.color = p.color || "#fff";
    if (p.panel) { body.classList.add("panel"); body.style.background = Util.rgba(p.panelColor, p.panel / 100); }
    if (p.shadow) body.style.filter = `drop-shadow(0 3px 10px rgba(0,0,0,${p.shadow / 100}))`;
    node.body = body;
    this.accent(node);
    if (p.gradient) {
      body.classList.add("gradient");
      body.style.setProperty("--gradient", `linear-gradient(100deg, ${p.color}, ${p.color2})`);
    }
    node.on = Widgets[w.type](body, p, {
      preview: this.preview,
      control: (a, v) => { if (!this.preview) window.api.music(a, v); },
      weather: this.sampleWeather ? async () => this.sampleWeather : (city) => window.api.weather(city),
      todo: (index) => { if (!this.preview) window.api.todo(w.id, index); },
      changed: () => this.changed(),
    });
    if (node.on.second) node.on.second(new Date());
    if (node.on.music) node.on.music(this.live.music, this.live.cover);
    if (node.on.audio) node.on.audio(this.audio.length ? this.audio : new Array(48).fill(0));
    if (node.on.system && this.sys) node.on.system(this.sys);
  }
  accent(node) {
    const p = node.w.props, cover = this.live.cover;
    if (p.accent) node.body.style.setProperty("--accent", (p.coverAccent && cover && cover.accent) || p.accent);
  }
  each(event, ...args) {
    for (const node of this.nodes.values()) if (node.on[event]) node.on[event](...args);
    if (event !== "audio") this.changed();
  }
  changed() { if (this.onlayout) this.onlayout(); }

  // ---------- live data ----------
  setMusic(m) { this.live.music = m; this.each("music", m, this.live.cover); }
  setCover(c) {
    this.live.cover = c;
    for (const node of this.nodes.values()) this.accent(node);
    this.each("music", this.live.music, c);
    if (this.scene && this.scene.music) this.scene.music();
  }
  setAudio(levels) { this.audio = levels; this.audioDirty = true; this.wake(); }
  setSystem(s) { this.sys = s; this.each("system", s); }
  setPaused(on) {
    this.paused = on;
    this.root.classList.toggle("paused", on);
    if (this.scene && this.scene.pause) this.scene.pause(on);
    this.wake();
  }
  level(a, b) {
    if (!this.audio.length) return 0;
    let sum = 0;
    for (let i = a; i < b; i++) sum += this.audio[i];
    return sum / (b - a);
  }
  frame(now) {
    if (this.paused || !this.config) return;
    const gap = 1000 / Number(this.config.settings.fps);
    if (now - this.last < gap - 2) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.scene && this.scene.frame) this.scene.frame(dt);
    if (this.overlay) this.overlay.frame(dt);
    if (this.audioDirty) { this.audioDirty = false; this.each("audio", this.audio); }
  }
  connect() {
    const { api } = window;
    api.on("music", (m) => this.setMusic(m));
    api.on("cover", (c) => this.setCover(c));
    api.on("audio", (a) => this.setAudio(a));
    api.on("system", (s) => this.setSystem(s));
    api.on("mouse", (m) => this.mouse(m));
    api.on("video", (src) => { if (this.scene && this.scene.videoReady) this.scene.videoReady(src); });
    api.on("paused", (p) => this.setPaused(p));
  }
}
window.Stage = Stage;
