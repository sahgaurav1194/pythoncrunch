"""Turns running Python into pictures: arrays with pointers, linked lists, trees, graphs, heaps, grids, call trees.

Shared by scripts/pics.py (chapter pictures, recorded at build time), scripts/trace.py (Python chapters)
and the in-browser visualizer (Pyodide). Only the standard library.

Every picture is read from the real values while the code runs; nothing is drawn by hand. The output is
  {"views": [view, ...], "ticks": [{"l": [lines], "s": caption, "v": [indexes into views], "o": new output}]}
See src/components/Picture.tsx for how each kind of view is drawn.
"""
import ast
import collections
import json
import math
import re
import sys
import types

MAX_CELLS, MAX_ROWS, MAX_VIEWS, MAX_CALLS = 16, 9, 5, 26
NODE_LINKS = ("next", "prev", "left", "right", "children", "kids")
NODE_LABELS = ("val", "value", "v", "key", "k", "data", "name", "ch", "char", "item")
PAIRS = [("lo", "hi"), ("left", "right"), ("l", "r"), ("start", "i"), ("start", "end"), ("low", "high"), ("lo", "j")]
EDGE_LISTS = {"edges", "roads", "links", "times", "prereqs", "flights", "pairs_of"}
PICKED_EDGES = {"mst", "used", "chosen", "picked"}
PARENTS = {"p", "parent", "parents"}
SCALAR = (int, float, str, bool, type(None), complex)
LOSSES = re.compile(r"^(loss|cost|err|error|mse|acc|total_loss|val_loss|train_loss|ep_loss|epoch_loss)$")
PURE_CALLS = {"len": len, "min": min, "max": max, "abs": abs, "ord": ord, "int": int, "str": str, "sum": sum}


class NoValue(Exception):
    pass


