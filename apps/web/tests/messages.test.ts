import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const load = (lang: string): Record<string, string> => JSON.parse(readFileSync(`messages/${lang}.json`, "utf8"));
const th = load("th");
const en = load("en");
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(path) ? [path] : [];
  });
}

test("Thai and English have the same keys and placeholders", () => {
  assert.deepEqual(Object.keys(th).sort(), Object.keys(en).sort());
  for (const key of Object.keys(th)) assert.equal(placeholders(th[key]!), placeholders(en[key]!), key);
});

test("every literal translation key used in the UI exists", () => {
  const keys = /["'](?:nav|shell|auth|validation|common|dashboard|kpi|chart|property|autosave|status|action|job|monitor|wizard|problem|accounts|published|websites|method|categories|import|analytics|team|role|subscription|limit|notifications|activity|settings|admin|error|shortlist)\.[A-Za-z_]+["']/g;
  const missing = ["app", "components", "features"]
    .flatMap(sources)
    .flatMap((file) => readFileSync(file, "utf8").match(keys) ?? [])
    .map((match) => match.slice(1, -1))
    .filter((key) => !(key in en));
  assert.deepEqual([...new Set(missing)], []);
});
