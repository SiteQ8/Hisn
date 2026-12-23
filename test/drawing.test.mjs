import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../docs/app/parse.mjs";
import { layout } from "../docs/app/layout.mjs";
import { templates, templateNames } from "../docs/app/templates.mjs";
import { buildDiff } from "../docs/app/engine.mjs";

const box = (o) => ({ x: o.x, y: o.y, w: o.w, h: o.h });
const label = (f) => ({ x: f.mx - f.lw / 2, y: f.my - f.lh / 2, w: f.lw, h: f.lh });
const meet = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
// points along a path, close enough together that none can jump over a frame
function points(d) {
  const n = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => +m[0]), p = [], out = [];
  for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]);
  for (let i = 1; i < p.length; i++) for (let t = 0; t <= 1; t += 0.02) out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
  return out;
}
const inside = ([x, y], b) => x > b.x + 1 && x < b.x + b.w - 1 && y > b.y + 1 && y < b.y + b.h - 1;

for (const name of templateNames) for (const direction of ["LR", "RL"]) {
  test(`${name} ${direction}: every label can be read and every flow keeps to its zones`, () => {
    const ir = parse(`direction ${direction}\n` + templates[name]);
    const m = layout(ir);
    const words = m.flows.filter((f) => f.lines.length);
    for (const f of words) {
      const l = label(f);
      for (const c of m.components) assert.ok(!meet(l, box(c)), `the label ${f.lines.join(" ")} lies on ${c.label}`);
      assert.ok(l.x >= 0 && l.x + l.w <= m.width && l.y >= 0 && l.y + l.h <= m.height, `the label ${f.lines.join(" ")} leaves the drawing`);
    }
    words.forEach((f, i) => words.slice(i + 1).forEach((g) => assert.ok(!meet(label(f), label(g)), `${f.lines.join(" ")} lies on ${g.lines.join(" ")}`)));
    const zone = Object.fromEntries(m.components.map((c) => [c.id, c.zone]));
    for (const f of m.flows) {
      const line = points(f.d);
      for (const b of m.bands) if (b.id && b.id !== zone[f.from] && b.id !== zone[f.to]) {
        assert.ok(!line.some((p) => inside(p, b)), `${f.from} to ${f.to} passes through ${b.label}`);
      }
      for (const c of m.components) assert.ok(!line.some((p) => inside(p, c)), `${f.from} to ${f.to} runs over ${c.label}`);
    }
  });
}

test("names are wrapped, not cut", () => {
  for (const name of templateNames) for (const c of layout(parse(templates[name])).components) {
    assert.equal(c.lines.join(" "), c.label, c.label);
  }
});

test("a crossing leaves an opening in both frames", () => {
  const m = layout(parse('zone a "A" trust=untrusted\nzone b "B" trust=secure\ncomponent x "X" zone=a\ncomponent y "Y" zone=b\nflow x -> y "go"'));
  const [a, b] = m.bands;
  assert.deepEqual(m.flows[0].gates.map((g) => g.x), [a.x + a.w, b.x]);
});

test("a small blueprint still has room for its title and its legend", () => {
  const m = layout(parse('title A small thing with a long name to write above it\nzone a "A" trust=secure\ncomponent x "X" zone=a type=db\nflow x -> x "own" data=chd'));
  assert.ok(m.width > 480);
});

test("a change to a right to left blueprint is drawn right to left", () => {
  const src = 'direction RL\nzone a "A" trust=untrusted\nzone b "B" trust=secure\ncomponent x "X" zone=a\ncomponent y "Y" zone=b\nflow x -> y "go"';
  const m = buildDiff(src, src + '\nflow y -> x "back"').model;
  assert.equal(m.direction, "RL");
});
