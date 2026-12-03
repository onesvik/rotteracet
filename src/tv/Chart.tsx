/** A price line over every round so far; the last move is drawn in green or red. */
export function Chart({ prices }: { prices: number[] }) {
  if (prices.length < 2) return null;
  const width = 100;
  const height = 40;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const points = prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * width;
    const y = height - 2 - ((p - min) / span) * (height - 4);
    return [x, y] as const;
  });
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  const up = (prices[prices.length - 1] ?? 0) >= (prices[prices.length - 2] ?? 0);
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <polyline points={line} fill="none" stroke="var(--muted)" strokeWidth="1" />
      {last && before && (
        <line
          x1={before[0]}
          y1={before[1]}
          x2={last[0]}
          y2={last[1]}
          stroke={up ? "var(--good)" : "var(--bad)"}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
