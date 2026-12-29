# Customer support

- `/help/` (form + FAQ) and "Report a problem" on lessons post to `/api/support` (`worker/support.ts`), which emails the owner's inbox. Reply to that email and it goes to the learner.
- Emails to `support@papacode.dev` go to the Worker, which saves a copy and forwards them to the owner's inbox.
- A copy of each message is kept for 6 months (`worker/inbox.ts`) for the weekly summary, so nobody needs access to the inbox itself.
- `/refunds/` and `/terms/` are linked from the footer and the checkout.

## Settings in Cloudflare
Workers & Pages → pythoncrunch → Settings → Variables and Secrets (runtime, not Build):
- `SUPPORT_TO` (text): the owner's address. It must be a verified destination address in Email Routing.
- `SUPPORT_READ_KEY` (secret): a long random password (24 characters or more) that opens the saved copies.

Compute → Email Service → Email Routing → Routing rules: `support@papacode.dev` → Send to a Worker → `pythoncrunch`. Only switch this after the Worker with the `email()` handler is live.

Email Sending does not need to be set up: the free plan sends to verified addresses with Email Routing alone.

## Weekly summary
A scheduled Claude task reads `GET https://papacode.dev/api/support/inbox?status=open`. The key is saved as a network secret (host `papacode.dev`, header `Authorization`, value `Bearer <key>`) in the Claude cloud environment, so the task never sees it.

## Refunding someone
The help email shows the order, its paid date and whether each certificate was issued. In Dodo: Payments → the payment → Initiate Refund (possible for 30 days after the payment). Dodo then tells the site, which cancels the certificates. The Dodo webhook must have `refund.succeeded` ticked, next to `payment.succeeded`.
- Full refund: every certificate in the order is cancelled.
- Partial refund: if some certificates were issued, the others are cancelled once the refund covers their equal share.
- Someone paid twice: refund one payment and the certificates stay.

Local test: `npx wrangler dev --local --var SUPPORT_FAKE:1` prints the email instead of sending it.
