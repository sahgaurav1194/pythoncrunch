"""Build the practice exercises (in-browser SQL and Python editors with answer checking).

  python3 -I scripts/practice.py            # write src/generated/practice/*.json from recordings
  python3 -I scripts/practice.py --check    # fail if an output or recording is stale
  venv/bin/python -I scripts/practice.py --record   # run every changed Python solution, record expected values

Input: content/practice/*.txt, blocks of

  === iq <role-slug>-<n>      (an interview question, e.g. iq data-analyst-30)
  === python <lesson-slug>    (a Papa Python lesson)
  === sql <lesson-slug>       (a Papa SQL lesson)
  === <course> <lesson-slug>  (a lesson of a code course, e.g. `=== pandas boolean-masks`, `=== dsa two-pointers`;
                               written to src/generated/practice/lessons.json as { course: { slug: exercise } })
  title: Short name
  level: Easy | Medium | Hard
  prompt: The task, Markdown-ish (`code` only). May run over several lines.
  starter: | solution:        (blocks: the lines that follow, up to the next key)
  tests:                      (Python) one expression per line, or statements ending in an expression
                              (`a = A(); a.f(); a.x`; write ⏎ for a line break inside one test);
                              `stdout` checks the printed output.
                              Expected values come from running the solution (recorded with --record).
  setup:                      (SQL) CREATE/INSERT block, or `@<sql-lesson-slug>` to reuse that lesson's tables
                              (a Papa SQL lesson's exercise uses its own lesson's tables by default).
  check:                      (SQL, optional) a query run after the learner's SQL (for INSERT/UPDATE tasks).
  order: any                  (SQL, optional) compare rows in any order (default: in order when the solution has ORDER BY).
  hint: One hint per line (repeat the key).

Python solutions may import numpy, pandas and scikit-learn (Pyodide loads them in the browser);
recording needs those installed. SQL runs in sqlite3 here and sql.js (SQLite WASM) in the browser.
The build checks that the solution passes and that the starter code does not.
"""
import hashlib, html, json, re, sqlite3, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "practice"
RUNS = ROOT / "content" / "_runs" / "practice.json"
OUT = ROOT / "src" / "generated" / "practice"
KEYS = "title level prompt starter solution tests setup check order hint".split()
KEY_RE = re.compile(r"^(" + "|".join(KEYS) + r"):(?: (.*))?$")
LEVELS = {"Easy", "Medium", "Hard"}

harness = {}
exec(compile((ROOT / "public" / "practice" / "harness.py").read_text(), "harness.py", "exec"), harness)


def inline(s):
    out = []
    for p in re.split(r"(`[^`]+`)", s):
        out.append("<code>" + html.escape(p[1:-1]) + "</code>" if p.startswith("`") and p.endswith("`") and len(p) > 1 else html.escape(p))
    return "".join(out)


def parse(path):
    items = []
    for chunk in re.split(r"^=== ", path.read_text(), flags=re.M)[1:]:
        head, _, body = chunk.partition("\n")
        scope, _, target = head.strip().partition(" ")
        ex = {"scope": scope, "target": target.strip(), "hint": [], "file": path.name}
        key = None
        for ln in body.rstrip("\n").split("\n"):
            m = KEY_RE.match(ln)
            if m:
                key, rest = m.group(1), m.group(2) or ""
                if key == "hint":
                    ex["hint"].append(rest)
                else:
                    ex[key] = rest
            elif key in ("starter", "solution", "tests", "setup", "check"):
                ex[key] = (ex[key] + "\n" + ln) if ex[key] else ln
            elif key == "prompt":
                ex[key] = (ex[key] + "\n" + ln).strip()
            elif ln.strip():
                raise SystemExit(f"{path.name} {head}: stray line {ln!r}")
        for k in ("starter", "solution", "tests", "setup", "check"):
            if k in ex:
                ex[k] = ex[k].strip("\n")
        items.append(ex)
    return items


# ---------- SQL ----------

def statements(sql):
    out, buf = [], ""
    for ln in sql.split("\n"):
        buf += ln + "\n"
        if sqlite3.complete_statement(buf):
            out.append(buf.strip()); buf = ""
    if buf.strip():
        out.append(buf.strip())
    return out


def run_sql(setup, sql, check=None):
    db = sqlite3.connect(":memory:")
    db.executescript(setup)
    last = None
    for st in statements(sql):
        cur = db.execute(st)
        if cur.description:
            last = ([d[0] for d in cur.description], [list(r) for r in cur.fetchall()])
    if check:
        cur = db.execute(check)
        last = ([d[0] for d in cur.description], [list(r) for r in cur.fetchall()])
    return db, last


