"""Build the non-Python Papa courses: content/<course>/<slug>.json -> src/generated/<course>/.

Usage (from repo root):
  python3 -I scripts/courses.py           # regenerate src/generated/<course>/*.json
  python3 -I scripts/courses.py --check   # validate, fail if generated files are stale

Two lesson kinds (see schema/sql-lesson.schema.json and schema/diagram-lesson.schema.json):
  sql      SQL. Every step's SQL really runs in an in-memory SQLite database. Frames hold
           the tables after each statement and each result set, plus optional clause-by-clause
           "stages" (extra queries that show the rows at each clause).
  diagram  System Design, Machine Learning, Generative AI. Each step is a scene of
           elements (boxes, edges, chips, bars, plots, grids) and frames that patch it.
  code     Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding. Each step's Python code is
           split into frames at `to` lines. The printed output and variable summaries come from
           content/_runs/<course>/<slug>.json, recorded by scripts/run_code.py (which needs the ML
           libraries); here we only check the recording matches the code, so no ML library is needed.
"""
import hashlib
import importlib.util
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUT = ROOT / "src" / "generated"
_lv = importlib.util.spec_from_file_location("levels", ROOT / "scripts" / "levels.py")
levels = importlib.util.module_from_spec(_lv)
_lv.loader.exec_module(levels)
KINDS = {"sql": "sql", "system-design": "diagram", "machine-learning": "diagram", "generative-ai": "diagram",
         "scikit-learn": "code", "pytorch": "code", "keras": "code", "hugging-face": "code", "ml-coding": "code",
         "ai-agents": "diagram", "llmops": "diagram", "mlops": "diagram",
         "langgraph": "code", "pandas": "code", "pyspark": "code", "dsa": "code",
         "statistics": "code", "data-viz": "code", "nlp": "code", "ai-apps": "code", "llm-frameworks": "code",
         "data-engineering": "diagram", "business-analyst": "diagram", "problem-framing": "diagram", "responsible-ai": "diagram", "dev-tools": "diagram",
         "github": "diagram", "api": "diagram", "aws": "diagram", "gcp": "diagram", "fde": "diagram"}
RUNS = CONTENT / "_runs"
MAX_CODE_LINES = 14
MAX_LINES = 12
MAX_ROWS = 40
MAX_FRAMES = 14
EL_TYPES = {"box", "edge", "chip", "text", "bars", "plot", "grid"}


def common_errors(lesson, path):
    errs = []
    def need(cond, msg):
        if not cond:
            errs.append(f"{path.parent.name}/{path.name}: {msg}")
    for key in ("slug", "part", "order", "title", "summary", "minutes", "steps"):
        need(key in lesson, f"missing '{key}'")
    if errs:
        return errs, need
    need(lesson["slug"] == path.stem, "slug must match file name")
    need(len(lesson["title"]) <= 60, "title > 60 chars")
    need(len(lesson["summary"]) <= 200, "summary > 200 chars")
    need(3 <= len(lesson["steps"]) <= 10, "needs 3-10 steps")
    for i, s in enumerate(lesson["steps"], 1):
        for key in ("title", "explain", "takeaway", "interview"):
            need(key in s, f"step {i}: missing '{key}'")
        need(set(s.get("explain", {})) == {"beginner", "interview"}, f"step {i}: explain needs beginner + interview")
        need(len(s.get("takeaway", "")) <= 160, f"step {i}: takeaway > 160 chars")
        need(set(s.get("interview", {})) == {"q", "a"}, f"step {i}: interview needs q + a")
    return errs, need


# ---------- SQL ----------

def split_statements(sql):
    """Split SQL into (statement, first_line, last_line) using sqlite3.complete_statement."""
    out, buf, start = [], [], None
    for n, line in enumerate(sql.split("\n"), 1):
        if not buf and not line.strip():
            continue
        if start is None:
            start = n
        buf.append(line)
        text = "\n".join(buf)
        if sqlite3.complete_statement(text):
            out.append((text.strip(), start, n))
            buf, start = [], None
    if buf and "\n".join(buf).strip():
        out.append(("\n".join(buf).strip(), start, start + len(buf) - 1))
    return out


def cell(v):
    if v is None:
        return None
    if isinstance(v, float):
        return round(v, 4)
    if isinstance(v, bytes):
        return v.hex()
    return v


