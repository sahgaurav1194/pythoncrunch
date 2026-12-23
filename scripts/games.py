"""Build the Papa Games data that needs real Python or real SQL behind it.

  python3 -I scripts/games.py           # write src/generated/games/*.json
  python3 -I scripts/games.py --check   # fail if they are stale or a lesson link is broken
  python3 -I scripts/games.py --record  # also re-run the pandas levels (needs pandas) into content/_runs/games/

- content/games/pointer-chase.json and scope-escape.json: each level's code runs under the visualizer tracer
  (public/visualize/tracer.py). The right answer is whatever the last print really shows,
  and it must be exactly one of the authored choices. The frames feed the memory reveal.
- content/games/join-puzzle.json: each round runs in SQLite. The answer is the list of
  (left id, right id) pairs the join really returns, plus the rows its SELECT shows.
- content/games/print-order.json: each level runs for real; the answer is the printed lines in order
  (they must be unique, so the learner can put them in order).
- content/games/pandas-shapes.json: each level runs with real pandas, but only under --record, which
  stores the printed line per level (keyed by a hash of setup + code) in content/_runs/games/pandas-shapes.json.
  Normal builds need no pandas: they fail if a recording is missing or stale.
- content/games/rank-rumble.json: each window expression and its "wrong" look-alikes run in SQLite;
  the choices are their columns, which must all differ.

The other games are pure TypeScript (src/lib/*.ts or the component) and need no build step.
"""
import importlib.util
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "games"
OUT = ROOT / "src" / "generated" / "games"

_spec = importlib.util.spec_from_file_location("tracer", ROOT / "public" / "visualize" / "tracer.py")
tracer = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tracer)


def lesson_ok(href):
    parts = href.strip("/").split("/")
    if len(parts) != 2:
        return False
    course, slug = parts
    if course == "python":
        return (ROOT / "lessons" / f"{slug}.json").exists()
    return (ROOT / "content" / course / f"{slug}.json").exists()


def predict(name):
    data = json.loads((SRC / f"{name}.json").read_text())
    levels = []
    for i, lv in enumerate(data["levels"], 1):
        frames = tracer.run_step(lv["code"], max_frames=60)
        out = frames[-1]["stdout"].rstrip("\n").split("\n")[-1]
        hits = [j for j, c in enumerate(lv["choices"]) if c == out]
        if len(hits) != 1:
            sys.exit(f"{name} level {i}: real output {out!r} must match exactly one choice {lv['choices']}")
        if len(lv["code"].split("\n")) > 12:
            sys.exit(f"{name} level {i}: keep code to 12 lines")
        levels.append({**lv, "answer": hits[0], "frames": frames})
    return {"levels": levels}


def join_puzzle():
    data = json.loads((SRC / "join-puzzle.json").read_text())
    db = sqlite3.connect(":memory:")
    for name, t in data["tables"].items():
        db.execute(f"CREATE TABLE {name} ({', '.join(t['cols'])})")
        db.executemany(f"INSERT INTO {name} VALUES ({', '.join('?' * len(t['cols']))})", t["rows"])
    rounds = []
    for i, r in enumerate(data["rounds"], 1):
        (lt, la), (rt, ra) = r["left"], r["right"]
        frm = f"FROM {lt} {la}\n{r['join']} {rt} {ra}" + (f" ON {r['on']}" if r.get("on") else "")
        if r.get("where"):
            frm += f"\nWHERE {r['where']}"
        order = f"ORDER BY {la}.id IS NULL, {la}.id, {ra}.id IS NULL, {ra}.id"
        pairs = db.execute(f"SELECT {la}.id, {ra}.id {frm} {order}").fetchall()
        cur = db.execute(f"SELECT {r['select']} {frm} {order}")
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
        if not pairs:
            sys.exit(f"join-puzzle round {i}: the join returns no rows")
        rounds.append({**r, "sql": f"SELECT {r['select']}\n{frm};", "pairs": [list(p) for p in pairs], "cols": cols, "rows": [list(x) for x in rows]})
    return {"tables": data["tables"], "rounds": rounds}


def print_order():
    import contextlib
    import io
    data = json.loads((SRC / "print-order.json").read_text())
    levels = []
    for i, lv in enumerate(data["levels"], 1):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            exec(compile(lv["code"], f"<print-order {i}>", "exec"), {"__name__": "__main__"})
        lines = buf.getvalue().rstrip("\n").split("\n")
        if len(set(lines)) != len(lines) or len(lines) < 3:
            sys.exit(f"print-order level {i}: needs 3+ unique printed lines, got {lines}")
        levels.append({**lv, "order": lines})
    return {"levels": levels}


