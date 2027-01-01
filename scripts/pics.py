"""Record the moving pictures for the code courses: every line that runs, with the real values drawn.

Usage (repo root, in the Python environment of scripts/run_code.py):
  python scripts/pics.py                  # record chapters whose code or `pic` hints changed
  python scripts/pics.py dsa              # one course; dsa/sliding-window for one chapter; --all for everything

The engine is public/visualize/pics.py (pure Python: arrays, lists, trees, graphs, recursion). This file adds
pictures for library objects (NumPy, PyTorch, TensorFlow, pandas, Spark, scikit-learn, Keras, LangGraph, messages)
and runs each step exactly as run_code.py does. If the line-by-line run prints anything different from the
recording in content/_runs, that step is recorded without pictures, so a picture never disagrees with the output.

Output: content/_pics/<course>/<slug>.json, merged into the chapters by scripts/courses.py. A step may carry
hints in content/<course>/<slug>.json:  "pic": {"off": true} | {"hide": [names], "only": [names], "kinds": {name: "spans"|"arr"|"skip"},
  "scene": {"els": [...]}, "beats": [{"part": 0, "l": [lines], "say", "set", "hot"}] draws the step by hand with the
  diagram elements instead (see CLAUDE.md, diagram steps). "show": [outer names to draw too], "ptrs": {array: [names drawn as pointers]}}
"""
import ast
import importlib.util
import io
import json
import os
import subprocess
import sys
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


run_code = load("run_code", ROOT / "scripts" / "run_code.py")
pics = load("pics", ROOT / "public" / "visualize" / "pics.py")
OUT = ROOT / "content" / "_pics"
lab = pics.lab


def pic_hash(lesson, step):
    import hashlib
    return hashlib.sha256((run_code.step_hash(lesson, step) + json.dumps(step.get("pic"), sort_keys=True)).encode()).hexdigest()[:16]


# ---------- pictures of library objects ----------
MODS = sys.modules


def num(x):
    x = x.item() if hasattr(x, "item") else x
    if isinstance(x, float):
        return lab(round(x, 3) if abs(x) < 1000 else x, 7) if x == x else "nan"
    return lab(x, 8)


def hist(name, a):
    import numpy as np
    f = a[np.isfinite(a)] if a.dtype.kind == "f" else a
    if not f.size:
        return None
    vals, counts = np.unique(f, return_counts=True)
    if len(vals) <= 12:
        return {"k": "hist", "n": name, "s": [int(a.size)], "x": [num(v) for v in vals], "c": [int(c) for c in counts]}
    c, e = np.histogram(f, bins=18)
    return {"k": "hist", "n": name, "s": [int(a.size)], "lim": [num(e[0]), num(e[-1])], "c": [int(x) for x in c], "m": round(float((f.mean() - e[0]) / (e[-1] - e[0])), 3), "mean": num(float(f.mean()))}


def tensor(name, a, kind, peers=None):
    import numpy as np
    if a.ndim == 0 or a.size == 0 or a.ndim > 5 or a.dtype.kind not in "biufUSO":
        return None
    if a.dtype.kind == "O" and not all(isinstance(x, (str, int, float)) for x in a.reshape(-1)[:20].tolist()):
        return None
    if a.ndim == 1 and a.size > 24 and a.dtype.kind in "biuf":
        return hist(name, a)
    if a.ndim == 2 and a.shape[0] > 24 and a.shape[1] == 2 and a.dtype.kind in "iuf":
        ids = np.linspace(0, len(a) - 1, min(90, len(a))).astype(int)
        y = None
        for v in (peers or {}).values():
            if isinstance(v, np.ndarray) and v.shape == (len(a),) and v.dtype.kind in "iu" and len(np.unique(v)) <= 6:
                y = np.unique(v, return_inverse=True)[1]
        lo, hi = a.min(0), a.max(0)
        p = (a[ids] - lo) / np.where(hi > lo, hi - lo, 1)
        return {"k": "scatter", "n": name, "s": list(a.shape), "c": [[round(float(q[0]), 3), round(float(q[1]), 3)] + ([int(y[i])] if y is not None else []) for q, i in zip(p, ids)]}
    s = [int(x) for x in a.shape]
    b = a
    while b.ndim > 2:
        b = b[0]
    if b.ndim == 1:
        b = b[None, :]
    rows, cols = b.shape
    R = rows if rows <= 8 else 5
    C = cols if cols <= 10 else 7
    c = [[num(x) for x in r] for r in b[:R, :C].tolist()]
    return {"k": "ten", "n": name, "t": kind, "s": s, "c": c, **({"cut": 1} if R < rows or C < cols else {})}


