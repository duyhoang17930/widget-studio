// Wallpaper scenes. Each factory gets (host, ctx) and returns
// { frame(dt), resize(w, h, dpr), changed(), pause(on), music(), destroy() }, all optional.
// Scenes read ctx.p (their settings) on every frame, so sliders apply without a restart.
(function () {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const rgba = (hex, a) => `rgba(${rgb(hex).map((c) => Math.round(c * 255)).join(",")},${a})`;
  const fileUrl = (p) => {
    if (!p) return "";
    const windows = /^([a-z]:)?[\\/]/i.test(p) && (p[1] === ":" || p.startsWith("\\\\"));
    if (!windows) return "file://" + p.split("/").map(encodeURIComponent).join("/");
    const parts = p.replace(/\\/g, "/").split("/").map((s, i) => (i === 0 ? s : encodeURIComponent(s)));
    return (p[1] === ":" ? "file:///" : "file:") + parts.join("/");
  };
  const FITS = { cover: "cover", contain: "contain", fill: "100% 100%" };
  const add = (host, tag, cls) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    host.append(el);
    return el;
  };

  // ---------- WebGL ----------
  const HEAD = `precision highp float;
uniform vec2 res; uniform float t, k, bass, mid; uniform vec3 c1, c2, c3;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float star(vec2 p){ return fract(sin(dot(mod(p,997.),vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v; }
`;
  const TAIL = `
void main(){ vec2 uv=gl_FragCoord.xy/res; vec3 c=scene(uv,(gl_FragCoord.xy-.5*res)/res.y);
  c+=(hash(gl_FragCoord.xy+fract(t))-.5)/200.; gl_FragColor=vec4(c,1.); }`;
  const SHADERS = {
    aurora: `vec3 scene(vec2 uv, vec2 p){ vec3 c=c3; 
      for(int i=0;i<3;i++){ float f=float(i);
        float y=.42+.13*f+.16*(fbm(vec2(p.x*1.3+f*4.,t*.11+f))-.5)+.05*sin(p.x*2.+t*.2+f*2.);
        float d=uv.y-y; float ray=.55+.45*noise(vec2(p.x*16.+f*9.+t*.25,t*.18));
        float band=exp(-max(d,0.)*(4.5-bass*1.6))*smoothstep(-.09,.03,d)*ray;
        c+=mix(c1,c2,clamp(d*2.6+f*.25,0.,1.))*band*k*(.5+bass*.5); }
      vec2 g=floor(gl_FragCoord.xy/2.); float s=step(.9988,star(g)); 
      return c+s*.6*uv.y*(.5+.5*sin(t*1.5+hash(g+3.)*40.)); }`,
    waves: `vec3 scene(vec2 uv, vec2 p){ vec3 c=mix(c3,c2*.45,uv.y*uv.y);
      for(int i=0;i<7;i++){ float f=float(i);
        float y=-.34+f*.09+k*(.09+bass*.07)*sin(p.x*(1.7+f*.22)+t*(.35+f*.05)+f*.9)+k*.05*sin(p.x*3.7-t*.4+f*2.);
        float d=y-p.y; vec3 w=mix(c2,c1,f/6.);
        c=mix(c,w*(.35+.55*exp(-max(d,0.)*5.)),smoothstep(0.,.006,d)*.55);
        c+=w*exp(-abs(d)*90.)*(.25+mid*.6); } return c; }`,
    nebula: `vec3 scene(vec2 uv, vec2 p){ vec2 q=p*1.7+vec2(t*.02,-t*.012);
      vec2 w=vec2(fbm(q+t*.03),fbm(q+vec2(5.2,1.3)-t*.025)); float n=fbm(q+2.2*w);
      vec3 c=c3+c2*smoothstep(.3,.95,n)*.9*k+c1*pow(w.y,2.6)*2.2*n*k*(1.+bass*.9);
      vec2 g=gl_FragCoord.xy/3.; float h=star(floor(g)); float tw=.6+.4*sin(t*2.+h*90.);
      c+=step(.9975,h)*tw*smoothstep(.6,.0,length(fract(g)-.5)); return c; }`,
    synthwave: `vec3 scene(vec2 uv, vec2 p){ float hz=-.1; vec3 c;
      if(p.y>hz){ float h=(p.y-hz)/.6; c=mix(mix(c1,c3,.45),c3*.5,smoothstep(0.,.75,h));
        vec2 s=p-vec2(0.,.13); float r=length(s), R=.24+bass*.018;
        float cut=smoothstep(.0,.012,abs(fract((s.y-t*.01)*17.)-.5)-clamp((.1-s.y)*1.1,0.,.42)*.9);
        vec3 sun=mix(c1,c2,clamp((s.y+R)/(2.*R),0.,1.));
        c=mix(c,sun*1.1,smoothstep(R,R-.004,r)*(s.y>.1?1.:cut)); c+=c1*exp(-max(r-R,0.)*7.)*.35*k;
        c+=step(.998,star(floor(gl_FragCoord.xy/2.)))*h*.7*step(R,r);
      } else { float d=hz-p.y; float z=.12/d; vec2 g=vec2(p.x*z*8.,z*8.+t*1.6); vec2 a=abs(fract(g)-.5);
        vec2 fw=vec2(z*8./res.y,z*z*8./(.12*res.y))*1.5; float l=max(smoothstep(.5-.02-fw.x,.5,a.x),smoothstep(.5-.02-fw.y,.5,a.y));
        float fade=smoothstep(0.,.12,d); c=c3*.22+c1*l*fade*k*(.8+bass*.9)+c1*exp(-d*22.)*.5*k; } return c; }`,
  };
  function shader(source) {
    return (host, ctx) => {
      const canvas = add(host, "canvas", "fill");
      const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: ctx.still });
      if (!gl) { canvas.remove(); host.style.background = ctx.p.c3; return {}; }
      const program = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"], [gl.FRAGMENT_SHADER, HEAD + source + TAIL]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, code);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(program, s);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.bindAttribLocation(program, 0, "a");
      gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
      const u = Object.fromEntries(["res", "t", "k", "bass", "mid", "c1", "c2", "c3"].map((n) => [n, gl.getUniformLocation(program, n)]));
      let t = 20;
      return {
        resize(w, h, dpr) { canvas.width = w * dpr; canvas.height = h * dpr; gl.viewport(0, 0, canvas.width, canvas.height); },
        frame(dt) {
          const p = ctx.p;
          t += dt * p.speed;
          gl.uniform2f(u.res, canvas.width, canvas.height);
          gl.uniform1f(u.t, t);
          gl.uniform1f(u.k, p.intensity);
          gl.uniform1f(u.bass, ctx.level(0, 10) * p.audio);
          gl.uniform1f(u.mid, ctx.level(14, 32) * p.audio);
          for (const c of ["c1", "c2", "c3"]) gl.uniform3fv(u[c], rgb(p[c]));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        destroy() { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); },
      };
    };
  }

  // ---------- 2D canvas ----------
  // draw(g, w, h, dt, p) works in a 1080-high logical space, so the preview matches the desktop.
  function canvas2d(setup) {
    return (host, ctx) => {
      const canvas = add(host, "canvas", "fill"), g = canvas.getContext("2d");
      const draw = setup(ctx);
      let W = 1920;
      return {
        resize(w, h, dpr) {
          canvas.width = Math.max(1, w * dpr);
          canvas.height = Math.max(1, h * dpr);
          W = (1080 * w) / Math.max(1, h);
          g.setTransform(canvas.height / 1080, 0, 0, canvas.height / 1080, 0, 0);
          if (draw.reset) draw.reset();
        },
        frame(dt) { draw(g, W, 1080, dt, ctx.p); },
      };
    };
  }
  const fit = (list, n, make) => { while (list.length < n) list.push(make()); list.length = n; };
  const R = Math.random;

  const particles = canvas2d((ctx) => {
    const dots = [];
    return (g, w, h, dt, p) => {
      fit(dots, p.count, () => { const a = R() * 6.28; return { x: R() * w, y: R() * h, vx: Math.cos(a) * (15 + R() * 35), vy: Math.sin(a) * (15 + R() * 35) }; });
      const beat = ctx.level(0, 10) * p.audio;
      g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
      for (const d of dots) {
        d.x = (d.x + d.vx * dt * p.speed * (1 + beat * 2) + w) % w;
        d.y = (d.y + d.vy * dt * p.speed * (1 + beat * 2) + h) % h;
      }
      g.strokeStyle = p.c2;
      for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
        const dx = dots[i].x - dots[j].x, dy = dots[i].y - dots[j].y, d2 = dx * dx + dy * dy;
        if (d2 > p.link * p.link) continue;
        g.globalAlpha = 1 - Math.sqrt(d2) / p.link;
        g.beginPath(); g.moveTo(dots[i].x, dots[i].y); g.lineTo(dots[j].x, dots[j].y); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = p.c1;
      for (const d of dots) { g.beginPath(); g.arc(d.x, d.y, p.size * (1 + beat), 0, 6.29); g.fill(); }
    };
  });
  const starfield = canvas2d((ctx) => {
    const stars = [];
    return (g, w, h, dt, p) => {
      fit(stars, p.count, () => ({ x: R() * 2 - 1, y: R() * 2 - 1, z: R() * 0.95 + 0.05 }));
      g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = p.c1; g.lineCap = "round";
      const v = dt * 0.16 * p.speed * (1 + ctx.level(0, 10) * p.audio * 4);
      for (const s of stars) {
        const z0 = s.z;
        s.z -= v;
        if (s.z < 0.03) { s.x = R() * 2 - 1; s.y = R() * 2 - 1; s.z = 1; continue; }
        const at = (z) => [w / 2 + (s.x / z) * w * 0.35, h / 2 + (s.y / z) * w * 0.35];
        const [x, y] = at(s.z), [px, py] = at(z0 + v);
        g.globalAlpha = Math.min(1, (1 - s.z) * 1.3); g.lineWidth = (1 - s.z) * 3 + 0.4;
        g.beginPath(); g.moveTo(px, py); g.lineTo(x + 0.1, y); g.stroke();
      }
      g.globalAlpha = 1;
    };
  });
  const snow = canvas2d(() => {
    const flakes = [];
    let t = 0;
    return (g, w, h, dt, p) => {
      t += dt * p.speed;
      fit(flakes, p.count, () => ({ x: R() * w, y: R() * h, s: 0.25 + R() * 0.75, o: R() * 6.28 }));
      if (p.clear) g.clearRect(0, 0, w, h);
      else {
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, p.bg); sky.addColorStop(1, p.bg2);
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
      }
      g.fillStyle = g.strokeStyle = p.c1;
      const step = dt * p.speed;
      for (const f of flakes) {
        if (p.kind === "rain") {
          const vx = p.wind * 420 * f.s, vy = 1500 * f.s;
          f.x += vx * step; f.y += vy * step;
          g.globalAlpha = f.s * 0.45; g.lineWidth = f.s * 1.6;
          g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x - vx * 0.022, f.y - vy * 0.022); g.stroke();
        } else if (p.kind === "petals") {
          f.x += (p.wind * 110 + 25 + Math.sin(t * 0.9 + f.o) * 35) * f.s * step; f.y += 70 * f.s * step;
          const size = 13 * f.s;
          g.save();
          g.translate(f.x, f.y); g.rotate(t * 0.8 * f.s + f.o); g.scale(1, 0.45 + 0.5 * Math.abs(Math.sin(t * 1.1 + f.o)));
          g.globalAlpha = 0.45 + f.s * 0.5;
          g.beginPath(); g.moveTo(0, -size);
          g.bezierCurveTo(size * 0.9, -size * 0.7, size * 0.8, size * 0.5, 0, size);
          g.bezierCurveTo(-size * 0.8, size * 0.5, -size * 0.9, -size * 0.7, 0, -size);
          g.fill(); g.restore();
        } else if (p.kind === "fireflies") {
          f.x += (Math.sin(t * 0.7 + f.o) * 26 + p.wind * 20) * step; f.y += Math.cos(t * 0.5 + f.o * 2) * 22 * step;
          const glow = Math.max(0, Math.sin(t * 1.3 + f.o * 3));
          g.globalAlpha = glow * 0.16; g.beginPath(); g.arc(f.x, f.y, 11 * f.s, 0, 6.29); g.fill();
          g.globalAlpha = glow; g.beginPath(); g.arc(f.x, f.y, 2.4 * f.s, 0, 6.29); g.fill();
        } else {
          f.x += (p.wind * 90 * f.s + Math.sin(t + f.o) * 18) * step; f.y += 85 * f.s * step;
          g.globalAlpha = 0.25 + f.s * 0.65; g.beginPath(); g.arc(f.x, f.y, f.s * 4, 0, 6.29); g.fill();
        }
        if (f.y > h + 40) { f.y = -20; f.x = R() * w; }
        if (f.y < -45) f.y = h;
        if (f.x > w + 20) f.x = -20; else if (f.x < -20) f.x = w + 20;
      }
      g.globalAlpha = 1;
    };
  });
  const matrix = canvas2d((ctx) => {
    const glyphs = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789:=*+<>";
    let cols = [], size = 0, clear = true, wait = 0;
    const draw = (g, w, h, dt, p) => {
      if (size !== p.size) { size = p.size; cols = []; clear = true; }
      const n = Math.ceil(w / size);
      if (cols.length !== n) { fit(cols, n, () => ({ y: -R() * 60, v: 0.5 + R() * 0.8 })); clear = true; }
      if (clear) { g.globalAlpha = 1; g.fillStyle = p.bg; g.fillRect(0, 0, w, h); }
      const line = () => {
        g.globalAlpha = 0.09; g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
        g.globalAlpha = 1; g.font = `${size}px monospace`;
        cols.forEach((c, i) => {
          const before = Math.floor(c.y);
          c.y += c.v;
          const row = Math.floor(c.y);
          if (row !== before) {
            g.fillStyle = p.c1; if (c.ch) g.fillText(c.ch, i * size, before * size);
            c.ch = glyphs[(R() * glyphs.length) | 0];
            g.fillStyle = p.c2; g.fillText(c.ch, i * size, row * size);
          }
          if (c.y * size > h && R() > 0.95) { c.y = -R() * 20; c.ch = null; }
        });
      };
      if (clear && ctx.still) for (let i = 0; i < 120; i++) line();
      clear = false;
      wait += dt * p.speed;
      if (wait > 0.05) { wait = Math.min(wait - 0.05, 0.05); line(); }
    };
    draw.reset = () => { clear = true; };
    return draw;
  });
  const spectrum = canvas2d((ctx) => (g, w, h, dt, p) => {
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    const n = 48, total = p.mirror ? n * 2 : n, step = w / total, bw = step * (1 - p.gap / 100), max = (h * p.height) / 100;
    const fill = g.createLinearGradient(0, h, 0, h - max);
    fill.addColorStop(0, p.c1); fill.addColorStop(1, p.c2);
    g.fillStyle = fill;
    for (let i = 0; i < total; i++) {
      const band = p.mirror ? (i < n ? n - 1 - i : i - n) : i;
      const v = ctx.still ? 0.25 + 0.5 * Math.abs(Math.sin(band * 0.55)) * (1 - band / 70) : ctx.audio[band] || 0;
      const bar = Math.max(3, v * max);
      g.fillRect(i * step + (step - bw) / 2, h - bar, bw, bar);
    }
  });

  // ---------- DOM ----------
  function image(host, ctx) {
    const el = add(host, "div", "fill photo");
    const changed = () => {
      el.style.backgroundImage = ctx.p.src ? `url("${fileUrl(ctx.p.src)}")` : "";
      el.style.backgroundSize = FITS[ctx.p.fit];
      el.classList.toggle("kenburns", ctx.p.kenburns);
    };
    changed();
    return { changed };
  }
  function slideshow(host, ctx) {
    let list = [], at = -1, timer, dir = null, dead = false, paused = false;
    const next = () => {
      clearTimeout(timer);
      if (dead) return;
      timer = setTimeout(next, ctx.p.interval * 1000);
      if (!list.length || (paused && host.childElementCount)) return;
      at = ctx.p.shuffle && list.length > 1 ? (at + 1 + Math.floor(R() * (list.length - 1))) % list.length : (at + 1) % list.length;
      const url = list[at], img = new Image();
      img.onload = () => {
        if (dead) return;
        const el = add(host, "div", "fill photo");
        el.style.backgroundImage = `url("${url}")`;
        el.style.backgroundSize = FITS[ctx.p.fit];
        const fade = ctx.p.fade * 1000;
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade });
        setTimeout(() => { while (host.firstElementChild && host.firstElementChild !== el) host.firstElementChild.remove(); }, fade + 50);
      };
      img.src = url;
    };
    const changed = async () => {
      for (const el of host.children) el.style.backgroundSize = FITS[ctx.p.fit];
      if (dir !== ctx.p.dir) {
        const wanted = (dir = ctx.p.dir);
        host.replaceChildren();
        const found = wanted ? await window.api.folder(wanted) : [];
        if (dir !== wanted) return;
        list = found; at = -1;
        next();
      } else { clearTimeout(timer); timer = setTimeout(next, ctx.p.interval * 1000); }
    };
    changed();
    return { changed, pause: (on) => { paused = on; }, destroy() { dead = true; clearTimeout(timer); } };
  }
  function video(host, ctx) {
    let el = null, src = null, file = null, paused = false, still = null, timer, resumeAt = 0;
    const style = () => {
      if (!el) return;
      const p = ctx.p;
      el.muted = ctx.preview || p.volume === 0;
      el.volume = p.volume / 100;
      el.style.objectFit = p.fit;
      el.playbackRate = el.defaultPlaybackRate = p.rate;
    };
    const drop = () => { if (el) { el.pause(); el.removeAttribute("src"); el.load(); el.remove(); el = null; } };
    const open = () => {
      drop();
      if (!file) return;
      el = document.createElement("video");
      el.className = "fill";
      el.loop = true;
      el.src = fileUrl(file);
      host.prepend(el);
      style();
      if (resumeAt) el.currentTime = resumeAt;
      // The frozen frame stays on top until the video has a picture again.
      el.addEventListener("playing", () => { if (still) { still.remove(); still = null; } }, { once: true });
      if (!paused) el.play().catch(() => {});
    };
    // A paused decoder still holds its frames, so after a while keep one picture and let the rest go.
    const release = () => {
      if (!paused || !el || el.readyState < 2) return;
      resumeAt = el.currentTime;
      const w = Math.min(el.videoWidth, Math.round(host.clientWidth * devicePixelRatio)), h = Math.round((w * el.videoHeight) / el.videoWidth);
      const canvas = new OffscreenCanvas(w, h), from = el;
      canvas.getContext("2d").drawImage(el, 0, 0, w, h);
      // As a JPEG the browser can throw the decoded pixels away again; a canvas would keep them.
      canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 }).then(async (blob) => {
        canvas.width = canvas.height = 1;
        const img = new Image();
        img.className = "fill";
        img.style.objectFit = ctx.p.fit;
        img.src = URL.createObjectURL(blob);
        await img.decode().catch(() => {});
        URL.revokeObjectURL(img.src);
        if (!paused || el !== from) return;
        if (still) still.remove();
        still = img;
        host.append(img);
        drop();
      });
    };
    const load = async () => {
      const wanted = src, best = wanted ? await window.api.video(wanted) : "";
      if (src !== wanted || best === file) return;
      if (el) resumeAt = file ? el.currentTime : 0;
      file = best;
      if (!(paused && still)) open();
    };
    const changed = () => {
      if (src !== ctx.p.src) { src = ctx.p.src; resumeAt = 0; drop(); file = null; if (still) { still.remove(); still = null; } load(); }
      if (still) still.style.objectFit = ctx.p.fit;
      style();
    };
    changed();
    return {
      changed,
      videoReady(done) { if (done === src) load(); },
      pause(on) {
        paused = on;
        clearTimeout(timer);
        if (on) { if (el) el.pause(); timer = setTimeout(release, 5000); }
        else if (el) el.play().catch(() => {});
        else open();
      },
      destroy() { clearTimeout(timer); src = null; drop(); },
    };
  }
  function web(host, ctx) {
    let current = null, timer;
    const show = () => {
      const { url, src } = ctx.p;
      const target = /^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : fileUrl(src);
      if (target === current) return;
      current = target;
      host.replaceChildren();
      if (!target) return;
      const frame = document.createElement("iframe");
      frame.className = "fill";
      // Pages run isolated: no access to this app, no popups, no navigation of the wallpaper itself.
      frame.setAttribute("sandbox", target.startsWith("http") ? "allow-scripts allow-same-origin" : "allow-scripts");
      frame.src = target;
      host.append(frame);
    };
    show();
    return { changed() { clearTimeout(timer); timer = setTimeout(show, 600); }, destroy: () => clearTimeout(timer) };
  }
  function cover(host, ctx) {
    let shown;
    const refresh = () => {
      const p = ctx.p, src = ctx.live.cover && ctx.live.cover.src;
      host.style.background = p.fallback;
      if (src !== shown) {
        shown = src;
        const old = [...host.children];
        if (src) {
          const el = add(host, "div", "fill photo");
          el.style.backgroundImage = `url("${src}")`;
          el.style.backgroundSize = "cover";
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
        }
        setTimeout(() => old.forEach((el) => el.remove()), src ? 950 : 0);
      }
      for (const el of host.children) {
        el.style.filter = `blur(calc(${p.blur}px * var(--unit, 1))) brightness(${1 - p.dim / 100})`;
        el.style.inset = `calc(${-p.blur * 2}px * var(--unit, 1))`;
      }
    };
    refresh();
    return { changed: refresh, music: refresh };
  }
  function gradient(host, ctx) {
    const el = add(host, "div", "fill");
    let t = 0;
    const paint = () => {
      const p = ctx.p;
      el.style.background = `linear-gradient(${p.angle + (p.animate ? Math.sin(t * 0.15) * 40 : 0)}deg, ${p.c1}, ${p.c2} ${50 + (p.animate ? Math.sin(t * 0.23) * 25 : 0)}%, ${p.c3})`;
    };
    paint();
    return { changed: paint, frame(dt) { if (ctx.p.animate) { t += dt * ctx.p.speed; paint(); } } };
  }

  window.Scenes = {
    overlay: snow,
    none: () => ({}), gradient, image, slideshow, video, web, cover, particles, starfield, snow, matrix, spectrum,
    ...Object.fromEntries(Object.entries(SHADERS).map(([k, v]) => [k, shader(v)])),
  };
  window.Util = { rgba, fileUrl };
})();
