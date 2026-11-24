export const COUNTRY_CODES = [
  {code: '+234', label: 'NG +234'},
  {code: '+1', label: 'US/CA +1'},
  {code: '+44', label: 'UK +44'},
] as const;

export type CountryCode = (typeof COUNTRY_CODES)[number]['code'];

/** Strip spaces, dashes, and parentheses from national number digits. */
export function sanitizeNationalNumber(raw: string): string {
  return raw.replace(/[\s\-().]/g, '');
}

/**
 * Validate national digits (7–11) after country code.
 * Returns E.164-style full phone or null if invalid.
 */
export function buildFullPhone(
  countryCode: string,
  nationalRaw: string,
): string | null {
  const national = sanitizeNationalNumber(nationalRaw);
  if (!/^\d{7,11}$/.test(national)) {
    return null;
  }
  const dial = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  return `${dial}${national}`;
}

/** Display helper: country prefix + masked middle + last 4 (safe for UI). */
export function maskPhone(fullPhone: string): string {
  const match = fullPhone.match(/^(\+\d{1,3})(\d+)(\d{4})$/);
  if (!match) {
    return 'your phone';
  }
  return `${match[1]} ••• ${match[3]}`;
}
