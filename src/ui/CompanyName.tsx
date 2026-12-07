import { tiers } from "../content/rounds";
import type { CompanyState } from "../engine";

/** Tier emoji, name and the company's own ticker: "🌱 Rotte AS $RAT". */
export function CompanyName({ company }: { company: CompanyState }) {
  return (
    <>
      {tiers[company.tier].emoji} {company.name}
      {company.ticker && <span className="ticker-tag">${company.ticker}</span>}
    </>
  );
}
