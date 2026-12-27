const DIGITS = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const PLACES = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

function words(digits: string): string {
  const text = digits.replace(/^0+/, "");
  if (text.length > 6) return `${words(text.slice(0, -6))}ล้าน${words(text.slice(-6))}`;
  return [...text].map((digit, index) => {
    const place = text.length - index - 1;
    if (digit === "0") return "";
    if (place === 1 && digit === "1") return "สิบ";
    if (place === 1 && digit === "2") return "ยี่สิบ";
    if (place === 0 && digit === "1" && text.length > 1) return "เอ็ด";
    return DIGITS[Number(digit)]! + PLACES[place]!;
  }).join("");
}

/** 1250000 -> "หนึ่งล้านสองแสนห้าหมื่นบาทถ้วน"; "" when there is no price to write out. */
export function bahtText(value: string): string {
  const amount = Number(value);
  if (value.trim() === "" || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) return "";
  const [baht = "0", satang = "00"] = amount.toFixed(2).split(".");
  const whole = words(baht);
  const part = words(satang);
  if (!whole && !part) return "";
  return `${whole ? `${whole}บาท` : ""}${part ? `${part}สตางค์` : "ถ้วน"}`;
}
