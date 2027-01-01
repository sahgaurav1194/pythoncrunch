"""Python tracer shared by the lesson build and the in-browser visualizer.

scripts/trace.py imports it to record Python lesson frames at build time.
public/visualize/viz-worker.mjs runs it in Pyodide on code a learner types in
(/python/visualize/), via visualize(), with step, output and size limits.
Only the standard library: it must run in both CPython and Pyodide.
"""
import builtins
import io
import json
import re
import sys
import types
import weakref
from contextlib import redirect_stdout

FILENAME = "<lesson>"


class TooManyFrames(Exception):
    pass


class Heap:
    """Gives every object a stable id (o1, o2, ...) for the whole step run.

    Objects that support weak references are held weakly, so lessons about
    `del`, reference counts and garbage collection behave as in plain Python.
    Others are kept alive so their id() is never reused while tracing.
    max_items / max_objs (visualizer only) cap how much of big data is drawn.
    """

    def __init__(self, max_items=None, max_objs=None):
        self.ids = {}  # id(obj) -> (ref id, is_weak, holder)
        self.count = 0
        self.max_items = max_items
        self.max_objs = max_objs

    def ref(self, obj):
        key = id(obj)
        hit = self.ids.get(key)
        if hit is not None:
            rid, weak, holder = hit
            if (holder() if weak else holder) is obj:
                return rid
        self.count += 1
        rid = f"o{self.count}"
        try:
            self.ids[key] = (rid, True, weakref.ref(obj))
        except TypeError:
            self.ids[key] = (rid, False, obj)
        return rid

    def cap(self, seq, enc):
        if self.max_items is not None and len(seq) > self.max_items:
            enc["more"] = len(seq) - self.max_items
            return seq[: self.max_items]
        return seq

    def snapshot(self, roots):
        """Encode every object reachable from roots."""
        out, todo = {}, list(roots)
        while todo:
            obj = todo.pop()
            rid = self.ref(obj)
            if rid in out:
                continue
            if self.max_objs is not None and len(out) >= self.max_objs:
                out[rid] = {"type": type(obj).__name__, "value": "…"}
                continue
            t = type(obj)
            enc = {"type": t.__name__}
            if t in (list, tuple, set, frozenset):
                items = sorted(obj, key=repr) if t in (set, frozenset) else list(obj)
                items = self.cap(items, enc)
                enc["items"] = [self.ref(x) for x in items]
                todo.extend(items)
            elif t is dict:
                pairs = self.cap(list(obj.items()), enc)
                enc["entries"] = [[self.ref(k), self.ref(v)] for k, v in pairs]
                for k, v in pairs:
                    todo.extend((k, v))
            elif t is types.FunctionType:
                enc["value"] = f"{obj.__name__}()"
            elif isinstance(obj, type) and obj.__module__ == "__main__":
                enc["value"] = f"class {obj.__name__}"
            elif (attrs := instance_attrs(obj)) is not None:
                pairs = self.cap(list(attrs.items()), enc)
                enc["entries"] = [[self.ref(k), self.ref(v)] for k, v in pairs]
                for k, v in pairs:
                    todo.extend((k, v))
            else:
                enc["value"] = safe_repr(obj)
                if self.max_items is not None and len(enc["value"]) > 120:
                    enc["value"] = enc["value"][:117] + "..."
            out[rid] = enc
        return out


def instance_attrs(obj):
    """Attributes of an instance of a lesson-defined class with no custom __repr__, else None."""
    t = type(obj)
    if t.__module__ != "__main__" or t.__repr__ is not object.__repr__ or isinstance(obj, (BaseException, type)):
        return None
    d = getattr(obj, "__dict__", None)
    if isinstance(d, dict):
        return d
    names = []
    for k in t.__mro__:
        slots = k.__dict__.get("__slots__", ())
        names += [slots] if isinstance(slots, str) else list(slots)
    return {n: getattr(obj, n) for n in names if hasattr(obj, n)} if names else None


def safe_repr(obj):
    """repr() without memory addresses or thread ids, so output is deterministic."""
    try:
        s = repr(obj)
    except Exception:  # noqa: BLE001 - e.g. a dataclass repr while __init__ is running
        return f"{type(obj).__name__} object"
    s = re.sub(r" at 0x[0-9a-fA-F]+", "", s)
    s = re.sub(r" id='[0-9]+'", "", s)
    s = re.sub(r"\b(started|stopped|initial)( daemon)? \d+", r"\1", s)
    s = re.sub(r"\b(Thread|Task|ForkProcess|Process)-\d+", r"\1", s)
    s = re.sub(r"\b(pid|parent)=\d+ ?", "", s)
    return s.replace("__main__.", "")


def visible(name, value):
    return not (name.startswith(("__", ".")) or isinstance(value, types.ModuleType))


class CappedOutput(io.StringIO):
    """stdout that keeps only the first `limit` characters (visualizer only)."""

    def __init__(self, limit=None):
        super().__init__()
        self.limit = limit
        self.cut = False

    def write(self, s):
        if self.limit is not None:
            room = self.limit - self.tell()
            if room <= 0:
                self.cut = True
                return len(s)
            if len(s) > room:
                self.cut = True
                super().write(s[:room] + "\n… (output cut)")
                return len(s)
        return super().write(s)