def lab(v, n=14):
    """A short label for any value."""
    if isinstance(v, bool) or v is None:
        return str(v)
    if isinstance(v, int):
        s = str(v)
    elif isinstance(v, float):
        s = "nan" if v != v else "∞" if v == math.inf else "-∞" if v == -math.inf else str(int(v)) + ".0" if v == int(v) and abs(v) < 1e6 else f"{v:.4g}"
    elif isinstance(v, str):
        s = v if v else "''"
        s = s.replace("\n", "⏎").replace(" ", "␣") if len(s) <= 1 or not s.strip() else s.replace("\n", "⏎")
    elif isinstance(v, (tuple, list)):
        m = max(8, n // 2)
        o, c = ("(", ")") if isinstance(v, tuple) else ("[", "]")
        s = o + ", ".join(lab(x, m) for x in list(v)[:5]) + (", …" if len(v) > 5 else "") + c
    elif isinstance(v, (set, frozenset)):
        s = "{" + ", ".join(sorted((lab(x, 8) for x in v), key=str)[:5]) + (", …" if len(v) > 5 else "") + "}"
    elif isinstance(v, dict):
        s = "{" + ", ".join(f"{lab(k, max(6, n // 4))}: {lab(x, max(6, n // 3))}" for k, x in list(v.items())[:3]) + (", …" if len(v) > 3 else "") + "}"
    elif isinstance(v, (types.FunctionType, types.BuiltinFunctionType, types.MethodType)):
        s = f"{v.__name__}()" if v.__name__ != "<lambda>" else "function"
    elif isinstance(v, type):
        s = v.__name__
    elif isinstance(v, types.GeneratorType):
        s = "generator"
    elif (a := attrs(v)) is not None:
        s = next((lab(a[k], 8) for k in NODE_LABELS if k in a and isinstance(a[k], SCALAR)), type(v).__name__) if is_node(v) else type(v).__name__
    elif hasattr(v, "item") and getattr(v, "ndim", 1) == 0:
        try:
            return lab(v.item(), n)
        except Exception:  # noqa: BLE001
            s = type(v).__name__
    elif isinstance(getattr(v, "name", None), str) and not isinstance(v, types.ModuleType):
        s = v.name
    else:
        s = type(v).__name__
    return s if len(s) <= n else s[: n - 1] + "…"


def attrs(v):
    """Instance attributes of a plain class written in the lesson (or its hidden setup)."""
    t = type(v)
    if t.__module__ not in ("__main__", "builtins") or isinstance(v, (type, BaseException)) or t in (object,) or t.__module__ == "builtins":
        return None
    d = getattr(v, "__dict__", None)
    if isinstance(d, dict):
        return d
    out = {}
    for k in t.__mro__:
        s = k.__dict__.get("__slots__", ())
        for n in [s] if isinstance(s, str) else s:
            try:
                out[n] = object.__getattribute__(v, n)
            except AttributeError:
                pass
    return out or None


def is_node(v):
    a = attrs(v)
    return a is not None and not isinstance(v, (list, dict, tuple, set, str, int, float)) and any(k in a for k in NODE_LINKS)


def is_trie(d):
    if not isinstance(d, dict) or not d:
        return False
    seen_dict = False
    for k, x in d.items():
        if not isinstance(k, str) or len(k) != 1 or not (isinstance(x, dict) or x is True or x is None or isinstance(x, (int, str))):
            return False
        if isinstance(x, dict):
            seen_dict = True
            if x and not is_trie(x) and any(len(str(q)) != 1 for q in x):
                return False
    return seen_dict and all(isinstance(x, dict) or k in "$*#." for k, x in d.items())


def targets_of(vals):
    """Neighbours in one adjacency entry: [(node, weight or None)], or None if it is not one."""
    out = []
    items = vals.items() if isinstance(vals, dict) else vals
    for x in items:
        if isinstance(x, tuple) and len(x) == 2:
            a, b = x
            if isinstance(a, (int, float)) and isinstance(b, str):
                out.append((b, a))
            elif isinstance(b, (int, float)) and isinstance(a, (str, int)):
                out.append((a, b))
            else:
                return None
        elif isinstance(x, (str, int)) and not isinstance(x, bool):
            out.append((x, None))
        else:
            return None
    return out


def adjacency(d, name):
    """(nodes, [(a, b, w)]) when a dict looks like a graph."""
    if not isinstance(d, dict) or not 1 < len(d) <= 14 and not (d and name in ("g", "graph", "adj")):
        return None
    if not all(isinstance(k, (str, int)) and not isinstance(k, bool) for k in d):
        return None
    edges, nodes, kinds = [], list(d), set()
    for k, vals in d.items():
        if not isinstance(vals, (list, tuple, set, frozenset, dict)):
            return None
        t = targets_of(sorted(vals, key=str) if isinstance(vals, (set, frozenset)) else vals)
        if t is None:
            return None
        for b, w in t:
            kinds.add(type(b))
            if b not in nodes:
                nodes.append(b)
            edges.append((k, b, w))
    named = name.split(".")[-1] in ("g", "graph", "adj", "deps", "neighbors", "neighbours", "roads")
    if len(nodes) > 14 or not (named or (edges and all(b in d for _, b, _ in edges))):
        return None
    return nodes, edges


def edge_list(v, name):
    """Same for a list of (a, b[, weight]) or (weight, a, b) tuples named like edges."""
    if name.split(".")[-1] not in EDGE_LISTS or not isinstance(v, (list, tuple)) or not v or len(v) > 24:
        return None
    nodes, edges = [], []
    for e in v:
        if not isinstance(e, (tuple, list)) or len(e) not in (2, 3):
            return None
        w = None
        if len(e) == 3:
            if name.split(".")[-1] == "edges" and isinstance(e[0], (int, float)) and not (isinstance(e[2], float) or isinstance(e[1], str) != isinstance(e[2], str) ):
                w, a, b = e
            else:
                a, b, w = e
        else:
            a, b = e
        if not isinstance(a, (str, int)) or not isinstance(b, (str, int)):
            return None
        for x in (a, b):
            if x not in nodes:
                nodes.append(x)
        edges.append((a, b, w))
    return (nodes, edges) if 1 < len(nodes) <= 14 else None


class Scope:
    """What one function (or the module) does with its names, read from the source once."""

    def __init__(self, node, name):
        self.name = name
        self.node = node
        self.names, self.index, self.index2, self.loops, self.heaps, self.popped, self.iterated = [], {}, {}, {}, set(), set(), set()
        self.fixed = {}
        body = node.body if isinstance(node.body, list) else [node.body]
        params = [a.arg for a in getattr(getattr(node, "args", None), "args", [])]
        self.names += params
        self.params = params
        todo = collections.deque(body)
        while todo:
            n = todo.popleft()
            if isinstance(n, (ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef)):
                continue  # its own scope
            self.look(n)
            todo.extendleft(reversed(list(ast.iter_child_nodes(n))))
        self.recursive = any(isinstance(x, ast.Call) and (getattr(x.func, "id", None) == name or getattr(x.func, "attr", None) == name)
                             for b in body for x in ast.walk(b))

    def look(self, n):
        src = key_of(n)
        if src and src not in self.names:
            self.names.append(src)
        if isinstance(n, ast.Subscript):
            arr = key_of(n.value)
            if arr and isinstance(n.slice, ast.Name):
                self.index.setdefault(arr, [])
                if n.slice.id not in self.index[arr]:
                    self.index[arr].append(n.slice.id)
            if arr and isinstance(n.slice, ast.BinOp) and isinstance(n.slice.op, ast.Sub) and isinstance(n.slice.left, ast.Name) and isinstance(n.slice.right, ast.Name):
                self.fixed[arr] = (n.slice.left.id, n.slice.right.id)  # nums[i - k]: a window of k ending at i
            if arr and not isinstance(n.slice, ast.Slice):
                self.iterated.add(arr)
            if isinstance(n.value, ast.Subscript) and (arr := key_of(n.value.value)):
                self.index2.setdefault(arr, []).append((n.value.slice, n.slice))
        if isinstance(n, ast.For):
            it, t = n.iter, n.target
            pos = None
            if isinstance(it, ast.Call) and getattr(it.func, "id", "") == "enumerate" and it.args:
                arr = key_of(it.args[0])
                if arr and isinstance(t, ast.Tuple) and len(it.args) == 1:
                    pos = (arr, ast.unparse(t.elts[0]))
                    self.iterated.add(arr)
            elif key_of(it):
                pos = (key_of(it), ast.unparse(t))
                self.iterated.add(pos[0])
            self.loops[n.lineno] = pos
        if isinstance(n, ast.Call):
            f = n.func
            fn = getattr(f, "attr", getattr(f, "id", ""))
            if fn.startswith("heap") and n.args and (a := key_of(n.args[0])):
                self.heaps.add(a)
            if isinstance(f, ast.Attribute) and f.attr in ("pop", "popleft") and (a := key_of(f.value)) and (not n.args or f.attr == "popleft"):
                self.popped.add(a)


def key_of(n):
    """'nums' or 'self.items' for a name or a one-level attribute."""
    if isinstance(n, ast.Name):
        return n.id
    if isinstance(n, ast.Attribute) and isinstance(n.value, ast.Name):
        return f"{n.value.id}.{n.attr}"
    return None


class Painter:
    """Collects ticks while the code runs. ext: hooks for library objects (scripts/pics.py)."""

    def __init__(self, code, filename, ext=None, budget=36, per_call=26, hide=(), only=None, kinds=None, show=(), ptrs=None):
        self.filename, self.ext, self.budget, self.per_call = filename, ext, budget, per_call
        self.hide, self.only, self.kinds = set(hide), only, kinds or {}
        self.code, self.show, self.extra_ptrs = code, list(show), ptrs or {}
        self.tree = ast.parse(code)
        self.lines = {}
        self.scopes = {}
        self.module = Scope(self.tree, "<module>")
        for n in ast.walk(self.tree):
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                self.scopes[(n.name, n.lineno)] = self.scopes[(n.name, min([n.lineno] + [d.lineno for d in n.decorator_list]))] = Scope(n, n.name)
            if isinstance(n, ast.stmt):
                self.lines.setdefault(n.lineno, []).append(n)
        self.views, self.index, self.ticks = [], {}, []
        self.loss_names = {n.id for l in ast.walk(self.tree) if isinstance(l, (ast.For, ast.While)) for n in ast.walk(l) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store) and LOSSES.match(n.id)}
        self.ids, self.keep = {}, []
        self.pos = {}           # linked-list slots: id -> [x, row]
        self.rows = 0
        self.calls, self.at_call = [], {}   # recursion: [parent, label, result], frame -> call number
        self.counts = {}        # frame -> {loop line: items taken}
        self.prev = {}
        self.pending = None     # text and lines of a `for` line, joined to the next tick
        self.gap = False
        self.tracked, self.last_seen = {}, {}

    # ---------- values ----------
    def nid(self, v):
        k = id(v)
        if k not in self.ids:
            self.ids[k] = len(self.ids)
            self.keep.append(v)  # keep it alive so the id is never reused
        return self.ids[k]

    def scope(self, frame):
        c = frame.f_code
        return self.module if c.co_name == "<module>" else self.scopes.get((c.co_name, c.co_firstlineno))

    def get(self, frame, name):
        head, _, attr = name.partition(".")
        loc = frame.f_locals
        if head in loc:
            v = loc[head]
        elif head in frame.f_globals:
            v = frame.f_globals[head]
        else:
            raise NoValue
        if attr:
            a = attrs(v)
            if a is None or attr not in a:
                raise NoValue
            v = a[attr]
        return v

    def ev(self, n, frame):
        """Evaluate a side-effect-free expression, or raise NoValue."""
        if isinstance(n, ast.Constant):
            return n.value
        if isinstance(n, ast.Name):
            return self.get(frame, n.id)
        if isinstance(n, ast.Attribute):
            a = attrs(self.ev(n.value, frame))
            if a is None or n.attr not in a:
                raise NoValue
            return a[n.attr]
        if isinstance(n, ast.Subscript):
            o = self.ev(n.value, frame)
            if isinstance(n.slice, ast.Slice):
                if not isinstance(o, (list, tuple, str)) or len(o) > 200:
                    raise NoValue
                lo, hi, st = (self.ev(x, frame) if x else None for x in (n.slice.lower, n.slice.upper, n.slice.step))
                return o[lo:hi:st]
            k = self.ev(n.slice, frame)
            if isinstance(o, dict):
                if k not in o:
                    raise NoValue
                return dict.__getitem__(o, k)
            if not isinstance(o, (list, tuple, str, collections.deque)):
                raise NoValue
            return o[k]
        if isinstance(n, (ast.BinOp, ast.UnaryOp, ast.Compare)):
            kids = [n.left, n.right] if isinstance(n, ast.BinOp) else [n.operand] if isinstance(n, ast.UnaryOp) else [n.left, *n.comparators]
            vals = [self.ev(k, frame) for k in kids]
            if isinstance(n, ast.Compare) and all(isinstance(o, (ast.Is, ast.IsNot)) for o in n.ops):
                ok = True
                for op, a, b in zip(n.ops, vals, vals[1:]):
                    ok = ok and ((a is b) == isinstance(op, ast.Is))
                return ok
            plain = (int, float, str, bool, list, tuple, dict, set, type(None), collections.deque)
            if not all(isinstance(v, plain) for v in vals) or (not isinstance(n, ast.Compare) and any(isinstance(v, (list, str)) and len(v) > 100 for v in vals)):
                raise NoValue
            if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Pow, ast.LShift, ast.Mult)) and any(isinstance(v, int) and abs(v) > 10 ** 6 for v in vals):
                raise NoValue
            env = {f"_{i}": v for i, v in enumerate(vals)}
            ns = [ast.Name(f"_{i}", ast.Load()) for i in range(len(vals))]
            e = ast.BinOp(ns[0], n.op, ns[1]) if isinstance(n, ast.BinOp) else ast.UnaryOp(n.op, ns[0]) if isinstance(n, ast.UnaryOp) else ast.Compare(ns[0], n.ops, ns[1:])
            return eval(compile(ast.fix_missing_locations(ast.Expression(e)), "<pic>", "eval"), {"__builtins__": {}}, env)  # noqa: S307 - plain values only
        if isinstance(n, ast.BoolOp):
            v = None
            for x in n.values:
                v = self.ev(x, frame)
                if self.truth(v) != isinstance(n.op, ast.And):
                    return v
            return v
        if isinstance(n, (ast.Tuple, ast.List)):
            out = [self.ev(x, frame) for x in n.elts]
            return tuple(out) if isinstance(n, ast.Tuple) else out
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in PURE_CALLS and not n.keywords:
            if n.func.id in frame.f_locals or n.func.id in frame.f_globals:
                raise NoValue
            args = [self.ev(a, frame) for a in n.args]
            if not all(isinstance(a, (int, float, str, list, tuple, dict, set, collections.deque, range)) for a in args):
                raise NoValue
            return PURE_CALLS[n.func.id](*args)
        raise NoValue

    def truth(self, v):
        if isinstance(v, SCALAR) or isinstance(v, (list, tuple, dict, set, collections.deque)):
            return bool(v)
        if attrs(v) is not None and not hasattr(type(v), "__bool__") and not hasattr(type(v), "__len__"):
            return True
        raise NoValue

    def try_ev(self, n, frame):
        try:
            return True, self.ev(n, frame)
        except Exception:  # noqa: BLE001 - anything odd simply means "no caption value"
            return False, None

    def subst(self, n, frame):
        """The expression with its names replaced by their current values: nums[mid] < target -> 7 < 9."""
        me = self

        class T(ast.NodeTransformer):
            def leaf(self, node):
                ok, v = me.try_ev(node, frame)
                if ok and (isinstance(v, SCALAR) and not (isinstance(v, str) and len(v) > 16) or is_node(v)):
                    t = repr(v) if isinstance(v, str) else lab(v)
                    return ast.Name(t if not t.startswith("-") else f"({t})", ast.Load())
                return node

            visit_Name = visit_Attribute = leaf

            def visit_Subscript(self, node):
                return self.leaf(node)

            def visit_Call(self, node):
                got = self.leaf(node)
                return got if got is not node else self.generic_visit(node) if not isinstance(node.func, ast.Name) or node.args else node

            def visit_Lambda(self, node):
                return node
            visit_ListComp = visit_GeneratorExp = visit_SetComp = visit_DictComp = visit_Lambda

        import copy
        m = copy.deepcopy(n)
        if isinstance(m, ast.Call):
            m.args = [T().visit(a) for a in m.args]
        else:
            m = T().visit(m)
        return ast.unparse(m)

    # ---------- views ----------
    def arr(self, name, v, role=None, ptrs=None):
        n = len(v)
        items = list(v) if n <= MAX_CELLS else [v[i] for i in range(MAX_CELLS - 1)]
        d = {"k": "arr", "n": name, "c": [lab(x, 12) for x in items]}
        if n > MAX_CELLS:
            d["more"] = n - len(items)
        if role:
            d["role"] = role
        p = {k: i for k, i in (ptrs or {}).items() if isinstance(i, int) and not isinstance(i, bool) and -1 <= i <= len(items)}
        if p:
            d["p"] = p
            for a, b in PAIRS:
                if a in p and b in p:
                    d["win"] = [p[a], p[b]]
                    break
        return d

    def fixed_window(self, view, sc, f, name):
        if name in sc.fixed and "win" not in view and not isinstance(self.get(f, name), str):
            i, k = (f.f_locals.get(x) for x in sc.fixed[name])
            if isinstance(i, int) and isinstance(k, int) and 1 < k <= i + 1 and sc.fixed[name][0] in view.get("p", {}):
                view["win"] = [i - k + 1, i]
        return view

    def mat(self, name, v):
        rows = [list(r) for r in list(v)[:MAX_ROWS]]
        return {"k": "mat", "n": name, "c": [[lab(x, 6) for x in r[:MAX_CELLS]] for r in rows]}

    def nodes(self, roots, ptrs):
        """Linked lists and trees of lesson-defined node objects."""
        found, todo = {}, list(roots)
        while todo:
            v = todo.pop(0)
            if v is None or not is_node(v) or self.nid(v) in found or len(found) >= 24:
                continue
            a = attrs(v)
            found[self.nid(v)] = v
            for k in NODE_LINKS:
                x = a.get(k)
                todo += list(x.values()) if isinstance(x, dict) else list(x) if isinstance(x, (list, tuple)) else [x]
        if not found:
            return None
        tree = any(k in attrs(v) for v in found.values() for k in ("left", "right", "children", "kids"))
        edges = []
        for i, v in found.items():
            a = attrs(v)
            for k in NODE_LINKS:
                x = a.get(k)
                for t in (list(x.values()) if isinstance(x, dict) else list(x) if isinstance(x, (list, tuple)) else [x]):
                    if is_node(t) and self.nid(t) in found and k != "prev":
                        edges.append([i, self.nid(t), k])
        if tree:
            xy = self.tree_xy(found, [(a, b, k) for a, b, k in edges if k != "next"])
        else:
            xy = self.chain_xy(found, edges)
        out = {"k": "tree" if tree else "list",
               "nodes": [[i, self.node_label(v), *xy[i]] for i, v in found.items()], "e": [[a, b] for a, b, _ in edges]}
        p = {k: self.nid(v) if v is not None else -1 for k, v in ptrs.items() if v is None or self.nid(v) in found}
        if p:
            out["p"] = p
        return out

    @staticmethod
    def node_label(v):
        a = attrs(v)
        got = [lab(a[k], 6) for k in NODE_LABELS if k in a and isinstance(a[k], SCALAR)]
        return ":".join(dict.fromkeys(got[:2])) if got else "•"

    def chain_xy(self, found, edges):
        nxt = {a: b for a, b, k in edges if k == "next"}
        into = {}
        for a, b in nxt.items():
            into.setdefault(b, a)
        starts = [i for i in found if i not in into] + list(found)
        for s in starts:
            if s in self.pos:
                continue
            at, chain = s, []
            while at is not None and at not in self.pos and at not in chain:
                chain.append(at)
                at = nxt.get(at)
            before = into.get(s)
            if before in self.pos and (self.pos[before][0] + 1, self.pos[before][1]) not in map(tuple, self.pos.values()):
                x, row = self.pos[before][0] + 1, self.pos[before][1]
            elif self.pos and len(chain) == 1:
                x, row = 0, min(r for _, r in self.pos.values()) - 1
            else:
                x, row = 0, self.rows
                self.rows += 1
            taken = set(map(tuple, self.pos.values()))
            for c in chain:
                while (x, row) in taken:
                    x += 1
                self.pos[c] = [x, row]
                x += 1
        rows = sorted({self.pos[i][1] for i in found})
        return {i: [self.pos[i][0], rows.index(self.pos[i][1])] for i in found}

    @staticmethod
    def tree_xy(found, edges):
        kids, child = {}, set()
        for a, b, k in edges:
            if b not in child:
                kids.setdefault(a, []).append((k, b))
                child.add(b)
        xy, x = {}, [0]

        def place(i, d):
            if i in xy:
                return
            xy[i] = [0, d]
            ks = kids.get(i, [])
            if any(k in ("left", "right") for k, _ in ks) or not ks:
                for k, b in ks:
                    if k == "left":
                        place(b, d + 1)
                xy[i] = [x[0], d]
                x[0] += 1
                for k, b in ks:
                    if k == "right":
                        place(b, d + 1)
            else:
                for _, b in ks:
                    place(b, d + 1)
                xs = [xy[b][0] for _, b in ks]
                xy[i] = [(min(xs) + max(xs)) / 2, d]
        for i in found:
            if i not in child:
                place(i, 0)
        for i in found:
            place(i, 0)
        return xy

    def trie(self, name, root, ptrs):
        found, edges, todo = {}, [], [(root, "")]
        while todo and len(found) < 24:
            d, l = todo.pop(0)
            i = self.nid(d)
            if i in found:
                continue
            found[i] = (l or "•") + ("✓" if any(not isinstance(x, dict) for x in d.values()) else "")
            for k, x in d.items():
                if isinstance(x, dict):
                    edges.append((i, self.nid(x), "children"))
                    todo.append((x, k))
        edges = [e for e in edges if e[1] in found]
        xy = self.tree_xy(found, edges)
        out = {"k": "tree", "n": name, "nodes": [[i, l, *xy[i]] for i, l in found.items()], "e": [[a, b] for a, b, _ in edges]}
        p = {k: self.ids[id(v)] for k, v in ptrs.items() if id(v) in self.ids and self.ids[id(v)] in found}
        if p:
            out["p"] = p
        return out

    def forest(self, name, v):
        """Union-find parents drawn as trees."""
        items = list(enumerate(v)) if isinstance(v, list) else list(v.items())
        if not 1 < len(items) <= 14:
            return None
        keys = [k for k, _ in items]
        if not all(p in keys for _, p in items):
            return None
        edges = [(keys.index(p), i, "children") for i, (k, p) in enumerate(items) if p != k]
        xy = self.tree_xy({i: 1 for i in range(len(keys))}, edges)
        return {"k": "tree", "n": name, "nodes": [[i, lab(k, 6), *xy[i]] for i, k in enumerate(keys)], "e": [[a, b] for a, b, _ in edges]}

    def pair_trees(self, name, items):
        """Nested (left, right) tuples drawn as trees, each with a label on its root (Huffman coding)."""
        found, edges = {}, []
        def walk(t, label, path):
            i = self.nid(t) if isinstance(t, tuple) else "".join(["s", *map(str, t)]) if False else self.ids.setdefault(("leaf", t), len(self.ids))
            found[i] = lab(t, 4) + (f":{label}" if label else "") if not isinstance(t, tuple) else label or "•"
            for x, side in zip(t, ("left", "right")) if isinstance(t, tuple) else ():
                edges.append((i, walk(x, "", path + 1), side))
            return i
        for label, t in items:
            walk(t, label, 0)
        xy = self.tree_xy(found, edges)
        return {"k": "tree", "n": name, "nodes": [[i, l, *xy[i]] for i, l in found.items()], "e": [[a, b] for a, b, _ in edges]}

    def queens(self, frame):
        """The board so far, from the row and column each waiting call is trying."""
        frames = [f.f_locals for f in self.chain(frame) if "r" in f.f_locals and "c" in f.f_locals]
        n = next((f.f_locals["n"] for f in self.chain(frame) if "n" in f.f_locals), 0)
        if not n or not frames:
            return None
        cols = frames[0].get("cols") or set()
        rows = [[" "] * n for _ in range(n)]
        for l in frames:
            if l["c"] in cols:
                rows[l["r"]][l["c"]] = "♛"
        cur = frames[0]
        return {"k": "mat", "n": "board", "c": rows, **({"cur": [[cur["r"], cur["c"], "r,c"]]} if cur["r"] < n else {})}

    def graph(self, name, nodes, edges, scope_vars):
        d = {"k": "graph", "n": name, "nodes": [[lab(x, 10), 0, 0] for x in nodes]}
        at = {lab(x, 10): i for i, x in enumerate(nodes)}
        both = {(a, b) for a, b, _ in edges}
        es, seen = [], set()
        for a, b, w in edges:
            if (b, a) in seen:
                continue
            seen.add((a, b))
            es.append([at[lab(a, 10)], at[lab(b, 10)]] + ([lab(w, 6)] if w is not None else []))
        d["e"] = es
        if all((b, a) in both for a, b, _ in edges) and edges:
            d["undirected"] = 1
        cur, marks, queue, badge, badge_n, picks = {}, set(), set(), {}, "", set()
        nodeset = set(nodes)
        ints = all(isinstance(x, int) for x in nodes)
        for n, v, used in scope_vars:
            if isinstance(v, (str, int)) and not isinstance(v, bool) and v in nodeset and (used or not ints):
                cur[n] = at[lab(v, 10)]
            elif isinstance(v, (set, frozenset)) and v and all(isinstance(x, (str, int)) and x in nodeset for x in v) and not isinstance(v, dict):
                marks |= {at[lab(x, 10)] for x in v}
            elif isinstance(v, dict) and v and all(isinstance(k, (str, int)) and k in nodeset for k in v) and all(isinstance(x, SCALAR) for x in v.values()):
                if not badge:
                    badge_n = n
                    badge = {at[lab(k, 10)]: lab(x, 6) for k, x in v.items()}
            elif n in PICKED_EDGES and isinstance(v, list):
                for e in v:
                    if isinstance(e, tuple):
                        ends = [x for x in e if x in nodeset][:2]
                        picks |= {i for i, q in enumerate(es) if len(ends) == 2 and set(q[:2]) == {at[lab(x, 10)] for x in ends}}
            elif isinstance(v, (list, collections.deque)) and v and len(v) <= 14:
                got = [next((y for y in (reversed(x) if isinstance(x, tuple) else [x]) if isinstance(y, (str, int)) and y in nodeset), None) for x in v
                       if isinstance(x, (str, int, tuple))]
                if got and None not in got and used:
                    queue |= {at[lab(x, 10)] for x in got}
        cs = list(cur.values())
        hot = [i for i, e in enumerate(es) if len(cs) >= 2 and e[0] in cs and e[1] in cs]
        for k, x in (("p", cur), ("seen", sorted(marks)), ("q", sorted(queue)), ("b", badge), ("hot", hot), ("pick", sorted(picks))):
            if x:
                d[k] = x
        if badge:
            d["bn"] = badge_n
        return d

    def call_tree(self, frame):
        """The recursion so far, as [id, parent, label, result]."""
        at = None
        f = frame
        while f is not None and at is None:
            at = self.at_call.get(f)
            f = f.f_back
        if at is None:
            at = self.last_call
        if not self.calls or at is None:
            return None
        path = []
        i = at
        while i is not None:
            path.append(i)
            i = self.calls[i][0]
        root = path[-1]
        kids = [i for i in range(len(self.calls)) if self.root_of(i) == root]
        if len(kids) > MAX_CALLS:  # too big to draw whole: the live path and its finished children
            kids = sorted(set(path[:MAX_CALLS // 2]) | {i for i in kids if self.calls[i][0] in path[:4]})[:MAX_CALLS]
        if len(kids) < 2 and not self.calls[at][3]:
            return None
        ks = set(kids)
        out = {"k": "calls", "c": [[i, self.calls[i][0] if self.calls[i][0] in ks else None, self.calls[i][1]] + ([self.calls[i][2]] if self.calls[i][2] is not None else []) for i in kids],
               "at": at if self.calls[at][2] is None else None}
        return out

    def root_of(self, i):
        while self.calls[i][0] is not None:
            i = self.calls[i][0]
        return i

    def chain(self, frame):
        out, f = [], frame
        while f is not None:
            if f.f_code.co_filename == self.filename and not f.f_code.co_name.startswith("<") or f.f_code.co_name == "<module>" and f.f_code.co_filename == self.filename:
                out.append(f)
            f = f.f_back
        return out

    def snapshot(self, frame):
        """All views for the running frame: {key: view}."""
        frames = []
        names = set()
        for f in self.chain(frame):  # inner first; one frame per function, so recursion shows only the running call
            if f.f_code.co_name not in names:
                names.add(f.f_code.co_name)
                frames.append(f)
        if len(frames) > 1 and frames[-1].f_code.co_name == "<module>":
            frames.pop()
        out, seen_ids, scal, ptr_names = {}, set(), [], set()
        pool, order = [], []
        for depth, f in enumerate(frames[:3]):
            sc = self.scope(f)
            if sc is None:
                continue
            idx_names = {x for l in sc.index.values() for x in l}
            loop_names = set()
            for n in ast.walk(sc.node) if depth == 0 else ():
                if isinstance(n, ast.For):
                    loop_names |= {x.id for x in ast.walk(n.target) if isinstance(x, ast.Name)}
            for name in sc.names:
                try:
                    v = self.get(f, name)
                    if "." in name and is_node(self.get(f, name.split(".")[0])):
                        continue  # drawn inside the node
                except NoValue:
                    continue
                if name.startswith("_") or name in self.hide or (self.only and name not in self.only):
                    continue
                order.append((name, v, sc, f, depth))
                pool.append((name, v, name in idx_names or name in loop_names or name in sc.popped or name in sc.heaps))
                a = attrs(v)
                if a is not None and not is_node(v) and "." not in name:
                    for k, x in a.items():
                        full = f"{name}.{k}"
                        if full not in sc.names and not k.startswith("_"):
                            order.append((full, x, sc, f, depth))
                            pool.append((full, x, False))
        for name in self.show:
            try:
                v = self.get(frame, name)
            except NoValue:
                continue
            if not any(x[0] == name for x in order):
                order.append((name, v, self.scope(frame) or self.module, frame, 0))
        node_roots, node_ptrs = [], {}
        tries = {}
        for name, v, sc, f, depth in order:
            short = name.split(".")[-1] if name.startswith("self.") else name
            if is_node(v):
                node_roots.append(v)
                if depth == 0 or "." in name or len(frames) == 1 or short not in node_ptrs:
                    node_ptrs.setdefault(short, v)
                continue
            if v is None and depth == 0 and name not in node_ptrs and "." not in name:
                node_ptrs.setdefault(short, None)
            if isinstance(v, (list, collections.deque, dict, tuple, set)) and not isinstance(v, str):
                inner = [x for x in (v.values() if isinstance(v, dict) else v) if is_node(x) or isinstance(x, tuple) and any(is_node(y) for y in x)]
                node_roots += [y for x in inner for y in (x if isinstance(x, tuple) else [x]) if is_node(y)]
            if id(v) in seen_ids and not isinstance(v, SCALAR):
                continue
            seen_ids.add(id(v))
            view = None
            kind = self.kinds.get(name)
            loop_ptr = {}
            for line, pos in sc.loops.items():
                if pos and pos[0] == name and line in self.counts.get(f, {}):
                    c = self.counts[f][line] - 1
                    if c >= 0:
                        loop_ptr[pos[1]] = c
            if kind == "skip":
                continue
            if kind == "pairs":
                if isinstance(v, tuple):
                    out[name] = self.pair_trees(name, [("", v)])
                continue
            if self.ext and (view := self.ext(name, v)) is not None:
                if name not in sc.iterated or view["k"] not in ("ten", "table"):
                    continue
            elif isinstance(v, SCALAR):
                if isinstance(v, str) and (name in sc.iterated) and 1 < len(v) <= MAX_CELLS:
                    ptrs = self.ptrs(sc, f, name, loop_ptr)
                    view = self.arr(name, v, "str", ptrs)
                    ptr_names |= set(view.get("p", {}))
                elif "." not in name or depth == 0:
                    scal.append((name, v))
            elif isinstance(v, (list, tuple, collections.deque)):
                view = self.seq(name, v, sc, f, loop_ptr, pool)
                if view is None:
                    scal.append((name, v))
                else:
                    ptr_names |= set(view.get("p", {})) if view["k"] == "arr" else set()
            elif isinstance(v, dict):
                if not isinstance(v, dict) or len(v) > 400:
                    continue
                got = adjacency(v, name)
                if got:
                    view = self.graph(name, *got, [x for x in pool if x[1] is not v])
                elif name.split(".")[-1] in PARENTS and (fv := self.forest(name, v)):
                    view = fv
                elif is_trie(v):
                    if not any(id(v) in t for t in tries.values()):
                        view = self.trie(name, v, {n: x for n, x, *_ in order if isinstance(x, dict)})
                        ids, todo = set(), [v]
                        while todo:
                            q = todo.pop()
                            ids.add(id(q))
                            todo += [x for x in q.values() if isinstance(x, dict)]
                        tries[name] = ids
                else:
                    e = list(v.items())
                    view = {"k": "map", "n": name, "c": [[lab(k, 18), lab(x, 44)] for k, x in e[:10]]}
                    if len(e) > 10:
                        view["more"] = len(e) - 10
            elif isinstance(v, (set, frozenset)):
                c = sorted(v, key=lambda x: (str(type(x)), x if isinstance(x, (int, float, str)) else str(x)))
                view = {"k": "set", "n": name, "c": [lab(x, 12) for x in c[:14]]}
                if len(c) > 14:
                    view["more"] = len(c) - 14
            if view is not None and name not in out:
                out[name] = view
        if node_roots:
            for f in reversed(self.chain(frame)):
                node_roots = [v for v in list(f.f_locals.values())[:12] if is_node(v)] + node_roots
            live = {k: v for k, v in node_ptrs.items() if v is not None}
            tree_like = any(k in attrs(v) for v in node_roots for k in ("left", "right", "children"))
            nulls = {} if tree_like else {k: None for k, v in node_ptrs.items() if v is None and k in ("prev", "head", "slow", "fast", "a", "b", "cur", "tail", "node")}
            v = self.nodes(node_roots, {**live, **nulls})
            if v:
                out = {"nodes": v, **out}
        live = any(f in self.at_call for f in self.chain(frame))
        if (live or not out) and (c := self.call_tree(frame)) is not None:
            out = {"calls": c, **out}
        curves = [[n, [round(y, 4) for y in ys[:: max(1, len(ys) // 50)]]] for n, ys in self.tracked.items() if len(ys) > 2]
        if curves:
            out["curve"] = {"k": "curve", "n": "", "c": curves[:3]}
        if "board" in self.show and (b := self.queens(frame)):
            out["board"] = b
        self.trim(out)
        chips, seen = [], set()
        for n, v in scal:
            if n in ptr_names or n in seen or len(chips) >= 8 or isinstance(v, types.ModuleType):
                continue
            if node_roots and v is None and n in node_ptrs and not ("." in n):
                continue
            if isinstance(v, str) and (v.startswith("__") or len(v) > 60):
                continue
            seen.add(n)
            chips.append([n, lab(v, 24)])
        if chips:
            out["vals"] = {"k": "vals", "c": chips}
        return out

    def trim(self, out):
        """Keep the most telling views when there are many."""
        rank = {"calls": 0, "list": 0, "tree": 0, "graph": 0, "mat": 1, "arr": 2, "map": 3, "set": 3, "rows": 4}
        if len(out) > MAX_VIEWS:
            for k in sorted(out, key=lambda k: (rank.get(out[k]["k"], 1) - (1 if "p" in out[k] else 0), list(out).index(k)))[MAX_VIEWS:]:
                del out[k]

    def ptrs(self, sc, f, name, loop):
        p = {}
        for i in sc.index.get(name, []):
            if "." not in i and i not in f.f_locals:
                continue
            try:
                v = self.get(f, i)
            except NoValue:
                continue
            if isinstance(v, int) and not isinstance(v, bool):
                p[i] = v
        p = {**loop, **p}
        for x in self.extra_ptrs.get(name, []):
            if isinstance(f.f_locals.get(x), int):
                p[x] = f.f_locals[x]
        if p or name in sc.index:  # window partners that never index the array themselves (lo and hi around mid)
            for a, b in PAIRS:
                if (a in p or b in p or (b in sc.index.get(name, []) or "mid" in sc.index.get(name, []))) and all(isinstance(f.f_locals.get(x), int) for x in (a, b)):
                    p[a], p[b] = f.f_locals[a], f.f_locals[b]
                    break
        return p

    def seq(self, name, v, sc, f, loop_ptr, pool):
        n = len(v)
        last = name.split(".")[-1]
        kind = self.kinds.get(name)
        got = edge_list(v, name)
        if got and kind != "arr":
            g = self.graph(name, *got, [x for x in pool if x[1] is not v])
            if re.search(r"find\(|union\(|adj\[b\]", self.code):
                g["undirected"] = 1
            return g
        if isinstance(v, list) and last in PARENTS and n > 1 and all(isinstance(x, int) and 0 <= x < n for x in v) and (fv := self.forest(name, v)):
            return fv
        v2 = list(v)[:MAX_ROWS + 1]
        if kind == "spans" and v2 and all(isinstance(x, (list, tuple)) and len(x) >= 2 for x in v2):
            return {"k": "spans", "n": name, "c": [[x[0], x[1]] for x in v2]}
        if n > 1 and kind != "arr" and isinstance(v, (list, tuple)):
            if all(isinstance(x, (list, tuple)) for x in v2) and len({len(x) for x in v2}) == 1 and 2 <= len(v2[0]) <= MAX_CELLS and n <= MAX_ROWS and name not in sc.popped and name not in sc.heaps and (name in sc.index2 or all(isinstance(x, list) for x in v2) and len(v2[0]) > 2) \
                    or name in sc.index2 and all(isinstance(x, str) and len(x) == len(v2[0]) for x in v2) and len(v2[0]) > 1:
                m = self.mat(name, v2)
                self.grid_marks(m, name, v2, sc, f, pool)
                return m
        if v2 and all(isinstance(x, (list, tuple, set)) for x in v2) and (isinstance(v2[0], (list, set)) or sum(len(x) for x in v2) > 24) and kind != "arr":
            return {"k": "rows", "n": name, "c": [[lab(y, 10) for y in list(x)[:10]] for x in v2[:MAX_ROWS]], **({"more": n - MAX_ROWS} if n > MAX_ROWS else {})}
        if kind == "bars" and all(isinstance(x, (int, float)) for x in v2):
            d = self.arr(name, v, None, self.ptrs(sc, f, name, loop_ptr))
            d["bars"] = 1
            return d
        if kind == "huffman":
            return self.pair_trees(name, [(lab(x[0]), x[2]) for x in sorted(v)])
        role = "heap" if name in sc.heaps else "queue" if isinstance(v, collections.deque) else "stack" if name in sc.popped and isinstance(v, list) else None
        if isinstance(v, tuple) and name not in sc.iterated and n <= 4:
            return None
        if n > 200:
            return None
        if kind != "arr" and role != "heap" and n and max(len(lab(x, 60)) for x in v2) > 14:  # long items: one under the other
            at = next((i for i in loop_ptr.values() if 0 <= i < MAX_ROWS), None)
            return {"k": "rows", "n": name, "c": [[lab(x, 60)] for x in v2[:MAX_ROWS]], **({"at": at} if at is not None else {}), **({"more": n - MAX_ROWS} if n > MAX_ROWS else {})}
        return self.fixed_window(self.arr(name, v if not isinstance(v, collections.deque) else list(v), role, self.ptrs(sc, f, name, loop_ptr)), sc, f, name)

    def grid_marks(self, m, name, rows, sc, f, pool):
        R, C = len(rows), len(rows[0])
        inside = lambda r, c: isinstance(r, int) and isinstance(c, int) and 0 <= r < R and 0 <= c < C  # noqa: E731
        cur = []
        for a, b in sc.index2.get(name, []):
            if isinstance(a, ast.Name) and isinstance(b, ast.Name):
                (ok1, r), (ok2, c) = self.try_ev(a, f), self.try_ev(b, f)
                if ok1 and ok2 and inside(r, c) and [r, c, f"{a.id},{b.id}"] not in cur:
                    cur.append([r, c, f"{a.id},{b.id}"])
        if cur:
            m["cur"] = cur[:3]
        seen, queue = set(), set()
        for n, v, _ in pool:
            if isinstance(v, (set, dict, collections.deque)) and v and len(v) < 200:
                pts = [x for x in v if isinstance(x, tuple) and len(x) >= 2 and inside(x[0], x[1])]
                if len(pts) == len(v):
                    (queue if isinstance(v, collections.deque) else seen).update((x[0], x[1]) for x in pts)
        if seen:
            m["seen"] = sorted(list(x) for x in seen)
        if queue:
            m["q"] = sorted(list(x) for x in queue)

    # ---------- what changed, what was read ----------
    def reads(self, line, frame):
        """Cells this line looks at: {container name: [index, ...]}, read before the line runs."""
        out = {}
        for st in self.lines.get(line, []):
            parts = [st.test] if isinstance(st, (ast.If, ast.While)) else [st.iter] if isinstance(st, ast.For) else [] if isinstance(st, (ast.FunctionDef, ast.ClassDef, ast.With, ast.Try)) else [st]
            for p in parts:
                for n in ast.walk(p):
                    if not isinstance(n, ast.Subscript) or isinstance(n.slice, ast.Slice) or not isinstance(n.ctx, ast.Load):
                        continue
                    if isinstance(n.value, ast.Subscript) and (k := key_of(n.value.value)):
                        ok1, a = self.try_ev(n.value.slice, frame)
                        ok2, b = self.try_ev(n.slice, frame)
                        if ok1 and ok2 and isinstance(a, int) and isinstance(b, int):
                            out.setdefault(k, []).append([a, b])
                    elif k := key_of(n.value):
                        ok, i = self.try_ev(n.slice, frame)
                        if ok and isinstance(i, SCALAR):
                            ok, v = self.try_ev(n.value, frame)
                            if ok and isinstance(i, int) and i < 0 and isinstance(v, (list, tuple, str, collections.deque)):
                                i += len(v)
                            out.setdefault(k, []).append(i if isinstance(i, int) and not isinstance(v, dict) else lab(i, 14))
        return out

    def mark(self, now, reads):
        for key, v in now.items():
            old = self.prev.get(key)
            r = reads.get(key)
            if r and v["k"] in ("arr", "mat", "map"):
                ok = [x for x in r if (v["k"] == "arr" and isinstance(x, int) and 0 <= x < len(v["c"])) or (v["k"] == "mat" and isinstance(x, list)) or v["k"] == "map"]
                if v["k"] == "map":
                    ks = [c[0] for c in v["c"]]
                    ok = [ks.index(str(x)) for x in ok if str(x) in ks]
                if ok:
                    v["r"] = ok
            if not old or old["k"] != v["k"]:
                continue
            a, b = old.get("c"), v.get("c")
            if v["k"] in ("arr", "set", "rows", "spans"):
                if v["k"] == "set":
                    w = [i for i, x in enumerate(b) if x not in a]
                else:
                    w = [i for i, x in enumerate(b) if i >= len(a) or a[i] != x]
                    if v["k"] == "arr" and len(w) > 4 and len(b) != len(a):
                        w = []
            elif v["k"] == "mat":
                w = [[i, j] for i, row in enumerate(b) for j, x in enumerate(row) if i >= len(a) or j >= len(a[i]) or a[i][j] != x]
            elif v["k"] in ("map", "vals"):
                was = dict((x[0], x[1]) for x in a)
                w = [i for i, x in enumerate(b) if was.get(x[0]) != x[1]]
            else:
                continue
            if w:
                v["w"] = w
        return now

    def track(self, frame):
        """Follow the loss and friends through every round of a training loop, even the rounds we do not step through."""
        for n in self.loss_names:
            v = frame.f_locals.get(n)
            if v is None or self.last_seen.get(n) is v:
                continue
            self.last_seen[n] = v
            try:
                y = float(v.detach() if hasattr(v, "detach") else v)
            except Exception:  # noqa: BLE001 - not a single number
                continue
            if y == y and abs(y) != math.inf and len(self.tracked.setdefault(n, [])) < 3000:
                self.tracked[n].append(y)

    def add(self, view):
        k = json.dumps(view, sort_keys=True, ensure_ascii=False, default=str)
        if k not in self.index:
            self.index[k] = len(self.views)
            self.views.append(view)
        return self.index[k]

    # ---------- captions ----------
    def caption(self, line, frame, pre, after_line=None):
        """One plain sentence about the line that just ran. pre: what caption_pre() saw before it ran."""
        out = []
        for st, info in pre:
            t = self.say(st, info, frame, after_line)
            if t:
                out.append(t)
            elif isinstance(st, (ast.Assign, ast.AugAssign, ast.Expr, ast.AnnAssign)) and not isinstance(getattr(st, "value", None), (ast.Constant, ast.Lambda)):
                out.append(f"Run `{self.short(ast.unparse(st), 64)}`.")
        return " ".join(out[:3])

    def caption_pre(self, line, frame):
        got = []
        for st in self.lines.get(line, []):
            info = {}
            if isinstance(st, (ast.If, ast.While)):
                ok, v = self.try_ev(st.test, frame)
                if ok:
                    try:
                        info["truth"] = self.truth(v)
                    except NoValue:
                        pass
                info["sub"] = self.subst(st.test, frame)
            elif isinstance(st, ast.AugAssign):
                info["old"] = self.try_ev(st.target, frame)
                info["sub"] = self.subst(st.value, frame)
                info["add"] = self.try_ev(st.value, frame)
            elif isinstance(st, ast.Assign):
                info["sub"] = self.subst(st.value, frame)
                ts = st.targets[0].elts if isinstance(st.targets[0], ast.Tuple) else [st.targets[0]]
                info["old"] = [self.try_ev(t, frame) for t in ts]
                info["rhs"] = [self.try_ev(x, frame) for x in st.value.elts] if isinstance(st.value, ast.Tuple) and len(st.value.elts) == len(ts) else None
                info["base"] = [self.try_ev(t.value, frame) if isinstance(t, ast.Attribute) else (False, None) for t in ts]
            elif isinstance(st, ast.Expr) and isinstance(st.value, ast.Call):
                c = st.value
                info["args"] = [self.try_ev(a, frame) for a in c.args]
                if isinstance(c.func, ast.Attribute):
                    info["obj"] = self.try_ev(c.func.value, frame)
            elif isinstance(st, ast.Return) and st.value is not None:
                info["sub"] = self.subst(st.value, frame)
            got.append((st, info))
        return got

    @staticmethod
    def short(s, n=46):
        s = " ".join(s.split())
        return s if len(s) <= n else s[: n - 1] + "…"

    def say(self, st, info, frame, after):
        q = lambda s: f"`{self.short(s)}`"  # noqa: E731
        val = lambda v: f"`{self.short(repr(v) if isinstance(v, str) else lab(v, 30), 34)}`"  # noqa: E731
        if isinstance(st, (ast.If, ast.While)):
            src = ast.unparse(st.test)
            body = range(st.body[0].lineno, st.body[-1].end_lineno + 1)
            truth = info.get("truth")
            if truth is None and after is not None and st.body[0].lineno != st.lineno:
                truth = after in body
            sub = info["sub"]
            t = f"Is {q(src)}?" if isinstance(st, ast.If) else f"Keep looping while {q(src)}?"
            if sub != src and not re.search(r"\bfor\b|lambda", sub):
                t += f" That is {q(sub)}."
            return t + ("" if truth is None else " Yes." if truth else " No." if isinstance(st, ast.If) else " No, so the loop ends.")
        if isinstance(st, ast.For):
            return None  # handled by the loop counter
        if isinstance(st, ast.Assign):
            t0 = st.targets[0]
            ts = t0.elts if isinstance(t0, ast.Tuple) else [t0]
            now = [self.try_ev(t, frame) for t in ts]
            if isinstance(t0, ast.Tuple) and isinstance(st.value, ast.Tuple) and len(ts) == 2 and [ast.unparse(x) for x in ts] == [ast.unparse(x) for x in reversed(st.value.elts)]:
                if info["old"][0] == info["old"][1]:
                    return f"Swap {q(ast.unparse(ts[0]))} and {q(ast.unparse(ts[1]))}. They are the same, so nothing moves."
                return f"Swap {q(ast.unparse(ts[0]))} and {q(ast.unparse(ts[1]))}."
            bits, done = [], set()
            for i, (t, (ok, v), (ok0, v0)) in enumerate(zip(ts, now, info["old"])):
                name = ast.unparse(t)
                okb, base = info["base"][i]
                if isinstance(t, ast.Attribute):
                    if ast.unparse(t.value) in done:
                        okb, base = self.try_ev(t.value, frame)
                    if info["rhs"] and info["rhs"][i][0]:
                        ok, v = info["rhs"][i]
                    if okb and is_node(base) and ok and (v is None or is_node(v)):
                        bits.append(f"node {val(base)} now has {q(t.attr)} → " + (f"{val(v)}" if v is not None else "nothing"))
                        continue
                done.add(name)
                if not ok or not (isinstance(v, SCALAR) or is_node(v) or isinstance(v, (tuple, list, dict, set))):
                    continue
                if isinstance(v, (tuple, list, dict, set)):
                    bits.append(f"{q(name)} starts empty" if not v else f"{q(name)} now holds {len(v)} item{'s' if len(v) > 1 else ''}" if "…" in val(v) else f"{q(name)} is {val(v)}")
                elif ok0 and isinstance(v0, SCALAR) and isinstance(v, SCALAR) and not isinstance(v, str) and v0 is not None and v is not None:
                    bits.append(f"{q(name)} stays {val(v)}" if v0 == v else f"{q(name)} goes from {val(v0)} to {val(v)}")
                elif is_node(v):
                    bits.append(f"{q(name)} moves to node {val(v)}" if ok0 and is_node(v0) and v0 is not v else f"{q(name)} is node {val(v)}")
                elif v is None and isinstance(t, ast.Attribute):
                    bits.append(f"{q(name)} points at nothing")
                else:
                    bits.append(f"{q(name)} is {val(v)}")
            if not bits:
                return None
            t = ", ".join(bits[:-1]) + (" and " if len(bits) > 1 else "") + bits[-1]
            return t[0].upper() + t[1:] + "."
        if isinstance(st, ast.AugAssign):
            ok, v = self.try_ev(st.target, frame)
            ok0, v0 = info["old"]
            name = ast.unparse(st.target)
            if not ok or not isinstance(v, SCALAR):
                return None
            if not ok0:
                return f"{q(name)} becomes {val(v)}."
            oka, add = info["add"]
            why = f" Add {val(add)}:" if isinstance(st.op, ast.Add) and oka and isinstance(add, SCALAR) and not isinstance(st.value, ast.Constant) else \
                  f" Take away {val(add)}:" if isinstance(st.op, ast.Sub) and oka and not isinstance(st.value, ast.Constant) else ""
            return f"{why} {q(name)} goes from {val(v0)} to {val(v)}.".strip()
        if isinstance(st, ast.Expr) and isinstance(st.value, ast.Call):
            c = st.value
            f = c.func
            fn = getattr(f, "attr", getattr(f, "id", ""))
            a = [val(v) for ok, v in info["args"] if ok]
            on = q(ast.unparse(f.value)) if isinstance(f, ast.Attribute) else ""
            if fn == "print":
                work = [x for x in c.args if not isinstance(x, (ast.Constant, ast.Name, ast.JoinedStr))]
                return f"Work out {q(ast.unparse(work[0]))} and print it." if len(work) == 1 and len(ast.unparse(work[0])) < 46 else "Print the result."
            if len(a) == len(c.args):
                obj = info.get("obj", (False, None))[1]
                if fn == "append" and len(a) == 1:
                    return f"Add {a[0]} to the end of {on}."
                if fn == "appendleft" and a:
                    return f"Add {a[0]} to the front of {on}."
                if fn == "add" and isinstance(obj, set) and a:
                    return f"Put {a[0]} in the set {on}."
                if fn in ("remove", "discard") and isinstance(obj, (set, list)) and a:
                    return f"Take {a[0]} out of {on}."
                if fn == "pop" and isinstance(obj, list):
                    return f"Take the last item off {on}." if not a else f"Take item {a[0]} out of {on}."
                if fn == "popleft":
                    return f"Take the first item off {on}."
            if fn == "heappush" and len(a) == 2:
                return f"Push {a[1]} onto the heap."
            if fn == "heappop":
                return "Pop the smallest item off the heap."
            if fn == "heapify":
                return "Rearrange the list into a heap: every parent is smaller than its children."
            return None
        if isinstance(st, ast.Break):
            return "Stop the loop here."
        if isinstance(st, ast.Continue):
            return "Skip to the next round."
        return None

    def call_label(self, frame):
        sc = self.scope(frame)
        args = []
        for p in sc.params if sc else []:
            if p == "self":
                continue
            v = frame.f_locals.get(p)
            if isinstance(v, (types.FunctionType, dict)) and not (isinstance(v, dict) and len(v) < 3) or isinstance(v, (list, tuple, set, str)) and len(lab(v, 40)) > 14 or self.ext and self.ext(p, v):
                args.append(p)
            else:
                args.append(lab(v, 16))
        t = ", ".join(args[:4])
        return f"{frame.f_code.co_name}({t if len(t) <= 26 else t[:25] + '…'})"

    last_call = None

    def enter(self, frame):
        """A lesson function was called: remember it for the call tree if it is (or may become) recursive."""
        sc = self.scope(frame)
        if sc is None or not sc.recursive:
            return
        f, parent = frame.f_back, None
        while f is not None:
            if f in self.at_call:
                parent = self.at_call[f]
                break
            f = f.f_back
        self.calls.append([parent, self.call_label(frame), None, True])
        self.at_call[frame] = self.last_call = len(self.calls) - 1

    def leave(self, frame, value):
        i = self.at_call.pop(frame, None)
        if i is not None:
            self.calls[i][2] = lab(value, 12) if value is not None else "done"
            self.last_call = self.calls[i][0] if self.calls[i][0] is not None else i

    # ---------- layout that needs the whole run ----------
    def finish(self):
        """Give graph nodes fixed places, using every edge the run ever shows, and drop call trees that never branch out."""
        if max((len(v["c"]) for v in self.views if v["k"] == "calls"), default=3) < 3:
            drop = {i for i, v in enumerate(self.views) if v["k"] == "calls"}
            for t in self.ticks:
                t["v"] = [i for i in t["v"] if i not in drop]
        seen = {}
        for v in self.views:
            if v["k"] == "graph":
                g = seen.setdefault(v["n"], ([], set()))
                for n in v["nodes"]:
                    if n[0] not in g[0]:
                        g[0].append(n[0])
                for e in v["e"]:
                    g[1].add((v["nodes"][e[0]][0], v["nodes"][e[1]][0]))
        place = {name: graph_xy(*g) for name, g in seen.items()}
        for v in self.views:
            if v["k"] == "graph":
                for n in v["nodes"]:
                    n[1], n[2] = place[v["n"]][n[0]]
        return {"views": self.views, "ticks": self.ticks}


def graph_xy(nodes, edges):
    """Columns by distance from the first node, so arrows mostly run left to right."""
    out, near = {n: [] for n in nodes}, {n: [] for n in nodes}
    for a, b in sorted(edges, key=lambda e: (nodes.index(e[0]), nodes.index(e[1]))):
        out[a].append(b)
        near[a].append(b)
        near[b].append(a)
    into = {b for _, b in edges}
    level, todo = {}, []
    for s in [n for n in nodes if n not in into] + nodes:
        if s in level:
            continue
        level[s] = 0
        todo.append(s)
        while todo:
            u = todo.pop(0)
            for v in out[u] + near[u]:
                if v not in level:
                    level[v] = level[u] + 1
                    todo.append(v)
    cols = {}
    for n in nodes:
        cols.setdefault(level[n], []).append(n)
    tall = max(len(c) for c in cols.values())
    return {n: [x, round((tall - len(c)) / 2 + i + (0.22 if x % 2 and len(c) == 1 and tall > 1 else 0), 2)] for x, c in cols.items() for i, n in enumerate(c)}


def rich(view):
    """Is this view worth a picture of its own (more than a row of values)?"""
    return view["k"] != "vals"


class FramePics:
    """Pictures for the Python chapters and the visualizer: one list of views per tracer frame (tracer.run_step)."""

    def __init__(self, code, filename):
        self.p = Painter(code, filename)
        self.at, self.line = [], {}

    def record(self, frame, event, arg=None):
        n = len(self.at)
        try:
            self.step(frame, event, arg)
        except Exception:  # noqa: BLE001 - a value we can't draw must never stop the learner's program
            self.at[n:] = [self.at[n - 1] if n else []]

    def step(self, frame, event, arg):
        p = self.p
        sc = p.scope(frame)
        if sc is None:
            self.at.append(self.at[-1] if self.at else [])
            return
        if frame not in self.line and sc.name != "<module>":
            p.enter(frame)
        was = self.line.get(frame)
        self.line[frame] = frame.f_lineno
        loop = next((s for s in p.lines.get(was, []) if isinstance(s, ast.For)), None) if was else None
        if loop is not None:
            c = p.counts.setdefault(frame, {})
            if event == "line" and loop.body[0].lineno <= frame.f_lineno <= loop.body[-1].end_lineno:
                c[was] = c.get(was, 0) + 1
            elif frame.f_lineno != was:
                c.pop(was, None)
        if event == "return" and frame in p.at_call:
            p.calls[p.at_call[frame]][2] = lab(arg, 12) if arg is not None else "done"
        now = {k: dict(v) for k, v in p.snapshot(frame).items() if k != "vals"}
        keep = {k: dict(v) for k, v in now.items()}
        p.mark(now, p.reads(frame.f_lineno, frame) if event == "line" else {})
        p.prev = keep
        self.at.append([p.add(v) for v in now.values()])
        if event == "return":
            p.leave(frame, arg)
            p.counts.pop(frame, None)
            self.line.pop(frame, None)

    def finish(self, n):
        """{"views", "at"} for n frames, keeping only views that show more than the memory drawing does; None if none do."""
        p = self.p
        p.finish()
        moving = {v["n"] for v in p.views if v["k"] in ("arr", "map", "set", "rows") and any(x in v for x in "pwr")}
        deep = max((len(v["c"]) for v in p.views if v["k"] == "calls"), default=0)
        ok = [v["k"] in ("list", "tree", "graph", "mat") and len(v.get("nodes", "ab")) > 1 or v["k"] in ("arr", "map", "set", "rows") and v["n"] in moving or v["k"] == "calls" and deep > 2 for v in p.views]
        if not any(ok):
            return None
        new, at = {}, []
        for vs in self.at + [self.at[-1]] * (n - len(self.at)):
            at.append([new.setdefault(i, len(new)) for i in vs if ok[i]])
        return {"views": [p.views[i] for i in new], "at": at[:n]}


class Tracer:
    """Runs code line by line and records one tick per line that shows something, within a budget."""

    def __init__(self, painter, out):
        self.p, self.out = painter, out
        self.base = 0           # output length at the last tick
        self.open = {}          # frame -> (line, caption info, reads) of the line now running
        self.calls_seen = {}
        self.quiet = set()      # frames we no longer step through
        self.start = {}         # outer call frame -> ticks when it began
        self.held = None        # the last real picture, kept while lines only print
        self.skip_to = None     # module loop we stopped stepping through: its line range
        
    def chunk_out(self):
        s = self.out.getvalue()
        new, self.base = s[self.base:], len(s)
        return new

    def before(self, line, frame):
        """Hook: what to remember before a line runs (scripts/pics.py keeps the inputs of library calls)."""
        return None

    def flow(self, now, line, frame, before):
        """Hook: replace the views for a line that works on library objects."""
        return None

    def tick(self, frame, lines, text, reads, extra=None):
        p = self.p
        now = p.snapshot(frame)
        flow = None
        if extra is not None and (got := self.flow(now, extra[0], frame, extra[1])) is not None:
            now, flow = got
        now = {k: dict(v) for k, v in now.items()}
        keep = {k: dict(v) for k, v in now.items()}
        p.mark(now, reads)
        p.prev = keep
        if p.pending:
            l0, t0, _ = p.pending
            lines = sorted(set(l0 + lines))
            text = (t0 + " " + text).strip()
            p.pending = None
        if not any(rich(v) for v in now.values()) and self.held and frame.f_code.co_name == "<module>":
            now = {**self.held, **now}
        self.held = {k: {a: b for a, b in v.items() if a not in ("w", "r", "hot", "wc")} for k, v in now.items() if rich(v)} or self.held
        new = self.chunk_out()
        if p.gap and not text.startswith("The same"):
            text = ("The same steps repeat to the end. " + text).strip()
            p.gap = False
        t = {"l": lines, "s": text, "v": [p.add(v) for v in now.values()]}
        if flow:
            t["f"] = flow
        if new:
            t["o"] = new
        if len(p.ticks) > p.budget + 12 and p.ticks and not p.gap:  # a loop on one line: keep its last moment only
            if new:
                t["o"] = p.ticks[-1].pop("o", "") + new
            elif "o" in p.ticks[-1]:
                t["o"] = p.ticks[-1]["o"]
            p.ticks.pop()
        last = p.ticks[-1] if p.ticks else None
        if last and last["v"] == t["v"] and not new and not text:
            return
        p.ticks.append(t)

    def finish_line(self, frame, after=None, returning=False):
        got = self.open.pop(frame, None)
        if got is None:
            return
        line, pre, reads, before = got
        p = self.p
        stmts = p.lines.get(line, [])
        if stmts and all(isinstance(s, (ast.FunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom, ast.Global, ast.Nonlocal, ast.Pass, ast.Try, ast.AsyncFunctionDef)) for s in stmts):
            return
        loop = next((s for s in stmts if isinstance(s, ast.For)), None)
        if loop is not None:
            body = range(loop.body[0].lineno, loop.body[-1].end_lineno + 1)
            if loop.body[0].lineno != line:
                if after in body:
                    c = p.counts.setdefault(frame, {})
                    c[line] = c.get(line, 0) + 1
                    names = [x.id for x in ast.walk(loop.target) if isinstance(x, ast.Name)]
                    vals = [(n, p.try_ev(ast.Name(n, ast.Load()), frame)) for n in names]
                    bits = [f"`{n} = {p.short(repr(v) if isinstance(v, str) else lab(v), 20)}`" for n, (ok, v) in vals if ok and (isinstance(v, SCALAR + (tuple, list)) or is_node(v) or getattr(v, "ndim", 1) == 0)]
                    if p.pending:  # a `for` straight inside another: show the outer one on its own
                        pl, pt, pr = p.pending
                        p.pending = None
                        self.tick(frame, pl, pt, pr)
                    p.pending = ([line], "Next: " + ", ".join(bits[:3]) + "." if bits else "", reads)
                else:
                    p.counts.get(frame, {}).pop(line, None)
                return
        text = p.caption(line, frame, pre, after)
        end = max([s.end_lineno for s in stmts if not isinstance(s, (ast.If, ast.While, ast.For, ast.With, ast.Try))] or [line])
        lines = list(range(line, end + 1))
        self.tick(frame, lines, text, reads, (line, before))

    def over(self, frame):
        p = self.p
        outer = next(reversed(self.start.values()), 0) if self.start else 0
        return len(p.ticks) >= p.budget or (self.start and len(p.ticks) - outer >= p.per_call)

    def global_trace(self, frame, event, arg):
        c = frame.f_code
        if c.co_filename != self.p.filename or (c.co_name.startswith("<") and c.co_name != "<module>") or c.co_name.startswith("__") and c.co_name not in ("__init__", "__call__", "__getitem__"):
            return None
        p = self.p
        if c.co_name == "<module>":
            return self.local_trace
        if p.scope(frame) is None:
            return None
        chain = p.chain(frame)
        up = chain[1] if len(chain) > 1 else None
        if up in self.quiet or self.skip_to or up is None:
            self.quiet.add(frame)
            return None
        outer = up.f_code.co_name == "<module>"
        k = (c.co_name, c.co_firstlineno)
        if outer:
            n = self.calls_seen[k] = self.calls_seen.get(k, 0) + 1
            if n > 1 and len(p.ticks) >= 16 or len(p.ticks) >= p.budget:
                self.quiet.add(frame)
                return None
            self.start[frame] = len(p.ticks)
            p.pos, p.rows = {}, 0
        elif self.over(frame):
            p.gap = True
            self.quiet.add(frame)
            return None
        p.enter(frame)
        where = self.open.get(up)
        label = p.call_label(frame)
        p.prev = {}
        text = f"Call `{label}`."
        if p.pending:
            pass
        self.tick(frame, [where[0]] if where else [c.co_firstlineno], text, {}, None)
        return self.local_trace

    def local_trace(self, frame, event, arg):
        p = self.p
        mod = frame.f_code.co_name == "<module>"
        if p.loss_names and event == "line":
            p.track(frame)
        if frame in self.quiet:
            if event == "return":
                self.quiet.discard(frame)
                if frame in self.start or frame in p.at_call:
                    self.wrap_up(frame, arg)
            return self.local_trace
        if mod and self.skip_to:
            if event == "line" and frame.f_lineno in self.skip_to:
                return self.local_trace
            self.skip_to = None
        if event == "line":
            now = self.open.get(frame)
            if now and now[0] == frame.f_lineno and (self.over(frame) or not any(isinstance(s, (ast.For, ast.While)) for s in p.lines.get(now[0], []))):
                return self.local_trace  # a comprehension coming round again, not a new step
            self.finish_line(frame, after=frame.f_lineno)
            if self.over(frame):
                if mod:
                    loop = next((n for n in self.p.tree.body if isinstance(n, (ast.For, ast.While)) and n.lineno <= frame.f_lineno <= n.end_lineno), None)
                    if loop is not None:
                        self.skip_to, p.gap, p.pending = range(loop.lineno, loop.end_lineno + 1), True, None
                        self.chunk_keep = True
                        return self.local_trace
                else:  # stop stepping; the return event still comes
                    self.quiet.add(frame)
                    frame.f_trace_lines = bool(p.loss_names)
                    p.gap, p.pending = True, None
                    return self.local_trace
            self.open[frame] = (frame.f_lineno, p.caption_pre(frame.f_lineno, frame), p.reads(frame.f_lineno, frame), self.before(frame.f_lineno, frame))
        elif event == "return":
            if mod:
                self.finish_line(frame)
                if p.pending:
                    p.pending = None
            else:
                self.wrap_up(frame, arg)
        return self.local_trace

    def wrap_up(self, frame, arg):
        p = self.p
        got = self.open.pop(frame, None)
        label = p.call_label(frame) if frame in p.at_call else frame.f_code.co_name + "()"
        if frame in p.at_call:
            label = p.calls[p.at_call[frame]][1]
        st = next((s for s in p.lines.get(frame.f_lineno, []) if isinstance(s, ast.Return)), None)
        extra = ""
        if got and got[0] == frame.f_lineno:
            extra = p.caption(got[0], frame, [x for x in got[1] if not isinstance(x[0], ast.Return)], None)
        sub = next((i.get("sub") for s, i in (got[1] if got else []) if isinstance(s, ast.Return)), None)
        value = lab(arg, 30) if isinstance(arg, SCALAR + (list, tuple, dict, set)) or is_node(arg) else None
        if isinstance(arg, str):
            value = repr(arg) if len(arg) < 30 else None
        if value and "…" in value and isinstance(arg, (list, tuple, dict, set)):
            value = f"{type(arg).__name__} of {len(arg)}"
        init = frame.f_code.co_name == "__init__"
        ends = (f"`{label}` returns `{value}`." if value is not None and arg is not None else f"`{label}` is done." if not init else "")
        if arg is not None and sub and value is not None and sub != value and sub != ast.unparse(st.value) and len(sub) < 40 and not re.search(r"\bfor\b|lambda|\[|\(", sub):
            ends = f"`{sub}` is `{value}`. " + ends
        if frame in p.at_call:
            p.calls[p.at_call[frame]][2] = value if value is not None and arg is not None else "done"
        p.pending = None if p.gap else p.pending
        self.tick(frame, [frame.f_lineno], (extra + " " + ends).strip(), got[2] if got else {}, (frame.f_lineno, got[3]) if got else None)
        self.start.pop(frame, None)
        p.leave(frame, arg)
        p.counts.pop(frame, None)
        p.prev = {}
