// Price component, uses Intl.NumberFormat.
export interface PriceProps {
  /** In the currency's smallest unit: cents for CAD, shillings for KES. */
  readonly minor: number;
  readonly currency: string;
  readonly locale: string;
  readonly className?: string;
}

export function formatPrice(minor: number, currency: string, locale: string): string {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(minor / 10 ** digits);
}

export function Price({ minor, currency, locale, className }: PriceProps) {
  return <span className={className}>{formatPrice(minor, currency, locale)}</span>;
}
