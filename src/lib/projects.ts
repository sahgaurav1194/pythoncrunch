// Portfolio project builder (/projects/<slug>/): guided projects that end with a GitHub-ready repo (README template) and a resume line.
// Placeholders filled in the browser: {{name}}, {{github}}, {{repo}}, {{result}}, {{extra}}. Original text; lessons linked are our own.

export interface Step { title: string; do: string[]; lessons: [string, string][] }
export interface Project {
  slug: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  time: string;
  course: string;       // course key, for colour and links
  roles: string[];      // who it impresses
  pitch: string;
  stack: string[];
  resultHint: string;   // example for the "your result" box
  steps: Step[];
  tree: string;
  readme: string;
  resume: string[];
}

const common = (run: string) => `## Run it

\`\`\`bash
git clone https://github.com/{{github}}/{{repo}}.git
cd {{repo}}
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
${run}
\`\`\`

## Tests

\`\`\`bash
pytest -q
\`\`\`

## Author

{{name}} · [github.com/{{github}}](https://github.com/{{github}})

Built while learning on [PapaCode](https://papacode.dev).`;

export const PROJECTS: Project[] = [
  {
    slug: 'expense-tracker-cli', title: 'Expense tracker CLI', level: 'Beginner', time: '1 weekend', course: 'python',
    roles: ['Python Developer', 'Fresher / campus roles'],
    pitch: 'A command-line app that records expenses to a CSV file and prints monthly and per-category summaries. Small, but it shows clean functions, file handling, errors and tests.',
    stack: ['Python 3', 'argparse', 'csv', 'pytest'], resultHint: '12 tests passing',
    steps: [
      { title: 'Model one expense', do: ['Write a `dataclass` `Expense(date, amount, category, note)`.', 'Parse the amount safely: reject text and negative numbers with a clear message.'], lessons: [['/python/dataclasses/', 'Dataclasses'], ['/python/custom-exceptions/', 'Custom exceptions']] },
      { title: 'Save and load', do: ['Append rows to `expenses.csv` with the `csv` module.', 'Build the file path from the script folder with `pathlib`.'], lessons: [['/python/json-and-csv/', 'JSON and CSV'], ['/python/files-and-pathlib/', 'Files and pathlib']] },
      { title: 'Commands', do: ['`add`, `list`, `summary --month 2026-12` with `argparse` subcommands.', 'Group totals with `defaultdict(float)` and sort them.'], lessons: [['/python/command-line-args/', 'Command-line args'], ['/python/counter-and-defaultdict/', 'Counter and defaultdict']] },
      { title: 'Test it', do: ['Write pytest tests for parsing, totals and an empty file.', 'Use `tmp_path` so tests never touch your real data.'], lessons: [['/python/pytest-basics/', 'pytest basics']] },
      { title: 'Ship it', do: ['Add a README (below), `requirements.txt` and a `.gitignore`.', 'Push to GitHub and pin the repo on your profile.'], lessons: [['/dev-tools/commits-and-the-three-areas/', 'Commits'], ['/dev-tools/remotes-fetch-pull-push/', 'Remotes, fetch, pull, push']] },
    ],
    tree: 'expense_tracker/\n  __init__.py\n  models.py      # Expense dataclass + parsing\n  storage.py     # CSV load/save\n  cli.py         # argparse commands\ntests/\n  test_models.py\n  test_storage.py\nREADME.md\nrequirements.txt',
    readme: `# Expense tracker CLI

A small command-line app to record expenses and see where the money goes, by month and category.

## Features

- \`add\`, \`list\` and \`summary\` commands
- Data saved to a plain CSV file you can open in Excel
- Clear error messages for bad input
- Tested with pytest ({{result}})
{{extra}}

## Example

\`\`\`bash
python -m expense_tracker.cli add 250 food "lunch"
python -m expense_tracker.cli summary --month 2026-12
\`\`\`

## What I learned

Structuring a Python package, dataclasses, safe file paths with pathlib, argparse subcommands and writing tests with temporary files.

${common('python -m expense_tracker.cli --help')}`,
    resume: ['Built a Python CLI expense tracker with argparse, CSV storage and pytest ({{result}}); packaged it with clear errors and docs.', 'Wrote modular, tested Python (dataclasses, pathlib, defaultdict) for a personal-finance CLI; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'sales-sql-analysis', title: 'Sales analysis in SQL', level: 'Beginner', time: '1 weekend', course: 'sql',
    roles: ['Data Analyst', 'Business Analyst'],
    pitch: 'Load a small online-shop dataset into SQLite and answer real business questions with SQL: top products, month-over-month growth, repeat customers. Finish with a short findings section, as an analyst would.',
    stack: ['SQLite', 'SQL', 'Python (optional, for loading)', 'pytest'], resultHint: 'repeat customers spend 2.3x more',
    steps: [
      { title: 'Design the tables', do: ['Create `customers`, `products`, `orders`, `order_items` with keys and constraints.', 'Load sample rows from CSV (make your own or use a public, licence-friendly dataset).'], lessons: [['/sql/keys-and-constraints/', 'Keys and constraints'], ['/sql/star-schema-queries/', 'Star schema queries']] },
      { title: 'First questions', do: ['Revenue by month and by category with GROUP BY.', 'Top 5 products per category with ROW_NUMBER.'], lessons: [['/sql/group-by/', 'GROUP BY'], ['/sql/top-n-per-group/', 'Top N per group']] },
      { title: 'Growth and retention', do: ['Month-over-month growth with LAG.', 'Repeat vs one-time customers and what each group spends.'], lessons: [['/sql/month-over-month-growth/', 'Month-over-month growth'], ['/sql/lag-and-lead/', 'LAG and LEAD']] },
      { title: 'Check your data', do: ['Queries that find duplicates, NULLs and orders without customers.', 'Wrap the checks in a tiny pytest file that runs them.'], lessons: [['/sql/data-quality-checks-in-sql/', 'Data quality checks in SQL'], ['/sql/duplicates-and-dedupe/', 'Duplicates and dedupe']] },
      { title: 'Write the findings', do: ['3 to 5 findings with the number and the query that proves it.', 'One recommendation a manager could act on.'], lessons: [['/problem-framing/data-storytelling/', 'Data storytelling'], ['/problem-framing/presenting-results-to-leaders/', 'Presenting results to leaders']] },
    ],
    tree: 'sql/\n  schema.sql\n  01_revenue.sql\n  02_top_products.sql\n  03_growth.sql\n  04_retention.sql\n  checks.sql\ndata/          # small CSVs\nload.py\ntests/test_checks.py\nREADME.md',
    readme: `# Sales analysis in SQL

Business questions about an online shop, answered with SQL on SQLite.

## Key findings

- **{{result}}**
- (add 2 to 4 more findings, each with its number)
{{extra}}

## Questions answered

| Question | Query |
|---|---|
| Revenue by month and category | \`sql/01_revenue.sql\` |
| Top 5 products per category | \`sql/02_top_products.sql\` |
| Month-over-month growth | \`sql/03_growth.sql\` |
| Repeat vs one-time customers | \`sql/04_retention.sql\` |

## SQL used

Joins, GROUP BY / HAVING, CTEs, window functions (ROW_NUMBER, LAG), data quality checks.

${common('python load.py && sqlite3 shop.db < sql/01_revenue.sql')}`,
    resume: ['Analysed online-shop sales in SQL (CTEs, window functions) and found that {{result}}; documented queries and data-quality checks.', 'Built a SQLite star schema and month-over-month growth and retention reports; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'churn-prediction', title: 'Customer churn prediction', level: 'Intermediate', time: '1 to 2 weekends', course: 'scikit-learn',
    roles: ['Data Scientist', 'Machine Learning Engineer'],
    pitch: 'Predict which customers will leave, with a leak-free scikit-learn pipeline, honest validation, the right metric for imbalanced data and a short model card. Optional: serve it behind an API.',
    stack: ['pandas', 'scikit-learn', 'matplotlib', 'FastAPI (optional)', 'pytest'], resultHint: '0.84 ROC AUC on a held-out test set',
    steps: [
      { title: 'Frame it', do: ['Write what "churn" means, the decision it drives, and the cost of a false alarm vs a miss.', 'Pick the metric before training.'], lessons: [['/problem-framing/case-reduce-customer-churn/', 'Case: reduce customer churn'], ['/machine-learning/pick-a-metric-for-the-problem/', 'Pick a metric for the problem']] },
      { title: 'Split and explore', do: ['Stratified train/test split first; never look at test again until the end.', 'Plot churn rate by a few key features.'], lessons: [['/scikit-learn/splitting-data-the-right-way/', 'Splitting data the right way'], ['/data-viz/bars-and-histograms/', 'Bars and histograms']] },
      { title: 'Pipeline', do: ['`ColumnTransformer` for numbers (impute + scale) and categories (one-hot).', 'Baseline: logistic regression; then a gradient-boosted model.'], lessons: [['/scikit-learn/columntransformer-for-mixed-data/', 'ColumnTransformer'], ['/scikit-learn/pipelines-stop-data-leakage/', 'Pipelines stop data leakage']] },
      { title: 'Validate honestly', do: ['Cross-validate, tune a few hyperparameters, handle class imbalance.', 'Report precision/recall at the threshold you would actually use.'], lessons: [['/scikit-learn/cross-validation/', 'Cross-validation'], ['/scikit-learn/imbalanced-classes/', 'Imbalanced classes']] },
      { title: 'Explain and ship', do: ['Permutation importance + a one-page model card (data, metric, limits).', 'Save with joblib; optional FastAPI `/predict` endpoint with a test.'], lessons: [['/scikit-learn/permutation-importance-and-pdp/', 'Permutation importance'], ['/scikit-learn/serving-predictions-behind-an-api/', 'Serving predictions behind an API']] },
    ],
    tree: 'notebooks/01_explore.ipynb\nsrc/churn/\n  data.py\n  features.py   # ColumnTransformer\n  train.py\n  serve.py      # optional FastAPI\ntests/\nmodels/        # gitignored\nMODEL_CARD.md\nREADME.md',
    readme: `# Customer churn prediction

Predicts which customers are likely to cancel, so a retention team can reach them first.

## Result

**{{result}}**, using a leak-free scikit-learn pipeline. See [MODEL_CARD.md](MODEL_CARD.md) for data, metric choice and limits.
{{extra}}

## Approach

1. Framed the business decision and the cost of each error
2. Stratified split, then exploration on train only
3. ColumnTransformer pipeline (impute, scale, one-hot)
4. Baseline logistic regression vs gradient boosting, cross-validated
5. Threshold picked from the precision/recall trade-off
6. Permutation importance to explain the drivers

${common('python -m churn.train')}`,
    resume: ['Built a churn model with a leak-free scikit-learn pipeline reaching {{result}}; chose the decision threshold from business costs.', 'Delivered an explainable churn classifier (permutation importance, model card) with tests; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'rag-docs-assistant', title: 'Chat with your docs (RAG)', level: 'Intermediate', time: '1 to 2 weekends', course: 'generative-ai',
    roles: ['Gen AI Engineer', 'AI Engineer'],
    pitch: 'A question-answering assistant over a folder of documents: chunking, embeddings, hybrid retrieval and answers with citations, plus a small evaluation set so you can prove it works.',
    stack: ['Python', 'sentence-transformers or an embeddings API', 'a vector index (FAISS or Chroma)', 'any LLM API', 'Streamlit', 'pytest'], resultHint: '86% of 30 test questions answered correctly with a citation',
    steps: [
      { title: 'Ingest', do: ['Load PDFs or Markdown, split into overlapping chunks, keep the source and page.', 'Try two chunk sizes and keep notes.'], lessons: [['/generative-ai/chunking/', 'Chunking'], ['/generative-ai/embeddings/', 'Embeddings']] },
      { title: 'Retrieve', do: ['Embed chunks into a vector index.', 'Add keyword search and combine (hybrid), then rerank the top hits.'], lessons: [['/generative-ai/vector-databases/', 'Vector databases'], ['/generative-ai/hybrid-search-and-reranking/', 'Hybrid search and reranking']] },
      { title: 'Answer with citations', do: ['Prompt: answer only from the given chunks, cite them, say "not found" otherwise.', 'Stream the answer to a Streamlit chat UI.'], lessons: [['/generative-ai/citations-and-grounding/', 'Citations and grounding'], ['/ai-apps/a-chat-ui/', 'A chat UI']] },
      { title: 'Evaluate', do: ['Write 20 to 30 questions with expected answers.', 'Score retrieval hit rate and answer correctness; log failures.'], lessons: [['/generative-ai/writing-evals/', 'Writing evals'], ['/generative-ai/when-rag-fails/', 'When RAG fails']] },
      { title: 'Harden', do: ['Guard against prompt injection hidden in documents.', 'Cache embeddings; keep API keys in environment variables, never in the repo.'], lessons: [['/generative-ai/prompt-injection/', 'Prompt injection'], ['/generative-ai/caching-and-batching/', 'Caching and batching']] },
    ],
    tree: 'rag/\n  ingest.py\n  retrieve.py\n  answer.py\napp.py          # Streamlit UI\nevals/\n  questions.jsonl\n  run_evals.py\ntests/\n.env.example\nREADME.md',
    readme: `# Chat with your docs (RAG)

Ask questions about a folder of documents and get answers with citations to the exact source.

## Result

**{{result}}** on a hand-written evaluation set (\`evals/questions.jsonl\`).
{{extra}}

## How it works

1. **Ingest:** split documents into overlapping chunks with source + page
2. **Retrieve:** hybrid search (vectors + keywords), then rerank
3. **Answer:** the model answers only from retrieved chunks and cites them, or says it could not find it
4. **Evaluate:** retrieval hit rate and answer correctness, failures logged

## Safety

Documents are treated as data, not instructions (prompt-injection guard). API keys come from \`.env\`, never committed.

${common('cp .env.example .env  # add your key\npython -m rag.ingest docs/\nstreamlit run app.py')}`,
    resume: ['Built a RAG assistant with hybrid retrieval, reranking and cited answers, reaching {{result}}.', 'Designed an evaluation set and prompt-injection guard for an LLM document assistant; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'support-agent-langgraph', title: 'Support agent with LangGraph', level: 'Advanced', time: '2 weekends', course: 'langgraph',
    roles: ['Agentic AI Engineer', 'Gen AI Engineer'],
    pitch: 'A customer-support agent that looks up orders with tools, drafts refunds and waits for a human to approve before acting. Shows state graphs, tool calling, checkpoints and human-in-the-loop.',
    stack: ['LangGraph', 'Pydantic', 'any chat model (or a fake one for tests)', 'SQLite', 'pytest'], resultHint: 'handles 18 of 20 scripted support cases end to end',
    steps: [
      { title: 'Tools', do: ['`get_order(id)` and `draft_refund(id, amount)` over a small SQLite table.', 'Validate tool inputs with Pydantic.'], lessons: [['/langgraph/tools-with-tool/', 'Tools with @tool'], ['/langgraph/models-and-validation/', 'Models and validation']] },
      { title: 'Graph', do: ['State with messages; nodes for the model and tools; conditional edge back to the model.', 'Cap the number of steps.'], lessons: [['/langgraph/state-nodes-and-edges/', 'State, nodes and edges'], ['/langgraph/a-tool-calling-agent/', 'A tool-calling agent']] },
      { title: 'Human approval', do: ['Interrupt before any refund; resume with approve or reject.', 'Persist threads with a checkpointer.'], lessons: [['/langgraph/human-in-the-loop-with-interrupt/', 'Human-in-the-loop with interrupt'], ['/langgraph/checkpoints-and-threads/', 'Checkpoints and threads']] },
      { title: 'Test without an API key', do: ['A fake chat model with scripted replies so tests are deterministic.', '20 scripted cases: happy path, missing order, refund too large.'], lessons: [['/langgraph/error-handling-in-agent-graphs/', 'Error handling in agent graphs'], ['/ai-agents/agent-benchmarks-and-evals/', 'Agent benchmarks and evals']] },
      { title: 'Make it safe', do: ['Least-privilege tools, a refund limit, and logs of every tool call.', 'Explain the failure modes you guard against in the README.'], lessons: [['/ai-agents/sandboxing-and-approvals/', 'Sandboxing and approvals'], ['/ai-agents/agent-failure-modes/', 'Agent failure modes']] },
    ],
    tree: 'agent/\n  tools.py\n  graph.py\n  state.py\n  fake_model.py   # for tests\ncases/support_cases.jsonl\ntests/\nREADME.md',
    readme: `# Support agent with LangGraph

A customer-support agent that looks up orders, drafts refunds, and **waits for a human to approve** before any money moves.

## Result

**{{result}}** (\`cases/support_cases.jsonl\`, run with a scripted fake model, so no API key is needed for tests).
{{extra}}

## Design

- **Graph:** model node, tool node, conditional loop, step cap
- **Tools:** \`get_order\`, \`draft_refund\`, inputs validated with Pydantic
- **Human-in-the-loop:** interrupt before refunds; resume with approve or reject
- **Memory:** checkpointed threads, so a conversation survives restarts
- **Safety:** least-privilege tools, refund limit, every tool call logged

${common('python -m agent.graph  # interactive demo')}`,
    resume: ['Built a LangGraph support agent with tool calling, checkpoints and human approval before refunds; {{result}}.', 'Designed deterministic agent tests with a scripted fake model and safety limits on tools; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'pyspark-medallion-pipeline', title: 'Batch data pipeline in PySpark', level: 'Intermediate', time: '2 weekends', course: 'pyspark',
    roles: ['Data Engineer'],
    pitch: 'Turn raw event files into clean, analysis-ready tables with a bronze, silver, gold pipeline in PySpark: schema checks, dedupe, partitioned Parquet, data quality tests and an idempotent re-run.',
    stack: ['PySpark', 'Parquet', 'pytest', 'Airflow or a Makefile (optional)'], resultHint: 'processes 1M events in 40 s on a laptop, re-runs safely',
    steps: [
      { title: 'Bronze', do: ['Read raw JSON/CSV with an explicit schema; keep bad rows in a quarantine table.', 'Add ingestion date and source file columns.'], lessons: [['/pyspark/sparksession-and-dataframes/', 'SparkSession and DataFrames'], ['/data-engineering/medallion-bronze-silver-gold/', 'Medallion: bronze, silver, gold']] },
      { title: 'Silver', do: ['Clean types, drop duplicates by event id, join dimensions (broadcast the small one).'], lessons: [['/pyspark/joins-and-broadcast-joins/', 'Joins and broadcast joins'], ['/pyspark/data-validation/', 'Data validation']] },
      { title: 'Gold', do: ['Daily metrics per user and per product with window functions.', 'Write Parquet partitioned by date.'], lessons: [['/pyspark/window-functions/', 'Window functions'], ['/pyspark/writing-with-partitionby/', 'Writing with partitionBy']] },
      { title: 'Make re-runs safe', do: ['Overwrite only the partitions you process, so a re-run gives the same result.', 'Add a backfill command for a date range.'], lessons: [['/data-engineering/idempotent-pipelines-and-backfills/', 'Idempotent pipelines and backfills'], ['/pyspark/overwrites-upserts-and-table-formats/', 'Overwrites, upserts and table formats']] },
      { title: 'Test and tune', do: ['pytest with a local SparkSession and tiny DataFrames.', 'Read the query plan; fix one shuffle or skew problem and note the speed-up.'], lessons: [['/pyspark/testing-spark-code/', 'Testing Spark code'], ['/pyspark/reading-the-query-plan/', 'Reading the query plan']] },
    ],
    tree: 'pipeline/\n  bronze.py\n  silver.py\n  gold.py\n  quality.py\n  run.py          # --date / --from --to\ntests/\ndata/sample/\nREADME.md',
    readme: `# Batch data pipeline in PySpark

Raw event files in, clean analysis-ready tables out, using a bronze → silver → gold design.

## Result

**{{result}}**
{{extra}}

## Layers

| Layer | What happens |
|---|---|
| Bronze | Raw files read with an explicit schema; bad rows quarantined |
| Silver | Types cleaned, duplicates removed by event id, dimensions joined |
| Gold | Daily user and product metrics, Parquet partitioned by date |

## Reliability

Idempotent: each run overwrites only its own date partitions, so re-runs and backfills give the same result. Data quality checks fail the run on bad data.

${common('python -m pipeline.run --date 2026-12-01')}`,
    resume: ['Built a PySpark medallion pipeline with schema checks, dedupe and partitioned Parquet; {{result}}.', 'Made a batch pipeline idempotent with partition overwrites and backfills, tested with pytest; repo: github.com/{{github}}/{{repo}}.'],
  },
  {
    slug: 'url-shortener-api', title: 'URL shortener API', level: 'Intermediate', time: '1 to 2 weekends', course: 'system-design',
    roles: ['Backend Engineer', 'Python Developer'],
    pitch: 'The classic system-design question, built for real: a FastAPI service that creates short links, redirects fast, counts clicks and rate-limits abuse, with a design doc that explains how it would scale.',
    stack: ['FastAPI', 'SQLite (Postgres later)', 'Pydantic', 'pytest', 'Docker'], resultHint: 'p95 redirect under 10 ms locally with a cache',
    steps: [
      { title: 'API', do: ['`POST /links` (validate the URL with Pydantic) and `GET /{code}` → 307 redirect.', 'Return proper status codes for bad input and unknown codes.'], lessons: [['/ai-apps/your-first-endpoint/', 'Your first endpoint'], ['/ai-apps/errors-and-status-codes/', 'Errors and status codes']] },
      { title: 'Short codes', do: ['Base62-encode an auto-increment id; explain why not random or hash.', 'Unique index on the code.'], lessons: [['/system-design/unique-id-generation/', 'Unique ID generation'], ['/system-design/design-a-url-shortener/', 'Design a URL shortener']] },
      { title: 'Speed and abuse', do: ['In-memory LRU cache for hot codes.', 'Rate-limit link creation per client.'], lessons: [['/system-design/cache-eviction-lru-lfu/', 'Cache eviction: LRU and LFU'], ['/system-design/rate-limiting/', 'Rate limiting']] },
      { title: 'Test and package', do: ['pytest with FastAPI TestClient.', 'Dockerfile; run with one command.'], lessons: [['/ai-apps/testing-an-api/', 'Testing an API'], ['/dev-tools/docker-for-developers/', 'Docker for developers']] },
      { title: 'Design doc', do: ['One page: requirements, estimates, data model, how to scale reads (cache, replicas) and writes (id ranges, sharding).'], lessons: [['/system-design/back-of-the-envelope-estimates/', 'Back-of-the-envelope estimates'], ['/problem-framing/a-one-page-design-doc/', 'A one-page design doc']] },
    ],
    tree: 'app/\n  main.py\n  models.py\n  codes.py       # base62\n  cache.py\n  ratelimit.py\ntests/\nDESIGN.md\nDockerfile\nREADME.md',
    readme: `# URL shortener API

A FastAPI service that creates short links, redirects fast and counts clicks. Comes with a [design doc](DESIGN.md) on how it would scale.

## Result

**{{result}}**
{{extra}}

## Endpoints

| Method | Path | What it does |
|---|---|---|
| POST | \`/links\` | Create a short link (URL validated) |
| GET | \`/{code}\` | 307 redirect, click counted |
| GET | \`/links/{code}/stats\` | Click count |

## Design highlights

Base62 codes from auto-increment ids, unique index, LRU cache for hot links, per-client rate limit on creation. See DESIGN.md for estimates and scaling (replicas, id ranges, sharding).

${common('uvicorn app.main:app --reload')}`,
    resume: ['Built a FastAPI URL shortener with base62 ids, LRU caching and rate limiting; {{result}}.', 'Wrote a scaling design doc (estimates, caching, sharding) and Dockerised a tested API; repo: github.com/{{github}}/{{repo}}.'],
  },
];

export const projectHref = (p: Project) => `/projects/${p.slug}/`;
