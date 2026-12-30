"""Build the Interview Questions pages' data.

  python3 -I scripts/interview.py           # write src/generated/interview/all.json
  python3 -I scripts/interview.py --check   # fail if it is stale or a lesson link is broken

Input: content/interview/questions.json (questions, level, round, hint and the source
codes each topic was seen in, from the role-wise PDF) and content/interview/<role>.txt
(our own model answers: "=== n" blocks in questions.json order, "@ slug" or
"@ course/slug" links a Papa lesson) and content/interview/<role>.quiz.txt (a multiple-choice
check per question: "=== n", "? quiz question", "* correct option" then three "- distractor"
lines; the correct option's A-D position is spread evenly and deterministically at build time). Answers use a tiny Markdown subset: paragraphs,
- and 1. lists, `code`, ``` fences and | tables.
"""
import html, json, random, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "interview"
OUT = ROOT / "src" / "generated" / "interview" / "all.json"
GEN = ROOT / "src" / "generated"

ROLES = [
    ("python", "python-developer", "Python Developer", "python",
     "Core language, data model, functions, OOP, memory and concurrency questions.",
     [("DV", "Devinterview-io / python-interview-questions", "https://github.com/Devinterview-io/python-interview-questions"),
      ("LZ", "learning-zone / python-basics", "https://github.com/learning-zone/python-basics"),
      ("IB", "Peng Shao / Inside the Machine Learning Interview (book)", "https://leanpub.com/insidethemachinelearninginterview")]),
    ("sql", "data-analyst", "Data Analyst", "sql",
     "SQL from joins and GROUP BY to window functions, indexes and transactions.",
     [("DV", "Devinterview-io / sql-interview-questions", "https://github.com/Devinterview-io/sql-interview-questions"),
      ("LZ", "learning-zone / sql-basics", "https://github.com/learning-zone/sql-basics"),
      ("BA", "bregman-arie / devops-exercises (databases)", "https://github.com/bregman-arie/devops-exercises/tree/master/topics/databases")]),
    ("ds", "data-scientist", "Data Scientist", "statistics",
     "Statistics, A/B tests, causal inference, regression and data visualization.",
     [("PS", "Bruce, Bruce & Gedeck / Practical Statistics for Data Scientists, 2nd ed. (book)", "https://www.oreilly.com/library/view/practical-statistics-for/9781492072935/"),
      ("IB", "Peng Shao / Inside the Machine Learning Interview (book)", "https://leanpub.com/insidethemachinelearninginterview")]),
    ("de", "data-engineer", "Data Engineer", "data-engineering",
     "Pipelines, warehousing and modelling, Kafka and streaming, lakes and table formats, NoSQL and data quality.",
     [("FD", "Reis & Housley / Fundamentals of Data Engineering (book)", "https://www.oreilly.com/library/view/fundamentals-of-data/9781098108298/")]),
    ("sd", "backend-engineer", "Backend Engineer", "system-design",
     "System design: scaling, caching, databases, queues and classic design problems.",
     [("SP", "donnemartin / system-design-primer", "https://github.com/donnemartin/system-design-primer"),
      ("CC", "checkcheckzz / system-design-interview", "https://github.com/checkcheckzz/system-design-interview"),
      ("BA", "bregman-arie / devops-exercises (databases)", "https://github.com/bregman-arie/devops-exercises/tree/master/topics/databases")]),
    ("ml", "machine-learning-engineer", "Machine Learning Engineer", "machine-learning",
     "Models, metrics, training, deep learning basics and ML system design.",
     [("AE", "andrewekhalel / MLQuestions", "https://github.com/andrewekhalel/MLQuestions"),
      ("AG", "alexeygrigorev / data-science-interviews (theory)", "https://github.com/alexeygrigorev/data-science-interviews"),
      ("IB", "Peng Shao / Inside the Machine Learning Interview (book)", "https://leanpub.com/insidethemachinelearninginterview")]),
    ("genai", "gen-ai-engineer", "Gen AI Engineer", "generative-ai",
     "LLMs, Transformers, prompting, RAG, agents, fine-tuning and LLM app design.",
     [("AS", "amitshekhariitbhu / ai-engineering-interview-questions", "https://github.com/amitshekhariitbhu/ai-engineering-interview-questions"),
      ("KK", "KalyanKS-NLP / LLM-Interview-Questions-and-Answers-Hub", "https://github.com/KalyanKS-NLP/LLM-Interview-Questions-and-Answers-Hub"),
      ("MG", "llmgenai / LLMInterviewQuestions", "https://github.com/llmgenai/LLMInterviewQuestions"),
      ("DI", "Devinterview-io / llms-interview-questions", "https://github.com/Devinterview-io/llms-interview-questions"),
      ("OB", "ombharatiya / AI-Engineer-Interview-Questions", "https://github.com/ombharatiya/AI-Engineer-Interview-Questions")]),
    ("aml", "applied-ml-engineer", "Applied ML Engineer", "pytorch",
     "Hands-on PyTorch, Keras, scikit-learn and Hugging Face, plus the from-scratch ML coding round.",
     [("IB", "Peng Shao / Inside the Machine Learning Interview (book)", "https://leanpub.com/insidethemachinelearninginterview")]),
    ("agentic", "agentic-ai-engineer", "Agentic AI Engineer", "ai-agents",
     "Agents and workflows, LangGraph, MCP and OAuth, Pydantic, evals, guardrails and LLM serving.",
     [("HU", "Chip Huyen / AI Engineering (book)", "https://www.oreilly.com/library/view/ai-engineering/9781098166298/"),
      ("LH", "Iusztin & Labonne / LLM Engineer's Handbook (book)", "https://www.packtpub.com/product/llm-engineers-handbook/9781836200079"),
      ("LC", "Oshin & Campos / Learning LangChain (book)", "https://www.oreilly.com/library/view/learning-langchain/9781098167271/")]),
    ("mlops", "mlops-engineer", "MLOps Engineer", "mlops",
     "Containers, Kubernetes, MLflow, CI/CD, monitoring and drift, cloud ML, Spark and Kafka.",
     [("LH", "Iusztin & Labonne / LLM Engineer's Handbook (book)", "https://www.packtpub.com/product/llm-engineers-handbook/9781836200079"),
      ("HU", "Chip Huyen / AI Engineering (book)", "https://www.oreilly.com/library/view/ai-engineering/9781098166298/")]),
    ("dsa", "coding-interview", "Coding Interview (DSA)", "dsa",
     "Arrays, hashing, two pointers, trees, graphs, heaps, dynamic programming and backtracking.",
     []),
    ("ba", "business-analyst", "Business Analyst", "business-analyst",
     "Requirements and user stories, stakeholders, process maps, KPIs and metric cases, Excel, Power BI and DAX, and decision analysis.",
     [("BB", "IIBA / A Guide to the Business Analysis Body of Knowledge (BABOK)", "https://www.iiba.org/career-resources/a-business-analysis-professionals-foundation-for-success/babok/"),
      ("SR", "Wiegers & Beatty / Software Requirements, 3rd ed. (book)", "https://www.microsoftpressstore.com/store/software-requirements-9780735679665"),
      ("LA", "Croll & Yoskovitz / Lean Analytics (book)", "https://www.oreilly.com/library/view/lean-analytics/9781449335687/")]),
    ("cloud", "cloud-engineer", "Cloud Engineer", "aws",
     "AWS and Google Cloud: IAM, networks, compute, storage and databases, events, cost, recovery and design cases.",
     []),
    ("api", "api-developer", "API Developer", "api",
     "HTTP, REST design, tokens and OAuth, retries and idempotency, GraphQL, gRPC, webhooks, testing and CI/CD.",
     []),
    ("fde", "forward-deployed-engineer", "Forward Deployed Engineer", "fde",
     "Discovery, decomposition cases, messy data, customer integrations and deployments, AI evals and agents, pilots and customer role-plays.",
     []),
    ("pf", "behavioral-and-product", "Problem Framing & Behavioral", "problem-framing",
     "Framing business problems, communication, STAR stories, responsible AI governance and engineering craft.",
     []),
]
LEVEL = {"E": "Easy", "M": "Medium", "H": "Hard"}
ROUND = {"S": "Screening", "T": "Technical", "C": "Coding", "D": "Design"}


