// Render a laid out blueprint to SVG: the zones as walls that get thicker as trust
// rises, the components inside them with a glyph and their control references, the
// flows colored by data classification, an opening in the wall where a flow passes
// from one zone to another, and a legend. Colors come from the palette and are
// written as literal attributes so the result renders in any tool; classes are kept
// so the page can theme it.

import { palette, TRUST_LABEL, DATA_LABEL, CHANGE_LABEL, WALL, GROUND } from "./theme.mjs";
import { glyph } from "./icons.mjs";
import { NAME, SMALL, LABEL, textWidth } from "./layout.mjs";

const FONT = "-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif";
const LINE_H = 17;

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderSVG(model, P, options) {
  P = P || palette("dark");
  const diff = !!(options && options.diff);
  const rtl = model.direction === "RL";
  const anchor = rtl ? ' text-anchor="end"' : "";
  const parts = [];
  parts.push(
    `<svg class="hn-svg" viewBox="0 0 ${model.width} ${model.height}" ` +
    `xmlns="http://www.w3.org/2000/svg" font-family="${FONT}">`
  );
  // one arrowhead per color a flow can have
  const heads = { ...P.data, ...(diff ? P.change : {}), hot: P.accent };
  parts.push("<defs>" + Object.entries(heads).map(([k, c]) =>
    `<marker id="hn-a-${k}" markerWidth="9" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0.4 L8.4,4 L0,7.6 Z" fill="${c}"/></marker>`).join("") + "</defs>");

  parts.push(`<g class="hn-viewport">`);

  if (model.title) {
    parts.push(`<text class="hn-title" x="${rtl ? model.width - 26 : 26}" y="42"${anchor} fill="${P.text}" font-size="20" font-weight="650">${esc(model.title)}</text>`);
  }

  // the zones, behind everything
  for (const b of model.bands) {
    if (!b.id) continue; // what is in no zone stands in the open
    const wall = WALL[b.trust] || WALL.restricted;
    const stroke = b.trust === "untrusted" ? P.compStroke : P.wall;
    const status = diff && b.status && b.status !== "same" ? P.change[b.status] : null;
    const x = rtl ? b.x + b.w - 22 : b.x + 22;
    const last = b.y + 14 + b.lines.length * 18;
    const level = TRUST_LABEL[b.trust] || b.trust;
    parts.push(
      `<g class="hn-band" data-band="${esc(b.id)}" data-trust="${b.trust}">` +
      `<rect class="hn-band-box" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${P.wall}" fill-opacity="${GROUND[b.trust] || 0}" stroke="${status || stroke}" stroke-width="${wall}"/>` +
      b.lines.map((l, i) => `<text class="hn-band-label" x="${x}" y="${b.y + 28 + i * 18}"${anchor} fill="${P.text}" font-size="14" font-weight="650">${esc(l)}</text>`).join("") +
      (level.toLowerCase() === b.label.toLowerCase() ? "" : `<text class="hn-band-trust" x="${x}" y="${last + 15}"${anchor} fill="${P.dim}" font-size="12">${esc(level)}</text>`) +
      `</g>`
    );
  }

  // the openings, then the flows, then their labels, so no line runs over a word
  const gates = [], lines = [], words = [];
  for (const f of model.flows) {
    const st = f.status || "same";
    const col = diff ? (P.change[st] || P.change.same) : (P.data[f.data] || P.data.internal);
    const marker = diff ? "hn-a-" + st : "hn-a-" + f.data;
    const faded = diff && f.status === "removed" ? ' opacity="0.6"' : "";
    const attrs = `data-flow="${f.id}" data-from="${esc(f.from)}" data-to="${esc(f.to)}" data-data="${f.data}"${f.status ? ` data-status="${f.status}"` : ""}${faded}`;
    for (const g of f.gates) {
      const t = (WALL[g.trust] || 2) + 1.6;
      gates.push(`<rect class="hn-gate" x="${(g.x - t / 2).toFixed(1)}" y="${(g.y - 8).toFixed(1)}" width="${t.toFixed(1)}" height="16" fill="${P.bg}"/>`);
    }
    const text = f.lines.length
      ? `<g class="hn-flow-label"><rect class="hn-flow-bg" x="${(f.mx - f.lw / 2 - 4).toFixed(1)}" y="${(f.my - f.lh / 2 - 1).toFixed(1)}" width="${(f.lw + 8).toFixed(1)}" height="${f.lh + 2}" fill="${P.bg}" fill-opacity="${f.boundary ? 1 : 0}"/>` +
        f.lines.map((l, i) => `<text x="${f.mx}" y="${(f.my - f.lh / 2 + 10.4 + i * 13.5).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="${LABEL}">${esc(l)}</text>`).join("") + "</g>"
      : "";
    if (text) words.push(`<g class="hn-flow-words" ${attrs}>${text}</g>`);
    lines.push(
      `<g class="hn-flow" ${attrs}>` +
      `<path class="hn-flow-path" d="${f.d}" fill="none" stroke="${col}" stroke-width="1.7"${f.controls.length ? "" : ' stroke-dasharray="6 4.5"'} marker-end="url(#${marker})"/>` +
      `</g>`
    );
  }
  parts.push(gates.join(""), lines.join(""), words.join(""));

  // components, on top
  for (const c of model.components) {
    const cst = c.status || "same";
    const changed = diff && cst !== "same";
    const block = c.lines.length * LINE_H + (c.controlText ? 16 : 0);
    const y0 = c.y + (c.h - block) / 2 + 12.6;
    const x = rtl ? c.x + c.w - 44 : c.x + 44;
    parts.push(
      `<g class="hn-comp" data-comp="${esc(c.id)}" data-type="${esc(c.type)}"${c.status ? ` data-status="${c.status}"` : ""}${diff && cst === "removed" ? ' opacity="0.65"' : ""}>` +
      `<title>${esc([c.label, c.type, c.controls.join(", ")].filter(Boolean).join(", "))}</title>` +
      `<rect class="hn-comp-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="3" fill="${P.compFill}" stroke="${changed ? P.change[cst] : P.compStroke}" stroke-width="${changed ? 2.4 : 1.2}"${diff && cst === "removed" ? ' stroke-dasharray="6 4"' : ""}/>` +
      glyph(c.type, rtl ? c.x + c.w - 34 : c.x + 12, c.y + (c.h - 22) / 2, 22, P.dim) +
      c.lines.map((l, i) => `<text class="hn-comp-label" x="${x}" y="${(y0 + i * LINE_H).toFixed(1)}"${anchor} fill="${P.compText}" font-size="${NAME}" font-weight="600">${esc(l)}</text>`).join("") +
      (c.controlText ? `<text class="hn-comp-controls" x="${x}" y="${(y0 + c.lines.length * LINE_H - 0.6).toFixed(1)}"${anchor} fill="${P.dim}" font-size="${SMALL}">${esc(c.controlText)}</text>` : "") +
      `</g>`
    );
  }

  // the legend: the walls on one row, the flows on the next
  const rows = [
    ["Trust", model.trustsUsed.map((t) => [TRUST_LABEL[t] || t, 12, (x, y) =>
      `<line x1="${x + 4}" y1="${y - 13}" x2="${x + 4}" y2="${y + 3}" stroke="${t === "untrusted" ? P.compStroke : P.wall}" stroke-width="${WALL[t]}"/>`])],
    diff
      ? ["Change", ["added", "changed", "removed"].map((k) => [CHANGE_LABEL[k], 28, (x, y) => `<line x1="${x}" y1="${y - 4}" x2="${x + 20}" y2="${y - 4}" stroke="${P.change[k]}" stroke-width="2.6"/>`])]
      : ["Data", [
          ...model.dataUsed.map((d) => [DATA_LABEL[d] || d, 28, (x, y) => `<line x1="${x}" y1="${y - 4}" x2="${x + 20}" y2="${y - 4}" stroke="${P.data[d]}" stroke-width="2.4"/>`]),
          ["a dashed flow names no control", 35, (x, y) => `<line x1="${x}" y1="${y - 4}" x2="${x + 27}" y2="${y - 4}" stroke="${P.dim}" stroke-width="1.8" stroke-dasharray="6 4.5"/>`],
        ]],
  ];
  parts.push(`<g class="hn-legend">`);
  rows.forEach(([name, items], i) => {
    const y = model.legendY + i * 24;
    parts.push(`<text x="26" y="${y}" fill="${P.dim}" font-size="12">${name}</text>`);
    let x = 82;
    for (const [label, room, mark] of items) {
      parts.push(mark(x, y) + `<text x="${x + room}" y="${y}" fill="${P.text}" font-size="12">${esc(label)}</text>`);
      x = Math.round(x + room + textWidth(label, 12) + 24);
    }
  });
  parts.push(`</g></g></svg>`);
  return parts.join("");
}
