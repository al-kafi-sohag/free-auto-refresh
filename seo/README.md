# SEO tracking sheets

Filled in by the `/seo-daily` skill (`.claude/skills/seo-daily/SKILL.md`). All files are CSV, so they open in Excel or
Google Sheets (File → Import) and show clean diffs in git.

| File | One row per | What |
|---|---|---|
| `daily.csv` | day | Headline numbers: Search Console (28 and 7 days), indexing, GA4 (28 and 7 days), Ahrefs DR and backlinks (on `full` runs) |
| `queries.csv` | day × query | Top 50 Search Console queries (28 days) |
| `pages.csv` | day × page | Top 30 Search Console pages (28 days), path only |
| `ga-pages.csv` | day × page | Top 20 GA4 pages (28 days) |
| `keywords.csv` | keyword found | Research from Ahrefs free tools, Google SERP and Keyword Planner, with a decision |
| `actions.csv` | site change | Changes to titles and content, when to check them, and the result |
| `reports/` | day | The written report for each run |

`node seo/compare.js [YYYY-MM-DD]` prints the comparison used in the report. It only reads the files.

## Baseline from before this sheet (see `site/KEYWORDS.md`)

- 11–24 Nov 2026: 22 clicks, 5.8k impressions, CTR 0.4%, position 29.1. GA4 30 Oct – 26 Nov: 73 sessions.
- Last 3 months to 1 Dec 2026: 37 clicks, 9.93k impressions, CTR 0.4%, position 32.1, 888 queries.
