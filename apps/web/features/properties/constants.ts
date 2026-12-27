export const PROPERTY_TYPES = ["house", "condominium", "townhouse", "apartment", "land", "commercial", "office", "warehouse"] as const;
export const LISTING_TYPES = ["sale", "rent", "sale_rent", "lease_transfer"] as const;
/** Common in Thai listings; people can add their own. Saved as written, whatever the language. */
export const FACILITIES = [
  "แอร์", "เฟอร์นิเจอร์ครบ", "ครัวบิวท์อิน", "เครื่องทำน้ำอุ่น", "ตู้เย็น", "เครื่องซักผ้า", "ทีวี", "อินเทอร์เน็ต/Wi-Fi", "ระเบียง",
  "ที่จอดรถ", "ลิฟต์", "สระว่ายน้ำ", "ฟิตเนส", "สวนส่วนกลาง", "คลับเฮาส์", "สนามเด็กเล่น", "ซาวน่า", "ห้องประชุม", "ร้านสะดวกซื้อ",
  "รปภ. 24 ชม.", "กล้องวงจรปิด", "คีย์การ์ด", "เลี้ยงสัตว์ได้", "ที่ชาร์จรถไฟฟ้า",
] as const;
/** The same limits as the API (`services/images.py` and `max_image_bytes`). */
export const MAX_IMAGES = 30;
export const MAX_IMAGE_MB = 10;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PROPERTY_STATUSES = ["draft", "active", "archived"] as const;
