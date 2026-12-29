// The PapaCode course catalogue shown on the hub (/). One entry per "Papa ___" course.
// status 'live' links to the course; 'soon' gets its own page at /<key>/ with the planned outline.
export interface Course {
  key: string;            // URL path segment, e.g. 'sql' -> /sql/
  name: string;           // shown everywhere, e.g. 'Papa SQL'
  subject: string;        // the word after "Papa", used in the logo
  tagline: string;
  blurb: string;
  color: string;          // card background CSS variable
  status: 'live' | 'soon';
  group: Group;           // hub section
  icon: string;           // 1-3 characters shown in the card badge
  needs?: string;         // what to know first, shown on the hub card
  outline: { title: string; topics: string[] }[];
  // filled in from the maps at the end of this file:
  level?: Level;          // Beginner / Intermediate / Advanced tag on cards and course homes
  start?: number;         // "Start here" core course, in this order (1 = first)
  pic?: string;           // emoji shown in the hub card badge (instead of the letters in `icon`)
  short?: string;         // one-line description for hub cards
  seeAlso?: Record<number, { key: string; note: string }>; // part -> another course that goes deeper on it
}

export type Level = 'Beginner' | 'Intermediate' | 'Advanced';

export type Group = 'foundations' | 'data' | 'ai' | 'production' | 'frameworks' | 'craft' | 'interview';
export const GROUPS: { key: Group; title: string; blurb: string; tone?: string }[] = [
  { key: 'foundations', title: 'Coding foundations', blurb: 'Start here: the language, the database, APIs and how big systems fit together.' },
  { key: 'data', title: 'Data science and data engineering', blurb: 'Statistics and experiments, charts that explain, and the pipelines, warehouses and streams that feed every model.' },
  { key: 'ai', title: 'AI and machine learning', blurb: 'How models learn and how LLMs work, drawn step by step.' },
  { key: 'production', title: 'AI in production and cloud', blurb: 'Agents, MCP, evals, LLM serving, MLOps, AWS and Google Cloud: what AI/ML, Agentic AI and cloud engineer roles ask for.' },
  { key: 'frameworks', title: 'Frameworks, hands-on', blurb: 'Real scikit-learn, PyTorch, Keras, Hugging Face, LangGraph, pandas and PySpark code, run line by line with every value on screen.' },
  { key: 'craft', title: 'Engineering craft and career', blurb: 'Frame problems, communicate results, ship responsibly, and use Git, GitHub, packaging, code review and AI coding tools like a pro.' },
  { key: 'interview', title: 'Interview prep', blurb: 'Data structures and algorithms, the ML coding round, then drill questions by role.' },
];

