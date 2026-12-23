# "See your own mistake": finds where a wrong answer splits from a correct one.
#
# Loaded after harness.py into the same globals (uses _evaluate, _norm, _same), in the practice worker
# and in scripts/test_mistake.py. Standard library only.
#
# find_mistake(code, solution, tests) works in two steps:
# 1. Look for the smallest edit to the learner's OWN code that passes every check: small mutations
#    (off by one, wrong operator, return indented too far...) and single lines borrowed from the model
#    solution with the variable names translated. Every candidate is run against all the checks, so a
#    line is only blamed when changing it really makes the answer correct.
# 2. Trace the learner's code and the fixed code on the same failing check, side by side, and find the
#    first step where they differ (mode "fix").
# When no small edit works, both the learner's code and the model solution are traced and shown side by
# side, without blaming a line (mode "both").
import ast as _ast, builtins as _bi, contextlib as _ctx, difflib as _dl, io as _io, re as _re, sys as _sys
import time as _time, types as _ty

_YOURS = "<your code>"
_SEARCH_S = 3.5       # time allowed for the search
_MAX_STEPS = 3000     # steps recorded per run
_KEEP_BEFORE, _KEEP_AFTER = 150, 60   # steps sent to the page around the split


_SLOW = "did not finish"


class _Stop(BaseException):
    pass


# ---------- values ----------
def _text(v, depth=0):
    """Readable, address-free text of a value; instances of the learner's classes show their attributes."""
    if depth > 4:
        return "..."
    t = type(v)
    if t in (list, tuple, set, frozenset):
        items = list(v)[:200]
        parts = [_text(x, depth + 1) for x in items] + (["..."] if len(v) > 200 else [])
        if t in (set, frozenset):
            return "{" + ", ".join(sorted(parts)) + "}" if parts else "set()"
        return "[" + ", ".join(parts) + "]" if t is list else "(" + ", ".join(parts) + ("," if len(parts) == 1 else "") + ")"
    if t is dict:
        return "{" + ", ".join(f"{_text(k, depth + 1)}: {_text(x, depth + 1)}" for k, x in list(v.items())[:200]) + "}"
    if t.__module__ == "__main__" and t.__repr__ is object.__repr__:
        attrs = getattr(v, "__dict__", None) or {}
        return t.__name__ + "(" + ", ".join(f"{k}={_text(x, depth + 1)}" for k, x in attrs.items()) + ")"
    try:
        s = repr(v)
    except Exception:
        return t.__name__ + " object"
    return _re.sub(r" at 0x[0-9a-fA-F]+", "", s).replace("__main__.", "")[:2000]


def _cut(s, n=70):
    s = _re.sub(r"\s*\n\s*", " ", s)
    return s if len(s) <= n else s[: n - 1] + "…"


def _vars(frame):
    skip = (_ty.ModuleType, _ty.FunctionType, _ty.BuiltinFunctionType, type)
    return {k: _text(v) for k, v in list(frame.f_locals.items())
            if not k.startswith(("_", ".")) and k != "error_of" and not isinstance(v, skip)}


# ---------- running ----------
def _stmt_lines(tree):
    """line -> (first line, last line) of the statement (or compound-statement header) it belongs to."""
    out = {}
    for n in _ast.walk(tree):
        if isinstance(n, _ast.stmt):
            body = getattr(n, "body", None) or getattr(n, "cases", None)
            end = n.end_lineno
            if body and getattr(body[0], "lineno", 0) > n.lineno:
                end = body[0].lineno - 1
            for ln in range(n.lineno, end + 1):
                if ln not in out or out[ln][0] <= n.lineno:
                    out[ln] = (n.lineno, end)
    return out


