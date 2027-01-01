"""Hand-drawn pictures for Python chapters, for ideas the recorded values cannot show (threads, classes, lookups).

Read by scripts/trace.py. Source: content/python-pics/*.txt, one block per step:

  === <slug> <step number>
  main 120,60 blue | main thread | small text        box: id, centre, options | label | second line
  ?worker 300,60 | worker                            "?" = hidden until a beat shows it
  text t 100,20 | words                              (code = same, left-aligned)
  cells a 100,100 40 sage | 1 2 3                    boxes a0, a1, a2 ("~" = a space inside a cell)
  bars b 100,60 w400 | caption | Plain:344 Slim:48   (x,y = top left; beat: b=Plain:344~Slim:0)
  edge main>worker | label                           hidden while one of its ends is hidden
  lanes 6                                            a timeline with 6 time units, then:
  lane m 60 | main                                   one line of it (y), and its blocks:
  ?run r1 m 0-2 blue | works
  @ what the first frame says
  @8 what to say when line 8 is next | +worker *main -t main=new~label main^red main/sub~text main@300,60 %main

Options: a tone (blue sage lav peach yellow red plain), a shape (pill circle db queue user), w90, h40, s12 (font size),
bg (a background other boxes may sit on), dash, both, down, dim.
Beats: + show (or undo a fade), - hide, * highlight (new and changed ones are too, unless they get a colour), % fade, ! undo the fade, x cross out; Ids may use * as a wildcard.
When a beat starts, always after the beat before it:
  @8   line 8 is the next to run      @8!  line 8 has just run       @out  something new was printed
  @r   a function returns             @end the program has finished (or one more thought there)  @+    same moment, next thought (the frame is repeated)
For steps with threads or asyncio use only lines of the main program: the rest can change from run to run.
"""
import fnmatch
import re
from pathlib import Path

TONES = {"blue", "sage", "lav", "peach", "yellow", "red", "plain"}
SHAPES = {"pill", "circle", "db", "queue", "user"}
FLAGS = {"bg", "dash", "both", "down", "dim"}
X0, X1 = 110, 590  # a timeline runs between these


class PicError(Exception):
    pass


def sp(s):
    return s.replace("~", "\u00a0")


def items(s):
    return [[k, float(v)] for k, v in (t.split(":") for t in s.split())]


def options(words):
    o = {}
    for w in words:
        if w in TONES:
            if w != "plain":
                o["tone"] = w
        elif w in SHAPES:
            o["shape"] = w
        elif w in FLAGS:
            o[w] = True
        elif re.fullmatch(r"[whs]\d+", w):
            o[{"w": "w", "h": "h", "s": "size"}[w[0]]] = int(w[1:])
        else:
            raise PicError(f"unknown option {w!r}")
    return o


def box(eid, x, y, opts, label="", sub=""):
    o = options(opts)
    size = o.get("size", 13)
    e = {"id": eid, "type": "box", "x": x, "y": y, "label": label,
         "w": o.pop("w", None) or max(44, round(max(len(label) * size * .61, len(sub) * 6.9) + 20)), "h": o.pop("h", None) or (46 if sub else 36)}
    if sub:
        e["sub"] = sub
    return e | o


def element(line, tl):
    """One source line -> elements."""
    head, *parts = [p.strip() for p in re.split(r" \|(?: |$)", line)]
    hide = head.startswith("?")
    w = head.lstrip("?").split()
    label = (parts[0] if parts else "").replace("  ", "\u00a0\u00a0")  # SVG would show one space
    sub = parts[1] if len(parts) > 1 else ""
    kind = w[0]
    if kind == "lanes":
        tl["n"] = float(w[1])
        return []
    if kind == "lane":
        y = tl["y"][w[1]] = int(w[2])
        out = [{"id": w[1], "type": "text", "x": X0 - 54, "y": y + 4, "text": label},
               {"id": w[1] + "_", "type": "box", "x": (X0 + X1) / 2, "y": y + 22, "w": X1 - X0, "h": 3, "label": "", "bg": True}]
    elif kind == "run":
        a, b = map(float, w[3].split("-"))
        u = (X1 - X0) / tl["n"]
        e = box(w[1], round(X0 + u * (a + b) / 2, 1), tl["y"][w[2]], w[4:], label, sub)
        e["w"] = round(u * (b - a) - 4)
        out = [e]
    elif kind == "edge":
        a, b = w[1].split(">")
        out = [{"id": w[1], "type": "edge", "from": a, "to": b} | options(w[2:]) | ({"label": label} if label else {})]
    elif kind in ("text", "code"):
        x, y = map(int, w[2].split(","))
        out = [{"id": w[1], "type": "text", "x": x, "y": y, "text": label} | options(w[3:]) | ({"anchor": "start"} if kind == "code" else {})]
    elif kind == "bars":
        x, y = map(int, w[2].split(","))
        out = [{"id": w[1], "type": "bars", "x": x, "y": y, "label": label, "items": items(sub)} | options(w[3:])]
    elif kind == "cells":
        x, y = map(int, w[2].split(","))
        c = int(w[3])
        o = options(w[4:])
        out = [{"id": f"{w[1]}{i}", "type": "box", "x": x + i * c, "y": y, "w": c - 3, "h": 34, "label": sp(t)} | o for i, t in enumerate(label.split())]
    else:
        x, y = map(int, w[1].split(","))
        out = [box(kind, x, y, w[2:], label, sub)]
    if hide:
        for e in out:
            e["hidden"] = True
    return out


