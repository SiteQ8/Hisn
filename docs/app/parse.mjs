// Parse the Hisn source language into a typed intermediate representation.
//
// A Hisn source describes a security or compliance reference architecture as
// trust zones, the components inside them, and the data flows between those
// components. Every line is one statement, text after a hash is a comment, and
// labels are wrapped in double quotes. This module is pure, so the same code runs
// in Node for the command line and in the browser for the demo.
//
//   title PCI DSS cardholder data environment
//   framework pci
//   zone cde "Cardholder data environment" trust=secure
//   component db "Card vault" zone=cde type=db controls="Req 3.4"
//   flow app -> db "store token" data=chd controls="Req 3.4"

export const TRUST_LEVELS = ["untrusted", "dmz", "restricted", "secure", "management"];
export const TRUST_RANK = { untrusted: 0, dmz: 1, restricted: 2, secure: 3, management: 4 };
export const DATA_CLASSES = ["public", "internal", "pii", "chd", "secret"];
export const COMPONENT_TYPES = [
  "user", "internet", "firewall", "waf", "gateway", "proxy", "lb", "server",
  "app", "api", "db", "store", "queue", "hsm", "ids", "siem", "cloud", "service",
];

// A line without its comment. A hash inside a label belongs to the label, and the
// curly quotes that a phone types are read as the straight ones.
function statement(line) {
  let out = "", open = "";
  for (const ch of line) {
    const kind = ch === '"' ? "straight" : /[\u201c-\u201f]/.test(ch) ? "curly" : "";
    if (ch === "#" && !open) break;
    if (kind && !open) { open = kind; out += '"'; }
    else if (kind && kind === open) { open = ""; out += '"'; }
    else out += ch;
  }
  return out.trim();
}

function tokenize(line) {
  const out = [];
  let i = 0;
  const n = line.length;
  while (i < n) {
    while (i < n && /\s/.test(line[i])) i++;
    if (i >= n) break;
    let tok = "";
    if (line[i] === '"') {
      i++;
      while (i < n && line[i] !== '"') { tok += line[i]; i++; }
      i++;
      out.push({ v: tok, quoted: true });
    } else {
      // a bareword, which may contain a quoted run so that controls="a, b" with
      // spaces survives as a single token
      while (i < n && !/\s/.test(line[i])) {
        if (line[i] === '"') {
          tok += line[i]; i++;
          while (i < n && line[i] !== '"') { tok += line[i]; i++; }
          if (i < n) { tok += line[i]; i++; }
        } else { tok += line[i]; i++; }
      }
      out.push({ v: tok, quoted: false });
    }
  }
  return out;
}

// key=value tokens; a quoted value keeps its spaces (controls="Req 3.4, 4.1").
// What is left over is kept as well, because a word that was skipped is a word the
// review did not read.
function opts(tokens, keys) {
  const o = { unread: [] };
  for (const t of tokens) {
    const s = t.v;
    const eq = s.indexOf("=");
    const k = eq > 0 && !t.quoted ? s.slice(0, eq).toLowerCase() : "";
    if (keys.includes(k)) o[k] = s.slice(eq + 1);
    else o.unread.push(k ? k + "=" : s);
  }
  return o;
}

// controls="a, b, c" arrives as one token whose value may still hold the quotes.
// A list is usually written the way a person says it, naming the scheme once and
// then only the numbers, as in "Req 3.5, 3.6" or "CSCF 1.2, 4.1", so an entry
// that is only a number inherits the prefix of the entry before it.
function parseControls(raw) {
  if (!raw) return [];
  const parts = raw.replace(/^"|"$/g, "").split(",").map((s) => s.trim()).filter(Boolean);
  const out = [];
  let prefix = "";
  for (const p of parts) {
    const m = /^([A-Za-z][A-Za-z.]*)\s+\S/.exec(p);
    if (m) { prefix = m[1] + " "; out.push(p); }
    else if (prefix && /^[0-9]/.test(p)) out.push(prefix + p);
    else out.push(p);
  }
  return out;
}

