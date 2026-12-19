# PapaCode (papacode.dev)

Hub of free "Papa ___" courses (`src/courses.ts`; `/` = hub, `/<key>/` = coming-soon outline pages). The live one is **Papa Python** under `/python/` (old `/lessons/*` 301s via `public/_redirects`): a free Python course of short animated lessons. Each step shows code, memory (names → objects) and output, plus a Takeaway and an Interview angle. Audience: complete beginners and interview-prep developers (toggle).

## Layout
- `lessons/<slug>.json` — authored lessons. Schema: `schema/lesson.schema.json` (3–10 steps, code ≤12 lines, takeaway ≤160 chars).
- `scripts/trace.py` — runs each step's code under `sys.settrace`, writes `src/generated/<slug>.json` (+ `index.json`). Generated files are committed so Cloudflare Pages needs no Python.
- `src/components/LessonPlayer.tsx` (React island) + `MemoryView.tsx` (SVG). Pages in `src/pages/` (`python/` = course home + lessons, `[course].astro` = coming-soon pages, `index.astro` = hub).
- Page wallpaper: faint code doodles (`src/assets/bg-doodles.svg` + `-dark.svg`, inlined into the CSS) on `body`, soft corner glow on a fixed `body::before` (`--doodles`, `--glow-*` in `global.css`). Cards keep solid backgrounds.
- `src/site.ts` — base URL, analytics token, Kit form id (env-overridable; see README). SEO: `Base.astro` meta/OG/JSON-LD, `sitemap.xml.ts`, `robots.txt.ts`, share images `src/pages/og/[slug].png.ts` + `src/lib/og.ts`.

## Other courses (SQL, System Design, ML, Gen AI, Business Analyst, AI Agents, LLMOps, MLOps, Scikit-learn, PyTorch, Keras, Hugging Face, LangGraph, pandas, PySpark, ML Coding Round, DSA, Statistics, Data Visualization, Data Engineering, AI Apps, NLP & Audio, LLM Frameworks, Problem Framing, Responsible AI, Dev Tools)
- `content/<course>/<slug>.json` — authored lessons; same lesson fields as Python (3–10 steps, takeaway ≤160 chars, beginner + interview text, interview q/a). Part numbers index the course's `outline` in `src/courses.ts`, which doubles as the part names once live.
- `scripts/courses.py` builds them into `src/generated/<course>/` (run by `npm run trace`, checked by `npm run check`).
  - **sql** steps: `sql` (≤12 lines) really runs in SQLite on top of the lesson `setup` (+ optional step `setup`). Optional `stages` ([{label, sql, lines}]) show the rows at each clause first; `show` limits which tables are drawn; `expectError` allows a failing statement (constraint demos). Keep results deterministic: ORDER BY when order matters.
  - **diagram** steps (System Design, ML, Gen AI, Business Analyst, AI Agents, LLMOps, MLOps, Data Engineering, Problem Framing, Responsible AI, Dev Tools; text els may set `anchor: 'start'` for left-aligned code lines): `scene.els` (box, edge, chip, text, bars, plot, grid; 720×400 canvas, box x/y = centre) + `frames` [{say, set: {id: patch}, hot: [ids]}]. Patches are cumulative; `hot` lasts one frame; edges get id `from>to`.
  - **code** steps (Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding Round, LangGraph, pandas, PySpark, DSA, Statistics, Data Visualization, AI Apps, NLP & Audio, LLM Frameworks; matplotlib figures are saved as SVG to `public/figs/<course>/` and shown in a PLOT pane; offline fakes: DSPy DummyLM, LlamaIndex custom embed/LLM, ADK scripted BaseLlm, Streamlit AppTest, boto3 Stubber, httpx MockTransport; new code courses must also be added to `isCode` in `src/pages/[course]/index.astro`): real Python `code` (≤14 lines, ≤72 chars a line) + `frames` [{to: last line of the chunk, say}] that split it into chunks run one after another (a chunk must not end inside a block). Hidden `setup` (lesson and/or step) runs first; `error: true` allows a raising chunk. `scripts/run_code.py [course | course/slug | --all]` runs them with the ML libraries (`scripts/requirements-code.txt`, needs a venv, and Java 17+ for PySpark; seeds fixed, CPU only, offline; LangGraph lessons use a fake chat model and an in-memory MCP client, so no API keys) and records output + variable summaries in `content/_runs/<course>/<slug>.json` with a hash of the code. `courses.py` needs no ML libraries: it fails if a step's recording is missing or stale, so re-run `run_code.py` after editing a code lesson. Player: `CodePlayer.tsx`.
