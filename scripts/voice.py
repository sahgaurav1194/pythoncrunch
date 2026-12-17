"""Voice narration: turns each lesson step's explanation into a small MP3, one per level.

    python3 -m venv ../voice-venv && ../voice-venv/bin/pip install -r scripts/requirements-voice.txt
    ../voice-venv/bin/python -I scripts/voice.py python/first-program sql/tables-rows-columns
    ../voice-venv/bin/python -I scripts/voice.py --all          # every lesson (the full rollout)

Engine: Kokoro 82M (Apache-2.0) through kokoro-onnx, CPU only, free. The model files (~120 MB) are
downloaded once from the kokoro-onnx GitHub release into .cache/voice/ (git-ignored).

Writes public/voice/<course>/<slug>/<step>-b.mp3 (beginner text) and -i.mp3 (interview text), and
src/generated/voice/manifest.json, which the lesson pages read to switch the 🔊 button on.
A clip is re-made only when its text, voice or speed changes (hash kept in the manifest), so re-running is cheap.
Python lessons are "python/<slug>" (from src/generated/<slug>.json); others "<course>/<slug>".
"""
import hashlib, json, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEN = ROOT / 'src' / 'generated'
OUT = ROOT / 'public' / 'voice'
MANIFEST = GEN / 'voice' / 'manifest.json'
CACHE = ROOT / '.cache' / 'voice'
REL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
MODEL, VOICES = 'kokoro-v1.0.int8.onnx', 'voices-v1.0.bin'
VOICE, SPEED = 'am_michael', 1.0
LEVELS = {'b': 'beginner', 'i': 'interview'}


def lesson_path(key: str) -> Path:
    course, slug = key.split('/', 1)
    return GEN / f'{slug}.json' if course == 'python' else GEN / course / f'{slug}.json'


def all_keys() -> list[str]:
    keys = [f'python/{p.stem}' for p in GEN.glob('*.json') if p.stem != 'index']
    for d in sorted(p for p in GEN.iterdir() if p.is_dir()):
        keys += [f'{d.name}/{p.stem}' for p in d.glob('*.json') if p.stem != 'index'
                 and 'steps' in json.loads(p.read_text())]
    return sorted(keys)


def speakable(text: str) -> str:
    """Markdown and code bits -> words a voice reads well."""
    t = re.sub(r'\*\*?|__', '', text)
    t = t.replace('`', '')
    for a, b in (('==', ' equals equals '), ('!=', ' not equals '), ('<=', ' less than or equal to '),
                 ('>=', ' greater than or equal to '), ('->', ' to '), ('=', ' equals '), ('_', ' '),
                 ('()', ''), ('[]', ' brackets '), ('{}', ' braces '), ('e.g.', 'for example'), ('i.e.', 'that is')):
        t = t.replace(a, b)
    return re.sub(r'\s+', ' ', t).strip()


def model():
    CACHE.mkdir(parents=True, exist_ok=True)
    for f in (MODEL, VOICES):
        if not (CACHE / f).exists():
            print('downloading', f, file=sys.stderr)
            urllib.request.urlretrieve(REL + f, CACHE / f)
    from kokoro_onnx import Kokoro
    return Kokoro(str(CACHE / MODEL), str(CACHE / VOICES))


def to_mp3(samples, rate: int, dest: Path) -> None:
    import soundfile as sf
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, samples, rate)
        # mono 24 kHz, 40 kbps: clear for speech, ~5 KB a second
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '40k', str(dest)], check=True)


def main(args: list[str]) -> None:
    keys = all_keys() if args == ['--all'] else args
    if not keys:
        sys.exit(__doc__)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    tts = None
    for key in keys:
        lesson = json.loads(lesson_path(key).read_text())
        old, new = manifest.get(key, {}).get('hash', {}), {}
        for i, step in enumerate(lesson['steps']):
            for tag, level in LEVELS.items():
                text = speakable(step['explain'][level])
                name = f'{i}-{tag}'
                h = hashlib.sha1(f'{VOICE}|{SPEED}|{text}'.encode()).hexdigest()[:12]
                new[name] = h
                dest = OUT / key / f'{name}.mp3'
                if old.get(name) == h and dest.exists():
                    continue
                tts = tts or model()
                samples, rate = tts.create(text, voice=VOICE, speed=SPEED, lang='en-us')
                to_mp3(samples, rate, dest)
        for stale in (OUT / key).glob('*.mp3'):
            if stale.stem not in new:
                stale.unlink()
        manifest[key] = {'steps': len(lesson['steps']), 'hash': new}
        print('voiced', key, len(new), 'clips')
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + '\n')


if __name__ == '__main__':
    main(sys.argv[1:])
