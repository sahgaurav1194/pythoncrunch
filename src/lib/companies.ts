// Company-wise prep pages (/companies/<slug>/). IMPORTANT: we do NOT claim any question was asked at a company.
// Each page is "topics to prepare" for roles people commonly apply for there, built from our own interview bank and lessons.
// Facts about a company stay at the level of "what the business does", which is public and stable. No logos (names only).

export type Kind = 'services' | 'product' | 'global' | 'finance';
export interface Company {
  slug: string;
  name: string;
  kind: Kind;
  /** Accent colour for the page banner and cards (our own palette, not brand colours or logos). */
  color: string;
  /** What the business does, in one plain sentence. */
  about: string;
  /** Role slugs from src/generated/interview/all.json, most relevant first. */
  roles: string[];
  /** Business-flavoured topics worth practising: [why it fits, lesson href, lesson title]. */
  angles: [string, string, string][];
  /** Optional round-by-round practice plan for one role, built from our own question ids (still "topics to prepare", not a claim). */
  prep?: { title: string; intro: string; rounds: { name: string; focus: string; qs: string[] }[] };
}

export const KINDS: Record<Kind, { label: string; short: string; icon: string; rounds: string[]; tips: string[] }> = {
  services: {
    label: 'IT services and consulting', short: 'IT services', icon: '🏢',
    rounds: [
      'An online test is common for campus and fresher hiring: aptitude, reasoning, and one or two coding problems.',
      'A technical interview: one language you know well (Python or Java), OOP, SQL queries and your final-year or internship project.',
      'Managerial and HR rounds: communication, willingness to learn new tech, relocation and shifts.',
    ],
    tips: [
      'Know one language deeply rather than five lightly. Interviewers often ask you to write and explain small programs.',
      'SQL comes up for almost every role: joins, GROUP BY, the second-highest salary, duplicates.',
      'Be ready to explain your project end to end: what you built, why, and what you would change.',
      'Basics of cloud, Git and Linux help, because client projects use them every day.',
    ],
  },
  product: {
    label: 'Product company', short: 'Product', icon: '🚀',
    rounds: [
      'One or two coding rounds on data structures and algorithms (arrays, hash maps, trees, graphs, DP), usually with time pressure.',
      'For experienced roles: system design (or ML system design for ML roles) with trade-offs.',
      'A hiring-manager or behavioural round about ownership, impact and conflicts, best answered with STAR stories.',
    ],
    tips: [
      'Practise talking while you code: state the brute force, then improve it and give the Big-O.',
      'Tie answers to the business: latency, scale, cost and the user.',
      'Prepare 4 to 5 STAR stories you can bend to most behavioural questions.',
      'For data roles, expect SQL with window functions and a product-metrics question.',
    ],
  },
  global: {
    label: 'Global tech company', short: 'Global tech', icon: '🌍',
    rounds: [
      'Coding rounds on data structures and algorithms, often several, judged on correctness, clarity and complexity.',
      'System design for mid and senior roles; ML or data design for those roles.',
      'Behavioural rounds that probe ownership, collaboration and handling ambiguity.',
    ],
    tips: [
      'Cover the core DSA patterns rather than memorising problems.',
      'Clarify requirements before designing; say your assumptions out loud.',
      'Write clean code with good names and test it on edge cases yourself.',
      'Have crisp stories about a hard bug, a disagreement and a project you led.',
    ],
  },
  finance: {
    label: 'Bank or financial services', short: 'Banking', icon: '🏦',
    rounds: [
      'An online assessment is common: a data structures problem, SQL, and sometimes a small API or service to build.',
      'One or two technical rounds on your main language, your specialist area and a design problem with security in mind.',
      'Managerial and HR rounds about your projects, a production problem you handled and how you work with other teams.',
    ],
    tips: [
      'Bring up security, access rights and audit logs in every design before you are asked.',
      'SQL matters in most roles: window functions, running balances and finding duplicates.',
      'Explain how you test a change and how you roll it back. Banks care about safe releases.',
      'Keep customer and employer details out of your stories. Doing so also shows good judgement.',
    ],
  },
};

