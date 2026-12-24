// Single source of truth for every wallpaper, widget and option.
// The editor UI, the defaults and the validation are all generated from it.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Schema = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const color = (key, label, def) => ({ key, label, type: "color", def });
  const range = (key, label, def, min, max, step = 1, unit = "") => ({ key, label, type: "range", def, min, max, step, unit });
  const toggle = (key, label, def) => ({ key, label, type: "toggle", def });
  const select = (key, label, def, options) => ({ key, label, type: "select", def, options });
  const text = (key, label, def, multiline = false) => ({ key, label, type: "text", def, multiline });
  const file = (key, label, kind) => ({ key, label, type: "file", kind, def: "" });

  const FONTS = [
    ["Montserrat Variable", "Montserrat"],
    ["Space Grotesk Variable", "Space Grotesk"],
    ["Be Vietnam Pro", "Be Vietnam Pro"],
    ["Playfair Display Variable", "Playfair Display"],
    ["JetBrains Mono Variable", "JetBrains Mono"],
    ["Bebas Neue", "Bebas Neue"],
    ["Orbitron Variable", "Orbitron"],
    ["Anton", "Anton"],
    ["Dancing Script Variable", "Dancing Script"],
    ["Great Vibes", "Great Vibes"],
    ["Kaushan Script", "Kaushan Script"],
  ];
  const font = (def = "Montserrat Variable") => select("font", "Font", def, FONTS);
  const FIT = select("fit", "Fit", "cover", [["cover", "Cover"], ["contain", "Contain"], ["fill", "Stretch"]]);
  const speed = range("speed", "Speed", 1, 0, 4, 0.05, "×");
  const audio = range("audio", "Audio reaction", 0.5, 0, 2, 0.05);
  const LOCALE = select("locale", "Language", "en", [["en", "English"], ["vi", "Tiếng Việt"]]);
  const accent = [color("accent", "Accent colour", "#cf2037"), toggle("coverAccent", "Accent from cover art", false)];

  const gradient = [toggle("gradient", "Gradient text", false), color("color2", "Second colour", "#7aa2ff")];

  const WALLPAPERS = {
    none: { name: "None", group: "Basic", hint: "Keeps your current wallpaper and only shows widgets", props: [] },
    gradient: { name: "Colour & gradient", group: "Basic", props: [
      color("c1", "Colour 1", "#16161c"), color("c2", "Colour 2", "#5c1322"), color("c3", "Colour 3", "#0d1b2a"),
      range("angle", "Angle", 135, 0, 360, 1, "°"), toggle("animate", "Animate", true), speed] },
    image: { name: "Image", group: "Yours", props: [file("src", "Image file", "image"), FIT,
      toggle("kenburns", "Slow zoom", false)] },
    slideshow: { name: "Slideshow", group: "Yours", props: [file("dir", "Image folder", "folder"), FIT,
      range("interval", "Change every", 60, 5, 1800, 5, "s"), range("fade", "Fade time", 1.5, 0, 5, 0.1, "s"),
      toggle("shuffle", "Shuffle", true)] },
    video: { name: "Video", group: "Yours", props: [file("src", "Video file", "video"), FIT,
      range("rate", "Playback speed", 1, 0.25, 2, 0.05, "×"), range("volume", "Volume", 0, 0, 100, 1, "%")] },
    web: { name: "Web page / HTML", group: "Yours", props: [text("url", "Web address", ""), file("src", "or an HTML file", "html")] },
    cover: { name: "Album cover", group: "Music", hint: "Follows the song that is playing", props: [
      range("blur", "Blur", 60, 0, 120, 1, "px"), range("dim", "Dim", 45, 0, 90, 1, "%"),
      color("fallback", "Colour without music", "#16161c")] },
    spectrum: { name: "Audio spectrum", group: "Music", props: [
      color("bg", "Background", "#0b0b10"), color("c1", "Bottom colour", "#cf2037"), color("c2", "Top colour", "#ffb347"),
      range("height", "Height", 60, 10, 100, 1, "%"), range("gap", "Bar gap", 35, 0, 80, 1, "%"),
      toggle("mirror", "Mirror", true)] },
    aurora: { name: "Aurora", group: "Effects", props: [
      color("c1", "Colour 1", "#cf2037"), color("c2", "Colour 2", "#4b2bd6"), color("c3", "Background", "#07070d"), speed,
      range("intensity", "Intensity", 1, 0.2, 2, 0.05), audio] },
    waves: { name: "Silk waves", group: "Effects", props: [
      color("c1", "Colour 1", "#ff5470"), color("c2", "Colour 2", "#1b2a6b"), color("c3", "Background", "#080a14"), speed,
      range("intensity", "Curvature", 1, 0.2, 2, 0.05), audio] },
    nebula: { name: "Nebula", group: "Effects", props: [
      color("c1", "Colour 1", "#e0457b"), color("c2", "Colour 2", "#2f6bff"), color("c3", "Background", "#04040a"), speed,
      range("intensity", "Density", 1, 0.2, 2, 0.05), audio] },
    synthwave: { name: "Synthwave", group: "Effects", props: [
      color("c1", "Grid", "#ff2fa0"), color("c2", "Sun", "#ffb03a"), color("c3", "Sky", "#170a33"), speed,
      range("intensity", "Brightness", 1, 0.2, 2, 0.05), audio] },
    particles: { name: "Connected particles", group: "Effects", props: [
      color("bg", "Background", "#0b0d14"), color("c1", "Particle colour", "#ffffff"), color("c2", "Line colour", "#cf2037"),
      range("count", "Particles", 110, 10, 300), range("size", "Particle size", 2, 0.5, 8, 0.5, "px"),
      range("link", "Link distance", 150, 0, 300, 5, "px"), speed, audio] },
    starfield: { name: "Starfield", group: "Effects", props: [
      color("bg", "Background", "#020207"), color("c1", "Star colour", "#ffffff"),
      range("count", "Stars", 700, 50, 2000, 10), speed, audio] },
    snow: { name: "Snow / rain", group: "Effects", props: [
      select("kind", "Style", "snow", [["snow", "Snow"], ["rain", "Rain"], ["petals", "Cherry blossom"], ["fireflies", "Fireflies"]]),
      color("bg", "Top background", "#0a1020"), color("bg2", "Bottom background", "#28395c"), color("c1", "Particle colour", "#ffffff"),
      range("count", "Amount", 260, 20, 1000, 10), range("wind", "Wind", 0.3, -2, 2, 0.05), speed] },
    matrix: { name: "Matrix rain", group: "Effects", props: [
      color("bg", "Background", "#020403"), color("c1", "Text colour", "#27e36a"), color("c2", "Leading character", "#e8fff0"),
      range("size", "Font size", 18, 8, 48, 1, "px"), speed] },
  };

  const EFFECTS = [
    range("brightness", "Brightness", 100, 10, 200, 1, "%"), range("contrast", "Contrast", 100, 20, 200, 1, "%"),
    range("saturate", "Saturation", 100, 0, 250, 1, "%"), range("hue", "Hue shift", 0, 0, 360, 1, "°"),
    range("blur", "Blur", 0, 0, 60, 1, "px"), range("vignette", "Vignette", 25, 0, 100, 1, "%"),
    range("parallax", "Mouse parallax", 0, 0, 80, 1, "px"),
    select("overlay", "Overlay", "none", [["none", "None"], ["rain", "Rain"], ["snow", "Snow"], ["petals", "Cherry blossom"], ["fireflies", "Fireflies"]]),
    range("overlayCount", "Overlay density", 80, 10, 400, 10),
  ];

  const WIDGETS = {
    music: { name: "Music player", props: [
      select("layout", "Layout", "classic", [["classic", "Classic"], ["card", "Glass card"], ["pill", "Single line"], ["vinyl", "Vinyl"], ["minimal", "Minimal"]]),
      font(), color("color", "Text colour", "#ffffff"), ...accent, range("width", "Width", 520, 260, 1000, 10, "px"),
      toggle("controls", "Controls", true), toggle("progress", "Progress bar", true),
      toggle("hideIdle", "Hide when nothing is playing", false)] },
    clock: { name: "Clock", props: [
      select("layout", "Style", "digital", [["digital", "Inline"], ["stacked", "Stacked"], ["analog", "Analog"], ["card", "Day card"], ["greeting", "Greeting"]]),
      font(), color("color", "Colour", "#ffffff"), ...gradient, ...accent, LOCALE, range("size", "Size", 120, 30, 400, 2, "px"),
      range("weight", "Weight", 700, 100, 900, 100), toggle("h24", "24-hour", true), toggle("seconds", "Show seconds", false)] },
    date: { name: "Date", props: [select("layout", "Style", "classic", [["classic", "Classic"], ["poster", "Poster"], ["line", "One line"]]),
      font(), color("color", "Text colour", "#ffffff"), ...gradient, ...accent, LOCALE,
      toggle("time", "Include time", true), toggle("h24", "24-hour", false)] },
    weekday: { name: "Weekday", props: [font(), color("color", "Colour", "#ffffff"), ...gradient, LOCALE,
      toggle("upper", "Uppercase", true), toggle("vertical", "Vertical", false),
      range("size", "Font size", 44, 16, 240, 1, "px"), range("spacing", "Letter spacing", 0.45, 0, 1.5, 0.05, "em"),
      range("weight", "Weight", 500, 100, 900, 100)] },
    text: { name: "Text / quote", props: [
      text("text", "Text (blocks separated by a blank line take turns)", "“If you want to shine like a sun, first burn like a sun.”\n— A.P.J. Abdul Kalam —", true),
      font("Space Grotesk Variable"), color("color", "Colour", "#d0d0d0"), range("size", "Font size", 17, 10, 160, 1, "px"),
      range("weight", "Weight", 400, 100, 900, 100), toggle("italic", "Italic", false),
      select("align", "Align", "left", [["left", "Left"], ["center", "Centre"], ["right", "Right"]]),
      range("rotate", "Rotate every", 60, 5, 3600, 5, "s")] },
    visualizer: { name: "Visualizer", props: [
      select("layout", "Style", "bars", [["bars", "Bars"], ["mirror", "Mirrored bars"], ["reflect", "Reflected bars"], ["wave", "Wave"], ["soft", "Soft wave"], ["bubbles", "Bubbles"], ["circle", "Circle"]]),
      color("color", "Colour 1", "#ffffff"), ...accent, range("width", "Width", 600, 100, 1900, 10, "px"),
      range("height", "Height", 160, 40, 900, 10, "px"), range("bars", "Bar count", 48, 8, 96, 1), range("gain", "Sensitivity", 1, 0.2, 3, 0.05, "×")] },
    system: { name: "System", props: [font("Space Grotesk Variable"), color("color", "Text colour", "#ffffff"), ...accent,
      range("width", "Width", 260, 160, 600, 10, "px"), toggle("cpu", "CPU", true), toggle("ram", "RAM", true), toggle("net", "Network", true)] },
    weather: { name: "Weather", props: [select("layout", "Style", "compact", [["compact", "Compact"], ["card", "5-day card"]]),
      text("city", "City", ""), font("Space Grotesk Variable"), color("color", "Text colour", "#ffffff"), ...accent, LOCALE,
      range("size", "Font size", 16, 10, 40, 1, "px")] },
    todo: { name: "To-do", props: [text("title", "Title", "Today"),
      text("items", "One task per line, [x] marks it done", "Drink water\nStudy for 30 minutes\n[x] Tidy the desk", true),
      font("Space Grotesk Variable"), color("color", "Text colour", "#ffffff"), ...accent,
      range("size", "Font size", 17, 10, 40, 1, "px"), range("width", "Width", 280, 140, 800, 10, "px")] },
    calendar: { name: "Calendar", props: [select("titleFont", "Title font", "", [["", "Same as text"], ...FONTS]), font("Space Grotesk Variable"), color("color", "Text colour", "#ffffff"), ...accent, LOCALE,
      range("size", "Font size", 16, 10, 40, 1, "px")] },
    image: { name: "Image / logo", props: [file("src", "Image file", "image"), range("width", "Width", 240, 20, 1600, 10, "px"),
      range("radius", "Corner radius", 16, 0, 400, 2, "px")] },
  };
  const PANEL = [range("panel", "Glass panel", 0, 0, 90, 5, "%"), color("panelColor", "Panel colour", "#0c0c12"),
    range("shadow", "Shadow", 40, 0, 100, 5, "%")];
  for (const def of Object.values(WIDGETS)) def.props = def.props.concat(PANEL);

  const LAYOUT = [range("x", "Horizontal", 50, 0, 100, 0.1, "%"), range("y", "Vertical", 50, 0, 100, 0.1, "%"),
    range("scale", "Scale", 1, 0.2, 4, 0.05, "×"), range("rotation", "Rotation", 0, -180, 180, 1, "°"),
    range("opacity", "Opacity", 100, 5, 100, 1, "%")];

  const SETTINGS = [
    select("language", "Language", "en", [["en", "English"], ["vi", "Tiếng Việt"]]),
    select("fps", "FPS limit", "30", [["15", "15"], ["30", "30"], ["60", "60"]]),
    select("quality", "Effect resolution", "1", [["0.5", "Low"], ["0.75", "Medium"], ["1", "Full"]]),
    select("pause", "Pause the wallpaper when", "fullscreen", [["fullscreen", "A window is fullscreen"],
      ["maximized", "A window is maximised"], ["never", "Never"]]),
    select("video", "Video quality", "screen", [["original", "Original file (heaviest)"], ["screen", "Fit the screen"],
      ["900", "900p"], ["720", "720p (lightest)"]]),
    text("ignore", "Ignore songs whose title contains (comma separated)", "TikTok, Facebook, Instagram"),
    range("idle", "Hide a song paused for longer than (0 = never)", 5, 0, 60, 1, " min"),
    toggle("battery", "Pause on battery", true),
    toggle("autostart", "Start with the computer", false),
  ];

  function clean(prop, value) {
    switch (prop.type) {
      case "range": {
        const n = typeof value === "number" && Number.isFinite(value) ? value : prop.def;
        return Math.min(prop.max, Math.max(prop.min, n));
      }
      case "color": return /^#[0-9a-f]{6}$/i.test(value) ? value : prop.def;
      case "toggle": return typeof value === "boolean" ? value : prop.def;
      case "select": return prop.options.some(([v]) => v === value) ? value : prop.def;
      default: return typeof value === "string" ? value.slice(0, 5000) : prop.def;
    }
  }
  const cleanProps = (props, values) => {
    const v = values && typeof values === "object" ? values : {};
    return Object.fromEntries(props.map((p) => [p.key, clean(p, v[p.key])]));
  };

  // Moves one line of a to-do list between done and not done.
  function toggleTodo(items, index) {
    const lines = items.split("\n");
    let seen = -1;
    return lines.map((line) => {
      if (!line.trim() || ++seen !== index) return line;
      return /^\s*\[x\]/i.test(line) ? line.replace(/^\s*\[x\]\s*/i, "") : `[x] ${line}`;
    }).join("\n");
  }

  let counter = 0;
  const newId = () => `w${Date.now().toString(36)}${(counter++).toString(36)}`;
  function makeWidget(type, layout = {}, props = {}) {
    return { id: newId(), type, ...cleanProps(LAYOUT, layout), props: cleanProps(WIDGETS[type].props, props) };
  }
  const has = (map, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(map, key);

  function cleanWallpaper(w) {
    w = w && typeof w === "object" ? w : {};
    const props = {};
    // Every type keeps its own settings, so switching back and forth loses nothing.
    for (const type of Object.keys(WALLPAPERS)) {
      if (w.props && w.props[type]) props[type] = cleanProps(WALLPAPERS[type].props, w.props[type]);
    }
    const type = has(WALLPAPERS, w.type) ? w.type : "aurora";
    props[type] = props[type] || cleanProps(WALLPAPERS[type].props, {});
    return { type, props, effects: cleanProps(EFFECTS, w.effects) };
  }
  function cleanWidgets(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((w) => w && has(WIDGETS, w.type)).slice(0, 60).map((w) => {
      const out = makeWidget(w.type, w, w.props);
      if (typeof w.id === "string" && /^[\w-]{1,40}$/.test(w.id) && !seen.has(w.id)) out.id = w.id;
      seen.add(out.id);
      return out;
    });
  }
  const cleanPreset = (p) => ({
    name: String((p && p.name) || "Untitled").slice(0, 60),
    wallpaper: cleanWallpaper(p && p.wallpaper),
    widgets: cleanWidgets(p && p.widgets),
  });
  function cleanConfig(c) {
    if (!c || typeof c !== "object") c = { ...PRESETS[0] };
    return {
      version: 1,
      wallpaper: cleanWallpaper(c.wallpaper),
      widgets: cleanWidgets(c.widgets),
      settings: cleanProps(SETTINGS, c.settings),
      presets: (Array.isArray(c.presets) ? c.presets : []).slice(0, 100).map(cleanPreset),
    };
  }

  const wall = (type, props = {}, effects = {}) => ({ type, props: { [type]: props }, effects });
  const PRESETS = [
    { name: "Classic red", wallpaper: wall("aurora"), widgets: [
      makeWidget("weekday", { x: 17, y: 7 }), makeWidget("text", { x: 17.5, y: 13 }),
      makeWidget("date", { x: 86, y: 11 }), makeWidget("music", { x: 50, y: 82 })] },
    { name: "Synthwave", wallpaper: wall("synthwave"), widgets: [
      makeWidget("clock", { x: 50, y: 16 }, { font: "Orbitron Variable", size: 130, accent: "#ff2fa0" }),
      makeWidget("music", { x: 17, y: 86 }, { layout: "card", accent: "#ff2fa0", width: 460, panel: 45 })] },
    { name: "Album cover", wallpaper: wall("cover"), widgets: [
      makeWidget("music", { x: 50, y: 44 }, { layout: "vinyl", coverAccent: true, width: 420 }),
      makeWidget("visualizer", { x: 50, y: 90 }, { layout: "mirror", coverAccent: true, width: 1000, height: 140, bars: 80 })] },
    { name: "Matrix", wallpaper: wall("matrix"), widgets: [
      makeWidget("clock", { x: 50, y: 45 }, { font: "JetBrains Mono Variable", color: "#e8fff0", size: 170, seconds: true, panel: 60 }),
      makeWidget("system", { x: 90, y: 14 }, { font: "JetBrains Mono Variable", accent: "#27e36a", panel: 60 })] },
    { name: "Snowy night", wallpaper: wall("snow"), widgets: [
      makeWidget("clock", { x: 50, y: 34 }, { font: "Playfair Display Variable", weight: 400, size: 190 }),
      makeWidget("weekday", { x: 50, y: 48 }, { size: 26 }),
      makeWidget("music", { x: 50, y: 90 }, { layout: "minimal", accent: "#9fc3ff" })] },
    { name: "Universe", wallpaper: wall("nebula"), widgets: [
      makeWidget("visualizer", { x: 50, y: 48 }, { layout: "circle", width: 560, height: 560, bars: 90, accent: "#e0457b" }),
      makeWidget("clock", { x: 50, y: 48 }, { size: 90 }),
      makeWidget("calendar", { x: 90, y: 83 }, { accent: "#2f6bff", panel: 35 })] },
  ];

  // Ready-made looks shown in the widget gallery.
  const look = (group, name, type, props) => ({ group, name, type, props });
  const STYLES = [
    look("Clock", "Bold digits", "clock", {}),
    look("Clock", "Vertical", "clock", { layout: "stacked", font: "Anton", weight: 400, size: 150 }),
    look("Clock", "Handwritten", "clock", { font: "Kaushan Script", weight: 400, size: 150 }),
    look("Clock", "Greeting", "clock", { layout: "greeting", font: "Kaushan Script", weight: 400, size: 110 }),
    look("Clock", "Day card", "clock", { layout: "card", size: 76, accent: "#4d9fff", panel: 40 }),
    look("Clock", "Gradient", "clock", { font: "Montserrat Variable", weight: 200, size: 150, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
    look("Clock", "Analog", "clock", { layout: "analog", seconds: true }),
    look("Clock", "Digital", "clock", { font: "Orbitron Variable", seconds: true, size: 90, color: "#7df9ff" }),
    look("Date", "Classic", "date", {}),
    look("Date", "Black poster", "date", { layout: "poster", font: "Montserrat Variable", accent: "#0c0c10" }),
    look("Date", "Red poster", "date", { layout: "poster" }),
    look("Date", "One line", "date", { layout: "line", font: "Be Vietnam Pro", time: false }),
    look("Date", "Spaced weekday", "weekday", {}),
    look("Date", "Handwritten weekday", "weekday", { font: "Great Vibes", upper: false, spacing: 0, size: 110, weight: 400 }),
    look("Date", "Vertical weekday", "weekday", { vertical: true, size: 30, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
    look("Date", "Calendar", "calendar", { titleFont: "Great Vibes", accent: "#e8b923" }),
    look("Date", "Glass calendar", "calendar", { panel: 45, accent: "#4d9fff" }),
    look("Music", "Classic", "music", {}),
    look("Music", "Glass card", "music", { layout: "card", coverAccent: true, width: 460 }),
    look("Music", "Single line", "music", { layout: "pill", width: 460, coverAccent: true }),
    look("Music", "Vinyl", "music", { layout: "vinyl", width: 380 }),
    look("Music", "Bars", "visualizer", {}),
    look("Music", "Reflection", "visualizer", { layout: "reflect", accent: "#ffffff", bars: 40 }),
    look("Music", "Voice wave", "visualizer", { layout: "mirror", color: "#8cc4ff", accent: "#4d9fff", bars: 36, height: 120 }),
    look("Music", "Soft wave", "visualizer", { layout: "soft", color: "#ffb3c7", accent: "#7d7dff" }),
    look("Music", "Bubbles", "visualizer", { layout: "bubbles", accent: "#ffffff", bars: 28, height: 200 }),
    look("Music", "Circle", "visualizer", { layout: "circle", width: 420, height: 420, bars: 80 }),
    look("Utilities", "Compact weather", "weather", {}),
    look("Utilities", "5-day weather", "weather", { layout: "card", panel: 45, accent: "#ffc04d" }),
    look("Utilities", "To-do", "todo", { panel: 45, accent: "#5fd39a" }),
    look("Utilities", "System", "system", {}),
    look("Utilities", "Quote", "text", { align: "center" }),
    look("Utilities", "Handwritten text", "text", { text: "stay a little longer", font: "Great Vibes", size: 90, color: "#ffffff" }),
    look("Utilities", "Image / logo", "image", {}),
  ];

  // Widget arrangements that leave the wallpaper alone.
  const put = (type, x, y, props) => makeWidget(type, { x, y }, props);
  const LAYOUTS = [
    { name: "Magazine", widgets: [
      put("weekday", 50, 17, { font: "Great Vibes", upper: false, spacing: 0, size: 150, weight: 400 }), put("clock", 50, 31, { font: "Anton", weight: 400, size: 110 }),
      put("date", 87, 25, { layout: "poster" }), put("visualizer", 17, 50, { layout: "soft", color: "#ffb3c7", accent: "#7d7dff" }),
      put("calendar", 13, 80, { titleFont: "Great Vibes", accent: "#e8b923" }), put("music", 83, 88, { layout: "pill", width: 460 })] },
    { name: "Blue glass", widgets: [
      put("clock", 14, 17, { layout: "card", size: 76, accent: "#4d9fff", panel: 40 }), put("system", 11.5, 43, { accent: "#4d9fff", panel: 40, width: 330 }),
      put("calendar", 89, 20, { accent: "#4d9fff", panel: 40 }), put("todo", 89, 52, { accent: "#4d9fff", panel: 40 }),
      put("music", 50, 90, { layout: "card", accent: "#4d9fff", width: 480 })] },
    { name: "Greeting", widgets: [
      put("clock", 50, 38, { layout: "greeting", font: "Kaushan Script", weight: 400, size: 190 }),
      put("visualizer", 50, 93, { layout: "bars", color: "#ffffff", accent: "#ffffff", width: 900, height: 90, bars: 72 })] },
    { name: "Mint", widgets: [
      put("weekday", 5, 27, { vertical: true, size: 40, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
      put("clock", 21, 20, { weight: 200, size: 150, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
      put("date", 18, 31, { layout: "line", time: false, color: "#a7f08c" }),
      put("music", 50, 91, { layout: "minimal", accent: "#5fd39a" })] },
    { name: "Music corner", widgets: [
      put("music", 16, 68, { layout: "vinyl", coverAccent: true, width: 400 }), put("visualizer", 64, 90, { layout: "reflect", coverAccent: true, width: 1100, height: 170, bars: 72 }),
      put("clock", 90, 12, { layout: "stacked", font: "Anton", weight: 400, size: 110, coverAccent: true })] },
    { name: "Minimal", widgets: [put("clock", 50, 45, { weight: 200, size: 170 }), put("date", 50, 57, { layout: "line", time: false })] },
    { name: "Left column", widgets: [
      put("clock", 9.5, 23, { layout: "stacked", font: "Anton", weight: 400, size: 170 }), put("date", 14, 45, { layout: "line", time: false, font: "Be Vietnam Pro" }),
      put("todo", 13, 62, { panel: 40 }), put("music", 16.5, 90, { layout: "pill", width: 480 })] },
    { name: "Centre poster", widgets: [
      { ...put("date", 51, 36, { layout: "poster" }), scale: 1.7 }, put("music", 50, 90, { layout: "minimal" })] },
    { name: "Dashboard", widgets: [
      put("clock", 50, 14, { font: "Orbitron Variable", size: 110, seconds: true, color: "#7df9ff" }), put("system", 90, 14, { accent: "#ff2fa0", panel: 45 }),
      put("music", 14.5, 87, { layout: "card", accent: "#ff2fa0", width: 460 }), put("visualizer", 68, 90, { layout: "mirror", color: "#7df9ff", accent: "#ff2fa0", width: 1000, height: 130, bars: 72 })] },
    { name: "Diary", widgets: [
      put("weekday", 16, 14, { font: "Dancing Script Variable", upper: false, spacing: 0, size: 100, weight: 600 }), put("clock", 16, 25, { weight: 300, size: 80 }),
      put("text", 16, 35, { text: "Slow down a little,\nthe day is still long.", align: "center", font: "Be Vietnam Pro", size: 18 }),
      put("calendar", 88, 20, { titleFont: "Dancing Script Variable", accent: "#f0a7b8" }), put("music", 84, 90, { layout: "pill", width: 460, accent: "#f0a7b8" })] },
    { name: "Stage", widgets: [
      put("visualizer", 50, 45, { layout: "circle", width: 600, height: 600, bars: 96, coverAccent: true }), put("clock", 50, 43, { size: 92 }),
      { ...put("date", 50, 49.5, { layout: "line", time: false }), scale: 0.65 }, put("music", 50, 90, { layout: "minimal", coverAccent: true })] },
    { name: "Bottom strip", widgets: [
      put("clock", 12, 84, { weight: 200, size: 130 }), put("date", 12, 93, { layout: "line", time: false }),
      put("visualizer", 50, 91, { layout: "soft", color: "#ffffff", accent: "#8cc4ff", width: 620, height: 110 }), put("music", 85, 90, { layout: "pill", width: 460 })] },
  ];
  // Fresh copies of a layout's widgets, optionally recoloured.
  function layoutWidgets(name, color, accent) {
    return LAYOUTS.find((l) => l.name === name).widgets.map((w) => {
      const props = { ...w.props };
      if (color && props.color) props.color = color;
      if (accent && props.accent) Object.assign(props, { accent, coverAccent: false });
      return { ...w, id: newId(), props };
    });
  }
  PRESETS.push(
    { name: "Cherry blossom", wallpaper: wall("gradient", { c1: "#1f1630", c2: "#7a3b5e", c3: "#e59ab0" }, { overlay: "petals", overlayCount: 120 }), widgets: layoutWidgets("Diary") },
    { name: "Night waves", wallpaper: wall("waves", { c1: "#4da3ff", c2: "#1b2a6b" }), widgets: layoutWidgets("Bottom strip") },
    { name: "Warp", wallpaper: wall("starfield"), widgets: layoutWidgets("Stage", "#ffffff", "#7d7dff") },
    { name: "Night rain", wallpaper: wall("snow", { kind: "rain", bg: "#070b14", bg2: "#1d2c42", count: 420 }), widgets: layoutWidgets("Left column", "#ffffff", "#6db8ff") },
    { name: "Constellation", wallpaper: wall("particles", { c2: "#ff2fa0", c1: "#7df9ff" }), widgets: layoutWidgets("Dashboard") },
    { name: "Spectrum", wallpaper: wall("spectrum", { height: 45 }), widgets: layoutWidgets("Centre poster").slice(0, 1).concat(put("music", 50, 72, { layout: "card" })) },
  );
  const PALETTES = [["White", "#ffffff", "#ffffff"], ["Red", "#ffffff", "#cf2037"], ["Ocean", "#e6f2ff", "#4d9fff"], ["Sunset", "#fff0e6", "#ff7a59"],
    ["Galaxy", "#f0eaff", "#9b7bff"], ["Mint", "#e9fff4", "#3ecf8e"], ["Gold", "#fff8e1", "#e8b923"], ["Black ink", "#0c0c10", "#0c0c10"]]
    .map(([name, color, accent]) => ({ name, color, accent }));

  return { layoutWidgets, STYLES, LAYOUTS, PALETTES, toggleTodo, WALLPAPERS, WIDGETS, EFFECTS, LAYOUT, SETTINGS, PRESETS, FONTS, cleanConfig, cleanPreset, cleanProps, makeWidget, newId };
});
