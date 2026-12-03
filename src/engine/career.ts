import { levelForXp } from "./levels";
import { activePlayers, companyOf, currentRecord, currentType, members, roleOf } from "./queries";
import type { PlayerState, State } from "./types";

/** Career screen: XP from the company result, role, placing and extras; then roles. */
export function resolveCareer(state: State): void {
  const { xp, levels } = state.balance;
  const record = currentRecord(state);
  const xpFactor = state.balance.roundTypes[currentType(state)].xp;

  for (const p of activePlayers(state)) {
    let gain = 0;
    const company = companyOf(state, p.id);
    if (company) {
      const role = roleOf(state, p.id) ?? "employee";
      const score = record.companyScores[company.id] ?? 0.5;
      const companyXp = Math.round((xp.companyBase + xp.companyScale * (2 * score - 1)) * xpFactor);
      gain += xp.baseline + companyXp * (companyXp >= 0 ? xp.good[role] : xp.bad[role]);
    }
    gain += xp.lifestyle[p.lifestyle];
    if (p.statuses.gym) gain += xp.gymPerRound;
    gain += p.pendingXp.reduce((sum, x) => sum + x.amount, 0);
    if (p.statuses.burnout && gain > 0) gain *= xp.burnoutFactor;
    gain = Math.round(gain);

    const before = { xp: p.xp, level: p.level };
    p.xp = Math.max(0, p.xp + gain);
    p.level = levelForXp(state.balance, p.xp);
    p.pendingXp = [];
    record.career[p.id] = {
      xpBefore: before.xp,
      xpGain: p.xp - before.xp,
      levelBefore: before.level,
      levelAfter: p.level,
    };
    if (p.level !== before.level) {
      state.moments.push({
        kind: p.level > before.level ? "levelUp" : "demoted",
        playerId: p.id,
        from: before.level,
        to: p.level,
        round: state.round,
        screen: state.screen,
      });
    }

    for (const [id, status] of Object.entries(p.statuses)) {
      if (status.roundsLeft === null) continue;
      status.roundsLeft--;
      if (status.roundsLeft <= 0) delete p.statuses[id as keyof typeof p.statuses];
    }
    p.trialRounds = Math.max(0, p.trialRounds - 1);
  }

  for (const company of Object.values(state.companies)) {
    const ranked = (minLevel: number) =>
      members(state, company.id)
        .filter((p) => p.level >= minLevel)
        .sort((a, b) => byPlacingThenXp(state, a, b));

    if (company.ceoId === null) {
      const ceo = ranked(levels.ceo)[0];
      if (ceo) {
        company.ceoId = ceo.id;
        company.cSuiteIds = company.cSuiteIds.filter((id) => id !== ceo.id);
        state.moments.push({
          kind: "newCeo",
          companyId: company.id,
          playerId: ceo.id,
          round: state.round,
          screen: state.screen,
        });
        state.pendingSpins.push({ playerId: ceo.id, trigger: { kind: "newCeo" } });
      }
    }

    const candidates = ranked(levels.cSuite).filter(
      (p) => p.id !== company.ceoId && !company.cSuiteIds.includes(p.id),
    );
    while (company.cSuiteIds.length < levels.cSuiteSlots) {
      const next = candidates.shift();
      if (!next) break;
      company.cSuiteIds.push(next.id);
      const title = cSuiteTitle(state, company.cSuiteIds.length - 1);
      state.moments.push({
        kind: "newCSuite",
        companyId: company.id,
        playerId: next.id,
        title,
        round: state.round,
        screen: state.screen,
      });
      state.pendingSpins.push({ playerId: next.id, trigger: { kind: "newCSuite", title } });
    }
  }
}

export function cSuiteTitle(state: State, index: number): string {
  return state.balance.levels.cSuiteTitles[index] ?? "C-suite";
}

/** Ties for a new role go to the better activity placing this round, then more XP. */
function byPlacingThenXp(state: State, a: PlayerState, b: PlayerState): number {
  const scores = currentRecord(state).scores;
  return (scores[b.id] ?? 0.5) - (scores[a.id] ?? 0.5) || b.xp - a.xp;
}
