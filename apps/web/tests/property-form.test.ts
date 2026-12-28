import { validNationalId } from "../features/properties/national-id.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bareName, choices, fullProvince, type Addresses } from "../features/properties/address.ts";
import { bahtText } from "../lib/baht-text.ts";

test("prices are written out in Thai", () => {
  assert.equal(bahtText("8000000"), "แปดล้านบาทถ้วน");
  assert.equal(bahtText("549000"), "ห้าแสนสี่หมื่นเก้าพันบาทถ้วน");
  assert.equal(bahtText("27900021"), "ยี่สิบเจ็ดล้านเก้าแสนยี่สิบเอ็ดบาทถ้วน");
  assert.equal(bahtText("11000001"), "สิบเอ็ดล้านหนึ่งบาทถ้วน");
  assert.equal(bahtText("1000000000000"), "หนึ่งล้านล้านบาทถ้วน");
  assert.equal(bahtText("10.50"), "สิบบาทห้าสิบสตางค์");
  for (const none of ["", "0", "abc", "-5"]) assert.equal(bahtText(none), "");
});

test("addresses cover the country and give the postal code", () => {
  const all = JSON.parse(readFileSync("public/thai-addresses.json", "utf8")) as Addresses;
  assert.equal(all.length, 77);
  const { districts, subdistricts } = choices(all, "กรุงเทพมหานคร", "คลองเตย");
  assert.equal(districts.length, 50);
  assert.deepEqual(subdistricts.find(([name]) => name === "พระโขนง"), ["พระโขนง", "10110"]);
  for (const [, list] of all) for (const [, subs] of list) assert.ok(subs.length && subs.every(([, zip]) => /^\d{5}$/.test(zip)));
});

test("hand-typed places match the lists", () => {
  assert.equal(fullProvince("กรุงเทพฯ"), "กรุงเทพมหานคร");
  assert.equal(fullProvince("จังหวัดตราด"), "ตราด");
  assert.equal(bareName("เขตบางแค"), "บางแค");
  assert.equal(bareName("เมืองตราด"), "เมืองตราด");
});

test("a national ID is checked by its last digit", () => {
  assert.equal(validNationalId("1-2345-67890-12-1"), true);
  for (const wrong of ["1234567890122", "123456789012", "", "123456789012a"]) assert.equal(validNationalId(wrong), false);
});
