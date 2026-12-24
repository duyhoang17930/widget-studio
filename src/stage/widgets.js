// Widget renderers. Each gets (el, p, ctx) and returns handlers for the live data it needs:
// { second(date), music(state, cover), audio(levels), system(data) }.
(function () {
  const { tr } = window.I18n;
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
    const play = button("play-pause", icon(PLAY, true), tr("Play / pause"));
    const controls = h("div", "controls", button("previous", icon("M5 5v14M19 5l-9 7 9 7z"), tr("Previous")), play,
      button("next", icon("M19 5v14M5 5l9 7-9 7z"), tr("Next")));
    const info = h("div", "info", now, title, artist);
    if (p.progress) info.append(bar, times);
    if (p.controls && p.layout !== "pill") info.append(controls);
    el.append(...(p.layout === "minimal" ? [] : [art]), info, ...(p.layout === "pill" && p.controls ? [controls] : []));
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
        set(title, state ? state.title || tr("No title") : tr("Nothing playing"));
        set(artist, state ? state.artist : tr("Play a song to start"));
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
    if (p.layout === "card" || p.layout === "greeting") {
      const vi = p.locale === "vi", top = h("div", "top"), right = h("div", "top"), big = h("div", "ink"), foot = h("div", "foot"), fill = h("i"), left = h("span"), day = h("span");
      const card = p.layout === "card";
      el.append(h("div", "head", top, ...(card ? [right] : [])), big, foot, ...(card ? [h("div", "bar", fill), h("div", "head foot", left, day)] : []));
      return { second(d) {
        set(big, time(d, p.h24, p.seconds));
        const start = new Date(d.getFullYear(), 0, 1), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 864e5) + 1;
        const hour = d.getHours(), part = (hour * 60 + d.getMinutes()) / 1440;
        if (!card) {
          set(top, fmt(d, p.locale, { weekday: "long", day: "numeric", month: "long" }));
          const slot = hour < 5 || hour >= 22 ? 4 : hour < 11 ? 0 : hour < 13 ? 1 : hour < 18 ? 2 : 3;
          return set(foot, (vi ? ["Chào buổi sáng", "Chào buổi trưa", "Chào buổi chiều", "Chào buổi tối", "Khuya rồi, nghỉ thôi"]
            : ["Good morning", hour < 12 ? "Good morning" : "Good afternoon", "Good afternoon", "Good evening", "Time to rest"])[slot]);
        }
        set(top, fmt(d, p.locale, { weekday: "long" }));
        set(right, String(d.getFullYear()));
        set(foot, fmt(d, p.locale, { day: "numeric", month: "long" }));
        set(left, vi ? `Ngày thứ ${n} trong năm` : `Day ${n} of the year`);
        set(day, `${vi ? "Hôm nay" : "Today"} ${Math.round(part * 100)}%`);
        fill.style.width = `${part * 100}%`;
      } };
    }
    const a = h("div", "ink"), b = h("div", "accent"), c = h("div", "small");
    if (p.layout === "stacked") el.append(a, b, ...(p.seconds ? [c] : []));
    else el.append(a);
    return { second(d) {
      if (p.layout !== "stacked") return set(a, time(d, p.h24, p.seconds));
      const [hour, min] = time(d, p.h24, false).split(":");
      set(a, hour.padStart(2, "0")); set(b, min); set(c, pad(d.getSeconds()));
    } };
  }

  function date(el, p) {
    el.classList.add("date", `date-${p.layout}`);
    if (p.layout === "line") {
      const line = h("div", "ink");
      el.append(line);
      return { second: (d) => set(line, fmt(d, p.locale, { weekday: "long", day: "numeric", month: "long" }) + (p.time ? ` · ${time(d, p.h24)}` : "")) };
    }
    const day = h("span", "day accent"), month = h("span", "month ink"), week = h("span", "week"), clockEl = h("b");
    el.append(h("div", "", day, month), h("div", "line", week, clockEl));
    return { second(d) {
      set(day, pad(d.getDate()));
      set(month, fmt(d, p.locale, { month: "long" }));
      set(week, fmt(d, p.locale, { weekday: "long" }));
      set(clockEl, p.time ? `${p.layout === "poster" ? "" : " · "}${time(d, p.h24)}${p.h24 ? "" : d.getHours() < 12 ? " AM" : " PM"}` : "");
    } };
  }
  function weekday(el, p) {
    el.classList.add("weekday");
    Object.assign(el.style, { fontSize: `${p.size}px`, letterSpacing: `${p.spacing}em`, marginRight: `${-p.spacing}em`, fontWeight: p.weight });
    const label = h("div", p.vertical ? "ink vertical" : "ink");
    el.append(label);
    return { second(d) { const name = fmt(d, p.locale, { weekday: "long" }); set(label, p.upper ? name.toUpperCase() : name); } };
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
      } else if (p.layout === "soft") {
        // A few averaged points joined by curves, so the line flows instead of flickering.
        const points = 9, y = (i) => {
          const from = Math.floor((i / points) * n), to = Math.max(from + 1, Math.floor(((i + 1) / points) * n));
          return hh - 4 - (v.slice(from, to).reduce((a, b) => a + b, 0) / (to - from)) * (hh - 8);
        };
        const xs = (i) => (i / (points - 1)) * w;
        g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(xs(0), y(0));
        for (let i = 1; i < points; i++) { const m = (xs(i - 1) + xs(i)) / 2; g.bezierCurveTo(m, y(i - 1), m, y(i), xs(i), y(i)); }
        g.stroke();
      } else if (p.layout === "bubbles") {
        g.lineWidth = 2;
        v.forEach((x, i) => {
          const r = 2 + x * Math.min(step * 0.95, hh / 5);
          g.beginPath(); g.arc((i + 0.5) * step, hh - r - 2 - x * (hh * 0.55) * Math.sin(((i + 0.5) / n) * Math.PI), r, 0, 6.29); g.stroke();
        });
      } else if (p.layout === "reflect") {
        const base = hh * 0.7;
        v.forEach((x, i) => {
          const left = i * step + (step - bw) / 2, bar = Math.max(2, x * base);
          g.globalAlpha = 1; g.fillRect(left, base - bar, bw, bar);
          g.globalAlpha = 0.28; g.fillRect(left, base + 3, bw, bar * 0.4);
        });
        g.globalAlpha = 1;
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
    if (netEl) el.append(h("div", "row", h("span", "", tr("Network")), netEl));
    if (!cpu && !ram && !netEl) el.append(tr("Turn on at least one reading"));
    const rate = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB/s` : `${Math.round(b / 1e3)} KB/s`);
    return { system(s) {
      if (cpu) cpu(`${Math.round(s.cpu * 100)}%`, s.cpu);
      if (ram && s.mem.total) ram(`${(s.mem.used / 2 ** 30).toFixed(1)} / ${(s.mem.total / 2 ** 30).toFixed(0)} GB`, s.mem.used / s.mem.total);
      if (netEl) set(netEl, `↓ ${rate(s.down)}  ↑ ${rate(s.up)}`);
    } };
  }

  const SKY = {
    sun: '<circle cx="32" cy="32" r="13" fill="url(#ws-sun)"/><path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M49 15l-4 4M19 45l-4 4" stroke="#ffc04d" stroke-width="3.5" stroke-linecap="round"/>',
    moon: '<path d="M42 40A19 19 0 1 1 28 13a15 15 0 0 0 14 27z" fill="#ffe3a0"/>',
    cloud: '<path d="M18 49a11 11 0 0 1-1-22 16 16 0 0 1 30-2 12 12 0 0 1 1 24z" fill="url(#ws-cloud)"/>',
    small: '<g transform="translate(20 -2) scale(.62)"><circle cx="32" cy="32" r="16" fill="url(#ws-sun)"/></g>',
    drops: '<path d="M22 53l-3 7M33 53l-3 7M44 53l-3 7" stroke="#6db8ff" stroke-width="3.5" stroke-linecap="round"/>',
    flakes: '<g fill="#fff"><circle cx="21" cy="57" r="2.6"/><circle cx="32" cy="60" r="2.6"/><circle cx="43" cy="57" r="2.6"/></g>',
    bolt: '<path d="M34 44l-8 11h6l-3 9 10-13h-6l4-7z" fill="#ffd34d"/>',
    fog: '<path d="M12 55h40M18 61h28" stroke="#cfd6e4" stroke-width="3.5" stroke-linecap="round"/>',
  };
  const DEFS = '<defs><linearGradient id="ws-sun" x2="0" y2="1"><stop stop-color="#ffdf6b"/><stop offset="1" stop-color="#ff9d3c"/></linearGradient><linearGradient id="ws-cloud" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a9b6cf"/></linearGradient></defs>';
  function sky(kind, night) {
    const parts = { clear: [night ? "moon" : "sun"], partly: ["small", "cloud"], cloudy: ["cloud"], fog: ["cloud", "fog"], rain: ["cloud", "drops"], snow: ["cloud", "flakes"], storm: ["cloud", "bolt"] }[kind];
    const box = h("div", "sky");
    box.innerHTML = `<svg viewBox="0 0 64 66">${DEFS}${parts.map((k) => SKY[k]).join("")}</svg>`; // constants only
    return box;
  }
  const SKY_NAMES = { clear: ["Clear", "Trời quang"], partly: ["Partly cloudy", "Ít mây"], cloudy: ["Cloudy", "Nhiều mây"], fog: ["Fog", "Sương mù"],
    rain: ["Rain", "Có mưa"], snow: ["Snow", "Có tuyết"], storm: ["Thunderstorm", "Dông"] };
  function weather(el, p, ctx) {
    el.classList.add("weather", `weather-${p.layout}`);
    el.style.fontSize = `${p.size}px`;
    const vi = p.locale === "vi", deg = (n) => `${Math.round(n)}°`;
    const note = (t) => el.replaceChildren(h("div", "empty", t));
    const show = (w) => {
      if (!w || w.error) note(w ? tr(w.error, w.city) : tr("Enter a city to see the weather"));
      else {
        const main = h("div", "main", sky(w.kind, w.night), h("div", "", h("div", "temp", deg(w.temp)),
          h("div", "", `${SKY_NAMES[w.kind][vi ? 1 : 0]} · ${w.city}`),
          h("div", "dim", `${vi ? "Cảm giác" : "Feels"} ${deg(w.feels)}   ${w.humidity}%   ${Math.round(w.wind)} km/h`)));
        const days = h("div", "days", ...w.days.map((d) => h("div", "", h("div", "dim", fmt(new Date(`${d.date}T12:00`), p.locale, { weekday: "short" })), sky(d.kind), h("div", "", deg(d.max)), h("div", "dim", deg(d.min)))));
        el.replaceChildren(main, ...(p.layout === "card" ? [days] : []));
      }
      ctx.changed();
    };
    let at = 0, dead = false;
    const load = () => { at = Date.now(); ctx.weather(p.city).then((w) => { if (!dead) show(w); }); };
    if (p.city.trim() || !ctx.preview) note(tr("Loading weather…")); else note(tr("Enter a city in the right column"));
    // Waits a moment, so typing a name does not look up every half-written word.
    const timer = setTimeout(load, 700);
    return { second() { if (at && Date.now() - at > 15 * 60000) load(); }, destroy() { dead = true; clearTimeout(timer); } };
  }

  function todo(el, p, ctx) {
    el.classList.add("todo");
    Object.assign(el.style, { width: `${p.width}px`, fontSize: `${p.size}px` });
    const items = p.items.split("\n").filter((s) => s.trim());
    const done = (s) => /^\s*\[x\]/i.test(s);
    el.append(h("div", "head", h("strong", "", p.title), h("span", "dim", `${items.filter(done).length}/${items.length}`)));
    items.forEach((s, i) => {
      const row = h("button", done(s) ? "done" : "", h("u"), h("span", "", s.replace(/^\s*\[x\]\s*/i, "")));
      row.setAttribute("aria-pressed", done(s));
      row.onclick = () => ctx.todo(i);
      el.append(row);
    });
    return {};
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
      const title = h("strong", "", fmt(d, p.locale, p.titleFont ? { month: "long" } : { month: "long", year: "numeric" }));
      if (p.titleFont) Object.assign(title.style, { fontFamily: `"${p.titleFont}"`, fontSize: "2.6em", fontWeight: 400, lineHeight: 1.1, color: "var(--accent)" });
      el.replaceChildren(title, grid);
    } };
  }
  function image(el, p) {
    if (!p.src) { el.append(h("div", "empty", tr("Choose an image file"))); return {}; }
    const img = h("img");
    img.src = Util.fileUrl(p.src);
    img.draggable = false;
    img.style.cssText = `display:block;width:${p.width}px;border-radius:${p.radius}px`;
    el.append(img);
    return {};
  }
  window.Widgets = { music, clock, date, weekday, text, visualizer, system, weather, todo, calendar, image };
})();
