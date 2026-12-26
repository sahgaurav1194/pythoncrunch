"""PapaCode promotion agent. Runs daily in GitHub Actions; standard library only, no Claude usage.

  python3 -I scripts/ops/promote.py            dry run: prints what would be posted, sends nothing
  python3 -I scripts/ops/promote.py --post     really post (only the workflow does this)
  python3 -I scripts/ops/promote.py --check    validate content/promo/ (part of `npm run check`)

What it does (days are IST):
  Telegram   Mon/Wed/Fri the next post from content/promo/queue.json, other days the site's
             interview question of the day as a quiz.
  Bluesky    Mon/Wed/Fri the next queue post; a question once the queue is used up.
  IndexNow   tells Bing, Yandex and others about new pages.
  Drafts     Saturdays: opens a GitHub issue with one ready-to-paste draft for a site that
             does not allow automated posts.

A channel without its secrets is skipped. Nothing is ever posted twice: the "Promotion log" issue
records an item before it is sent, and an item whose result is unknown is not retried.
"""
import datetime as dt
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
PROMO = ROOT / "content" / "promo"
SITE = "https://papacode.dev"
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
QUEUE_DAYS = (0, 2, 4)            # Mon, Wed, Fri
DRAFT_DAY = 5                     # Sat
BSKY = "https://bsky.social/xrpc/"
BSKY_MAX = 300
LOG_TITLE = "Promotion log"
STATE = re.compile(r"<!-- promo-state (.*?) -->", re.S)
SEEN = ROOT / ".cache" / "indexnow-urls.txt"   # kept between runs by actions/cache


class Refused(Exception):
    """The service clearly said no, so nothing was posted and it is safe to try again another day."""


