"""Hinglish lesson text: content/hinglish/<course>/<slug>.json -> src/generated/hinglish/lessons.json.

    python3 -I scripts/hinglish.py           # write the generated file
    python3 -I scripts/hinglish.py --check   # fail if it is stale or a file doesn't match its lesson

A Hinglish file adds a third explanation level ("Hinglish", Roman script) to an existing lesson:
    {"steps": [{"explain": "...", "takeaway": "..."}, ...]}   one entry per lesson step, in order.
Write it from the lesson's Beginner text (same meaning, simple everyday Hinglish, code and technical
terms stay in English with backticks). Takeaway <= 160 chars. To add a lesson or a whole course, drop
more files in; nothing else changes. Voice clips (<step>-h.mp3) come from scripts/voice.py.
Python lessons are content/hinglish/python/<slug>.json; others content/hinglish/<course>/<slug>.json.
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'content' / 'hinglish'
GEN = ROOT / 'src' / 'generated'
OUT = GEN / 'hinglish' / 'lessons.json'


def lesson_file(course: str, slug: str) -> Path:
    return GEN / f'{slug}.json' if course == 'python' else GEN / course / f'{slug}.json'


def build() -> dict:
    out, errors = {}, []
    for f in sorted(SRC.glob('*/*.json')):
        key = f'{f.parent.name}/{f.stem}'
        lf = lesson_file(f.parent.name, f.stem)
        if not lf.exists():
            errors.append(f'{key}: no such lesson'); continue
        steps = json.loads(f.read_text())['steps']
        n = len(json.loads(lf.read_text())['steps'])
        if len(steps) != n:
            errors.append(f'{key}: {len(steps)} Hinglish steps, lesson has {n}')
        for i, s in enumerate(steps):
            if set(s) != {'explain', 'takeaway'} or not all(isinstance(v, str) and v.strip() for v in s.values()):
                errors.append(f'{key} step {i}: needs non-empty explain + takeaway')
            elif len(s['takeaway']) > 160:
                errors.append(f'{key} step {i}: takeaway over 160 chars')
            elif len(s['explain']) > 600:
                errors.append(f'{key} step {i}: explain over 600 chars')
        out[key] = [[s['explain'], s['takeaway']] for s in steps]
    if errors:
        sys.exit('hinglish: ' + '\n  '.join(errors))
    return out


def main() -> None:
    text = json.dumps(build(), ensure_ascii=False, separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit('hinglish: src/generated/hinglish/lessons.json is stale, run npm run trace')
        print('hinglish: ok')
        return
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(text)
    print('hinglish: wrote', len(json.loads(text)), 'lessons')


if __name__ == '__main__':
    main()