def frame_view(name, df):
    idx = df.index
    R = 7 if len(df) > 8 else len(df)
    cols = list(df.columns)
    C = 7 if len(cols) > 8 else len(cols)
    def cell(x):
        if isinstance(x, float) and x != x or x is None or str(x) in ("NaT", "<NA>", "nan"):
            return None
        return num(x) if isinstance(x, (int, float)) or hasattr(x, "item") else lab(str(x)[:10] if type(x).__name__ == "Timestamp" else x if isinstance(x, (str, list, tuple, dict, set)) else str(x), 16)
    def head(x):
        return ".".join(str(y) for y in x if str(y)) if isinstance(x, tuple) else lab(str(x)[:10] if type(x).__name__ == "Timestamp" else str(x), 16)
    d = {"k": "table", "n": name, "s": [int(df.shape[0]), int(df.shape[1])], "h": [head(c) for c in cols[:C]],
         "i": [head(x) for x in list(idx[:R])], "c": [[cell(df.iat[i, j]) for j in range(C)] for i in range(R)]}
    names = [str(x) for x in idx.names if x is not None]
    if names:
        d["in"] = ", ".join(names)
    return d


def layers_of(mod):
    """[(name, kind, detail, params, frozen)] for a torch module or Keras model."""
    out = []
    if "torch" in MODS and isinstance(mod, MODS["torch"].nn.Module):
        kids = list(mod.named_children())
        for n, m in kids[:9]:
            t = type(m).__name__
            sz = [(getattr(m, a), getattr(m, b)) for a, b in (("in_features", "out_features"), ("in_channels", "out_channels"), ("num_embeddings", "embedding_dim"), ("input_size", "hidden_size")) if hasattr(m, a) and hasattr(m, b)]
            p = sum(x.numel() for x in m.parameters())
            fr = p > 0 and not any(x.requires_grad for x in m.parameters())
            out.append([n, t, f"{sz[0][0]} → {sz[0][1]}" if sz else "", p, 1 if fr else 0])
        if not kids and (p := sum(x.numel() for x in mod.parameters())) and hasattr(mod, "in_features"):
            out.append(["", type(mod).__name__, f"{mod.in_features} → {mod.out_features}", p, 0])
        return out, len(kids) > 9
    for l in mod.layers[:9]:
        try:
            shape = "→ " + str(tuple(l.output.shape)[1:]) if l.built and hasattr(l, "output") else ""
        except Exception:  # noqa: BLE001 - a layer that was never called has no output shape
            shape = ""
        p = l.count_params() if l.built else 0
        out.append([l.name, type(l).__name__, shape.replace(",)", ")"), p, 1 if p and not l.trainable else 0])
    return out, len(mod.layers) > 9


def steps_of(v):
    """Named stages of a pipeline-like object."""
    t = type(v).__name__
    if t == "Pipeline" and hasattr(v, "steps"):
        return [[n, type(s).__name__ if not isinstance(s, str) else s] for n, s in v.steps]
    if t == "RunnableSequence":
        return [["", type(s).__name__] for s in v.steps]
    if t == "ColumnTransformer":
        return [[n, type(s).__name__ if not isinstance(s, str) else s, lab(c if isinstance(c, (list, str)) else "columns", 24)] for n, s, c in v.transformers]
    return None


def message(m):
    if isinstance(m, dict) and "role" in m and isinstance(m.get("content"), str):
        return [m["role"], lab(m["content"], 90)]
    if isinstance(m, tuple) and len(m) == 2 and m[0] in ("system", "human", "ai", "user", "assistant", "tool"):
        return [m[0], lab(str(m[1]), 90)]
    if hasattr(m, "type") and hasattr(m, "content") and type(m).__module__.startswith("langchain"):
        calls = getattr(m, "tool_calls", None)
        text = ", ".join(f"{c['name']}({', '.join(f'{k}={v!r}' for k, v in c['args'].items())})" for c in calls) if calls else str(m.content)
        return [m.type if not calls else "ai calls", lab(text, 90)]
    return None