def _run(code, tests, budget, deadline, watch=None, costs=None):
    """Run code and its tests until the first failure. Returns (failing index or None, got, count).

    Index -1 means the code itself crashed. With watch (a test index, or -1 for the code itself), record
    the steps of that part and return them too, running only up to it. costs, a list, gets the running
    total of executed lines after each check."""
    tree = compile(code, _YOURS, "exec", _ast.PyCF_ONLY_AST)
    comp = compile(tree, _YOURS, "exec")
    lines = _stmt_lines(tree) if watch is not None else None
    ns = {"__name__": "__main__"}
    out = _io.StringIO()
    steps, cur, exc = [], {}, {}
    st = {"n": 0, "on": watch == -1, "depth": 0}

    def tick():
        st["n"] += 1
        if st["n"] > budget or (st["n"] % 256 == 0 and _time.monotonic() > deadline):
            raise _Stop

    def count(frame, event, arg):
        if event == "line":
            tick()
        return count

    def add(frame, kind, line, **kw):
        if not st["on"]:
            return
        if len(steps) >= _MAX_STEPS:
            raise _Stop
        name = frame.f_code.co_name
        steps.append({"k": kind, "l": line, "fn": "" if name == "<module>" else name, "d": st["depth"],
                      "vars": _vars(frame), "out": out.getvalue()[-1500:], **kw})

    def finish(frame, **kw):
        p = cur.get(id(frame))
        if p:
            add(frame, "line", p[0], **kw)

    def local(frame, event, arg):
        key = id(frame)
        if event == "line":
            tick()
            s = lines.get(frame.f_lineno, (frame.f_lineno, frame.f_lineno))
            if cur.get(key) == s and s[0] != s[1]:
                return local
            exc.pop(key, None)
            finish(frame)
            cur[key] = s
        elif event == "exception":
            if arg[0] not in (StopIteration, _Stop):
                exc[key] = f"{arg[0].__name__}: {_cut(str(arg[1]), 120)}"
        elif event == "return":
            e = exc.pop(key, None)
            if e and arg is None:
                finish(frame, err=e)
            else:
                finish(frame, **({} if frame.f_code.co_name == "<module>" else {"ret": _text(arg)}))
            if frame.f_code.co_flags & 0x20:  # generator: this may only be a pause
                cur[key] = None
            else:
                cur.pop(key, None)
            st["depth"] -= 1
        return local

    def enter(frame, event, arg):
        c = frame.f_code
        if c.co_filename != _YOURS:
            return None
        if watch is None:
            return count
        if c.co_name.startswith("<") and c.co_name != "<module>":
            return count
        if c.co_name == "<module>" and st.get("phase") == "test":
            return None
        st["depth"] += 1
        if id(frame) not in cur:
            cur[id(frame)] = None
            if c.co_name != "<module>":
                add(frame, "call", lines.get(c.co_firstlineno, (c.co_firstlineno,))[0])
        return local

    def traced(fn):
        _sys.settrace(enter)
        try:
            return fn()
        finally:
            _sys.settrace(None)

    def ended(i, got, value=None):
        return (i, got, st["n"]) if watch is None else (i, got, steps)

    try:
        with _ctx.redirect_stdout(out):
            traced(lambda: exec(comp, ns))
    except _Stop:
        return ended(-1, _SLOW)
    except BaseException as e:
        return ended(-1, type(e).__name__ + ": " + _cut(str(e), 120))
    if watch == -1:
        st["on"] = False
    ns.setdefault("error_of", error_of)
    st["phase"] = "test"
    last = None
    for i, t in enumerate(tests):
        st["on"] = watch == i
        if watch is not None and watch >= 0 and i > watch:
            break
        try:
            if t["expr"] == "stdout":
                got = out.getvalue().rstrip()
            else:
                with _ctx.redirect_stdout(_io.StringIO()):
                    got = traced(lambda: _evaluate(t["expr"], ns))
            got = _norm(got)
            ok, shown = _same(got, _ast.literal_eval(t["expect"])), repr(got)
        except _Stop:
            ok, shown = False, _SLOW
        except BaseException as e:
            ok, shown = False, type(e).__name__ + ": " + _cut(str(e), 120)
        if watch is None and not ok:
            return ended(i, shown)
        if watch == i:
            return ended(i, shown)
        if shown == _SLOW and st["n"] > budget:
            st["n"] = 0  # an earlier check ran forever; give the watched one its own budget
        if costs is not None:
            costs.append(st["n"])
        last = shown
    return ended(None, last)


# ---------- candidate edits ----------
class _Edit:
    """Replace src[a:b] with text. line = the learner's line it changes; ins = line number of an added line."""

    def __init__(self, a, b, text, line, cost, ins=None, swap=None):
        self.a, self.b, self.text, self.line, self.cost, self.ins, self.swap = a, b, text, line, cost, ins, swap


