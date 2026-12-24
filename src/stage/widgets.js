// Widget renderers. Each gets (el, p, ctx) and returns handlers for the live data it needs:
// { second(date), music(state, cover), audio(levels), system(data) }.
(function () {
  const h = (tag, cls, ...kids) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.append(...kids);
    return el;
  };
  const SVG = "http://www.w3.org/2000/svg";
  function icon(d, solid) {
    const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    path.setAttribute("d", d);
    if (solid) svg.classList.add("solid");
    svg.append(path);
    return svg;
  }
  const PLAY = "M7 4v16l13-8z", PAUSE = "M6 4h4v16H6zM14 4h4v16h-4z";
  const set = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const pad = (n) => String(n).padStart(2, "0");
  const mmss = (s) => {
    s = Math.max(0, Math.floor(s));
    const m = Math.floor(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}:${pad(m % 60)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
  };
  const LANG = { en: "en-US", vi: "vi-VN" };
  const fmt = (d, locale, o) => d.toLocaleDateString(LANG[locale], o);
  const time = (d, h24, secs) => {
    const hour = h24 ? pad(d.getHours()) : String(d.getHours() % 12 || 12);
    return `${hour}:${pad(d.getMinutes())}${secs ? ":" + pad(d.getSeconds()) : ""}`;
  };

  function music(el, p, ctx) {
    el.classList.add("music", `music-${p.layout}`);
    el.style.width = `${p.width}px`;
    const art = h("div", "art"), now = h("div", "now", "NOW PLAYING"), title = h("div", "title"), artist = h("div", "artist");
    const fill = h("i"), bar = h("div", "bar", fill), t0 = h("span"), t1 = h("span"), times = h("div", "times", t0, t1);
    const button = (action, svg, label) => {
      const b = h("button", action, svg);
      b.title = label;
      b.setAttribute("aria-label", label);
      b.onclick = () => ctx.control(action);
      return b;
    };
    const play = button("play-pause", icon(PLAY, true), "Phát / tạm dừng");
    const controls = h("div", "controls", button("previous", icon("M5 5v14M19 5l-9 7 9 7z"), "Bài trước"), play,
      button("next", icon("M19 5v14M5 5l9 7-9 7z"), "Bài sau"));
    const info = h("div", "info", now, title, artist);
    if (p.progress) info.append(bar, times);
    if (p.controls) info.append(controls);
    el.append(...(p.layout === "minimal" ? [] : [art]), info);
    let state = null, at = 0;
    const position = () => (state ? Math.min(state.length || Infinity, state.position + (state.status === "Playing" ? (performance.now() - at) / 1000 : 0)) : 0);
    bar.onclick = (e) => {
      if (!state || !state.length) return;
      const r = bar.getBoundingClientRect();
      ctx.control("seek", ((e.clientX - r.left) / r.width) * state.length);
    };
    const tick = () => {
      const pos = position(), len = (state && state.length) || 0;
      fill.style.width = `${len ? (pos / len) * 100 : 0}%`;
      set(t0, state ? mmss(pos) : "0:00");
      set(t1, len ? mmss(len) : "");
    };
    return {
      music(next, cover) {
        state = next;
        at = performance.now();
        const playing = Boolean(state && state.status === "Playing");
        el.classList.toggle("playing", playing);
        el.classList.toggle("idle", !state);
        el.style.display = !state && p.hideIdle && !ctx.preview ? "none" : "";
        set(title, state ? state.title || "Không có tiêu đề" : "Chưa phát nhạc");
        set(artist, state ? state.artist : "Mở một bài để bắt đầu");
        art.style.backgroundImage = cover ? `url("${cover.src}")` : "";
        play.querySelector("path").setAttribute("d", playing ? PAUSE : PLAY);
        tick();
      },
      second: tick,
    };
  }

  function clock(el, p) {
    el.classList.add("clock", `clock-${p.layout}`);
    el.style.fontSize = `${p.size}px`;
    el.style.fontWeight = p.weight;
    if (p.layout === "analog") {
      const face = h("div", "face"), hands = ["hour", "minute", "second"].map((n) => h("b", n));
      for (let i = 0; i < 12; i++) { const tick = h("u"); tick.style.transform = `rotate(${i * 30}deg)`; face.append(tick); }
      if (!p.seconds) hands.pop();
      face.append(...hands);
      el.append(face);
      return { second(d) {
        const s = d.getSeconds(), m = d.getMinutes() + s / 60;
        [((d.getHours() % 12) + m / 60) * 30, m * 6, s * 6].forEach((deg, i) => { if (hands[i]) hands[i].style.transform = `rotate(${deg}deg)`; });
      } };
    }
    const a = h("div"), b = h("div", "accent"), c = h("div", "small");
    if (p.layout === "stacked") el.append(a, b, ...(p.seconds ? [c] : []));
    else el.append(a);
    return { second(d) {
      if (p.layout !== "stacked") return set(a, time(d, p.h24, p.seconds));
      const [hour, min] = time(d, p.h24, false).split(":");
      set(a, hour.padStart(2, "0")); set(b, min); set(c, pad(d.getSeconds()));
    } };
  }

  function date(el, p) {
    el.classList.add("date");
    const day = h("span", "day accent"), month = h("span", "month"), week = h("span", "week"), clockEl = h("b");
    el.append(h("div", "", day, month), h("div", "line", week, clockEl));
    return { second(d) {
      set(day, pad(d.getDate()));
      set(month, fmt(d, p.locale, { month: "long" }));
      set(week, fmt(d, p.locale, { weekday: "long" }));
      set(clockEl, p.time ? ` · ${time(d, p.h24)}${p.h24 ? "" : d.getHours() < 12 ? " AM" : " PM"}` : "");
    } };
  }
  function weekday(el, p) {
    el.classList.add("weekday");
    Object.assign(el.style, { fontSize: `${p.size}px`, letterSpacing: `${p.spacing}em`, marginRight: `${-p.spacing}em`, fontWeight: p.weight });
    const label = h("div");
    el.append(label);
    return { second: (d) => set(label, fmt(d, p.locale, { weekday: "long" }).toUpperCase()) };
  }
  function text(el, p) {
    el.classList.add("text");
    Object.assign(el.style, { fontSize: `${p.size}px`, fontWeight: p.weight, fontStyle: p.italic ? "italic" : "", textAlign: p.align });
    const parts = p.text.split(/\n\s*\n/).filter((s) => s.trim()), body = h("div");
    el.append(body);
    return { second: (d) => set(body, parts.length ? parts[Math.floor(d / 1000 / p.rotate) % parts.length] : "…") };
  }

  function visualizer(el, p, ctx) {
    const canvas = h("canvas"), g = canvas.getContext("2d"), w = p.width, hh = p.height;
    canvas.width = w; canvas.height = hh;
    canvas.style.cssText = `width:${w}px;height:${hh}px;display:block`;
    el.append(canvas);
    const accent = () => getComputedStyle(el).getPropertyValue("--accent").trim() || p.accent;
    const audio = (levels) => {
      const n = p.bars;
      const v = Array.from({ length: n }, (_, i) => {
        const at = (i / Math.max(1, n - 1)) * (levels.length - 1), lo = Math.floor(at);
        return Math.min(1, (levels[lo] + ((levels[lo + 1] ?? levels[lo]) - levels[lo]) * (at - lo)) * p.gain);
      });
      g.clearRect(0, 0, w, hh);
      const paint = g.createLinearGradient(0, hh, p.layout === "circle" ? w : 0, 0);
      paint.addColorStop(0, accent()); paint.addColorStop(1, p.color);
      g.fillStyle = g.strokeStyle = paint;
      const step = w / n, bw = Math.max(1, step * 0.62);
      if (p.layout === "wave") {
        g.lineWidth = 3; g.lineJoin = "round"; g.beginPath();
        v.forEach((x, i) => g.lineTo((i / (n - 1)) * w, hh / 2 + (i % 2 ? 1 : -1) * x * (hh / 2 - 3)));
        g.stroke();
      } else if (p.layout === "circle") {
        const r = (Math.min(w, hh) / 2) * 0.62, len = (Math.min(w, hh) / 2) * 0.36;
        g.lineWidth = Math.max(1.5, ((Math.PI * 2 * r) / n) * 0.5); g.lineCap = "round";
        for (let i = 0; i < n; i++) {
          // Mirrored halves so the loudest bass sits at the bottom without a seam.
          const x = v[Math.round(Math.abs(1 - (2 * i) / n) * (n - 1))], a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const c = Math.cos(a), s = Math.sin(a), end = r + 2 + x * len;
          g.beginPath(); g.moveTo(w / 2 + c * r, hh / 2 + s * r); g.lineTo(w / 2 + c * end, hh / 2 + s * end); g.stroke();
        }
      } else v.forEach((x, i) => {
        const bar = Math.max(3, x * hh), y = p.layout === "mirror" ? (hh - bar) / 2 : hh - bar;
        g.beginPath(); g.roundRect(i * step + (step - bw) / 2, y, bw, bar, Math.min(bw / 2, 6)); g.fill();
      });
    };
    return { audio };
  }

  function system(el, p) {
    el.classList.add("system");
    el.style.width = `${p.width}px`;
    const row = (label) => {
      const value = h("span", "", "–"), fill = h("i");
      el.append(h("div", "row", h("span", "", label), value), h("div", "bar", fill));
      return (txt, part) => { set(value, txt); fill.style.width = `${part * 100}%`; };
    };
    const cpu = p.cpu && row("CPU"), ram = p.ram && row("RAM"), netEl = p.net && h("span", "", "–");
    if (netEl) el.append(h("div", "row", h("span", "", "Mạng"), netEl));
    if (!cpu && !ram && !netEl) el.append("Bật ít nhất một chỉ số");
    const rate = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB/s` : `${Math.round(b / 1e3)} KB/s`);
    return { system(s) {
      if (cpu) cpu(`${Math.round(s.cpu * 100)}%`, s.cpu);
      if (ram && s.mem.total) ram(`${(s.mem.used / 2 ** 30).toFixed(1)} / ${(s.mem.total / 2 ** 30).toFixed(0)} GB`, s.mem.used / s.mem.total);
      if (netEl) set(netEl, `↓ ${rate(s.down)}  ↑ ${rate(s.up)}`);
    } };
  }

  function calendar(el, p) {
    el.classList.add("calendar");
    el.style.fontSize = `${p.size}px`;
    let shown = "";
    return { second(d) {
      if (shown === d.toDateString()) return;
      shown = d.toDateString();
      const y = d.getFullYear(), m = d.getMonth(), grid = h("div", "grid");
      for (let i = 0; i < 7; i++) grid.append(h("em", "", p.locale === "vi" ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"][i] : fmt(new Date(2024, 0, 1 + i), "en", { weekday: "short" })));
      const lead = (new Date(y, m, 1).getDay() + 6) % 7;
      for (let i = 0; i < lead; i++) grid.append(h("span"));
      for (let i = 1, n = new Date(y, m + 1, 0).getDate(); i <= n; i++) grid.append(h("span", i === d.getDate() ? "today" : "", String(i)));
      el.replaceChildren(h("strong", "", fmt(d, p.locale, { month: "long", year: "numeric" })), grid);
    } };
  }
  function image(el, p) {
    if (!p.src) { el.append(h("div", "empty", "Chọn tệp ảnh")); return {}; }
    const img = h("img");
    img.src = Util.fileUrl(p.src);
    img.draggable = false;
    img.style.cssText = `display:block;width:${p.width}px;border-radius:${p.radius}px`;
    el.append(img);
    return {};
  }
  window.Widgets = { music, clock, date, weekday, text, visualizer, system, calendar, image };
})();
