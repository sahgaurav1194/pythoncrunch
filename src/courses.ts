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
  outline: { title: string; topics: string[] }[];
}

export const COURSES: Course[] = [
  {
    key: 'python', name: 'Papa Python', subject: 'Python', color: 'var(--blue-soft)', status: 'live',
    tagline: 'Python, one animated step at a time.',
    blurb: 'Watch what your code does in memory, line by line, from your first variable to the questions interviewers love.',
    outline: [],
  },
  {
    key: 'sql', name: 'Papa SQL', subject: 'SQL', color: 'var(--sage)', status: 'live',
    tagline: 'SQL, one query at a time.',
    blurb: 'See every query run against a small table: which rows survive each clause, how joins match, and how window functions slide.',
    outline: [
      { title: 'SQL from zero', topics: ['Tables, rows and columns', 'SELECT and FROM', 'WHERE filters', 'ORDER BY and LIMIT'] },
      { title: 'Filtering well', topics: ['AND, OR and NOT', 'IN, BETWEEN and LIKE', 'NULL and three-valued logic', 'CASE expressions'] },
      { title: 'Aggregation', topics: ['COUNT, SUM, AVG, MIN, MAX', 'GROUP BY', 'HAVING vs WHERE', 'The order a query really runs in'] },
      { title: 'Joins', topics: ['INNER JOIN', 'LEFT and RIGHT JOIN', 'FULL and CROSS JOIN', 'Self joins', 'Why joins duplicate rows'] },
      { title: 'Subqueries and CTEs', topics: ['Scalar and IN subqueries', 'Correlated subqueries and EXISTS', 'WITH (CTEs)', 'Recursive CTEs'] },
      { title: 'Window functions', topics: ['OVER and PARTITION BY', 'ROW_NUMBER, RANK, DENSE_RANK', 'LAG and LEAD', 'Running totals and frames'] },
      { title: 'Changing data safely', topics: ['INSERT, UPDATE, DELETE', 'Keys and constraints', 'Transactions and ACID', 'Isolation levels'] },
      { title: 'Speed', topics: ['How indexes work', 'Reading a query plan', 'When an index is not used', 'Normalization vs denormalization'] },
      { title: 'Interview patterns', topics: ['Top N per group', 'Second highest salary', 'Duplicates and dedupe', 'Gaps and islands', 'Month-over-month growth'] },
    ],
  },
  {
    key: 'system-design', name: 'Papa System Design', subject: 'System Design', color: 'var(--lav)', status: 'live',
    tagline: 'System design, one box and arrow at a time.',
    blurb: 'Watch a request travel through load balancers, caches, queues and databases, and learn the trade-offs interviewers ask about.',
    outline: [
      { title: 'Foundations', topics: ['Latency vs throughput', 'Availability and the nines', 'Back-of-the-envelope estimates', 'Vertical vs horizontal scaling'] },
      { title: 'Networking and APIs', topics: ['What happens when you type a URL', 'DNS and CDNs', 'HTTP, REST, gRPC and WebSockets', 'Load balancers'] },
      { title: 'Storage', topics: ['SQL vs NoSQL', 'Indexes', 'Replication', 'Sharding and consistent hashing'] },
      { title: 'Caching', topics: ['Cache-aside, write-through, write-back', 'Eviction (LRU, LFU)', 'Cache invalidation', 'Hot keys'] },
      { title: 'Async systems', topics: ['Message queues', 'Pub/sub and event streams', 'Idempotency and retries', 'Exactly-once is a myth'] },
      { title: 'Consistency', topics: ['CAP and PACELC', 'Strong vs eventual consistency', 'Leader election and consensus', 'Distributed transactions and sagas'] },
      { title: 'Reliability', topics: ['Rate limiting', 'Circuit breakers and backoff', 'Monitoring, logs and tracing', 'Graceful degradation'] },
      { title: 'Classic designs', topics: ['URL shortener', 'Rate limiter', 'Chat app', 'News feed', 'Ride sharing', 'Video streaming'] },
      { title: 'The interview', topics: ['A step-by-step framework', 'Clarifying requirements', 'Drawing the high-level design', 'Deep dives and trade-offs'] },
    ],
  },
  {
    key: 'machine-learning', name: 'Papa Machine Learning', subject: 'Machine Learning', color: 'var(--peach)', status: 'live',
    tagline: 'Machine learning, one update at a time.',
    blurb: 'See models learn step by step: weights moving, loss falling, trees splitting, and why a model overfits.',
    outline: [
      { title: 'ML from zero', topics: ['What learning from data means', 'Features and labels', 'Train, validation and test sets', 'Supervised vs unsupervised'] },
      { title: 'The math you need', topics: ['Vectors and dot products', 'Derivatives and gradients', 'Probability basics', 'Gradient descent, animated'] },
      { title: 'Linear and classic models', topics: ['Linear regression', 'Loss functions', 'Logistic regression', 'Softmax and multiclass', 'Regularization (L1, L2)', 'k-NN and SVMs'] },
      { title: 'Trees and ensembles', topics: ['Decision trees', 'Random forests', 'Gradient boosting', 'Voting and stacking', 'Feature importance'] },
      { title: 'Evaluating models', topics: ['Accuracy, precision, recall, F1', 'ROC and AUC', 'Cross-validation', 'Bias vs variance', 'Hyperparameter tuning'] },
      { title: 'Unsupervised learning', topics: ['k-means', 'DBSCAN and Gaussian mixtures', 'Hierarchical clustering', 'Curse of dimensionality', 'PCA', 'Anomaly detection'] },
      { title: 'Neural networks', topics: ['Neurons and activations', 'Backpropagation', 'Your first training loop', 'Optimizers (SGD, Adam)', 'Training deep networks', 'Regularising neural networks'] },
      { title: 'Deep learning', topics: ['CNNs for images', 'Object detection and segmentation', 'RNNs and sequences', 'Embeddings', 'Transfer learning', 'Autoencoders', 'Reinforcement learning basics'] },
      { title: 'ML in practice', topics: ['An end-to-end ML project', 'Feature engineering', 'Data leakage', 'Imbalanced data', 'Forecasting time series', 'Shipping and monitoring a model'] },
      { title: 'Interview questions', topics: ['Pick a metric for the problem', 'Debug a model that will not learn', 'ML system design basics'] },
    ],
  },
  {
    key: 'generative-ai', name: 'Papa Generative AI', subject: 'Generative AI', color: 'var(--yellow-soft)', status: 'live',
    tagline: 'Generative AI, one token at a time.',
    blurb: 'Watch text become tokens, tokens become vectors, and attention pick what matters, then build real apps with RAG and agents.',
    outline: [
      { title: 'How LLMs work', topics: ['Tokens and tokenizers', 'Embeddings', 'Attention, animated', 'Transformers end to end', 'Sampling and temperature'] },
      { title: 'Prompting', topics: ['Clear instructions and examples', 'Structured output', 'Chain of thought', 'Prompt injection'] },
      { title: 'Embeddings and search', topics: ['Similarity and cosine distance', 'Vector databases', 'Chunking', 'Hybrid search and reranking'] },
      { title: 'RAG', topics: ['Retrieval-augmented generation', 'Building a RAG pipeline', 'Citations and grounding', 'When RAG fails'] },
      { title: 'Tools and agents', topics: ['Function calling', 'The agent loop', 'Memory and planning', 'Multi-agent systems'] },
      { title: 'Customizing models', topics: ['Fine-tuning vs prompting vs RAG', 'LoRA and adapters', 'Preparing training data', 'Distillation'] },
      { title: 'Quality and safety', topics: ['Hallucinations', 'Writing evals', 'Guardrails', 'Bias and privacy'] },
      { title: 'Shipping AI apps', topics: ['Calling model APIs', 'Streaming', 'Cost and latency', 'Caching and batching', 'Quantization and mixed precision'] },
      { title: 'Beyond text', topics: ['Diffusion models for images', 'Speech and audio models', 'Multimodal models'] },
      { title: 'Interview questions', topics: ['Explain attention simply', 'Design a RAG system', 'Reduce hallucinations', 'LLM app system design'] },
    ],
  },
];

export const course = (key: string) => COURSES.find((c) => c.key === key)!;