class _Source:
    def __init__(self, code):
        self.code, self.tree = code, _ast.parse(code)
        self.rows = code.split("\n")
        self.starts, pos = [], 0
        for r in self.rows:
            self.starts.append(pos)
            pos += len(r) + 1

    def pos(self, line, col):  # ast columns count UTF-8 bytes
        return self.starts[line - 1] + len(self.rows[line - 1].encode()[:col].decode())

    def span(self, n):
        return self.pos(n.lineno, n.col_offset), self.pos(n.end_lineno, n.end_col_offset)

    def text(self, n):
        a, b = self.span(n)
        return self.code[a:b]


_SCOPES = (_ast.FunctionDef, _ast.AsyncFunctionDef)


def _scopes(tree):
    """{qualified name: node} for the module and every function or method."""
    out = {"": tree}

    def walk(node, prefix):
        for c in _ast.iter_child_nodes(node):
            if isinstance(c, _SCOPES + (_ast.ClassDef,)):
                name = prefix + c.name
                if not isinstance(c, _ast.ClassDef):
                    out[name] = c
                walk(c, name + ".")
            else:
                walk(c, prefix)
    walk(tree, "")
    return out


def _own(node):
    """Nodes inside a scope, in source order, without the bodies of functions and classes nested in it."""
    for c in _ast.iter_child_nodes(node):
        yield c
        if not isinstance(c, _SCOPES + (_ast.ClassDef,)):
            yield from _own(c)


def _names(node):
    """(parameters, other assigned names in order) of a scope."""
    params = []
    if isinstance(node, _SCOPES):
        a = node.args
        params = [x.arg for x in a.posonlyargs + a.args + a.kwonlyargs + [y for y in (a.vararg, a.kwarg) if y]]
    found = sorted({(n.lineno, n.col_offset, n.id) for n in _own(node)
                    if isinstance(n, _ast.Name) and isinstance(n.ctx, _ast.Store)})
    local = []
    for _, _, name in found:
        if name not in local and name not in params:
            local.append(name)
    return params, local


def _blocks(node):
    for n in [node, *_own(node)]:
        for f in ("body", "orelse", "finalbody"):
            b = getattr(n, f, None)
            if isinstance(b, list) and b and isinstance(b[0], _ast.stmt):
                yield n, f, b


_OPS = {"<": ["<=", ">", ">="], "<=": ["<", ">=", ">"], ">": [">=", "<", "<="], ">=": [">", "<=", "<"],
        "==": ["!=", ">=", "<="], "!=": ["=="], "is": ["is not", "=="], "is not": ["is"], "in": ["not in"], "not in": ["in"],
        "+": ["-", "*"], "-": ["+"], "*": ["**", "+"], "**": ["*"], "/": ["//", "*"], "//": ["/", "%"], "%": ["//"],
        "+=": ["=", "-=", "*="], "-=": ["+="], "*=": ["+=", "**="], "/=": ["//="], "//=": ["/=", "%="], "%=": ["//="],
        "and": ["or"], "or": ["and"], "&": ["|", "^"], "|": ["&", "^"], "^": ["|"]}
_TWINS = {"append": "extend", "extend": "append", "upper": "lower", "lower": "upper", "min": "max", "max": "min",
          "startswith": "endswith", "endswith": "startswith", "keys": "values", "values": "keys",
          "union": "intersection", "intersection": "union", "any": "all", "all": "any", "lstrip": "strip", "rstrip": "strip"}


