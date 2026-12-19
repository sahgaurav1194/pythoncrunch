// Skill list for the job-posting study plan (/plan/) and the "How to prepare for a <role> interview" pages.
// Plain data, no imports: src/lib/plan.ts resolves each skill to lessons, interview questions and games at build time,
// and the browser matches a pasted job posting against `terms` (whole words, case-insensitive).
//   level: 0 foundations first, 1 core, 2 advanced; a plan teaches skills in level order.
//   from:  course key and optional part numbers (the course's outline in src/courses.ts, or src/parts.ts for Python).
//   needs: skills added (lightly) when this one is matched but they are not.
export interface Skill { id: string; name: string; level: 0 | 1 | 2; terms: string[]; from: { key: string; parts?: number[] }[]; needs?: string[]; games?: string[] }

export const SKILLS: Skill[] = [
  // ---- foundations
  { id: 'python', name: 'Python', level: 0, terms: ['python', 'python3', 'pythonic', 'cpython'], from: [{ key: 'python', parts: [0, 1, 2, 3, 5, 6] }], games: ['pointer-chase', 'print-order'] },
  { id: 'python-adv', name: 'Advanced Python', level: 1, terms: ['decorators', 'generators', 'asyncio', 'async', 'multithreading', 'multiprocessing', 'concurrency', 'gil', 'type hints', 'oop', 'object-oriented'], from: [{ key: 'python', parts: [4, 7, 8, 11] }], needs: ['python'], games: ['scope-escape'] },
  { id: 'sql', name: 'SQL', level: 0, terms: ['sql', 'mysql', 'postgres', 'postgresql', 'sqlite', 'sql server', 't-sql', 'pl/sql', 'oracle', 'relational database', 'rdbms', 'queries', 'joins'], from: [{ key: 'sql', parts: [0, 1, 2, 3, 4] }], games: ['join-puzzle'] },
  { id: 'sql-adv', name: 'Advanced SQL', level: 1, terms: ['window functions', 'ctes', 'cte', 'query optimization', 'query tuning', 'indexing', 'stored procedures', 'advanced sql', 'complex queries'], from: [{ key: 'sql', parts: [5, 6, 7, 8, 10] }], needs: ['sql'], games: ['rank-rumble'] },
  { id: 'dsa', name: 'Data structures and algorithms', level: 1, terms: ['data structures', 'algorithms', 'dsa', 'leetcode', 'problem solving', 'problem-solving', 'competitive programming', 'big-o', 'complexity analysis', 'coding interview'], from: [{ key: 'python', parts: [9, 10] }, { key: 'dsa' }], needs: ['python'], games: ['big-o-race', 'heap-hop'] },
  { id: 'system-design', name: 'System design', level: 1, terms: ['system design', 'distributed systems', 'scalable', 'scalability', 'high availability', 'microservices', 'architecture', 'low latency', 'high throughput', 'caching', 'redis', 'load balancing'], from: [{ key: 'system-design', parts: [0, 1, 2, 3, 4, 5, 6, 7, 9, 12] }], games: ['scale-the-system', 'evict'] },
  { id: 'apis', name: 'APIs and backend services', level: 1, terms: ['restful', 'rest api', 'rest apis', 'api', 'apis', 'grpc', 'graphql', 'backend', 'back-end', 'web services', 'fastapi', 'flask', 'django', 'oauth', 'jwt'], from: [{ key: 'system-design', parts: [1] }, { key: 'ai-apps', parts: [0] }], needs: ['python'] },
  { id: 'git', name: 'Git and code quality', level: 0, terms: ['git', 'github', 'gitlab', 'version control', 'code review', 'code reviews', 'unit testing', 'pytest', 'testing', 'clean code', 'linting'], from: [{ key: 'dev-tools', parts: [0, 1, 2] }] },
  { id: 'linux', name: 'Linux and OS basics', level: 0, terms: ['linux', 'unix', 'bash', 'shell scripting', 'operating systems', 'command line'], from: [{ key: 'dev-tools', parts: [4] }] },
  { id: 'ai-coding', name: 'AI coding tools', level: 1, terms: ['copilot', 'github copilot', 'cursor', 'claude code', 'ai coding', 'ai-assisted', 'ai assisted development'], from: [{ key: 'dev-tools', parts: [3] }] },
  { id: 'java-cpp', name: 'Java, C++ and other languages', level: 1, terms: ['java', 'c++', 'scala', 'golang', 'javascript', 'typescript'], from: [{ key: 'dev-tools', parts: [5] }] },
  // ---- data
  { id: 'statistics', name: 'Statistics', level: 1, terms: ['statistics', 'statistical', 'probability', 'hypothesis testing', 'p-value', 'p-values', 'confidence intervals', 'bayesian', 'regression analysis', 'statsmodels', 'scipy'], from: [{ key: 'statistics', parts: [0, 1, 2, 5, 6] }], needs: ['python'] },
  { id: 'ab-testing', name: 'A/B testing and experiments', level: 1, terms: ['a/b testing', 'a/b test', 'a/b tests', 'ab testing', 'experimentation', 'experiments', 'causal inference', 'uplift'], from: [{ key: 'statistics', parts: [3, 4] }], needs: ['statistics'] },
  { id: 'pandas', name: 'pandas and NumPy', level: 1, terms: ['pandas', 'numpy', 'dataframes', 'dataframe', 'data wrangling', 'data cleaning', 'data manipulation', 'eda', 'exploratory data analysis'], from: [{ key: 'pandas' }], needs: ['python'] },
  { id: 'data-viz', name: 'Data visualization', level: 1, terms: ['data visualization', 'visualisation', 'visualization', 'matplotlib', 'seaborn', 'plotly', 'looker', 'dashboards', 'dashboard', 'storytelling'], from: [{ key: 'data-viz' }], needs: ['python'] },
  { id: 'etl', name: 'Data pipelines and ETL', level: 1, terms: ['etl', 'elt', 'data pipelines', 'data pipeline', 'airflow', 'dagster', 'prefect', 'dbt', 'orchestration', 'data ingestion', 'data quality', 'fivetran'], from: [{ key: 'data-engineering', parts: [0, 1, 6] }], needs: ['sql'] },
  { id: 'warehouse', name: 'Data warehousing and modeling', level: 1, terms: ['data warehouse', 'data warehousing', 'snowflake', 'bigquery', 'redshift', 'databricks', 'data modeling', 'data modelling', 'dimensional modeling', 'star schema', 'lakehouse', 'data lake', 'delta lake', 'iceberg', 'parquet'], from: [{ key: 'data-engineering', parts: [2, 3, 8, 9] }, { key: 'sql', parts: [9] }], needs: ['sql'] },
  { id: 'streaming', name: 'Streaming: Kafka and real time', level: 2, terms: ['kafka', 'streaming', 'real-time', 'real time', 'flink', 'kinesis', 'pub/sub', 'event-driven', 'spark streaming'], from: [{ key: 'data-engineering', parts: [5] }, { key: 'system-design', parts: [8] }] },
  { id: 'nosql', name: 'NoSQL databases', level: 1, terms: ['nosql', 'mongodb', 'cassandra', 'dynamodb', 'hbase', 'elasticsearch', 'cosmos db'], from: [{ key: 'data-engineering', parts: [4] }, { key: 'system-design', parts: [2] }] },
  { id: 'hadoop', name: 'Hadoop and big data', level: 2, terms: ['hadoop', 'hive', 'hdfs', 'mapreduce', 'big data', 'yarn', 'presto', 'trino'], from: [{ key: 'data-engineering', parts: [7] }] },
  { id: 'spark', name: 'Spark and PySpark', level: 2, terms: ['spark', 'pyspark', 'apache spark', 'spark sql', 'emr', 'distributed computing', 'distributed processing'], from: [{ key: 'pyspark' }], needs: ['python', 'sql'] },
  // ---- business analysis
  { id: 'ba-requirements', name: 'Requirements: BRDs, user stories and acceptance criteria', level: 1, terms: ['requirements gathering', 'requirement gathering', 'requirements elicitation', 'elicitation', 'brd', 'brds', 'frd', 'srs', 'user stories', 'user story', 'acceptance criteria', 'use cases', 'business requirements', 'functional requirements', 'requirements documentation', 'traceability', 'rtm', 'uat', 'user acceptance testing', 'moscow', 'backlog grooming', 'backlog refinement', 'jira', 'confluence', 'babok', 'cbap', 'ecba'], from: [{ key: 'business-analyst', parts: [0, 1, 2] }] },
  { id: 'ba-process', name: 'Process mapping and gap analysis', level: 1, terms: ['process mapping', 'process maps', 'process modeling', 'process modelling', 'bpmn', 'visio', 'swimlane', 'as-is', 'to-be', 'gap analysis', 'process improvement', 'sipoc', 'lean six sigma', 'six sigma', 'root cause analysis', 'erd'], from: [{ key: 'business-analyst', parts: [3] }] },
  { id: 'ba-metrics', name: 'Business metrics and KPIs', level: 1, terms: ['kpi', 'kpis', 'business metrics', 'okrs', 'north star', 'funnel', 'funnel analysis', 'cohort analysis', 'churn', 'ltv', 'cac', 'unit economics', 'mrr', 'arr', 'gmv', 'root cause'], from: [{ key: 'business-analyst', parts: [4] }] },
  { id: 'excel', name: 'Excel for analysts', level: 0, terms: ['excel', 'ms excel', 'advanced excel', 'microsoft excel', 'vlookup', 'xlookup', 'pivot tables', 'pivot table', 'spreadsheets', 'spreadsheet', 'google sheets', 'power query', 'macros', 'vba'], from: [{ key: 'business-analyst', parts: [5] }] },
  { id: 'power-bi', name: 'Power BI and Tableau dashboards', level: 1, terms: ['power bi', 'powerbi', 'tableau', 'dax', 'power pivot', 'qlik', 'qlikview', 'bi tools', 'business intelligence'], from: [{ key: 'business-analyst', parts: [6] }], needs: ['excel'] },
  { id: 'decision-analysis', name: 'Decision analysis and business cases', level: 1, terms: ['business case', 'business cases', 'cost-benefit', 'cost benefit analysis', 'roi', 'npv', 'financial modeling', 'financial modelling', 'scenario analysis', 'sensitivity analysis', 'what-if analysis', 'solver'], from: [{ key: 'business-analyst', parts: [0, 7] }] },
  { id: 'ba-delivery', name: 'Stakeholder communication and agile delivery', level: 1, terms: ['stakeholder management', 'business analysis', 'business analyst', 'product owner', 'change management', 'presentation skills', 'requirements workshops'], from: [{ key: 'business-analyst', parts: [1, 8] }] },
  // ---- machine learning
  { id: 'ml', name: 'Machine learning fundamentals', level: 1, terms: ['machine learning', 'ml', 'supervised learning', 'unsupervised learning', 'classification', 'regression', 'clustering', 'predictive modeling', 'predictive modelling', 'xgboost', 'lightgbm', 'random forest', 'gradient boosting', 'feature engineering'], from: [{ key: 'machine-learning', parts: [0, 1, 2, 3, 4, 5, 8] }], needs: ['python'], games: ['gradient-descent-golf', 'bias-variance', 'threshold-tuner'] },
  { id: 'sklearn', name: 'scikit-learn', level: 1, terms: ['scikit-learn', 'sklearn', 'scikit learn'], from: [{ key: 'scikit-learn' }], needs: ['ml'] },
  { id: 'deep-learning', name: 'Deep learning', level: 2, terms: ['deep learning', 'neural networks', 'neural network', 'cnn', 'cnns', 'rnn', 'lstm', 'computer vision', 'transformers', 'transformer'], from: [{ key: 'machine-learning', parts: [6, 7] }], needs: ['ml'] },
  { id: 'pytorch', name: 'PyTorch', level: 2, terms: ['pytorch', 'torch'], from: [{ key: 'pytorch' }], needs: ['deep-learning'] },
  { id: 'tensorflow', name: 'TensorFlow and Keras', level: 2, terms: ['tensorflow', 'keras', 'tf.keras', 'tflite'], from: [{ key: 'keras' }], needs: ['deep-learning'] },
  { id: 'ml-coding', name: 'ML coding round', level: 2, terms: ['implement from scratch', 'ml coding', 'coding round', 'implement algorithms', 'recommender', 'recommendation systems', 'recommender systems', 'reinforcement learning'], from: [{ key: 'ml-coding' }], needs: ['ml'] },
  { id: 'ml-design', name: 'ML system design', level: 2, terms: ['ml system design', 'ml systems', 'ranking', 'search ranking', 'personalization', 'recommendations', 'ads', 'fraud detection'], from: [{ key: 'system-design', parts: [11] }], needs: ['ml'] },
  { id: 'nlp', name: 'NLP and speech', level: 2, terms: ['nlp', 'natural language processing', 'text classification', 'named entity recognition', 'ner', 'bert', 'speech', 'asr', 'speech recognition', 'audio', 'tts', 'spacy', 'nltk'], from: [{ key: 'nlp' }], needs: ['ml'] },
  // ---- gen AI and agents
  { id: 'llm', name: 'LLMs and prompting', level: 1, terms: ['llm', 'llms', 'large language models', 'large language model', 'generative ai', 'genai', 'gen ai', 'gpt', 'openai', 'gemini', 'claude', 'anthropic', 'prompt engineering', 'prompting', 'chatgpt', 'foundation models'], from: [{ key: 'generative-ai', parts: [0, 1, 6, 8] }], needs: ['python'], games: ['sampler-slots'] },
  { id: 'rag', name: 'RAG, embeddings and vector search', level: 2, terms: ['rag', 'retrieval augmented generation', 'retrieval-augmented generation', 'embeddings', 'vector database', 'vector databases', 'vector search', 'semantic search', 'pinecone', 'weaviate', 'faiss', 'chroma', 'pgvector', 'milvus'], from: [{ key: 'generative-ai', parts: [2, 3] }], needs: ['llm'] },
  { id: 'fine-tuning', name: 'Fine-tuning and Hugging Face', level: 2, terms: ['fine-tuning', 'fine tuning', 'finetuning', 'fine-tune', 'lora', 'qlora', 'peft', 'rlhf', 'dpo', 'hugging face', 'huggingface', 'transformers library'], from: [{ key: 'generative-ai', parts: [5] }, { key: 'hugging-face' }], needs: ['llm'] },
  { id: 'agents', name: 'AI agents and tool calling', level: 2, terms: ['agents', 'agentic', 'ai agents', 'agentic ai', 'multi-agent', 'tool calling', 'function calling', 'autogen', 'crewai', 'react agents'], from: [{ key: 'generative-ai', parts: [4] }, { key: 'ai-agents', parts: [0, 1, 2, 3, 6] }], needs: ['llm'] },
  { id: 'mcp', name: 'MCP and secure tools', level: 2, terms: ['mcp', 'model context protocol', 'tool security', 'prompt injection'], from: [{ key: 'ai-agents', parts: [4, 5] }, { key: 'langgraph', parts: [4] }], needs: ['agents'] },
  { id: 'langgraph', name: 'LangChain and LangGraph', level: 2, terms: ['langchain', 'langgraph', 'lang chain', 'lcel', 'pydantic'], from: [{ key: 'langgraph', parts: [0, 1, 2, 3] }], needs: ['llm'] },
  { id: 'llm-frameworks', name: 'DSPy, LlamaIndex and ADK', level: 2, terms: ['dspy', 'llamaindex', 'llama index', 'llama-index', 'adk', 'agent development kit', 'semantic kernel'], from: [{ key: 'llm-frameworks' }], needs: ['llm'] },
  { id: 'llmops', name: 'LLM evals, observability and serving', level: 2, terms: ['llmops', 'evals', 'llm evaluation', 'observability', 'guardrails', 'hallucination', 'vllm', 'llm inference', 'llm serving', 'langsmith', 'langfuse', 'tgi', 'quantization'], from: [{ key: 'llmops' }], needs: ['llm'] },
  { id: 'ai-apps', name: 'Building AI apps', level: 2, terms: ['streamlit', 'gradio', 'chatbot', 'chatbots', 'copilots', 'ai applications', 'ai products', 'boto3', 'azure openai', 'bedrock', 'vertex ai', 'salesforce', 'servicenow'], from: [{ key: 'ai-apps' }, { key: 'generative-ai', parts: [7] }], needs: ['python'] },
  // ---- production
  { id: 'mlops', name: 'MLOps', level: 2, terms: ['mlops', 'mlflow', 'kubeflow', 'model deployment', 'model serving', 'model monitoring', 'drift', 'feature store', 'ci/cd', 'cicd', 'continuous integration', 'model registry', 'production ml'], from: [{ key: 'mlops', parts: [0, 3, 4, 5, 7] }], needs: ['ml'] },
  { id: 'containers', name: 'Docker and Kubernetes', level: 1, terms: ['docker', 'kubernetes', 'k8s', 'containers', 'containerization', 'helm', 'eks', 'aks', 'gke'], from: [{ key: 'mlops', parts: [1, 2] }] },
  { id: 'cloud', name: 'Cloud (AWS, GCP, Azure)', level: 1, terms: ['aws', 'gcp', 'azure', 'google cloud', 'cloud', 'sagemaker', 'lambda', 's3', 'cloud platforms'], from: [{ key: 'mlops', parts: [6] }, { key: 'ai-apps', parts: [2] }] },
  // ---- craft
  { id: 'framing', name: 'Problem framing and communication', level: 1, terms: ['stakeholders', 'stakeholder', 'communication skills', 'communication', 'business problems', 'business impact', 'product sense', 'cross-functional', 'kpis'], from: [{ key: 'problem-framing', parts: [0, 1, 2] }] },
  { id: 'behavioral', name: 'Behavioral and case interviews', level: 1, terms: ['leadership', 'ownership', 'mentoring', 'mentor', 'collaboration', 'teamwork', 'consulting', 'case study', 'case studies'], from: [{ key: 'problem-framing', parts: [3, 4] }] },
  { id: 'responsible-ai', name: 'Responsible AI and governance', level: 2, terms: ['responsible ai', 'ai ethics', 'fairness', 'bias', 'explainability', 'interpretability', 'shap', 'governance', 'compliance', 'gdpr', 'eu ai act', 'privacy', 'model risk'], from: [{ key: 'responsible-ai' }] },
];

