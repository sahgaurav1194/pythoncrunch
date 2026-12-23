"""Checks "See your own mistake" (public/practice/mistake.py) in plain CPython.

  python3 -I scripts/test_mistake.py           # hand-written wrong answers, each with the line that should be blamed
  python3 -I scripts/test_mistake.py --bank    # break every practice solution in small ways and explain each one
                                               # (skips exercises whose libraries are not installed)
"""
import ast, json, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
G = {"__name__": "papa"}
for f in ("harness.py", "mistake.py"):
    exec(compile((ROOT / "public" / "practice" / f).read_text(), f, "exec"), G)

# (name, model solution, tests, wrong answer, expected mode, line(s) the fix must change, text the explanation must contain)
MAXI = "def biggest(nums):\n    best = nums[0]\n    for n in nums:\n        if n > best:\n            best = n\n    return best"
FACT = "def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)"
AVG = "def average(nums):\n    total = 0\n    for n in nums:\n        total += n\n    return total / len(nums)"
SUMN = "def total(n):\n    s = 0\n    for i in range(1, n + 1):\n        s += i\n    return s"
FIZZ = "def fizz(n):\n    if n % 15 == 0:\n        return 'FizzBuzz'\n    if n % 3 == 0:\n        return 'Fizz'\n    if n % 5 == 0:\n        return 'Buzz'\n    return str(n)"
STACK = "class Stack:\n    def __init__(self):\n        self.items = []\n    def push(self, x):\n        self.items.append(x)\n    def pop(self):\n        return self.items.pop()"
DOWN = "def down(n):\n    out = []\n    while n > 0:\n        out.append(n)\n        n -= 1\n    return out"
CASES = [
    ("starts at 0", MAXI, ["biggest([3, 9, 2])", "biggest([-5, -2, -9])"], MAXI.replace("nums[0]", "0"), "fix", [2], "`best` is `0`"),
    ("wrong comparison", MAXI, ["biggest([3, 9, 2])"], MAXI.replace("n > best", "n < best"), "fix", [4], "Line 4 makes a different choice"),
    ("return inside loop", AVG, ["average([2, 4, 6])"], "def average(numbers):\n    t = 0\n    for x in numbers:\n        t += x\n        return t / len(numbers)", "fix", [5], "The correct run goes to line 3"),
    ("off by one", SUMN, ["total(3)", "total(10)"], "def total(n):\n    s = 0\n    for k in range(n):\n        s += k\n    return s", "fix", [3], "line 3"),
    ("no base case", FACT, ["fact(1)", "fact(4)"], FACT.replace("return 1", "return 0"), "fix", [3], "returns `0`"),
    ("prints, no return", AVG, ["average([2, 4, 6])"], AVG.replace("return total / len(nums)", "print(total / len(nums))"), "fix", [5], "without returning"),
    ("forgot return", SUMN, ["total(3)"], SUMN.rsplit("\n", 1)[0], "fix", [4], ""),
    ("order of checks", FIZZ, ["fizz(9)", "fizz(10)", "fizz(15)"], FIZZ.replace("n % 15", "n % 16"), "fix", [2], "Line 2 makes a different choice"),
    ("infinite loop", DOWN, ["down(3)"], DOWN.replace("n -= 1", "n += 1"), "fix", [5], "After line 5, `n` is `4`"),
    ("missing line in loop", DOWN, ["down(3)"], DOWN.replace("        n -= 1\n", ""), "fix", [4], "missing"),
    ("class method", STACK, ["s = Stack(); s.push(1); s.push(2); s.pop()"], STACK.replace("items.pop()", "items.pop(0)"), "fix", [7], "`self` is `Stack(items=[2])`"),
    ("two mistakes", SUMN, ["total(3)", "total(10)"], "def total(n):\n    s = 1\n    for i in range(1, n):\n        s += i\n    return s", "fix", [2, 3], "`s` is `1`"),
    ("crash", AVG, ["average([2, 4])"], AVG.replace("total += n", "total += m"), "fix", [4], "crashes"),
    ("module code, printed", "for i in range(3):\n    print(i)", ["stdout"], "for i in range(1, 3):\n    print(i)", "fix", [1], ""),
    ("swapped lines", "def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        c = a + b\n        a = b\n        b = c\n    return a", ["fib(1)", "fib(7)"],
     "def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        c = a + b\n        b = c\n        a = b\n    return a", "fix", [5, 6], ""),
    ("a different answer altogether", DOWN, ["down(3)"], "def down(n):\n    out = []\n    return n", "both", None, "no single line"),
    ("not written yet", MAXI, ["biggest([3, 9, 2])"], "def biggest(nums):\n    pass", "both", None, "without returning"),
    ("syntax error", MAXI, ["biggest([3, 9, 2])"], "def biggest(nums)\n    pass", "none", None, "line 1"),
    ("heavy check, small bug", "def win(nums, k):\n    w = best = sum(nums[:k])\n    for i in range(k, len(nums)):\n        w += nums[i] - nums[i - k]\n        best = max(best, w)\n    return best",
     ["win([1, 4, 2, 10, 2, 3], 2)", "win([5], 1)", "win(list(range(100000)), 3)"],
     "def win(nums, k):\n    t = best = sum(nums[:k])\n    for i in range(k, len(nums)):\n        t += nums[i] - nums[i - k + 1]\n        best = max(best, t)\n    return best", "fix", [4], ""),
    ("umlauts before the bug", AVG, ["average([2, 4])"], AVG.replace("total / len", "'é'.count('é') * total * len"), "fix", [5], ""),
]


