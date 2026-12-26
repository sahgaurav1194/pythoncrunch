"""Voice narration: turns each lesson step's explanation into a small MP3, one per level.

    python3 -m venv ../voice-venv && ../voice-venv/bin/pip install -r scripts/requirements-voice.txt
    ../voice-venv/bin/python -I scripts/voice.py python/first-program sql/tables-rows-columns
    ../voice-venv/bin/python -I scripts/voice.py --all          # every lesson (the full rollout)
    ../voice-venv/bin/python -I scripts/voice.py --all --jobs 4 # same, 4 processes (one per CPU core)

Engine: Kokoro 82M (Apache-2.0) through kokoro-onnx, CPU only, free: the full-precision model with the
"af_heart" voice, Kokoro's most natural one. The model files (~350 MB) are downloaded once from the
kokoro-onnx GitHub release into .cache/voice/ (git-ignored).

Writes public/voice/<course>/<slug>/<step>-b.mp3 (beginner text) and -i.mp3 (interview text), -h.mp3 for
lessons with Hinglish text (src/generated/hinglish/lessons.json; Kokoro's Hindi voice, phonemes from
scripts/hinglish_g2p.py), and
src/generated/voice/manifest.json, which the lesson pages read to switch the 🔊 button on.
A clip is re-made only when its text, model, voice or speed changes (hash kept in the manifest), so re-running
is cheap. The manifest is saved after every lesson, so a stopped run picks up where it left off.
Python lessons are "python/<slug>" (from src/generated/<slug>.json); others "<course>/<slug>".
"""
import hashlib, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hinglish_g2p  # noqa: E402

G2P = hashlib.sha1(Path(hinglish_g2p.__file__).read_bytes()).hexdigest()[:8]  # re-voice Hinglish when the rules change

ROOT = Path(__file__).resolve().parent.parent
GEN = ROOT / 'src' / 'generated'
OUT = ROOT / 'public' / 'voice'
MANIFEST = GEN / 'voice' / 'manifest.json'
CACHE = ROOT / '.cache' / 'voice'
REL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
MODEL, VOICES = 'kokoro-v1.0.onnx', 'voices-v1.0.bin'
VOICE, SPEED = 'af_heart', 1.0
LEVELS = {'b': 'beginner', 'i': 'interview'}
HI_VOICE = 'hf_alpha'
HINGLISH = GEN / 'hinglish' / 'lessons.json'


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
    t = re.sub(r'\bO\(([^()]*)\)', r'O of \1', t)              # O(n log n) -> O of n log n
    t = re.sub(r'(?<=[A-Za-z_)])\.(?=[A-Za-z_])', ' dot ', t)   # df.merge -> df dot merge
    t = re.sub(r'(?<=\d)%', ' percent', t)
    t = re.sub(r'\bA/B\b', 'A B', t).replace('I/O', 'I O')
    t = re.sub(r'(?<=\w)@(?=\w)', ' at ', t)
    t = re.sub(r'\s\+\s', ' plus ', t)
    t = re.sub(r'\s<\s', ' less than ', t)
    t = re.sub(r'\s>\s', ' greater than ', t)
    for a, b in (('==', ' equals equals '), ('!=', ' not equals '), ('<=', ' less than or equal to '),
                 ('>=', ' greater than or equal to '), ('->', ' to '), ('=', ' equals '), ('_', ' '),
                 ('()', ''), ('[]', ' brackets '), ('{}', ' braces '), ('e.g.', 'for example'), ('i.e.', 'that is')):
        t = t.replace(a, b)
    return re.sub(r'\s+', ' ', t).strip()


def download() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    for f in (MODEL, VOICES):
        if not (CACHE / f).exists():
            print('downloading', f, file=sys.stderr)
            urllib.request.urlretrieve(REL + f, CACHE / f)


def model(threads: int = 0):
    download()
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    opts = ort.SessionOptions()
    if threads:
        opts.intra_op_num_threads, opts.inter_op_num_threads = threads, 1
    sess = ort.InferenceSession(str(CACHE / MODEL), opts, providers=['CPUExecutionProvider'])
    return Kokoro.from_session(sess, str(CACHE / VOICES))


def to_mp3(samples, rate: int, dest: Path) -> None:
    import soundfile as sf
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, samples, rate)
        # mono 24 kHz, 32 kbps: clear for speech, ~4 KB a second
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '32k', str(dest)], check=True)


_tts, _threads = None, 0


def _init(threads: int) -> None:
    global _threads
    _threads = threads


def voice_lesson(key: str, old: dict) -> tuple[str, dict]:
    """Makes the missing or changed clips of one lesson; returns its manifest entry."""
    global _tts
    lesson = json.loads(lesson_path(key).read_text())
    hi = json.loads(HINGLISH.read_text()).get(key) if HINGLISH.exists() else None
    new = {}
    for i, step in enumerate(lesson['steps']):
        texts = {tag: step['explain'][level] for tag, level in LEVELS.items()}
        if hi:
            texts['h'] = hi[i][0]
        for tag, raw in texts.items():
            text = speakable(raw)
            name = f'{i}-{tag}'
            v = HI_VOICE if tag == 'h' else VOICE
            h = hashlib.sha1(f'{MODEL}|{v}|{SPEED}|{text}|g2p{G2P}'.encode() if tag == 'h' else f'{MODEL}|{VOICE}|{SPEED}|{text}'.encode()).hexdigest()[:12]
            new[name] = h
            dest = OUT / key / f'{name}.mp3'
            if old.get(name) == h and dest.exists():
                continue
            _tts = _tts or model(_threads)
            if tag == 'h':
                ph = hinglish_g2p.phonemize(text, lambda s: _tts.tokenizer.phonemize(s, 'en-us'))
                samples, rate = _tts.create(ph, voice=HI_VOICE, speed=SPEED, is_phonemes=True)
            else:
                samples, rate = _tts.create(text, voice=VOICE, speed=SPEED, lang='en-us')
            to_mp3(samples, rate, dest)
    for stale in (OUT / key).glob('*.mp3'):
        if stale.stem not in new:
            stale.unlink()
    return key, {'steps': len(lesson['steps']), 'hash': new}


def save(manifest: dict) -> None:
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    tmp = MANIFEST.with_suffix('.tmp')
    tmp.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + '\n')
    os.replace(tmp, MANIFEST)


def main(args: list[str]) -> None:
    jobs = 1
    if '--jobs' in args:
        i = args.index('--jobs')
        jobs = int(args[i + 1])
        args = args[:i] + args[i + 2:]
    keys = all_keys() if args == ['--all'] else args
    if not keys:
        sys.exit(__doc__)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    download()
    with ProcessPoolExecutor(jobs, initializer=_init, initargs=(1 if jobs > 1 else 0,)) as pool:
        futs = [pool.submit(voice_lesson, k, manifest.get(k, {}).get('hash', {})) for k in keys]
        for n, fut in enumerate(as_completed(futs), 1):
            key, entry = fut.result()
            manifest[key] = entry
            save(manifest)
            print(f'[{n}/{len(keys)}] voiced', key, len(entry['hash']), 'clips', flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
