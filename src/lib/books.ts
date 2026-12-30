// "Recommended books" per course (shown on each live course home by src/components/Books.astro).
// Links are amazon.in searches for the exact title + author, so they never point at a dead or wrong
// listing. When AMAZON_AFFILIATE_TAG is set at build time (src/site.ts) the tag is added; otherwise
// the links are plain.
import { AMAZON_AFFILIATE_TAG } from '../site';

export interface Book { title: string; author: string; why: string }

const B = (title: string, author: string, why: string): Book => ({ title, author, why });
const geron = B('Hands-On Machine Learning with Scikit-Learn, Keras and TensorFlow', 'Aurélien Géron', 'The best all-round practical ML book.');
const geronTorch = B('Hands-On Machine Learning with Scikit-Learn and PyTorch', 'Aurélien Géron', 'The PyTorch edition of the classic.');
const ddia = B('Designing Data-Intensive Applications (2nd edition)', 'Martin Kleppmann', 'How real data systems work under the hood.');
const aiEng = B('AI Engineering', 'Chip Huyen', 'Building real products on top of LLMs.');
const llmEng = B("LLM Engineer's Handbook", 'Paul Iusztin and Maxime Labonne', 'An LLM app taken all the way to production.');
const handsLlm = B('Hands-On Large Language Models', 'Jay Alammar and Maarten Grootendorst', 'Visual, code-first tour of how LLMs work.');
const dmls = B('Designing Machine Learning Systems', 'Chip Huyen', 'ML in production: data, deployment, monitoring.');
const fde = B('Fundamentals of Data Engineering', 'Joe Reis and Matt Housley', 'The data engineering lifecycle, end to end.');
const stats = B('Practical Statistics for Data Scientists', 'Peter Bruce, Andrew Bruce and Peter Gedeck', 'The statistics that data work really uses.');
const dlp = B('Deep Learning with Python (3rd edition)', 'François Chollet', 'Deep learning explained by the creator of Keras.');
const nlpT = B('Natural Language Processing with Transformers', 'Lewis Tunstall, Leandro von Werra and Thomas Wolf', 'Hugging Face Transformers from its own authors.');
const langchain = B('Learning LangChain', 'Mayo Oshin and Nuno Campos', 'LangChain and LangGraph apps, step by step.');
const agents = B('Building Applications with AI Agents', 'Michael Albada', 'Designing, evaluating and shipping agents.');
const pda = B('Python for Data Analysis (3rd edition)', 'Wes McKinney', 'pandas explained by the person who wrote it.');
const ctci = B('Cracking the Coding Interview', 'Gayle Laakmann McDowell', 'The classic coding interview prep book.');