/** Roles for detection (title words) and the SEO prep pages. `iq` = interview-questions role slug; `path` = 30-day path slug. */
export interface RoleGuide { slug: string; name: string; terms: string[]; iq: string; path?: string; skills: string[]; intro: string; rounds: string[] }

export const ROLE_GUIDES: RoleGuide[] = [
  {
    slug: 'data-engineer', name: 'Data Engineer', terms: ['data engineer', 'etl developer', 'big data engineer', 'analytics engineer'], iq: 'data-engineer', path: 'data-engineer',
    skills: ['sql', 'sql-adv', 'python', 'etl', 'warehouse', 'spark', 'streaming', 'nosql', 'cloud', 'system-design'],
    intro: 'Data engineer interviews test whether you can move data reliably: write SQL that is right and fast, design pipelines that survive bad input and reruns, and pick the right storage for each job. Expect a SQL round, a Python round and at least one pipeline or warehouse design discussion.',
    rounds: ['SQL: joins, window functions, dedupe, gaps and islands, and reading a query plan.', 'Python: parsing and transforming records, often with pandas or plain dicts.', 'Pipeline design: batch vs streaming, idempotent loads, late data, backfills and data quality checks.', 'Modeling: star schemas, slowly changing dimensions, partitioning and file formats.', 'Spark: shuffles, skew, partitions and why a job is slow.'],
  },
  {
    slug: 'data-scientist', name: 'Data Scientist', terms: ['data scientist', 'decision scientist', 'research scientist', 'quantitative analyst'], iq: 'data-scientist', path: 'data-scientist',
    skills: ['statistics', 'ab-testing', 'python', 'pandas', 'sql', 'ml', 'sklearn', 'data-viz', 'framing'],
    intro: 'Data scientist interviews mix statistics, coding and judgment. You will be asked to explain a p-value in plain words, design an experiment, clean a messy table and say which model you would try first and why. Product sense and clear communication matter as much as the maths.',
    rounds: ['Statistics: distributions, confidence intervals, hypothesis tests and their traps.', 'Experiments: A/B test design, sample size, novelty effects and when you cannot randomize.', 'SQL and pandas: aggregate, join and reshape data under time pressure.', 'Modeling: choosing, validating and explaining a model, plus leakage and imbalance.', 'Product case: pick a metric, find why it moved and recommend an action.'],
  },
  {
    slug: 'data-analyst', name: 'Data Analyst', terms: ['data analyst', 'bi analyst', 'reporting analyst', 'product analyst', 'mis analyst'], iq: 'data-analyst',
    skills: ['sql', 'sql-adv', 'excel', 'power-bi', 'pandas', 'data-viz', 'statistics', 'ab-testing', 'ba-metrics'],
    intro: 'Data analyst interviews are mostly SQL, with charts, basic statistics and business questions around it. Interviewers want to see that you get the numbers right, notice when data looks wrong and explain what the result means for the business.',
    rounds: ['SQL: filters, GROUP BY vs HAVING, joins that duplicate rows, window functions and month-over-month growth.', 'Spreadsheets or pandas: cleaning, pivoting and summarizing a dataset.', 'Charts: picking the right chart and telling the story without misleading.', 'Statistics: averages vs medians, correlation vs causation and simple A/B test reads.', 'Business case: define a metric, size an opportunity, explain a drop.'],
  },
  {
    slug: 'business-analyst', name: 'Business Analyst', terms: ['business analyst', 'business systems analyst', 'it business analyst', 'functional analyst', 'functional consultant', 'requirements analyst', 'business analysis'], iq: 'business-analyst', path: 'business-analyst',
    skills: ['ba-requirements', 'ba-process', 'ba-delivery', 'ba-metrics', 'excel', 'power-bi', 'sql', 'decision-analysis', 'ab-testing', 'framing'],
    intro: 'Business analyst interviews check two things: that you can turn a vague business ask into clear, testable requirements with the right stakeholders on board, and that you can work with numbers. Expect questions on BRDs, user stories and acceptance criteria, process maps, KPIs and a "why did this metric drop?" case, plus Excel, SQL and often Power BI.',
    rounds: ['Screening: what a BA does, your projects, stakeholders and the tools you use (Jira, Confluence, Visio, Excel, Power BI).', 'Requirements: functional vs non-functional, user stories with acceptance criteria, BRD contents, MoSCoW, traceability and change requests.', 'Process: as-is and to-be maps, BPMN, gap analysis and root cause.', 'Data: Excel lookups, SUMIFS and pivots, SQL joins and GROUP BY, KPIs, funnels, cohorts and a metric-drop case.', 'Behavioral and case: difficult stakeholders, conflicting requirements, and designing a dashboard or a feature end to end.'],
  },
  {
    slug: 'machine-learning-engineer', name: 'Machine Learning Engineer', terms: ['machine learning engineer', 'ml engineer', 'mle', 'applied scientist', 'ai engineer', 'applied ml'], iq: 'machine-learning-engineer', path: 'machine-learning-engineer',
    skills: ['python', 'dsa', 'ml', 'sklearn', 'deep-learning', 'pytorch', 'ml-coding', 'ml-design', 'mlops', 'statistics'],
    intro: 'Machine learning engineer interviews check that you understand how models learn and that you can ship them. Expect a coding round, ML fundamentals, often an implement-it-from-scratch round, and an ML system design round where you take a product problem all the way to a monitored model.',
    rounds: ['Coding: data structures and algorithms in Python.', 'ML fundamentals: bias and variance, regularization, trees vs linear models, metrics.', 'ML coding: write logistic regression, k-means or a small neural net with NumPy.', 'ML system design: recommendation, ranking or fraud, from data to monitoring.', 'Deep learning: training loops, overfitting, architectures and PyTorch basics.'],
  },
  {
    slug: 'gen-ai-engineer', name: 'Generative AI Engineer', terms: ['generative ai engineer', 'gen ai engineer', 'genai engineer', 'llm engineer', 'ai engineer', 'prompt engineer'], iq: 'gen-ai-engineer', path: 'gen-ai-engineer',
    skills: ['python', 'llm', 'rag', 'fine-tuning', 'agents', 'llmops', 'ai-apps', 'apis', 'responsible-ai'],
    intro: 'Generative AI engineer interviews focus on building with LLMs: how they work, how to ground them with RAG, when to fine-tune, how to evaluate answers and how to keep cost and latency down. Expect a design round for an LLM app and questions on failure modes like hallucination and prompt injection.',
    rounds: ['LLM basics: tokens, attention, context windows, sampling and temperature.', 'RAG: chunking, embeddings, vector search, reranking and evaluating retrieval.', 'Fine-tuning: when it beats prompting, LoRA and preference tuning.', 'Evals and safety: offline evals, LLM-as-judge, guardrails and prompt injection.', 'Design: an LLM-backed feature with cost, latency and monitoring trade-offs.'],
  },
  {
    slug: 'agentic-ai-engineer', name: 'Agentic AI Engineer', terms: ['agentic ai engineer', 'ai agent engineer', 'agent engineer', 'agentic ai developer'], iq: 'agentic-ai-engineer', path: 'agentic-ai-engineer',
    skills: ['python', 'llm', 'agents', 'mcp', 'langgraph', 'rag', 'llmops', 'llm-frameworks', 'apis'],
    intro: 'Agentic AI interviews ask how you would make an LLM act safely: plan, call tools, recover from errors and hand off between agents. Expect questions on workflow vs agent patterns, MCP, LangGraph state and checkpoints, tool security and how you evaluate an agent that takes many steps.',
    rounds: ['Agent patterns: ReAct, plan-and-execute, routing, reflection and when a fixed workflow is better.', 'Tools and MCP: tool schemas, servers and clients, auth and least privilege.', 'LangGraph: state, nodes, edges, checkpoints and human-in-the-loop.', 'Evals and observability: tracing multi-step runs and scoring trajectories.', 'Design: a support or research agent with guardrails and cost limits.'],
  },
  {
    slug: 'mlops-engineer', name: 'MLOps Engineer', terms: ['mlops engineer', 'ml platform engineer', 'ml infrastructure', 'ml ops'], iq: 'mlops-engineer', path: 'mlops-platform',
    skills: ['python', 'mlops', 'containers', 'cloud', 'git', 'linux', 'llmops', 'system-design', 'spark'],
    intro: 'MLOps interviews test whether you can keep models healthy in production: reproducible training, tracked experiments, safe deployment, monitoring for drift and retraining. Expect questions on Docker, Kubernetes, CI/CD for models and one cloud platform in depth.',
    rounds: ['Containers: images, layers, Kubernetes deployments, services and autoscaling.', 'Tracking and registry: MLflow runs, model versions and promotion.', 'CI/CD: testing data and models, canary and shadow deployments, rollback.', 'Monitoring: data and concept drift, alerts and retraining triggers.', 'Cloud: managed training and serving on AWS, GCP or Azure.'],
  },
  {
    slug: 'backend-engineer', name: 'Backend Engineer', terms: ['backend engineer', 'back-end engineer', 'backend developer', 'software engineer', 'python developer', 'full stack', 'sde'], iq: 'backend-engineer', path: 'python-developer',
    skills: ['python', 'python-adv', 'dsa', 'sql', 'apis', 'system-design', 'nosql', 'containers', 'git'],
    intro: 'Backend and Python developer interviews usually have a coding round, a language-depth round and a system design round. Interviewers want clean, correct code, a real understanding of how Python behaves, sensible database choices and a design that scales without over-engineering.',
    rounds: ['Coding: arrays, hash maps, trees and graphs in Python with clear complexity.', 'Python depth: mutability, scope, decorators, generators and concurrency.', 'Databases: SQL, indexes, transactions and when NoSQL fits.', 'APIs: REST design, auth, idempotency and rate limiting.', 'System design: caching, queues, sharding and a classic design like a URL shortener.'],
  },
];
