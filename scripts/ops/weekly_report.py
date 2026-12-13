"""Weekly status report for PapaCode (Papa Python and friends). Runs in GitHub Actions; uses no Claude usage.

Prints a Markdown report to stdout. Every data source is optional: a missing
secret or a failed call becomes a short note in the report, never a crash.

Environment:
  CF_API_TOKEN, CF_ACCOUNT_ID  Cloudflare token with Account > Account Analytics > Read
  SITE_HOST                    host to report on (default: the workers.dev host)
  KIT_API_KEY                  optional, Kit v4 API key, for the subscriber count
  GITHUB_REPOSITORY, GH_TOKEN  set by Actions, for repo activity
"""
import datetime as dt
import json
import os
import time
import urllib.request

SITE_HOST = os.environ.get("SITE_HOST") or "pythoncrunch.sahgaurav1194.workers.dev"
UA = {"User-Agent": "pythoncrunch-ops"}


def http(url, data=None, headers=None, timeout=30):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def cf_analytics(today):
    token, account = os.environ.get("CF_API_TOKEN"), os.environ.get("CF_ACCOUNT_ID")
    if not (token and account):
        return ["_Traffic: not connected yet. Add the `CF_API_TOKEN` and `CF_ACCOUNT_ID` "
                "repository secrets (see `docs/operator.md`)._"]
    end = today - dt.timedelta(days=1)            # last 7 full days
    start = end - dt.timedelta(days=6)
    pend, pstart = start - dt.timedelta(days=1), start - dt.timedelta(days=7)

    def f(a, b):
        return "{requestHost: %s, date_geq: %s, date_leq: %s}" % (
            json.dumps(SITE_HOST), json.dumps(a.isoformat()), json.dumps(b.isoformat()))

    def top(alias, dim, n=10):
        return ("%s: rumPageloadEventsAdaptiveGroups(limit: %d, orderBy: [count_DESC], filter: %s)"
                " { count dimensions { %s } }" % (alias, n, f(start, end), dim))

    q = "{ viewer { accounts(filter: {accountTag: %s}) { " % json.dumps(account)
    q += "now: rumPageloadEventsAdaptiveGroups(limit: 1, filter: %s) { count sum { visits } } " % f(start, end)
    q += "prev: rumPageloadEventsAdaptiveGroups(limit: 1, filter: %s) { count sum { visits } } " % f(pstart, pend)
    q += top("pages", "requestPath") + " " + top("refs", "refererHost", 8) + " " + top("countries", "countryName", 8)
    q += " } } }"
    try:
        _, body = http("https://api.cloudflare.com/client/v4/graphql",
                       data=json.dumps({"query": q}).encode(),
                       headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        res = json.loads(body)
        if res.get("errors"):
            return [f"_Traffic: Cloudflare returned an error: {res['errors'][0].get('message', '?')}_"]
        acc = res["data"]["viewer"]["accounts"][0]
    except Exception as e:  # noqa: BLE001
        return [f"_Traffic: could not reach Cloudflare ({type(e).__name__})._"]

    def tot(rows):
        return (rows[0]["count"], rows[0]["sum"]["visits"]) if rows else (0, 0)

    views, visits = tot(acc["now"])
    pviews, pvisits = tot(acc["prev"])

    def delta(a, b):
        return "new" if not b else f"{(a - b) / b:+.0%}"

    out = [f"**Traffic, {start:%d %b} to {end:%d %b}** (Cloudflare Web Analytics, {SITE_HOST})", "",
           "| | This week | Week before | Change |", "|---|---:|---:|---:|",
           f"| Visits | {visits} | {pvisits} | {delta(visits, pvisits)} |",
           f"| Page views | {views} | {pviews} | {delta(views, pviews)} |", ""]
    for title, key, dim in (("Top pages", "pages", "requestPath"),
                            ("Top referrers", "refs", "refererHost"),
                            ("Top countries", "countries", "countryName")):
        rows = acc[key]
        if rows:
            out.append(f"**{title}:** " + ", ".join(
                f"`{r['dimensions'][dim] or '(direct)'}` {r['count']}" for r in rows))
            out.append("")
    return out


def kit_subscribers():
    key = os.environ.get("KIT_API_KEY")
    if not key:
        return "_Email subscribers: add the `KIT_API_KEY` secret to see the count._"
    try:
        _, body = http("https://api.kit.com/v4/subscribers?status=active&per_page=1&include_total_count=true",
                       headers={"X-Kit-Api-Key": key, "Accept": "application/json"})
        total = json.loads(body).get("pagination", {}).get("total_count")
        return f"**Email subscribers (Kit, active):** {total if total is not None else 'n/a'}"
    except Exception as e:  # noqa: BLE001
        return f"_Email subscribers: Kit call failed ({type(e).__name__})._"


def uptime():
    url = f"https://{SITE_HOST}/"
    try:
        t = time.monotonic()
        status, _ = http(url, timeout=20)
        return f"**Site:** {url} answered {status} in {time.monotonic() - t:.1f}s"
    except Exception as e:  # noqa: BLE001
        return f"**Site: DOWN?** {url} failed ({e})"


def repo_activity(today):
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GH_TOKEN")
    if not (repo and token):
        return []
    hdr = {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}
    since = (today - dt.timedelta(days=7)).isoformat() + "T00:00:00Z"
    try:
        _, c = http(f"https://api.github.com/repos/{repo}/commits?sha=main&since={since}&per_page=100", headers=hdr)
        _, p = http(f"https://api.github.com/repos/{repo}/pulls?state=open&per_page=100", headers=hdr)
        _, i = http(f"https://api.github.com/repos/{repo}/issues?state=open&per_page=100", headers=hdr)
    except Exception as e:  # noqa: BLE001
        return [f"_Repo activity unavailable ({type(e).__name__})._"]
    commits, prs = json.loads(c), json.loads(p)
    issues = [x for x in json.loads(i) if "pull_request" not in x
              and not any(lb["name"] == "report" for lb in x.get("labels", []))]
    out = [f"**Repo:** {len(commits)} commit(s) to main this week, {len(prs)} open PR(s), {len(issues)} open issue(s)."]
    out += [f"- PR #{x['number']}: {x['title']}" for x in prs[:10]]
    out += [f"- Issue #{x['number']}: {x['title']}" for x in issues[:10]]
    return out


def main():
    today = dt.date.today()
    lines = [f"Weekly report for **{today:%a %d %b %Y}**. Made by a GitHub Action, no Claude usage.", ""]
    lines += cf_analytics(today) + [""]
    lines += [kit_subscribers(), "", uptime(), ""]
    lines += repo_activity(today)
    print("\n".join(lines))


if __name__ == "__main__":
    main()