def tables(db, only=None):
    names = [r[0] for r in db.execute(
        "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")]
    out = []
    for t in names:
        if only is not None and t not in only:
            continue
        cur = db.execute(f'SELECT * FROM "{t}"')
        cols = [d[0] for d in cur.description]
        rows = [[cell(v) for v in r] for r in cur.fetchall()]
        out.append({"name": t, "cols": cols, "rows": rows[:MAX_ROWS]})
    return out


def run_query(db, sql):
    cur = db.execute(sql)
    if cur.description is None:
        return None
    cols = [d[0] for d in cur.description]
    rows = [[cell(v) for v in r] for r in cur.fetchall()]
    if sql.lstrip().upper().startswith("EXPLAIN QUERY PLAN"):
        # keep only the human-readable detail column (ids differ between SQLite versions)
        cols, rows = ["plan"], [[r[-1]] for r in rows]
    return {"cols": cols, "rows": rows[:MAX_ROWS], "total": len(rows)}


def build_sql_step(lesson, step, need, i):
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("PRAGMA foreign_keys = ON")
    try:
        db.executescript(lesson.get("setup", "") + "\n" + step.get("setup", ""))
    except sqlite3.Error as ex:
        need(False, f"step {i}: setup failed: {ex}")
        return []
    only = step.get("show")
    code = step["sql"]
    need(len(code.rstrip("\n").split("\n")) <= MAX_LINES, f"step {i}: sql > {MAX_LINES} lines")
    frames = []
    before = tables(db, only)
    for st in step.get("stages", []):
        try:
            res = run_query(db, st["sql"])
        except sqlite3.Error as ex:
            need(False, f"step {i}: stage '{st.get('label')}' failed: {ex}")
            continue
        frames.append({"label": st["label"], "lines": st.get("lines", []), "tables": before, "result": res})
    for text, a, b in split_statements(code):
        prev = tables(db, only)
        frame = {"label": None, "lines": list(range(a, b + 1)), "result": None}
        try:
            frame["result"] = run_query(db, text)
        except sqlite3.Error as ex:
            need(step.get("expectError", False), f"step {i}: statement on line {a} failed: {ex}")
            frame["error"] = str(ex)
        after = tables(db, only)
        frame["tables"] = after
        old = {t["name"]: {json.dumps(r) for r in t["rows"]} for t in prev}
        changed = {}
        for t in after:
            seen = old.get(t["name"], set())
            idx = [k for k, r in enumerate(t["rows"]) if json.dumps(r) not in seen]
            if idx:
                changed[t["name"]] = idx
        frame["changed"] = changed
        frames.append(frame)
    need(1 <= len(frames) <= MAX_FRAMES, f"step {i}: needs 1-{MAX_FRAMES} frames, got {len(frames)}")
    return frames


# ---------- Diagram ----------

def check_diagram_step(step, need, i):
    scene, frames = step.get("scene"), step.get("frames")
    need(isinstance(scene, dict) and isinstance(scene.get("els"), list), f"step {i}: needs scene.els")
    need(isinstance(frames, list) and 1 <= len(frames or []) <= MAX_FRAMES, f"step {i}: needs 1-{MAX_FRAMES} frames")
    if not scene or not frames:
        return
    ids = set()
    for el in scene["els"]:
        t = el.get("type")
        need(t in EL_TYPES, f"step {i}: unknown element type {t!r}")
        if t == "edge":
            el.setdefault("id", f"{el['from']}>{el['to']}")
        eid = el.get("id")
        need(bool(eid), f"step {i}: element without id")
        need(eid not in ids, f"step {i}: duplicate id {eid!r}")
        ids.add(eid)
    boxes = {el["id"] for el in scene["els"] if el.get("type") in ("box", "chip", "text")}
    for el in scene["els"]:
        if el.get("type") == "edge":
            need(el["from"] in boxes and el["to"] in boxes, f"step {i}: edge {el['id']} points at a missing box")
    for n, fr in enumerate(frames, 1):
        need(isinstance(fr.get("say"), str) and fr["say"], f"step {i} frame {n}: needs 'say'")
        for ref in list(fr.get("set", {})) + list(fr.get("hot", [])):
            need(ref in ids, f"step {i} frame {n}: unknown id {ref!r}")


# ---------- Code ----------

