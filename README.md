# PapaCode

**Free, animated coding and interview-prep courses at [papacode.dev](https://papacode.dev).** 26 "Papa ___" courses (Python, SQL, System Design, Machine Learning, Generative AI, AI Agents, PyTorch, pandas, DSA and more), 780+ short lessons and 595 interview questions. Every step shows the code, what happens in memory and the output, then a **Takeaway** and an **Interview angle**.

<p align="center"><img src="docs/img/lesson-player.gif" width="800" alt="A Papa Python lesson stepping through code: the memory view shows two names pointing at list objects"></p>

| | |
| --- | --- |
| [![Hub with "continue where you left off" and a daily streak](docs/img/hub.webp)](https://papacode.dev/) **Hub:** pick a course, pick up where you left off, keep your streak. | [![One interview question with a quick check and model answer](docs/img/question.webp)](https://papacode.dev/interview-questions/python-developer/explain-args-and-kwargs/) **Interview questions:** every question has its own page with an A-D check, a live code editor where it fits, and a model answer. |
| [![WHERE vs HAVING comparison](docs/img/compare.webp)](https://papacode.dev/compare/) **X vs Y:** the pairs people mix up, side by side. | [![SQL cheat sheet](docs/img/sheet.webp)](https://papacode.dev/sql/cheat-sheet/) **Cheat sheets:** every course on one printable page. |

**What's inside:** animated lessons for beginners and interview prep (one toggle), in-browser Python and SQL practice with answer checking, 12 role-wise interview question sets, a cheat sheet per course, comparison pages, and progress, "continue" and a streak saved in your browser (no login). Pages are static and checked by Lighthouse on every pull request (mobile, slow 4G).

## Developing

```sh
npm install
npm run trace   # regenerate lesson frames (Python 3.12+)
npm run dev
```

The framework courses run real PyTorch, Keras, scikit-learn and Transformers code. Their outputs are recorded in `content/_runs/`, so the build needs none of those libraries. To add or change one of those lessons:

```sh
python3 -m venv ~/mlenv && ~/mlenv/bin/pip install -r scripts/requirements-code.txt   # PySpark lessons also need Java 17+
~/mlenv/bin/python scripts/run_code.py pytorch          # or a course/slug, or --all
npm run trace
```

## Growth settings (build-time environment variables)

Set these in Cloudflare: Workers & Pages → pythoncrunch → Settings → Build → Variables and secrets, then redeploy. All are optional.

| Variable | What it does |
| --- | --- |
| `SITE_URL` | Public base URL used for canonical links, Open Graph, sitemap and robots.txt. Default: the workers.dev URL. Set to `https://<your-domain>` once a custom domain is attached. |
| `CF_ANALYTICS_TOKEN` | Cloudflare Web Analytics site token. Adds the cookie-free beacon to every page. |
| `KIT_FORM_ID` | Kit (kit.com) form id. Shows the "new lessons by email" box on the home page and under each lesson. |

Social share images (`/og/<slug>.png`, 1200×630) are drawn at build time by `src/lib/og.ts`, so new lessons get one automatically.

## Speed check

`.github/workflows/lighthouse.yml` builds the site and runs Lighthouse (mobile) on one page of each kind on every pull request. Budgets (performance ≥ 85, LCP ≤ 3 s, TBT ≤ 300 ms, CLS ≤ 0.1, JS ≤ 300 KB, accessibility ≥ 90, SEO ≥ 95) are in `lighthouserc.cjs`. Run it locally after `npm run build` with `npx @lhci/cli autorun --config=lighthouserc.cjs`.
