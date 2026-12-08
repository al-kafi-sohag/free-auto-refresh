// Compares the newest SEO snapshot in seo/*.csv with earlier ones and prints a Markdown report.
// Run: node seo/compare.js            (newest date in daily.csv)
//      node seo/compare.js 2026-12-09 (a given date)
// Used by the /seo-daily skill (.claude/skills/seo-daily/SKILL.md). Reads only; never writes.

const fs = require("fs");
const path = require("path");

const DIR = __dirname;

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

function load(name) {
  const file = path.join(DIR, name);
  return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, "utf8")) : [];
}

const num = (v) => {
  if (v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[%,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const fmt = (n, d = 0) => (n === null ? "–" : n.toLocaleString("en-US", { maximumFractionDigits: d }));
const delta = (a, b, d = 0, lowerIsBetter = false) => {
  if (a === null || b === null) return "–";
  const diff = a - b;
  if (Math.abs(diff) < 1e-9) return "0";
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  return `${diff > 0 ? "+" : ""}${fmt(diff, d)} ${good ? "▲" : "▼"}`;
};
const daysBetween = (a, b) => Math.round((new Date(a) - new Date(b)) / 86400000);

const daily = load("daily.csv").sort((a, b) => a.date.localeCompare(b.date));
if (!daily.length) {
  console.log("daily.csv has no rows yet. Add today's numbers first.");
  process.exit(0);
}
const target = process.argv[2] || daily[daily.length - 1].date;
const idx = daily.findIndex((r) => r.date === target);
if (idx < 0) { console.log(`No row for ${target} in daily.csv.`); process.exit(1); }
const today = daily[idx];
const prev = idx > 0 ? daily[idx - 1] : null;
// The row closest to 7 days before (at least 5 days back), for a week-on-week view.
const week = [...daily.slice(0, idx)].reverse().find((r) => daysBetween(target, r.date) >= 5) || null;

const out = [];
out.push(`## Numbers (${target})`);
out.push("");
out.push(`Previous run: ${prev ? prev.date : "none"} · About a week ago: ${week ? week.date : "none"}`);
out.push("");
out.push("| Metric | Now | vs previous run | vs a week ago |");
out.push("|---|---|---|---|");
const METRICS = [
  ["gsc28_clicks", "Search clicks (28 days)", 0],
  ["gsc28_impressions", "Search impressions (28 days)", 0],
  ["gsc28_ctr", "Search CTR % (28 days)", 2],
  ["gsc28_position", "Average position (28 days)", 1, true],
  ["gsc7_clicks", "Search clicks (7 days)", 0],
  ["gsc7_impressions", "Search impressions (7 days)", 0],
  ["gsc_indexed", "Indexed pages", 0],
  ["gsc_not_indexed", "Not indexed pages", 0, true],
  ["ga28_users", "GA4 users (28 days)", 0],
  ["ga28_sessions", "GA4 sessions (28 days)", 0],
  ["ga28_organic", "Organic search sessions (28 days)", 0],
  ["ga28_ai", "AI assistant sessions (28 days)", 0],
  ["ga28_engagement_rate", "Engagement rate % (28 days)", 1],
  ["ga28_key_events", "Key events (28 days)", 0],
  ["ga7_sessions", "GA4 sessions (7 days)", 0],
  ["ahrefs_dr", "Ahrefs Domain Rating", 0],
  ["ahrefs_ref_domains", "Referring domains", 0],
];
for (const [key, label, d, lower] of METRICS) {
  const now = num(today[key]);
  if (now === null) continue;
  out.push(`| ${label} | ${fmt(now, d)} | ${delta(now, prev && num(prev[key]), d, lower)} | ${delta(now, week && num(week[key]), d, lower)} |`);
}
if (today.notes) out.push("", `Notes: ${today.notes}`);

// Snapshot tables (pages.csv, queries.csv): compare today's rows with the newest earlier snapshot.
function snapshot(file, keyField, label) {
  const all = load(file);
  const now = all.filter((r) => r.date === target);
  if (!now.length) return;
  const earlierDates = [...new Set(all.map((r) => r.date))].filter((d) => d < target).sort();
  const before = earlierDates.length ? all.filter((r) => r.date === earlierDates[earlierDates.length - 1]) : [];
  const byKey = new Map(before.map((r) => [r[keyField], r]));
  const rows = now.map((r) => {
    const b = byKey.get(r[keyField]);
    return {
      key: r[keyField],
      clicks: num(r.clicks), impr: num(r.impressions), ctr: num(r.ctr), pos: num(r.position),
      bImpr: b ? num(b.impressions) : null, bPos: b ? num(b.position) : null, bClicks: b ? num(b.clicks) : null, isNew: before.length > 0 && !b,
    };
  });

  out.push("", `## ${label} (compared with ${earlierDates.length ? earlierDates[earlierDates.length - 1] : "nothing yet"})`);

  const movers = rows.filter((r) => r.pos !== null && r.bPos !== null && Math.abs(r.pos - r.bPos) >= 2)
    .sort((a, b) => (a.pos - a.bPos) - (b.pos - b.bPos)).slice(0, 12);
  if (movers.length) {
    out.push("", "**Position changes (2+ places)**", "", "| | Position | Change | Impressions |", "|---|---|---|---|");
    for (const r of movers) out.push(`| ${r.key} | ${fmt(r.pos, 1)} | ${delta(r.pos, r.bPos, 1, true)} | ${fmt(r.impr)} |`);
  }
  const newOnes = rows.filter((r) => r.isNew).sort((a, b) => b.impr - a.impr).slice(0, 10);
  if (newOnes.length) {
    out.push("", "**New in the top list**", "");
    for (const r of newOnes) out.push(`- ${r.key}: ${fmt(r.impr)} impressions, position ${fmt(r.pos, 1)}`);
  }
  const ctrGaps = rows.filter((r) => r.impr >= 100 && r.pos !== null && r.pos <= 15 && (r.ctr ?? 0) < 1.5)
    .sort((a, b) => b.impr - a.impr).slice(0, 10);
  if (ctrGaps.length) {
    out.push("", "**Seen but not clicked** (100+ impressions, position 15 or better, CTR under 1.5%): rewrite title and description", "");
    for (const r of ctrGaps) out.push(`- ${r.key}: ${fmt(r.impr)} impressions, position ${fmt(r.pos, 1)}, CTR ${fmt(r.ctr, 2)}%`);
  }
  const striking = rows.filter((r) => r.pos !== null && r.pos > 8 && r.pos <= 20 && r.impr >= 20)
    .sort((a, b) => b.impr - a.impr).slice(0, 10);
  if (striking.length) {
    out.push("", "**Close to page 1** (position 8 to 20): improve content and internal links", "");
    for (const r of striking) out.push(`- ${r.key}: position ${fmt(r.pos, 1)}, ${fmt(r.impr)} impressions`);
  }
}
snapshot("pages.csv", "page", "Pages");
snapshot("queries.csv", "query", "Queries");

// Changes made to the site that are due to be checked.
const due = load("actions.csv").filter((a) => !a.result && a.check_after && a.check_after <= target);
const pending = load("actions.csv").filter((a) => !a.result && a.check_after && a.check_after > target);
out.push("", "## Site changes to check");
if (due.length) {
  out.push("", "Due now (compare the page in Search Console before and after the change date, then fill in `result`):", "");
  for (const a of due) out.push(`- ${a.date} ${a.page}: ${a.change} (check after ${a.check_after})`);
} else out.push("", "None due today.");
if (pending.length) out.push("", `${pending.length} more waiting (next: ${pending.map((a) => a.check_after).sort()[0]}).`);

console.log(out.join("\n"));
