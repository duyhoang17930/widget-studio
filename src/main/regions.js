// A window costs video memory for every pixel it covers, even empty ones. Instead of one
// screen-sized window, widgets go into one or two windows that fit tightly around them.
const GRID = 32;

function box(rects, screen) {
  const x = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.x)) / GRID) * GRID);
  const y = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.y)) / GRID) * GRID);
  const right = Math.min(screen.width, Math.ceil(Math.max(...rects.map((r) => r.x + r.width)) / GRID) * GRID);
  const bottom = Math.min(screen.height, Math.ceil(Math.max(...rects.map((r) => r.y + r.height)) / GRID) * GRID);
  return { x, y, width: Math.max(GRID, right - x), height: Math.max(GRID, bottom - y) };
}
const area = (b) => b.width * b.height;
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// rects: [{ id, x, y, width, height }] in screen pixels → [{ ids, bounds }], one or two entries
function split(rects, screen) {
  if (!rects.length) return [];
  const group = (list) => ({ ids: list.map((r) => r.id), bounds: box(list, screen) });
  const whole = group(rects);
  let best = [whole], cost = area(whole.bounds) - 0.1 * screen.width * screen.height; // a second window must be worth it
  for (const [at, size] of [["x", "width"], ["y", "height"]]) {
    const sorted = [...rects].sort((a, b) => a[at] + a[size] / 2 - b[at] - b[size] / 2);
    for (let i = 1; i < sorted.length; i++) {
      const pair = [group(sorted.slice(0, i)), group(sorted.slice(i))];
      const total = area(pair[0].bounds) + area(pair[1].bounds);
      // Overlapping windows could swap which widget is on top.
      if (total < cost && !overlap(pair[0].bounds, pair[1].bounds)) { best = pair; cost = total; }
    }
  }
  return best;
}
module.exports = { split };
