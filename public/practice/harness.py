# Papa practice harness: runs a learner's code and checks it against test expressions.
# The same file runs in the browser (Pyodide worker) and at build time (scripts/practice.py),
# so the expected values the build records are compared exactly the way the browser compares.
import ast, contextlib, io, math, traceback


def _norm(v):
    """Turn a result into plain Python values (numpy/pandas included) so it can be compared and shown."""
    t = type(v).__module__.split(".")[0]
    if t == "numpy":
        return _norm(v.tolist()) if hasattr(v, "tolist") else v
    if t == "pandas":
        if hasattr(v, "columns"):
            return {"columns": [str(c) for c in v.columns], "rows": _norm(v.values.tolist())}
        if hasattr(v, "tolist"):
            return _norm(v.tolist())
    if isinstance(v, bool) or v is None or isinstance(v, (int, str)):
        return v
    if isinstance(v, float):
        return round(v, 9)
    if isinstance(v, (list, tuple)):
        return [_norm(x) for x in v]
    if isinstance(v, dict):
        return {_norm(k) if not isinstance(k, (list, dict)) else str(k): _norm(x) for k, x in v.items()}
    if isinstance(v, (set, frozenset)):
        return set(_norm(x) for x in v)
    return repr(v)


def _same(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b or (type(a) is type(b) and a == b)
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_same(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_same(a[k], b[k]) for k in a)
    return a == b


def _short(s, n=300):
    return s if len(s) <= n else s[: n - 3] + "..."


def _err():
    lines = traceback.format_exc().strip().split("\n")
    # keep only the learner's frames and the error line
    keep = [l for i, l in enumerate(lines) if '"<your code>"' in l or (i and '"<your code>"' in lines[i - 1]) or i == len(lines) - 1]
    return "\n".join(keep[-6:])


def error_of(fn):
    """Test helper: the name of the exception fn() raises, or None."""
    try:
        fn()
    except BaseException as e:
        return type(e).__name__
    return None


def _evaluate(expr, ns):
    """Value of a test: an expression, or statements ending in an expression (a = A(); a.f(); a.x)."""
    try:
        return eval(compile(expr, "<your code>", "eval"), ns)
    except SyntaxError:
        tree = ast.parse(expr, "<your code>", "exec")
        last = tree.body.pop() if tree.body and isinstance(tree.body[-1], ast.Expr) else None
        exec(compile(tree, "<your code>", "exec"), ns)
        return eval(compile(ast.Expression(last.value), "<your code>", "eval"), ns) if last else None


def run(code, tests=None):
    """Run code; with tests (list of {"expr", "expect"}), check each. Returns a dict."""
    ns = {"__name__": "__main__"}
    out = io.StringIO()
    res = {"stdout": "", "error": None, "tests": []}
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "<your code>", "exec"), ns)
    except BaseException:
        res["stdout"], res["error"] = _short(out.getvalue(), 4000), _err()
        return res
    res["stdout"] = _short(out.getvalue(), 4000)
    ns.setdefault("error_of", error_of)
    for t in tests or []:
        expr, want = t["expr"], t.get("expect")
        row = {"expr": expr, "expect": want}
        try:
            if expr == "stdout":
                got = out.getvalue().rstrip()
            else:
                with contextlib.redirect_stdout(io.StringIO()):
                    got = _evaluate(expr, ns)
            got = _norm(got)
            row["got"] = _short(repr(got))
            row["ok"] = want is not None and _same(got, ast.literal_eval(want))
            row["value"] = got
        except BaseException:
            row["got"], row["ok"] = _err().split("\n")[-1], False
        res["tests"].append(row)
    return res