- Hub (`src/pages/index.astro`): courses are grouped by `group` in `src/courses.ts` (`GROUPS`), with search, group chips and learning paths. Each course has an `icon` and optional `needs` ("Know first").
- Pages: `src/pages/[course]/index.astro` (live course home, or coming-soon outline), `[course]/[slug].astro`; players `SqlPlayer.tsx`, `DiagramPlayer.tsx`, `CodePlayer.tsx` on top of `PlayerShell.tsx`. Set a course `status: 'live'` in `src/courses.ts` when its lessons ship.
- Content must be original (no copying other course sites' lessons or diagrams).

## Practice editors (in-browser SQL and Python, with answer checking)
- `content/practice/*.txt` — one exercise per Papa Python lesson (`=== python <slug>`), Papa SQL lesson (`=== sql <slug>`, uses the lesson's tables) or coding interview question (`=== iq <role-slug>-<n>`). Format is documented at the top of `scripts/practice.py`. Python `tests` are expressions; expected values are recorded from the model solution into `content/_runs/practice.json` (`../venv/bin/python -I scripts/practice.py --record`, needs numpy/pandas/scikit-learn); SQL expected rows come from sqlite3 at build time. The build fails if the starter code already passes.
- Output `src/generated/practice/{iq,python,sql}.json` (`npm run trace`). UI `src/components/Practice.tsx` (Run, Submit, hints, Show solution after a wrong submit, progress in localStorage `pc-practice:<id>`), runtimes in `src/lib/runners.ts`: sql.js (bundled) and Pyodide in `public/practice/py-worker.mjs` (jsDelivr CDN, 10 s run limit), which runs `public/practice/harness.py`, the same checker the build uses.

## Growth pages and progress
- Visualizer `/python/visualize/` (`src/pages/python/visualize.astro`, `Visualizer.tsx`, `src/lib/visualize.ts`): learners paste Python and step through it in the lesson view. The tracer is `public/visualize/tracer.py`, shared with `scripts/trace.py` (keep it stdlib-only) and run in Pyodide by `public/visualize/viz-worker.mjs` (60 lines, 1,000 steps, 10 s, capped output and big containers). Share links are `#code=<base64url>`; every Python lesson step links there with "Edit and run this code".
- Each interview question has its own page `/interview-questions/<role>/<question-slug>/` (`src/pages/interview-questions/[role]/[q].astro`; slugs from the question text in `src/lib/interview.ts`, so rewording a question changes its URL).
- Cheat sheet per live course at `/<course>/cheat-sheet/` (`src/lib/sheets.ts`: every lesson's takeaways by part, print CSS).
- "X vs Y" pages at `/compare/<slug>/`, authored in `src/lib/compare.ts` (original text; link the lessons that animate it).
- Progress, "continue where you left off" and the daily streak live in localStorage `pc-progress` (`src/lib/progress.ts`, called by the players; read by the inline script in `Base.astro`). No login.
- Players: every player (incl. Python's `LessonPlayer`) sits on `PlayerShell.tsx`: autoplay across steps, speed 0.5x-2x (`pc-speed`), lesson-wide slider, predict-the-output (`reveal` prop; `pc-predict`), step slide-in, swipe, Focus view, confetti on finish (`src/lib/confetti.ts`, dynamic import; also on correct practice Submit). Hub demo is CSS-only (`.demo` in `global.css`).
- Voice: every lesson has narration clips (`scripts/voice.py`, Kokoro `af_heart`, free, CPU; `public/voice/<course>/<slug>/<step>-b|i.mp3` + `src/generated/voice/manifest.json`). After editing a lesson's `explain` text, re-run `../voice-venv/bin/python -I scripts/voice.py <course>/<slug>` (or `--all --jobs 4`; only changed clips are re-made).
- Speed: `.github/workflows/lighthouse.yml` + `lighthouserc.cjs` (mobile budgets) on every PR. Keep new JS lazy (`client:visible`, dynamic import) and tiny.

## Engagement (batch 3)
- Daily interview question on the hub (`DailyQuestion.astro`, `src/lib/daily.ts`; hash-shuffled order, day N shows `/daily/<N % len>.json`, answer in `pc-daily`).
- End-of-part quizzes `/<course>/quiz/<part>/` (`src/lib/quiz.ts`: each lesson's last-step interview q/a with answers from other lessons as distractors, plus bank MCQs linking the part; best in `pc-quiz`). A-D markup `Mcq.astro` + `src/lib/mcq.ts`.
- Timed mock interview `/interview-questions/mock/` (pool `/mock/<role>.json`, best in `pc-mock`).
- 30-day paths `/paths/<slug>/` (`src/lib/paths.ts`, also the hub's path list; start date in `pc-paths`).
- Certificates (`Certificate.astro` on course homes, canvas in `src/lib/certificate.ts`, unlocks when all lessons are done) and "📷 Share" step images (`src/lib/shareStep.ts`, from `PlayerShell`): both lazy-loaded on click.
- Marketing drafts (emails, short-video scripts) in `docs/marketing/`; Gaurav sends/posts them himself.

## Story mode + retro theme
- Story mode: `src/components/Story.astro` (static, collapsed `<details>` in `home-main` of every live course home): parts become chapters where Papa mentors Kiran, a junior dev; scene lines are templates filled with the part title / first lesson. Chapter badges (`data-badge` = lesson keys) are lit by `window.pcPaint` in `Base.astro`; no extra JS.
- Header ◐ Theme cycles `pc-theme` light → dark → terminal. Terminal = `data-theme="dark"` + `data-retro` (green phosphor vars, scanlines) at the end of `global.css`, so dark-theme overrides still apply.

## App (PWA + Play Store)
- Manifest `public/manifest.webmanifest`, icons `public/icons/` + Android `res/` PNGs (drawn from the logo `src/assets/logo.svg` by `node scripts/icons.mjs`; the logo is also the header mark, `public/favicon.svg`, OG images and `src/lib/drawLogo.ts` for canvas). Service worker source `src/pwa/sw.js`; `src/pwa/integration.mjs` writes `dist/sw.js` + `dist/offline-assets.json` after the build. Registered from `Base.astro` (prod only, after load). Pages network-first, `/_astro/*` and Pyodide (jsDelivr) cache-first; offline fallback `/offline/`.
- "Save for offline" box `src/components/Offline.astro` on live course homes (lazy `src/lib/offline.ts`; Python also saves Pyodide core, keep `PY_BASE` in step with the workers). Saved list in localStorage `pc-offline`; hub shows "Offline ready ✓" and an install banner.
- Android: `android/` is a Bubblewrap TWA (`dev.papacode.app`, opens papacode.dev). `.github/workflows/android.yml` builds the `.aab` (versionCode = run number), signs it with the `ANDROID_*` secrets and keeps it on a draft release. `public/.well-known/assetlinks.json` must list the upload key and the Play app-signing key SHA-256. Never commit keystores (public repo).

## Ask Papa (AI tutor)
- Bubble in `Base.astro` (`ask` prop, off on `/offline/`); the bubble is a round logo button; once per visit a cartoon Papa (`src/lib/papa.ts`, inline SVG + CSS, lazy-loaded 1 s after load when idle, `pc-hello`; the button is hidden by `.pp-wait` until then) pops up, kicks the button into the corner, waves, then a bubble asks for your doubt and names the lesson (`lesson` prop); chat UI `src/lib/ask.ts` + `ask.css` (CSS injected via `?inline`: a plain CSS import from that lazy chunk gets dropped). Context = visible text of `[data-ask-context]` or `<main>`, ≤3,800 chars. Chat kept in sessionStorage `pc-ask` per page.
- API `worker/index.ts` (POST `/api/ask`; everything else goes to `env.ASSETS`). `wrangler.jsonc` is read by the existing deploy command: Workers AI binding, `AskQuota` SQLite Durable Object (per-visitor + site daily counts, salted daily IP hash), `ASK_BURST` rate limit, model/limits in `vars` (`keep_vars` keeps dashboard vars). Free plan: Workers AI just stops at 10k Neurons/day.
- Rules for Papa (topics, hints first, short) are in `systemPrompt()`. Privacy page section `#ask-papa`.

## Commands
- `npm run trace` after editing any lesson. `npm run check` validates lessons, fails on stale generated files, then builds.
- `npm run dev` for local preview. Deploy: Cloudflare Pages, build `npm run build`, output `dist`.

## Rules
- Keep lesson code deterministic (no randomness, time, input, file or network I/O).
- Small ints and short strings are shared objects in CPython; the memory view shows that truthfully.
- Don't hand-edit `src/generated/`.
- Use `lessons/names-are-labels.json` as the template for tone and length.

## Papa Games (/games/)
- 13 games in `src/lib/games.ts` (meta, lesson links, best scores in localStorage `pc-games`), pages `src/pages/games/`, islands `src/components/games/` (one per game, `client:visible`, shared `GameBits.tsx`). Hub section + "🎮 Games" tab in `HubTabs.astro`; "Save for offline" box on `/games/`.
- Build-verified data: `content/games/*.json` → `scripts/games.py` → `src/generated/games/` (run by `npm run trace`, checked by `npm run check`). Pointer Chase + Scope Escape (`PredictGame.tsx`): each level runs under the visualizer tracer and the real last print must match exactly one choice. Print Order: real stdout lines, unique. Join Puzzle and Rank Rumble: SQLite (Rank Rumble's distractors are the columns of look-alike window expressions).
- Pure TS: Big-O Race (formulas in the component), Heap Hop (`src/lib/heap.ts`), Gradient Descent Golf (`golf.ts`), Bias-Variance Dial (`fit.ts`, scored against the true curve), Threshold Tuner (`threshold.ts`), Sampler Slots (`sampler.ts`), Scale the System (`scale.ts`, every level solvable within budget), Evict! (`evict.ts`; its `max` in games.ts = total evictions). Re-check solvability/answers with a quick node script after changing numbers.
- Lighthouse CI covers `/games/`, `/games/scope-escape/`, `/games/bias-variance/`.

## Accounts (optional sign-up / sign-in)
- Google (OAuth code + PKCE) and emailed one-time links (Resend), no passwords. API `worker/auth.ts`; users, sessions, links and saved progress in the `Accounts` SQLite Durable Object (migration `v2`). Secrets `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY` + `AUTH_EMAIL_FROM` are set in the Cloudflare dashboard (setup: `docs/accounts-setup.md`); each method is off until its keys exist.
- Cookies: `pc_sid` (HttpOnly; only its SHA-256 stored) + readable `pc_in=1`. Header button + `window.pcHead` in `Base.astro`; sheet, menu, sync and `/account/` in lazy `src/lib/account.ts` (+ `account.css?inline`).
- Sync: localStorage keys `pc-progress`, `pc-quiz`, `pc-games`, `pc-daily`, `pc-mock`, `pc-paths`, `pc-name`, `pc-gate` and prefixes `pc-practice:`, `pc-iq:`, `pc-iq-mc:` are merged with the account copy (max numbers/bests, union lists) on each signed-in page load and pushed when the tab hides; `window.pcPaint` redraws ticks. New progress keys must be added to `SYNC_KEYS`/`SYNC_PREFIXES`.
- Sign-up card `src/components/JoinCard.astro` (static; removed before paint when signed in): hub hero beside the demo (`.hub-hero`) and live course homes' sidebar.
- Gate: `src/lib/gate.ts`, used by `PlayerShell`: signed-out learners get the whole first part of each course free (at least 3 lessons; `freeSlugs`, marked on lesson pages with a hidden `[data-free]`), then a "Save your progress" card. Steps watched under the old 5-step preview (`pc-gate`) stay open. Client-side only (lesson HTML stays crawlable); lifts itself when no sign-in method is set up or offline (`sessionStorage pc-gate-off`).

## Job-posting study plan (/plan/)
- Paste a job description → week-by-week plan. Skill list `src/lib/skills.ts` (`SKILLS`: whole-word `terms`, course parts, `needs`, games; `ROLE_GUIDES`: role detection + SEO guides). Build-time resolver `src/lib/plan.ts` → `/plan/data.json` (fetched only when a plan is made).
- Browser: `src/lib/planner.ts` (match, schedule within weeks × hours, 75% lessons, finished lessons free; share hash `#p=`, never the posting), `planView.ts` (render, ticks, chips, mailto email-to-self, Kit nudge box), `planCard.ts` (share PNG). Saved plan in localStorage `pc-plan` (synced; merge keeps newest `made`).
- "Ask Papa to double-check" posts `mode: 'skills'` to `/api/ask` (`skillsPrompt()` in `worker/index.ts`, same daily quota).
- Resume vs job checker `/resume-check/` (`src/lib/resumeText.ts` reads PDF via bundled pdf.js / DOCX via DecompressionStream / text; `resumeView.ts` matches both texts with the planner's terms: on resume, implied via `needs`, missing + lessons; "Make a study plan for the gaps" writes `pc-plan` and opens /plan/). The resume never leaves the browser; only the posting goes to Ask Papa (skills mode). pdf.js files are left out of `offline-assets.json`.
- SEO guides `/interview-prep/<role>/` (`src/pages/interview-prep/`), linked from role question pages, the hub and `/plan/`.

## Engagement batch 4 (review fixes, Dec 2026)
- Course homes: `src/components/CourseHome.astro` (Python and every other live course): part cards with lessons, minutes, a progress bar and a badge (`data-part`, painted by `window.pcPaint`; badge emojis in `src/lib/badges.ts`, shared with Story mode), "Continue: <next lesson>" button, How it works folded, offline/email/books at the bottom.
- Weekly goal: `WeekGoal.astro` on course homes and the hub; counts `pc-progress.fin` (day each lesson was first finished, written by `finishLesson`) since Monday against `pc-goal` (default 5).
- `src/courses.ts` maps at the end: `level` (Beginner/Intermediate/Advanced), `START_HERE` (core courses, first 3 on the hub), `pic` (emoji card badge), `short` (one-line hub description), `seeAlso` (part -> another course that goes deeper; shown on part cards and lesson pages), group `tone` colours.
- Hub: "What is your goal?" picker and "Start here" row under the headline; top tabs cut to four (Job plan and X vs Y are linked from the goal picker and tools).
- Players: Predict mode hides new variables, memory, tables and the caption until Reveal; with an `answer` prop the learner picks from 2-3 outputs (others drawn from the same lesson) and right picks count in `pc-predict-score`. "Listen" button in the lesson header (remembers `pc-voice-on`). Beginner mode hides the Interview angle in part 0 (`part` prop).
- Practice for code courses: `=== <course> <slug>` blocks (`content/practice/lessons-dsa.txt`, `lessons-pandas.txt`, `lessons-ml.txt` for statistics and scikit-learn, `lessons-ml-coding.txt`, `lessons-frameworks.txt` for the rest) -> `src/generated/practice/lessons.json`. Pyodide can't run PyTorch, Keras, Hugging Face, LangGraph, PySpark, FastAPI, spaCy, DSPy or LlamaIndex, so those exercises practise the lesson's idea in plain Python, NumPy, pandas or scikit-learn, and say so in the prompt. Lessons with no exercise get a 3-question "Quick check" (`LessonCheck.astro`, `src/lib/check.ts`, best in `pc-check`).
- Body text uses the system sans-serif (`--sans`); code, headings and labels stay JetBrains Mono; the retro terminal theme stays all monospace.

## Company prep pages (/companies/)
- `src/lib/companies.ts`: each company has an accent `color` (our palette, no logos; monogram = `initials()`), `KINDS` have `short` + `icon`. Styles `co-*` in `src/styles/tools.css` (tints via `color-mix` with `--panel`, so light/dark work; retro swaps `--acc` for phosphor). Progress ticks from `pc-progress` in `src/lib/companyPaint.ts`. Keep the "topics to prepare" framing: never claim a company asked a question.