def run_step(code, max_frames=200, heap=None, buf=None, env=None, on_error=None, pics=None):
    """Run code under sys.settrace and return its frames.

    Lessons (the defaults) let exceptions propagate. The visualizer passes
    on_error(exc, frames) to turn a crash into a last 'error' frame instead.
    """
    heap = heap or Heap()
    buf = buf if buf is not None else io.StringIO()
    frames = []
    compiled = compile(code, FILENAME, "exec")
    env = env if env is not None else {"__name__": "__main__"}

    def record(frame, event, arg=None):
        if len(frames) >= max_frames:
            raise TooManyFrames
        chain = []
        f = frame
        while f is not None and f.f_code.co_filename == FILENAME:
            chain.append(f)
            f = f.f_back
        stack, roots = [], []
        for f in reversed(chain):
            name = "global" if f.f_code.co_name == "<module>" else f.f_code.co_name
            vars_ = []
            for k, v in f.f_locals.items():
                if visible(k, v):
                    vars_.append({"name": k, "ref": heap.ref(v)})
                    roots.append(v)
            stack.append({"name": name, "vars": vars_})
        frames.append({
            "line": frame.f_lineno,
            "event": event,
            "stack": stack,
            "heap": heap.snapshot(roots),
            "stdout": buf.getvalue(),
        })
        if pics is not None:
            pics.record(frame, event, arg)

    def local_trace(frame, event, arg):
        if event == "line" or (event == "return" and frame.f_code.co_name != "<module>"):
            record(frame, event, arg)
        return local_trace

    def global_trace(frame, event, arg):
        if frame.f_code.co_filename == FILENAME:
            return local_trace
        return None

    with redirect_stdout(buf):
        sys.settrace(global_trace)
        try:
            exec(compiled, env)
        except Exception as ex:  # noqa: BLE001
            if on_error is None:
                raise
            sys.settrace(None)
            on_error(ex, frames)
            return frames
        finally:
            sys.settrace(None)
    # final frame: program finished
    vars_ = [{"name": k, "ref": heap.ref(v)} for k, v in env.items() if visible(k, v)]
    frames.append({
        "line": None,
        "event": "end",
        "stack": [{"name": "global", "vars": vars_}],
        "heap": heap.snapshot([v for k, v in env.items() if visible(k, v)]),
        "stdout": buf.getvalue(),
    })
    return frames


# ---------- visualizer (browser) ----------
MAX_CODE_LINES = 60
VIZ_FRAMES = 1000


def _no_input(*_args):
    raise RuntimeError("input() can't read the keyboard here. Put the value in the code instead, e.g. name = 'Asha'.")


def _error_line(ex):
    line, tb = None, ex.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == FILENAME:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


def visualize(code):
    """Trace learner code for /python/visualize/. Returns a JSON string: {frames, error}."""
    if len(code.rstrip("\n").split("\n")) > MAX_CODE_LINES:
        return json.dumps({"frames": [], "error": f"Please keep it to {MAX_CODE_LINES} lines or fewer."})
    try:
        compile(code, FILENAME, "exec")
    except SyntaxError as ex:
        return json.dumps({"frames": [], "error": f"SyntaxError on line {ex.lineno}: {ex.msg}"})
    heap, buf = Heap(max_items=24, max_objs=120), CappedOutput(4000)
    draw = sys.modules.get("pics")  # viz-worker.mjs loads it next to this file
    pics = draw.FramePics(code, FILENAME) if draw else None
    safe = dict(vars(builtins), input=_no_input)
    env = {"__name__": "__main__", "__builtins__": safe}
    result = {"error": None}

    def on_error(ex, frames):
        if isinstance(ex, TooManyFrames):
            msg = f"Stopped after {VIZ_FRAMES} steps. Try a smaller input or fewer loop rounds."
        elif isinstance(ex, RecursionError):
            msg = "RecursionError: the function kept calling itself. Is the base case missing?"
        else:
            msg = f"{type(ex).__name__}: {ex}"
        result["error"] = msg
        last = frames[-1] if frames else {"stack": [{"name": "global", "vars": []}], "heap": {}}
        frames.append({
            "line": None if isinstance(ex, TooManyFrames) else _error_line(ex),
            "event": "error",
            "stack": last["stack"],
            "heap": last["heap"],
            "stdout": buf.getvalue(),
            "error": msg,
        })

    old_limit = sys.getrecursionlimit()
    sys.setrecursionlimit(min(old_limit, 200))
    try:
        frames = run_step(code, max_frames=VIZ_FRAMES, heap=heap, buf=buf, env=env, on_error=on_error, pics=pics)
    finally:
        sys.setrecursionlimit(old_limit)
    result["frames"] = frames
    try:
        result["pic"] = pics.finish(len(frames)) if pics else None
    except Exception:  # noqa: BLE001 - the picture is an extra
        result["pic"] = None
    return json.dumps(result)
