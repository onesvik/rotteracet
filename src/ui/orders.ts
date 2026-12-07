import { SCREENS, type Action, type Game, type State } from "../engine";

/** What companies order on the decisions screen, and coups. Votes and GM powers are not. */
const ORDERS = [
  "buyStock",
  "sellStock",
  "buyBusiness",
  "sellBusiness",
  "moveOffice",
  "treat",
  "fire",
  "splitBonus",
  "offer",
  "stageCoup",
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

/** Whose card an order belongs on: the company that made it. */
export function orderedBy(order: Order, state: State): string | null {
  if ("companyId" in order) return order.companyId;
  const playerId = "challengerId" in order ? order.challengerId : order.playerId;
  return state.players[playerId]?.companyId ?? null;
}
