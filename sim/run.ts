import { report } from "./report";
import { simulateGame } from "./simulate";

const games = Number(process.argv[2] ?? 500);
const stats = Array.from({ length: games }, (_, i) => simulateGame(`sim-${i}`));
console.log(report(stats));
