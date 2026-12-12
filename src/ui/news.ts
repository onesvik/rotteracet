import { eventPhrases, nudgeReasons, numberWords, statusNouns } from "../content/news";
import { ordinal, rng, type PriceReason, type State } from "../engine";
import { signedPercent } from "./format";

export interface Headline {
  companyId: string;
  ticker: string;
  /** The price change, 0.1 = +10%. */
  change: number;
  /** Why, in the paper's words: "two alcoholics and last in Beer pong". */
  why: string;
  text: string;
}

function phrase(state: State, round: number, companyId: string, reason: PriceReason): string {
  const record = state.rounds[round];
  const name = (id: string | null) => (id ? (state.players[id]?.name ?? "someone") : "someone");
  switch (reason.part) {
    case "activity": {
      const act = record?.activityName ?? "the activity";
      const { place, expected, entrants } = reason;
      if (place === 1) {
        return expected === 1
          ? `won ${act}, as everyone expected`
          : `came from behind to win ${act}`;
      }
      if (place === entrants) {
        return expected === 1 ? `last in ${act} as the favourite` : `last in ${act}`;
      }
      const vs =
        expected > place
          ? ", better than expected"
          : expected < place
            ? ", worse than expected"
            : "";
      return `${ordinal(place)} in ${act}${vs}`;
    }
    case "statuses": {
      const [one, many] = statusNouns[reason.status];
      return `${numberWords[reason.count] ?? reason.count} ${reason.count === 1 ? one : many}`;
    }
    case "events":
      return eventPhrases[reason.event].replaceAll("{name}", name(reason.playerId));
    case "market":
      return reason.amount >= 0
        ? "a good day for the whole market"
        : "a bad day for the whole market";
    case "gm":
      return rng(state.seed, "headline", round, companyId).pick(nudgeReasons[reason.nudge]);
  }
}

/**
 * One headline per company for a round's market, from the engine's own numbers, so the
 * text is always true. The biggest reason leads; a second one that pushed the same way
 * and at least half as hard joins it. Biggest moves first.
 */
export function headlines(state: State, round: number): Headline[] {
  const moves = state.rounds[round]?.moves;
  if (!moves) return [];
  return Object.entries(moves)
    .flatMap(([companyId, move]) => {
      const company = state.companies[companyId];
      if (!company) return [];
      const change = move.to / move.from - 1;
      const sign = Math.sign(change) || 1;
      const ranked = move.reasons
        .filter((r) => Math.sign(r.amount) === sign && r.amount !== 0)
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
      const [first, second] = Math.abs(change) < 0.005 ? [] : ranked;
      const parts = first
        ? [
            first,
            ...(second && Math.abs(second.amount) >= Math.abs(first.amount) / 2 ? [second] : []),
          ]
        : [];
      const why =
        parts.length > 0
          ? parts.map((r) => phrase(state, round, companyId, r)).join(" and ")
          : "a quiet quarter";
      const text = `${company.ticker} ${signedPercent(change)}: ${why}`;
      return [{ companyId, ticker: company.ticker, change, why, text }];
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}