def _mutations(src):
    """Small edits that undo common beginner mistakes."""
    out = []

    def rep(n, text, cost):
        a, b = src.span(n)
        if "\n" not in src.code[a:b]:
            out.append(_Edit(a, b, text, n.lineno, cost))

    def operator(left, right, cost):
        a, b = src.span(left)[1], src.span(right)[0]
        gap = src.code[a:b]
        m = _re.search(r"is\s+not\b|not\s+in\b|\bis\b|\bin\b|\band\b|\bor\b|[-+*/%<>=!&|^]+", gap)
        if m and "\n" not in gap:
            for new in _OPS.get(_re.sub(r"\s+", " ", m.group()), []):
                out.append(_Edit(a + m.start(), a + m.end(), new, left.end_lineno, cost))

    def nudge(e, cost=0.35):
        s = src.text(e)
        if isinstance(e, _ast.Constant):
            return
        if isinstance(e, (_ast.Name, _ast.Call, _ast.Attribute, _ast.Subscript, _ast.BinOp)):
            rep(e, s + " + 1", cost)
            rep(e, s + " - 1", cost)

    for scope in _scopes(src.tree).values():
        params, local = _names(scope)
        names = params + local
        for n in _own(scope):
            if isinstance(n, _ast.Compare):
                for l, r in zip([n.left, *n.comparators], n.comparators):
                    operator(l, r, 0.25)
                    nudge(r, 0.45)
            elif isinstance(n, _ast.BinOp):
                operator(n.left, n.right, 0.3)
                a, b = src.span(n)
                for side in (n.left, n.right):
                    rep(n, src.text(side), 0.5)
            elif isinstance(n, _ast.AugAssign):
                operator(n.target, n.value, 0.3)
            elif isinstance(n, _ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], _ast.Name):
                a, b = src.span(n.targets[0])[1], src.span(n.value)[0]
                if src.code[a:b].strip() == "=":
                    out.append(_Edit(a, b, " += ", n.lineno, 0.4))
            elif isinstance(n, _ast.BoolOp):
                for l, r in zip(n.values, n.values[1:]):
                    operator(l, r, 0.3)
            elif isinstance(n, _ast.UnaryOp) and isinstance(n.op, (_ast.Not, _ast.USub)):
                rep(n, src.text(n.operand), 0.4)
            elif isinstance(n, _ast.Constant):
                if isinstance(n.value, bool):
                    rep(n, str(not n.value), 0.3)
                elif isinstance(n.value, int):
                    for v in dict.fromkeys((n.value + 1, n.value - 1, 0, 1)):
                        if v != n.value:
                            rep(n, str(v), 0.35)
            elif isinstance(n, _ast.Name) and isinstance(n.ctx, _ast.Load):
                if n.id in _TWINS:
                    rep(n, _TWINS[n.id], 0.4)
                elif n.id in names:
                    for other in names:
                        if other != n.id:
                            rep(n, other, 0.5)
            elif isinstance(n, _ast.Attribute) and n.attr in _TWINS:
                a, b = src.span(n)
                if src.code[a:b].endswith(n.attr):
                    out.append(_Edit(b - len(n.attr), b, _TWINS[n.attr], n.end_lineno, 0.4))
            elif isinstance(n, _ast.Slice):
                for e in (n.lower, n.upper):
                    if e:
                        nudge(e)
            if isinstance(n, _ast.Subscript) and not isinstance(n.slice, (_ast.Slice, _ast.Tuple)):
                nudge(n.slice)
            if isinstance(n, (_ast.If, _ast.While)):
                rep(n.test, f"not ({src.text(n.test)})", 0.45)
            if isinstance(n, _ast.Return) and n.value:
                nudge(n.value, 0.45)
            if isinstance(n, _ast.Call) and isinstance(n.func, _ast.Name) and n.func.id == "range" and not n.keywords:
                args = [src.text(a) for a in n.args]
                for a in n.args:
                    nudge(a, 0.25)
                if len(args) == 1:
                    rep(n, f"range(1, {args[0]})", 0.3)
                    rep(n, f"range(1, {args[0]} + 1)", 0.3)
                elif len(args) == 2:
                    rep(n, f"range({args[1]})", 0.35)
            if isinstance(n, _ast.Expr) and isinstance(n.value, _ast.Call):
                f, s = n.value.func, src.text(n.value)
                if isinstance(scope, _SCOPES):
                    rep(n, "return " + s, 0.3)
                    if isinstance(f, _ast.Name) and f.id == "print" and len(n.value.args) == 1:
                        rep(n, "return " + src.text(n.value.args[0]), 0.2)
                if isinstance(f, _ast.Attribute) and isinstance(f.value, _ast.Name):
                    rep(n, f"{f.value.id} = {s}", 0.3)

        for parent, field, block in _blocks(scope):
            for i, s in enumerate(block):
                row = src.rows[s.lineno - 1]
                ind = len(row) - len(row.lstrip())
                if row[:ind].strip() or src.pos(s.lineno, s.col_offset) != src.starts[s.lineno - 1] + ind:
                    continue  # not at the start of its line
                a, b = src.starts[s.lineno - 1], src.span(s)[1]
                seg = src.code[a:b]
                if i == len(block) - 1 and i > 0 and isinstance(parent, (_ast.For, _ast.While, _ast.If, _ast.With)):
                    cut = ind - parent.col_offset
                    out.append(_Edit(a, b, "\n".join(r[cut:] if not r[:cut].strip() else r for r in seg.split("\n")), s.lineno, 0.2))
                nxt = block[i + 1] if i + 1 < len(block) else None
                if isinstance(s, (_ast.For, _ast.While, _ast.If)) and nxt is not None and not s.orelse and s.body[0].lineno > s.lineno:
                    na, nb = src.starts[nxt.lineno - 1], src.span(nxt)[1]
                    pad = " " * (s.body[0].col_offset - s.col_offset)
                    out.append(_Edit(na, nb, "\n".join(pad + r if r.strip() else r for r in src.code[na:nb].split("\n")), nxt.lineno, 0.3))
                    if isinstance(s, _ast.If) and isinstance(nxt, _ast.If):
                        p = src.span(nxt)[0]
                        out.append(_Edit(p, p + 2, "elif", nxt.lineno, 0.25))
                if nxt is not None and s.lineno == s.end_lineno and nxt.lineno == nxt.end_lineno == s.lineno + 1:
                    na, nb = src.starts[nxt.lineno - 1], src.span(nxt)[1]
                    out.append(_Edit(a, nb, src.code[na:nb] + src.code[b:na] + seg, s.lineno, 0.35, swap=(s.lineno, nxt.lineno)))
                if not isinstance(s, _SCOPES + (_ast.ClassDef, _ast.Import, _ast.ImportFrom)) and s.lineno == s.end_lineno:
                    rep(s, "pass", 0.8)
        if isinstance(scope, _SCOPES) and not isinstance(scope.body[-1], _ast.Return) and scope.end_lineno > scope.lineno:
            pad = " " * scope.body[0].col_offset
            for v in reversed(local or params):
                out.append(_insert(src, scope.end_lineno, f"{pad}return {v}", 0.2))
    return out


