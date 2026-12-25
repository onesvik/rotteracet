import type { CompanyState } from "../engine";

/** The team's name and its own ticker: "Rotte AS $RAT". */
export function CompanyName({ company }: { company: CompanyState }) {
  return (
    <>
      {company.name}
      {company.ticker && <span className="ticker-tag">${company.ticker}</span>}
    </>
  );
}