def code_hash(lesson, step):  # keep in sync with scripts/run_code.py step_hash
    key = json.dumps([lesson.get("setup", ""), step.get("setup", ""), step["code"],
                      [[f["to"], bool(f.get("error"))] for f in step["frames"]]])
    return hashlib.sha256(key.encode()).hexdigest()[:16]


def build_code_step(lesson, step, need, i, rec):
    code = step.get("code", "")
    n = len(code.rstrip("\n").split("\n"))
    need(n <= MAX_CODE_LINES, f"step {i}: code > {MAX_CODE_LINES} lines")
    need(all(len(l) <= 72 for l in code.split("\n")), f"step {i}: code line > 72 chars")
    frames = step.get("frames", [])
    need(1 <= len(frames) <= MAX_FRAMES, f"step {i}: needs 1-{MAX_FRAMES} frames")
    tos = [f.get("to", 0) for f in frames]
    need(tos == sorted(set(tos)) and tos and tos[-1] == n, f"step {i}: frame 'to' lines must rise and end at line {n}")
    need(all(isinstance(f.get("say"), str) and f["say"] for f in frames), f"step {i}: every frame needs 'say'")
    got = rec["steps"][i - 1] if rec and len(rec["steps"]) >= i else None
    if not got or got["hash"] != code_hash(lesson, step):
        need(False, f"step {i}: recording missing or stale (run `python scripts/run_code.py`)")
        return
    out, start = [], 0
    for f, r in zip(frames, got["frames"]):
        if "fig" in r:
            need((ROOT / "public" / r["fig"].lstrip("/")).exists(), f"step {i}: figure file {r['fig']} missing")
        out.append({"lines": list(range(start + 1, f["to"] + 1)), "say": f["say"], "out": r["out"], "vars": r["vars"],
                    **({"error": True} if f.get("error") else {}), **({"fig": r["fig"]} if "fig" in r else {})})
        start = f["to"]
    step["frames"] = out


# ---------- build ----------

def build():
    outputs, errs = {}, []
    for course, kind in KINDS.items():
        index = []
        for path in sorted((CONTENT / course).glob("*.json")) if (CONTENT / course).exists() else []:
            lesson = json.loads(path.read_text(encoding="utf-8"))
            e, need = common_errors(lesson, path)
            if e:
                errs += e
                continue
            lesson["kind"] = kind
            rec = None
            if kind == "code":
                rp = RUNS / course / path.name
                rec = json.loads(rp.read_text(encoding="utf-8")) if rp.exists() else None
            for i, step in enumerate(lesson["steps"], 1):
                if kind == "code":
                    build_code_step(lesson, step, need, i, rec)
                    for k in ("setup", "hide", "hideSetup"):
                        step.pop(k, None)
                elif kind == "sql":
                    if "sql" not in step:
                        need(False, f"step {i}: missing 'sql'")
                        continue
                    step["frames"] = build_sql_step(lesson, step, need, i)
                    for k in ("setup", "show", "stages", "expectError"):
                        step.pop(k, None)
                else:
                    check_diagram_step(step, need, i)
            errs += e
            lesson.pop("setup", None)
            outputs[f"{course}/{lesson['slug']}.json"] = lesson
            index.append({k: lesson[k] for k in ("slug", "part", "order", "title", "summary", "minutes")})
        if index and not errs:
            errs += levels.sort_index(course, index)
        outputs[f"{course}/index.json"] = index
    return {k: json.dumps(v, indent=1, ensure_ascii=False) + "\n" for k, v in outputs.items()}, errs


def main():
    check = "--check" in sys.argv
    outputs, errs = build()
    if errs:
        print("\n".join(errs), file=sys.stderr)
        sys.exit(1)
    stale = []
    for name, text in outputs.items():
        target = OUT / name
        if check:
            if not target.exists() or target.read_text(encoding="utf-8") != text:
                stale.append(name)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8")
    if not check:
        for course in KINDS:  # drop generated files whose lesson was deleted
            for f in (OUT / course).glob("*.json"):
                if f"{course}/{f.name}" not in outputs:
                    f.unlink()
    if check and stale:
        print("Stale generated files (run `npm run trace`): " + ", ".join(stale), file=sys.stderr)
        sys.exit(1)
    n = sum(1 for k in outputs if not k.endswith("/index.json"))
    print(f"{'Checked' if check else 'Wrote'} {n} course lesson(s)")


if __name__ == "__main__":
    main()
