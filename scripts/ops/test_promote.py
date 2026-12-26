"""Tests for promote.py with a fake network: nothing is posted twice, a refused post is retried another day."""
import importlib.util
import json
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location("promote", Path(__file__).with_name("promote.py"))
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)

issue, sent = {}, []


def fake_http(url, data=None, headers=None, method=None, raw=False):
    if "/issues?" in url:
        return [dict(issue)] if issue else []
    if "/issues" in url:
        issue.update(data, number=1, labels=data.get("labels", ["promo-log"]))
        return dict(issue)
    raise AssertionError(url)


p.http = fake_http
p.os.environ.update(GITHUB_REPOSITORY="o/r", GH_TOKEN="x")
day, nextday = p.dt.date(2026, 12, 28), p.dt.date(2026, 12, 29)


def refuse():
    raise p.Refused("no")


def lost():
    raise TimeoutError


# Sent once, and a new run knows about it.
p.Log(True).send("telegram", "a", day, lambda: sent.append("a"))
log = p.Log(True)
assert log.used("telegram") == {"a"} and log.posted_on("telegram", day) and not log.posted_on("telegram", nextday)
assert not log.used("bluesky")

# A clear refusal leaves no trace; an unknown result stays, so it is not sent again.
for item, fn, kept in (("b", refuse, False), ("c", lost, True)):
    try:
        p.Log(True).send("telegram", item, nextday, fn)
    except (p.Refused, TimeoutError):
        pass
    assert (item in p.Log(True).used("telegram")) is kept, item
assert "| 2026-12-29 | telegram | c | sending |" in issue["body"]

# Hashtag positions are UTF-8 bytes, and a # inside the text is not a tag.
text = "é #1 trick\n\n#Python #SQL"
got = [text.encode()[f["index"]["byteStart"]:f["index"]["byteEnd"]].decode() for f in p.tag_facets(text)]
assert got == ["#Python", "#SQL"], got

# Quiz markup is cleaned but code that looks like a tag survives.
assert p.plain("<code>len(obj)</code> &lt;div&gt;") == "len(obj) <div>"
json.dumps(p.telegram_quiz({"q": "q", "options": ["a", "b"], "correct": 1, "role": "Python Developer", "level": "Easy", "href": "/x/"}))
print("Promotion agent tests OK.")
sys.exit(0)
