// Lay out a blueprint as trust tiers. Each zone is a column between two walls, and
// the columns run from the least trusted on the left to the most trusted on the
// right, which is how a defence in depth drawing reads. Components stand in rows
// inside their column.
//
// A flow only enters the zones it belongs to. Between neighbouring zones it goes
// through the two walls that face each other; past other zones it travels round
// them, above or below; inside a zone it runs down to the next component or along
// the wall. Labels are placed last, where they cover no component and no other
// label. Pure and deterministic.

import { TRUST_RANK } from "./parse.mjs";
import { DATA_LABEL } from "./theme.mjs";

const MARGIN = 26;
const TITLE_H = 52;
const PAD = 22;            // from a wall to the components
const ROW_GAP = 40;        // room for a flow and its label between two rows
const LANE = 26;           // height of one lane above or below the zones
const TRACK = 11;          // width of one vertical run beside a wall
const LINE_H = 17;
const LABEL_H = 13.5;
const LEGEND_H = 58;
export const NAME = 13.5, SMALL = 11.5, LABEL = 11.5;

// Width of a text in a system sans serif, near enough to place it.
export function textWidth(s, size) {
  let w = 0;
  for (const ch of String(s)) {
    if (/[ilI.,:;'|!\u0627]/.test(ch)) w += 0.27;
    else if (/[ jft()[\]\-r/]/.test(ch)) w += 0.34;
    else if (/[mwMW@%]/.test(ch)) w += 0.86;
    else if (/[A-Z]/.test(ch)) w += 0.66;
    else if (/[\u0600-\u06ff]/.test(ch)) w += 0.52;
    else if (ch.codePointAt(0) > 0x2e80) w += 1;
    else w += 0.565;
  }
  return w * size;
}

// Break a text into lines of at most `max` pixels. What does not fit in `lines` lines is cut with an ellipsis.
export function wrap(text, max, size, lines) {
  const out = [];
  let line = "";
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? line + " " + word : word;
    if (!line || textWidth(next, size) <= max) line = next;
    else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  const cut = out.length > lines ? [...out.slice(0, lines - 1), out.slice(lines - 1).join(" ")] : out;
  return cut.map((l) => {
    if (textWidth(l, size) <= max) return l;
    let s = l;
    while (s.length > 1 && textWidth(s + "\u2026", size) > max) s = s.slice(0, -1);
    return s.trimEnd() + "\u2026";
  });
}

// a run of straight lines with rounded corners
const num = (v) => String(Math.round(v * 100) / 100);
function rounded(pts, r) {
  const at = (p) => num(p[0]) + " " + num(p[1]);
  let d = "M " + at(pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [p, q, n] = [pts[i - 1], pts[i], pts[i + 1]];
    const a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.hypot(n[0] - q[0], n[1] - q[1]);
    const k = Math.min(r, a / 2, b / 2);
    if (k < 0.5) { d += " L " + at(q); continue; }
    d += " L " + at([q[0] - ((q[0] - p[0]) / a) * k, q[1] - ((q[1] - p[1]) / a) * k]);
    d += " Q " + at(q) + ", " + at([q[0] + ((n[0] - q[0]) / b) * k, q[1] + ((n[1] - q[1]) / b) * k]);
  }
  return d + " L " + at(pts[pts.length - 1]);
}

const overlap = (a, b, m) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + m) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + m);