def http(url, data=None, headers=None, method=None, raw=False):
    """JSON in, JSON out. Error messages never contain the URL, because Telegram's holds the bot token."""
    headers = {"User-Agent": "papacode-promote", **(headers or {})}
    if data is not None and not isinstance(data, bytes):
        data = json.dumps(data).encode()
        headers.setdefault("Content-Type", "application/json; charset=utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:300]
        if 400 <= e.code < 500:
            raise Refused(f"HTTP {e.code}: {detail}") from None
        raise RuntimeError(f"HTTP {e.code}: {detail}") from None
    return body if raw else json.loads(body or b"{}")


# ---------- content ----------

def queue():
    return json.loads((PROMO / "queue.json").read_text(encoding="utf-8"))


def drafts():
    return sorted((PROMO / "drafts").glob("*.md"))


def post_text(item):
    return item["text"] + "\n\n" + " ".join("#" + t for t in item.get("tags", []))


def link(path, source):
    return f"{SITE}{path}?utm_source={source}"


def plain(s):
    return html.unescape(re.sub(r"</?(code|b|i|em|strong)>", "", s))


def check():
    bad, ids = [], set()
    for p in queue():
        where = f"queue.json {p.get('id')}"
        if p["id"] in ids:
            bad.append(f"{where}: duplicate id")
        ids.add(p["id"])
        if not re.fullmatch(r"/([a-z0-9-]+/)*", p["path"]):
            bad.append(f"{where}: path must look like /python/some-lesson/")
        if len(post_text(p)) > BSKY_MAX:
            bad.append(f"{where}: {len(post_text(p))} characters, Bluesky allows {BSKY_MAX}")
        if not all(re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", t) for t in p.get("tags", [])):
            bad.append(f"{where}: tags are letters and digits, without #")
    for d in drafts():
        t = d.read_text(encoding="utf-8")
        if not t.startswith("# ") or "\n---\n" not in t:
            bad.append(f"{d.name}: needs a '# title' line and a --- line before the draft")
    if bad:
        sys.exit("Promotion content problems:\n" + "\n".join(bad))
    print(f"Promotion content OK: {len(ids)} posts, {len(drafts())} drafts.")


def page_meta(path):
    """Title, description and share image of the live page; also proves that the page exists."""
    page = http(SITE + path, raw=True).decode(errors="replace")

    def og(name):
        m = re.search(rf'property="og:{name}" content="([^"]*)"', page)
        return html.unescape(m.group(1)) if m else ""
    return og("title"), og("description"), og("image")


def daily_question(day, used):
    """The hub's question for this date, or the next one not used yet."""
    hub = http(SITE + "/", raw=True).decode()
    n = int(re.search(r'data-len="(\d+)"', hub).group(1))    # DailyQuestion.astro
    start = (day - dt.date(1970, 1, 1)).days
    for k in range(60):
        q = http(f"{SITE}/daily/{(start + k) % n}.json")
        texts = [plain(q["q"])] + [plain(o) for o in q["options"]]
        fits = len(texts[0]) <= 300 and all(len(t) <= 100 for t in texts[1:])
        if q["href"] not in used and fits:
            return {**q, "q": texts[0], "options": texts[1:]}
    return None


# ---------- the log issue ----------

class Log:
    def __init__(self, live):
        self.live = live
        self.repo, self.token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GH_TOKEN")
        self.number, self.items = None, []
        if self.repo and self.token:
            # Only issues opened by the workflow count, so nobody else can plant a fake log.
            for i in self.gh("GET", "issues?labels=promo-log&state=all&creator=github-actions%5Bbot%5D&per_page=20"):
                m = STATE.search(i["body"] or "")
                if i["title"] == LOG_TITLE and m:
                    self.number, self.items = i["number"], json.loads(m.group(1))
                    break
        elif live:
            sys.exit("GITHUB_REPOSITORY and GH_TOKEN are needed to post, so that nothing is posted twice.")

    def gh(self, method, path, data=None):
        return http(f"https://api.github.com/repos/{self.repo}/{path}", data, {
            "Authorization": f"Bearer {self.token}", "Accept": "application/vnd.github+json"}, method)

    def used(self, channel):
        return {i["id"] for i in self.items if i["ch"] == channel}

    def posted_on(self, channel, day):
        return any(i["ch"] == channel and i["day"] == day.isoformat() for i in self.items)

    def save(self):
        if not self.live:
            return
        # Quizzes come from a long list: remember the last 300. Everything else is kept.
        quiz = [i for i in self.items if i["id"].startswith("/")]
        old = {id(i) for i in quiz[:-300]}
        self.items = [i for i in self.items if id(i) not in old]
        rows = [f"| {i['day']} | {i['ch']} | {i['id']} | {i['st']} |" for i in reversed(self.items[-60:])]
        body = "\n".join([
            "What the promotion agent has posted (newest first). It edits this issue itself; please don't change it.",
            "`sending` means the result is unknown: check the channel. It is never sent again.", "",
            "| Date | Channel | Item | Result |", "|---|---|---|---|", *rows, "",
            f"<!-- promo-state {json.dumps(self.items, separators=(',', ':'))} -->"])
        if self.number:
            self.gh("PATCH", f"issues/{self.number}", {"body": body})
        else:
            issue = self.gh("POST", "issues", {"title": LOG_TITLE, "body": body, "labels": ["promo-log"]})
            if not issue["labels"]:       # the next run finds the log by its label
                raise RuntimeError("the log issue has no promo-log label, so nothing was posted")
            self.number = issue["number"]

    def send(self, channel, item_id, day, fn):
        """Record, send, record the result."""
        entry = {"day": day.isoformat(), "ch": channel, "id": item_id, "st": "sending"}
        self.items.append(entry)
        self.save()
        try:
            entry["st"] = fn() or "sent"
        except Refused:
            self.items.remove(entry)
            raise
        finally:
            self.save()


# ---------- channels ----------

def telegram(method, payload):
    r = http(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/{method}",
             {"chat_id": os.environ["TELEGRAM_CHANNEL"], **payload})
    if not r.get("ok"):
        raise Refused(r.get("description", "Telegram said no"))
    chat, mid = r["result"]["chat"], r["result"]["message_id"]
    return f"https://t.me/{chat['username']}/{mid}" if chat.get("username") else "sent"


def telegram_message(item):
    url = link(item["path"], "telegram")
    return {"text": f"{item['text']}\n\n{url}\n\n" + " ".join("#" + t for t in item.get("tags", [])),
            "link_preview_options": {"url": url, "prefer_large_media": True}}


def telegram_quiz(q):
    return {"question": q["q"], "options": [{"text": o} for o in q["options"]], "type": "quiz",
            "correct_option_ids": [q["correct"]],
            "explanation": f"{q['role']}, {q['level'].lower()}. The full answer is on the page below.",
            "reply_markup": {"inline_keyboard": [[{"text": "See the full answer", "url": link(q["href"], "telegram")}]]}}


def question_post(q):
    """A question as plain text for Bluesky, or None when it is too long."""
    opts = "\n".join(f"{'ABCDEFGH'[i]}) {o}" for i, o in enumerate(q["options"]))
    item = {"id": q["href"], "path": q["href"], "text": f"Interview question:\n{q['q']}\n\n{opts}", "tags": ["CodingInterview"]}
    return item if len(post_text(item)) <= BSKY_MAX else None


def tag_facets(text):
    """Bluesky needs the position of every hashtag, counted in UTF-8 bytes. Only our last line has tags."""
    out, base = [], text.rfind("\n") + 1
    for m in re.finditer(r"#(\w+)", text[base:]):
        a = len(text[:base + m.start()].encode())
        out.append({"index": {"byteStart": a, "byteEnd": a + len(m.group(0).encode())},
                    "features": [{"$type": "app.bsky.richtext.facet#tag", "tag": m.group(1)}]})
    return out


def bluesky(item, meta):
    s = http(BSKY + "com.atproto.server.createSession", {
        "identifier": os.environ["BLUESKY_HANDLE"].lstrip("@"), "password": os.environ["BLUESKY_APP_PASSWORD"]})
    auth, did = {"Authorization": f"Bearer {s['accessJwt']}"}, s["did"]
    label_as_bot(auth, did)
    title, desc, image = meta
    card = {"uri": link(item["path"], "bluesky"), "title": title, "description": desc}
    if image.startswith(SITE):
        png = http(image, raw=True)
        if len(png) < 950_000:
            card["thumb"] = http(BSKY + "com.atproto.repo.uploadBlob", png, {**auth, "Content-Type": "image/png"})["blob"]
    text = post_text(item)
    r = http(BSKY + "com.atproto.repo.createRecord", {
        "repo": did, "collection": "app.bsky.feed.post", "record": {
            "$type": "app.bsky.feed.post", "text": text, "langs": ["en"], "facets": tag_facets(text),
            "createdAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "embed": {"$type": "app.bsky.embed.external", "external": card}}}, auth)
    return f"https://bsky.app/profile/{did}/post/{r['uri'].rsplit('/', 1)[-1]}"


def label_as_bot(auth, did):
    """Bluesky asks automated accounts to carry the `bot` label. Adds it once and keeps the rest of the profile."""
    where = {"repo": did, "collection": "app.bsky.actor.profile", "rkey": "self"}
    try:
        got = http(f"{BSKY}com.atproto.repo.getRecord?repo={did}&collection={where['collection']}&rkey=self", headers=auth)
    except Refused as e:
        if "RecordNotFound" not in str(e):
            raise
        got = {"value": {"$type": "app.bsky.actor.profile"}, "cid": None}
    profile = got["value"]
    values = profile.get("labels", {}).get("values", [])
    if any(v.get("val") == "bot" for v in values):
        return
    profile["labels"] = {"$type": "com.atproto.label.defs#selfLabels", "values": [*values, {"val": "bot"}]}
    http(BSKY + "com.atproto.repo.putRecord", {**where, "record": profile, "swapRecord": got["cid"]}, auth)


def indexnow(live):
    key = next(p.stem for p in (ROOT / "public").glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", p.stem))
    urls = re.findall(r"<loc>([^<]+)</loc>", http(f"{SITE}/sitemap.xml", raw=True).decode())
    seen = set(SEEN.read_text().split()) if SEEN.exists() else set()
    new = [u for u in urls if u not in seen][:10_000]
    if not new:
        return "no new pages"
    if live:
        if http(f"{SITE}/{key}.txt", raw=True).decode().strip() != key:
            raise RuntimeError("the IndexNow key file is not live yet")
        http("https://api.indexnow.org/indexnow", {"host": "papacode.dev", "key": key, "urlList": new}, raw=True)
        SEEN.parent.mkdir(exist_ok=True)
        SEEN.write_text("\n".join(urls))
    return f"{len(new)} new pages {'sent' if live else 'would be sent'}"


# ---------- one daily run ----------

def main():
    live = "--post" in sys.argv
    day = dt.datetime.now(IST).date()
    log, failed = Log(live), []
    posts = queue()

    def step(name, fn):
        try:
            print(f"- **{name}:** {fn()}")
        except Exception as e:  # noqa: BLE001  one channel failing must not stop the others
            failed.append(name)
            print(f"- **{name}: FAILED** {type(e).__name__}: {e}")

    def next_post(channel):
        return next((p for p in posts if p["id"] not in log.used(channel)), None) if day.weekday() in QUEUE_DAYS else None

    def ready(channel, *secrets):
        """A reason to skip, or None. A dry run goes on without secrets."""
        if live and not all(os.environ.get(s) for s in secrets):
            return "skipped, not set up yet (see docs/promotion.md)"
        return "already posted today" if log.posted_on(channel, day) else None

    def run_telegram():
        if why := ready("telegram", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHANNEL"):
            return why
        if item := next_post("telegram"):
            page_meta(item["path"])
            method, payload, item_id = "sendMessage", telegram_message(item), item["id"]
        else:
            q = daily_question(day, log.used("telegram"))
            if not q:
                return "no unused question that fits"
            page_meta(q["href"])
            method, payload, item_id = "sendPoll", telegram_quiz(q), q["href"]
        if not live:
            return f"would call {method}\n\n```json\n{json.dumps(payload, indent=2, ensure_ascii=False)}\n```"
        log.send("telegram", item_id, day, lambda: telegram(method, payload))
        return f"posted {item_id}"

    def run_bluesky():
        if day.weekday() not in QUEUE_DAYS:
            return "no post today (Mon, Wed, Fri)"
        if why := ready("bluesky", "BLUESKY_HANDLE", "BLUESKY_APP_PASSWORD"):
            return why
        item, skip = next_post("bluesky"), set()
        while not item:
            q = daily_question(day, log.used("bluesky") | skip)
            if not q:
                return "no unused question that fits"
            item = question_post(q)
            skip.add(q["href"])
        meta = page_meta(item["path"])
        if not live:
            return f"would post\n\n```\n{post_text(item)}\n[card] {meta[0]}\n{link(item['path'], 'bluesky')}\n```"
        log.send("bluesky", item["id"], day, lambda: bluesky(item, meta))
        return f"posted {item['id']}"

    def run_draft():
        if day.weekday() != DRAFT_DAY:
            return "next one on Saturday"
        d = next((d for d in drafts() if d.stem not in log.used("draft")), None)
        if not d:
            return "all drafts have been handed over"
        title, _, body = d.read_text(encoding="utf-8").partition("\n")
        if live:
            log.send("draft", d.stem, day, lambda: log.gh("POST", "issues", {
                "title": f"Post this week: {title[2:]}", "body": body, "labels": ["promo-draft"]})["html_url"])
        return f"{'opened' if live else 'would open'} an issue with {d.name}"

    print(f"## Promotion agent, {day:%a %d %b %Y}{'' if live else ' (dry run, nothing sent)'}\n")
    step("Telegram", run_telegram)
    step("Bluesky", run_bluesky)
    step("IndexNow", lambda: indexnow(live))
    step("Draft for you", run_draft)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    check() if "--check" in sys.argv else main()
