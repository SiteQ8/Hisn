// Assemble one self contained HTML file: the blueprint, the stylesheet, and the
// viewer inlined, with a small bootstrap that wires the toolbar. It opens anywhere
// with no server. Also composes a 1200 by 630 share card. Node only.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { palette } from "../docs/app/theme.mjs";
import { templateLabels } from "../docs/app/templates.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, "..", "docs", "app");

function slug(s) { return (s || "hisn").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hisn"; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

export function toHTML(model, svg, options) {
  options = options || {};
  const css = readFileSync(join(APP, "styles.css"), "utf8");
  const viewer = readFileSync(join(APP, "viewer.js"), "utf8");
  const reviewJs = readFileSync(join(APP, "review.js"), "utf8");
  const light = options.theme === "light";
  const P = palette(light ? "light" : "dark");
  const title = model.title || options.title || "Security blueprint";
  const name = slug(title);
  const framework = templateLabels[model.framework] || model.framework || "";
  const review = options.review || { findings: [], counts: { high: 0, medium: 0, low: 0 }, coverage: { named: 0 } };

  const toolbar = `
    <div class="hn-toolbar">
      <span class="hn-name">${esc(title)}</span>
      <span class="hn-hint">${options.diff ? "Green was added, amber changed, red and dashed was removed" : "Click a component to follow its data"}</span>
      <span class="hn-spacer"></span>
      <button class="hn-btn" id="hn-zout" title="Zoom out (-)" aria-label="Zoom out">&#8722;</button>
      <button class="hn-btn" id="hn-zin" title="Zoom in (+)" aria-label="Zoom in">&#43;</button>
      <button class="hn-btn" id="hn-zreset" title="Whole drawing (0)">Reset</button>
      <button class="hn-btn" id="hn-svg">Save SVG</button>
      <button class="hn-btn" id="hn-png">Save PNG</button>
      <button class="hn-btn" id="hn-card" title="A picture of 1200 by 630 for a link or a post">Save card</button>
    </div>`;

  const panel = `<div class="hn-review" id="hn-review" data-open="0"></div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="generator" content="Hisn">
<style>
html,body{margin:0;height:100%}
body{box-sizing:border-box;padding:16px 24px;background:var(--hn-bg);color:var(--hn-text);font:14px/1.5 var(--hn-sans)}
${css}
</style>
</head>
<body${light ? ' class="hn-light"' : ""}>
<div id="hn-root" class="hn-app">
${toolbar}
<div class="hn-stage" style="--w:${model.width}">${svg}</div>
${panel}
</div>
<script>${viewer}</script>
<script>${reviewJs}</script>
<script>
(function(){
  var opts = { keys:true, name:${JSON.stringify(name)}, title:${JSON.stringify(title)}, framework:${JSON.stringify(framework)},
    bg:${JSON.stringify(P.bg)}, text:${JSON.stringify(P.text)}, dim:${JSON.stringify(P.dim)}, line:${JSON.stringify(P.line)}, accent:${JSON.stringify(P.accent)} };
  var review = ${JSON.stringify(review)};
  opts.flagged = ${options.diff ? "null" : "window.HisnReview.flagged(review)"};
  var api = window.HisnViewer.init(document.getElementById("hn-root"), opts);
  if(!api) return;
  window.HisnReview.render(document.getElementById("hn-review"), review, api);
  document.getElementById("hn-zin").onclick=function(){api.zoomBy(1.15)};
  document.getElementById("hn-zout").onclick=function(){api.zoomBy(1/1.15)};
  document.getElementById("hn-zreset").onclick=function(){api.resetView()};
  document.getElementById("hn-svg").onclick=function(){api.exportSVG()};
  document.getElementById("hn-png").onclick=function(){api.exportPNG()};
  document.getElementById("hn-card").onclick=function(){api.exportCard()};
})();
</script>
</body>
</html>`;
}

export function toCard(model, svg, options) {
  options = options || {};
  const P = palette(options.theme === "light" ? "light" : "dark");
  const W = 1200, H = 630, PAD = 56, FONT = "-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif";
  const title = model.title || options.title || "Security blueprint";
  const framework = templateLabels[model.framework] || model.framework;
  const sub = framework ? framework + " reference architecture" : "Reference architecture";
  const dw = model.width, dh = model.height;
  const areaX = PAD, areaY = 132, areaW = W - 2 * PAD, areaH = H - areaY - 60;
  const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<rect width="${W}" height="${H}" fill="${P.bg}"/>
<text x="${PAD}" y="54" fill="${P.dim}" font-size="17">${esc(sub)}</text>
<text x="${PAD}" y="92" fill="${P.text}" font-size="32" font-weight="700">${esc(title)}</text>
<line x1="${PAD}" y1="108" x2="${W - PAD}" y2="108" stroke="${P.line}" stroke-width="1"/>
<svg x="${areaX}" y="${areaY}" width="${areaW}" height="${areaH}" viewBox="0 0 ${dw} ${dh}" preserveAspectRatio="xMidYMid meet">${inner}</svg>
<text x="${W - PAD}" y="${H - 30}" fill="${P.accent}" font-size="19" font-weight="600" text-anchor="end">Hisn</text>
</svg>`;
}
