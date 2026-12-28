import assert from "node:assert/strict";
import { test } from "node:test";
import { siteUrl, sortSites } from "../features/publishing/sites.ts";

const web = (key: string, more = {}) => ({ key, name: key, isTrial: false, isDemo: false, ...more }) as never;
const site = (domain: string, stage: string, more = {}) => ({ domain, stage, key: null, canTrial: false, ...more }) as never;
const account = (websiteKey: string, status = "connected") => ({ websiteKey, status }) as never;

test("every website lands in one group, and closed ones in none", () => {
  const groups = sortSites(
    [web("a.com"), web("b.com"), web("try.com", { isTrial: true }), web("new.com", { isTrial: true }), web("blocked.com", { isTrial: true })],
    [
      site("a.com", "ready", { key: "a.com" }), site("b.com", "ready", { key: "b.com" }),
      site("try.com", "testing", { key: "try.com" }), site("new.com", "testing", { key: "new.com", canTrial: true }),
      site("blocked.com", "testing", { key: "blocked.com" }), site("wait.com", "waiting"),
      site("9teedin.com", "unavailable"), site("closed.com", "unavailable"),
    ],
    [account("a.com"), account("b.com", "error"), account("try.com")],
  );
  const keys = (list: { key: string }[]) => list.map((w) => w.key);
  assert.deepEqual(keys(groups.ready), ["a.com"]);
  assert.deepEqual(keys(groups.trial), ["try.com"]);
  assert.deepEqual(keys(groups.unconnected), ["b.com", "new.com"]);
  assert.deepEqual(groups.byHand.map((s) => s.domain), ["blocked.com", "wait.com", "9teedin.com"]);
});

test("a line with two addresses opens the first", () => {
  assert.equal(siteUrl("one.com / two.com"), "https://one.com");
  assert.match(siteUrl("facebook.com"), /marketplace/);
});
