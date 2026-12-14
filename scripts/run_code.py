"""Run the code lessons (Papa Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding) and record what they print.

Usage (from repo root, in a Python environment with scripts/requirements-code.txt installed):
  python scripts/run_code.py                 # run lessons whose code changed since the last recording
  python scripts/run_code.py --all           # re-run everything
  python scripts/run_code.py keras/tf-data   # run one lesson (course/slug), or a course name

Each step's `code` is split at its frames' `to` lines and run chunk by chunk in one namespace
(after the lesson `setup` and the step `setup`, which learners do not see). For every frame we
record the printed output and a short summary of each variable (tensor shapes, dtypes, values).
Recordings go to content/_runs/<course>/<slug>.json with a hash of the code, so
scripts/courses.py (and `npm run check`) can tell a stale recording without needing PyTorch,
TensorFlow or Transformers installed. Commit the recordings with the lesson.
"""
import re, hashlib, io, json, os, subprocess, sys, traceback
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
RUNS = CONTENT / "_runs"
COURSES = ["scikit-learn", "pytorch", "keras", "hugging-face", "ml-coding", "langgraph", "pandas", "pyspark", "dsa",
           "statistics", "data-viz", "nlp", "ai-apps", "llm-frameworks"]
FIGS = ROOT / "public" / "figs"  # matplotlib figures drawn by a frame, saved as SVG
ENV = {"TF_CPP_MIN_LOG_LEVEL": "3", "CUDA_VISIBLE_DEVICES": "", "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
       "HF_DATASETS_OFFLINE": "1", "TOKENIZERS_PARALLELISM": "false", "PYTHONHASHSEED": "0", "KERAS_BACKEND": "tensorflow",
       "TF_ENABLE_ONEDNN_OPTS": "0", "PYTHONWARNINGS": "ignore", "HF_HUB_DISABLE_PROGRESS_BARS": "1",
       "TRANSFORMERS_VERBOSITY": "error", "DATASETS_VERBOSITY": "error", "OMP_NUM_THREADS": "1",
       "PYSPARK_PYTHON": sys.executable, "PYSPARK_DRIVER_PYTHON": sys.executable, "MPLBACKEND": "Agg"}
MAX_OUT_LINES = 24


def step_hash(lesson, step):
    key = json.dumps([lesson.get("setup", ""), step.get("setup", ""), step["code"],
                      [[f["to"], bool(f.get("error"))] for f in step["frames"]]])
    return hashlib.sha256(key.encode()).hexdigest()[:16]


# ---------- inside the child process ----------

def seed_all():
    import random
    random.seed(0)
    mods = sys.modules
    if "numpy" in mods:
        mods["numpy"].random.seed(0)
    if "torch" in mods:
        mods["torch"].manual_seed(0)
    if "keras" in mods:
        mods["keras"].utils.set_random_seed(0)
    elif "tensorflow" in mods:
        mods["tensorflow"].random.set_seed(0)
    if "transformers" in mods:
        mods["transformers"].set_seed(0)


def short(s, n=90):
    s = re.sub(r"\s+at 0x[0-9A-Fa-f]+", "", str(s))  # memory addresses change every run
    s = " ".join(s.split()) if "\n" not in s else s
    return s if len(s) <= n else s[: n - 1] + "…"


def fmt_num(x):
    if isinstance(x, bool):
        return str(x)
    if isinstance(x, int):
        return str(x)
    x = float(x)
    if x != x:
        return "nan"
    if x in (float("inf"), float("-inf")):
        return "inf" if x > 0 else "-inf"
    if x == int(x) and abs(x) < 1e6:
        return f"{int(x)}."
    return f"{x:.4g}"