def lessons(course):
    p = GEN / "index.json" if course == "python" else GEN / course / "index.json"
    return {l["slug"]: l["title"] for l in json.loads(p.read_text())}


def inline(s):
    out, parts = [], re.split(r"(`[^`]+`)", s)
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) > 1:
            out.append("<code>" + html.escape(p[1:-1]) + "</code>")
        else:
            out.append(html.escape(p))
    return "".join(out)


def render(md):
    lines, out, i = md.split("\n"), [], 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1
        elif ln.startswith("```"):
            lang, j = ln[3:].strip(), i + 1
            while not lines[j].startswith("```"):
                j += 1
            code = html.escape("\n".join(lines[i + 1:j]))
            out.append(f'<pre class="iq-code" data-lang="{lang}"><code>{code}</code></pre>')
            i = j + 1
        elif ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r"-+", c) for c in cells):
                    rows.append(cells)
                i += 1
            head, body = rows[0], rows[1:]
            t = "<tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr>"
            t += "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body)
            out.append(f'<table class="iq-table">{t}</table>')
        elif re.match(r"(- |\d+\. )", ln):
            tag = "ul" if ln.startswith("- ") else "ol"
            items = []
            while i < len(lines) and re.match(r"(- |\d+\. )", lines[i]):
                items.append("<li>" + inline(re.sub(r"^(- |\d+\. )", "", lines[i])) + "</li>")
                i += 1
            out.append(f"<{tag}>{''.join(items)}</{tag}>")
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(r"(```|\||- |\d+\. )", lines[i]):
                para.append(lines[i]); i += 1
            out.append("<p>" + inline(" ".join(para)) + "</p>")
    return "".join(out)