def _insert(src, after, row, cost):
    """Add a line below line `after` (0 = at the top)."""
    if after >= len(src.rows):
        end = len(src.code)
        return _Edit(end, end, "\n" + row, after, cost, ins=after + 1)
    p = src.starts[after]
    return _Edit(p, p, row + "\n", max(after, 1), cost, ins=after + 1)


def _borrowed(src, model):
    """Lines of the model solution, with its names translated to the learner's, placed in the learner's code."""
    out = []
    mine, theirs = _scopes(src.tree), _scopes(model.tree)
    top = set(dir(_bi)) | {x.id for x in _own(src.tree) if isinstance(x, _ast.Name)}
    for n in _own(src.tree):
        if isinstance(n, _SCOPES + (_ast.ClassDef,)):
            top.add(n.name)
        elif isinstance(n, (_ast.Import, _ast.ImportFrom)):
            top |= {(x.asname or x.name).split(".")[0] for x in n.names}
    for key, scope in mine.items():
        other = theirs.get(key)
        if other is None:
            continue
        (p1, l1), (p2, l2) = _names(scope), _names(other)
        names = dict(zip(p2, p1))
        left = [x for x in l1 if x not in l2]
        for x in l2:
            names[x] = x if x in l1 else left.pop(0) if left else x
        known = top | set(p1) | set(l1)

        def translated(n):
            """(source text, uses only names the learner has)"""
            a, b = model.span(n)
            text, ok, bound = model.code[a:b], True, set()
            marks = [x for x in _ast.walk(n) if isinstance(x, _ast.Name)]
            for x in marks:
                if not isinstance(x.ctx, _ast.Load):
                    bound.add(names.get(x.id, x.id))
            for x in sorted(marks, key=lambda x: model.span(x)[0], reverse=True):
                new = names.get(x.id, x.id)
                if isinstance(x.ctx, _ast.Load) and new not in known and new not in bound:
                    ok = False
                s, e = model.span(x)
                if text[s - a:e - a] == x.id:
                    text = text[:s - a] + new + text[e - a:]
            if "\n" in text:
                text = " ".join(r.strip() for r in text.split("\n"))
            return text, ok

        def similar(x, y):
            return _dl.SequenceMatcher(None, x, y, autojunk=False).ratio()

        compound = (_ast.For, _ast.While, _ast.If, _ast.With, _ast.Try) + _SCOPES + (_ast.ClassDef,)
        a_simple, a_heads, b_simple, b_heads = [], [], [], []
        for sc, simple, heads in ((scope, a_simple, a_heads), (other, b_simple, b_heads)):
            for n in _own(sc):
                if isinstance(n, _ast.stmt) and not isinstance(n, compound):
                    simple.append(n)
                elif isinstance(n, (_ast.If, _ast.While, _ast.IfExp)):
                    heads.append(("test", n.test))
                elif isinstance(n, _ast.For):
                    heads.append(("iter", n.iter))
        lines = [(t, n) for n in b_simple for t, ok in [translated(n)] if ok]
        for n in a_simple:
            a, b = src.span(n)
            old = src.code[a:b]
            tail = "\n" * old.count("\n")
            for t, m in lines:
                if t != old and not isinstance(m, (_ast.Import, _ast.ImportFrom)):
                    out.append(_Edit(a, b, t + tail, n.lineno, 0.05 + 0.9 * (1 - similar(old, t)) + (0 if type(m) is type(n) else 0.2)))
        for kind, n in a_heads:
            a, b = src.span(n)
            old = src.code[a:b]
            for k2, m in b_heads:
                t, ok = translated(m)
                if ok and k2 == kind and t != old and "\n" not in old:
                    out.append(_Edit(a, b, t, n.lineno, 0.05 + 0.9 * (1 - similar(old, t))))
        if isinstance(scope, _SCOPES) and isinstance(other, _SCOPES) and len(scope.args.defaults) == len(other.args.defaults):
            for x, y in zip(scope.args.defaults, other.args.defaults):
                if src.text(x) != model.text(y):
                    out.append(_Edit(*src.span(x), model.text(y), x.lineno, 0.1))
        have = {src.text(n) for n in a_simple}
        for parent, field, block in _blocks(scope):
            if block[0].lineno == getattr(parent, "lineno", 0):
                continue
            pad = " " * block[0].col_offset
            spots = [block[0].lineno - 1] + [s.end_lineno for s in block]
            for t, m in lines:
                if t not in have and t not in ("pass", "..."):
                    for at in spots:
                        out.append(_insert(src, at, pad + t, 0.6))
    return out


