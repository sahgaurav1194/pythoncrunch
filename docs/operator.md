# Operator agent

Keeps PythonCrunch running with as little Claude usage as possible. Fixed,
mechanical jobs run as free GitHub Actions; one small weekly Claude task does
the jobs that need judgment. Nothing goes live, no message is sent and no
refund is made without Gaurav's approval.

| Job | When (IST) | Runs on | Output |
| --- | --- | --- | --- |
| Weekly report: traffic, top lessons, referrers, countries, email subscribers, uptime, repo activity | Mon 9:00 | GitHub Action `weekly-report.yml` | Issue labelled `report` (GitHub emails it) |
| Monthly health: clean install, lesson check + build, broken links (internal, live, outside), `npm audit`, `npm outdated` | 1st of month 9:00 | GitHub Action `monthly-health.yml` | Issue labelled `maintenance` |
| Promotion: posts to our Telegram channel and Bluesky, tells search engines about new pages, hands over drafts | daily 18:47 | GitHub Action `promote.yml` ([promotion.md](promotion.md)) | Posts, plus the `Promotion log` issue |
| Dependency updates | monthly | Dependabot (`.github/dependabot.yml`) | Grouped PRs, never auto-merged |
| Weekly operator check: reads the report and health issues, reviews Dependabot PRs, fixes reported lesson problems as PRs, drafts replies to learner mail | Mon 10:40 | Claude scheduled task | Comment on the report issue, plus PRs/drafts for approval |

Run either Action by hand: GitHub → Actions → pick the workflow → **Run workflow**.

## One-time setup (Gaurav)

### 1. Turn on Cloudflare Web Analytics (free, no cookies)
1. Cloudflare dashboard → **Analytics & Logs → Web Analytics → Add a site**.
2. Hostname: `pythoncrunch.sahgaurav1194.workers.dev` (later: your domain). Choose the manual JS snippet.
3. Copy the token from the snippet: the value after `"token": "`.
4. **Workers & Pages → pythoncrunch → Settings → Build → Variables and secrets** → add `CF_ANALYTICS_TOKEN` with that value, then redeploy (Deployments → latest → Retry, or push to main).

### 2. Read-only API token for the report
1. Cloudflare dashboard → **Manage account → Account API tokens → Create Token → Custom token → Get started**.
2. Name: `pythoncrunch-weekly-report`.
3. Permissions: **Account → Account Analytics → Read**. Nothing else.
4. Account resources: your account. **Continue to summary → Create Token**, copy it (shown once).
5. Account ID: Workers & Pages overview, right-hand side (**Account ID → copy**).

### 3. Add GitHub secrets
GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:
- `CF_API_TOKEN`: the token from step 2
- `CF_ACCOUNT_ID`: the account ID
- `KIT_API_KEY` (optional): Kit → Settings → Developer → API keys (v4), for the subscriber count

When a custom domain goes live, add a repository **variable** (same page, Variables tab) `SITE_HOST` = `your-domain.com`.

Then Actions → **Weekly report → Run workflow** to test.

## Learner messages
There is no public support inbox yet. Lesson problems can be filed with the
"Lesson problem" issue form (label `lesson-fix`). When a support inbox exists
(for example Cloudflare Email Routing on the custom domain forwarding to Gmail)
and the Gmail connector is connected in Claude, the weekly task can draft
replies there. Claude only drafts; Gaurav sends.
