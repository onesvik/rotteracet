import { SCREENS, type Action, type Game, type State } from "../engine";

/** What players and CEOs order on the decisions screen. Votes and GM powers are not orders. */
const ORDERS = [
  "buyStock",
  "sellStock",
  "buyBusiness",
  "sellBusiness",
  "setLifestyle",
  "treat",
  "callVote",
  "splitBonus",
  "investTreasury",
  "divestTreasury",
  "fire",
  "hire",
  "offer",
] as const;
export type Order = Extract<Action, { type: (typeof ORDERS)[number] }>;

const isOrder = (action: Action): action is Order =>
  (ORDERS as readonly string[]).includes(action.type);

/** The orders entered in a round (0 = first), oldest first. */
export function ordersIn(game: Game, round: number): Order[] {
  let advances = 0;
  const orders: Order[] = [];
  for (const action of game.actions) {
    if (action.type === "advance") advances++;
    else if (Math.floor(advances / SCREENS.length) === round && isOrder(action)) {
      orders.push(action);
    }
  }
  return orders;
}

/** Whose card an order belongs on: the player, or the CEO for a company order. */
export function orderedBy(order: Order, state: State): string | null {
  if ("challengerId" in order) return order.challengerId;
  if ("companyId" in order) return state.companies[order.companyId]?.ceoId ?? null;
  return order.playerId;
}
