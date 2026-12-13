# MPN website — guide for editors and AI agents

This repository is the public website of **MPN — Making People Native** (MPN Agency Ltd, UK): live online
**Italian and Spanish lessons with native tutors**, one-to-one or in small groups (3–5 students).
Accounts, purchases and lessons live on the platform at `platform.mpn-agency.com`; this site explains,
ranks and sends people there.

Read this file completely before you write, edit or comment. It applies to people and to AI agents alike.

## 1. How changes go live
- Everything is in Git. Vercel runs `node tools/build.mjs` on every push to `main` and publishes `dist/`.
- **Never push straight to `main`.** Work on a branch and open a pull request (PR). A person approves and merges.
  The admin panel (`/admin/`) does the same thing for you: *Draft → In review → Ready → Publish*.
- Agents "leave comments" **only as review comments on pull requests** (or issues) in this repository:
  suggestions, fact checks, SEO notes. Never post comments, reviews or links on other websites, forums or
  social media, and never write fake reviews or testimonials (illegal in the UK under the DMCC Act 2024 and
  against Google's spam policies).

## 2. Where things are
| What | Where |
|---|---|
| Blog articles | `content/blog/<slug>.md` — JSON front matter + Markdown (see §3) |
| Site settings, pilot price | `content/settings.json` |
| Pages | `*.html` in the root (shared CSS in `css/`, scripts in `js/`) |
| Build (SEO tags, blog, sitemap, robots, llms.txt, RSS) | `tools/build.mjs` |
| Admin panel config | `admin/config.yml` |
| Admin login functions | `api/auth.js`, `api/callback.js` |

Local check: `npm install && node tools/build.mjs`, then serve `dist/` (e.g. `python3 -m http.server --directory dist`).
The build prints a ⚠ warning for every article it skips and why.

## 3. Article format
File name = URL: `content/blog/how-to-learn-italian-fast.md` → `/blog/how-to-learn-italian-fast.html`
(lowercase words joined by hyphens, no dates, no stop-word soup). The file starts with a JSON object:

```json
{
  "title": "How to learn Italian fast: a realistic 3-month plan",
  "seoTitle": "",
  "description": "A realistic 3-month plan to learn Italian fast, with daily habits, speaking practice and how a native tutor speeds things up.",
  "date": "2026-12-01",
  "updated": "",
  "author": "MPN team",
  "category": "Italian",
  "tags": ["italian", "beginners"],
  "keyword": "learn italian fast",
  "cover": "/assets/blog/learn-italian-fast.jpg",
  "coverAlt": "Notebook with Italian vocabulary next to a laptop",
  "faq": [{ "question": "…", "answer": "…" }],
  "draft": false
}
## First section heading
Markdown body…
```
- `title` becomes the H1: **never use `#` in the body**, start sections with `##`, details with `###`.
- `description`: 120–160 characters, includes the keyword naturally, makes people want to click.
- `category`: one of *Learning tips, Italian, Spanish, Grammar, Conversation, Travel & culture,
  Exams (GCSE & A-level), Living abroad, MPN news*.
- `faq`: 3–5 real questions people search for, answered in 1–3 sentences each (optional).
- `draft: true` keeps the article off the site. `content/blog/example-article-format.md` is a template.
- Images: put them in `assets/blog/`, 1600×900, compressed (< 250 KB), always with a meaningful `coverAlt`.

## 4. Writing rules (non-negotiable)
1. **British English**, warm and clear, second person ("you"). Short paragraphs, concrete examples.
2. **No invented facts.** No made-up statistics, studies, quotes, tutor names, student stories or results.
   Cite real, reputable sources with links when you state a fact. If unsure, leave it out.
3. **Only real MPN facts**: native tutors; live online lessons of 60 minutes; one-to-one or groups of 3–5;
   tokens (1 token = 1 lesson, unused tokens valid 30 days after the plan ends); free cancellation with 24 hours'
   notice; packages START (4 weeks), PROGRESS (12 weeks), MASTERY (24 weeks), each with 2 or 3 lessons a week;
   trial lesson £19.99 (40 min); single lesson £34.99. GCSE and A-level lessons are **coming soon**.
   Do not promise results ("fluent in 30 days"), do not call anything "free" unless it is.
4. Never mention discovery calls (the service no longer exists). Never mention specific tutors by name.
5. Every article must be genuinely useful on its own — answer the search intent fully, better than the
   current top results. Thin, repetitive or keyword-stuffed pages hurt the whole site
   (Google's "scaled content abuse" policy). Quality over volume: one excellent article beats ten average ones.
6. Original wording only. Do not copy or lightly rewrite other sites.

## 5. SEO checklist for every article
- One clear **primary keyword** (`keyword`) and the search intent behind it; use it in the title, the
  description, the first paragraph and one `##` heading — naturally.
- Cover related questions and terms (people also ask), add an FAQ when it helps.
- **Internal links**: 3–6 per article to relevant pages — `freestyle.html`, `pricing.html`, `how-to-start.html`,
  `landing.html`, other blog posts (`blog/<slug>.html`). Descriptive anchor text, never "click here".
- External links only to authoritative sources (they open in a new tab automatically).
- 1,000–2,000 words for guides; shorter is fine when the question is simple. Use tables and lists when they help.
- End with a natural next step (trial lesson, packages, getting matched with a tutor) — not a hard sell.
- Before opening the PR, run the build and fix every ⚠ warning for your article.

## 6. What the build adds automatically
Canonical URL, Open Graph/Twitter tags, `robots` meta, JSON-LD (Organization, WebSite, BreadcrumbList,
FAQPage from FAQ blocks, BlogPosting for articles), `sitemap.xml`, `robots.txt`, `llms.txt` and `blog/rss.xml`.
Do not add these by hand.

## 7. Changing pages or settings
- Page copy, titles and meta descriptions live in the `.html` files. Keep the navbar
  (Home | Lessons | Pricing | How It Works | Contact) unchanged.
- **Pilot price**: `content/settings.json` → `pilot.enabled`, `pilot.pricePence` (2000 = £20), optional
  `from`/`until`. It changes what the site shows (never raising a price); the platform/Stripe must be set to the
  same price separately.
- Prices, legal pages and anything about payments need a person's explicit approval in the PR.
