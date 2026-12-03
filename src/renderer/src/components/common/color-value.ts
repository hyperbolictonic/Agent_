/** A custom colour is exactly `#` plus six hexadecimal digits, any case. */
const HEX_PATTERN = /^#[0-9a-f]{6}$/i

/** True when the value is a six-digit `#rrggbb` hex colour. */
export function isHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && HEX_PATTERN.test(value)
}

/** Lowercase a valid hex colour; anything else, including legacy tokens, is not emitted. */
export function normalizeHexColor(value: string | null | undefined): string | null {
  return isHexColor(value) ? value.toLowerCase() : null
}
