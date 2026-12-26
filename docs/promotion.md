# Promotion agent

A free GitHub Action (`promote.yml`, daily at 6:47 PM IST) that promotes papacode.dev without using Claude.

| Where | What it does | When (IST) |
| --- | --- | --- |
| Our Telegram channel | Next post from `content/promo/queue.json`; on other days the site's interview question of the day as a quiz | daily |
| Our Bluesky account | Next queue post; an interview question once the queue is used up. Labels the account as a bot, as Bluesky asks | Mon, Wed, Fri |
| Bing, Yandex and other IndexNow search engines (not Google) | Sends the addresses of new pages | daily |

Ready drafts for LinkedIn, Reddit, Hacker News, dev.to, directories and groups are in `content/promo/drafts/`; the agent does not send reminders about them.

A channel stays off until its secrets exist. As of 26 Dec 2026 Gaurav has chosen not to set up Telegram or Bluesky, so only the search engine job is active. The `Promotion log` issue lists everything posted; the agent reads it so that nothing is posted twice.

## Setup (Gaurav)
Add keys at GitHub → **Settings → Secrets and variables → Actions → New repository secret**. Never paste them in a chat or an issue.

### Telegram (about 5 minutes)
1. Telegram → New Channel → name `PapaCode`, type **Public**, pick a link such as `papacode_dev`.
   Description: `Free coding lessons and a daily interview quiz from papacode.dev. Posts are automated and written with AI help.`
2. Open a chat with [@BotFather](https://t.me/BotFather), send `/newbot`, and follow the steps. It gives you a token.
3. Channel → Administrators → Add → your bot, with **Post messages** allowed.
4. Secrets: `TELEGRAM_BOT_TOKEN` = the token, `TELEGRAM_CHANNEL` = the link name with @, such as `@papacode_dev`.

### Bluesky (about 5 minutes)
1. Create an account for PapaCode at [bsky.app](https://bsky.app).
   Bio: `Free animated lessons on Python, SQL, ML and AI. Automated posts, written with AI help. papacode.dev`
2. Settings → Privacy and security → **App passwords** → Add. This is not your main password, and you can revoke it.
3. Secrets: `BLUESKY_HANDLE` = your handle, such as `papacode.bsky.social`, `BLUESKY_APP_PASSWORD` = the app password.

### Try it
Actions → **Promote → Run workflow**. Unticked it only shows what it would post; ticked it posts.

To stop everything: Actions → Promote → **⋯ → Disable workflow**. To stop one channel, delete its secret.

## Adding posts
Add an entry to `content/promo/queue.json` (at most 300 characters with the tags) and run `python3 -I scripts/ops/promote.py --check`. Every claim must be true. Do not use visitor numbers, fake reviews or invented stories.

## Why not everywhere (checked 26 Dec 2026)
- **dev.to**: AI-assisted posts may not ["promote any business, program, or course (including your own)"](https://dev.to/guidelines-for-ai-assisted-articles-on-dev).
- **LinkedIn**: the [API terms](https://developer.linkedin.com/legal/api-terms-of-use) ban automated posting.
- **Hacker News**: ["Please don't put generated text in HN posts"](https://news.ycombinator.com/newsguidelines.html).
- **Reddit**: site-wide spam rules, and each community has its own rules on self-promotion.
- **mastodon.social**: accounts ["may not solely post AI-generated content"](https://mastodon.social/auth/sign_up).
- **Hashnode**: its API [needs a paid plan](https://hashnode.com/changelog/2026-05-13-graphql-api-paid-access).
- **X**: the API [charges for each post](https://docs.x.com/x-api/getting-started/pricing), more when it has a link.

## Seeing what works
Links carry `?utm_source=telegram` and so on. Cloudflare drops query strings, so a small script in `Base.astro` reports them as the referrer `from-telegram.papacode.dev`. Look under **Top referrers** in the weekly report and in the visitor dashboard.
