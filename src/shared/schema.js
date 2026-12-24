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
  ];
  const font = (def = "Montserrat Variable") => select("font", "Phông chữ", def, FONTS);
  const FIT = select("fit", "Cách lấp đầy", "cover", [["cover", "Phủ kín"], ["contain", "Vừa khung"], ["fill", "Kéo giãn"]]);
  const speed = range("speed", "Tốc độ", 1, 0, 4, 0.05, "×");
  const audio = range("audio", "Phản ứng âm thanh", 0.5, 0, 2, 0.05);
  const LOCALE = select("locale", "Ngôn ngữ", "en", [["en", "English"], ["vi", "Tiếng Việt"]]);
  const accent = [color("accent", "Màu nhấn", "#cf2037"), toggle("coverAccent", "Màu nhấn theo ảnh bìa", false)];

  const WALLPAPERS = {
    none: { name: "Không dùng", group: "Cơ bản", hint: "Giữ hình nền hiện tại, chỉ hiện widget", props: [] },
    gradient: { name: "Màu & gradient", group: "Cơ bản", props: [
      color("c1", "Màu 1", "#16161c"), color("c2", "Màu 2", "#5c1322"), color("c3", "Màu 3", "#0d1b2a"),
      range("angle", "Góc", 135, 0, 360, 1, "°"), toggle("animate", "Chuyển động", true), speed] },
    image: { name: "Ảnh", group: "Của bạn", props: [file("src", "Tệp ảnh", "image"), FIT,
      toggle("kenburns", "Zoom chậm", false)] },
    slideshow: { name: "Trình chiếu", group: "Của bạn", props: [file("dir", "Thư mục ảnh", "folder"), FIT,
      range("interval", "Đổi ảnh sau", 60, 5, 1800, 5, "s"), range("fade", "Thời gian chuyển", 1.5, 0, 5, 0.1, "s"),
      toggle("shuffle", "Ngẫu nhiên", true)] },
    video: { name: "Video", group: "Của bạn", props: [file("src", "Tệp video", "video"), FIT,
      range("rate", "Tốc độ phát", 1, 0.25, 2, 0.05, "×"), range("volume", "Âm lượng", 0, 0, 100, 1, "%")] },
    web: { name: "Trang web / HTML", group: "Của bạn", props: [text("url", "Địa chỉ web", ""), file("src", "hoặc tệp HTML", "html")] },
    cover: { name: "Ảnh bìa nhạc", group: "Theo nhạc", hint: "Nền đổi theo bài đang phát", props: [
      range("blur", "Độ nhòe", 60, 0, 120, 1, "px"), range("dim", "Làm tối", 45, 0, 90, 1, "%"),
      color("fallback", "Màu khi không có nhạc", "#16161c")] },
    spectrum: { name: "Phổ âm thanh", group: "Theo nhạc", props: [
      color("bg", "Màu nền", "#0b0b10"), color("c1", "Màu dưới", "#cf2037"), color("c2", "Màu trên", "#ffb347"),
      range("height", "Chiều cao", 60, 10, 100, 1, "%"), range("gap", "Khoảng cách cột", 35, 0, 80, 1, "%"),
      toggle("mirror", "Đối xứng", true)] },
    aurora: { name: "Cực quang", group: "Hiệu ứng", props: [
      color("c1", "Màu 1", "#cf2037"), color("c2", "Màu 2", "#4b2bd6"), color("c3", "Nền", "#07070d"), speed,
      range("intensity", "Cường độ", 1, 0.2, 2, 0.05), audio] },
    waves: { name: "Sóng lụa", group: "Hiệu ứng", props: [
      color("c1", "Màu 1", "#ff5470"), color("c2", "Màu 2", "#1b2a6b"), color("c3", "Nền", "#080a14"), speed,
      range("intensity", "Độ cong", 1, 0.2, 2, 0.05), audio] },
    nebula: { name: "Tinh vân", group: "Hiệu ứng", props: [
      color("c1", "Màu 1", "#e0457b"), color("c2", "Màu 2", "#2f6bff"), color("c3", "Nền", "#04040a"), speed,
      range("intensity", "Mật độ", 1, 0.2, 2, 0.05), audio] },
    synthwave: { name: "Synthwave", group: "Hiệu ứng", props: [
      color("c1", "Lưới", "#ff2fa0"), color("c2", "Mặt trời", "#ffb03a"), color("c3", "Bầu trời", "#170a33"), speed,
      range("intensity", "Độ sáng", 1, 0.2, 2, 0.05), audio] },
    particles: { name: "Hạt kết nối", group: "Hiệu ứng", props: [
      color("bg", "Màu nền", "#0b0d14"), color("c1", "Màu hạt", "#ffffff"), color("c2", "Màu đường nối", "#cf2037"),
      range("count", "Số hạt", 110, 10, 300), range("size", "Cỡ hạt", 2, 0.5, 8, 0.5, "px"),
      range("link", "Tầm nối", 150, 0, 300, 5, "px"), speed, audio] },
    starfield: { name: "Bay giữa sao", group: "Hiệu ứng", props: [
      color("bg", "Màu nền", "#020207"), color("c1", "Màu sao", "#ffffff"),
      range("count", "Số sao", 700, 50, 2000, 10), speed, audio] },
    snow: { name: "Tuyết / mưa", group: "Hiệu ứng", props: [
      select("kind", "Kiểu", "snow", [["snow", "Tuyết"], ["rain", "Mưa"], ["fireflies", "Đom đóm"]]),
      color("bg", "Nền trên", "#0a1020"), color("bg2", "Nền dưới", "#28395c"), color("c1", "Màu hạt", "#ffffff"),
      range("count", "Số lượng", 260, 20, 1000, 10), range("wind", "Gió", 0.3, -2, 2, 0.05), speed] },
    matrix: { name: "Mưa ma trận", group: "Hiệu ứng", props: [
      color("bg", "Màu nền", "#020403"), color("c1", "Màu chữ", "#27e36a"), color("c2", "Đầu dòng", "#e8fff0"),
      range("size", "Cỡ chữ", 18, 8, 48, 1, "px"), speed] },
  };

  const EFFECTS = [
    range("brightness", "Độ sáng", 100, 10, 200, 1, "%"), range("contrast", "Tương phản", 100, 20, 200, 1, "%"),
    range("saturate", "Bão hòa", 100, 0, 250, 1, "%"), range("hue", "Xoay màu", 0, 0, 360, 1, "°"),
    range("blur", "Làm nhòe", 0, 0, 60, 1, "px"), range("vignette", "Tối viền", 25, 0, 100, 1, "%"),
    range("parallax", "Trôi theo chuột", 0, 0, 80, 1, "px"),
  ];

  const WIDGETS = {
    music: { name: "Trình phát nhạc", props: [
      select("layout", "Bố cục", "classic", [["classic", "Cổ điển"], ["card", "Thẻ kính"], ["vinyl", "Đĩa than"], ["minimal", "Tối giản"]]),
      font(), color("color", "Màu chữ", "#ffffff"), ...accent, range("width", "Độ rộng", 520, 260, 1000, 10, "px"),
      toggle("controls", "Nút điều khiển", true), toggle("progress", "Thanh tiến trình", true),
      toggle("hideIdle", "Ẩn khi không có nhạc", false)] },
    clock: { name: "Đồng hồ", props: [
      select("layout", "Kiểu", "digital", [["digital", "Số ngang"], ["stacked", "Số dọc"], ["analog", "Kim"]]),
      font(), color("color", "Màu", "#ffffff"), ...accent, range("size", "Cỡ", 120, 30, 400, 2, "px"),
      range("weight", "Độ đậm", 700, 100, 900, 100), toggle("h24", "24 giờ", true), toggle("seconds", "Hiện giây", false)] },
    date: { name: "Ngày tháng", props: [font(), color("color", "Màu chữ", "#ffffff"), ...accent, LOCALE,
      toggle("time", "Kèm giờ", true), toggle("h24", "24 giờ", false)] },
    weekday: { name: "Thứ trong tuần", props: [font(), color("color", "Màu", "#ffffff"), LOCALE,
      range("size", "Cỡ chữ", 44, 16, 240, 1, "px"), range("spacing", "Giãn chữ", 0.45, 0, 1.5, 0.05, "em"),
      range("weight", "Độ đậm", 500, 100, 900, 100)] },
    text: { name: "Chữ / trích dẫn", props: [
      text("text", "Nội dung (mỗi khối cách nhau một dòng trống sẽ luân phiên)", "“If you want to shine like a sun, first burn like a sun.”\n— A.P.J. Abdul Kalam —", true),
      font("Space Grotesk Variable"), color("color", "Màu", "#d0d0d0"), range("size", "Cỡ chữ", 17, 10, 160, 1, "px"),
      range("weight", "Độ đậm", 400, 100, 900, 100), toggle("italic", "Nghiêng", false),
      select("align", "Căn lề", "left", [["left", "Trái"], ["center", "Giữa"], ["right", "Phải"]]),
      range("rotate", "Luân phiên sau", 60, 5, 3600, 5, "s")] },
    visualizer: { name: "Visualizer", props: [
      select("layout", "Kiểu", "bars", [["bars", "Cột"], ["mirror", "Cột đối xứng"], ["wave", "Sóng"], ["circle", "Vòng tròn"]]),
      color("color", "Màu 1", "#ffffff"), ...accent, range("width", "Rộng", 600, 100, 1900, 10, "px"),
      range("height", "Cao", 160, 40, 900, 10, "px"), range("bars", "Số cột", 48, 8, 96, 1), range("gain", "Độ nhạy", 1, 0.2, 3, 0.05, "×")] },
    system: { name: "Hệ thống", props: [font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent,
      range("width", "Độ rộng", 260, 160, 600, 10, "px"), toggle("cpu", "CPU", true), toggle("ram", "RAM", true), toggle("net", "Mạng", true)] },
    calendar: { name: "Lịch tháng", props: [font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent, LOCALE,
      range("size", "Cỡ chữ", 16, 10, 40, 1, "px")] },
    image: { name: "Ảnh / logo", props: [file("src", "Tệp ảnh", "image"), range("width", "Rộng", 240, 20, 1600, 10, "px"),
      range("radius", "Bo góc", 16, 0, 400, 2, "px")] },
  };
  const PANEL = [range("panel", "Nền kính", 0, 0, 90, 5, "%"), color("panelColor", "Màu nền kính", "#0c0c12"),
    range("shadow", "Đổ bóng", 40, 0, 100, 5, "%")];
  for (const def of Object.values(WIDGETS)) def.props = def.props.concat(PANEL);

  const LAYOUT = [range("x", "Ngang", 50, 0, 100, 0.1, "%"), range("y", "Dọc", 50, 0, 100, 0.1, "%"),
    range("scale", "Tỉ lệ", 1, 0.2, 4, 0.05, "×"), range("rotation", "Xoay", 0, -180, 180, 1, "°"),
    range("opacity", "Độ đục", 100, 5, 100, 1, "%")];

  const SETTINGS = [
    select("fps", "Giới hạn FPS", "30", [["15", "15"], ["30", "30"], ["60", "60"]]),
    select("quality", "Độ phân giải hiệu ứng", "1", [["0.5", "Thấp"], ["0.75", "Vừa"], ["1", "Gốc"]]),
    select("pause", "Tạm dừng hình nền khi", "fullscreen", [["fullscreen", "Có cửa sổ toàn màn hình"],
      ["maximized", "Có cửa sổ phóng to"], ["never", "Không bao giờ"]]),
    select("video", "Chất lượng video", "screen", [["original", "Tệp gốc (tốn nhất)"], ["screen", "Vừa màn hình"],
      ["900", "900p"], ["720", "720p (nhẹ nhất)"]]),
    toggle("battery", "Tạm dừng khi dùng pin", true),
    toggle("autostart", "Mở cùng máy tính", false),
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
    name: String((p && p.name) || "Không tên").slice(0, 60),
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
    { name: "Đỏ cổ điển", wallpaper: wall("aurora"), widgets: [
      makeWidget("weekday", { x: 17, y: 7 }), makeWidget("text", { x: 17.5, y: 13 }),
      makeWidget("date", { x: 86, y: 11 }), makeWidget("music", { x: 50, y: 82 })] },
    { name: "Synthwave", wallpaper: wall("synthwave"), widgets: [
      makeWidget("clock", { x: 50, y: 16 }, { font: "Orbitron Variable", size: 130, accent: "#ff2fa0" }),
      makeWidget("music", { x: 17, y: 86 }, { layout: "card", accent: "#ff2fa0", width: 460, panel: 45 })] },
    { name: "Theo ảnh bìa", wallpaper: wall("cover"), widgets: [
      makeWidget("music", { x: 50, y: 44 }, { layout: "vinyl", coverAccent: true, width: 420 }),
      makeWidget("visualizer", { x: 50, y: 90 }, { layout: "mirror", coverAccent: true, width: 1000, height: 140, bars: 80 })] },
    { name: "Ma trận", wallpaper: wall("matrix"), widgets: [
      makeWidget("clock", { x: 50, y: 45 }, { font: "JetBrains Mono Variable", color: "#e8fff0", size: 170, seconds: true, panel: 60 }),
      makeWidget("system", { x: 90, y: 14 }, { font: "JetBrains Mono Variable", accent: "#27e36a", panel: 60 })] },
    { name: "Đêm tuyết", wallpaper: wall("snow"), widgets: [
      makeWidget("clock", { x: 50, y: 34 }, { font: "Playfair Display Variable", weight: 400, size: 190 }),
      makeWidget("weekday", { x: 50, y: 48 }, { size: 26, locale: "vi" }),
      makeWidget("music", { x: 50, y: 90 }, { layout: "minimal", accent: "#9fc3ff" })] },
    { name: "Vũ trụ", wallpaper: wall("nebula"), widgets: [
      makeWidget("visualizer", { x: 50, y: 48 }, { layout: "circle", width: 560, height: 560, bars: 90, accent: "#e0457b" }),
      makeWidget("clock", { x: 50, y: 48 }, { size: 90 }),
      makeWidget("calendar", { x: 90, y: 83 }, { accent: "#2f6bff", panel: 35 })] },
  ];

  return { WALLPAPERS, WIDGETS, EFFECTS, LAYOUT, SETTINGS, PRESETS, FONTS, cleanConfig, cleanPreset, cleanProps, makeWidget, newId };
});