def fmt_array(a):
    """a: numpy array -> nested list text with short numbers, or None if too big."""
    import numpy as np
    if a.dtype.kind == "c":
        flat = [f"{z.real:.2g}{z.imag:+.2g}j" for z in a.reshape(-1)[:4].tolist()]
        return "[" + ", ".join(flat) + (", …]" if a.size > 4 else "]")
    if a.dtype.kind not in "biufc":
        flat = a.reshape(-1)[:6].tolist()
        return short(repr(flat if a.size <= 6 else flat + ["…"]), 120)
    if a.size > 24 or a.ndim > 3:
        flat = a.reshape(-1)[:6]
        return "[" + ", ".join(fmt_num(v) for v in flat.tolist()) + ", …]"
    if a.dtype.kind in "US":
        return repr(a.tolist())
    def rec(x):
        if isinstance(x, list):
            return "[" + ", ".join(rec(v) for v in x) + "]"
        return fmt_num(x)
    return rec(a.tolist())


def summarize(v):
    """(type label, value text) or None to skip."""
    import types
    if isinstance(v, (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type, types.MethodType)):
        return None
    if type(v).__module__ == "typing":
        return None
    mods = sys.modules
    name = type(v).__name__
    if "torch" in mods:
        torch = mods["torch"]
        if isinstance(v, torch.nn.Parameter) or isinstance(v, torch.Tensor):
            t = f"{'Parameter' if isinstance(v, torch.nn.Parameter) else 'Tensor'} {str(v.dtype).replace('torch.', '')} {list(v.shape)}"
            if v.requires_grad and not isinstance(v, torch.nn.Parameter):
                t += " grad"
            if v.device.type != "cpu":
                t += f" {v.device}"
            return t, fmt_array(v.detach().cpu().numpy()) if v.dtype != torch.bfloat16 else fmt_array(v.detach().float().numpy())
        if isinstance(v, torch.nn.Module):
            n = sum(p.numel() for p in v.parameters())
            return f"{name} · {n:,} params", short(repr(v).split("\n")[0] if n == 0 else " ".join(repr(v).split()), 120)
        if isinstance(v, torch.optim.Optimizer):
            return name, f"lr={v.param_groups[0]['lr']:.4g}"
        if isinstance(v, torch.utils.data.DataLoader):
            return "DataLoader", f"{len(v)} batches of {v.batch_size}"
        if isinstance(v, torch.utils.data.Dataset) and hasattr(v, "__len__"):
            return name, f"{len(v)} items"
    if "tensorflow" in mods:
        tf = mods["tensorflow"]
        if isinstance(v, (tf.Tensor, tf.Variable)) and hasattr(v, "numpy"):
            t = f"{'Variable' if isinstance(v, tf.Variable) else 'Tensor'} {v.dtype.name} {list(v.shape)}"
            try:
                return t, fmt_array(v.numpy())
            except Exception:
                return t, ""
        if isinstance(v, tf.data.Dataset):
            return "tf.data.Dataset", short(str(v.element_spec), 120)
    if "keras" in mods:
        keras = mods["keras"]
        if isinstance(v, keras.Model):
            n = v.count_params() if v.built else 0
            return f"{name} · {n:,} params", f"{len(v.layers)} layers" if v.built else "not built yet"
        if isinstance(v, keras.layers.Layer):
            return f"Layer {name}", short(v.name)
        if isinstance(v, keras.callbacks.History):
            return "History", short({k: [round(x, 3) for x in h] for k, h in v.history.items()}, 120)
    if "numpy" in mods:
        np = mods["numpy"]
        if isinstance(v, np.ndarray):
            return f"ndarray {v.dtype} {list(v.shape)}", fmt_array(v)
        if isinstance(v, np.generic):
            return f"{v.dtype}", fmt_num(v.item()) if v.dtype.kind in "biuf" else repr(v.item())
    if "pandas" in mods:
        pd = mods["pandas"]
        if isinstance(v, pd.DataFrame):
            return f"DataFrame {v.shape[0]}×{v.shape[1]}", v.head(4).to_string(max_colwidth=12)
        if isinstance(v, pd.Series):
            return f"Series {len(v)}", short(v.head(5).to_dict())
    if "sklearn" in mods:
        base = mods["sklearn"].base
        if isinstance(v, base.BaseEstimator):
            return name, short(" ".join(repr(v).split()), 140)
    if "transformers" in mods:
        tr = mods["transformers"]
        if isinstance(v, tr.PreTrainedModel):
            return f"{name} · {v.num_parameters():,} params", short(type(v.config).__name__)
        if isinstance(v, tr.PreTrainedTokenizerBase):
            return name, f"vocab {len(v)}"
        if isinstance(v, tr.BatchEncoding):
            return "BatchEncoding", short({k: (list(x.shape) if hasattr(x, "shape") else x) for k, x in v.items()}, 140)
        if isinstance(v, tr.PretrainedConfig):
            return name, short(f"hidden {getattr(v, 'hidden_size', '?')}, layers {getattr(v, 'num_hidden_layers', '?')}")
    if "datasets" in mods:
        ds = mods["datasets"]
        if isinstance(v, ds.Dataset):
            return "Dataset", f"{v.num_rows} rows · {', '.join(v.column_names)}"
        if isinstance(v, ds.DatasetDict):
            return "DatasetDict", short({k: x.num_rows for k, x in v.items()})
    if isinstance(v, bool) or v is None:
        return name, repr(v)
    if isinstance(v, (int, float)):
        return name, fmt_num(v)
    if isinstance(v, str):
        return "str", short(repr(v))
    if isinstance(v, (list, tuple, dict, set)):
        return f"{name} ({len(v)})", short(repr(v), 120)
    if type(v).__module__ == "__main__" or type(v).__module__ == "builtins":
        return name, short(repr(v), 100)
    r = repr(v)
    return name, short(r if not r.startswith("<") else type(v).__module__.split(".")[0] + "." + name, 100)


