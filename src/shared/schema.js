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
  const font = (def = "Montserrat Variable") => select("font", "Phông chữ", def, FONTS);
  const FIT = select("fit", "Cách lấp đầy", "cover", [["cover", "Phủ kín"], ["contain", "Vừa khung"], ["fill", "Kéo giãn"]]);
  const speed = range("speed", "Tốc độ", 1, 0, 4, 0.05, "×");
  const audio = range("audio", "Phản ứng âm thanh", 0.5, 0, 2, 0.05);
  const LOCALE = select("locale", "Ngôn ngữ", "en", [["en", "English"], ["vi", "Tiếng Việt"]]);
  const accent = [color("accent", "Màu nhấn", "#cf2037"), toggle("coverAccent", "Màu nhấn theo ảnh bìa", false)];

  const gradient = [toggle("gradient", "Chữ chuyển màu", false), color("color2", "Màu thứ hai", "#7aa2ff")];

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
      select("kind", "Kiểu", "snow", [["snow", "Tuyết"], ["rain", "Mưa"], ["petals", "Hoa anh đào"], ["fireflies", "Đom đóm"]]),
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
    select("overlay", "Lớp phủ", "none", [["none", "Không"], ["rain", "Mưa"], ["snow", "Tuyết"], ["petals", "Hoa anh đào"], ["fireflies", "Đom đóm"]]),
    range("overlayCount", "Mật độ lớp phủ", 80, 10, 400, 10),
  ];

  const WIDGETS = {
    music: { name: "Trình phát nhạc", props: [
      select("layout", "Bố cục", "classic", [["classic", "Cổ điển"], ["card", "Thẻ kính"], ["pill", "Gọn một dòng"], ["vinyl", "Đĩa than"], ["minimal", "Tối giản"]]),
      font(), color("color", "Màu chữ", "#ffffff"), ...accent, range("width", "Độ rộng", 520, 260, 1000, 10, "px"),
      toggle("controls", "Nút điều khiển", true), toggle("progress", "Thanh tiến trình", true),
      toggle("hideIdle", "Ẩn khi không có nhạc", false)] },
    clock: { name: "Đồng hồ", props: [
      select("layout", "Kiểu", "digital", [["digital", "Số ngang"], ["stacked", "Số dọc"], ["analog", "Kim"], ["card", "Thẻ ngày"], ["greeting", "Lời chào"]]),
      font(), color("color", "Màu", "#ffffff"), ...gradient, ...accent, LOCALE, range("size", "Cỡ", 120, 30, 400, 2, "px"),
      range("weight", "Độ đậm", 700, 100, 900, 100), toggle("h24", "24 giờ", true), toggle("seconds", "Hiện giây", false)] },
    date: { name: "Ngày tháng", props: [select("layout", "Kiểu", "classic", [["classic", "Cổ điển"], ["poster", "Poster"], ["line", "Một dòng"]]),
      font(), color("color", "Màu chữ", "#ffffff"), ...gradient, ...accent, LOCALE,
      toggle("time", "Kèm giờ", true), toggle("h24", "24 giờ", false)] },
    weekday: { name: "Thứ trong tuần", props: [font(), color("color", "Màu", "#ffffff"), ...gradient, LOCALE,
      toggle("upper", "Viết hoa", true), toggle("vertical", "Xếp dọc", false),
      range("size", "Cỡ chữ", 44, 16, 240, 1, "px"), range("spacing", "Giãn chữ", 0.45, 0, 1.5, 0.05, "em"),
      range("weight", "Độ đậm", 500, 100, 900, 100)] },
    text: { name: "Chữ / trích dẫn", props: [
      text("text", "Nội dung (mỗi khối cách nhau một dòng trống sẽ luân phiên)", "“If you want to shine like a sun, first burn like a sun.”\n— A.P.J. Abdul Kalam —", true),
      font("Space Grotesk Variable"), color("color", "Màu", "#d0d0d0"), range("size", "Cỡ chữ", 17, 10, 160, 1, "px"),
      range("weight", "Độ đậm", 400, 100, 900, 100), toggle("italic", "Nghiêng", false),
      select("align", "Căn lề", "left", [["left", "Trái"], ["center", "Giữa"], ["right", "Phải"]]),
      range("rotate", "Luân phiên sau", 60, 5, 3600, 5, "s")] },
    visualizer: { name: "Visualizer", props: [
      select("layout", "Kiểu", "bars", [["bars", "Cột"], ["mirror", "Cột đối xứng"], ["reflect", "Cột phản chiếu"], ["wave", "Sóng"], ["soft", "Sóng mềm"], ["bubbles", "Bong bóng"], ["circle", "Vòng tròn"]]),
      color("color", "Màu 1", "#ffffff"), ...accent, range("width", "Rộng", 600, 100, 1900, 10, "px"),
      range("height", "Cao", 160, 40, 900, 10, "px"), range("bars", "Số cột", 48, 8, 96, 1), range("gain", "Độ nhạy", 1, 0.2, 3, 0.05, "×")] },
    system: { name: "Hệ thống", props: [font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent,
      range("width", "Độ rộng", 260, 160, 600, 10, "px"), toggle("cpu", "CPU", true), toggle("ram", "RAM", true), toggle("net", "Mạng", true)] },
    weather: { name: "Thời tiết", props: [select("layout", "Kiểu", "compact", [["compact", "Gọn"], ["card", "Thẻ 5 ngày"]]),
      text("city", "Thành phố", ""), font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent, LOCALE,
      range("size", "Cỡ chữ", 16, 10, 40, 1, "px")] },
    todo: { name: "Việc cần làm", props: [text("title", "Tiêu đề", "Hôm nay"),
      text("items", "Mỗi dòng một việc, [x] là đã xong", "Uống đủ nước\nHọc 30 phút\n[x] Dọn bàn", true),
      font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent,
      range("size", "Cỡ chữ", 17, 10, 40, 1, "px"), range("width", "Độ rộng", 280, 140, 800, 10, "px")] },
    calendar: { name: "Lịch tháng", props: [select("titleFont", "Phông tiêu đề", "", [["", "Như nội dung"], ...FONTS]), font("Space Grotesk Variable"), color("color", "Màu chữ", "#ffffff"), ...accent, LOCALE,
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
    text("ignore", "Bỏ qua nhạc nếu tên có chứa (cách nhau bằng dấu phẩy)", "TikTok, Facebook, Instagram"),
    range("idle", "Ẩn bài đã tạm dừng quá (0 = không ẩn)", 5, 0, 60, 1, " phút"),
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

  // Ready-made looks shown in the widget gallery.
  const look = (group, name, type, props) => ({ group, name, type, props });
  const STYLES = [
    look("Đồng hồ", "Số đậm", "clock", {}),
    look("Đồng hồ", "Xếp dọc", "clock", { layout: "stacked", font: "Anton", weight: 400, size: 150 }),
    look("Đồng hồ", "Viết tay", "clock", { font: "Kaushan Script", weight: 400, size: 150 }),
    look("Đồng hồ", "Lời chào", "clock", { layout: "greeting", locale: "vi", font: "Kaushan Script", weight: 400, size: 110 }),
    look("Đồng hồ", "Thẻ ngày", "clock", { layout: "card", locale: "vi", size: 76, accent: "#4d9fff", panel: 40 }),
    look("Đồng hồ", "Chuyển màu", "clock", { font: "Montserrat Variable", weight: 200, size: 150, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
    look("Đồng hồ", "Kim", "clock", { layout: "analog", seconds: true }),
    look("Đồng hồ", "Kỹ thuật số", "clock", { font: "Orbitron Variable", seconds: true, size: 90, color: "#7df9ff" }),
    look("Ngày tháng", "Cổ điển", "date", {}),
    look("Ngày tháng", "Poster đen", "date", { layout: "poster", font: "Montserrat Variable", accent: "#0c0c10" }),
    look("Ngày tháng", "Poster đỏ", "date", { layout: "poster" }),
    look("Ngày tháng", "Một dòng", "date", { layout: "line", font: "Be Vietnam Pro", locale: "vi", time: false }),
    look("Ngày tháng", "Thứ giãn chữ", "weekday", {}),
    look("Ngày tháng", "Thứ viết tay", "weekday", { font: "Great Vibes", upper: false, spacing: 0, size: 110, weight: 400 }),
    look("Ngày tháng", "Thứ xếp dọc", "weekday", { vertical: true, size: 30, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
    look("Ngày tháng", "Lịch tháng", "calendar", { titleFont: "Great Vibes", accent: "#e8b923" }),
    look("Ngày tháng", "Lịch thẻ kính", "calendar", { locale: "vi", panel: 45, accent: "#4d9fff" }),
    look("Âm nhạc", "Cổ điển", "music", {}),
    look("Âm nhạc", "Thẻ kính", "music", { layout: "card", coverAccent: true, width: 460 }),
    look("Âm nhạc", "Gọn một dòng", "music", { layout: "pill", width: 460, coverAccent: true }),
    look("Âm nhạc", "Đĩa than", "music", { layout: "vinyl", width: 380 }),
    look("Âm nhạc", "Sóng cột", "visualizer", {}),
    look("Âm nhạc", "Phản chiếu", "visualizer", { layout: "reflect", accent: "#ffffff", bars: 40 }),
    look("Âm nhạc", "Sóng thoại", "visualizer", { layout: "mirror", color: "#8cc4ff", accent: "#4d9fff", bars: 36, height: 120 }),
    look("Âm nhạc", "Sóng mềm", "visualizer", { layout: "soft", color: "#ffb3c7", accent: "#7d7dff" }),
    look("Âm nhạc", "Bong bóng", "visualizer", { layout: "bubbles", accent: "#ffffff", bars: 28, height: 200 }),
    look("Âm nhạc", "Vòng tròn", "visualizer", { layout: "circle", width: 420, height: 420, bars: 80 }),
    look("Tiện ích", "Thời tiết gọn", "weather", {}),
    look("Tiện ích", "Thời tiết 5 ngày", "weather", { layout: "card", panel: 45, locale: "vi", accent: "#ffc04d" }),
    look("Tiện ích", "Việc cần làm", "todo", { panel: 45, accent: "#5fd39a" }),
    look("Tiện ích", "Hệ thống", "system", {}),
    look("Tiện ích", "Trích dẫn", "text", { align: "center" }),
    look("Tiện ích", "Chữ viết tay", "text", { text: "stay a little longer", font: "Great Vibes", size: 90, color: "#ffffff" }),
    look("Tiện ích", "Ảnh / logo", "image", {}),
  ];

  // Widget arrangements that leave the wallpaper alone.
  const put = (type, x, y, props) => makeWidget(type, { x, y }, props);
  const LAYOUTS = [
    { name: "Tạp chí", widgets: [
      put("weekday", 50, 17, { font: "Great Vibes", upper: false, spacing: 0, size: 150, weight: 400 }), put("clock", 50, 31, { font: "Anton", weight: 400, size: 110 }),
      put("date", 87, 25, { layout: "poster" }), put("visualizer", 17, 50, { layout: "soft", color: "#ffb3c7", accent: "#7d7dff" }),
      put("calendar", 13, 80, { titleFont: "Great Vibes", accent: "#e8b923" }), put("music", 83, 88, { layout: "pill", width: 460 })] },
    { name: "Kính xanh", widgets: [
      put("clock", 14, 17, { layout: "card", locale: "vi", size: 76, accent: "#4d9fff", panel: 40 }), put("system", 11.5, 43, { accent: "#4d9fff", panel: 40, width: 330 }),
      put("calendar", 89, 20, { locale: "vi", accent: "#4d9fff", panel: 40 }), put("todo", 89, 52, { accent: "#4d9fff", panel: 40 }),
      put("music", 50, 90, { layout: "card", accent: "#4d9fff", width: 480 })] },
    { name: "Lời chào", widgets: [
      put("clock", 50, 38, { layout: "greeting", locale: "vi", font: "Kaushan Script", weight: 400, size: 190 }),
      put("visualizer", 50, 93, { layout: "bars", color: "#ffffff", accent: "#ffffff", width: 900, height: 90, bars: 72 })] },
    { name: "Bạc hà", widgets: [
      put("weekday", 5, 27, { vertical: true, size: 40, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
      put("clock", 21, 20, { weight: 200, size: 150, gradient: true, color: "#a7f08c", color2: "#2fa8a0" }),
      put("date", 18, 31, { layout: "line", time: false, color: "#a7f08c" }),
      put("music", 50, 91, { layout: "minimal", accent: "#5fd39a" })] },
    { name: "Góc nhạc", widgets: [
      put("music", 16, 68, { layout: "vinyl", coverAccent: true, width: 400 }), put("visualizer", 64, 90, { layout: "reflect", coverAccent: true, width: 1100, height: 170, bars: 72 }),
      put("clock", 90, 12, { layout: "stacked", font: "Anton", weight: 400, size: 110, coverAccent: true })] },
    { name: "Tối giản", widgets: [put("clock", 50, 45, { weight: 200, size: 170 }), put("date", 50, 57, { layout: "line", time: false })] },
    { name: "Cột trái", widgets: [
      put("clock", 9.5, 23, { layout: "stacked", font: "Anton", weight: 400, size: 170 }), put("date", 14, 45, { layout: "line", time: false, locale: "vi", font: "Be Vietnam Pro" }),
      put("todo", 13, 62, { panel: 40 }), put("music", 16.5, 90, { layout: "pill", width: 480 })] },
    { name: "Poster giữa", widgets: [
      { ...put("date", 51, 36, { layout: "poster" }), scale: 1.7 }, put("music", 50, 90, { layout: "minimal" })] },
    { name: "Bảng điều khiển", widgets: [
      put("clock", 50, 14, { font: "Orbitron Variable", size: 110, seconds: true, color: "#7df9ff" }), put("system", 90, 14, { accent: "#ff2fa0", panel: 45 }),
      put("music", 14.5, 87, { layout: "card", accent: "#ff2fa0", width: 460 }), put("visualizer", 68, 90, { layout: "mirror", color: "#7df9ff", accent: "#ff2fa0", width: 1000, height: 130, bars: 72 })] },
    { name: "Nhật ký", widgets: [
      put("weekday", 16, 14, { font: "Dancing Script Variable", upper: false, spacing: 0, size: 100, weight: 600, locale: "vi" }), put("clock", 16, 25, { weight: 300, size: 80 }),
      put("text", 16, 35, { text: "Chậm lại một chút,\nhôm nay vẫn còn dài.", align: "center", font: "Be Vietnam Pro", size: 18 }),
      put("calendar", 88, 20, { titleFont: "Dancing Script Variable", locale: "vi", accent: "#f0a7b8" }), put("music", 84, 90, { layout: "pill", width: 460, accent: "#f0a7b8" })] },
    { name: "Sân khấu", widgets: [
      put("visualizer", 50, 45, { layout: "circle", width: 600, height: 600, bars: 96, coverAccent: true }), put("clock", 50, 43, { size: 92 }),
      { ...put("date", 50, 49.5, { layout: "line", time: false }), scale: 0.65 }, put("music", 50, 90, { layout: "minimal", coverAccent: true })] },
    { name: "Dải dưới", widgets: [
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
    { name: "Hoa anh đào", wallpaper: wall("gradient", { c1: "#1f1630", c2: "#7a3b5e", c3: "#e59ab0" }, { overlay: "petals", overlayCount: 120 }), widgets: layoutWidgets("Nhật ký") },
    { name: "Sóng đêm", wallpaper: wall("waves", { c1: "#4da3ff", c2: "#1b2a6b" }), widgets: layoutWidgets("Dải dưới") },
    { name: "Xuyên không", wallpaper: wall("starfield"), widgets: layoutWidgets("Sân khấu", "#ffffff", "#7d7dff") },
    { name: "Mưa đêm", wallpaper: wall("snow", { kind: "rain", bg: "#070b14", bg2: "#1d2c42", count: 420 }), widgets: layoutWidgets("Cột trái", "#ffffff", "#6db8ff") },
    { name: "Mạng lưới", wallpaper: wall("particles", { c2: "#ff2fa0", c1: "#7df9ff" }), widgets: layoutWidgets("Bảng điều khiển") },
    { name: "Phổ nhạc", wallpaper: wall("spectrum", { height: 45 }), widgets: layoutWidgets("Poster giữa").slice(0, 1).concat(put("music", 50, 72, { layout: "card" })) },
  );
  const PALETTES = [["Trắng", "#ffffff", "#ffffff"], ["Đỏ", "#ffffff", "#cf2037"], ["Biển", "#e6f2ff", "#4d9fff"], ["Hoàng hôn", "#fff0e6", "#ff7a59"],
    ["Ngân hà", "#f0eaff", "#9b7bff"], ["Bạc hà", "#e9fff4", "#3ecf8e"], ["Vàng kim", "#fff8e1", "#e8b923"], ["Mực đen", "#0c0c10", "#0c0c10"]]
    .map(([name, color, accent]) => ({ name, color, accent }));

  return { layoutWidgets, STYLES, LAYOUTS, PALETTES, toggleTodo, WALLPAPERS, WIDGETS, EFFECTS, LAYOUT, SETTINGS, PRESETS, FONTS, cleanConfig, cleanPreset, cleanProps, makeWidget, newId };
});
