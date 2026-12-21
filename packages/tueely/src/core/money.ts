/**
 * Money. Prices are stored as whole numbers in the currency's smallest unit
 * (cents for CAD, nothing smaller for JPY, fils for KWD), so sums never
 * pick up floating-point errors. These turn them back into amounts.
 */

/** How many decimal places a currency uses: 2 for CAD, 0 for JPY, 3 for KWD. */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/**
 * The amount as a plain decimal string, for machines rather than people:
 * minorToDecimal(1795, "CAD") gives "17.95". Search engines read prices in
 * this form. For people, use formatPrice from tueely/ui.
 */
export function minorToDecimal(minor: number, currency: string): string {
  if (!Number.isInteger(minor)) throw new Error(`A price in minor units must be a whole number, got ${minor}.`);
  const digits = currencyDigits(currency);
  const sign = minor < 0 ? "-" : "";
  const text = String(Math.abs(minor)).padStart(digits + 1, "0");
  return digits === 0 ? `${sign}${text}` : `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}`;
}
