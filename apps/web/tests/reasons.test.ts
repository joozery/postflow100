import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { reasonKey } from "../features/admin/reasons.ts";

const th = JSON.parse(readFileSync("messages/th.json", "utf8")) as Record<string, string>;

test("engine messages get a translated reason, also with a retry note behind them", () => {
  const cases: Record<string, string> = {
    "Sign-in failed. Check the username and password": "signIn",
    "The website asks for CAPTCHA or OTP. Sign in yourself, then resume": "captcha",
    "The membership has expired": "membership",
    "MISSING_FIELD:title; UNSUPPORTED_PROVINCE": "data",
    "The listing form did not look as expected. Retrying in 30s": "changed",
    "The website asked us to slow down": "busy",
    "The listing was created, but the website stored only 2 of 5 photos": "upload",
    "Unexpected error (KeyError)": "unexpected",
  };
  for (const [message, name] of Object.entries(cases)) {
    assert.equal(reasonKey(message), `adm.why_${name}`, message);
    assert.ok(th[`adm.why_${name}`], name);
  }
});

test("a message in the website's own words is left alone", () => {
  assert.equal(reasonKey("หมวดนี้ปิดรับประกาศ"), null);
});