export function parse(text) {
  const ir = {
    title: "",
    framework: "",
    direction: "LR",
    zones: [],
    components: [],
    flows: [],
    unknown: [], // the words that are not in the language, each with its line and what was read in its place
  };
  const zoneIds = new Set();
  const compIds = new Set();
  const lines = String(text).split("\n");

  for (let ln = 0; ln < lines.length; ln++) {
    const line = statement(lines[ln]);
    if (!line) continue;
    const tokens = tokenize(line);
    const head = tokens[0].v.toLowerCase();
    // on: the zone, the component or the flow that the word belongs to
    const pick = (o, key, known, fallback, on) => {
      const word = (o[key] || fallback).toLowerCase();
      if (known.includes(word)) return word;
      ir.unknown.push({ line: ln + 1, key, word: o[key], read: fallback, known, ...on });
      return fallback;
    };
    const rest = (o, on) => o.unread.forEach((word) => ir.unknown.push({ line: ln + 1, key: "", word, read: "", known: [], ...on }));

    if (head === "title") {
      ir.title = line.slice(line.toLowerCase().indexOf("title") + 5).trim().replace(/^"|"$/g, "");
    } else if (head === "direction" || head === "dir") {
      ir.direction = (tokens[1] ? tokens[1].v : "LR").toUpperCase() === "RL" ? "RL" : "LR";
    } else if (head === "framework") {
      ir.framework = (tokens[1] ? tokens[1].v : "").toLowerCase();
    } else if (head === "zone") {
      if (tokens.length < 2) throw new Error(`line ${ln + 1}: zone needs an id`);
      const id = tokens[1].v;
      const named = tokens[2] && tokens[2].quoted;
      const label = named ? tokens[2].v : id;
      const o = opts(tokens.slice(named ? 3 : 2), ["trust"]);
      const trust = pick(o, "trust", TRUST_LEVELS, "restricted", { zone: id });
      rest(o, { zone: id });
      if (!zoneIds.has(id)) { zoneIds.add(id); ir.zones.push({ id, label, trust }); }
      else { const z = ir.zones.find((x) => x.id === id); z.label = label; z.trust = trust; }
    } else if (head === "component" || head === "node") {
      if (tokens.length < 2) throw new Error(`line ${ln + 1}: component needs an id`);
      const id = tokens[1].v;
      const named = tokens[2] && tokens[2].quoted;
      const label = named ? tokens[2].v : id;
      const o = opts(tokens.slice(named ? 3 : 2), ["zone", "type", "controls"]);
      const type = pick(o, "type", COMPONENT_TYPES, "server", { component: id });
      rest(o, { component: id });
      const controls = parseControls(o.controls);
      const comp = { id, label, zone: o.zone || "", type, controls };
      if (!compIds.has(id)) { compIds.add(id); ir.components.push(comp); }
      else { Object.assign(ir.components.find((x) => x.id === id), comp); }
    } else if (head === "flow" || head === "edge" || tokens.some((t) => t.v === "->")) {
      const arrow = tokens.findIndex((t) => t.v === "->");
      if (arrow < 1) throw new Error(`line ${ln + 1}: a flow needs 'a -> b'`);
      const from = tokens[arrow - 1].v;
      const to = tokens[arrow + 1] ? tokens[arrow + 1].v : "";
      if (!to) throw new Error(`line ${ln + 1}: a flow needs a target after '->'`);
      const after = tokens.slice(arrow + 2);
      const named = after[0] && after[0].quoted;
      const label = named ? after[0].v : "";
      const o = opts(after.slice(named ? 1 : 0), ["data", "controls"]);
      const data = pick(o, "data", DATA_CLASSES, "internal", { flow: ir.flows.length });
      rest(o, { flow: ir.flows.length });
      const controls = parseControls(o.controls);
      ir.flows.push({ from, to, label, data, controls });
    } else {
      throw new Error(`line ${ln + 1}: unknown statement '${tokens[0].v}'`);
    }
  }

  // components referenced by a flow but never declared become plain services
  for (const f of ir.flows) {
    for (const id of [f.from, f.to]) {
      if (!compIds.has(id)) { compIds.add(id); ir.components.push({ id, label: id, zone: "", type: "service", controls: [] }); }
    }
  }
  // a component in an undeclared zone is treated as unzoned
  for (const c of ir.components) if (c.zone && !zoneIds.has(c.zone)) c.zone = "";
  return ir;
}

export function validate(ir) {
  const problems = [];
  const ids = new Set(ir.components.map((c) => c.id));
  for (const f of ir.flows) {
    if (!ids.has(f.from)) problems.push(`flow references unknown component '${f.from}'`);
    if (!ids.has(f.to)) problems.push(`flow references unknown component '${f.to}'`);
  }
  return problems;
}
