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
import re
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
EL_TYPES = {"box", "edge", "chip", "text", "bars", "plot", "grid", "doc", "zone", "arrow"}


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
        for m in s.get("more", []):
            need({"h", "t"} <= set(m) <= {"h", "t", "code"} and m["h"] and m["t"], f"step {i}: 'more' notes need h + t")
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


CLAUSES = re.compile(r"\b(SELECT|FROM|(?:NATURAL\s+)?(?:LEFT\s+|RIGHT\s+|FULL\s+)?(?:OUTER\s+|INNER\s+|CROSS\s+)?JOIN|WHERE|GROUP\s+BY|HAVING|WINDOW|ORDER\s+BY|LIMIT|UNION|INTERSECT|EXCEPT)\b", re.I)


def clauses(sql):
    """Top-level clauses of one plain SELECT: [(name, text, start offset)], or None for anything fancier."""
    flat, depth, n, quote = [], 0, 0, None
    while n < len(sql):  # blank out strings, comments and everything in brackets, keeping positions
        c = sql[n]
        if quote:
            flat.append(" ")
            if c == quote:
                quote = None
        elif sql[n:n + 2] == "--":
            end = sql.find("\n", n)
            end = len(sql) if end < 0 else end
            flat.append(" " * (end - n))
            n = end
            continue
        elif c in "'\"":
            quote = c
            flat.append(" ")
        elif c in "()":
            depth += 1 if c == "(" else -1
            flat.append(" ")
        else:
            flat.append(c if depth == 0 or c == "\n" else " ")
        n += 1
    hits = list(CLAUSES.finditer("".join(flat)))
    names = [" ".join(m.group(1).upper().split()) for m in hits]
    if not hits or sql[:hits[0].start()].strip() or names[0] != "SELECT" or names.count("SELECT") > 1 or "FROM" not in names or {"UNION", "INTERSECT", "EXCEPT", "WINDOW"} & set(names):
        return None
    ends = [m.start() for m in hits[1:]] + [len(sql.rstrip().rstrip(";"))]
    return [(name, sql[m.start():e].strip(), m.start()) for name, m, e in zip(names, hits, ends)]


def auto_stages(db, sql, first_line):
    """Show a SELECT clause by clause: FROM, each JOIN, WHERE, groups side by side, one row per group, then the rest."""
    parts = clauses(sql)
    if not parts or len(parts) < 3:
        return []
    lines = lambda p: list(range(first_line + sql[:p[2]].count("\n"), first_line + sql[:p[2]].count("\n") + p[1].count("\n") + 1))  # noqa: E731
    by = {p[0]: p for p in parts}
    joins = [p for p in parts if p[0] == "FROM" or p[0].endswith("JOIN")]
    out, text = [], ""

    def show(label, query, part, groups=0):
        try:
            res = run_query(db, query)
        except sqlite3.Error:
            return False
        if res["total"] > MAX_ROWS or len(res["cols"]) > 12:
            return False
        f = {"label": label, "lines": lines(part), "result": res}
        if groups:
            keys, ids = [], []
            for r in res["rows"]:
                k = json.dumps(r[:groups])
                if k not in keys:
                    keys.append(k)
                ids.append(keys.index(k))
            f["result"] = {**res, "cols": res["cols"][groups:], "rows": [r[groups:] for r in res["rows"]]}
            f["groups"] = ids
        if out and not groups and json.dumps(out[-1]["result"]) == json.dumps(f["result"]):
            return True
        out.append(f)
        return True
    for p in joins:
        text += " " + p[1]
        name = re.sub(r"(?i)^(from|.*?join)\s+", "", p[1]).split()[0]
        if not name.startswith("(") and not show(f"{p[0]} {name}", "SELECT *" + text, p):
            return []
    if "WHERE" in by:
        text += " " + by["WHERE"][1]
        show("WHERE: rows that fail the test go", "SELECT *" + text, by["WHERE"])
    select = by["SELECT"][1]
    if "GROUP BY" in by:
        g = re.sub(r"(?i)^group\s+by\s+", "", by["GROUP BY"][1])
        cols = [c.strip() for c in re.split(r",(?![^(]*\))", g)]
        if not any(c.isdigit() for c in cols):
            show("GROUP BY: same colour, same group", f"SELECT {', '.join(cols)}, *{text} ORDER BY {', '.join(cols)}", by["GROUP BY"], len(cols))
        text += " " + by["GROUP BY"][1]
        if "HAVING" in by or "ORDER BY" in by:
            show("SELECT: one row for each group", select + text, by["SELECT"])
        if "HAVING" in by:
            text += " " + by["HAVING"][1]
            if "ORDER BY" in by or "LIMIT" in by:
                show("HAVING: groups that fail the test go", select + text, by["HAVING"])
    elif "ORDER BY" in by:
        show("SELECT: only the columns we ask for", select + text, by["SELECT"])
    if "ORDER BY" in by and "LIMIT" in by:
        show("ORDER BY", select + text + " " + by["ORDER BY"][1], by["ORDER BY"])
    return out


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
        if not step.get("stages") and not step.get("expectError"):
            auto = auto_stages(db, text, a)
            if len(frames) + len(auto) < MAX_FRAMES - 2:
                frames += [{**s, "tables": prev} for s in auto]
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

