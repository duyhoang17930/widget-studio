// Prints what the Windows media reader sees, then pauses the player and looks again.
const { Smtc } = require("../../src/main/platform/smtc");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const s = new Smtc(), brief = (l) => JSON.stringify(l.map((p) => ({ ...p, art: p.art.slice(0, 30) })));
  for (let i = 0; i < 3; i++) { const t = Date.now(); console.log("poll", brief(await s.poll()), Date.now() - t, "ms"); await wait(1000); }
  const [p] = await s.poll();
  if (p) { await s.control(p.player, "play-pause"); await wait(1500); console.log("after pause", brief(await s.poll())); }
  console.log("stderr:", s.errors || "(none)", "alive:", Boolean(s.proc));
  const ok = Boolean(s.proc);
  s.stop();
  setTimeout(() => process.exit(ok ? 0 : 1), 500);
})();