def beat(line, ids, tones):
    m = re.match(r"@(\S*) (.*?)(?: \| (.*))?$", line)
    if not m:
        raise PicError(f"bad beat {line!r}")
    sets, hot = {}, []

    def match(pat):
        got = fnmatch.filter(ids, pat.replace("[", "[[]"))
        if not got:
            raise PicError(f"no element {pat!r}")
        return got
    for t in (m[3] or "").split():
        if t[0] in "+-*%!x" and not re.match(r"[\w>*]+[=^/@]", t):
            for i in match(t[1:]):
                if t[0] in "+*":
                    hot.append(i)
                if t[0] != "*":
                    sets.setdefault(i, {}).update({"+": {"hidden": False, "dim": False}, "-": {"hidden": True}, "%": {"dim": True}, "!": {"dim": False}, "x": {"down": True}}[t[0]])
            continue
        p = re.match(r"([^=^/@]+)([=^/@])(.*)$", t)
        if not p:
            raise PicError(f"bad change {t!r}")
        for i in match(p[1]):
            s = sets.setdefault(i, {})
            if p[2] == "=":
                if tones[i] == "bars":
                    s["items"] = items(sp(p[3]))
                else:
                    s["text" if tones[i] == "text" else "label"] = sp(p[3])
            elif p[2] == "^":
                s["tone"] = p[3]
            elif p[2] == "/":
                s["sub"] = sp(p[3])
            else:
                s["x"], s["y"] = map(int, p[3].split(","))
            if p[2] != "^":
                hot.append(i)
    hot = [i for i in hot if "tone" not in sets.get(i, {}) or f"*{i}" in (m[3] or "").split()]  # let the new colour show
    return {"on": m[1], "say": m[2], "set": sets, "hot": list(dict.fromkeys(hot))}


def load(folder):
    """{(slug, step number): {"els", "beats"}} from every file in the folder."""
    out = {}
    for path in sorted(Path(folder).glob("*.txt")):
        key = els = None
        for n, line in enumerate(path.read_text(encoding="utf-8").split("\n"), 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            try:
                if line.startswith("==="):
                    slug, step = line[3:].split()
                    key = (slug, int(step))
                    if key in out:
                        raise PicError(f"{slug} {step} is drawn twice")
                    els, tl = [], {"y": {}}
                    out[key] = {"els": els, "beats": []}
                elif line.startswith("@"):
                    out[key]["beats"].append(beat(line, [e["id"] for e in els], {e["id"]: e["type"] for e in els}))
                else:
                    els += element(line, tl)
            except (PicError, ValueError, KeyError, IndexError) as ex:
                raise PicError(f"{path.name}:{n}: {type(ex).__name__}: {ex}") from ex
    for (slug, step), p in out.items():
        ids = [e["id"] for e in p["els"]]
        if len(set(ids)) != len(ids):
            raise PicError(f"{slug} {step}: an id is used twice")
        if not p["beats"] or p["beats"][0]["on"]:
            raise PicError(f"{slug} {step}: the first beat must start with '@ '")
        for e in p["els"]:
            if e["type"] == "edge" and not {e["from"], e["to"]} <= set(ids):
                raise PicError(f"{slug} {step}: edge {e['id']} has a missing end")
            if e["type"] == "bars":  # one scale for all beats
                e["max"] = max(v for its in [e["items"]] + [b["set"][e["id"]]["items"] for b in p["beats"] if "items" in b["set"].get(e["id"], {})] for _, v in its)
        for b in p["beats"]:  # "+" undoes a fade only where there was one
            for i, s in b["set"].items():
                if s.get("hidden") is False and not any(c["set"].get(i, {}).get("dim") for c in p["beats"]):
                    s.pop("dim", None)
        fade_edges(p)
    return out


def fade_edges(p):
    """An arrow fades with the boxes at its ends."""
    now = {e["id"]: e.get("dim", False) for e in p["els"]}
    edges = [e for e in p["els"] if e["type"] == "edge"]
    for b in p["beats"]:
        now.update({i: s["dim"] for i, s in b["set"].items() if "dim" in s})
        for e in edges:
            faded = now[e["from"]] or now[e["to"]]
            if now[e["id"]] != faded and "dim" not in b["set"].get(e["id"], {}):
                b["set"].setdefault(e["id"], {})["dim"] = now[e["id"]] = faded


def find(frames, on, i):
    """First frame after i where the beat starts."""
    for j in range(i + 1, len(frames)):
        f, last = frames[j], frames[j - 1]
        if on == "end" and f["event"] == "end" or on == "out" and f["stdout"] != last["stdout"] or on == "r" and f["event"] == "return":
            return j
        if on.isdigit() and f["event"] == "line" and f["line"] == int(on) or on.endswith("!") and last["event"] == "line" and last["line"] == int(on[:-1]):
            return j
    raise PicError(f"beat @{on} never comes")


def attach(pic, frames):
    """Time the beats: returns (frames, pic for the player). "@+" repeats a frame."""
    frames = list(frames)
    starts, i = [0], 0
    for b in pic["beats"][1:]:
        if b["on"] == "+" or b["on"] == "end" and i == len(frames) - 1:
            frames.insert(i + 1, frames[i])
            i += 1
        else:
            i = find(frames, b["on"], i)
        starts.append(i)
    at, k = [], -1
    for j in range(len(frames)):
        if k + 1 < len(starts) and starts[k + 1] == j:
            k += 1
        at.append(k)
    beats = [{k: v for k, v in b.items() if k != "on" and v} for b in pic["beats"]]
    return frames, {"scene": {"els": pic["els"]}, "beats": beats, "at": at}
