import { report } from "./report";
import { simulateGame, type PartySize } from "./simulate";

// pnpm sim [games] [companies players] [skills], e.g. pnpm sim 1000 4 12-16 skills
const args = process.argv.slice(2);
const skills = args.includes("skills");
const [games = "500", companies, players] = args.filter((a) => a !== "skills");
const [min, max = min] = (players ?? "").split("-").map(Number);
const size: PartySize | undefined =
  companies && min ? { companies: Number(companies), players: [min, max ?? min] } : undefined;
if (size) console.log(`${size.companies} companies, ${size.players.join("-")} players`);
if (skills) console.log("Skills: strong or weak at activities, smart, blind or passive with money");
const stats = Array.from({ length: Number(games) }, (_, i) =>
  simulateGame(`sim-${i}`, undefined, { size, skills }),
);
console.log(report(stats));
