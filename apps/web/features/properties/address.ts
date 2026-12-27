/** [province, [district, [subdistrict, postal code][]][]][] -- from kongvut/thai-province-data (MIT). */
export type Addresses = [string, [string, [string, string][]][]][];

const BANGKOK = ["กรุงเทพ", "กรุงเทพฯ", "กทม", "กทม.", "Bangkok"];

/** Older properties were typed by hand; the lists hold only full, unprefixed names. */
export const fullProvince = (name: string) => (BANGKOK.includes(name.trim()) ? "กรุงเทพมหานคร" : name.trim().replace(/^(จังหวัด|จ\.)\s*/, ""));
export const bareName = (name: string) => name.trim().replace(/^(เขต|อำเภอ|แขวง|ตำบล|อ\.|ต\.)\s*/, "");

export function choices(all: Addresses, province: string, district: string) {
  const districts = all.find(([name]) => name === province)?.[1] ?? [];
  const subdistricts = districts.find(([name]) => name === district)?.[1] ?? [];
  return { provinces: all.map(([name]) => name), districts: districts.map(([name]) => name), subdistricts };
}
