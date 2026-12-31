"""Reading order of a course's parts: Basic, then Intermediate, then Advanced (src/levels.json).

Used by trace.py (Python) and courses.py (every other course) to sort the generated index.json files,
so every page, "Next chapter" link, path and cheat sheet follows the same order.
"""
import json
from pathlib import Path

LEVELS = json.loads((Path(__file__).resolve().parent.parent / "src" / "levels.json").read_text(encoding="utf-8"))


def sort_index(course, index):
    """Sort a course index in place by level, part and chapter order; returns a list of errors."""
    groups = LEVELS.get(course, [])
    order = [p for g in groups for p in g]
    parts = {x["part"] for x in index}
    if len(groups) != 3 or not all(groups) or len(order) != len(set(order)) or set(order) != parts:
        return [f"src/levels.json: {course} needs 3 levels that name each of its parts once: {sorted(parts)}"]
    index.sort(key=lambda x: (order.index(x["part"]), x["order"]))
    return []
