/** 13 digits, of which the last one checks the others. Dashes and spaces are fine. */
export function validNationalId(value: string): boolean {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^\d{13}$/.test(digits)) return false;
  const total = [...digits.slice(0, 12)].reduce((sum, d, i) => sum + Number(d) * (13 - i), 0);
  return (11 - (total % 11)) % 10 === Number(digits[12]);
}