export const COMPANIES: Company[] = [
  // IT services and consulting
  { slug: 'tcs', name: 'TCS (Tata Consultancy Services)', kind: 'services', color: '#3b5bdb', about: 'An Indian IT services, consulting and business solutions company that delivers software projects for clients worldwide.',
    roles: ['python-developer', 'data-analyst', 'data-engineer', 'coding-interview', 'behavioral-and-product'],
    angles: [['Client projects often move data between systems, so ETL basics help.', '/data-engineering/etl-vs-elt/', 'ETL vs ELT'], ['Reporting work leans on GROUP BY and joins.', '/sql/group-by/', 'GROUP BY'], ['Explaining your project well matters in every round.', '/problem-framing/tell-me-about-a-project/', 'Tell me about a project']] },
  { slug: 'infosys', name: 'Infosys', kind: 'services', color: '#1098ad', about: 'An Indian IT services and consulting company that builds and runs software for businesses around the world.',
    roles: ['python-developer', 'data-analyst', 'data-engineer', 'coding-interview', 'behavioral-and-product'],
    angles: [['OOP questions are common in technical rounds.', '/python/classes-and-instances/', 'Classes and instances'], ['The second-highest salary query is a classic SQL warm-up.', '/sql/second-highest-salary/', 'Second highest salary'], ['Git is part of daily project work.', '/dev-tools/branches-are-pointers/', 'Branches are pointers']] },
  { slug: 'wipro', name: 'Wipro', kind: 'services', color: '#7048e8', about: 'An Indian technology services and consulting company that works on software, cloud and data projects for clients.',
    roles: ['python-developer', 'data-analyst', 'data-engineer', 'coding-interview', 'behavioral-and-product'],
    angles: [['Strings and lists show up in most coding tests.', '/python/strings/', 'Strings'], ['Joins are the most asked SQL topic.', '/sql/inner-join/', 'INNER JOIN'], ['Cloud projects start with knowing where data lives.', '/data-engineering/object-storage-and-data-lakes/', 'Object storage and data lakes']] },
  { slug: 'hcltech', name: 'HCLTech', kind: 'services', color: '#0b7285', about: 'An Indian IT services company working on software engineering, infrastructure and digital projects for global clients.',
    roles: ['python-developer', 'data-engineer', 'data-analyst', 'coding-interview', 'behavioral-and-product'],
    angles: [['Infrastructure work rewards Linux comfort.', '/dev-tools/linux-commands-for-ml-engineers/', 'Linux commands'], ['Exceptions and clean error handling come up in code reviews.', '/python/try-except-else-finally/', 'try, except, else, finally'], ['Indexes explain most slow-query questions.', '/sql/how-indexes-work/', 'How indexes work']] },
  { slug: 'accenture', name: 'Accenture', kind: 'services', color: '#9c36b5', about: 'A global professional services company offering consulting, technology and operations work for large organisations.',
    roles: ['data-analyst', 'python-developer', 'data-engineer', 'gen-ai-engineer', 'behavioral-and-product'],
    angles: [['Consulting work means explaining results to non-technical people.', '/problem-framing/explaining-a-model-to-non-experts/', 'Explaining a model to non-experts'], ['Gen AI projects often start with RAG.', '/generative-ai/retrieval-augmented-generation/', 'Retrieval-augmented generation'], ['Dashboards depend on the right chart.', '/data-viz/picking-the-right-chart/', 'Picking the right chart']] },
  { slug: 'cognizant', name: 'Cognizant', kind: 'services', color: '#364fc7', about: 'An IT services and consulting company that builds, modernises and runs software for clients in many industries.',
    roles: ['python-developer', 'data-analyst', 'data-engineer', 'coding-interview', 'behavioral-and-product'],
    angles: [['Dictionaries are behind many coding-test answers.', '/python/dictionaries/', 'Dictionaries'], ['HAVING vs WHERE is a frequent SQL check.', '/sql/having-vs-where/', 'HAVING vs WHERE'], ['Data quality checks are part of most data projects.', '/sql/data-quality-checks-in-sql/', 'Data quality checks in SQL']] },
  { slug: 'capgemini', name: 'Capgemini', kind: 'services', color: '#5f3dc4', about: 'A consulting and technology services company working on software, cloud, data and AI projects for businesses.',
    roles: ['python-developer', 'data-engineer', 'machine-learning-engineer', 'data-analyst', 'behavioral-and-product'],
    angles: [['Spark is common on large data projects.', '/pyspark/sparksession-and-dataframes/', 'SparkSession and DataFrames'], ['ML roles start with a solid end-to-end project.', '/machine-learning/end-to-end-ml-project/', 'An end-to-end ML project'], ['Airflow runs many client pipelines.', '/data-engineering/orchestration-with-airflow/', 'Orchestration with Airflow']] },
  { slug: 'tech-mahindra', name: 'Tech Mahindra', kind: 'services', color: '#e03131', about: 'An Indian IT services and consulting company with large telecom and enterprise technology practices.',
    roles: ['python-developer', 'data-analyst', 'data-engineer', 'coding-interview', 'behavioral-and-product'],
    angles: [['Networking basics help in telecom-heavy work.', '/dev-tools/networking-basics-for-engineers/', 'Networking basics'], ['Loops and conditions are the core of fresher coding tests.', '/python/loops/', 'Loops'], ['Window functions separate good SQL answers from average ones.', '/sql/row-number-rank-dense-rank/', 'ROW_NUMBER, RANK, DENSE_RANK']] },
  // Indian product companies
  { slug: 'flipkart', name: 'Flipkart', kind: 'product', color: '#f59f00', about: 'An Indian e-commerce marketplace selling products across categories online.',
    roles: ['backend-engineer', 'coding-interview', 'data-analyst', 'data-scientist', 'machine-learning-engineer'],
    angles: [['Big sale days mean sudden traffic spikes and hot keys.', '/system-design/hot-keys/', 'Hot keys'], ['Product search is a classic ranking problem.', '/system-design/design-search-ranking/', 'Design search ranking'], ['Recommendations drive what shoppers see.', '/system-design/design-a-recommendation-system/', 'Design a recommendation system']],
    prep: {
      title: 'A 6-part practice plan for SDE-2 and SDE-3 roles',
      intro: 'Mid-level and senior engineering interviews at e-commerce companies often draw on these six areas. SDE-3 candidates should spend extra time on system design.',
      rounds: [
        { name: 'Data structures and algorithms', focus: 'Two pointers, windows, heaps, graphs and dynamic programming, each with a well-known problem.', qs: ['coding-interview-39', 'coding-interview-40', 'python-developer-55', 'coding-interview-30', 'coding-interview-41', 'coding-interview-42', 'coding-interview-14', 'coding-interview-43', 'coding-interview-44', 'coding-interview-19', 'coding-interview-45'] },
        { name: 'Low-level design', focus: 'Small systems with clean classes. Write running code for at least two of them.', qs: ['backend-engineer-91', 'backend-engineer-92', 'backend-engineer-93', 'backend-engineer-94', 'backend-engineer-95', 'backend-engineer-96'] },
        { name: 'System design', focus: 'Shopping at scale: search, sale days, tracking, recommendations and money.', qs: ['backend-engineer-97', 'backend-engineer-98', 'backend-engineer-99', 'backend-engineer-25', 'backend-engineer-100'] },
        { name: 'Databases', focus: 'Schema, indexes, transactions and what happens when two orders want the last item.', qs: ['data-analyst-62', 'data-analyst-18', 'backend-engineer-101', 'data-analyst-6'] },
        { name: 'Concurrency and the JVM', focus: 'For Java roles. If you interview in Python, prepare threads, locks and asyncio instead.', qs: ['backend-engineer-102', 'backend-engineer-103', 'backend-engineer-104'] },
        { name: 'Values and behaviour', focus: 'True stories with a decision, its cost and a result.', qs: ['behavioral-and-product-35', 'behavioral-and-product-36', 'behavioral-and-product-33', 'business-analyst-10'] },
      ],
    } },
  { slug: 'swiggy', name: 'Swiggy', kind: 'product', color: '#f76707', about: 'An Indian online food and grocery delivery platform.',
    roles: ['backend-engineer', 'coding-interview', 'data-scientist', 'data-analyst', 'machine-learning-engineer'],
    angles: [['Delivery apps live on location data.', '/system-design/geospatial-indexes/', 'Geospatial indexes'], ['Matching orders to riders is a ride-sharing-style design.', '/system-design/design-ride-sharing/', 'Design ride sharing'], ['Demand forecasting plans supply.', '/problem-framing/case-forecast-demand/', 'Case: forecast demand']] },
  { slug: 'zomato', name: 'Zomato', kind: 'product', color: '#d6336c', about: 'An Indian food delivery and restaurant discovery platform.',
    roles: ['backend-engineer', 'coding-interview', 'data-analyst', 'data-scientist', 'machine-learning-engineer'],
    angles: [['Restaurant search needs an inverted index.', '/system-design/search-and-inverted-indexes/', 'Search and inverted indexes'], ['Order updates are a notification system.', '/system-design/design-a-notification-system/', 'Design a notification system'], ['Retention is the metric behind many analyst questions.', '/pandas/cohort-retention-table/', 'Cohort retention table']] },
  { slug: 'paytm', name: 'Paytm', kind: 'product', color: '#0ca678', about: 'An Indian digital payments and financial services company.',
    roles: ['backend-engineer', 'coding-interview', 'data-analyst', 'data-scientist', 'machine-learning-engineer'],
    angles: [['Payments must never charge twice.', '/system-design/idempotency-and-retries/', 'Idempotency and retries'], ['A payment system is a common design question in fintech.', '/system-design/design-a-payment-system/', 'Design a payment system'], ['Fraud detection is the classic fintech ML case.', '/machine-learning/case-study-fraud-detection/', 'Case study: fraud detection']] },
  { slug: 'phonepe', name: 'PhonePe', kind: 'product', color: '#6741d9', about: 'An Indian digital payments platform built around UPI.',
    roles: ['backend-engineer', 'coding-interview', 'data-analyst', 'data-scientist', 'machine-learning-engineer'],
    angles: [['Money movement needs transactions you can trust.', '/sql/transactions-and-acid/', 'Transactions and ACID'], ['Spikes in traffic need rate limits.', '/system-design/rate-limiting/', 'Rate limiting'], ['Rare fraud cases make data imbalanced.', '/machine-learning/imbalanced-data/', 'Imbalanced data']] },
  { slug: 'razorpay', name: 'Razorpay', kind: 'product', color: '#4263eb', about: 'An Indian payments company that lets businesses accept and send payments online.',
    roles: ['backend-engineer', 'coding-interview', 'data-engineer', 'data-analyst', 'python-developer'],
    angles: [['Payment APIs depend on safe retries.', '/system-design/idempotency-and-retries/', 'Idempotency and retries'], ['Multi-step payments use sagas.', '/system-design/distributed-transactions-and-sagas/', 'Distributed transactions and sagas'], ['Developer-facing APIs need clear errors and status codes.', '/ai-apps/errors-and-status-codes/', 'Errors and status codes']] },
  { slug: 'meesho', name: 'Meesho', kind: 'product', color: '#ae3ec9', about: 'An Indian e-commerce marketplace where small businesses sell everyday products online.',
    roles: ['backend-engineer', 'coding-interview', 'behavioral-and-product', 'data-analyst', 'machine-learning-engineer'],
    angles: [['Sale days bring sudden spikes on a few popular products.', '/system-design/hot-keys/', 'Hot keys'], ['A feed of posts or products raises the same push or pull choice.', '/system-design/design-a-news-feed/', 'Design a news feed'], ['Orders and payments must be safe to retry.', '/system-design/idempotency-and-retries/', 'Idempotency and retries']],
    prep: {
      title: 'A 5-round practice plan for SDE-2 backend roles',
      intro: 'Mid-level backend interviews at product companies often mix these five kinds of round. Work through them in order.',
      rounds: [
        { name: 'Online assessment', focus: 'Timed problem solving. Practise finishing, not only knowing the pattern.', qs: ['coding-interview-2', 'coding-interview-4', 'coding-interview-6', 'coding-interview-16'] },
        { name: 'Data structures and algorithms', focus: 'Two medium to hard problems. Monotonic stack and sliding window are worth extra time.', qs: ['coding-interview-37', 'coding-interview-38', 'coding-interview-7', 'coding-interview-5'] },
        { name: 'Machine coding (low-level design)', focus: 'Clean classes, SOLID and code that runs before time is up.', qs: ['backend-engineer-72', 'backend-engineer-73', 'backend-engineer-40', 'backend-engineer-39'] },
        { name: 'High-level design', focus: 'APIs, schema, push or pull, caching, queues, sharding and failure handling.', qs: ['backend-engineer-21', 'backend-engineer-74', 'backend-engineer-75', 'backend-engineer-76'] },
        { name: 'Managerial and bar raiser', focus: 'Your project end to end, a hard problem, an incident and a disagreement.', qs: ['behavioral-and-product-31', 'behavioral-and-product-32', 'behavioral-and-product-33', 'behavioral-and-product-34'] },
      ],
    } },
  // Global tech companies (India offices)
  { slug: 'amazon', name: 'Amazon', kind: 'global', color: '#f08c00', about: 'A global company running online retail, cloud computing (AWS) and digital services.',
    roles: ['coding-interview', 'backend-engineer', 'data-engineer', 'machine-learning-engineer', 'behavioral-and-product'],
    angles: [['Behavioural rounds reward specific STAR stories.', '/problem-framing/the-star-method/', 'The STAR method'], ['Top-K with heaps is a staple pattern.', '/dsa/heaps-and-top-k/', 'Heaps and top K'], ['Cloud data roles use the AWS SDK.', '/ai-apps/boto3-basics-offline-with-stubber/', 'boto3 basics']] },
  { slug: 'google', name: 'Google', kind: 'global', color: '#2f9e44', about: 'A global technology company known for search, ads, cloud, Android and AI research.',
    roles: ['coding-interview', 'machine-learning-engineer', 'backend-engineer', 'data-scientist', 'gen-ai-engineer'],
    angles: [['Graph problems are a common coding theme.', '/dsa/bfs-shortest-path/', 'BFS shortest path'], ['Search is built on inverted indexes.', '/system-design/search-and-inverted-indexes/', 'Search and inverted indexes'], ['Ads systems predict clicks.', '/system-design/design-ads-click-prediction/', 'Design ads click prediction']] },
  { slug: 'microsoft', name: 'Microsoft', kind: 'global', color: '#1c7ed6', about: 'A global technology company behind Windows, Office, Azure cloud and developer tools.',
    roles: ['coding-interview', 'backend-engineer', 'gen-ai-engineer', 'data-scientist', 'machine-learning-engineer'],
    angles: [['Tree recursion is a frequent coding topic.', '/dsa/tree-recursion-patterns/', 'Tree recursion patterns'], ['Collaborative documents raise real-time editing design.', '/system-design/design-collaborative-editing/', 'Design collaborative editing'], ['Copilot-style features use LLM app design.', '/generative-ai/llm-app-system-design/', 'LLM app system design']] },
  // Banks and financial services (India offices)
  { slug: 'wells-fargo', name: 'Wells Fargo', kind: 'finance', color: '#c2255c', about: 'A US bank offering accounts, loans, cards and services for businesses, with technology teams in India.',
    roles: ['gen-ai-engineer', 'agentic-ai-engineer', 'coding-interview', 'data-analyst', 'behavioral-and-product'],
    angles: [['Answers from policy documents must show their source.', '/generative-ai/citations-and-grounding/', 'Citations and grounding'], ['Customer data must not leak through a model.', '/llmops/pii-and-data-leaks/', 'PII and data leaks'], ['Banks check and document every model they use.', '/responsible-ai/model-risk-management-in-banks/', 'Model risk management in banks']],
    prep: {
      title: 'A 4-round practice plan for GenAI engineer roles',
      intro: 'For GenAI engineers with about three years of experience, bank interviews often mix these four kinds of round. Work through them in order.',
      rounds: [
        { name: 'Online coding assessment', focus: 'A medium to hard problem, a small REST API and a longer SQL query, all against the clock.', qs: ['coding-interview-37', 'coding-interview-23', 'api-developer-35', 'data-analyst-30', 'data-analyst-41'] },
        { name: 'Python and generative AI', focus: 'RAG from the ground up, in words and in code, and when to use something else.', qs: ['gen-ai-engineer-83', 'gen-ai-engineer-32', 'gen-ai-engineer-84', 'gen-ai-engineer-18', 'gen-ai-engineer-31', 'agentic-ai-engineer-69', 'agentic-ai-engineer-33'] },
        { name: 'Advanced GenAI and system design', focus: 'Design for a bank, then defend it: wrong answers, data leaks, speed and cost. Spend the most time on debugging a wrong answer.', qs: ['agentic-ai-engineer-70', 'forward-deployed-engineer-14', 'gen-ai-engineer-85', 'gen-ai-engineer-86', 'gen-ai-engineer-35', 'gen-ai-engineer-87', 'gen-ai-engineer-34'] },
        { name: 'Managerial and HR', focus: 'Your project end to end, a hard problem and a live failure, told with your own part made clear.', qs: ['behavioral-and-product-31', 'behavioral-and-product-32', 'gen-ai-engineer-88', 'behavioral-and-product-33'] },
      ],
    } },
];

export const companyHref = (c: Company) => `/companies/${c.slug}/`;
/** Short name for titles: "TCS (Tata Consultancy Services)" -> "TCS". */
export const shortName = (c: Company) => c.name.replace(/\s*\(.*\)$/, '');
/** Initials for the card monogram (not a logo): leading capitals of each word, at most 3. "Tech Mahindra" -> "TM", "HCLTech" -> "HCL". */
export const initials = (c: Company) => shortName(c).split(/\s+/).map((w) => (w.match(/^[A-Z]+/)?.[0] ?? w[0]).toUpperCase()).join('').slice(0, 3);
/** Lesson keys ("course/slug") a company page links, for the progress bar. */
export const lessonKey = (href: string) => href.replace(/^\/|\/$/g, '');
