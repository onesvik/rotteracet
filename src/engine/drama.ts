import { xpToReach } from "./levels";
import {
  addCash,
  currentRecord,
  equityValue,
  getCompany,
  getPlayer,
  members,
  salaryOf,
} from "./queries";
import { giveStatus } from "./wheel";
import type { State } from "./types";

/** Leaves the current company, if any. Equity is paid out at company value. */
export function leaveCompany(state: State, playerId: string): void {
  const p = getPlayer(state, playerId);
  if (p.companyId === null) return;
  addCash(state, playerId, "equity", equityValue(state, playerId));
  const company = getCompany(state, p.companyId);
  if (company.ceoId === playerId) company.ceoId = null;
  company.cSuiteIds = company.cSuiteIds.filter((id) => id !== playerId);
  if (company.bonusSplit) delete company.bonusSplit[playerId];
  p.companyId = null;
  p.trialRounds = 0;
}

function joinCompany(state: State, playerId: string, companyId: string, signOn: number): void {
  const p = getPlayer(state, playerId);
  const company = getCompany(state, companyId);
  const from = p.companyId;
  leaveCompany(state, playerId);
  p.companyId = companyId;
  p.trialRounds = state.balance.company.trialRounds;
  company.treasury -= signOn;
  addCash(state, playerId, "signOn", signOn);
  state.moments.push({
    kind: "hired",
    companyId,
    playerId,
    from,
    signOn,
    round: state.round,
    screen: state.screen,
  });
}

export function fire(state: State, companyId: string, playerId: string): void {
  const company = getCompany(state, companyId);
  const ceoId = company.ceoId ?? "";
  const severance = Math.min(
    Math.max(0, company.treasury),
    getPlayer(state, playerId).level * state.balance.drama.severancePerLevel,
  );
  company.treasury -= severance;
  addCash(state, playerId, "severance", severance);
  leaveCompany(state, playerId);
  currentRecord(state).fired.push(companyId);
  state.moments.push({
    kind: "fired",
    companyId,
    playerId,
    by: ceoId,
    round: state.round,
    screen: state.screen,
  });
  state.pendingSpins.push({ playerId, trigger: { kind: "fired", by: ceoId } });
}

export function hire(state: State, companyId: string, playerId: string, signOn: number): void {
  joinCompany(state, playerId, companyId, signOn);
}

export function offer(
  state: State,
  companyId: string,
  playerId: string,
  signOn: number,
  accepted: boolean,
): void {
  if (accepted) {
    joinCompany(state, playerId, companyId, signOn);
    return;
  }
  state.moments.push({
    kind: "offerDeclined",
    companyId,
    playerId,
    signOn,
    round: state.round,
    screen: state.screen,
  });
}

export function callVote(state: State, companyId: string, challengerId: string): void {
  getCompany(state, companyId).voteUsed = true;
  addCash(state, challengerId, "vote", -state.balance.drama.voteCost);
  state.vote = { companyId, challengerId, votes: {} };
}

/**
 * A majority of all members (missing votes count as no) removes the CEO. The challenger
 * takes over if eligible, otherwise the highest-level eligible member, otherwise nobody.
 */
export function closeVote(state: State): void {
  const vote = state.vote;
  if (!vote) return;
  state.vote = null;
  const company = getCompany(state, vote.companyId);
  const staff = members(state, company.id);
  const yes = staff.filter((p) => vote.votes[p.id] === true).length;
  const passed = yes > staff.length / 2 && company.ceoId !== null;
  state.moments.push({
    kind: "vote",
    companyId: company.id,
    challengerId: vote.challengerId,
    yes,
    no: staff.length - yes,
    passed,
    round: state.round,
    screen: state.screen,
  });
  if (!passed || company.ceoId === null) return;

  const ousted = getPlayer(state, company.ceoId);
  company.ceoId = null;
  const level = Math.max(1, ousted.level - state.balance.drama.demotionLevels);
  state.moments.push({
    kind: "demoted",
    playerId: ousted.id,
    from: ousted.level,
    to: level,
    round: state.round,
    screen: state.screen,
  });
  ousted.level = level;
  ousted.xp = xpToReach(state.balance, level);

  const eligible = staff
    .filter((p) => p.id !== ousted.id && p.level >= state.balance.levels.ceo)
    .sort((a, b) => b.level - a.level || b.xp - a.xp);
  const challenger = eligible.find((p) => p.id === vote.challengerId);
  const next = challenger ?? eligible[0];
  if (next) {
    company.ceoId = next.id;
    company.cSuiteIds = company.cSuiteIds.filter((id) => id !== next.id);
    state.moments.push({
      kind: "newCeo",
      companyId: company.id,
      playerId: next.id,
      round: state.round,
      screen: state.screen,
    });
  }
  state.pendingSpins.push({ playerId: ousted.id, trigger: { kind: "votedOut" } });
  if (next) state.pendingSpins.push({ playerId: next.id, trigger: { kind: "newCeo" } });
}

export function babyChoice(state: State, playerId: string, choice: "hush" | "raise"): void {
  state.pendingBabies = state.pendingBabies.filter((id) => id !== playerId);
  const p = getPlayer(state, playerId);
  if (choice === "hush") {
    addCash(state, playerId, "hush", -state.balance.baby.hushSalaries * salaryOf(state, playerId));
    p.hushRound = state.round;
    return;
  }
  giveStatus(state, playerId, "parent", null);
  state.moments.push({
    kind: "parent",
    playerId,
    round: state.round,
    screen: state.screen,
  });
}
