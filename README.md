# ngwkhai.dev

Portfolio and research folio for **Nguyễn Đình Khải** — AI researcher and engineer.

The site can be talked to. An agent grounded in these case studies answers
questions about the work, cites the page each claim came from, and says so when
it does not know. There is also a job-description matcher that reads a posting
and reports fit with the gaps named rather than hidden.

## Running it

```bash
pnpm install
cp .env.example .env.local     # fill in OPENAI_API_KEY to enable the agent
pnpm dev
```

Everything except the AI features works without any keys.

| Command          | What it does                                                 |
| ---------------- | ------------------------------------------------------------ |
| `pnpm dev`       | Velite in watch mode alongside the Next dev server           |
| `pnpm build`     | Rebuilds content, the knowledge index, then the site         |
| `pnpm verify`    | Types, lint, WCAG contrast, unit tests                       |
| `pnpm test`      | Vitest — retrieval, fit scoring, cost estimation, catalogues |
| `pnpm test:e2e`  | Playwright on desktop Chromium and mobile WebKit             |
| `pnpm test:a11y` | axe against every page, WCAG 2.2 AA                          |
| `pnpm shots`     | Writes screenshots to `e2e/__screenshots__/`                 |
| `pnpm knowledge` | Rebuilds `lib/ai/knowledge.json`                             |
| `pnpm screens`   | Photographs the live demos into `assets/screens/`            |
| `pnpm covers`    | Builds every project cover from `assets/` into `public/img/` |
| `pnpm cv`        | Builds the four PDF CVs from `cv/` into `public/cv/` (Typst) |

## How it fits together

```
content/cv.ts            Single source of truth for facts about Khai
content/achievements.ts  Awards and credentials — add yours here
content/projects/        14 projects in en and vi; fr falls back to en
        ↓
lib/ai/knowledge.json    Built by scripts/build-knowledge.ts
        ↓
app/api/chat             The agent, with tools
```

`content/cv.ts` feeds the UI, the agent's knowledge index and the HTML résumé,
so a fact is edited in exactly one place. **If it is not in `content/`, the
agent will not claim it** — that is the point.

### A case study is its frontmatter

