"""Run each lesson step's code under sys.settrace and record animation frames.

Usage (from repo root):
  python3 -I scripts/trace.py            # regenerate src/generated/*.json
  python3 -I scripts/trace.py --check    # validate lessons, fail if generated files are stale

Input:  lessons/<slug>.json  (authored, see schema/lesson.schema.json)
Output: src/generated/<slug>.json (lesson + frames per step) and src/generated/index.json
"""
import io
import json
import re
import sys
import types
import weakref
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / "lessons"
OUT = ROOT / "src" / "generated"
FILENAME = "<lesson>"
MAX_FRAMES = 200
MAX_LINES = 12


class TooManyFrames(Exception):
    pass


class Heap:
    """Gives every object a stable id (o1, o2, ...) for the whole step run.

    Objects that support weak references are held weakly, so lessons about
    `del`, reference counts and garbage collection behave as in plain Python.
    Others are kept alive so their id() is never reused while tracing.
    """

    def __init__(self):
        self.ids = {}  # id(obj) -> (ref id, is_weak, holder)
        self.count = 0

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

    def snapshot(self, roots):
        """Encode every object reachable from roots."""
        out, todo = {}, list(roots)
        while todo:
            obj = todo.pop()
            rid = self.ref(obj)
            if rid in out:
                continue
            t = type(obj)
            enc = {"type": t.__name__}
            if t in (list, tuple, set, frozenset):
                items = sorted(obj, key=repr) if t in (set, frozenset) else list(obj)
                enc["items"] = [self.ref(x) for x in items]
                todo.extend(items)
            elif t is dict:
                enc["entries"] = [[self.ref(k), self.ref(v)] for k, v in obj.items()]
                for k, v in obj.items():
                    todo.extend((k, v))
            elif t is types.FunctionType:
                enc["value"] = f"{obj.__name__}()"
            elif isinstance(obj, type) and obj.__module__ == "__main__":
                enc["value"] = f"class {obj.__name__}"
            elif (attrs := instance_attrs(obj)) is not None:
                enc["entries"] = [[self.ref(k), self.ref(v)] for k, v in attrs.items()]
                for k, v in attrs.items():
                    todo.extend((k, v))
            else:
                enc["value"] = safe_repr(obj)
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
    s = re.sub(r"\b(started|stopped|initial)( daemon)? \d+", r"\1", s)
    s = re.sub(r"\b(Thread|Task|ForkProcess|Process)-\d+", r"\1", s)
    s = re.sub(r"\b(pid|parent)=\d+ ?", "", s)
    return s.replace("__main__.", "")


def visible(name, value):
    return not (name.startswith(("__", ".")) or isinstance(value, types.ModuleType))


def run_step(code):
    heap, frames, buf = Heap(), [], io.StringIO()
    compiled = compile(code, FILENAME, "exec")
    env = {"__name__": "__main__"}

    def record(frame, event):
        if len(frames) >= MAX_FRAMES:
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

    def local_trace(frame, event, arg):
        if event == "line" or (event == "return" and frame.f_code.co_name != "<module>"):
            record(frame, event)
        return local_trace

    def global_trace(frame, event, arg):
        if frame.f_code.co_filename == FILENAME:
            return local_trace
        return None

    with redirect_stdout(buf):
        sys.settrace(global_trace)
        try:
            exec(compiled, env)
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


def validate(lesson, path):
    errs = []
    def need(cond, msg):
        if not cond:
            errs.append(f"{path.name}: {msg}")
    for key in ("slug", "part", "order", "title", "summary", "minutes", "steps"):
        need(key in lesson, f"missing '{key}'")
    if errs:
        return errs
    need(lesson["slug"] == path.stem, "slug must match file name")
    need(len(lesson["title"]) <= 60, "title > 60 chars")
    need(len(lesson["summary"]) <= 200, "summary > 200 chars")
    need(3 <= len(lesson["steps"]) <= 10, "needs 3-10 steps")
    for i, s in enumerate(lesson["steps"], 1):
        for key in ("title", "code", "explain", "takeaway", "interview"):
            need(key in s, f"step {i}: missing '{key}'")
        if "code" in s:
            need(len(s["code"].rstrip("\n").split("\n")) <= MAX_LINES, f"step {i}: code > {MAX_LINES} lines")
        if "explain" in s:
            need(set(s["explain"]) == {"beginner", "interview"}, f"step {i}: explain needs beginner + interview")
        if "takeaway" in s:
            need(len(s["takeaway"]) <= 160, f"step {i}: takeaway > 160 chars")
        if "interview" in s:
            need(set(s["interview"]) == {"q", "a"}, f"step {i}: interview needs q + a")
    return errs


def build():
    outputs, index, errs = {}, [], []
    for path in sorted(LESSONS.glob("*.json")):
        lesson = json.loads(path.read_text(encoding="utf-8"))
        e = validate(lesson, path)
        if e:
            errs += e
            continue
        for i, step in enumerate(lesson["steps"], 1):
            try:
                step["frames"] = run_step(step["code"])
            except TooManyFrames:
                errs.append(f"{path.name}: step {i}: more than {MAX_FRAMES} frames")
            except Exception as ex:  # noqa: BLE001 - report any lesson error
                errs.append(f"{path.name}: step {i}: code raised {type(ex).__name__}: {ex}")
        outputs[f"{lesson['slug']}.json"] = lesson
        index.append({k: lesson[k] for k in ("slug", "part", "order", "title", "summary", "minutes")})
    index.sort(key=lambda x: (x["part"], x["order"]))
    outputs["index.json"] = index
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
            OUT.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8")
    if check and stale:
        print("Stale generated files (run `npm run trace`): " + ", ".join(stale), file=sys.stderr)
        sys.exit(1)
    print(f"{'Checked' if check else 'Wrote'} {len(outputs) - 1} lesson(s)")


if __name__ == "__main__":
    main()
