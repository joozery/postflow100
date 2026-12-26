/** Logos in public/banks are from omise/banks-logo (MIT); marks belong to the banks. */
export const BANKS = [
  { code: "kbank", color: "#138f2d", th: "ธนาคารกสิกรไทย", en: "Kasikornbank" },
  { code: "scb", color: "#4e2e7f", th: "ธนาคารไทยพาณิชย์", en: "Siam Commercial Bank" },
  { code: "bbl", color: "#1e4598", th: "ธนาคารกรุงเทพ", en: "Bangkok Bank" },
  { code: "ktb", color: "#1ba5e1", th: "ธนาคารกรุงไทย", en: "Krungthai Bank" },
  { code: "bay", color: "#fec43b", th: "ธนาคารกรุงศรีอยุธยา", en: "Bank of Ayudhya" },
  { code: "ttb", color: "#ecf0f1", th: "ธนาคารทหารไทยธนชาต", en: "TMBThanachart Bank" },
  { code: "gsb", color: "#eb198d", th: "ธนาคารออมสิน", en: "Government Savings Bank" },
  { code: "baac", color: "#4b9b1d", th: "ธ.ก.ส.", en: "BAAC" },
  { code: "ghb", color: "#f57d23", th: "ธนาคารอาคารสงเคราะห์", en: "Government Housing Bank" },
  { code: "uob", color: "#0b3979", th: "ธนาคารยูโอบี", en: "UOB (Thai)" },
  { code: "cimb", color: "#7e2f36", th: "ธนาคารซีไอเอ็มบี ไทย", en: "CIMB Thai Bank" },
  { code: "kk", color: "#199cc5", th: "ธนาคารเกียรตินาคินภัทร", en: "Kiatnakin Phatra Bank" },
  { code: "tisco", color: "#12549f", th: "ธนาคารทิสโก้", en: "Tisco Bank" },
  { code: "lhb", color: "#6d6e71", th: "ธนาคารแลนด์ แอนด์ เฮ้าส์", en: "LH Bank" },
  { code: "tcrb", color: "#0a4ab3", th: "ธนาคารไทยเครดิต", en: "Thai Credit Bank" },
  { code: "ibank", color: "#184615", th: "ธนาคารอิสลามแห่งประเทศไทย", en: "Islamic Bank of Thailand" },
  { code: "icbc", color: "#c50f1c", th: "ธนาคารไอซีบีซี (ไทย)", en: "ICBC (Thai)" },
] as const;

export const findBank = (code?: string) => BANKS.find((b) => b.code === code);

/** 1234567890 -> 123-4-56789-0 (the usual 10-digit Thai layout). */
export const formatAccount = (value: string) =>
  /^\d{10}$/.test(value) ? value.replace(/(\d{3})(\d)(\d{5})(\d)/, "$1-$2-$3-$4") : value;
