// Course certificate prices, shared by the Worker (worker/certs.ts, which charges) and the pages
// (which only show). All amounts in whole rupees. Change prices, the sale or the bundle tiers here only.
export const CERT_REGULAR = 999;
export const CERT_SALE = 399;
export const SALE_NAME = 'New Year sale';
/** The sale ends at the end of this day, India time; after it the price is CERT_REGULAR by itself. */
export const SALE_ENDS = Date.parse('2027-01-10T23:59:59+05:30');
export const SALE_ENDS_LABEL = '10 January';

/** Bundle discounts: [at least this many courses, percent off]. Biggest first. */
export const TIERS: [number, number][] = [[6, 50], [5, 40], [4, 30], [3, 20], [2, 10]];
export const MAX_COURSES = 40;

export const onSale = (now = Date.now()) => now <= SALE_ENDS;
export const unitPrice = (now = Date.now()) => (onSale(now) ? CERT_SALE : CERT_REGULAR);
export const discountFor = (n: number) => TIERS.find(([min]) => n >= min)?.[1] ?? 0;

export type Quote = { count: number; each: number; subtotal: number; pct: number; total: number; sale: boolean };

/** The price of `count` certificates bought together. The total is rounded to whole rupees. */
export function quote(count: number, now = Date.now()): Quote {
  const each = unitPrice(now), subtotal = each * count, pct = discountFor(count);
  return { count, each, subtotal, pct, total: Math.round(subtotal * (100 - pct) / 100), sale: onSale(now) };
}

export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
