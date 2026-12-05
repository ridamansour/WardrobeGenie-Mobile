/**
 * Prices, in the user's own locale.
 *
 * The catalogue holds whole units, so the fraction digits are forced to zero:
 * `Intl` would otherwise render ₪290 as "₪290.00", which reads like a price
 * with hidden precision rather than a shelf price.
 *
 * The locale comes from the active language, so switching to Arabic switches
 * the digits and the position of the currency sign with it.
 */
export function formatPrice(amount: number, currency: string, locale?: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(amount);
  } catch {
    // An unknown currency code should cost the symbol, not the price.
    return `${amount}`;
  }
}
