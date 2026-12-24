const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path");
const S = require("../src/shared/schema");
const { parse } = require("../src/main/music");
const { bands, SIZE, RATE, BANDS } = require("../src/main/audio");
const { netBytes, memory } = require("../src/main/system");
const { Store } = require("../src/main/store");

test("a missing or damaged config becomes a complete valid one", () => {
  for (const bad of [null, 5, "x", [], {}, { widgets: "no", wallpaper: { type: "constructor" } }]) {
    const c = S.cleanConfig(bad);
    assert.ok(S.WALLPAPERS[c.wallpaper.type]);
    assert.ok(c.wallpaper.props[c.wallpaper.type]);
    assert.ok(Array.isArray(c.widgets));
  }
});
test("values are clamped, unknown widgets dropped, duplicate ids replaced", () => {
  const c = S.cleanConfig({ wallpaper: { type: "aurora", props: { aurora: { speed: 99, c1: "red;}" } } },
    widgets: [{ id: "a", type: "clock", x: -5 }, { id: "a", type: "clock" }, { type: "toString" }] });
  assert.equal(c.wallpaper.props.aurora.speed, 4);
  assert.equal(c.wallpaper.props.aurora.c1, "#cf2037");
  assert.equal(c.widgets.length, 2);
  assert.equal(c.widgets[0].x, 0);
  assert.notEqual(c.widgets[0].id, c.widgets[1].id);
});
test("cleaning is stable", () => { const c = S.cleanConfig(null); assert.deepEqual(S.cleanConfig(c), c); });
test("built-in presets already hold only valid values", () => {
  for (const p of S.PRESETS) {
    const c = S.cleanPreset(p);
    assert.deepEqual(c.widgets, p.widgets);
    assert.equal(c.wallpaper.type, p.wallpaper.type);
  }
});
test("the playing player wins over a paused one", () => {
  const rec = (...f) => f.join("\x1f") + "\x1e\n";
  const out = rec("vlc", "Paused", "0", "1000000", "", "A", "", "") + rec("spotify", "Playing", "2500000", "9000000", "file:///x", "Tên | bài", "Ca sĩ", "");
  const s = parse(out);
  assert.equal(s.player, "spotify");
  assert.equal(s.position, 2.5);
  assert.equal(s.title, "Tên | bài");
  assert.equal(parse(""), null);
});
test("a pure tone lands in the matching band", () => {
  const f = 1000, tone = Float64Array.from({ length: SIZE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / RATE));
  const v = bands(tone), top = v.indexOf(Math.max(...v)), expected = (Math.log(f / 40) / Math.log(250)) * BANDS;
  assert.ok(Math.abs(top - expected) < 2, `${top} vs ${expected}`);
  assert.ok(bands(new Float64Array(SIZE)).every((x) => x === 0));
});
test("system readings", () => {
  assert.deepEqual(netBytes("h\n lo: 9 0 0 0 0 0 0 0 9\n eth0: 100 0 0 0 0 0 0 0 40 0\n docker0: 7 0 0 0 0 0 0 0 7\n"), { rx: 100, tx: 40 });
  assert.deepEqual(memory("MemTotal: 10 kB\nMemAvailable: 4 kB\n"), { total: 10240, used: 6144 });
});
test("store round-trips and keeps an unreadable file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ws-"));
  const a = new Store(dir);
  a.config.settings.fps = "60";
  a.flush();
  assert.equal(new Store(dir).config.settings.fps, "60");
  fs.writeFileSync(path.join(dir, "config.json"), "{oops");
  new Store(dir);
  assert.equal(fs.readFileSync(path.join(dir, "config.json.broken"), "utf8"), "{oops");
  fs.rmSync(dir, { recursive: true });
});
test("video copies are made only for files heavier than the screen needs", () => {
  const { plan } = require("../src/main/video");
  assert.equal(plan({ width: 3840, height: 2160, fps: 60 }, 1080, 30), "scale=-2:1080,fps=30");
  assert.equal(plan({ width: 1920, height: 1080, fps: 30 }, 1080, 30), null);
  assert.equal(plan({ width: 1920, height: 1080, fps: 60 }, 1080, 30), "fps=30");
});
test("layers are reordered only when they are wrong", () => {
  const { moves } = require("../src/main/stacking");
  assert.deepEqual(moves([1, 2, 3], 2, [1], [3]), []);
  assert.deepEqual(moves([2, 1, 3], 2, [1], [3]), [[1, 2, 1]]);
  assert.deepEqual(moves([1, 3, 2], 2, [1], [3]), [[3, 2, 0]]);
  assert.deepEqual(moves([1, 3], 2, [1], [3]), []);
});
test("widget windows cover little empty space and never overlap", () => {
  const { split } = require("../src/main/regions");
  const screen = { width: 1920, height: 1080 };
  const r = (id, x, y, width, height) => ({ id, x, y, width, height });
  const two = split([r("a", 100, 40, 500, 60), r("b", 1500, 50, 300, 120), r("c", 700, 800, 520, 150)], screen);
  assert.deepEqual(two.map((g) => g.ids.sort()), [["a", "b"], ["c"]]);
  for (const g of two) assert.ok(g.bounds.width <= 1920 && g.bounds.x % 32 === 0);
  assert.equal(split([r("a", 100, 100, 300, 300), r("b", 150, 150, 300, 300)], screen).length, 1);
  assert.deepEqual(split([], screen), []);
  assert.deepEqual(split([r("a", -50, 1000, 3000, 500)], screen)[0].bounds, { x: 0, y: 992, width: 1920, height: 88 });
});
test("gallery styles and layouts hold only valid values", () => {
  for (const s of S.STYLES) {
    const w = S.makeWidget(s.type, {}, s.props);
    for (const [k, v] of Object.entries(s.props)) assert.equal(w.props[k], v, `${s.name}.${k}`);
  }
  for (const l of S.LAYOUTS) assert.deepEqual(S.cleanPreset(l).widgets, l.widgets);
});
test("ticking a to-do changes only that line, both ways", () => {
  assert.equal(S.toggleTodo("a\n\nb\n[x] c", 1), "a\n\n[x] b\n[x] c");
  assert.equal(S.toggleTodo("a\n\nb\n[x] c", 2), "a\n\nb\nc");
  assert.equal(S.toggleTodo("a", 5), "a");
});
test("weather is shaped, cached and fails softly", async () => {
  const { Weather, kind } = require("../src/main/weather");
  assert.deepEqual([0, 2, 3, 45, 61, 75, 95].map(kind), ["clear", "partly", "cloudy", "fog", "rain", "snow", "storm"]);
  let calls = 0;
  const reply = (body) => ({ ok: true, json: async () => body });
  const w = new Weather(async (url) => (calls++, url.includes("geocoding") ? reply({ results: [{ name: "Huế", latitude: 1, longitude: 2 }] }) : reply({
    current: { temperature_2m: 20, apparent_temperature: 19, relative_humidity_2m: 80, wind_speed_10m: 5, weather_code: 61, is_day: 1 },
    daily: { time: ["2026-01-01"], weather_code: [0], temperature_2m_max: [25], temperature_2m_min: [18] } })));
  assert.equal((await w.get("Hue")).kind, "rain");
  await w.get(" hue ");
  assert.equal(calls, 2);
  assert.ok((await new Weather(async () => { throw new Error(); }).get("x")).error);
  assert.equal(await w.get(" "), null);
});
test("ignored titles are skipped and long pauses hidden", () => {
  const { Music } = require("../src/main/music");
  const rec = (...f) => f.join("\x1f") + "\x1e\n";
  const tab = rec("chrome", "Playing", "0", "0", "", "abc | TikTok", "", ""), song = rec("spotify", "Paused", "0", "0", "", "Bài", "", "");
  const m = new Music({ stop() {} });
  m.configure({ ignore: " TikTok, ,facebook", idle: 5 });
  assert.equal(parse(tab, m.ignore), null);
  const p = parse(tab + song, m.ignore);
  assert.equal(p.player, "spotify");
  assert.equal(m.visible(p, 0), p);
  assert.equal(m.visible(p, 299999), p);
  assert.equal(m.visible(p, 300000), null);
  const playing = { ...p, status: "Playing" };
  assert.equal(m.visible(playing, 400000), playing);
  assert.equal(m.visible(p, 500000), p);
});
test("windows helpers: netstat in any language, file urls", () => {
  const { netstatBytes } = require("../src/main/system");
  assert.deepEqual(netstatBytes("Interface Statistics\r\n\r\n                Received   Sent\r\n\r\nBytes       3853   994\r\nUnicast 1 2\r\n"), { rx: 3853, tx: 994 });
  assert.deepEqual(netstatBytes(""), { rx: 0, tx: 0 });
  global.window = {};
  require("../src/stage/scenes");
  const { fileUrl } = window.Util;
  delete global.window;
  assert.equal(fileUrl("/a b/c#.mp4"), "file:///a%20b/c%23.mp4");
  assert.equal(fileUrl("C:\\Video ẩn\\x.mp4"), "file:///C:/Video%20%E1%BA%A9n/x.mp4");
  assert.equal(fileUrl("\\\\nas\\v\\x.mp4"), "file://nas/v/x.mp4");
});

