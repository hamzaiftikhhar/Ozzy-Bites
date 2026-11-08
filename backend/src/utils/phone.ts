/**
 * Phone normalisation to E.164. Deliberately small (no libphonenumber): accepts
 *   +923001234567, 00923001234567, 923001234567, 03001234567, "0300 123 4567"
 * Local numbers starting with a single 0 get the store's default calling code.
 */
export function normalizePhone(input: string, defaultCallingCode: string): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 32) return null;
  if (!/^[+\d\s\-().]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.indexOf('+') > 0) return null;

  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = defaultCallingCode + digits.slice(1);
  else if (defaultCallingCode === '92' && digits.length === 10 && digits.startsWith('3')) {
    // Pakistani mobile typed without the trunk 0 (3001234567)
    digits = defaultCallingCode + digits;
  } else if (!digits.startsWith(defaultCallingCode)) {
    // Without "+"/"00" we only accept the store's own country code.
    return null;
  }

  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;

  // Pakistan mobile numbers: +92 3XX XXXXXXX (12 digits). WhatsApp OTP needs a mobile.
  if (digits.startsWith('92') && !/^923\d{9}$/.test(digits)) return null;

  return `+${digits}`;
}

/** Mask for logs / admin views: +92300*****67 */
export function maskPhone(e164: string): string {
  if (e164.length <= 6) return '***';
  return `${e164.slice(0, 6)}${'*'.repeat(Math.max(0, e164.length - 8))}${e164.slice(-2)}`;
}