class Ext:
    def __init__(self, ns):
        self.ns, self.cache, self.spark = ns, {}, True

    def __call__(self, name, v):
        try:
            return self.view(name, v)
        except Exception:  # noqa: BLE001 - a value we can't draw is simply not drawn
            return None

    def view(self, name, v):
        t = type(v)
        mod = t.__module__.split(".")[0]
        if mod == "builtins":
            if t is list and v:
                ms = [message(x) for x in v] if len(v) <= 12 else [None]
                if None not in ms:
                    return {"k": "chat", "n": name, "c": ms}
                if len(v) >= 5 and all(isinstance(x, float) for x in v) and len(v) <= 4000:
                    return self.curve(name, {name: v})
            if t is dict and v:
                if isinstance(v.get("messages"), list) and (c := self.view(name, v["messages"])):
                    return c
            return None
        if mod == "numpy" and hasattr(v, "ndim") and hasattr(v, "shape") and t.__name__ in ("ndarray", "matrix", "memmap"):
            import numpy as np
            return tensor(name, np.asarray(v), str(v.dtype) if v.dtype.kind != "U" else "text", self.ns)
        if mod == "torch":
            torch = MODS["torch"]
            if isinstance(v, torch.Tensor):
                if v.is_sparse or v.device.type != "cpu":
                    return None
                x = v.detach()
                return tensor(name, (x.float() if x.dtype == torch.bfloat16 else x).numpy(), str(v.dtype).replace("torch.", ""))
        if "torch" in MODS and isinstance(v, MODS["torch"].nn.Module):
            l, more = layers_of(v)
            return {"k": "layers", "n": name, "t": t.__name__, "p": sum(x.numel() for x in v.parameters()), "c": l, **({"more": 1} if more else {})} if l else None
        if mod == "tensorflow" and hasattr(v, "shape") and hasattr(v, "dtype"):
            if hasattr(v, "numpy"):
                return tensor(name, v.numpy(), v.dtype.name)
            return {"k": "ten", "n": name, "t": v.dtype.name, "s": [x if x is not None else "?" for x in v.shape], "c": []} if v.shape.rank else None
        if "keras" in MODS:
            keras = MODS["keras"]
            if isinstance(v, keras.Model):
                l, more = layers_of(v)
                return {"k": "layers", "n": name, "t": t.__name__, "p": v.count_params() if v.built else 0, "c": l, **({"more": 1} if more else {})} if l else None
            if isinstance(v, keras.callbacks.History):
                return self.curve(name, v.history)
        if mod == "pandas":
            if t.__name__ == "DataFrame":
                return frame_view(name, v)
            if t.__name__ == "Series":
                return frame_view(name, v.to_frame(v.name if v.name is not None else "value"))
        if mod == "polars" and t.__name__ == "DataFrame":
            return frame_view(name, v.to_pandas())
        if mod == "pyspark" and t.__name__ == "DataFrame" and self.spark and not v.isStreaming:
            if id(v) not in self.cache:
                df = v.limit(8).toPandas()
                self.cache[id(v)] = (v, frame_view(name, df))
            return {**self.cache[id(v)][1], "n": name, "s": ["?", len(v.columns)]}
        if (s := steps_of(v)):
            return {"k": "pipe", "n": name, "t": t.__name__, "c": s, **({"side": 1} if t.__name__ == "ColumnTransformer" else {})}
        if mod == "langgraph" and hasattr(v, "get_graph"):
            g = v.get_graph()
            names = {k: str(n.name) for k, n in g.nodes.items()}
            ks = list(names)
            return {"k": "graph", "n": name, "flow": 1, "nodes": [[names[k].strip("_"), 0, 0] for k in ks],
                    "e": [[ks.index(e.source), ks.index(e.target)] + ([str(e.data)[:12]] if e.data else []) for e in g.edges]}
        if "sklearn" in MODS and isinstance(v, MODS["sklearn"].base.BaseEstimator):
            got = [[k, lab(tuple(x.shape) if getattr(x, "ndim", 0) else x, 20)] for k, x in vars(v).items()
                   if k.endswith("_") and not k.startswith("_") and (isinstance(x, (int, float, str)) or hasattr(x, "shape"))][:4]
            return {"k": "box", "n": name, "t": t.__name__, "c": got, "on": 1 if got else 0}
        if mod == "spacy" and t.__name__ == "Doc" and len(v) <= 14:
            return {"k": "arr", "n": name, "c": [x.text for x in v]}
        if t.__name__ == "BatchEncoding" and "input_ids" in v:
            x = v["input_ids"]
            return self.view(f"{name}.input_ids", x) if not isinstance(x, list) else None
        return None

    def curve(self, name, lines):
        out = []
        for k, ys in list(lines.items())[:4]:
            ys = [float(y) for y in ys]
            if len(ys) < 2 or any(y != y or abs(y) == float("inf") for y in ys):
                continue
            step = max(1, len(ys) // 50)
            out.append([k, [round(y, 4) for y in ys[::step]]])
        return {"k": "curve", "n": name, "c": out} if out else None


SYM = {ast.MatMult: "@ matrix multiply", ast.Mult: "× multiply", ast.Add: "+ add", ast.Sub: "− subtract", ast.Div: "÷ divide", ast.Pow: "power"}


def op_name(n):
    """A short name for what an expression does: groupby → mean, @, softmax ..."""
    chain = []
    def walk(x):
        if isinstance(x, ast.Call):
            f = x.func
            if isinstance(f, ast.Attribute):
                walk(f.value)
                arg = next((a.value for a in x.args if isinstance(a, ast.Constant) and isinstance(a.value, (str, int))), None)
                chain.append(f.attr + (f" {arg}" if arg is not None and len(str(arg)) < 14 else ""))
            elif isinstance(f, ast.Name):
                if f.id in ("print", "round", "float", "len", "list", "int", "str"):
                    for a in x.args:
                        walk(a)
                else:
                    for a in x.args[:1]:
                        walk(a)
                    chain.append(f.id)
            else:
                walk(f)
        elif isinstance(x, ast.Subscript):
            walk(x.value)
            s = ast.unparse(x.slice)
            chain.append(f"[{s}]" if len(s) <= 20 else "pick rows" if isinstance(x.slice, (ast.Compare, ast.BinOp)) else "pick")
        elif isinstance(x, ast.BinOp):
            walk(x.left)
            walk(x.right)
            chain.append(SYM.get(type(x.op), "combine"))
        elif isinstance(x, ast.Attribute):
            walk(x.value)
            if x.attr in ("T", "mT", "str", "dt", "loc", "iloc"):
                chain.append("transpose" if x.attr in ("T", "mT") else x.attr)
        elif isinstance(x, ast.Compare):
            chain.append("compare")
        elif isinstance(x, (ast.Tuple, ast.List)):
            for e in x.elts[:2]:
                walk(e)
    walk(n)
    chain = [c for i, c in enumerate(chain) if i == 0 or chain[i - 1] != c]
    return " → ".join(chain[-3:])[:44]


class LibPainter(pics.Painter):
    """Adds the LangGraph app to the picture, with the node that is running now."""
    visited, app = (), None

    def snapshot(self, frame):
        out = super().snapshot(frame)
        ns = self.ext.ns
        if "langgraph" not in MODS:
            return out
        app = next((v for v in list(ns.values()) if hasattr(v, "get_graph") and hasattr(v, "builder") and type(v).__module__.startswith("langgraph")), None)
        if app is None:
            return out
        if app is not self.app:
            self.app, self.visited = app, []
            self.where = {}
            for n, spec in app.builder.nodes.items():
                fn = getattr(getattr(spec, "runnable", None), "func", None)
                if hasattr(fn, "__code__"):
                    self.where[fn.__code__] = n
        now = next((self.where[f.f_code] for f in self.chain(frame) if f.f_code in self.where), None)
        for v in frame.f_locals.values():  # a streamed update names the node that just ran
            if now is None and type(v) is dict and len(v) == 1 and next(iter(v)) in app.builder.nodes:
                now = next(iter(v))
        g = self.ext("app graph", app)
        if not g:
            return out
        names = [x[0] for x in g["nodes"]]
        if now:
            if now not in self.visited:
                self.visited = [*self.visited, now]
            g["p"] = {"running": names.index(now.strip("_"))} if now.strip("_") in names else {}
        seen = sorted(names.index(x.strip("_")) for x in self.visited if x != now and x.strip("_") in names)
        if seen:
            g["seen"] = seen
        out = {k: v for k, v in out.items() if not v.get("flow")}
        return {"app graph": g, **out}


class LibTracer(pics.Tracer):
    shown = None

    def values(self, n, frame):
        """Library values named in an expression, drawn now (before the line can change them)."""
        out, seen = {}, set()
        for x in ast.walk(n):
            k = pics.key_of(x)
            if not k or k in seen or "." in k and k.split(".")[0] not in frame.f_locals:
                continue
            seen.add(k)
            try:
                v = self.p.get(frame, k)
            except pics.NoValue:
                v = None
                if "." in k:  # self.layer on a torch or Keras module
                    h, a = k.split(".")
                    o = frame.f_locals.get(h)
                    v = getattr(o, a, None) if "torch" in MODS and isinstance(o, MODS["torch"].nn.Module) else None
            if v is not None and (view := self.p.ext(k, v)):
                out[k] = view
        return out

    def before(self, line, frame):
        self.printed = []
        out = {}
        for st in self.p.lines.get(line, []):
            if isinstance(st, (ast.Assign, ast.AugAssign, ast.AnnAssign, ast.Expr, ast.Return)) and st.value is not None:
                out.update(self.values(st.value, frame))
                if isinstance(st, ast.AugAssign):
                    out.update(self.values(st.target, frame))
            elif isinstance(st, ast.With):
                continue
        return out

    def flow(self, now, line, frame, before):
        before = before or {}
        stmts = [s for s in self.p.lines.get(line, []) if isinstance(s, (ast.Assign, ast.AugAssign, ast.AnnAssign, ast.Expr, ast.Return))]
        outs, op = {}, ""
        for st in stmts:
            if st.value is None:
                continue
            op = op_name(st.value) or op
            for t in (st.targets if isinstance(st, ast.Assign) else [st.target] if not isinstance(st, (ast.Expr, ast.Return)) else []):
                for x in t.elts if isinstance(t, ast.Tuple) else [t]:
                    base = x.value if isinstance(x, ast.Subscript) else x
                    k = pics.key_of(base)
                    if not k:
                        continue
                    try:
                        v = self.p.get(frame, k)
                    except pics.NoValue:
                        continue
                    if (view := self.p.ext(k, v)):
                        old = before.get(k)
                        outs[k] = self.diff(view, old)
            if isinstance(st, ast.Expr) and isinstance(st.value, ast.Call):
                args = [a for a in st.value.args if not isinstance(a, (ast.Constant, ast.Name))]
                if getattr(st.value.func, "id", "") == "print":
                    for v in self.printed:
                        view = self.p.ext("result", v)
                        if view and not any(view.get("c") == b.get("c") and view["k"] == b["k"] for b in before.values()) and args:
                            outs.setdefault("result", view)
                else:  # a method that changes its object, such as model.fit(...) or opt.step()
                    for k in before:
                        try:
                            view = self.p.ext(k, self.p.get(frame, k))
                        except pics.NoValue:
                            continue
                        if view and view != before[k]:
                            outs[k] = self.diff(view, before[k])
        algo = [k for k, v in now.items() if v["k"] in ("arr", "mat", "map", "set", "list", "tree", "calls", "graph", "rows", "spans")]
        keep_curve = {k: v for k, v in now.items() if k in ("curve", "app graph")}
        if not before and not outs:
            if self.shown and not algo:
                return {**self.shown[0], **keep_curve, **{k: v for k, v in now.items() if k == "vals"}}, None
            return None
        before = {k: v for k, v in before.items() if not (v.get("flow") and "app graph" in now)}
        outs = {k: v for k, v in outs.items() if not (v.get("flow") and "app graph" in now)}
        ins = {k: v for k, v in list(before.items())[:3] if k not in outs or v.get("c") != outs[k].get("c") or v["k"] in ("box", "layers")}
        outs = dict(list(outs.items())[:2])
        views = {f"in:{k}": v for k, v in ins.items()}
        views.update({f"out:{k}": v for k, v in outs.items()})
        if not views:
            return ({**now}, None) if keep_curve else None
        self.shown = ({k: {a: b for a, b in v.items() if a not in ("w", "r")} for k, v in (list(views.items())[-2:] if outs else views.items())},)
        self.rows(ins, outs, op)
        views.update(keep_curve)
        if "vals" in now:
            views["vals"] = now["vals"]
        return views, [len(ins), op if outs else "", len(outs)] if outs else None

    @staticmethod
    def rows(ins, outs, op):
        """Link the rows of a table with the rows it turns into: kept rows, new columns, one colour per group."""
        src = next((v for v in ins.values() if v["k"] == "table"), None)
        out = next((v for v in outs.values() if v["k"] == "table"), None)
        if not src or not out:
            return
        if "groupby" in op:
            col = next((src["h"].index(w) for part in op.split(" → ") if part.startswith("groupby ") for w in [part[8:]] if w in src["h"]), None)
            if col is not None:
                keys = list(dict.fromkeys(r[col] for r in src["c"]))
                src["g"] = [keys.index(r[col]) for r in src["c"]]
                if all(i in keys for i in out["i"]):
                    out["g"] = [keys.index(i) for i in out["i"]]
            return
        if set(src["h"]) < set(out["h"]) and "wc" not in out:
            out["wc"] = [j for j, h in enumerate(out["h"]) if h not in src["h"]]
        if src["s"][0] != "?" and out["s"][0] < src["s"][0] <= 8 and len(set(src["i"])) == len(src["i"]) and set(out["i"]) <= set(src["i"]) and out["h"] == src["h"]:
            src["gone"] = [n for n, i in enumerate(src["i"]) if i not in out["i"]]

    @staticmethod
    def diff(view, old):
        """Mark what changed between the two drawings of one name."""
        if not old or old["k"] != view["k"]:
            return view
        view = dict(view)
        if view["k"] == "table":
            new = [j for j, h in enumerate(view["h"]) if h not in old["h"]]
            if new and len(new) < len(view["h"]):
                view["wc"] = new
            elif old["h"] == view["h"] and len(old["c"]) == len(view["c"]):
                w = [[i, j] for i, r in enumerate(view["c"]) for j, x in enumerate(r) if x != old["c"][i][j]]
                if w:
                    view["w"] = w
        elif view["k"] == "ten" and len(old["c"]) == len(view["c"]) and old["s"] == view["s"]:
            w = [[i, j] for i, r in enumerate(view["c"]) for j, x in enumerate(r) if x != old["c"][i][j]]
            if w and len(w) < sum(map(len, view["c"])):
                view["w"] = w
        return view


# ---------- one chapter ----------

def record_step(lesson, step, i, want):
    hints = step.get("pic") or {}
    if hints.get("off"):
        return None
    if "scene" in hints:  # drawn by hand (an idea no variable shows); the real output goes on the last beat of each part
        ticks = [{"l": b["l"], "s": b["say"], "v": [], "fr": b["part"], **{k: b[k] for k in ("set", "hot") if k in b}} for b in hints["beats"]]
        for j, f in enumerate(want["frames"]):
            last = [t for t in ticks if t["fr"] == j]
            if not last:
                return {"differs": j + 1}
            if f["out"]:
                last[-1]["o"] = f["out"]
        return {"scene": hints["scene"], "views": [], "ticks": ticks}
    sys_plt = MODS.get("matplotlib.pyplot")
    if sys_plt:
        sys_plt.close("all")
        run_code.mpl_defaults()
    ns = {"__name__": "__main__"}
    run_code.seed_all()
    with redirect_stdout(io.StringIO()):
        exec(compile(lesson.get("setup", "") + "\n" + step.get("setup", ""), "<setup>", "exec"), ns)
    run_code.seed_all()
    fname = f"<lesson-step-{i}>"
    import linecache
    linecache.cache[fname] = (len(step["code"]), None, step["code"].splitlines(True), fname)
    ext = Ext(ns)
    ext.spark = not hints.get("nospark")
    p = LibPainter(step["code"], fname, ext=ext, hide=hints.get("hide", []), only=hints.get("only"), kinds=hints.get("kinds"),
                     show=hints.get("show", []), ptrs=hints.get("ptrs"))
    buf = io.StringIO()
    tr = LibTracer(p, buf)
    real = print

    def show(*a, **k):
        tr.printed = (getattr(tr, "printed", []) + list(a))[:4]
        real(*a, **k)
    if "print" not in ns:
        ns["print"] = show
    lines = step["code"].rstrip("\n").split("\n")
    start = 0
    for j, fr in enumerate(step["frames"]):
        n0, base = len(p.ticks), tr.base
        chunk = compile("\n" * start + "\n".join(lines[start:fr["to"]]), fname, "exec")
        err = None
        with redirect_stdout(buf):
            sys.settrace(tr.global_trace)
            try:
                exec(chunk, ns)
            except Exception as ex:  # noqa: BLE001
                err = ex
            finally:
                sys.settrace(None)
        tr.open.clear()
        tr.start.clear()
        tr.quiet.clear()
        tr.skip_to = None
        p.pending = None
        text = buf.getvalue()[base:]
        if err is not None:
            if not fr.get("error"):
                print(f"note step {i} part {j + 1}: {type(err).__name__}: {str(err)[:150]}", file=sys.stderr)
                return None
            line = f"{type(err).__name__}: {run_code.short(str(err).splitlines()[0] if str(err) else '', 160)}\n"
            buf.write(line)
            text += line
        tl = text.rstrip("\n").split("\n")
        shown = "\n".join(tl[:run_code.MAX_OUT_LINES] + [f"… ({len(tl) - run_code.MAX_OUT_LINES} more lines)"]) + "\n" if len(tl) > run_code.MAX_OUT_LINES else text
        if shown != want["frames"][j]["out"]:
            return {"differs": j + 1}
        if len(p.ticks) == n0 or len(buf.getvalue()) > tr.base:  # the chunk's last words (and chunks that only define things)
            last = p.ticks[-1]["v"] if p.ticks else []
            p.ticks.append({"l": list(range(start + 1, fr["to"] + 1)) if len(p.ticks) == n0 else p.ticks[-1]["l"], "s": "", "v": last, "o": tr.chunk_out()})
        if shown != text:  # long output: keep the short version, on the last tick
            for t in p.ticks[n0:]:
                t.pop("o", None)
            p.ticks[-1]["o"] = shown
        for t in p.ticks[n0:]:
            t["fr"] = j
        start = fr["to"]
    got = p.finish()
    if not any(pics.rich(got["views"][v]) for t in got["ticks"] for v in t["v"]):
        return None
    return got


def child(path):
    for k, v in run_code.ENV.items():
        os.environ[k] = v
    import logging
    import warnings
    warnings.filterwarnings("ignore")
    logging.disable(logging.WARNING)
    path = Path(path)
    lesson = json.loads(path.read_text())
    want = json.loads((run_code.RUNS / path.parent.name / path.name).read_text())
    run_code.mpl_defaults()
    steps = []
    for i, step in enumerate(lesson["steps"], 1):
        got = record_step(lesson, step, i, want["steps"][i - 1])
        note = ""
        if got and "differs" in got:
            note, got = f"step {i}: output differs in part {got['differs']}", None
            print(f"note {path.parent.name}/{path.stem} {note}", file=sys.stderr)
        steps.append({"hash": pic_hash(lesson, step), **(got or {})})
    return steps


def stale(path):
    lesson = json.loads(path.read_text())
    f = OUT / path.parent.name / path.name
    return not f.exists() or [s["hash"] for s in json.loads(f.read_text())["steps"]] != [pic_hash(lesson, s) for s in lesson["steps"]]


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--child":
        real = sys.stdout
        sys.stdout = io.StringIO()
        steps = child(sys.argv[2])
        real.write('{"steps": [\n' + ",\n".join(json.dumps(s, ensure_ascii=False, separators=(",", ":"), default=str) for s in steps) + "\n]}\n")
        real.flush()
        os._exit(0)
    force = "--all" in sys.argv or any(not a.startswith("--") for a in sys.argv[1:])
    todo = [p for p in run_code.targets(sys.argv[1:]) if force or stale(p)]
    env = {**os.environ, **run_code.ENV}
    jobs, running, bad = int(os.environ.get("JOBS", "4")), [], 0
    queue = list(todo)
    import time
    while queue or running:
        while queue and len(running) < jobs:
            p = queue.pop(0)
            f = OUT / p.parent.name / p.name
            f.parent.mkdir(parents=True, exist_ok=True)
            tmp = open(f.with_suffix(".tmp"), "w")
            running.append((p, f, tmp, time.time(), subprocess.Popen([sys.executable, "-I", __file__, "--child", str(p)], stdout=tmp, stderr=subprocess.PIPE, text=True, env=env, cwd="/tmp")))
        for r in list(running):
            p, f, tmp, t0, proc = r
            if proc.poll() is None and time.time() - t0 < 240:
                continue
            if proc.poll() is None:
                proc.kill()
            err = proc.communicate()[1]
            tmp.close()
            running.remove(r)
            for l in err.splitlines():
                if l.startswith("note "):
                    print(l)
            if proc.returncode:
                bad += 1
                f.with_suffix(".tmp").unlink()
                print(f"FAIL {p.parent.name}/{p.stem}\n{err[-1500:]}")
            else:
                f.with_suffix(".tmp").replace(f)
        time.sleep(0.05)
    print(f"Recorded {len(todo) - bad} chapter(s), {bad} failed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