def tables(setup):
    db = sqlite3.connect(":memory:")
    db.executescript(setup)
    out = []
    for (name,) in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_%' ESCAPE '\\' ORDER BY rowid"):
        cur = db.execute(f'SELECT * FROM "{name}"')
        rows = [list(r) for r in cur.fetchall()]
        out.append({"name": name, "cols": [d[0] for d in cur.description], "rows": rows[:12], "more": max(0, len(rows) - 12)})
    return out


def norm_cell(v):
    if isinstance(v, float):
        v = round(v, 6)
        return int(v) if v.is_integer() else v
    return v


def same_rows(a, b, ordered):
    a = [[norm_cell(c) for c in r] for r in a]
    b = [[norm_cell(c) for c in r] for r in b]
    if not ordered:
        a, b = sorted(map(json.dumps, a)), sorted(map(json.dumps, b))
    return a == b


def outer_order_by(sql):
    # crude: an ORDER BY outside parentheses in the last statement
    s, depth, flat = statements(sql)[-1], 0, []
    for ch in s:
        depth += ch == "("; depth -= ch == ")"
        flat.append(ch if depth == 0 else " ")
    return re.search(r"\border\s+by\b", "".join(flat), re.I) is not None


def build_sql(ex, errors, sql_lessons):
    setup = ex.get("setup") or ("@" + ex["target"] if ex["scope"] == "sql" else "")
    if setup.startswith("@"):
        slug = setup[1:].strip()
        if slug not in sql_lessons:
            errors.append(f"{ex['id']}: no SQL lesson {slug} for setup"); return None
        setup = sql_lessons[slug]
    try:
        _, want = run_sql(setup, ex["solution"], ex.get("check"))
    except sqlite3.Error as e:
        errors.append(f"{ex['id']}: solution fails: {e}"); return None
    if want is None:
        errors.append(f"{ex['id']}: solution returns no rows (add a check query)"); return None
    ordered = ex.get("order") != "any" and (outer_order_by(ex["solution"]) if not ex.get("check") else True)
    try:
        _, got = run_sql(setup, ex.get("starter", ""), ex.get("check"))
        if got and len(got[0]) == len(want[0]) and same_rows(got[1], want[1], ordered):
            errors.append(f"{ex['id']}: starter already passes")
    except sqlite3.Error:
        pass
    return {"setup": setup, "check": ex.get("check"), "ordered": ordered,
            "expected": {"cols": want[0], "rows": want[1]}, "tables": tables(setup)}


# ---------- Python ----------

def code_hash(ex):
    return hashlib.sha256(json.dumps([ex.get("solution"), ex.get("starter"), ex.get("tests")]).encode()).hexdigest()[:16]


class _Slow(Exception):
    pass


def timed(seconds, fn, *args):
    """Run fn(*args), raising _Slow after `seconds` (a learner-style starter can be exponential)."""
    import signal
    def stop(*_):
        raise _Slow()
    old = signal.signal(signal.SIGALRM, stop)
    signal.setitimer(signal.ITIMER_REAL, seconds)
    try:
        return fn(*args)
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, old)


def test_lines(ex):
    return [t.replace("⏎", "\n") for t in ex.get("tests", "").split("\n") if t.strip()]


def record_python(ex, errors):
    tests = test_lines(ex)
    if not tests:
        errors.append(f"{ex['id']}: no tests"); return None
    res = harness["run"](ex["solution"], [{"expr": t, "expect": None} for t in tests])
    if res["error"]:
        errors.append(f"{ex['id']}: solution raises:\n{res['error']}"); return None
    expects = []
    for t in res["tests"]:
        if "value" not in t:
            errors.append(f"{ex['id']}: test {t['expr']!r} raises: {t['got']}"); return None
        r = repr(t["value"])
        try:
            import ast
            assert harness["_same"](ast.literal_eval(r), t["value"])
        except Exception:
            errors.append(f"{ex['id']}: test {t['expr']!r} gives a value that can't be stored: {r[:80]}"); return None
        expects.append(r)
    again = harness["run"](ex["solution"], [{"expr": t, "expect": e} for t, e in zip(tests, expects)])
    if not all(t["ok"] for t in again["tests"]):
        errors.append(f"{ex['id']}: solution is not deterministic"); return None
    try:
        start = timed(3, harness["run"], ex.get("starter", ""), [{"expr": t, "expect": e} for t, e in zip(tests, expects)])
    except _Slow:
        start = {"error": "too slow", "tests": []}
    if not start["error"] and all(t["ok"] for t in start["tests"]):
        errors.append(f"{ex['id']}: starter already passes"); return None
    return {"hash": code_hash(ex), "expect": expects}