A project page shows a summary, Khai's own description lines (`points`), the
headline numbers, role, stack and links — and nothing else. There is no prose
body. The bodies were rewritten past what he could vouch for (a "first
large-scale dataset" had become "the largest corpus built"), and because the
agent indexed them, it cited those lines as if he had written them. Now the
agent indexes exactly what the page shows, the seven legacy projects' lines are
locked to the original site by `content/__tests__/fidelity.test.ts`, and
anything longer belongs in `content/writing/`, written by him.

### The PDF CVs

`pnpm cv` builds four PDFs into `public/cv/` with [Typst](https://typst.app)
(`brew install typst`): a one-page and a full CV, in English and Vietnamese.
French readers are offered the English ones.

- `cv/en.typ` and `cv/vi.typ` are the one-page CVs, curated by hand, because
  choosing what fits on a page is an editorial call. Every line in them comes
  from `content/`; the build fails if either runs onto a second page.
- `cv/full.typ` lays out everything the website says. `scripts/build-cv.ts`
  exports `content/cv.ts`, the achievements and every project's frontmatter
  to `cv/data/`, so the full CVs cannot drift from the site.
- `cv/template.typ` keeps the layout of the original one-page CV. The fonts
  (Tinos, metric-compatible with Times New Roman, with full Vietnamese) are
  bundled in `cv/fonts/` and system fonts are ignored, so every machine
  produces the same PDF.

The build records a fingerprint of its inputs in `cv/inputs.sha256`, and
`content/__tests__/cv-pdf.test.ts` fails when the CV data or a project has
changed since the last `pnpm cv`.

## The agent

Four tools. `searchKnowledge` runs hybrid retrieval (BM25 and embeddings, fused
with reciprocal rank fusion) over 70 passages: per project, a summary and its
description lines. `navigateTo` executes in the
browser and really moves the page. `showProject` streams a project card into the
conversation. `githubActivity` reads live repository data.

**Retrieval refuses off-topic queries.** Embeddings always return a nearest
neighbour, so a cosine floor of 0.20 and a query-coverage floor on the lexical
half stop the agent from answering a cooking question out of ML passages. Both
thresholds were measured against this corpus, not guessed — see the comments in
`lib/ai/retrieval.ts`, and re-measure if the embedding model changes.

The coverage floor has two settings, because a typed question and a pasted
document are not the same shape. A job posting dilutes its technical terms with
company prose, and at the query floor of 0.40 the lexical half switched itself
off depending on how much of that prose a recruiter had written. Documents get
0.20, and for a document it gates both halves: no cosine floor separates
postings any more, because a pastry-chef posting lands on the pottery shop's
case study by trade. Both numbers are measured.

### Spend control

| Guard                                                 | Where                    |
| ----------------------------------------------------- | ------------------------ |
| Refuses to serve at all in production without Upstash | `app/api/*/route.ts`     |
| 10 messages / 10 min and 40 / day per IP              | `lib/rate-limit.ts`      |
| Hard daily USD ceiling, charged from real usage       | `lib/rate-limit.ts`      |
| `stopWhen: stepCountIs(6)` and `maxOutputTokens`      | `app/api/chat/route.ts`  |
| Pasted job descriptions wrapped as untrusted data     | `app/api/match/route.ts` |
| Repeat analyses replayed from cache, unmetered        | `lib/ai/match.ts`        |

Model routing keeps the bill small: `gpt-5.6-terra` for chat, `gpt-5.6-sol` only
for job-description analysis, `gpt-5.6-luna` for reading requirements out of a
posting.

Handing the frontier model a requirement list rather than the raw posting pays
for the extraction call several times over: the analysis prompt carries the
evidence and a dozen short lines instead of up to 12k characters of recruiting
prose, and the untrusted text is then only ever read by the cheap model, whose
output is schema-constrained.

Measured against the live deployment, one grounded chat message with retrieval
costs about **$0.0022**, so the default $1 ceiling is roughly 450 messages a day
before the assistant starts declining.

## The job matcher

`/match` reads a posting in two stages. The cheap model extracts what the
posting asks for — each requirement marked must-have or nice-to-have, with a
short retrieval query beside it — and the corpus is then searched once per
requirement rather than once with the whole posting. A single query loses a line
like "fraud detection is a plus" in two thousand characters of prose; seven
short queries do not.

**The score is arithmetic, not an opinion.** The model judges each requirement
strong, partial or none; `lib/ai/score.ts` turns those into a number, with a
must-have worth three nice-to-haves and a ceiling of 74 while any must-have is
unevidenced. The model cannot emit a score, so it cannot inflate one, and the
same posting always scores the same. The browser computes it from the streamed
judgements using that same function.

Cited URLs are a `z.enum` of the passages actually retrieved, built per request,
so a link in the assessment cannot be a 404. Analyses are cached in Redis by a
hash of the posting, the locale and the index build time, and a cache hit costs
nothing and spends none of the visitor's hourly allowance.

The finished assessment copies out as Markdown, links absolute, so it can leave
the page and land in whatever a recruiter keeps their notes in.

## Deploying

Set these in Vercel before the first deploy:

| Variable                                             | Required                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `OPENAI_API_KEY`                                     | For the agent                                                                                    |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | **Yes.** Without them the AI routes return 503 rather than run without a spend ceiling           |
| `AI_DAILY_BUDGET_USD`                                | Defaults to 2                                                                                    |
| `SITE_URL`                                           | Optional on Vercel — the production domain is detected automatically. Set it for a custom domain |
| `RESEND_API_KEY`, `CONTACT_EMAIL`                    | Contact form delivery                                                                            |
| `GITHUB_TOKEN`                                       | Optional; raises the GitHub API rate limit                                                       |

Also set a hard spend limit in the OpenAI dashboard as a last line of defence.

## Design

The palette is **viridis** — the matplotlib default, and therefore the colormap
on every attention map and confusion matrix in this field. It is the brand and
the chart palette at once, and being perceptually uniform it holds contrast in
both themes. `pnpm check:contrast` asserts every token pair against WCAG 2.2 AA.

Type is Fraunces held at its most disciplined axis setting for display, Archivo
for body, IBM Plex Mono for the notebook rail that carries metadata beside the
prose.

The hero name arrives stripped of its diacritics and restores itself — the
diacritic-restoration project performed on its author's name. The server always
renders the correct spelling, so crawlers and screen readers never see the
degraded state, and `prefers-reduced-motion` skips it entirely.

`legacy/` holds the previous static site, untouched, for reference.