export const BOOKS: Record<string, Book[]> = {
  python: [
    B('Python Crash Course (3rd edition)', 'Eric Matthes', 'A friendly first book for complete beginners.'),
    B('Fluent Python (2nd edition)', 'Luciano Ramalho', 'How Python really works, for interview depth.'),
    B('Effective Python (3rd edition)', 'Brett Slatkin', 'Short, practical rules for better Python.'),
  ],
  sql: [
    B('Learning SQL (3rd edition)', 'Alan Beaulieu', 'A clear first book on SQL.'),
    B('SQL Antipatterns', 'Bill Karwin', 'Common SQL mistakes and how to avoid them.'),
    B('SQL Performance Explained', 'Markus Winand', 'Indexes and query speed, made simple.'),
  ],
  'system-design': [
    ddia,
    B('System Design Interview: An Insider\'s Guide', 'Alex Xu', 'Classic interview designs, step by step.'),
    B('System Design Interview: An Insider\'s Guide, Volume 2', 'Alex Xu and Sahn Lam', 'More case studies for senior rounds.'),
  ],
  statistics: [
    stats,
    B('Naked Statistics', 'Charles Wheelan', 'Statistics intuition without the formulas.'),
    B('Trustworthy Online Controlled Experiments', 'Ron Kohavi, Diane Tang and Ya Xu', 'The A/B testing bible.'),
  ],
  'data-viz': [
    B('Storytelling with Data', 'Cole Nussbaumer Knaflic', 'Charts that make the point at a glance.'),
    B('Fundamentals of Data Visualization', 'Claus O. Wilke', 'Picking the right chart, with clear rules.'),
  ],
  'data-engineering': [
    fde, ddia,
    B('Hadoop: The Definitive Guide (4th edition)', 'Tom White', 'HDFS, MapReduce, YARN and the ecosystem.'),
    B('The Data Warehouse Toolkit (3rd edition)', 'Ralph Kimball and Margy Ross', 'Dimensional modeling, the original.'),
  ],
  'machine-learning': [
    geron, geronTorch,
    B('The Hundred-Page Machine Learning Book', 'Andriy Burkov', 'All of ML in a weekend read.'),
  ],
  'generative-ai': [handsLlm, aiEng, B('Build a Large Language Model (From Scratch)', 'Sebastian Raschka', 'Write a small GPT yourself, line by line.')],
  'ai-agents': [agents, aiEng, langchain],
  llmops: [llmEng, aiEng, dmls],
  mlops: [dmls, B('Machine Learning Engineering', 'Andriy Burkov', 'Taking models from notebook to production.'), llmEng],
  'ai-apps': [aiEng, llmEng, handsLlm],
  'scikit-learn': [geron, B('Introduction to Machine Learning with Python', 'Andreas C. Müller and Sarah Guido', 'scikit-learn by one of its core developers.')],
  pytorch: [geronTorch, B('Deep Learning with PyTorch', 'Eli Stevens, Luca Antiga and Thomas Viehmann', 'PyTorch from tensors to a real project.')],
  keras: [dlp, geron],
  'hugging-face': [nlpT, handsLlm],
  langgraph: [langchain, agents],
  pandas: [pda, B('Effective Pandas', 'Matt Harrison', 'Clean, fast, chained pandas code.')],
  pyspark: [
    B('Learning Spark (2nd edition)', 'Jules Damji, Brooke Wenig, Tathagata Das and Denny Lee', 'The friendly Spark starting point.'),
    B('High Performance Spark (2nd edition)', 'Holden Karau, Rachel Warren and Anya Bida', 'Making Spark jobs fast and cheap.'),
  ],
  nlp: [nlpT, B('Speech and Language Processing', 'Dan Jurafsky and James H. Martin', 'The standard NLP textbook.')],
  'llm-frameworks': [langchain, llmEng, aiEng],
  'business-analyst': [
    B('Business Analysis (4th edition)', 'Debra Paul and James Cadle', 'The all-round BA handbook: strategy, stakeholders, processes, requirements.'),
    B('Software Requirements (3rd edition)', 'Karl Wiegers and Joy Beatty', 'The classic on eliciting and writing requirements.'),
    B('A Guide to the Business Analysis Body of Knowledge (BABOK Guide v3)', 'IIBA', 'The standard behind the ECBA, CCBA and CBAP certifications.'),
    B('Lean Analytics', 'Alistair Croll and Benjamin Yoskovitz', 'Picking the metrics that matter for each business and stage.'),
    B('Data Analysis and Decision Making', 'S. Christian Albright and Wayne L. Winston', 'Excel-based statistics, forecasting, optimization and simulation.'),
  ],
  fde: [
    B('The Mom Test', 'Rob Fitzpatrick', 'How to ask questions so that customers tell you the truth.'),
    B('The Trusted Advisor', 'David Maister, Charles Green and Robert Galford', 'How trust with clients is built, and lost.'),
    B('Working Effectively with Legacy Code', 'Michael Feathers', 'Changing old systems safely when there are no tests.'),
    aiEng,
  ],
  'problem-framing': [
    B('Storytelling with Data', 'Cole Nussbaumer Knaflic', 'Communicating results so people act.'),
    B('Data Science for Business', 'Foster Provost and Tom Fawcett', 'Turning business problems into data problems.'),
  ],
  'responsible-ai': [
    B('Weapons of Math Destruction', "Cathy O'Neil", 'How careless models cause real harm.'),
    B('The Alignment Problem', 'Brian Christian', 'Why getting AI to do what we mean is hard.'),
    aiEng,
  ],
  'dev-tools': [
    B('The Pragmatic Programmer (20th anniversary edition)', 'David Thomas and Andrew Hunt', 'Habits of effective developers.'),
    B('Pro Git (2nd edition)', 'Scott Chacon and Ben Straub', 'Git, from basics to internals.'),
  ],
  github: [
    B('Learning GitHub Actions', 'Brent Laster', 'Workflows, runners, security and reusable actions in depth.'),
    B('Pro Git (2nd edition)', 'Scott Chacon and Ben Straub', 'Git itself, from basics to internals.'),
    B('Professional Git', 'Brent Laster', 'Git for daily team work, with labs.'),
  ],
  api: [
    B('The Design of Web APIs (2nd edition)', 'Arnaud Lauret', 'Designing APIs that people enjoy using.'),
    B('API Design Patterns', 'JJ Geewax', 'Proven answers for pagination, long-running work, idempotency and more.'),
  ],
  aws: [
    B('AWS Certified Solutions Architect Study Guide (4th edition)', 'Ben Piper and David Clinton', 'Covers the SAA-C03 exam topic by topic, with practice questions.'),
    B('Amazon Web Services in Action (3rd edition)', 'Andreas Wittig and Michael Wittig', 'Hands-on projects with the core services.'),
  ],
  gcp: [
    B('Google Cloud Certified Associate Cloud Engineer Study Guide (2nd edition)', 'Dan Sullivan', 'The exam topics with practice questions; check product names online.'),
    B('Data Science on the Google Cloud Platform (2nd edition)', 'Valliappa Lakshmanan', 'Real pipelines with BigQuery, Pub/Sub and Dataflow.'),
  ],
  dsa: [ctci, B('Grokking Algorithms (2nd edition)', 'Aditya Bhargava', 'Algorithms with pictures, very beginner-friendly.')],
  'ml-coding': [
    B('Data Science from Scratch (2nd edition)', 'Joel Grus', 'Classic ML algorithms coded in plain Python.'),
    geron, ctci,
  ],
};

export const bookUrl = (b: Book) =>
  'https://www.amazon.in/s?' + new URLSearchParams({ k: `${b.title} ${b.author}`, i: 'stripbooks', ...(AMAZON_AFFILIATE_TAG ? { tag: AMAZON_AFFILIATE_TAG } : {}) });
