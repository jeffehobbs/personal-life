// Discovers candidate page titles that likely have a "Personal life" section,
// via Wikipedia search: insource phrase match + occupation category filter.
// Relevance ordering acts as a rough fame proxy; we take the top N per query.
// Writes candidates4.mjs as [[title, category], ...]
import { writeFileSync } from "node:fs";
import { CANDIDATES as C1 } from "./candidates.mjs";
import { CANDIDATES as C2 } from "./candidates2.mjs";

const QUERIES = [
  ["American film actors", "film", 60],
  ["American television actors", "film", 60],
  ["American stage actors", "film", 30],
  ["American voice actors", "film", 25],
  ["American comedians", "film", 30],
  ["American singers", "music", 60],
  ["American singer-songwriters", "music", 40],
  ["American rappers", "music", 40],
  ["American male singers", "music", 40],
  ["American country musicians", "music", 30],
  ["American men's basketball players", "sports", 30],
  ["American baseball players", "sports", 30],
  ["American politicians", "history", 40],
  ["American political candidates", "history", 30],
  ["American novelists", "history", 25],
  ["American astronauts", "history", 20],
  ["American businesspeople", "history", 25],
  ["American civil rights activists", "history", 25],
];

const UA = "PersonalLifeQuizBuild/1.0 (local build script)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const existing = new Set([...C1, ...C2].map(([t]) => t.toLowerCase()));

async function searchCategory(cat, limit, attempt = 0) {
  const q = `insource:"Personal life" incategory:"${cat}"`;
  const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({
    action: "query", list: "search", srsearch: q, format: "json",
    srlimit: String(limit), srprop: "",
  });
  const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
  if (res.status === 429) {
    if (attempt >= 5) { console.log(`  429 exhausted for ${cat}`); return []; }
    await sleep(5000 * (attempt + 1));
    return searchCategory(cat, limit, attempt + 1);
  }
  if (!res.ok) { console.log(`  HTTP ${res.status} for ${cat}`); return []; }
  const data = await res.json();
  return (data.query?.search || []).map((r) => r.title);
}

const found = [];
const seen = new Set();
for (const [cat, category, limit] of QUERIES) {
  const titles = await searchCategory(cat, limit);
  let added = 0;
  for (const t of titles) {
    const key = t.toLowerCase();
    if (existing.has(key) || seen.has(key)) continue;
    seen.add(key);
    found.push([t, category]);
    added++;
  }
  console.log(`${cat}: ${titles.length} results, +${added} new (total ${found.length})`);
  await sleep(1000);
}

const body = "export const CANDIDATES = " + JSON.stringify(found, null, 2) + ";\n";
writeFileSync(new URL("./candidates4.mjs", import.meta.url), body);
console.log(`\nWrote candidates4.mjs with ${found.length} discovered candidates`);