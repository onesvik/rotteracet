const dollars = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** $12,345, or −$1,200 for debt. */
export function money(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "−" : ""}$${dollars.format(Math.abs(rounded))}`;
}

/** $30k or $1.5k, for price lists with little room; under $1,000 as money(). */
export function shortMoney(amount: number): string {
  if (Math.abs(amount) < 1000) return money(amount);
  const thousands = Math.round(Math.abs(amount) / 100) / 10;
  return `${amount < 0 ? "−" : ""}$${thousands}k`;
}

/** +$1,200 or −$1,200. */
export function signedMoney(amount: number): string {
  return amount > 0 ? `+${money(amount)}` : money(amount);
}

/** +12% or −40%, from a fraction. */
export function signedPercent(fraction: number): string {
  const value = Math.round(fraction * 100);
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}%`;
}

/** The game's first round is Q1 of this year. */
export const START_YEAR = 2027;

/** A round as a fiscal quarter: round 0 is Q1 2027, round 4 is Q1 2028. */
export function quarter(round: number): string {
  return `Q${(round % 4) + 1} ${START_YEAR + Math.floor(round / 4)}`;
}

/** Stock price with cents: $12.50. */
export function stockPrice(value: number): string {
  return `$${value.toFixed(2)}`;
}
