import { report } from "./report";
import { simulateGame, type PartySize } from "./simulate";

// pnpm sim [games] [companies players], e.g. pnpm sim 1000 4 12-16
const games = Number(process.argv[2] ?? 500);
const [companies, players] = process.argv.slice(3);
const [min, max = min] = (players ?? "").split("-").map(Number);
const size: PartySize | undefined =
  companies && min ? { companies: Number(companies), players: [min, max ?? min] } : undefined;
if (size) console.log(`${size.companies} companies, ${size.players.join("-")} players`);
const stats = Array.from({ length: games }, (_, i) => simulateGame(`sim-${i}`, undefined, size));
console.log(report(stats));
