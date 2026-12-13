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
}

export type Group = 'foundations' | 'ai' | 'frameworks' | 'interview';
export const GROUPS: { key: Group; title: string; blurb: string }[] = [
  { key: 'foundations', title: 'Coding foundations', blurb: 'Start here: the language, the database and how big systems fit together.' },
  { key: 'ai', title: 'AI and machine learning', blurb: 'How models learn and how LLMs work, drawn step by step.' },
  { key: 'frameworks', title: 'ML frameworks, hands-on', blurb: 'Real scikit-learn, PyTorch, Keras and Hugging Face code, run line by line with every shape on screen.' },
  { key: 'interview', title: 'Interview prep', blurb: 'Code the classic ML interview problems from scratch, then drill questions by role.' },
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
    key: 'system-design', group: 'foundations', icon: 'SD', name: 'Papa System Design', subject: 'System Design', color: 'var(--lav)', status: 'live',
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
    key: 'machine-learning', group: 'ai', icon: 'ML', name: 'Papa Machine Learning', subject: 'Machine Learning', color: 'var(--peach)', status: 'live',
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
    key: 'generative-ai', group: 'ai', icon: 'AI', name: 'Papa Generative AI', subject: 'Generative AI', color: 'var(--yellow-soft)', status: 'live',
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
  {
    key: 'scikit-learn', group: 'frameworks', icon: 'sk', name: 'Papa Scikit-learn', subject: 'Scikit-learn', color: 'var(--sand)', status: 'live',
    needs: 'Python basics',
    tagline: 'Scikit-learn, one fit at a time.',
    blurb: 'Real scikit-learn code, run line by line: preprocessing, pipelines that stop leakage, model selection, and shipping a model behind an API.',
    outline: [
      { title: 'Scikit-learn from zero', topics: ['The estimator API', 'Your first model end to end', 'Splitting data the right way'] },
      { title: 'Preparing data', topics: ['Scaling features', 'Encoding categories', 'Filling missing values', 'Custom transformers'] },
      { title: 'Pipelines', topics: ['Pipeline: chain the steps', 'ColumnTransformer for mixed data', 'Pipelines stop data leakage'] },
      { title: 'Models', topics: ['Linear models and regularisation', 'Trees and random forests', 'Gradient boosting', 'k-NN and SVMs', 'Clustering and PCA'] },
      { title: 'Choosing a model', topics: ['Cross-validation', 'Grid and randomized search', 'Metrics and scoring', 'Imbalanced classes', 'Feature importance and selection'] },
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
      { title: 'Autograd', topics: ['requires_grad and backward', 'The computation graph', 'no_grad, detach and zero_grad'] },
      { title: 'Building models', topics: ['nn.Module and nn.Linear', 'Activations and nn.Sequential', 'Loss functions', 'Optimizers'] },
      { title: 'Training', topics: ['The training loop', 'train() and eval() modes', 'Learning-rate schedules', 'Debugging training'] },
      { title: 'Data pipelines', topics: ['Dataset and DataLoader', 'Batching, padding and collate_fn', 'Transforms and augmentation'] },
      { title: 'Architectures', topics: ['CNNs with Conv2d', 'Embeddings and LSTMs', 'A Transformer block', 'Transfer learning and freezing'] },
      { title: 'Shipping it', topics: ['Saving and loading checkpoints', 'Exporting for deployment', 'Mixed precision and torch.compile', 'Distributed training with DDP'] },
    ],
  },
  {
    key: 'keras', group: 'frameworks', icon: 'K', name: 'Papa Keras', subject: 'Keras', color: 'var(--sky)', status: 'live',
    needs: 'Python basics, ML basics help',
    tagline: 'Keras and TensorFlow, one layer at a time.',
    blurb: 'Real Keras and TensorFlow code, run line by line: three ways to build a model, fit and callbacks, tf.data pipelines, and deploying with SavedModel and TF Lite.',
    outline: [
      { title: 'TensorFlow basics', topics: ['Tensors and Variables', 'GradientTape', 'tf.function and graphs'] },
      { title: 'Building models', topics: ['The Sequential API', 'The Functional API', 'Subclassing Layer and Model'] },
      { title: 'Training', topics: ['compile() and fit()', 'Callbacks', 'A custom training loop', 'Dropout and batch normalisation'] },
      { title: 'Data pipelines', topics: ['tf.data datasets', 'shuffle, batch and prefetch', 'Preprocessing layers'] },
      { title: 'Architectures', topics: ['CNNs for images', 'RNNs and LSTMs', 'Text classification', 'Transfer learning and fine-tuning'] },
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
      { title: 'Models', topics: ['Hidden states and outputs', 'Task heads', 'Generating text'] },
      { title: 'Training', topics: ['Datasets and map()', 'Data collators', 'Fine-tuning with Trainer', 'Evaluating a fine-tuned model'] },
      { title: 'Efficient fine-tuning', topics: ['LoRA with PEFT', 'Merging and sharing adapters'] },
    ],
  },
  {
    key: 'ml-coding', group: 'interview', icon: '{ }', name: 'Papa ML Coding Round', subject: 'ML Coding', color: 'var(--stone)', status: 'live',
    needs: 'Python and NumPy basics',
    tagline: 'The ML coding round, one function at a time.',
    blurb: 'Implement the models interviewers ask you to write from scratch in NumPy: regressions, k-means, trees, backprop, attention, metrics and recommenders.',
    outline: [
      { title: 'The round', topics: ['How the ML coding round works', 'NumPy moves you need'] },
      { title: 'Classic models from scratch', topics: ['Linear regression with gradient descent', 'Logistic regression', 'k-nearest neighbours', 'k-means', 'A decision tree split', 'Naive Bayes'] },
      { title: 'Neural nets from scratch', topics: ['Softmax and cross-entropy', 'Backprop for a two-layer net', 'Self-attention in NumPy', 'Convolution by hand'] },
      { title: 'Metrics and data', topics: ['Metrics from scratch', 'ROC AUC from scratch', 'Splits and k-fold by hand'] },
      { title: 'Recommenders', topics: ['Item-item similarity', 'Matrix factorisation', 'Top-k with a heap'] },
    ],
  },
];

export const course = (key: string) => COURSES.find((c) => c.key === key)!;