def parse_answers(path):
    blocks = {}
    for chunk in re.split(r"^=== ", path.read_text(), flags=re.M)[1:]:
        head, _, body = chunk.partition("\n")
        link = None
        m = re.search(r"^@ (\S+)\s*$", body, re.M)
        if m:
            link, body = m.group(1), body[:m.start()] + body[m.end():]
        blocks[int(head)] = (body.strip(), link)
    return blocks


def parse_quiz(path):
    blocks = {}
    for chunk in re.split(r"^=== ", path.read_text(), flags=re.M)[1:]:
        head, _, body = chunk.partition("\n")
        stem, right, wrong = None, [], []
        for ln in body.strip().split("\n"):
            tag, text = ln[:2], ln[2:].strip()
            if tag == "? ": stem = text
            elif tag == "* ": right.append(text)
            elif tag == "- ": wrong.append(text)
            elif ln.strip(): raise SystemExit(f"{path.name} #{head}: bad line {ln!r}")
        blocks[int(head)] = (stem, right, wrong)
    return blocks


def build():
    data = json.loads((SRC / "questions.json").read_text())
    errors, roles = [], []
    cache = {}
    for key, slug, name, course, blurb, sources in ROLES:
        ans = parse_answers(SRC / f"{key}.txt")
        quiz = parse_quiz(SRC / f"{key}.quiz.txt")
        qs = data[key]
        if sorted(quiz) != list(range(1, len(qs) + 1)):
            errors.append(f"{key}: quiz {sorted(set(range(1, len(qs) + 1)) ^ set(quiz))} missing or extra")
        # Correct-answer positions: each of A-D used equally often, in a fixed shuffled order.
        slots = [i % 4 for i in range(len(qs))]
        random.Random("iq-" + key).shuffle(slots)
        if sorted(ans) != list(range(1, len(qs) + 1)):
            errors.append(f"{key}: answers {sorted(set(range(1, len(qs) + 1)) ^ set(ans))} missing or extra")
        items = []
        for n, q in enumerate(qs, 1):
            body, link = ans.get(n, ("", None))
            lesson = None
            if link:
                c, s = link.split("/") if "/" in link else (course, link)
                titles = cache.setdefault(c, lessons(c))
                if s not in titles:
                    errors.append(f"{key} #{n}: no lesson {c}/{s}")
                else:
                    lesson = {"href": f"/{c}/{s}/", "title": titles[s]}
            stem, right, wrong = quiz.get(n, (None, [], []))
            mc = None
            if len(right) != 1 or len(wrong) != 3:
                errors.append(f"{key} #{n}: quiz needs 1 correct and 3 wrong options")
            elif max(map(len, right + wrong)) > 110 or len(set(right + wrong)) < 4:
                errors.append(f"{key} #{n}: quiz options must be distinct and at most 110 chars")
            else:
                opts = wrong[:]
                opts.insert(slots[n - 1], right[0])
                mc = {"q": inline(stem or q["q"]), "options": [inline(o) for o in opts], "correct": slots[n - 1]}
            items.append({"id": f"{slug}-{n}", "q": q["q"], "level": LEVEL[q["d"]], "round": ROUND[q["r"]],
                          "hint": q["hint"], "seen": q["src"], "answer": render(body), "lesson": lesson, "quiz": mc})
        roles.append({"key": key, "slug": slug, "name": name, "course": course, "blurb": blurb,
                      "sources": [{"code": c, "name": n_, "url": u} for c, n_, u in sources], "questions": items})
    return roles, errors


def main():
    roles, errors = build()
    text = json.dumps(roles, indent=1, ensure_ascii=False) + "\n"
    if errors:
        print("\n".join(errors), file=sys.stderr); sys.exit(1)
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            print("Stale src/generated/interview/all.json (run `npm run trace`)", file=sys.stderr); sys.exit(1)
        print(f"Checked {sum(len(r['questions']) for r in roles)} interview questions"); return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text)
    print(f"Wrote {sum(len(r['questions']) for r in roles)} interview questions")


if __name__ == "__main__":
    main()