def rank_rumble():
    data = json.loads((SRC / "rank-rumble.json").read_text())
    t = data["table"]
    db = sqlite3.connect(":memory:")
    db.execute(f"CREATE TABLE {t['name']} ({', '.join(t['cols'])})")
    db.executemany(f"INSERT INTO {t['name']} VALUES ({', '.join('?' * len(t['cols']))})", t["rows"])
    col = lambda e: [r[0] for r in db.execute(f"SELECT {e} FROM {t['name']} ORDER BY name")]
    rows = [list(r) for r in db.execute(f"SELECT * FROM {t['name']} ORDER BY name")]
    rounds = []
    for i, r in enumerate(data["rounds"], 1):
        cols = [col(r["expr"])] + [col(w) for w in r["wrong"]]
        if len({json.dumps(c) for c in cols}) != len(cols):
            sys.exit(f"rank-rumble round {i}: two choices give the same column {cols}")
        rounds.append({**r, "sql": f"SELECT name, team, pts,\n  {r['expr']} AS x\nFROM {t['name']}\nORDER BY name;", "choices": cols})
    return {"table": {**t, "rows": rows}, "rounds": rounds}


def pandas_shapes():
    import contextlib
    import hashlib
    import io
    data = json.loads((SRC / "pandas-shapes.json").read_text())
    runs_path = ROOT / "content" / "_runs" / "games" / "pandas-shapes.json"
    runs = json.loads(runs_path.read_text()) if runs_path.exists() else {}
    key = lambda code: hashlib.sha256((data["setup"] + "\n#--\n" + code).encode()).hexdigest()[:16]
    if "--record" in sys.argv:
        env = {}
        exec(data["setup"], env)
        for name, t in data["tables"].items():  # the tables drawn in the game must match the setup
            df = env[name]
            rows = [[None if v != v else (int(v) if isinstance(v, float) and v.is_integer() else v) for v in r] for r in df.itertuples(index=False)]
            if list(df.columns) != t["cols"] or rows != t["rows"]:
                sys.exit(f"pandas-shapes: table {name} doesn't match setup: {rows}")
        runs = {}
        for lv in data["levels"]:
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                exec(data["setup"] + "\n" + lv["code"], {})
            runs[key(lv["code"])] = buf.getvalue().rstrip("\n").split("\n")[-1]
        runs_path.parent.mkdir(parents=True, exist_ok=True)
        runs_path.write_text(json.dumps(runs, indent=1, ensure_ascii=False) + "\n")
    levels = []
    for i, lv in enumerate(data["levels"], 1):
        out = runs.get(key(lv["code"]))
        if out is None:
            sys.exit(f"pandas-shapes level {i}: no recording; run python3 -I scripts/games.py --record (needs pandas)")
        hits = [j for j, c in enumerate(lv["choices"]) if c == out]
        if len(hits) != 1:
            sys.exit(f"pandas-shapes level {i}: real output {out!r} must match exactly one choice")
        levels.append({**lv, "answer": hits[0]})
    return {"setup": data["setup"], "tables": data["tables"], "levels": levels}


def lessons_in(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "lesson":
                yield v
            else:
                yield from lessons_in(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from lessons_in(v)


def main():
    built = {"pointer-chase": predict("pointer-chase"), "scope-escape": predict("scope-escape"), "join-puzzle": join_puzzle(),
             "print-order": print_order(), "rank-rumble": rank_rumble(), "pandas-shapes": pandas_shapes()}
    bad = [h for b in built.values() for h in lessons_in(b) if not lesson_ok(h)]
    if bad:
        sys.exit(f"games: broken lesson links {bad}")
    check = "--check" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    stale = []
    for name, b in built.items():
        path = OUT / f"{name}.json"
        text = json.dumps(b, ensure_ascii=False, separators=(",", ":")) + "\n"
        if check:
            if not path.exists() or path.read_text() != text:
                stale.append(str(path.relative_to(ROOT)))
        else:
            path.write_text(text)
    if stale:
        sys.exit(f"games: stale generated files {stale}; run npm run trace")
    sizes = ", ".join(f"{k} {len(v.get('levels', v.get('rounds', [])))}" for k, v in built.items())
    print(f"games: {sizes}" + (" (up to date)" if check else ""))


if __name__ == "__main__":
    main()
