"""Build the Papa Games data that needs real Python or real SQL behind it.

  python3 -I scripts/games.py           # write src/generated/games/*.json
  python3 -I scripts/games.py --check   # fail if they are stale or a lesson link is broken

- content/games/pointer-chase.json: each level's code runs under the visualizer tracer
  (public/visualize/tracer.py). The right answer is whatever the last print really shows,
  and it must be exactly one of the authored choices. The frames feed the memory reveal.
- content/games/join-puzzle.json: each round runs in SQLite. The answer is the list of
  (left id, right id) pairs the join really returns, plus the rows its SELECT shows.

The other three games (Big-O Race, Gradient Descent Golf, Scale the System) are pure
TypeScript in src/lib/games/ and need no build step.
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


def pointer_chase():
    data = json.loads((SRC / "pointer-chase.json").read_text())
    levels = []
    for i, lv in enumerate(data["levels"], 1):
        frames = tracer.run_step(lv["code"], max_frames=60)
        out = frames[-1]["stdout"].rstrip("\n").split("\n")[-1]
        hits = [j for j, c in enumerate(lv["choices"]) if c == out]
        if len(hits) != 1:
            sys.exit(f"pointer-chase level {i}: real output {out!r} must match exactly one choice {lv['choices']}")
        if len(lv["code"].split("\n")) > 12:
            sys.exit(f"pointer-chase level {i}: keep code to 12 lines")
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
    built = {"pointer-chase": pointer_chase(), "join-puzzle": join_puzzle()}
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
    print(f"games: {len(built['pointer-chase']['levels'])} pointer levels, {len(built['join-puzzle']['rounds'])} join rounds" + (" (up to date)" if check else ""))


if __name__ == "__main__":
    main()