def check_diagram_step(step, need, i, most=MAX_FRAMES):
    scene, frames = step.get("scene"), step.get("frames")
    need(isinstance(scene, dict) and isinstance(scene.get("els"), list), f"step {i}: needs scene.els")
    need(isinstance(frames, list) and 1 <= len(frames or []) <= most, f"step {i}: needs 1-{most} frames")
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


def pic_hash(lesson, step):  # keep in sync with scripts/pics.py pic_hash
    return hashlib.sha256((code_hash(lesson, step) + json.dumps(step.get("pic"), sort_keys=True)).encode()).hexdigest()[:16]


def add_pictures(key, step, need, i, pics, source):
    """The moving picture recorded by scripts/pics.py; its ticks must print exactly what the step printed."""
    got = pics["steps"][i - 1] if pics and len(pics["steps"]) >= i else None
    if not got or got["hash"] != key:
        need(False, f"step {i}: picture missing or stale (run `python scripts/pics.py`)")
        return None
    if "ticks" not in got:
        return None
    for j, f in enumerate(step["frames"]):
        said = "".join(t.get("o", "") for t in got["ticks"] if t["fr"] == j)
        need(said == f["out"], f"step {i}: the picture prints something else than part {j + 1}")
    if "scene" in got:
        check_diagram_step({"scene": got["scene"], "frames": [{"say": t["s"], "set": t.get("set", {}), "hot": t.get("hot", [])} for t in got["ticks"]]}, need, i, 16)
        return {k: got[k] for k in ("scene", "ticks")}
    return tidy_picture(got, step, source)


def tidy_picture(got, step, source):
    """Leave out what teaches nothing: a library's own attributes, rows of look-alike objects, pictures that never move."""
    words = set(re.findall(r"\w+", source))

    def ours(name):  # `layer.units` only when the chapter's code says `units`
        return "." not in name or re.split(r"[.\[]", name)[-1].strip("]'\"") in words
    views, new = [], {}
    for j, v in enumerate(got["views"]):
        cells = v.get("c") or []
        if not ours(str(v.get("n") or "")) and v["k"] not in ("layers", "ten", "table"):
            continue
        if v["k"] == "vals":
            cells = [c for c in cells if ours(c[0]) and not str(c[1]).startswith("/tmp/")]
            if not cells:
                continue
            old = [c[0] for c in v["c"]]
            v = {**v, "c": cells, **({"w": [w for w in ([c[0] for c in cells].index(old[x]) if old[x] in [c[0] for c in cells] else -1 for x in v["w"]) if w >= 0]} if "w" in v else {})}
        if v["k"] == "arr" and len(cells) > 1 and len(set(map(str, cells))) == 1 and re.fullmatch(r"[A-Z][a-z]+\w*…?", str(cells[0])) and f'"{cells[0]}"' not in source:
            continue
        new[j] = len(views)
        views.append(v)
    ticks, held = [], []
    for t in got["ticks"]:
        v = [new[x] for x in t["v"] if x in new]
        rich = [x for x in v if views[x]["k"] != "vals"]
        held = rich or held
        ticks.append({**t, "v": v or held})
    seen = {tuple(t["v"]) for t in ticks if t["v"]}
    if not seen or sum(not t["v"] for t in ticks) > 0.75 * len(ticks):
        return None
    if len(seen) == 1 and (any("fig" in f or "figs" in f for f in step["frames"]) or all(views[x]["k"] in ("vals", "arr", "map", "set", "box") for x in next(iter(seen)))):
        return None
    return {"views": views, "ticks": ticks}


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


def dump(v):
    """Readable JSON, with each picture on one line (they are long and nobody edits them)."""
    pics = {}
    for n, s in enumerate(v.get("steps", []) if isinstance(v, dict) else []):
        if "pic" in s:
            pics[f'"@pic{n}"'] = json.dumps(s["pic"], ensure_ascii=False, separators=(",", ":"))
            s["pic"] = f"@pic{n}"
    text = json.dumps(v, indent=1, ensure_ascii=False)
    for k, p in pics.items():
        text = text.replace(k, p, 1)
    return text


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
            rec = pics = None
            if kind == "code":
                pp = CONTENT / "_pics" / course / path.name
                pics = json.loads(pp.read_text(encoding="utf-8")) if pp.exists() else None
                rp = RUNS / course / path.name
                rec = json.loads(rp.read_text(encoding="utf-8")) if rp.exists() else None
            for i, step in enumerate(lesson["steps"], 1):
                if kind == "code":
                    key = pic_hash(lesson, step)  # before the frames are rewritten
                    build_code_step(lesson, step, need, i, rec)
                    pic = add_pictures(key, step, need, i, pics, "\n".join([lesson.get("setup", ""), step.get("setup", ""), step.get("code", "")])) if not e else None
                    for k in ("setup", "hide", "hideSetup", "pic"):
                        step.pop(k, None)
                    if pic:
                        step["pic"] = pic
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
    return {k: dump(v) + "\n" for k, v in outputs.items()}, errs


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