def _apply(code, edits):
    for e in sorted(edits, key=lambda e: e.a, reverse=True):
        code = code[:e.a] + e.text + code[e.b:]
    return code


def _find_fix(code, solution, tests, budget, deadline, costs):
    # try each candidate on the quick checks first; only the few that pass run the heavy ones (100,000 items...)
    each = [b - a for a, b in zip([0] + costs, costs)]
    light = [t for t, c in zip(tests, each) if c <= 500]
    quick = min(sum(c for c in each if c <= 500) * 20 + 1000, budget)
    src = _Source(code)
    edits = sorted(_borrowed(src, _Source(solution)) + _mutations(src), key=lambda e: e.cost)
    seen = {code}

    def works(es):
        new = _apply(code, es)
        if new in seen:
            return False
        seen.add(new)
        try:
            if 0 < len(light) < len(tests) and _run(new, light, quick, deadline)[0] is not None:
                return False
            return _run(new, tests, budget, deadline)[0] is None
        except (SyntaxError, ValueError):
            return False

    for e in edits:
        if _time.monotonic() > deadline:
            return None
        if works([e]):
            return [e]
    # two mistakes at once: pairs of the likeliest edits on different lines
    best = [e for e in edits if e.cost < 0.55 and e.ins is None and e.swap is None][:70]
    for j in range(len(best)):
        for i in range(j):
            if _time.monotonic() > deadline:
                return None
            x, y = best[i], best[j]
            if x.line != y.line and (x.b <= y.a or y.b <= x.a) and works([x, y]):
                return [x, y]
    return None


# ---------- comparing two runs ----------
def _split(a, b, printed):
    """Index of the first step where two runs differ, or None."""
    keys = ("k", "l", "fn", "d", "vars") + (("out",) if printed else ())
    for i in range(max(len(a), len(b))):
        if i >= len(a) or i >= len(b):
            return i
        x, y = a[i], b[i]
        if any(x[k] != y[k] for k in keys) or x.get("ret") != y.get("ret") or x.get("err") != y.get("err"):
            return i
    return None


