const dollars = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** $12,345, or −$1,200 for debt. */
export function money(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "−" : ""}$${dollars.format(Math.abs(rounded))}`;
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

/** Stock price with cents: $12.50. */
export function stockPrice(value: number): string {
  return `$${value.toFixed(2)}`;
}
