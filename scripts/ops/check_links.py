"""Monthly link check for PapaCode (Papa Python and friends). Runs in GitHub Actions after `npm run check`.

1. Internal: every href/src in dist/**/*.html that points inside the site must
   resolve to a built file.
2. Live: every URL in the live sitemap must answer 200 (skipped with --offline).
3. External: every outside link found in dist (deduplicated) must not answer 4xx/5xx.

Prints a Markdown summary; exit code 1 if anything is broken.
"""
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DIST = ROOT / "dist"
LINK = re.compile(r'(?:href|src)="([^"#]+)')
UA = {"User-Agent": "Mozilla/5.0 (pythoncrunch link check)"}


def status(url, method="HEAD"):
    req = urllib.request.Request(url, method=method, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        if method == "HEAD" and e.code in (403, 405, 501):
            return status(url, "GET")
        return e.code
    except Exception as e:  # noqa: BLE001
        return type(e).__name__


def main():
    offline = "--offline" in sys.argv
    site = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--site=")),
                "https://pythoncrunch.sahgaurav1194.workers.dev")
    pages = sorted(DIST.rglob("*.html"))
    broken, external = [], set()
    for page in pages:
        for href in LINK.findall(page.read_text(encoding="utf-8")):
            if href.startswith(("mailto:", "data:", "javascript:")):
                continue
            if href.startswith(("http://", "https://", "//")):
                if not href.startswith(site):
                    external.add(href if not href.startswith("//") else "https:" + href)
                continue
            rel = page.parent.relative_to(DIST).as_posix()
            base = "/" if rel == "." else f"/{rel}/"
            path = urllib.parse.urlparse(urllib.parse.urljoin(base, href)).path
            target = DIST / urllib.parse.unquote(path).lstrip("/")
            if not (target.is_file() or (target / "index.html").is_file()):
                broken.append(f"{page.relative_to(DIST)} -> {href}")

    lines = [f"**Internal links:** {len(pages)} pages checked, {len(broken)} broken."]
    lines += [f"- `{b}`" for b in sorted(set(broken))[:50]]

    bad_live = bad_ext = []
    if not offline:
        sm = urllib.request.urlopen(urllib.request.Request(site + "/sitemap.xml", headers=UA), timeout=20).read().decode()
        urls = re.findall(r"<loc>([^<]+)</loc>", sm)
        # The sitemap uses SITE_URL; check the same paths on the host we can reach.
        paths = [urllib.parse.urlparse(u).path for u in urls]
        bad_live = [(p, s) for p in paths if (s := status(site + p, "GET")) != 200]
        lines.append(f"**Live pages:** {len(paths)} sitemap URLs checked, {len(bad_live)} not OK.")
        lines += [f"- `{p}` -> {s}" for p, s in bad_live[:50]]
        bad_ext = [(u, s) for u in sorted(external) if not (isinstance(s := status(u), int) and s < 400)]
        lines.append(f"**Outside links:** {len(external)} checked, {len(bad_ext)} not OK.")
        lines += [f"- {u} -> {s}" for u, s in bad_ext[:50]]

    print("\n".join(lines))
    sys.exit(1 if broken or bad_live or bad_ext else 0)


if __name__ == "__main__":
    main()