export const COURSES: Course[] = [
  {
    key: 'python', group: 'foundations', icon: 'Py', name: 'Papa Python', subject: 'Python', color: 'var(--blue-soft)', status: 'live',
    tagline: 'Python, one animated step at a time.',
    blurb: 'Watch what your code does in memory, line by line, from your first variable to the questions interviewers love.',
    outline: [],
  },
  {
    key: 'sql', group: 'foundations', icon: 'SQL', name: 'Papa SQL', subject: 'SQL', color: 'var(--sage)', status: 'live',
    tagline: 'SQL, one query at a time.',
    blurb: 'See every query run against a small table: which rows survive each clause, how joins match, how window functions slide, plus views, JSON, dates, pivots and triggers.',
    outline: [
      { title: 'SQL from zero', topics: ['Tables, rows and columns', 'SELECT and FROM', 'WHERE filters rows', 'ORDER BY and LIMIT'] },
      { title: 'Filtering well', topics: ['AND, OR and NOT', 'IN, BETWEEN and LIKE', 'NULL and three-valued logic', 'CASE expressions'] },
      { title: 'Aggregation', topics: ['COUNT, SUM, AVG, MIN, MAX', 'GROUP BY', 'HAVING vs WHERE', 'The order a query really runs in'] },
      { title: 'Joins', topics: ['INNER JOIN', 'LEFT and RIGHT JOIN', 'FULL and CROSS JOIN', 'Self joins', 'Why joins duplicate rows'] },
      { title: 'Subqueries and CTEs', topics: ['Scalar and IN subqueries', 'Correlated subqueries and EXISTS', 'WITH (CTEs)', 'Recursive CTEs'] },
      { title: 'Window functions', topics: ['OVER and PARTITION BY', 'ROW_NUMBER, RANK, DENSE_RANK', 'LAG and LEAD', 'Running totals and frames'] },
      { title: 'Changing data safely', topics: ['INSERT, UPDATE, DELETE', 'Keys and constraints', 'Transactions and ACID', 'Isolation levels'] },
      { title: 'Speed', topics: ['How indexes work', 'Reading a query plan', 'When an index is not used', 'Normalization vs denormalization'] },
      { title: 'Interview patterns', topics: ['Top N per group', 'Second highest salary', 'Duplicates and dedupe', 'Gaps and islands', 'Month-over-month growth'] },
      { title: 'Data warehousing in SQL', topics: ['Star schema queries', 'Slowly changing dimensions in SQL', 'Incremental loads with upsert', 'Data quality checks in SQL', 'Sessionizing events'] },
      { title: 'More SQL toolkit', topics: ['UNION, INTERSECT and EXCEPT', 'Views and materialized views', 'String functions', 'Dates and times in SQL', 'Pivoting rows into columns', 'Subtotals: ROLLUP and GROUPING SETS', 'JSON columns in SQL', 'NTILE, percent rank and percentiles', 'FIRST_VALUE, LAST_VALUE and frames', 'Triggers and stored procedures'] },
    ],
  },
  {
    key: 'system-design', group: 'foundations', icon: 'SD', name: 'Papa System Design', subject: 'System Design', color: 'var(--lav)', status: 'live',
    tagline: 'System design, one box and arrow at a time.',
    blurb: 'Watch a request travel through load balancers, caches, queues and databases: building blocks, 16 classic case studies, ML system design and the trade-offs interviewers ask about.',
    outline: [
      { title: 'Foundations', topics: ['Latency vs throughput', 'Availability and the nines', 'Back-of-the-envelope estimates', 'Vertical vs horizontal scaling'] },
      { title: 'Networking and APIs', topics: ['What happens when you type a URL', 'DNS and CDNs', 'HTTP, REST, gRPC and WebSockets', 'Load balancers'] },
      { title: 'Storage', topics: ['SQL vs NoSQL', 'Indexes', 'Replication', 'Sharding and consistent hashing'] },
      { title: 'Caching', topics: ['Cache-aside, write-through, write-back', 'Eviction: LRU and LFU', 'Cache invalidation', 'Hot keys'] },
      { title: 'Async systems', topics: ['Message queues', 'Pub/sub and event streams', 'Idempotency and retries', 'Exactly-once is a myth'] },
      { title: 'Consistency', topics: ['CAP and PACELC', 'Strong vs eventual consistency', 'Leader election and consensus', 'Distributed transactions and sagas'] },
      { title: 'Reliability', topics: ['Rate limiting', 'Circuit breakers and backoff', 'Monitoring, logs and tracing', 'Graceful degradation'] },
      { title: 'Classic designs', topics: ['Design a URL shortener', 'Design a rate limiter', 'Design a chat app', 'Design a news feed', 'Design ride sharing', 'Design video streaming'] },
      { title: 'Data at scale', topics: ['Batch vs stream processing', 'MapReduce, the idea', 'Kafka topics, partitions and offsets', 'Kafka consumer groups', 'Kafka replication and delivery', 'Stream processing: windows and watermarks', 'Lakes, warehouses and lakehouses'] },
      { title: 'More building blocks', topics: ['API gateways and service discovery', 'Monolith vs microservices', 'Unique ID generation at scale', 'Bloom filters and other sketches', 'Quorums, gossip and anti-entropy', 'Search and inverted indexes', 'Geospatial indexes', 'Blob and object storage', 'Auth: sessions, JWTs, OAuth and SSO'] },
      { title: 'More case studies', topics: ['Design search autocomplete', 'Design a web crawler', 'Design a notification system', 'Design a distributed key-value store', 'Design a payment system', 'Design file sync like Dropbox', 'Design collaborative editing', 'Design ticket booking', 'Design a real-time leaderboard', 'Design metrics and logging'] },
      { title: 'ML system design', topics: ['A framework for ML design questions', 'Design a recommendation system', 'Design search ranking', 'Design ads click prediction', 'Design a social feed ranking system', 'Design harmful content detection', 'Design visual search'] },
      { title: 'Interview framework', topics: ['A step-by-step framework', 'Clarifying requirements', 'Drawing the high-level design', 'Deep dives and trade-offs'] },
    ],
  },
  {
    key: 'api', group: 'foundations', icon: 'API', name: 'Papa API', subject: 'API', color: 'var(--lav)', status: 'live',
    needs: 'Nothing for part 1; basic Python helps later',
    tagline: 'How programs talk to each other, one request at a time.',
    blurb: 'Watch requests, status codes and tokens travel between client and server. Then design REST APIs that last, handle retries and payments safely, and compare GraphQL, gRPC and webhooks.',
    outline: [
      { title: 'APIs from zero', topics: ['What an API is', 'What happens before the first byte', 'Anatomy of an HTTP request', 'Headers: the notes on the envelope', 'Status codes that tell the truth', 'JSON: the shape of the data', 'Try an API: docs, curl and API clients', 'Calling an API from the terminal and Python', 'Build your first API', 'From an API to a database'] },
      { title: 'REST design', topics: ['Resources and URLs', 'Safe and idempotent methods', 'PUT vs PATCH', 'Filtering, sorting and choosing fields', 'Pagination: offset vs cursor', 'Error responses that help', 'Versioning and breaking changes'] },
      { title: 'Designing for users', topics: ['Start from what users want to do', 'Names and data types that explain themselves', 'Relationships: embed, link or nest', 'Actions that are not create, read, update, delete', 'Bulk operations: many things in one call', 'Files: uploads and downloads', 'Describe data with JSON Schema'] },
      { title: 'API security', topics: ['API keys and basic auth', 'Sessions vs tokens', 'Inside a JWT', 'OAuth 2.0 and OpenID Connect', 'CORS explained', 'Object-level access and the OWASP API risks', 'Scopes and machine-to-machine access', 'Mutual TLS and signed requests', 'The other half of the OWASP API top ten', 'Rotating keys without downtime'] },
      { title: 'Reliability', topics: ['Rate limiting', 'Timeouts, retries and backoff', 'Idempotency keys', 'HTTP caching and ETags', 'Long-running work: 202 and polling', 'Circuit breakers and bulkheads', 'Load shedding: refusing work to survive', 'Sagas and the outbox: changes across services'] },
      { title: 'Beyond REST', topics: ['GraphQL basics', 'gRPC and Protocol Buffers', 'Webhooks done right', 'WebSockets and server-sent events', 'Choosing an API style', 'GraphQL: schema, mutations and errors', 'GraphQL federation: one graph, many teams', 'gRPC in practice: streams, deadlines, evolution', 'Event APIs and AsyncAPI', 'SOAP, files and other legacy', 'APIs for AI agents and MCP'] },
      { title: 'Shipping APIs', topics: ['OpenAPI: contract first', 'Testing an API', 'API gateways', 'Monitoring an API'] },
      { title: 'APIs at scale', topics: ['Documentation people finish reading', 'Style guides and API governance', 'SDKs and client libraries', 'Load testing: how much can it take?', 'Tuning: where the milliseconds go', 'The life of an API: from idea to switch-off', 'Many customers: tenants, plans and billing'] },
      { title: 'Interview cases', topics: ['Case: design a payments API', 'Case: debug a slow API', 'Case: design a booking API', 'Case: design a rate limiter', 'Case: open an internal API to partners'] },
    ],
  },
  {
    key: 'statistics', group: 'data', icon: 'σ', name: 'Papa Statistics', subject: 'Statistics', color: 'var(--sky)', status: 'live',
    needs: 'Python basics, Papa pandas helps',
    tagline: 'Statistics and experiments, one sample at a time.',
    blurb: 'Real NumPy, SciPy and statsmodels code: distributions, the bootstrap, p-values, power, A/B tests, CUPED, bandits, causal inference, MLE and Bayesian inference, GLMs, time series, survival analysis and the stats interview round.',
    outline: [
      { title: 'Describing data', topics: ['Mean, median and robust estimates', 'Spread: variance, std and IQR', 'Percentiles and outliers', 'Correlation is not causation'] },
      { title: 'Distributions and sampling', topics: ['The normal curve and z-scores', 'Binomial, Poisson and exponential', 'Sampling distributions and the CLT', 'The bootstrap', 'Confidence intervals', 'Maximum likelihood estimation', 'Bayesian inference: priors and posteriors'] },
      { title: 'Hypothesis testing', topics: ['Hypothesis tests and p-values', 't-tests', 'Permutation tests', 'Chi-square tests', 'ANOVA', 'Multiple testing', 'Power and sample size', 'Non-parametric tests'] },
      { title: 'Experiments', topics: ['Designing an A/B test', 'A/A tests and sample ratio mismatch', 'Peeking and sequential testing', 'CUPED variance reduction', 'Multi-armed bandits', 'Uplift modeling: who to treat'] },
      { title: 'Causal inference', topics: ['Confounders and Simpson\'s paradox', 'Difference-in-differences', 'Propensity scores and matching', 'Regression with controls', 'Instrumental variables and regression discontinuity'] },
      { title: 'Regression for inference', topics: ['Reading a regression table', 'Logistic regression and odds ratios', 'Regression diagnostics', 'Poisson regression and GLMs', 'Time series: trend, seasonality and ARIMA', 'Survival analysis'] },
      { title: 'The stats round', topics: ['Bayes\' theorem questions', 'Probability and expected value puzzles', 'Explain a p-value to a manager'] },
    ],
  },
  {
    key: 'data-viz', group: 'data', icon: '▟', name: 'Papa Data Visualization', subject: 'Data Visualization', color: 'var(--peach)', status: 'live',
    needs: 'Python basics, Papa pandas helps',
    tagline: 'matplotlib and seaborn, one chart at a time.',
    blurb: 'Real matplotlib and seaborn code with every chart drawn on screen as it is built: figures and axes, distributions, relationships, heatmaps, facets, and charts that tell a story.',
    outline: [
      { title: 'matplotlib', topics: ['Figures and Axes', 'Line and scatter plots', 'Bars and histograms', 'Labels, legends and annotations', 'Subplots and layouts', 'Time series charts that tell the truth'] },
      { title: 'seaborn', topics: ['seaborn and tidy data', 'Distributions', 'Relationships and hue', 'Comparing categories', 'Heatmaps and correlation', 'Facets and pair plots'] },
      { title: 'Charts that work', topics: ['Picking the right chart', 'Decluttering a chart', 'Plots every ML engineer draws', 'Telling a story with data', 'Showing uncertainty', 'Colour and accessibility', 'Interactive charts with Plotly'] },
    ],
  },  {
    key: 'business-analyst', group: 'data', icon: 'BA', name: 'Papa Business Analyst', subject: 'Business Analyst', color: 'var(--sky)', status: 'live',
    needs: 'Nothing; Papa SQL helps for the data parts',
    tagline: 'Requirements, KPIs, Excel and Power BI, one diagram at a time.',
    blurb: 'The core business analyst job, drawn step by step: stakeholders and elicitation, BRDs and user stories, process maps, KPIs and metric trees, Excel, Power BI and DAX, decision analysis and BA case interviews.',
    outline: [
      { title: 'The BA role', topics: ['What a business analyst does', 'The six areas of BA work', 'Strategy analysis: PESTLE and SWOT', 'The business case and options'] },
      { title: 'Stakeholders and elicitation', topics: ['Stakeholder mapping: power and interest', 'RACI: who does what', 'Elicitation interviews', 'Workshops, observation and surveys', 'Root cause: five whys and fishbone'] },
      { title: 'Requirements', topics: ['Business, user, functional and non-functional', 'Writing good requirements', 'User stories and INVEST', 'Acceptance criteria: Given, When, Then', 'Use cases', 'The BRD: business requirements document', 'Prioritizing with MoSCoW and Kano', 'Traceability and change control', 'Reviews, validation and UAT'] },
      { title: 'Process and data modeling', topics: ['As-is and to-be process maps', 'BPMN basics', 'SIPOC and value streams', 'Gap analysis', 'Data models for BAs (ERDs)'] },
      { title: 'Business metrics and KPIs', topics: ['Metrics, KPIs and CSFs', 'Vanity vs actionable metrics', 'North star and the one metric that matters', 'The AARRR funnel', 'Cohorts and retention', 'Unit economics: CAC and LTV', 'Metrics by business model', 'Metric trees: why did it drop?'] },
      { title: 'Excel for analysts', topics: ['Cell references and formulas', 'Lookups: XLOOKUP and VLOOKUP', 'IF, SUMIFS and COUNTIFS', 'Pivot tables', 'Cleaning data in Excel', 'What-if: Goal Seek and data tables'] },
      { title: 'Power BI dashboards', topics: ['The Power BI workflow (and Tableau)', 'Power Query: shaping data', 'Star schema and relationships', 'DAX: measures vs calculated columns', 'CALCULATE and filter context', 'Time intelligence: YTD and last year', 'Designing a KPI dashboard', 'Sharing and row-level security'] },
      { title: 'Decision analysis', topics: ['NPV, payback and ROI', 'Decision trees and expected value', 'Sensitivity and scenarios', 'Simple forecasting: moving averages and smoothing', 'Optimization with Solver', 'Monte Carlo simulation for risk'] },
      { title: 'Communicating and delivering', topics: ['A stakeholder communication plan', 'Presenting findings and recommendations', 'The BA in agile teams', 'Change management and benefits realization'] },
      { title: 'BA interview cases', topics: ['Case: revenue dropped 15%', 'Case: gather requirements for a feature', 'Case: design a sales dashboard'] },
    ],
  },
  {
    key: 'data-engineering', group: 'data', icon: 'DE', name: 'Papa Data Engineering', subject: 'Data Engineering', color: 'var(--sage)', status: 'live',
    needs: 'SQL basics, Papa System Design helps',
    tagline: 'Data engineering, one pipeline at a time.',
    blurb: 'Watch data flow from sources to warehouses: Hadoop (HDFS, MapReduce, YARN, Hive), ingestion and CDC, Parquet and Iceberg, star schemas and Data Vault, dbt, Kafka and Flink, Airflow, data mesh and data quality.',
    outline: [
      { title: 'Foundations', topics: ['What a data engineer does', 'The data engineering lifecycle', 'Source systems', 'Undercurrents: security, DataOps and orchestration'] },
      { title: 'Ingestion', topics: ['Batch vs streaming ingestion', 'Change data capture', 'ETL vs ELT'] },
      { title: 'Storage', topics: ['Row vs columnar storage', 'Object storage and data lakes', 'Table formats: Iceberg, Delta and Hudi', 'Partitioning, file sizes and compaction'] },
      { title: 'Warehousing and modeling', topics: ['Cloud warehouses: Snowflake and BigQuery', 'Facts, dimensions and star schemas', 'Slowly changing dimensions', 'Medallion layers: bronze, silver, gold'] },
      { title: 'NoSQL in practice', topics: ['Key-value and document stores', 'Modeling for MongoDB', 'Cassandra: partition and clustering keys', 'Picking a database'] },
      { title: 'Real-time pipelines', topics: ['Kafka producers in code', 'Kafka consumers in code', 'Flink jobs: state and windows', 'Exactly-once pipelines end to end'] },
      { title: 'Pipelines that last', topics: ['Orchestration with Airflow', 'Idempotent pipelines and backfills', 'Data quality tests and contracts', 'Lineage, catalogs and governance', 'Entity resolution'] },
      { title: 'Hadoop ecosystem', topics: ['The Hadoop idea: move code to the data', 'HDFS: blocks and replication', 'NameNode, DataNodes and the read path', 'MapReduce, step by step', 'YARN: sharing a cluster', 'Hive: SQL on files', 'HBase and the rest of the ecosystem', 'From Hadoop to Spark and the cloud'] },
      { title: 'Modeling and file formats', topics: ['Inmon vs Kimball vs Data Vault', 'OLAP cubes and pre-aggregation', 'Inside a Parquet file', 'Avro, ORC and schema evolution', 'dbt: models, tests and incremental loads', 'Query engines: Trino, Presto and Athena'] },
      { title: 'Modern data platform', topics: ['Kafka Connect and Debezium', 'Data mesh', 'Reverse ETL and serving data', 'Cloud data services, mapped', 'Keeping data platform costs down'] },
      { title: 'Interview questions', topics: ['Design a batch analytics pipeline', 'Design a real-time feature pipeline'] },
    ],
  },
  {
    key: 'machine-learning', group: 'ai', icon: 'ML', name: 'Papa Machine Learning', subject: 'Machine Learning', color: 'var(--peach)', status: 'live',
    tagline: 'Machine learning, one update at a time.',
    blurb: 'See models learn step by step: weights moving, loss falling, trees splitting, and why a model overfits.',
    outline: [
      { title: 'ML from zero', topics: ['What learning from data means', 'Features and labels', 'Train, validation and test sets', 'Supervised vs unsupervised'] },
      { title: 'The math you need', topics: ['Vectors and dot products', 'Derivatives and gradients', 'Probability basics', 'Gradient descent, animated'] },
      { title: 'Linear and classic models', topics: ['Linear regression', 'Loss functions', 'Logistic regression', 'Softmax and multiclass classification', 'Regularization (L1, L2)', 'k-NN and SVMs', 'Naive Bayes', 'Polynomial features and learning curves', 'The kernel trick'] },
      { title: 'Trees and ensembles', topics: ['Decision trees', 'Random forests', 'Gradient boosting', 'Voting and stacking', 'Feature importance'] },
      { title: 'Evaluating models', topics: ['Accuracy, precision, recall, F1', 'ROC and AUC', 'Cross-validation', 'Bias vs variance', 'Hyperparameter tuning: grid, random and beyond', 'A/B tests and hypothesis tests', 'Probability calibration'] },
      { title: 'Unsupervised learning', topics: ['k-means', 'DBSCAN and Gaussian mixtures', 'Hierarchical clustering', 'Curse of dimensionality (and t-SNE/UMAP)', 'PCA', 'Anomaly detection', 'Semi-supervised learning'] },
      { title: 'Neural networks', topics: ['Neurons and activations', 'Backpropagation', 'Your first training loop', 'Optimizers: SGD, momentum, Adam', 'Training deep networks: init, clipping, schedules', 'Regularising neural networks'] },
      { title: 'Deep learning', topics: ['CNNs for images', 'Object detection and segmentation', 'RNNs and sequences', 'Embeddings', 'Transfer learning', 'Autoencoders', 'Reinforcement learning basics', 'Deep Q-networks', 'GANs: generator vs discriminator', 'Variational autoencoders', 'Vision Transformers', 'Graph neural networks'] },
      { title: 'ML in practice', topics: ['An end-to-end ML project', 'Feature engineering', 'Data leakage', 'Imbalanced data', 'Forecasting time series', 'Shipping and monitoring a model', 'Forecasting with deep nets', 'Case study: fraud detection', 'Recommender systems', 'Learning to rank', 'Online learning', 'Model compression'] },
      { title: 'Interview questions', topics: ['Interview: pick a metric', 'Interview: debug a model that won\'t learn', 'Interview: ML system design basics'] },
    ],
  },
  {
    key: 'generative-ai', group: 'ai', icon: 'AI', name: 'Papa Generative AI', subject: 'Generative AI', color: 'var(--yellow-soft)', status: 'live',
    tagline: 'Generative AI, one token at a time.',
    blurb: 'Watch text become tokens, tokens become vectors, and attention pick what matters, then build real apps with RAG and agents.',
    outline: [
      { title: 'How LLMs work', topics: ['Tokens and tokenizers', 'Embeddings', 'Attention, animated', 'Transformers end to end', 'Sampling and temperature'] },
      { title: 'Prompting', topics: ['Clear instructions and examples', 'Structured output', 'Chain of thought', 'Prompt injection', 'Context management for long chats', 'Reasoning models and test-time compute', 'Long context: use it well', 'Automatic prompt optimization'] },
      { title: 'Embeddings and search', topics: ['Similarity and cosine distance', 'Vector databases', 'Chunking', 'Hybrid search and reranking', 'BERT and encoder-only models', 'Sentence embeddings'] },
      { title: 'RAG', topics: ['Retrieval-augmented generation', 'Building a RAG pipeline', 'Citations and grounding', 'When RAG fails', 'Agentic RAG', 'GraphRAG and knowledge graphs', 'Text-to-SQL'] },
      { title: 'Tools and agents', topics: ['Function calling', 'The agent loop', 'Memory and planning', 'Multi-agent systems'] },
      { title: 'Customizing models', topics: ['Fine-tuning vs prompting vs RAG', 'LoRA and adapters', 'Preparing training data', 'Distillation', 'Instruction tuning (SFT)', 'RLHF and DPO', 'Synthetic data for LLMs', 'Model merging'] },
      { title: 'Quality and safety', topics: ['Hallucinations', 'Writing evals', 'Guardrails', 'Bias and privacy', 'The OWASP Top 10 for LLM apps'] },
      { title: 'Shipping AI apps', topics: ['Calling model APIs', 'Streaming', 'Cost and latency', 'Caching and batching', 'Quantization and mixed precision', 'Small language models'] },
      { title: 'Beyond text', topics: ['Diffusion models for images', 'Speech and audio models', 'Multimodal models', 'Vision-language models and CLIP'] },
      { title: 'Under the hood', topics: ['Positional encodings and RoPE', 'Multi-query and grouped-query attention', 'Scaling laws and pretraining', 'State-space models and Mamba'] },
      { title: 'Interview questions', topics: ['Interview: explain attention simply', 'Interview: design a RAG system', 'Interview: reduce hallucinations', 'Interview: LLM app system design'] },
    ],
  },
  {
    key: 'ai-agents', group: 'production', icon: 'Ag', name: 'Papa AI Agents', subject: 'AI Agents', color: 'var(--lav)', status: 'live',
    needs: 'Papa Generative AI basics',
    tagline: 'AI agents, one tool call at a time.',
    blurb: 'Watch agents think, call tools and hand off work: workflow patterns, ReAct, planning, multi-agent teams, MCP and secure tool calling with OAuth.',
    outline: [
      { title: 'Agent foundations', topics: ['What makes a system an agent', 'Tools and tool schemas', 'The ReAct loop, step by step', 'Workflows vs agents', 'Agent memory: short and long term', 'Context engineering for agents', 'Agent memory in depth'] },
      { title: 'Workflow patterns', topics: ['Prompt chaining', 'Routing', 'Parallelization', 'Orchestrator-workers', 'Evaluator-optimizer'] },
      { title: 'Reasoning patterns', topics: ['Planning: plan-and-execute', 'Reflection and self-critique', 'Tool selection at scale', 'Human in the loop', 'How coding agents work', 'Browser and computer-use agents'] },
      { title: 'Multi-agent systems', topics: ['When to use many agents', 'Supervisor agents', 'Hierarchical teams', 'Handoffs and swarms', 'CrewAI: roles, tasks and crews', 'AutoGen: agents that talk', 'Agent-to-agent protocols (A2A)', 'Agent frameworks compared'] },
      { title: 'Model Context Protocol', topics: ['What MCP solves', 'Hosts, clients and servers', 'Tools, resources and prompts', 'Transports: stdio and Streamable HTTP', 'The MCP lifecycle'] },
      { title: 'Secure tool calling', topics: ['OAuth 2.1 in plain words', 'PKCE, step by step', 'How MCP authorization works', 'Scopes and least privilege', 'Confused deputy and token passthrough', 'Prompt injection through tools', 'Sandboxing and approvals'] },
      { title: 'Agents in production', topics: ['Agent failure modes', 'Budgets, retries and timeouts', 'Design an agentic system', 'Enterprise integrations', 'Agent benchmarks and evals'] },
    ],
  },
  {
    key: 'llmops', group: 'production', icon: 'Ops', name: 'Papa LLMOps', subject: 'LLMOps', color: 'var(--mint)', status: 'live',
    needs: 'Papa Generative AI basics',
    tagline: 'Evals, guardrails and LLM serving, one request at a time.',
    blurb: 'Measure LLM apps and agents, trace every call, add guardrails, then see how vLLM, the KV cache, batching and speculative decoding make serving fast.',
    outline: [
      { title: 'Evaluating LLM apps', topics: ['Why LLM evals are hard', 'Exact, lexical and semantic metrics', 'LLM as a judge', 'Pairwise comparison and Elo', 'Golden sets and regression evals', 'Evaluating RAG', 'Evaluating agents', 'Repeatable eval environments', 'Online evals and A/B tests'] },
      { title: 'Observability', topics: ['Traces and spans for LLM apps', 'What to log', 'Latency and cost dashboards', 'User feedback loops', 'Prompt management and versioning', 'LLM fine-tuning pipelines', 'LLM cost governance', 'Drift in LLM applications'] },
      { title: 'Guardrails', topics: ['Input and output guardrails', 'Jailbreaks and injection defense', 'PII and data leaks', 'Guardrail tools'] },
      { title: 'Inference basics', topics: ['Prefill and decode', 'The KV cache', 'Latency metrics: TTFT and TPOT', 'Where the GPU time goes'] },
      { title: 'Serving at scale', topics: ['Static vs continuous batching', 'PagedAttention and vLLM', 'Speculative decoding', 'Prompt caching', 'Mixture of experts', 'Tensor and pipeline parallelism', 'Choosing a serving stack', 'Model gateways, routing and fallbacks', 'Quantized serving: GPTQ, AWQ, GGUF', 'Serving many LoRA adapters'] },
      { title: 'Interview questions', topics: ['Design an eval pipeline', 'Design an LLM serving platform'] },
    ],
  },
  {
    key: 'mlops', group: 'production', icon: 'MO', name: 'Papa MLOps', subject: 'MLOps', color: 'var(--sky)', status: 'live',
    needs: 'Papa Machine Learning basics',
    tagline: 'MLOps and cloud ML, one deploy at a time.',
    blurb: 'Follow a model from notebook to production: Docker, Kubernetes, MLflow, CI/CD, drift and retraining, plus SageMaker, Bedrock, Azure, Vertex AI and Databricks.',
    outline: [
      { title: 'MLOps foundations', topics: ['What MLOps adds to DevOps', 'The ML lifecycle', 'MLOps maturity levels'] },
      { title: 'Containers', topics: ['Why containers', 'Dockerfiles and layers', 'Images, registries and tags', 'Containerizing a model server', 'Infrastructure as code with Terraform'] },
      { title: 'Kubernetes', topics: ['Pods, Deployments and Services', 'Autoscaling', 'GPUs and batch jobs', 'Model serving on Kubernetes', 'Kubeflow and Ray'] },
      { title: 'Tracking and registry', topics: ['Experiment tracking with MLflow', 'The model registry', 'Feature stores', 'Pipelines and orchestrators', 'Versioning data and models'] },
      { title: 'CI/CD for ML', topics: ['CI for ML code and data', 'Testing ML systems', 'Rollouts: shadow, canary, blue-green', 'ML supply-chain security'] },
      { title: 'Monitoring and retraining', topics: ['Data drift and concept drift', 'Monitoring a live model', 'Retraining triggers', 'Batch, online and streaming inference'] },
      { title: 'Cloud ML', topics: ['AWS SageMaker', 'Amazon Bedrock', 'Azure OpenAI and Azure ML', 'Google Vertex AI', 'Databricks', 'Picking a cloud service', 'The AWS ML Engineer exam map', 'Cutting ML infrastructure cost'] },
      { title: 'Interview questions', topics: ['Design an ML platform', 'Debug a model that broke in production'] },
    ],
  },
  {
    key: 'aws', group: 'production', icon: 'AWS', name: 'Papa AWS', subject: 'AWS', color: 'var(--yellow-soft)', status: 'live',
    needs: 'Nothing; Papa API helps with serverless',
    tagline: 'The AWS services teams really use, drawn box by box.',
    blurb: 'From regions and IAM to EC2, Lambda, S3, databases, networks and events. Each lesson shows how the pieces connect, what they cost and what interviews and the SAA-C03 exam ask.',
    outline: [
      { title: 'Cloud and AWS from zero', topics: ['From your laptop to someone else\'s computer', 'What the cloud is', 'Regions and Availability Zones', 'Your account, the Free plan and budgets', 'Console, CLI and SDK', 'Your first website on AWS', 'The shared responsibility model', 'Reading prices and getting help', 'The Well-Architected Framework'] },
      { title: 'IAM and accounts', topics: ['Users, groups and roles', 'Reading an IAM policy', 'How AWS decides: allow or deny', 'Assuming roles and many accounts', 'Identity Center for staff, Cognito for customers', 'Company directories and shared resources', 'Guardrails: boundaries, SCPs and RCPs'] },
      { title: 'Compute', topics: ['EC2: virtual machines', 'Paying less for compute', 'Load balancing and auto scaling', 'Launch templates and scaling policies', 'Placement groups, network cards and instance store', 'Lambda: functions without servers', 'Lambda in depth: cold starts, concurrency, networks', 'Containers: ECS, EKS and Fargate', 'ECS in depth: tasks, services and Fargate', 'EKS in depth: Kubernetes on AWS', 'Beanstalk, Lightsail, Batch and AWS at the edge', 'Picking compute: EC2, containers or Lambda'] },
      { title: 'Storage', topics: ['S3: buckets and objects', 'S3 storage classes and lifecycle', 'Keeping S3 private', 'S3 performance, replication and Object Lock', 'EBS, EFS or S3', 'EBS volumes: types, size and snapshots', 'FSx and Storage Gateway', 'Moving data: DataSync, Transfer Family and Snowball'] },
      { title: 'Databases', topics: ['RDS and Aurora', 'Running RDS: backups, upgrades, connections', 'Aurora in depth: storage, readers, serverless, global', 'DynamoDB basics', 'DynamoDB: design from the questions', 'DynamoDB: streams, caching and global tables', 'ElastiCache: the fast memory in front', 'Databases for special questions', 'Redshift: the data warehouse'] },
      { title: 'Networking', topics: ['IP addresses and CIDR from zero', 'VPC and subnets', 'Security groups vs network ACLs', 'Internet gateway, NAT and VPC endpoints', 'Route 53 and CloudFront', 'Load balancers and Global Accelerator', 'VPC endpoints and PrivateLink', 'Connecting VPCs: peering and Transit Gateway', 'VPN and Direct Connect: the line to your office', 'Route 53 in depth: routing and hybrid DNS', 'IPv6, flow logs and finding network faults'] },
      { title: 'Serverless and events', topics: ['A serverless API: API Gateway + Lambda', 'SQS and SNS', 'EventBridge and Step Functions', 'Step Functions in depth', 'Kinesis, SQS, SNS, MQ: which one?', 'AppSync and Amplify for web and mobile apps'] },
      { title: 'Security', topics: ['KMS and Secrets Manager', 'Certificates, encryption in transit and CloudHSM', 'WAF, Shield and Network Firewall', 'GuardDuty, Inspector, Macie and Security Hub', 'When something happens: incident response'] },
      { title: 'Data and AI', topics: ['A data lake with S3, Glue and Athena', 'Streaming analytics and EMR', 'OpenSearch and Amazon Quick', 'Amazon Bedrock: models as a service', 'AI agents with Bedrock AgentCore', 'SageMaker AI and ready-made AI services'] },
      { title: 'Operating AWS', topics: ['CloudFormation, CDK and Terraform', 'CI/CD on AWS', 'CloudWatch and CloudTrail', 'Tracing and finding causes', 'Systems Manager: care for a hundred servers', 'Many accounts: Control Tower and Config', 'Keeping the AWS bill under control', 'Saving money in practice', 'Backup and disaster recovery', 'Moving to AWS: the seven Rs'] },
      { title: 'Cases and exam maps', topics: ['Case: a highly available web app', 'Case: a serverless picture service', 'Case: survive the loss of a region', 'Case: set up AWS for a growing company', 'Case: a data platform for a shop', 'The Solutions Architect Associate exam map', 'Map to the Solutions Architect Professional'] },
    ],
  },
  {
    key: 'gcp', group: 'production', icon: 'GCP', name: 'Papa GCP', subject: 'GCP', color: 'var(--sky)', status: 'live',
    needs: 'Nothing; Papa AWS helps you compare',
    tagline: 'Google Cloud, from your first project to BigQuery and Cloud Run.',
    blurb: 'See projects and IAM, Compute Engine, Cloud Run and GKE, storage and databases, BigQuery costs, Pub/Sub and global networks as moving pictures, with AWS comparisons and exam tips.',
    outline: [
      { title: 'Cloud and Google Cloud from zero', topics: ['The cloud from zero', 'What Google Cloud is good at', 'Your first deployment in ten minutes', 'Organization, folders and projects', 'Billing, free tier and budgets', 'gcloud, the console and Cloud Shell', 'Prices and the Well-Architected Framework'] },
      { title: 'IAM and identities', topics: ['IAM: who, what, where', 'Service accounts', 'Workload Identity Federation', 'IAM conditions and deny policies', 'Organization policies: rules for everyone', 'Cloud Identity and Identity-Aware Proxy'] },
      { title: 'Compute', topics: ['Compute Engine: virtual machines', 'Disks, images and snapshots', 'Managed instance groups', 'Patching and caring for many VMs', 'Cloud Run: containers without servers', 'Cloud Run in depth: network, warm starts, GPUs', 'Functions, Eventarc and Cloud Run jobs', 'GKE: Autopilot or Standard', 'GKE in depth: traffic and scaling', 'Running GKE: upgrades, security, cost', 'App Engine, VMware Engine and choosing compute'] },
      { title: 'Storage and databases', topics: ['Cloud Storage: buckets and classes', 'Moving files, Filestore and transfer', 'Cloud SQL, AlloyDB and Spanner', 'Running Cloud SQL', 'Spanner in depth', 'Firestore and Bigtable', 'Memorystore: a cache in front'] },
      { title: 'Data and analytics', topics: ['BigQuery: how it works', 'BigQuery cost and good habits', 'BigQuery: loading, streaming and rights', 'Pub/Sub: messages between systems', 'Dataflow: pipelines for streams and batches', 'Spark, Hadoop and Airflow on Google Cloud', 'Dashboards: Data Studio and Looker'] },
      { title: 'Networking', topics: ['Addresses, ports and DNS from zero', 'A global network', 'Firewall rules', 'Cloud NAT and private access', 'Load balancing and Cloud CDN', 'Load balancers in depth', 'Shared VPC, peering and the network hub', 'Linking the office: VPN, Interconnect, Cloud Router'] },
      { title: 'Security', topics: ['Cloud Armor and firewalls in layers', 'Security Command Center: finding what is wrong', 'Finding and protecting personal data', 'Trust what you deploy: the supply chain'] },
      { title: 'Operating Google Cloud', topics: ['Logging, monitoring and audit logs', 'Cloud Build and Artifact Registry', 'Cloud Deploy: from test to production', 'Terraform, Secret Manager and Cloud KMS', 'Terraform for teams on Google Cloud', 'SLOs and error budgets', 'Trace, Profiler and handling incidents', 'Backup and disaster recovery', 'Paying less without losing anything', 'Apigee and API Gateway', 'Moving to Google Cloud'] },
      { title: 'AI on Google Cloud', topics: ['Agent Platform: AI on Google Cloud', 'Gemini: first call and the right model', 'Answers from your own documents', 'Agents on Google Cloud', 'Train and serve your own models'] },
      { title: 'Cases and exam maps', topics: ['Case: a web app on Google Cloud', 'Case: a streaming analytics pipeline', 'Case: a shop from Pune goes global', 'Case: health records in India', 'Case: Mumbai is dark', 'The Associate Cloud Engineer exam map', 'Exam map: Professional Cloud Architect'] },
    ],
  },
  {
    key: 'ai-apps', group: 'production', icon: 'API', name: 'Papa AI Apps', subject: 'AI Apps', color: 'var(--yellow-soft)', status: 'live',
    needs: 'Python basics, Papa LangGraph Pydantic part helps',
    tagline: 'FastAPI, Streamlit and cloud SDKs, one request at a time.',
    blurb: 'Real FastAPI, Streamlit, boto3 and httpx code, run offline: APIs that serve models, chat UIs, Amazon Bedrock and SageMaker calls, and safe calls into company systems.',
    outline: [
      { title: 'FastAPI', topics: ['Your first endpoint', 'Request bodies with Pydantic', 'Errors and status codes', 'Dependencies for auth and settings', 'Serving a model', 'Streaming responses', 'Testing an API'] },
      { title: 'Streamlit', topics: ['A Streamlit app', 'Widgets and session state', 'A chat UI'] },
      { title: 'Cloud SDKs', topics: ['boto3 basics, offline with Stubber', 'Calling Amazon Bedrock', 'Invoking a SageMaker endpoint'] },
      { title: 'Enterprise integration', topics: ['Calling a REST API with httpx', 'Service accounts and client credentials', 'Pagination, retries and rate limits', 'A ticketing tool with approval'] },
      { title: 'More FastAPI', topics: ['JWT auth for APIs', 'Background tasks and job queues', 'WebSockets for live updates'] },
    ],
  },
  {
    key: 'scikit-learn', group: 'frameworks', icon: 'sk', name: 'Papa Scikit-learn', subject: 'Scikit-learn', color: 'var(--sand)', status: 'live',
    needs: 'Python basics',
    tagline: 'Scikit-learn, one fit at a time.',
    blurb: 'Real scikit-learn code, run line by line: preprocessing, pipelines that stop leakage, model selection, and shipping a model behind an API.',
    outline: [
      { title: 'Scikit-learn from zero', topics: ['The estimator API', 'Your first model end to end', 'Splitting data the right way'] },
      { title: 'Preparing data', topics: ['Scaling features', 'Encoding categories', 'Filling missing values', 'Custom transformers', 'Target encoding for high-cardinality categories'] },
      { title: 'Pipelines', topics: ['Pipeline: chain the steps', 'ColumnTransformer for mixed data', 'Pipelines stop data leakage'] },
      { title: 'Models', topics: ['Linear models and regularisation', 'Trees and random forests', 'Gradient boosting', 'k-NN and SVMs', 'Clustering and PCA', 'XGBoost and LightGBM', 'Naive Bayes for text', 'Anomaly detection with Isolation Forest'] },
      { title: 'Choosing a model', topics: ['Cross-validation', 'Grid and randomized search', 'Metrics and scoring', 'Imbalanced classes', 'Feature importance and selection', 'Calibrating predicted probabilities', 'Learning curves and validation curves', 'Permutation importance and partial dependence'] },
      { title: 'Shipping it', topics: ['Saving models with joblib', 'Serving predictions behind an API'] },
    ],
  },
  {
    key: 'pytorch', group: 'frameworks', icon: 'Pt', name: 'Papa PyTorch', subject: 'PyTorch', color: 'var(--rose)', status: 'live',
    needs: 'Python basics, ML basics help',
    tagline: 'PyTorch, one tensor at a time.',
    blurb: 'Real PyTorch code with every tensor shape on screen: autograd, nn.Module, the training loop, DataLoaders, CNNs, Transformers, export and distributed training.',
    outline: [
      { title: 'Tensors', topics: ['Tensors, shapes and dtypes', 'Indexing, reshaping and views', 'Broadcasting', 'Devices: CPU and GPU'] },
      { title: 'Autograd', topics: ['requires_grad and backward', 'The computation graph', 'no_grad, detach and zero_grad', 'Custom autograd functions'] },
      { title: 'Building models', topics: ['nn.Module and nn.Linear', 'Activations and nn.Sequential', 'Loss functions', 'Optimizers', 'Weight initialisation and hooks'] },
      { title: 'Training', topics: ['The training loop', 'train() and eval() modes', 'Learning-rate schedules', 'Debugging training'] },
      { title: 'Data pipelines', topics: ['Dataset and DataLoader', 'Batching, padding and collate_fn', 'Transforms and augmentation'] },
      { title: 'Architectures', topics: ['CNNs with Conv2d', 'Embeddings and LSTMs', 'A Transformer block', 'Transfer learning and freezing', 'Forecasting with an LSTM', 'A tiny GPT from scratch'] },
      { title: 'Shipping it', topics: ['Saving and loading checkpoints', 'Exporting for deployment', 'Mixed precision and torch.compile', 'Distributed training with DDP', 'Profiling PyTorch code', 'Quantization in PyTorch'] },
    ],
  },
  {
    key: 'keras', group: 'frameworks', icon: 'K', name: 'Papa Keras', subject: 'Keras', color: 'var(--sky)', status: 'live',
    needs: 'Python basics, ML basics help',
    tagline: 'Keras and TensorFlow, one layer at a time.',
    blurb: 'Real Keras and TensorFlow code, run line by line: three ways to build a model, fit and callbacks, tf.data pipelines, and deploying with SavedModel and TF Lite.',
    outline: [
      { title: 'TensorFlow basics', topics: ['Tensors and Variables', 'GradientTape', 'tf.function and graphs'] },
      { title: 'Building models', topics: ['The Sequential API', 'The Functional API', 'Subclassing Layer and Model', 'Custom losses, metrics and layers'] },
      { title: 'Training', topics: ['compile() and fit()', 'Callbacks', 'A custom training loop', 'Dropout and batch normalisation', 'TensorBoard', 'Mixed precision training'] },
      { title: 'Data pipelines', topics: ['tf.data datasets', 'shuffle, batch and prefetch', 'Preprocessing layers'] },
      { title: 'Architectures', topics: ['CNNs for images', 'RNNs and LSTMs', 'Text classification', 'Transfer learning and fine-tuning', 'A transformer block in Keras', 'Autoencoders'] },
      { title: 'Shipping it', topics: ['Saving and loading models', 'Exporting a SavedModel for serving', 'TensorFlow Lite', 'Distribution strategies', 'Keras 3 backends'] },
    ],
  },
  {
    key: 'hugging-face', group: 'frameworks', icon: 'HF', name: 'Papa Hugging Face', subject: 'Hugging Face', color: 'var(--mint)', status: 'live',
    needs: 'Python and PyTorch basics',
    tagline: 'Hugging Face Transformers, one token at a time.',
    blurb: 'Real Transformers, Tokenizers, Datasets and PEFT code: tokenize, run models, fine-tune with Trainer and LoRA, and generate text.',
    outline: [
      { title: 'The ecosystem', topics: ['Configs, models and heads', 'save_pretrained and from_pretrained', 'The pipeline() helper'] },
      { title: 'Tokenizers', topics: ['What a tokenizer returns', 'Training a BPE tokenizer', 'Padding, truncation and batches', 'Special tokens'] },
      { title: 'Models', topics: ['Hidden states and outputs', 'Task heads', 'Generating text', 'Vision transformers with ViT', 'Speech models: Whisper'] },
      { title: 'Training', topics: ['Datasets and map()', 'Data collators', 'Fine-tuning with Trainer', 'Evaluating a fine-tuned model', 'Streaming and iterable datasets', 'Training loops with Accelerate'] },
      { title: 'Efficient fine-tuning', topics: ['LoRA with PEFT', 'Merging and sharing adapters'] },
      { title: 'Instruction and preference tuning', topics: ['SFT with TRL', 'DPO with TRL'] },
    ],
  },
  {
    key: 'langgraph', group: 'frameworks', icon: 'LG', name: 'Papa LangGraph', subject: 'LangGraph', color: 'var(--lav)', status: 'live',
    needs: 'Python basics, Papa AI Agents helps',
    tagline: 'LangChain, LangGraph, Pydantic and MCP, one node at a time.',
    blurb: 'Real Pydantic, LangChain, LangGraph and MCP code, run line by line: validated outputs, tools, a tool-calling agent, checkpoints, human approval and multi-agent graphs.',
    outline: [
      { title: 'Pydantic', topics: ['Models and validation', 'Fields, constraints and validators', 'JSON Schema from a model', 'Validating LLM output with retries'] },
      { title: 'LangChain core', topics: ['Messages and chat models', 'Prompt templates', 'Runnables and the | pipe', 'Structured output', 'Tools with @tool', 'Retrievers and a tiny RAG chain'] },
      { title: 'LangGraph basics', topics: ['State, nodes and edges', 'Conditional edges and loops', 'Reducers and message state', 'A tool-calling agent', 'Checkpoints and threads', 'Human in the loop with interrupt', 'Long-term memory with a store', 'Time travel: replay and fork a run'] },
      { title: 'LangGraph patterns', topics: ['Parallel branches and Send', 'Subgraphs', 'A supervisor multi-agent graph', 'Streaming updates', 'The functional API: entrypoint and task', 'Error handling in agent graphs'] },
      { title: 'MCP in Python', topics: ['An MCP server with tools', 'Resources and prompts', 'An MCP client calling tools'] },
    ],
  },
  {
    key: 'pandas', group: 'frameworks', icon: 'pd', name: 'Papa pandas', subject: 'pandas', color: 'var(--sage)', status: 'live',
    needs: 'Python basics',
    tagline: 'NumPy and pandas, one table at a time.',
    blurb: 'Real NumPy and pandas code with every array and table on screen: masks, broadcasting, groupby, merges, pivots, time series and the data-wrangling questions interviewers ask.',
    outline: [
      { title: 'NumPy', topics: ['Arrays, dtypes and shapes', 'Indexing, slicing and masks', 'Broadcasting and vectorizing', 'Aggregating along axes', 'Random numbers the modern way'] },
      { title: 'pandas basics', topics: ['Series and DataFrames', 'loc and iloc', 'Filtering rows', 'Adding and changing columns', 'Missing data'] },
      { title: 'Reshaping and combining', topics: ['groupby and agg', 'merge and join', 'concat', 'pivot_table and melt', 'MultiIndex: rows with two keys', 'stack and unstack', 'merge_asof: join on the nearest time'] },
      { title: 'Real-world data', topics: ['Dates and time series', 'Text with .str', 'Categoricals and memory', 'apply vs vectorized code', 'Reading and writing files', 'Method chaining, assign and pipe', 'resample and time zones', 'Big files: chunks, dtypes and columns', 'Polars for pandas users'] },
      { title: 'Interview patterns', topics: ['Top N per group', 'Duplicates and dedupe', 'Rolling and running metrics', 'Sessionization: group clicks into visits', 'Cohort retention table'] },
    ],
  },
  {
    key: 'pyspark', group: 'frameworks', icon: 'Sp', name: 'Papa PySpark', subject: 'PySpark', color: 'var(--peach)', status: 'live',
    needs: 'Python and SQL basics',
    tagline: 'PySpark, one partition at a time.',
    blurb: 'Real PySpark code on a local cluster: DataFrames, lazy plans, joins, windows, partitions and shuffles, skew, caching, Spark ML pipelines and Structured Streaming.',
    outline: [
      { title: 'Spark basics', topics: ['SparkSession and DataFrames', 'Lazy evaluation and actions', 'Columns and expressions', 'Spark SQL', 'Driver, executors, jobs, stages and tasks', 'RDDs: the low-level API'] },
      { title: 'Transformations', topics: ['Filtering and selecting', 'groupBy and aggregations', 'Joins and broadcast joins', 'Window functions'] },
      { title: 'Under the hood', topics: ['Partitions', 'Shuffles and the DAG', 'Caching and persistence', 'Data skew', 'Reading the query plan', 'Adaptive query execution and tuning', 'Writing data: partitionBy and file sizes'] },
      { title: 'Spark for ML', topics: ['UDFs and pandas UDFs', 'Feature pipelines with Spark ML', 'Structured Streaming', 'Spark ML: models, evaluation and tuning', 'Testing PySpark code'] },
      { title: 'Performance and production', topics: ['Join strategies and hints', 'Bucketing: joins without a shuffle', 'Broadcast variables and accumulators', 'mapPartitions: setup once per partition', 'Sorting within partitions', 'Arrow, mapInPandas and applyInPandas', 'Python UDTFs: one row in, many rows out', 'Checkpointing long lineage', 'Memory, executors and config', 'Overwrites, upserts and table formats', 'foreachBatch: streaming into any sink', 'Spark Connect: a thin client', 'Validating data in a pipeline'] },
    ],
  },
  {
    key: 'nlp', group: 'frameworks', icon: 'NLP', name: 'Papa NLP & Audio', subject: 'NLP & Audio', color: 'var(--rose)', status: 'live',
    needs: 'Python basics, Papa scikit-learn helps',
    tagline: 'spaCy, NLTK, embeddings and audio, one token at a time.',
    blurb: 'Real NLTK, spaCy, scikit-learn, Transformers and librosa code: lemmas, entities, TF-IDF classifiers, sentence embeddings, BERT fine-tuning, spectrograms, MFCCs and CTC speech decoding.',
    outline: [
      { title: 'Classic NLP', topics: ['Tokens, stems and lemmas', 'spaCy pipelines', 'POS tags and dependencies', 'Named entities', 'TF-IDF', 'Text classification with TF-IDF', 'Cleaning and normalising text', 'N-gram language models', 'Topic modeling with LDA'] },
      { title: 'Embeddings and BERT', topics: ['Sentence embeddings by mean pooling', 'Semantic search', 'Fine-tuning BERT for classification', 'Word vectors from co-occurrence counts', 'Greedy, beam search and sampling'] },
      { title: 'Audio', topics: ['Waveforms and sampling', 'Spectrograms', 'Mel spectrograms and MFCCs', 'Classifying sounds', 'Speech to text: CTC decoding'] },
    ],
  },
  {
    key: 'llm-frameworks', group: 'frameworks', icon: 'Fx', name: 'Papa LLM Frameworks', subject: 'LLM Frameworks', color: 'var(--stone)', status: 'live',
    needs: 'Python basics, Papa AI Agents helps',
    tagline: 'DSPy, LlamaIndex and Google ADK, one call at a time.',
    blurb: 'Real DSPy, LlamaIndex and Google ADK code, run offline with stand-in models: signatures and optimizers, indexes and query engines, and ADK agents with tools, sessions and sub-agents.',
    outline: [
      { title: 'DSPy', topics: ['Signatures and Predict', 'Modules and ChainOfThought', 'Metrics and optimizers', 'BestOfN and Refine: retry until good'] },
      { title: 'LlamaIndex', topics: ['Documents and nodes', 'An index and a query engine', 'Retrievers and postprocessors', 'LlamaIndex workflows: event-driven steps'] },
      { title: 'Google ADK', topics: ['An ADK agent with tools', 'Sessions and state', 'Sub-agents and workflows', 'ADK callbacks and guardrails'] },
    ],
  },
  {
    key: 'problem-framing', group: 'craft', icon: '?!', name: 'Papa Problem Framing', subject: 'Problem Framing', color: 'var(--yellow-soft)', status: 'live',
    tagline: 'Framing, communication and behavioral rounds, one question at a time.',
    blurb: 'Turn a vague business ask into an ML problem, pick metrics and baselines, write the design doc, present to leaders, and answer behavioral and case questions with STAR.',
    outline: [
      { title: 'From ask to ML problem', topics: ['Is ML the right tool?', 'Turn a business ask into a prediction', 'Discovery questions', 'Picking the label', 'Business metrics vs model metrics', 'Baselines and heuristics first'] },
      { title: 'Scoping the work', topics: ['Data you have vs data you need', 'The cost of each error', 'Constraints: latency, privacy and budget', 'A one-page design doc', 'Estimating impact and ROI', 'Prioritizing ML projects', 'Writing an ML product requirements doc'] },
      { title: 'Communicating', topics: ['Explaining a model to non-experts', 'Presenting results to leaders', 'Data storytelling', 'Disagreement and pushback', 'Status updates that work'] },
      { title: 'Behavioral interviews', topics: ['The STAR method', 'Tell me about a project', 'Failure, conflict and influence', 'Questions to ask the interviewer'] },
      { title: 'Case interviews', topics: ['Case: reduce customer churn', 'Case: forecast demand', 'Case: frame a fraud detection project'] },
    ],
  },
  {
    key: 'responsible-ai', group: 'craft', icon: 'RAI', name: 'Papa Responsible AI', subject: 'Responsible AI', color: 'var(--mint)', status: 'live',
    needs: 'Papa Machine Learning basics',
    tagline: 'Fairness, transparency and governance, one check at a time.',
    blurb: 'Where bias comes from and how to measure it, model cards and datasheets, SHAP and LIME, the NIST AI RMF, the EU AI Act, model risk management, audit trails, privacy and red teaming.',
    outline: [
      { title: 'Foundations', topics: ['What responsible AI covers', 'Where bias comes from', 'Kinds of harm'] },
      { title: 'Fairness', topics: ['Fairness metrics', 'You cannot have every metric', 'Fixing bias before, during and after training'] },
      { title: 'Transparency', topics: ['Model cards', 'Datasheets for datasets', 'Explainability: global and local', 'SHAP and LIME'] },
      { title: 'Governance', topics: ['The NIST AI RMF', 'The EU AI Act risk tiers', 'Model risk management in banks', 'Audit trails and lineage', 'Reproducibility', 'Human oversight and approvals', 'ISO/IEC 42001: an AI management system', 'AI incident response'] },
      { title: 'Privacy and safety', topics: ['PII and data minimization', 'Differential privacy', 'Red teaming AI systems', 'Copyright and data licensing', 'Watermarking and content provenance', 'Privacy law: GDPR and India\'s DPDP Act'] },
      { title: 'Interview questions', topics: ['Design governance for an LLM app'] },
    ],
  },
  {
    key: 'github', group: 'craft', icon: 'GH', name: 'Papa GitHub', subject: 'GitHub', color: 'var(--peach)', status: 'live',
    needs: 'A little Git (Papa Dev Tools part 1)',
    tagline: 'GitHub, from your first repository to safe automatic deployments.',
    blurb: 'Follow a change from issue to pull request to release, protect the main branch, automate tests and deployments with GitHub Actions, and keep secrets and dependencies safe.',
    outline: [
      { title: 'Git from zero', topics: ['Why version control exists', 'Install Git and make a first commit', 'Reading history: log, diff and blame', 'Your first branches', 'Merging, and staying calm in a conflict', 'Undoing mistakes without fear', 'Working with a remote: clone, push, pull'] },
      { title: 'GitHub from zero', topics: ['Git vs GitHub', 'Repositories and their key files', 'Signing in: SSH, tokens and gh', 'The GitHub flow', 'Markdown that people read', 'Your profile, search and notifications', 'Discussions, wikis and gists'] },
      { title: 'Working together', topics: ['Issues, labels and templates', 'Pull requests, end to end', 'Code review and CODEOWNERS', 'Planning work with Projects', 'Forks and contributing to open source'] },
      { title: 'Git in depth', topics: ['Rebase and a clean history', 'Stash, cherry-pick and bisect', 'Config, aliases and hooks', 'Large files, submodules and monorepos', 'What is inside the .git folder'] },
      { title: 'Protecting code', topics: ['Protecting main with rules', 'Merge, squash, rebase and the merge queue', 'Roles, teams and organizations', 'Releases, tags and versions'] },
      { title: 'GitHub Actions', topics: ['How GitHub Actions works', 'Triggers: when a workflow runs', 'Secrets, variables and GITHUB_TOKEN', 'Matrix, cache and artifacts', 'Reusable workflows and composite actions', 'Deploying with environments and OIDC', 'Debugging a failing workflow'] },
      { title: 'Actions in depth', topics: ['Expressions, contexts and outputs', 'Service containers and test reports', 'Write your own action', 'Self-hosted runners', 'Faster and cheaper CI'] },
      { title: 'Security', topics: ['Leaked secrets: prevent and respond', 'Dependabot and safe dependencies', 'Code scanning and safer Actions', 'Script injection in workflows', 'Attestations and SBOMs: proving what you ship', 'CodeQL in depth'] },
      { title: 'Beyond the repository', topics: ['Pages, Packages and Codespaces', 'Copilot and coding agents on GitHub', 'The GitHub API and webhooks'] },
      { title: 'Running an organization', topics: ['Single sign-on, SCIM and managed users', 'Organization policies and the audit log', 'Tokens, OAuth apps and GitHub Apps', 'Plans, seats and usage costs'] },
      { title: 'Interview cases', topics: ['Case: a secret was pushed to GitHub', 'Case: design CI/CD for a small team', 'Case: CI for a monorepo', 'Case: move a company to GitHub', 'Map of the GitHub certifications'] },
    ],
  },
  {
    key: 'dev-tools', group: 'craft', icon: 'git', name: 'Papa Dev Tools', subject: 'Dev Tools', color: 'var(--lav)', status: 'live',
    needs: 'Python basics',
    tagline: 'Git, packaging, code review and OS basics, one command at a time.',
    blurb: 'Watch Git move branches and commits, set up Python projects with venv, uv and pyproject.toml, review code, run CI, work with AI coding agents, and learn the OS ideas interviews ask about.',
    outline: [
      { title: 'Git', topics: ['Commits and the three areas', 'Branches are pointers', 'Merge vs rebase', 'Merge conflicts', 'Remotes: fetch, pull and push', 'Undo: restore, reset and revert', 'Pull requests and branching', 'git stash, cherry-pick and bisect'] },
      { title: 'Python projects', topics: ['Virtual environments', 'Dependencies and lock files', 'uv in practice', 'pyproject.toml', 'Building and publishing a package', 'Docker for everyday development'] },
      { title: 'Code quality', topics: ['Linters and formatters', 'Type checking', 'Pre-commit hooks', 'CI with GitHub Actions', 'Code review: what to look for', 'Giving and receiving review', 'Makefiles and task runners', 'Debugging with pdb and breakpoints', 'Profiling Python code', 'Logging and configuration'] },
      { title: 'AI coding tools', topics: ['How AI coding agents work', 'Claude Code, Cursor and Codex', 'Working well with coding agents'] },
      { title: 'OS basics', topics: ['Processes and threads', 'Memory: stack, heap and virtual memory', 'CPU scheduling', 'System calls, files and I/O', 'Linux commands for ML engineers', 'Bash scripting basics', 'Networking basics for engineers'] },
      { title: 'Other languages', topics: ['C++ for ML engineers', 'Java and Scala for data engineers'] },
    ],
  },
  {
    key: 'dsa', group: 'interview', icon: 'DS', name: 'Papa DSA', subject: 'DSA', color: 'var(--yellow-soft)', status: 'live',
    needs: 'Python basics',
    tagline: 'Data structures and algorithms, one pointer at a time.',
    blurb: 'The coding-round patterns in real Python, run line by line: hashing, two pointers, windows, trees, heaps, graphs, dynamic programming and backtracking.',
    outline: [
      { title: 'The basics', topics: ['Big-O in practice', 'Hash maps and sets', 'Two pointers', 'Sliding window', 'Prefix sums', 'Binary search', 'Sorting algorithms: merge, quick and counting', 'Bit manipulation tricks'] },
      { title: 'Stacks, queues and lists', topics: ['Stacks and valid brackets', 'Monotonic stack', 'Queues and deques', 'Linked lists', 'Design an LRU cache', 'Cycle detection: fast and slow pointers'] },
      { title: 'Trees', topics: ['Tree traversals', 'Level-order BFS', 'Binary search trees', 'Tree recursion patterns', 'Tries'] },
      { title: 'Heaps and intervals', topics: ['Heaps and top-k', 'Merge k sorted lists', 'Intervals', 'Fenwick trees for prefix sums with updates'] },
      { title: 'Graphs', topics: ['Graph representations', 'BFS shortest path', 'DFS and connected parts', 'Topological sort', 'Dijkstra\'s algorithm', 'Union-find', 'Minimum spanning trees: Kruskal and Prim', 'Bellman-Ford and negative edges'] },
      { title: 'Dynamic programming', topics: ['Memoization', '1-D DP', '2-D DP on grids', 'Strings: LCS and edit distance', 'Knapsack'] },
      { title: 'Backtracking and greedy', topics: ['Subsets and permutations', 'Backtracking with pruning', 'Greedy choices', 'String matching with KMP'] },
    ],
  },
  {
    key: 'ml-coding', group: 'interview', icon: '{ }', name: 'Papa ML Coding Round', subject: 'ML Coding', color: 'var(--stone)', status: 'live',
    needs: 'Python and NumPy basics',
    tagline: 'The ML coding round, one function at a time.',
    blurb: 'Implement the models interviewers ask you to write from scratch in NumPy: regressions, k-means, trees, backprop, attention, metrics and recommenders.',
    outline: [
      { title: 'The round', topics: ['How the ML coding round works', 'NumPy moves you need'] },
      { title: 'Classic models from scratch', topics: ['Linear regression with gradient descent', 'Logistic regression', 'k-nearest neighbours', 'k-means', 'A decision tree split', 'Naive Bayes', 'PCA from scratch', 'Ridge closed form and lasso by coordinate descent', 'Linear SVM with hinge loss'] },
      { title: 'Neural nets from scratch', topics: ['Softmax and cross-entropy', 'Backprop for a two-layer net', 'Self-attention in NumPy', 'Convolution by hand', 'Dropout and batch norm by hand', 'An LSTM cell by hand', 'A BPE tokenizer from scratch'] },
      { title: 'Metrics and data', topics: ['Metrics from scratch', 'ROC AUC from scratch', 'Splits and k-fold by hand', 'NDCG, MRR and other ranking metrics'] },
      { title: 'Recommenders', topics: ['Item-item similarity', 'Matrix factorisation', 'Top-k with a heap'] },
      { title: 'Reinforcement learning', topics: ['Q-learning from scratch'] },
    ],
  },
];

