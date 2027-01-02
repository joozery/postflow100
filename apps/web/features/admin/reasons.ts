/** The engine reports in English. These are the causes an admin meets; the first match wins. */
const REASONS: [RegExp, string][] = [
  [/captcha|\bOTP\b|^Verification appeared/i, "captcha"],
  [/^Sign-in failed|^Username and password are required/, "signIn"],
  [/^The membership has expired/, "membership"],
  [/^This property is already listed/, "duplicate"],
  [/^Account was disconnected/, "account"],
  [/^Property no longer exists/, "property"],
  [/^(MISSING_FIELD|UNSUPPORTED_)/, "data"],
  [/^This website needs at least \d+ photos/, "photos"],
  [/^The photos took too long|the website stored only/, "upload"],
  [/^The website asked us to slow down/, "busy"],
  [/^The job timed out/, "timeout"],
  [/^The worker stopped responding/, "worker"],
  [/^Unexpected error/, "unexpected"],
  [/^Integration is not available|^The website does not support|is not built yet/, "unsupported"],
  [/^The sign-in form|^The listing form|^The website (did not|keeps clearing|has no single choice)|^The website's text box/, "changed"],
];

/** The translation key for a message, or null when only the website's own words explain it. */
export function reasonKey(message: string): string | null {
  const found = REASONS.find(([pattern]) => pattern.test(message));
  return found ? `adm.why_${found[1]}` : null;
}
