// Scores Atlas search: is a right answer in the top 5?  node scripts/search-eval.mjs [--misses]
import fs from "node:fs";
import { indexEntry, rank } from "../src/lib/searchCore.js";
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const pool = read("../../backend/seed/atlas-seed.json").map((e, i) => indexEntry({ ...e, id: i + 1 }));
const cases = read("./search-eval.json");
for (const set of ["tune", "held"]) {
  let top5 = 0;
  for (const [q, right] of cases[set]) {
    const found = rank(pool, q).items.slice(0, 5);
    if (found.some((e) => right.some((r) => e.link.includes(r)))) top5++;
    else if (process.argv.includes("--misses")) console.log(`  miss (${set}) "${q}" -> ${found.map((e) => e.title).join(", ") || "nothing"}`);
  }
  console.log(`${set}: ${top5}/${cases[set].length}`);
}
