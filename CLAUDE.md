# PapaCode (papacode.dev)

Hub of free "Papa ___" courses (`src/courses.ts`; `/` = hub, `/<key>/` = coming-soon outline pages). The live one is **Papa Python** under `/python/` (old `/lessons/*` 301s via `public/_redirects`): a free Python course of short animated lessons. Each step shows code, memory (names → objects) and output, plus a Takeaway and an Interview angle. Audience: complete beginners and interview-prep developers (toggle).

## Layout
- `lessons/<slug>.json` — authored lessons. Schema: `schema/lesson.schema.json` (3–10 steps, code ≤12 lines, takeaway ≤160 chars).
- `scripts/trace.py` — runs each step's code under `sys.settrace`, writes `src/generated/<slug>.json` (+ `index.json`). Generated files are committed so Cloudflare Pages needs no Python.
- `src/components/LessonPlayer.tsx` (React island) + `MemoryView.tsx` (SVG). Pages in `src/pages/` (`python/` = course home + lessons, `[course].astro` = coming-soon pages, `index.astro` = hub).
- `src/site.ts` — base URL, analytics token, Kit form id (env-overridable; see README). SEO: `Base.astro` meta/OG/JSON-LD, `sitemap.xml.ts`, `robots.txt.ts`, share images `src/pages/og/[slug].png.ts` + `src/lib/og.ts`.

## Commands
- `npm run trace` after editing any lesson. `npm run check` validates lessons, fails on stale generated files, then builds.
- `npm run dev` for local preview. Deploy: Cloudflare Pages, build `npm run build`, output `dist`.

## Rules
- Keep lesson code deterministic (no randomness, time, input, file or network I/O).
- Small ints and short strings are shared objects in CPython; the memory view shows that truthfully.
- Don't hand-edit `src/generated/`.
- Use `lessons/names-are-labels.json` as the template for tone and length.