export function layout(ir) {
  const comps = ir.components.map((c) => ({ ...c }));
  const byId = {};
  comps.forEach((c) => (byId[c.id] = c));

  // the columns: what is in no zone first, then the zones by trust
  const bands = [];
  if (comps.some((c) => !c.zone)) bands.push({ id: "", label: "", trust: "untrusted", members: comps.filter((c) => !c.zone) });
  for (const z of ir.zones.slice().sort((a, b) => TRUST_RANK[a.trust] - TRUST_RANK[b.trust])) {
    bands.push({ ...z, members: comps.filter((c) => c.zone === z.id) });
  }
  bands.forEach((b, col) => b.members.forEach((c, row) => { c.col = col; c.row = row; }));

  // one size for every component: as narrow as two lines of name allow
  const TEXT_X = 44, TEXT_R = 10;
  let w = 152;
  const fits = (width) => comps.every((c) => {
    const room = width - TEXT_X - TEXT_R;
    const words = String(c.label).split(/\s+/);
    return wrap(c.label, room, NAME, 9).length <= 2 && words.every((x) => textWidth(x, NAME) <= room) &&
      textWidth(c.controls.join(", "), SMALL) <= room;
  });
  while (w < 212 && !fits(w)) w += 4;
  let nameLines = 1, hasControls = false;
  for (const c of comps) {
    c.w = w;
    c.lines = wrap(c.label, w - TEXT_X - TEXT_R, NAME, 3);
    c.controlText = c.controls.length ? wrap(c.controls.join(", "), w - TEXT_X - TEXT_R, SMALL, 1)[0] : "";
    nameLines = Math.max(nameLines, c.lines.length);
    hasControls = hasControls || !!c.controlText;
  }
  const h = Math.max(50, 22 + nameLines * LINE_H + (hasControls ? 16 : 0));
  comps.forEach((c) => (c.h = h));

  // the flows, by the way each one goes
  const flows = ir.flows
    .map((f, i) => ({ ...f, id: "f" + i }))
    .filter((f) => byId[f.from] && byId[f.to]);
  for (const f of flows) {
    f.a = byId[f.from]; f.b = byId[f.to];
    f.text = f.label || (f.data === "internal" ? "" : DATA_LABEL[f.data] || "");
    f.boundary = (f.a.zone || "") !== (f.b.zone || "");
    const span = f.b.col - f.a.col;
    f.dir = Math.sign(span);
    if (f.a === f.b) f.way = "loop";
    else if (span === 0) f.way = Math.abs(f.a.row - f.b.row) === 1 ? "down" : "side";
    else f.way = Math.abs(span) === 1 ? "gate" : "round";
  }

  // rows
  const rows = Math.max(1, ...bands.map((b) => b.members.length));
  const zoneLines = Math.max(1, ...bands.map((b) => { b.lines = b.id ? wrap(b.label, w + PAD * 2 - 28, 14, 2) : []; return b.lines.length; }));
  const headH = 14 + zoneLines * 18 + 16 + 12;
  const bandH = headH + rows * h + (rows - 1) * ROW_GAP + PAD;

  // a flow that goes round takes the shorter way, above the zones or below them
  const rowMid = (r) => headH + r * (h + ROW_GAP) + h / 2;
  for (const f of flows.filter((x) => x.way === "round")) {
    f.above = rowMid(f.a.row) + rowMid(f.b.row) <= bandH;
    f.lo = Math.min(f.a.col, f.b.col); f.hi = Math.max(f.a.col, f.b.col);
  }
  const lanes = { above: [], below: [] };
  for (const f of flows.filter((x) => x.way === "round").sort((p, q) => (p.hi - p.lo) - (q.hi - q.lo) || p.lo - q.lo)) {
    const side = lanes[f.above ? "above" : "below"];
    let k = 0;
    while (side[k] && side[k].some((g) => g.lo < f.hi && f.lo < g.hi)) k++;
    (side[k] = side[k] || []).push(f);
    f.lane = k;
  }

  // place the rows
  const top = MARGIN + TITLE_H + lanes.above.length * LANE;
  for (const c of comps) { c.y = top + headH + c.row * (h + ROW_GAP); c.cy = c.y + h / 2; }
  const laneY = (f) => (f.above ? top - 13 - f.lane * LANE : top + bandH + 13 + f.lane * LANE);

  // ports: the flows that meet a side of a component share it out, in the order they arrive
  const ports = {};
  const port = (c, side, f, end, towards) => {
    const list = (ports[c.id + "\u0000" + side] = ports[c.id + "\u0000" + side] || []);
    list.push({ c, f, end, towards });
    (f.ends = f.ends || []).push(list);
  };
  for (const f of flows) {
    const { a, b } = f, right = f.dir > 0;
    if (f.way === "gate") { port(a, right ? "R" : "L", f, "ya", b.cy); port(b, right ? "L" : "R", f, "yb", a.cy); }
    else if (f.way === "round") { port(a, right ? "R" : "L", f, "ya", laneY(f)); port(b, right ? "L" : "R", f, "yb", laneY(f)); }
    else if (f.way === "side") { port(a, "R", f, "ya", b.cy); port(b, "R", f, "yb", a.cy); }
  }
  const spread = (list, at, first) => {
    const step = Math.min(16, (h - 16) / list.length);
    list.forEach((p, i) => { p.f[p.end] = at + (i - first) * step; });
  };
  for (const list of Object.values(ports)) {
    list.sort((p, q) => p.towards - q.towards);
    spread(list, list[0].c.cy, (list.length - 1) / 2);
  }
  // two components in one row are joined by a straight line, and the other ports move around it
  for (const f of flows.filter((x) => x.way === "gate" && x.a.row === x.b.row)) {
    const [p, q] = f.ends, i = p.findIndex((x) => x.f === f), k = q.findIndex((x) => x.f === f);
    const before = Math.max(i, k), after = Math.max(p.length - i, q.length - k) - 1;
    const step = Math.min(16, (h - 16) / (before + after + 1));
    const at = f.a.cy + ((before - after) * step) / 2;
    p.forEach((x, n) => { x.f[x.end] = at + (n - i) * step; });
    q.forEach((x, n) => { x.f[x.end] = at + (n - k) * step; });
  }

  // gutters: between two walls there is room for the labels in the middle, and for the
  // vertical runs in tracks beside each wall, so a label only ever covers its own line
  const gutters = bands.slice(1).map(() => ({ label: 0, left: [], right: [], level: [] }));
  for (const f of flows.filter((x) => x.way === "gate")) {
    const right = f.dir > 0;
    f.g = gutters[Math.min(f.a.col, f.b.col)];
    f.yl = right ? f.ya : f.yb; f.yr = right ? f.yb : f.ya;
    f.bent = Math.abs(f.yl - f.yr) > 2;
    f.side = right ? "right" : "left";
    f.y = f.yl;
    f.g.level.push(f);
  }
  // a run stands beside the wall where it keeps clear of the other flows
  for (const g of gutters) {
    const bent = g.level.filter((f) => f.bent);
    const clash = () => {
      let n = 0;
      g.level.forEach((f, i) => g.level.slice(i + 1).forEach((o) => {
        if (Math.abs(f.y - o.y) < 14) n += 3;
        if (f.bent && o.bent && f.side === o.side) {
          const end = (x) => (x.side === "right" ? x.yr : x.yl);
          if (Math.abs(end(f) - o.y) < 10 || Math.abs(end(o) - f.y) < 10) n += 1;
        }
      }));
      return n;
    };
    const put = (f, side) => { f.side = side; f.y = side === "right" ? f.yl : f.yr; };
    bent.forEach((f) => put(f, f.side));
    for (let again = true, turns = 0; again && turns < 4; turns++) {
      again = false;
      for (const f of bent) {
        const was = clash(), side = f.side;
        put(f, side === "right" ? "left" : "right");
        if (clash() < was) again = true; else put(f, side);
      }
    }
    for (const f of bent) { f.run = { yl: f.yl, yr: f.yr }; g[f.side].push(f.run); }
  }
  for (const f of flows.filter((x) => x.way === "round")) {
    const right = f.dir > 0, y = laneY(f);
    f.out = right ? { yl: f.ya, yr: y } : { yl: y, yr: f.ya };
    f.into = right ? { yl: y, yr: f.yb } : { yl: f.yb, yr: y };
    gutters[right ? f.a.col : f.a.col - 1][right ? "left" : "right"].push(f.out);
    gutters[right ? f.b.col - 1 : f.b.col][right ? "right" : "left"].push(f.into);
  }
  for (const g of gutters) {
    for (const f of g.level) {
      const close = g.level.some((x) => x !== f && Math.abs(x.y - f.y) < 30);
      f.lines = f.text ? wrap(f.text, close ? 150 : 84, LABEL, close ? 1 : 3) : [];
      g.label = Math.max(g.label, ...f.lines.map((l) => textWidth(l, LABEL)), 0);
    }
    // runs that rise are nested one way and runs that fall the other, so they do not cross
    for (const side of [g.left, g.right]) {
      const rise = side.filter((r) => r.yr < r.yl).sort((p, q) => p.yl + p.yr - q.yl - q.yr);
      const fall = side.filter((r) => r.yr >= r.yl).sort((p, q) => q.yl + q.yr - p.yl - p.yr);
      [...rise, ...fall].forEach((r, i) => { r.track = i; });
    }
  }

  // place the columns
  let x = MARGIN;
  bands.forEach((b, i) => {
    b.x = x; b.y = top; b.w = w + PAD * 2; b.h = bandH;
    x += b.w;
    const g = gutters[i];
    if (!g) return;
    const free = Math.max(46, g.label + 20);
    g.x = x;
    g.w = free + (g.left.length + g.right.length) * TRACK;
    g.mid = x + g.left.length * TRACK + free / 2;
    g.left.forEach((r) => { r.x = g.x + (r.track + 1) * TRACK; });
    g.right.forEach((r) => { r.x = g.x + g.w - (g.right.length - r.track) * TRACK; });
    x += g.w;
  });
  // the canvas also has room for the title and the legend, however few zones there are
  const trustsUsed = [...new Set(bands.filter((b) => b.id).map((b) => b.trust))]
    .sort((p, q) => TRUST_RANK[p] - TRUST_RANK[q]);
  const dataUsed = [...new Set(ir.flows.map((f) => f.data))];
  const legendW = dataUsed.reduce((n, d) => n + 52 + textWidth(DATA_LABEL[d] || d, 12), 117) + textWidth("a dashed flow names no control", 12);
  const width = Math.round(Math.max(x, MARGIN + legendW, MARGIN + textWidth(ir.title || "", 21.5)) + MARGIN);
  for (const c of comps) { c.x = bands[c.col].x + PAD; c.cx = c.x + w / 2; }
  const legendY = top + bandH + lanes.below.length * LANE + 34;
  const height = Math.round(legendY + LEGEND_H);

  // draw each flow
  const r2 = (v) => Math.round(v * 100) / 100;
  const wide = (f) => Math.max(0, ...f.lines.map((l) => textWidth(l, LABEL)));
  const inner = {};
  for (const f of flows) {
    const { a, b } = f, right = f.dir > 0;
    f.gates = [];
    if (f.way === "loop") {
      const X = a.x + a.w, Y = a.cy;
      f.pts = [[X, Y - 9], [X + 14, Y - 9], [X + 14, Y + 9], [X, Y + 9]];
      f.lines = f.text ? wrap(f.text, a.w - 30, LABEL, 1) : [];
      f.spots = [[X - wide(f) / 2, a.y + a.h + 12]];
    } else if (f.way === "down") {
      const down = b.row > a.row, key = Math.min(a.row, b.row) + ":" + a.col;
      const k = (inner[key] = (inner[key] || 0) + 1) - 1;
      const X = k % 2 ? a.x + a.w - 23 : a.x + 23;
      const y0 = down ? a.y + a.h : a.y, y1 = down ? b.y : b.y + b.h;
      f.pts = [[X, y0], [X, y1]];
      f.lines = f.text ? wrap(f.text, a.w - 44, LABEL, 2) : [];
      f.spots = [[k % 2 ? X - 9 - wide(f) / 2 : X + 9 + wide(f) / 2, (y0 + y1) / 2]];
    } else if (f.way === "side") {
      // along the wall, inside the zone, in the first lane that is free
      const lo = Math.min(a.row, b.row), hi = Math.max(a.row, b.row);
      const used = (inner["side" + a.col] = inner["side" + a.col] || []);
      let k = 0;
      while (used[k] && used[k].some((s) => s[0] < hi && lo < s[1])) k++;
      (used[k] = used[k] || []).push([lo, hi]);
      const X = a.x + a.w, run = X + 11 + Math.min(k, 1) * 6;
      f.pts = [[X, f.ya], [run, f.ya], [run, f.yb], [X, f.yb]];
      f.lines = f.text ? wrap(f.text, a.w - 30, LABEL, 2) : [];
      const gaps = [];
      for (let r = lo; r < hi; r++) gaps.push(a.y + (r - a.row) * (h + ROW_GAP) + h + ROW_GAP / 2);
      if (b.row > a.row) gaps.reverse();
      f.spots = gaps.map((y) => [X - wide(f) / 2, y]);
    } else {
      const x0 = right ? a.x + a.w : a.x, x1 = right ? b.x : b.x + b.w;
      const wallA = right ? bands[a.col].x + bands[a.col].w : bands[a.col].x;
      const wallB = right ? bands[b.col].x : bands[b.col].x + bands[b.col].w;
      f.gates = [[wallA, f.ya, a.col], [wallB, f.yb, b.col]];
      if (f.way === "gate") {
        f.pts = f.bent ? [[x0, f.ya], [f.run.x, f.ya], [f.run.x, f.yb], [x1, f.yb]] : [[x0, f.ya], [x1, f.yb]];
        f.spots = [[f.g.mid, f.y]];
      } else {
        const y = laneY(f);
        f.pts = [[x0, f.ya], [f.out.x, f.ya], [f.out.x, y], [f.into.x, y], [f.into.x, f.yb], [x1, f.yb]];
        f.lines = f.text ? wrap(f.text, 240, LABEL, 1) : [];
        f.spots = [0.5, 0.36, 0.64, 0.24, 0.76].map((t) => [f.out.x + (f.into.x - f.out.x) * t, y]);
      }
    }
    f.gates = f.gates.filter((g) => bands[g[2]].id).map(([gx, gy, col]) => ({ x: r2(gx), y: r2(gy), trust: bands[col].trust }));
    f.d = rounded(f.pts, 8);
    f.lw = wide(f); f.lh = f.lines.length * LABEL_H;
  }

  // labels: the ones with the fewest places to go are placed first
  const blocks = comps.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
  const placed = [];
  for (const f of flows.slice().sort((p, q) => p.spots.length - q.spots.length)) {
    let best = null;
    f.spots.forEach(([mx, my], i) => {
      const box = { x: mx - f.lw / 2, y: my - f.lh / 2, w: f.lw, h: f.lh };
      let cost = i;
      if (f.lines.length) for (const [list, near] of [[blocks, 1], [placed, 4]]) for (const o of list) cost += overlap(box, o, near) * 4;
      if (!best || cost < best.cost) best = { cost, mx, my, box };
    });
    f.mx = r2(best.mx); f.my = r2(best.my);
    if (f.lines.length) placed.push(best.box);
  }

  // right to left: mirror the finished drawing, so the least trusted zone stands on
  // the right and the most trusted on the left, the way Arabic reads
  if (ir.direction === "RL") {
    for (const b of bands) b.x = width - b.x - b.w;
    for (const c of comps) { c.x = width - c.x - c.w; c.cx = c.x + c.w / 2; }
    for (const f of flows) {
      f.d = mirrorPath(f.d, width); f.mx = width - f.mx;
      f.gates.forEach((g) => (g.x = width - g.x));
    }
  }
  for (const f of flows) for (const k of ["a", "b", "pts", "spots", "ya", "yb", "yl", "yr", "y", "g", "run", "side", "ends", "out", "into", "bent", "way", "dir", "lane", "lo", "hi", "above", "text"]) delete f[k];

  // adjacency for the viewer: component -> incident flow ids
  const incident = {};
  comps.forEach((c) => (incident[c.id] = []));
  flows.forEach((f) => { incident[f.from].push(f.id); if (f.to !== f.from) incident[f.to].push(f.id); });

  return {
    title: ir.title,
    framework: ir.framework,
    direction: ir.direction || "LR",
    width,
    height,
    bands,
    components: comps,
    flows,
    incident,
    legendY,
    trustsUsed,
    dataUsed,
  };
}

// mirror every x coordinate of an SVG path across the drawing width
export function mirrorPath(d, W) {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, (m) => {
    const v = parseFloat(m);
    const out = i % 2 === 0 ? W - v : v;
    i++;
    return String(Math.round(out * 100) / 100);
  });
}
