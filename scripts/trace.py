"""Run each lesson step's code under sys.settrace and record animation frames.

Usage (from repo root):
  python3 -I scripts/trace.py            # regenerate src/generated/*.json
  python3 -I scripts/trace.py --check    # validate lessons, fail if generated files are stale

Input:  lessons/<slug>.json  (authored, see schema/lesson.schema.json)
Output: src/generated/<slug>.json (lesson + frames per step) and src/generated/index.json
"""
import importlib.util
import gc
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / "lessons"
OUT = ROOT / "src" / "generated"
MAX_FRAMES = 200
MAX_LINES = 12

# The tracer is shared with the in-browser visualizer (/python/visualize/), which runs it in Pyodide.
_spec = importlib.util.spec_from_file_location("tracer", ROOT / "public" / "visualize" / "tracer.py")
tracer = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tracer)
_lv = importlib.util.spec_from_file_location("levels", ROOT / "scripts" / "levels.py")
levels = importlib.util.module_from_spec(_lv)
_lv.loader.exec_module(levels)
TooManyFrames = tracer.TooManyFrames
TIMING = re.compile(r"thread|concurrent|multiprocessing|asyncio", re.I)  # what these show in memory can differ from run to run


def load_late(path):
    """Loaded only after the first pass: even importing moves objects around, and sets of objects print by address."""
    spec = importlib.util.spec_from_file_location(path.stem, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod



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


def keep_recorded(slug, i, step):
    """Keep the committed frames of a step with threads when this run took the same path, so the files don't change by chance."""
    path = OUT / f"{slug}.json"
    steps = json.loads(path.read_text(encoding="utf-8"))["steps"] if path.exists() else []
    old = steps[i - 1] if len(steps) >= i else {}

    def route(s):
        return [s["code"], s.get("pic", {}).get("at"), [(f["line"], f["event"], len(f["stack"]), f["stdout"]) for f in s["frames"]]]
    if old and route(old) == route(step):
        step["frames"] = old["frames"]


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
                gc.collect()  # a generator left over from an earlier step must not close while this one is traced
                step["frames"] = tracer.run_step(step["code"], max_frames=MAX_FRAMES)  # no wrapper: stack depth matters for recursion lessons
            except TooManyFrames:
                errs.append(f"{path.name}: step {i}: more than {MAX_FRAMES} frames")
            except Exception as ex:  # noqa: BLE001 - report any lesson error
                errs.append(f"{path.name}: step {i}: code raised {type(ex).__name__}: {ex}")
        outputs[f"{lesson['slug']}.json"] = lesson
        index.append({k: lesson[k] for k in ("slug", "part", "order", "title", "summary", "minutes")})
    # Pictures come from a second run, after every chapter is traced: drawing takes time and memory, which would
    # change how threads and tasks take turns. Steps with threads or asyncio get no picture for the same reason.
    pics, drawn = load_late(ROOT / "public" / "visualize" / "pics.py"), load_late(ROOT / "scripts" / "pypics.py")
    try:
        scenes = drawn.load(ROOT / "content" / "python-pics")
    except drawn.PicError as ex:
        scenes = errs.append(str(ex)) or {}
    for lesson in [] if errs else outputs.values():
        for i, step in enumerate(lesson["steps"], 1):
            if scene := scenes.pop((lesson["slug"], i), None):  # drawn by hand
                try:
                    step["frames"], step["pic"] = drawn.attach(scene, step["frames"])
                except drawn.PicError as ex:
                    errs.append(f"{lesson['slug']}: step {i}: {ex}")
            if TIMING.search(step["code"]):
                keep_recorded(lesson["slug"], i, step)
            elif "pic" not in step:
                gc.collect()
                fp = pics.FramePics(step["code"], tracer.FILENAME)
                n = len(tracer.run_step(step["code"], max_frames=MAX_FRAMES, pics=fp))
                if n == len(step["frames"]) and (pic := fp.finish(n)):
                    step["pic"] = pic
    errs += [] if errs else [f"content/python-pics: no step {n} in {slug!r}" for slug, n in scenes]
    if not errs:
        errs += levels.sort_index("python", index)
    outputs["index.json"] = index
    return {k: dump(v) + "\n" for k, v in outputs.items()}, errs


def dump(v):
    """Readable JSON, with each picture on one line."""
    steps = v.get("steps", []) if isinstance(v, dict) else []
    lines = {f'"@pic{n}"': json.dumps(s["pic"], ensure_ascii=False, separators=(",", ":")) for n, s in enumerate(steps) if "pic" in s}
    for n, s in enumerate(steps):
        if "pic" in s:
            s["pic"] = f"@pic{n}"
    text = json.dumps(v, indent=1, ensure_ascii=False)
    for k, p in lines.items():
        text = text.replace(k, p, 1)
    return text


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