def main():
    record, check = "--record" in sys.argv, "--check" in sys.argv
    sql_lessons = {p.stem: json.loads(p.read_text()).get("setup", "") for p in (ROOT / "content" / "sql").glob("*.json")}
    py_lessons = {l["slug"] for l in json.loads((ROOT / "src" / "generated" / "index.json").read_text())}
    iq_ids = {q["id"] for r in json.loads((ROOT / "src" / "generated" / "interview" / "all.json").read_text()) for q in r["questions"]}
    runs = json.loads(RUNS.read_text()) if RUNS.exists() else {}
    errors, seen = [], set()
    out = {"iq": {}, "python": {}, "sql": {}, "lessons": {}}
    course_lessons = {d.name: {p.stem for p in d.glob("*.json")} for d in (ROOT / "content").iterdir()
                      if d.is_dir() and not d.name.startswith("_") and d.name not in ("practice", "games", "sql")}
    for path in sorted(SRC.glob("*.txt")):
        for ex in parse(path):
            scope, target = ex["scope"], ex["target"]
            ex["id"] = f"{scope}:{target}"
            if ex["id"] in seen:
                errors.append(f"{ex['id']}: duplicate"); continue
            seen.add(ex["id"])
            if scope not in out and scope not in course_lessons:
                errors.append(f"{ex['id']}: scope must be iq, python, sql or a course"); continue
            if scope in course_lessons and target not in course_lessons[scope]:
                errors.append(f"{ex['id']}: no {scope} lesson {target}"); continue
            if scope == "iq" and target not in iq_ids:
                errors.append(f"{ex['id']}: no interview question {target}"); continue
            if scope == "python" and target not in py_lessons:
                errors.append(f"{ex['id']}: no Python lesson {target}"); continue
            if scope == "sql" and target not in sql_lessons:
                errors.append(f"{ex['id']}: no SQL lesson {target}"); continue
            missing = [k for k in ("title", "level", "prompt", "solution") if not ex.get(k)]
            if missing or ex["level"] not in LEVELS:
                errors.append(f"{ex['id']}: needs {missing or 'level Easy/Medium/Hard'}"); continue
            lang = "sql" if ("setup" in ex or scope == "sql") else "python"
            item = {"id": ex["id"], "lang": lang, "title": ex["title"], "level": ex["level"], "prompt": inline(ex["prompt"]),
                    "starter": ex.get("starter", ""), "solution": ex["solution"], "hints": [inline(h) for h in ex["hint"]]}
            if lang == "sql":
                extra = build_sql(ex, errors, sql_lessons)
            else:
                rec = runs.get(ex["id"])
                if record and (not rec or rec["hash"] != code_hash(ex)):
                    rec = record_python(ex, errors)  # adds its own error on failure
                    if not rec:
                        continue
                    runs[ex["id"]] = rec
                if not rec or rec["hash"] != code_hash(ex):
                    errors.append(f"{ex['id']}: recording missing or stale (run scripts/practice.py --record in the venv)")
                    continue
                tests = test_lines(ex)
                extra = {"tests": [{"expr": t, "expect": e} for t, e in zip(tests, rec["expect"])]}
            if extra:
                item.update(extra)
                if scope in out:
                    out[scope][target] = item
                else:
                    out["lessons"].setdefault(scope, {})[target] = item
    if record:
        runs = {k: v for k, v in runs.items() if k in seen}
        RUNS.parent.mkdir(parents=True, exist_ok=True)
        RUNS.write_text(json.dumps(runs, indent=1, sort_keys=True) + "\n")
    if errors:
        print("\n".join(errors), file=sys.stderr); sys.exit(1)
    texts = {k: json.dumps(v, indent=1, ensure_ascii=False, sort_keys=True) + "\n" for k, v in out.items()}
    count = lambda k, v: sum(len(x) for x in v.values()) if k == "lessons" else len(v)
    n = sum(count(k, v) for k, v in out.items())
    if check:
        stale = [k for k, t in texts.items() if not (OUT / f"{k}.json").exists() or (OUT / f"{k}.json").read_text() != t]
        if stale:
            print(f"Stale src/generated/practice/{stale} (run `npm run trace`)", file=sys.stderr); sys.exit(1)
        print(f"Checked {n} practice exercises"); return
    OUT.mkdir(parents=True, exist_ok=True)
    for k, t in texts.items():
        (OUT / f"{k}.json").write_text(t)
    print(f"Wrote {n} practice exercises ({', '.join(f'{k} {count(k, v)}' for k, v in out.items())})")


if __name__ == "__main__":
    main()
