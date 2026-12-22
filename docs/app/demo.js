// The page: loads a blueprint, draws it again as the text is edited, and wires the
// toolbar to the viewer. The drawing carries its own colors, so changing the theme
// draws it again. The engine is the same module the command line uses.
import { build, palette, templates, templateNames, templateLabels } from "./engine.mjs";

const src = document.getElementById("hn-src");
const stage = document.getElementById("hn-stage");
const err = document.getElementById("hn-err");
const root = document.getElementById("hn-root");
const reviewEl = document.getElementById("hn-review");
const picker = document.getElementById("hn-picker");
let theme = "light";
let api = null;

function wire() {
  const set = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  set("hn-zin", () => api && api.zoomBy(1.15));
  set("hn-zout", () => api && api.zoomBy(1 / 1.15));
  set("hn-zreset", () => api && api.resetView());
  set("hn-svg", () => api && api.exportSVG());
  set("hn-png", () => api && api.exportPNG());
  set("hn-card", () => api && api.exportCard());
}

function render() {
  let built;
  try {
    built = build(src.value, theme);
    err.textContent = "";
  } catch (e) {
    err.textContent = e.message.charAt(0).toUpperCase() + e.message.slice(1) + ". The drawing is from the last text that could be read.";
    return;
  }
  const blank = !built.ir.zones.length && !built.ir.components.length;
  stage.innerHTML = blank
    ? '<p class="empty">Choose a framework above, or write the first line in the text below: <code>zone dmz "DMZ" trust=dmz</code></p>'
    : built.svg;
  stage.style.setProperty("--w", built.model.width);
  if (api) api.destroy();
  const P = palette(theme);
  const review = { findings: built.findings, counts: built.counts, coverage: built.coverage };
  api = window.HisnViewer.init(root, {
    flagged: window.HisnReview.flagged(review),
    name: (built.model.title || "hisn").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hisn",
    title: built.model.title,
    framework: templateLabels[built.model.framework] || built.model.framework,
    bg: P.bg, text: P.text, dim: P.dim, line: P.line, accent: P.accent,
    keys: false,
    wheel: "ctrl",
  });
  window.HisnReview.render(reviewEl, review, api);
  wire();
}

let t = null;
src.addEventListener("input", () => { clearTimeout(t); t = setTimeout(render, 280); });

function choose(button) {
  for (const b of picker.children) {
    b.classList.toggle("hn-on", b === button);
    b.setAttribute("aria-pressed", String(b === button));
  }
}

for (const name of templateNames) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = templateLabels[name] || name;
  b.addEventListener("click", () => {
    choose(b);
    src.value = templates[name] || "";
    render();
  });
  picker.appendChild(b);
}

document.getElementById("hn-theme").addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  document.body.classList.toggle("hn-light", theme === "light");
  document.getElementById("hn-theme").textContent = theme === "dark" ? "Light" : "Dark";
  render();
});

src.value = templates.pci;
choose(picker.firstChild);
render();
