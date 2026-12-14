// Ranks discovered candidates by Wikipedia pageviews (a real fame metric),
// keeping the top N per category. Rewrites candidates4.mjs.
// Usage: node rank-fame.mjs
import { writeFileSync } from "node:fs";
import { CANDIDATES } from "./candidates4.mjs";

const START = "20261101";
const END = "20261130"; // November 2026 (last full month)
const KEEP_PER_CAT = { film: 35, music: 30, sports: 25, history: 30 };

const UA = "PersonalLifeQuizBuild/1.0 (local build script)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pageviews(title, attempt = 0) {
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(title.replace(/ /g, "_"))}/monthly/${START}/${END}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (res.status === 429 && attempt < 4) {
    await sleep(4000 * (attempt + 1));
    return pageviews(title, attempt + 1);
  }
  if (!res.ok) return 0;
  const data = await res.json();
  return (data.items || []).reduce((sum, it) => sum + (it.views || 0), 0);
}

const scored = [];
for (const [title, category] of CANDIDATES) {
  const views = await pageviews(title);
  scored.push({ title, category, views });
  await sleep(250);
}

const kept = [];
for (const cat of Object.keys(KEEP_PER_CAT)) {
  const top = scored
    .filter((s) => s.category === cat)
    .sort((a, b) => b.views - a.views)
    .slice(0, KEEP_PER_CAT[cat]);
  kept.push(...top);
  console.log(`${cat}: kept ${top.length} — top: ${top.slice(0, 8).map((t) => `${t.title} (${t.views})`).join(", ")}`);
}

const body = "export const CANDIDATES = " + JSON.stringify(kept.map((k) => [k.title, k.category]), null, 2) + ";\n";
writeFileSync(new URL("./candidates4.mjs", import.meta.url), body);
console.log(`\nWrote candidates4.mjs with ${kept.length} ranked candidates`);