import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const bin = new URL("../bin/hisn.mjs", import.meta.url).pathname;
const run = (args) => execFileSync("node", [bin, ...args], { encoding: "utf8" });

test("report writes a markdown review with summary, findings, coverage, zones, and a sign off", () => {
  const dir = mkdtempSync(join(tmpdir(), "hisn-"));
  const src = join(dir, "t.hisn");
  writeFileSync(src, 'title Test\nframework pci\nzone pub "Public" trust=untrusted\nzone cde "Cardholder data" trust=secure\ncomponent web "Web" zone=pub type=app\ncomponent db "Vault" zone=cde type=db controls="Req 3.4"\nflow web -> db "store" data=chd\n');
  const out = join(dir, "r.md");
  const log = run(["report", src, "-o", out]);
  assert.match(log, /wrote .*r\.md/);
  const md = readFileSync(out, "utf8");
  for (const h of ["# Blueprint review report: Test", "## Summary", "## Findings", "## Framework coverage", "## Zones", "## What this report means", "## Sign off"]) assert.ok(md.includes(h), h);
  assert.match(md, /\| high \|/, "an uncontrolled sensitive flow across trust levels is a high finding in the table");
  assert.ok(md.includes("| Cardholder data | secure | Vault |"), "zones table lists components");
});

test("report speaks arabic with --lang ar", () => {
  const dir = mkdtempSync(join(tmpdir(), "hisn-"));
  const src = join(dir, "t.hisn");
  writeFileSync(src, 'title اختبار\nzone a "عام" trust=untrusted\ncomponent u "مستخدم" zone=a type=user\n');
  const md = run(["report", src, "--lang", "ar"]);
  assert.ok(md.includes("# تقرير مراجعة المخطط: اختبار") && md.includes("## الاعتماد") && md.includes("غير موثوق"), "arabic headings and trust names");
});

test("the arabic report says every finding in arabic", () => {
  const dir = mkdtempSync(join(tmpdir(), "hisn-"));
  const src = join(dir, "t.hisn");
  writeFileSync(src, 'title t\nzone a "عام" trust=untrusted\nzone b "آمن" trust=secure\ncomponent u "المتجر" zone=a type=app\ncomponent d "المخزن" zone=b type=db\ncomponent l "وحيد" zone=b type=app\ncomponent o "خارج" type=app\n' +
    'flow u -> d "x" data=chd\nflow u -> l2 "y" data=pii\nflow d -> u "z" data=secret\nflow l2 -> o "w"\nflow d -> u "v"\n');
  const md = run(["report", src, "--lang", "ar"]);
  const part = md.slice(md.indexOf("## الملاحظات"), md.indexOf("## المناطق"));
  assert.ok(part.split("\n").length > 9, "several findings");
  assert.ok(!/[a-z]{4,}/i.test(part), part.match(/[a-z]{4,}/i));
  assert.ok(!/undefined/.test(md));
});

test("a report without a finding says so in both languages", () => {
  const dir = mkdtempSync(join(tmpdir(), "hisn-"));
  const src = join(dir, "t.hisn");
  writeFileSync(src, 'title t\nzone a "A" trust=secure\ncomponent x "X" zone=a type=app\ncomponent y "Y" zone=a type=app\nflow x -> y "z"\n');
  assert.ok(run(["report", src]).includes("Nothing to flag"));
  assert.ok(run(["report", src, "--lang", "ar"]).includes("لا توجد ملاحظات"));
});

test("the arabic report names a word that is not in the language", () => {
  const dir = mkdtempSync(join(tmpdir(), "hisn-"));
  const src = join(dir, "t.hisn");
  writeFileSync(src, 'title t\nzone a "عام" trust=secur\ncomponent x "التطبيق" zone=a type=database\ncomponent y "المخزن" zone=a type=db contrls="Req 3.5"\nflow x -> y "يحفظ" data=pan\n');
  const md = run(["report", src, "--lang", "ar"]);
  assert.equal(md.split("كلمة في الملف غير معروفة").length - 1, 4);
  assert.ok(md.includes("data=pan") && md.includes("المسار من التطبيق إلى المخزن") && md.includes("contrls="));
  assert.ok(!/undefined/.test(md));
});