// ---- Levels, "Start here" courses, card pictures, one-line descriptions and overlaps (review fixes 11 and 12) ----
const LEVELS: Record<Level, string[]> = {
  Beginner: ['python', 'sql', 'statistics', 'data-viz', 'business-analyst', 'machine-learning', 'generative-ai', 'pandas', 'scikit-learn', 'problem-framing', 'dev-tools', 'github', 'api', 'aws', 'gcp'],
  Intermediate: ['system-design', 'data-engineering', 'ai-agents', 'ai-apps', 'mlops', 'pytorch', 'keras', 'hugging-face', 'langgraph', 'pyspark', 'nlp', 'llm-frameworks', 'responsible-ai', 'dsa'],
  Advanced: ['llmops', 'ml-coding'],
};
export const START_HERE = ['python', 'sql', 'generative-ai', 'machine-learning', 'pandas'];
const PICS: Record<string, string> = {
  python: '🐍', sql: '🗃️', 'system-design': '🏗️', statistics: '📊', 'data-viz': '📈', 'data-engineering': '🚰',
  'machine-learning': '🤖', 'generative-ai': '✨', 'ai-agents': '🕵️', llmops: '📟', mlops: '🚢', 'ai-apps': '🧩',
  'scikit-learn': '🔬', pytorch: '🔥', keras: '🧱', 'hugging-face': '🤗', langgraph: '🕸️', pandas: '🐼', pyspark: '⚡',
  nlp: '💬', 'llm-frameworks': '🧰', 'problem-framing': '🎯', 'business-analyst': '📋', 'responsible-ai': '⚖️', 'dev-tools': '🔧', github: '🐙', api: '🔌', aws: '☁️', gcp: '🌐', dsa: '🧮', 'ml-coding': '⌨️',
};
const SHORT: Record<string, string> = {
  python: 'See what your code does in memory, line by line.',
  sql: 'Watch which rows survive each clause of a query.',
  'system-design': 'Follow a request through caches, queues and databases.',
  statistics: 'Averages, tests and experiments, run in real Python.',
  'data-viz': 'Charts that explain, drawn with matplotlib and seaborn.',
  'data-engineering': 'Pipelines, warehouses and streams, box by box.',
  'machine-learning': 'How models learn, drawn step by step.',
  'generative-ai': 'Tokens, attention, prompting, RAG and agents.',
  'ai-agents': 'Tools, ReAct, multi-agent teams and MCP.',
  llmops: 'Evals, guardrails and fast LLM serving.',
  mlops: 'From notebook to production on Docker, Kubernetes and the cloud.',
  'ai-apps': 'FastAPI, Streamlit and cloud SDK code that serves models.',
  'scikit-learn': 'Real scikit-learn code with every value on screen.',
  pytorch: 'Tensors, autograd and training loops in real PyTorch.',
  keras: 'Build and train networks in real Keras code.',
  'hugging-face': 'Tokenizers, models and pipelines from Hugging Face.',
  langgraph: 'Pydantic and LangGraph agents, run offline.',
  pandas: 'NumPy and pandas, one DataFrame at a time.',
  pyspark: 'Spark DataFrames, SQL and jobs, explained.',
  nlp: 'Text and audio models, from tokens to transcripts.',
  'llm-frameworks': 'DSPy, LlamaIndex and other LLM toolkits in code.',
  'problem-framing': 'Turn a business ask into the right ML problem.',
  'business-analyst': 'Requirements, KPIs, Excel and Power BI dashboards.',
  'responsible-ai': 'Bias, harms, privacy and shipping AI responsibly.',
  'dev-tools': 'Git, packaging, code review and AI coding tools.',
  github: 'Pull requests, reviews, Actions and safe deployments.',
  api: 'REST, tokens, retries, GraphQL and webhooks, drawn.',
  aws: 'IAM, EC2, Lambda, S3 and VPC, box by box.',
  gcp: 'Projects, Cloud Run, BigQuery and Pub/Sub, drawn.',
  dsa: 'Coding-round patterns in real Python.',
  'ml-coding': 'Write the classic models from scratch in NumPy.',
};
const SEE_ALSO: Record<string, Record<number, { key: string; note: string }>> = {
  'generative-ai': {
    4: { key: 'ai-agents', note: 'Agents get a whole course: patterns, MCP and secure tool calling.' },
    6: { key: 'llmops', note: 'Evals and guardrails go deeper in Papa LLMOps.' },
    7: { key: 'llmops', note: 'Serving, batching and caching go deeper in Papa LLMOps.' },
  },
  'ai-agents': { 0: { key: 'generative-ai', note: 'New to LLMs? The first parts of Papa Generative AI come first.' } },
  'business-analyst': {
    3: { key: 'sql', note: 'Turn the data model into queries: Papa SQL animates joins and GROUP BY.' },
    4: { key: 'statistics', note: 'Test whether a metric really moved: A/B tests in Papa Statistics.' },
    5: { key: 'pandas', note: 'Outgrowing Excel? The same lookups, pivots and cleaning in Papa pandas.' },
    6: { key: 'data-viz', note: 'Chart choice and colour go deeper in Papa Data Visualization.' },
    8: { key: 'problem-framing', note: 'Data storytelling and presenting to leaders: Papa Problem Framing.' },
  },
  'dev-tools': {
    0: { key: 'github', note: 'Git from zero to its insides, then pull requests and branch rules: Papa GitHub.' },
    2: { key: 'github', note: 'GitHub Actions gets two whole parts in Papa GitHub.' },
  },
  github: {
    0: { key: 'dev-tools', note: 'The terminal, testing and debugging around Git: Papa Dev Tools.' },
    5: { key: 'mlops', note: 'Pipelines that also test data and models: Papa MLOps.' },
  },
  api: {
    1: { key: 'ai-apps', note: 'Write a real API in FastAPI, line by line, in Papa AI Apps.' },
    4: { key: 'system-design', note: 'Caches, queues and rate limiters at scale: Papa System Design.' },
    6: { key: 'aws', note: 'API Gateway with Lambda, drawn in Papa AWS.' },
  },
  aws: {
    2: { key: 'mlops', note: 'Docker and Kubernetes from the inside: Papa MLOps.' },
    4: { key: 'sql', note: 'The SQL to use on those databases: Papa SQL.' },
    6: { key: 'api', note: 'What a good API looks like: Papa API.' },
    8: { key: 'data-engineering', note: 'Lakes, warehouses and streams in depth: Papa Data Engineering.' },
    10: { key: 'system-design', note: 'More design cases without a vendor: Papa System Design.' },
  },
  gcp: {
    0: { key: 'aws', note: 'Compare with the same ideas in Papa AWS.' },
    2: { key: 'mlops', note: 'Docker and Kubernetes from the inside: Papa MLOps.' },
    4: { key: 'data-engineering', note: 'Warehouses, streams and pipelines in depth: Papa Data Engineering.' },
    8: { key: 'mlops', note: 'Training and serving models on Vertex AI (now Agent Platform): Papa MLOps.' },
  },
  llmops: { 0: { key: 'generative-ai', note: 'Papa Generative AI part 6 is the short intro to evals and guardrails.' } },
};
const TONES: Partial<Record<Group, string>> = {
  foundations: 'var(--blue-soft)', data: 'var(--sky)', ai: 'var(--yellow-soft)', production: 'var(--lav)',
  frameworks: 'var(--sage)', craft: 'var(--peach)', interview: 'var(--rose)',
};
for (const g of GROUPS) g.tone = TONES[g.key];
for (const c of COURSES) {
  c.level = (Object.keys(LEVELS) as Level[]).find((l) => LEVELS[l].includes(c.key)) ?? 'Intermediate';
  const at = START_HERE.indexOf(c.key);
  if (at >= 0) c.start = at + 1;
  c.pic = PICS[c.key];
  c.short = SHORT[c.key];
  c.seeAlso = SEE_ALSO[c.key];
}

export const course = (key: string) => COURSES.find((c) => c.key === key)!;