def figure_svg():
    """SVG of the current matplotlib figure, or None. Deterministic: fixed ids, no date, text kept as text."""
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is None or not plt.get_fignums():
        return None
    buf = io.StringIO()
    plt.gcf().savefig(buf, format="svg", bbox_inches="tight", metadata={"Date": None, "Creator": None})
    return buf.getvalue()


def mpl_defaults():
    try:
        import matplotlib
    except ImportError:
        return
    matplotlib.rcParams.update({"svg.hashsalt": "papacode", "svg.fonttype": "none", "figure.figsize": (6, 3.6),
                                "font.family": "DejaVu Sans"})


def run_lesson_child(path):
    for k, v in ENV.items():
        os.environ[k] = v
    import logging, warnings
    warnings.filterwarnings("ignore")
    logging.disable(logging.WARNING)
    lesson = json.loads(Path(path).read_text())
    mpl_defaults()
    rec = {"steps": []}
    for i, step in enumerate(lesson["steps"], 1):
        if "matplotlib.pyplot" in sys.modules:
            sys.modules["matplotlib.pyplot"].close("all")
            mpl_defaults()
        last_fig = None
        ns = {"__name__": "__main__"}
        seed_all()
        sink = io.StringIO()
        with redirect_stdout(sink):
            exec(compile(lesson.get("setup", "") + "\n" + step.get("setup", ""), "<setup>", "exec"), ns)
        seed_all()
        hidden = set(ns) if step.get("hideSetup") else set()
        lines = step["code"].rstrip("\n").split("\n")
        # register the source so inspect/AutoGraph/torch.compile can read it
        import linecache
        fname = f"<lesson-step-{i}>"
        linecache.cache[fname] = (len(step["code"]), None, step["code"].splitlines(True), fname)
        start, frames, before = 0, [], {}
        for j, fr in enumerate(step["frames"], 1):
            chunk = "\n" * start + "\n".join(lines[start:fr["to"]])
            out = io.StringIO()
            err = None
            with redirect_stdout(out):
                try:
                    exec(compile(chunk, fname, "exec"), ns)
                except Exception as ex:
                    err = ex
            text = out.getvalue()
            if err is not None:
                if not fr.get("error"):
                    raise SystemExit(f"{path}: step {i} frame {j} raised:\n" + "".join(traceback.format_exception(err)))
                text += f"{type(err).__name__}: {short(str(err).splitlines()[0] if str(err) else '', 160)}\n"
            elif fr.get("error"):
                raise SystemExit(f"{path}: step {i} frame {j} should raise but did not")
            tl = text.rstrip("\n").split("\n")
            if len(tl) > MAX_OUT_LINES:
                text = "\n".join(tl[:MAX_OUT_LINES] + [f"… ({len(tl) - MAX_OUT_LINES} more lines)"]) + "\n"
            vars_ = []
            for name, v in list(ns.items()):
                if name.startswith("_") or name in hidden or name in step.get("hide", []):
                    continue
                s = summarize(v)
                if s is None:
                    continue
                ch = before.get(name) != s
                before[name] = s
                vars_.append({"n": name, "t": s[0], "v": s[1], "ch": ch})
            fr_rec = {"out": text, "vars": vars_}
            svg = figure_svg()
            if svg is not None and svg != last_fig:
                fr_rec["fig"] = svg
            last_fig = svg
            frames.append(fr_rec)
            start = fr["to"]
        rec["steps"].append({"hash": step_hash(lesson, step), "frames": frames})
    return rec