def explain(code, solution, exprs):
    tests = [{"expr": e} for e in exprs]
    for t, r in zip(tests, G["run"](solution, tests)["tests"]):
        t["expect"] = repr(r["value"])
    return G["find_mistake"](code, solution, tests), tests


def verify(code, r, tests):
    """The promise behind mode "fix": the shown change really makes every check pass."""
    rows = code.replace("\t", "    ").split("\n")
    for c in sorted(r["fixes"], key=lambda c: -c["line"]):
        if c.get("add"):
            rows.insert(c["line"], c["new"])
        else:
            rows[c["line"] - 1:c["end"]] = c["new"].split("\n")
    done = G["run"]("\n".join(rows), tests)
    return not done["error"] and all(t["ok"] for t in done["tests"])


def hand():
    bad = 0
    for name, sol, exprs, wrong, mode, lines, text in CASES:
        t0 = time.time()
        r, tests = explain(wrong, sol, exprs)
        errs = []
        if r["mode"] != mode:
            errs.append(f"mode {r['mode']}")
        elif lines and sorted({c["line"] for c in r["fixes"]}) != lines:
            errs.append(f"blames {[c['line'] for c in r['fixes']]}, want {lines}")
        if text.lower() not in r["say"].lower():
            errs.append(f"text should contain {text!r}")
        if r["mode"] == "fix" and not verify(wrong, r, tests):
            errs.append("the shown fix does not pass")
        bad += bool(errs)
        print("FAIL" if errs else "ok  ", f"{name} ({time.time() - t0:.2f}s): {r['say']}", *[f"[{c['old'].strip()} -> {c['new'].strip()}]" for c in r.get("fixes", [])], *errs)
    return bad


def one(job):
    ex, k, wrong = job
    t0 = time.time()
    try:
        r = G["find_mistake"](wrong, ex["solution"], ex["tests"])
        note = "" if r["mode"] != "fix" or verify(wrong, r, ex["tests"]) else "BAD FIX"
        return ex["id"], k, wrong, r["mode"], r["say"], time.time() - t0, note, r.get("fixes", [])
    except Exception as e:
        return ex["id"], k, wrong, "CRASH", repr(e), time.time() - t0, "CRASH", []


def bank():
    jobs = []
    for ex in exercises():
        if G["run"](ex["solution"], ex["tests"])["error"]:
            continue  # library not installed here
        edits = G["_mutations"](G["_Source"](ex["solution"]))
        found = [("starter", ex["starter"])]
        for e in edits[:: max(1, len(edits) // 12)]:
            w = G["_apply"](ex["solution"], [e])
            try:
                ast.parse(w)
                bad, _, _ = G["_run"](w, ex["tests"], 20000, time.monotonic() + 1)
            except Exception:
                continue
            if bad is not None:
                found.append(("broken", w))
        jobs += [(ex, k, w) for k, w in found[:4]]
    with ProcessPoolExecutor() as p:
        rows = list(p.map(one, jobs, chunksize=4))
    for kind in ("starter", "broken"):
        rs = [r for r in rows if r[1] == kind]
        n = {m: sum(r[3] == m for r in rs) for m in ("fix", "both", "none", "CRASH")}
        print(kind, len(rs), n, f"slowest {max(r[5] for r in rs):.1f}s, mean {sum(r[5] for r in rs) / len(rs):.2f}s")
    bad = [r for r in rows if r[6]]
    for r in bad:
        print(r[0], r[1], r[6], r[4], r[7])
    if "-v" in sys.argv:
        for r in rows:
            print("\n##", r[0], r[1], r[3], f"{r[5]:.2f}s", "\n  ", r[4], *[f"\n   {c['line']}: {c['old'].strip()}  ->  {c['new'].strip()}" for c in r[7]])
    return len(bad)


def exercises():
    out = []

    def walk(x):
        if isinstance(x, dict):
            if "tests" in x and "solution" in x:
                out.append(x)
            else:
                for v in x.values():
                    walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    for f in sorted((ROOT / "src" / "generated" / "practice").glob("*.json")):
        walk(json.loads(f.read_text()))
    return out


if __name__ == "__main__":
    n = bank() if "--bank" in sys.argv else hand()
    print("all good" if not n else f"{n} problems")
    sys.exit(bool(n))