def _say(a, b, i, rows):
    """(kind, sentence, names that differ) for the split at step i. Text in backticks is code."""
    x = a[i] if i < len(a) else None
    y = b[i] if i < len(b) else None
    prev = a[i - 1] if i else None

    def where(s):
        return f"line {s['l']}" if s["l"] else "the missing line"

    if x and y and x["l"] == y["l"] and x["k"] == y["k"]:
        if x.get("err") and not y.get("err"):
            return "error", f"Line {x['l']} crashes in your code with `{_cut(x['err'])}`. In the correct run it works.", []
        names = [n for n in dict.fromkeys([*x["vars"], *y["vars"]]) if x["vars"].get(n) != y["vars"].get(n)]
        if names:
            n = names[0]
            mine, right = x["vars"].get(n), y["vars"].get(n)
            head = "When " + f"`{x['fn']}` is called" if x["k"] == "call" else f"After line {x['l']}"
            if mine is None:
                return "value", f"{head}, `{n}` should be `{_cut(right)}`, but your code hasn't set it.", names
            if right is None:
                return "value", f"{head}, your code sets `{n}` to `{_cut(mine)}`. The correct run doesn't set it here.", names
            return "value", f"{head}, `{n}` is `{_cut(mine)}` in your code. It should be `{_cut(right)}`.", names
        if x.get("ret") != y.get("ret"):
            if x["ret"] == "None" and not rows[x["l"] - 1].strip().startswith("return"):
                want = f" It should return `{_cut(y['ret'])}`." if y.get("ret") else ""
                return "return", f"Your function ends after line {x['l']} without returning a value, so Python gives back `None`.{want}", []
            if y.get("ret") is None:
                return "return", f"Line {x['l']} ends your function with `{_cut(x['ret'])}`. The correct run keeps going.", []
            if x.get("ret") is None:
                return "return", f"The correct run returns `{_cut(y['ret'])}` at line {x['l']}. Your code keeps going.", []
            return "return", f"Line {x['l']} returns `{_cut(x['ret'])}`. It should return `{_cut(y['ret'])}`.", []
        if x["out"] != y["out"]:
            return "print", f"Line {x['l']} prints something different from the correct run.", []
        return "error", f"Line {x['l']} should crash here (that is what the check asks for), but your code carries on.", []
    after = f"As soon as `{prev['fn']}` is called" if prev and prev["k"] == "call" else f"After line {prev['l']}" if prev and prev["l"] else "At the start"
    if x and y:
        if not y["l"]:
            return "missing", f"{after}, one more line should run. Your code is missing it.", []
        if prev and prev["l"] and prev["d"] == x["d"] and _re.match(r"\s*(if|elif|while|for)\b", rows[prev["l"] - 1]):
            return "branch", f"Line {prev['l']} makes a different choice: your code goes to {where(x)}, the correct run goes to {where(y)}.", []
        return "branch", f"{after}, your code goes to {where(x)}. The correct run goes to {where(y)}.", []
    if y:
        return "stop", f"{after}, your code stops. The correct run still has work to do.", []
    return "extra", f"{after}, the correct run is finished, but your code keeps going.", []


def _pack(steps, lo, hi, stdout):
    out = []
    for s in steps[lo:hi]:
        r = {"l": s["l"], "k": s["k"], "fn": s["fn"], "vars": {k: _cut(v) for k, v in s["vars"].items()}}
        for k in ("ret", "err"):
            if k in s:
                r[k] = _cut(s[k])
        if stdout:
            r["out"] = s["out"]
        out.append(r)
    return out