# ---------- parent ----------

def targets(args):
    paths = []
    for c in COURSES:
        paths += sorted((CONTENT / c).glob("*.json")) if (CONTENT / c).exists() else []
    picked = [a for a in args if not a.startswith("--")]
    if picked:
        paths = [p for p in paths if any(a in (p.parent.name, f"{p.parent.name}/{p.stem}") for a in picked)]
    return paths


def stale(path):
    lesson = json.loads(path.read_text())
    rp = RUNS / path.parent.name / path.name
    if not rp.exists():
        return True
    rec = json.loads(rp.read_text())
    hs = [s["hash"] for s in rec["steps"]]
    return hs != [step_hash(lesson, s) for s in lesson["steps"]]


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--child":
        sys.stdout.write(json.dumps(run_lesson_child(sys.argv[2])))
        return
    force = "--all" in sys.argv or any(not a.startswith("--") for a in sys.argv[1:])
    todo = [p for p in targets(sys.argv[1:]) if force or stale(p)]
    jobs = int(os.environ.get("JOBS", "3"))
    running, failed = [], []
    env = {**os.environ, **ENV}
    def finish(p, proc):
        out, err = proc.communicate()
        if proc.returncode:
            failed.append(p)
            print(f"FAIL {p.parent.name}/{p.stem}\n{err[-3000:]}", file=sys.stderr)
            return
        rp = RUNS / p.parent.name / p.name
        rp.parent.mkdir(parents=True, exist_ok=True)
        rec = json.loads(out)
        for old in (FIGS / p.parent.name).glob(f"{p.stem}--*.svg"):
            old.unlink()
        for i, st in enumerate(rec["steps"], 1):
            for j, fr in enumerate(st["frames"], 1):
                if "fig" in fr:
                    h = hashlib.sha256(fr["fig"].encode()).hexdigest()[:8]
                    name = f"{p.stem}--{i}-{j}-{h}.svg"
                    (FIGS / p.parent.name).mkdir(parents=True, exist_ok=True)
                    (FIGS / p.parent.name / name).write_text(fr["fig"])
                    fr["fig"] = f"/figs/{p.parent.name}/{name}"
        rp.write_text(json.dumps(rec, indent=1, ensure_ascii=False) + "\n")
        print(f"ok   {p.parent.name}/{p.stem}")
    queue = list(todo)
    while queue or running:
        while queue and len(running) < jobs:
            p = queue.pop(0)
            running.append((p, subprocess.Popen([sys.executable, __file__, "--child", str(p)], stdout=subprocess.PIPE,
                                                stderr=subprocess.PIPE, text=True, env=env, cwd="/tmp")))
        p, proc = running.pop(0)
        finish(p, proc)
    print(f"Ran {len(todo) - len(failed)} lesson(s), {len(failed)} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
