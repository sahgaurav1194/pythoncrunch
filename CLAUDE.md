# PapaCode (papacode.dev)

Hub of free "Papa ___" courses (`src/courses.ts`; `/` = hub, `/<key>/` = coming-soon outline pages). The live one is **Papa Python** under `/python/` (old `/lessons/*` 301s via `public/_redirects`): a free Python course of short animated lessons. Each step shows code, memory (names → objects) and output, plus a Takeaway and an Interview angle. Audience: complete beginners and interview-prep developers (toggle).

## Layout
- `lessons/<slug>.json` — authored lessons. Schema: `schema/lesson.schema.json` (3–10 steps, code ≤12 lines, takeaway ≤160 chars).
- `scripts/trace.py` — runs each step's code under `sys.settrace`, writes `src/generated/<slug>.json` (+ `index.json`). Generated files are committed so Cloudflare Pages needs no Python.
- `src/components/LessonPlayer.tsx` (React island) + `MemoryView.tsx` (SVG). Pages in `src/pages/` (`python/` = course home + lessons, `[course].astro` = coming-soon pages, `index.astro` = hub).
- `src/site.ts` — base URL, analytics token, Kit form id (env-overridable; see README). SEO: `Base.astro` meta/OG/JSON-LD, `sitemap.xml.ts`, `robots.txt.ts`, share images `src/pages/og/[slug].png.ts` + `src/lib/og.ts`.

## Other courses (SQL, System Design, ML, Gen AI)
- `content/<course>/<slug>.json` — authored lessons; same lesson fields as Python (3–10 steps, takeaway ≤160 chars, beginner + interview text, interview q/a). Part numbers index the course's `outline` in `src/courses.ts`, which doubles as the part names once live.
- `scripts/courses.py` builds them into `src/generated/<course>/` (run by `npm run trace`, checked by `npm run check`).
  - **sql** steps: `sql` (≤12 lines) really runs in SQLite on top of the lesson `setup` (+ optional step `setup`). Optional `stages` ([{label, sql, lines}]) show the rows at each clause first; `show` limits which tables are drawn; `expectError` allows a failing statement (constraint demos). Keep results deterministic: ORDER BY when order matters.
  - **diagram** steps (System Design, ML, Gen AI): `scene.els` (box, edge, chip, text, bars, plot, grid; 720×400 canvas, box x/y = centre) + `frames` [{say, set: {id: patch}, hot: [ids]}]. Patches are cumulative; `hot` lasts one frame; edges get id `from>to`.
- Pages: `src/pages/[course]/index.astro` (live course home, or coming-soon outline), `[course]/[slug].astro`; players `SqlPlayer.tsx`, `DiagramPlayer.tsx` on top of `PlayerShell.tsx`. Set a course `status: 'live'` in `src/courses.ts` when its lessons ship.
- Content must be original (no copying other course sites' lessons or diagrams).

## Commands
- `npm run trace` after editing any lesson. `npm run check` validates lessons, fails on stale generated files, then builds.
- `npm run dev` for local preview. Deploy: Cloudflare Pages, build `npm run build`, output `dist`.

## Rules
- Keep lesson code deterministic (no randomness, time, input, file or network I/O).
- Small ints and short strings are shared objects in CPython; the memory view shows that truthfully.
- Don't hand-edit `src/generated/`.
- Use `lessons/names-are-labels.json` as the template for tone and length.
