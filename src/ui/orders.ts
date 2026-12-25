import { SCREENS, type Action, type Game, type State } from "../engine";

/** What teams order before the activity. GM powers are not orders. */
const ORDERS = ["bet", "fire", "treat"] as const;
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

/** Whose card an order belongs on: the team that made it. */
export function orderedBy(order: Order, state: State): string | null {
  if ("companyId" in order) return order.companyId;
  return state.players[order.playerId]?.companyId ?? null;
}
