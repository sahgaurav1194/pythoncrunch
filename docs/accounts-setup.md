# Turn on sign-up / sign-in (one-time setup)

Accounts stay **off** until these keys are added: the header shows "Sign in" (it says "coming soon"),
and the 5-step lesson gate lifts itself, so nobody gets stuck. Add Google first; email links are optional.

## 1. Google sign-in (about 10 minutes, free)

1. Open https://console.cloud.google.com and sign in with the Google account that should own the app.
2. Top bar, project picker → **New project** → name `PapaCode` → **Create**, then select it.
3. Left menu (☰) → **Google Auth Platform** (or search "Google Auth Platform") → **Get started**.
   - App name: `PapaCode` · User support email: your email → **Next**
   - Audience: **External** → **Next**
   - Contact information: your email → **Next** → tick the policy box → **Create**
4. **Branding** (left menu): App home page `https://papacode.dev`, Privacy policy `https://papacode.dev/privacy/`,
   Authorized domains → **Add domain** → `papacode.dev` → **Save**. (Logo is optional; adding one needs Google review.)
5. **Audience** (left menu) → **Publish app** → **Confirm**, so anyone can sign in (not only test users).
   We only ask for name, email and picture, so Google doesn't need to review the app.
6. **Clients** (left menu) → **Create client**:
   - Application type: **Web application** · Name: `papacode.dev`
   - Authorized JavaScript origins → **Add URI** → `https://papacode.dev`
   - Authorized redirect URIs → **Add URI** → `https://papacode.dev/api/auth/google/callback`
   - **Create**. Copy the **Client ID** and **Client secret** (download the JSON to keep a copy; the secret is shown once).
7. Cloudflare dashboard → **Workers & Pages** → **pythoncrunch** → **Settings** → **Variables and Secrets** → **Add**:
   - Type **Text**, name `GOOGLE_CLIENT_ID`, value = the Client ID
   - Type **Secret**, name `GOOGLE_CLIENT_SECRET`, value = the Client secret
   - **Deploy**. (They survive future deploys.)

Test: open https://papacode.dev, tap **Sign in** → **Continue with Google**.

## 2. Email sign-in links (optional, free up to 3,000 emails a month / 100 a day)

Cloudflare's own email sending only reaches pre-verified addresses on the free plan, so we use Resend.

1. Sign up at https://resend.com.
2. **Domains** → **Add domain** → `papacode.dev` → **Add**. Because the DNS is on Cloudflare, click
   **Auto configure** (sign in to Cloudflare and approve), or copy each DNS record shown into
   Cloudflare → papacode.dev → **DNS** → **Records** → **Add record**. Wait until the domain shows **Verified**.
3. **API Keys** → **Create API key** → name `papacode-login`, permission **Sending access**, domain `papacode.dev` → **Add**. Copy the key (`re_...`).
4. Cloudflare → **pythoncrunch** → **Settings** → **Variables and Secrets** → **Add**:
   - Type **Secret**, name `RESEND_API_KEY`, value = the key
   - Type **Text**, name `AUTH_EMAIL_FROM`, value = `PapaCode <login@papacode.dev>`
   - **Deploy**.

Test: tap **Sign in**, type your email, tap **Email me a sign-in link**.

## How it works (for maintainers)
- API: `worker/auth.ts` (routes under `/api/auth/*`, `/api/me`, `/api/sync`, `/api/account/delete`), data in the
  `Accounts` SQLite Durable Object (created by the `v2` migration in `wrangler.jsonc`; nothing to create by hand).
- Pages: `src/lib/gate.ts` (5 free steps per course), `src/lib/account.ts` (sheet, menu, sync, `/account/`).
- Local test: build, then `wrangler dev` with a copy of `wrangler.jsonc` that drops `ai` and sets `ASK_FAKE=1`,
  `AUTH_DEV=1` (the email link is returned in the response) and a dummy `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`.