def find_mistake(code, solution, tests, seconds=_SEARCH_S):
    """Explain a wrong answer. Returns a dict (see Mistake in src/lib/runners.ts)."""
    start = _time.monotonic()
    far = start + 2.5
    code = code.replace("\r\n", "\n").replace("\t", "    ")
    try:
        _ast.parse(code)
    except SyntaxError as e:
        return {"mode": "none", "say": f"Python can't read line {e.lineno} yet: {e.msg}. Fix that first."}
    costs = []
    bad, _, cost = _run(solution, tests, 10**6, start + 5, costs=costs)
    if bad is not None:
        return {"mode": "none", "say": "The checks in this exercise are too big to replay step by step. Show solution can help here."}
    budget = max(cost * 2, min(cost * 20, 200_000)) + 3000

    first, got, _ = _run(code, tests, budget, far)
    if first is None:
        return {"mode": "none", "say": "Your code passed when we ran it again, so there is nothing to compare. Press Submit once more."}
    # trace the failing check that is easiest to follow: a short run, but not a trivial one (an empty list...)
    def effort(steps):
        return len(steps) if len(steps) >= 7 else 40 - len(steps)

    if first == -1:
        pick, mine = -1, _run(code, tests, budget, far, watch=-1)[2]
    else:
        pick = mine = None
        for i in range(first, min(len(tests), first + 8)):
            if _time.monotonic() > start + 1.5 and mine is not None:
                break
            on, g, steps = _run(code, tests, budget, far, watch=i)
            try:
                ok = _same(_ast.literal_eval(g), _ast.literal_eval(tests[i]["expect"]))
            except (ValueError, SyntaxError):
                ok = False
            if ok or (steps and mine and effort(steps) >= effort(mine)):
                continue
            if steps or mine is None:
                pick, mine, got = i, steps, g
    watch = pick
    if not mine:  # the check only reads values the code made while loading, or its printed output
        watch, mine = -1, _run(code, tests, budget, far, watch=-1)[2]
    test = tests[pick] if pick >= 0 else None
    base = {"test": test["expr"] if test else None, "expect": _cut(test["expect"], 200) if test else None, "got": _cut(got, 200)}
    printed = bool(test and test["expr"] == "stdout")
    rows = code.split("\n")

    fix = _find_fix(code, solution, tests, budget, start + seconds, costs)
    if fix:
        fixed = _apply(code, fix)
        right = _run(fixed, tests, budget * 2, _time.monotonic() + 2, watch=watch)[2]
        ins = next((e.ins for e in fix if e.ins), None)
        swap = next((dict([e.swap, e.swap[::-1]]) for e in fix if e.swap), {})
        for s in right:  # line numbers of the fixed code -> the learner's lines (0 = the added line)
            if ins and s["l"] >= ins:
                s["l"] = 0 if s["l"] == ins else s["l"] - 1
            s["l"] = swap.get(s["l"], s["l"])
        at = _split(mine, right, printed)
        if at is not None:
            kind, say, names = _say(mine, right, at, rows)
            lo = max(0, at - _KEEP_BEFORE)
            new = fixed.split("\n")
            changes = []
            for e in fix:
                if e.ins:
                    changes.append({"line": e.ins - 1, "add": True, "old": "", "new": new[e.ins - 1]})
                elif e.swap:
                    changes += [{"line": n, "end": n, "old": rows[n - 1], "new": new[n - 1]} for n in e.swap]
                else:
                    lo_, hi_ = code.count("\n", 0, e.a), code.count("\n", 0, e.b) + 1  # edits keep the line count
                    more = 1 if ins and lo_ + 1 >= ins else 0
                    changes.append({"line": lo_ + 1, "end": hi_, "old": "\n".join(rows[lo_:hi_]),
                                    "new": "\n".join(new[lo_ + more:hi_ + more]).rstrip()})
            return {**base, "mode": "fix", "code": code, "fixes": sorted(changes, key=lambda c: c["line"]),
                    "kind": kind, "say": say, "names": names, "at": at - lo, "skipped": lo, "same": at,
                    "yours": _pack(mine, lo, at + _KEEP_AFTER, printed), "right": _pack(right, lo, at + _KEEP_AFTER, printed)}

    right = _run(solution, tests, 10**6, _time.monotonic() + 2, watch=watch)[2]
    last = mine[-1] if mine else None
    if got == _SLOW:
        say = "Your code did not finish on this check. Look for a loop that never ends: which value should change, and doesn't?"
    elif last and last.get("err"):
        say = f"Your code crashes on line {last['l']} with `{last['err']}`."
    elif last and last.get("ret") == "None" and test and test["expect"] != "None" and last["k"] == "line" \
            and not rows[last["l"] - 1].strip().startswith("return"):
        say = "Your function ends without returning a value, so Python gives back `None`."
    else:
        say = "There is no single line to blame: your code needs more than a small fix. Compare both runs on the same check."
    return {**base, "mode": "both", "code": code, "solution": solution, "say": say,
            "yours": _pack(mine, 0, 200, printed), "right": _pack(right, 0, 200, printed)}
