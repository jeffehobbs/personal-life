// Build-time fetcher: pulls "Personal life" section subheadings from Wikipedia.
// Uses REST v1 page HTML (action API is rate-limited from this IP).
// Usage: node fetch-data.mjs [candidatesFile] [outputFile]
import { writeFileSync } from "node:fs";
const { CANDIDATES } = await import(new URL(process.argv[2] || "./candidates.mjs", import.meta.url).href);
const OUT_FILE = process.argv[3] || "./raw-data.json";

const UA = "PersonalLifeQuizBuild/1.0 (local build script)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stripTags(s) {
  return s.replace(/<[^>]*>/g, "").replace(/&#\d+;/g, " ").replace(/&amp;/g, "&").trim();
}

// Returns { title, page, level, subheadings } or null if no Personal life section.
function extractPersonalLife(html, page) {
  const titleM = html.match(/<title>([^<]*)<\/title>/);
  const title = titleM ? stripTags(titleM[1]) : page;
  const heads = [];
  const re = /<h([234])[^>]*>([\s\S]*?)<\/h\1>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    heads.push({ level: +m[1], text: stripTags(m[2]) });
  }
  const idx = heads.findIndex((h) => /^personal life/i.test(h.text));
  if (idx === -1) return null;
  const base = heads[idx].level;
  const subs = [];
  for (let i = idx + 1; i < heads.length; i++) {
    if (heads[i].level <= base) break;
    if (heads[i].level === base + 1) subs.push(heads[i].text);
  }
  return { title, page, level: base, subheadings: subs };
}

async function fetchPage(page, attempt = 0) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(page.replace(/ /g, "_"))}`;
  const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
  if (res.status === 429) {
    if (attempt >= 6) throw new Error("429 after retries");
    const wait = Math.min(5000 * (attempt + 1), 30000);
    console.log(`  429 on ${page}, waiting ${wait / 1000}s...`);
    await sleep(wait);
    return fetchPage(page, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return extractPersonalLife(await res.text(), page);
}

const out = [];
for (const [page, category] of CANDIDATES) {
  try {
    const r = await fetchPage(page);
    if (r) {
      out.push({ ...r, category });
      console.log(`OK\t${category}\t${r.title}\tL${r.level}\t${r.subheadings.length}\t${r.subheadings.join(" | ")}`);
    } else {
      console.log(`MISS\t${page}\t(no Personal life section)`);
    }
  } catch (e) {
    console.log(`ERR\t${page}\t${e.message}`);
  }
  await sleep(1500);
}

writeFileSync(new URL(OUT_FILE, import.meta.url), JSON.stringify(out, null, 2));
console.log(`\nDone: ${out.length} pages saved to ${OUT_FILE}`);