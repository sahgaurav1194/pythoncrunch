# PythonCrunch

Free Python course of short animated lessons. Each step shows code, memory (names → objects) and output, plus a Takeaway and an Interview angle. Audience: complete beginners and interview-prep developers (toggle).

## Layout
- `lessons/<slug>.json` — authored lessons. Schema: `schema/lesson.schema.json` (3–10 steps, code ≤12 lines, takeaway ≤160 chars).
- `scripts/trace.py` — runs each step's code under `sys.settrace`, writes `src/generated/<slug>.json` (+ `index.json`). Generated files are committed so Cloudflare Pages needs no Python.
- `src/components/LessonPlayer.tsx` (React island) + `MemoryView.tsx` (SVG). Pages in `src/pages/`.

## Commands
- `npm run trace` after editing any lesson. `npm run check` validates lessons, fails on stale generated files, then builds.
- `npm run dev` for local preview. Deploy: Cloudflare Pages, build `npm run build`, output `dist`.

## Rules
- Keep lesson code deterministic (no randomness, time, input, file or network I/O).
- Small ints and short strings are shared objects in CPython; the memory view shows that truthfully.
- Don't hand-edit `src/generated/`.
- Use `lessons/names-are-labels.json` as the template for tone and length.
