// The file a comparison is drawn in, the words of the review panel, and the local server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";

const bin = new URL("../bin/hisn.mjs", import.meta.url).pathname;
const example = (name) => new URL("../examples/" + name, import.meta.url).pathname;
const panel = {};
vm.runInNewContext(readFileSync(new URL("../docs/app/review.js", import.meta.url), "utf8"), { window: panel });
const summary = panel.HisnReview.summary;
const none = { high: 0, medium: 0, low: 0 };

test("a drawing of a change marks only what changed", () => {
  const out = join(mkdtempSync(join(tmpdir(), "hisn-")), "change.html");
  execFileSync("node", [bin, "diff", example("change/before.hisn"), example("change/after.hisn"), "-o", out]);
  const html = readFileSync(out, "utf8");
  assert.match(html, /opts\.flagged = null/, "red is the colour of what was removed");
  assert.doesNotMatch(html, /"coverage"/, "a comparison has no share of named controls to report");
});

test("the panel counts named controls only where something is drawn", () => {
  const coverage = (components, flows, named) => ({ named, components: { total: components }, flows: { total: flows }, framework: null });
  assert.equal(summary(none, coverage(0, 0, 0)), "Nothing to review yet.");
  assert.equal(summary(none, coverage(2, 1, 67)), "Nothing to flag. Controls are named on 67% of the elements.");
  assert.equal(summary({ high: 2, medium: 1, low: 0 }, null), "2 high, 1 medium.");
});

test("serve opens the page and its About page", async () => {
  const port = 8400 + Math.floor(Math.random() * 1000);
  const server = spawn("node", [bin, "serve", "--port", String(port)]);
  try {
    await new Promise((ready) => server.stdout.once("data", ready));
    for (const path of ["/", "/about/", "/about/ar/"]) {
      const r = await fetch("http://127.0.0.1:" + port + path);
      assert.equal(r.status, 200, path);
      assert.match(r.headers.get("content-type"), /text\/html/, path);
    }
  } finally { server.kill(); }
});
