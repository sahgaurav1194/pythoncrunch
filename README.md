# PapaCode

The site behind papacode.dev: a hub of "Papa ___" courses. **Papa Python** (`/python/`), **Papa SQL** (`/sql/`), **Papa System Design** (`/system-design/`) and **Papa Machine Learning** (`/machine-learning/`) are live; Papa Generative AI (`/generative-ai/`) shows its planned outline until built. Non-Python lessons live in `content/<course>/` and are built by `scripts/courses.py`. Courses are listed in `src/courses.ts`. Old `/lessons/<slug>/` links redirect to `/python/<slug>/` via `public/_redirects`. See `CLAUDE.md` for layout and commands.

```sh
npm install
npm run trace   # regenerate lesson frames (Python 3.12+)
npm run dev
```

## Growth settings (build-time environment variables)

Set these in Cloudflare: Workers & Pages → pythoncrunch → Settings → Build → Variables and secrets, then redeploy. All are optional.

| Variable | What it does |
| --- | --- |
| `SITE_URL` | Public base URL used for canonical links, Open Graph, sitemap and robots.txt. Default: the workers.dev URL. Set to `https://<your-domain>` once a custom domain is attached. |
| `CF_ANALYTICS_TOKEN` | Cloudflare Web Analytics site token. Adds the cookie-free beacon to every page. |
| `KIT_FORM_ID` | Kit (kit.com) form id. Shows the "new lessons by email" box on the home page and under each lesson. |

Social share images (`/og/<slug>.png`, 1200×630) are drawn at build time by `src/lib/og.ts`, so new lessons get one automatically.