test("every label in the schema has a Vietnamese translation", () => {
  const { DICTIONARIES, tr, setLanguage } = require("../src/shared/i18n");
  const same = new Set(["English", "Tiếng Việt", "Video", "Synthwave", "Visualizer", "Poster", "CPU", "RAM", "15", "30", "60", "900p"]);
  const texts = new Set();
  const props = (list) => list.forEach((p) => {
    texts.add(p.label);
    if (p.options && !/font/i.test(p.key)) p.options.forEach(([, name]) => texts.add(name));
  });
  for (const def of [...Object.values(S.WALLPAPERS), ...Object.values(S.WIDGETS)]) { texts.add(def.name); if (def.group) texts.add(def.group); if (def.hint) texts.add(def.hint); props(def.props); }
  [S.EFFECTS, S.LAYOUT, S.SETTINGS].forEach(props);
  for (const s of [...S.STYLES, ...S.LAYOUTS, ...S.PRESETS, ...S.PALETTES]) { texts.add(s.name); if (s.group) texts.add(s.group); }
  assert.deepEqual([...texts].filter((t) => !(t in DICTIONARIES.vi) && !same.has(t)), []);
  assert.equal(tr("Add {0}", "$& x"), "Add $& x");
  setLanguage("vi");
  assert.equal(tr("Add {0}", "Đồng hồ"), "Thêm Đồng hồ");
  assert.equal(tr("toString"), "toString");
  setLanguage("en");
});

test("collection presets follow the language whichever language they were saved in", () => {
  const I18n = require("../src/shared/i18n");
  const pack = require("../presets/wallpapers.json");
  const { DICTIONARIES: { vi } } = I18n;
  try {
    for (const p of pack) {
      const [en, viName] = I18n.COLLECTION[path.basename(p.wallpaper.props.video.src)];
      for (const name of [en, viName]) {
        I18n.setLanguage("en");
        assert.equal(I18n.collectionName({ ...p, name }), en);
        I18n.setLanguage("vi");
        assert.equal(I18n.collectionName({ ...p, name }), viName);
      }
      assert.equal(I18n.collectionName({ ...p, name: "My own" }), null);
      for (const w of p.widgets) for (const key of ["title", "items"]) if (w.props[key] && vi[w.props[key]]) assert.equal(I18n.original(vi[w.props[key]]), w.props[key]);
    }
    assert.equal(I18n.collectionName({ name: "Full moon", wallpaper: { type: "aurora", props: {} } }), null);
  } finally { I18n.setLanguage("en"); }
});
