# Customer support

- `support@papacode.dev` forwards to the owner's Gmail (Cloudflare → Compute → Email Service → Email Routing → Routing rules).
- `/help/` (form + FAQ) and "Report a problem" on lessons post to `/api/support` (`worker/support.ts`), which emails the same inbox. Nothing is stored on the site. Reply to that email and it goes to the learner.
- `/refunds/` and `/terms/` are linked from the footer and the checkout.

## Switching the form on
1. Cloudflare → Email Service → Email Sending → **Onboard Domain** → papacode.dev. This adds DNS records on `cf-bounce.papacode.dev` and, if there is none yet, a DMARC record. The free plan can send only to verified destination addresses, which is all the form needs.
2. Workers & Pages → pythoncrunch → Settings → Variables and Secrets (runtime, not Build): add the text variable `SUPPORT_TO` = the verified Gmail address, then Deploy.

Until both are done the form answers "please email support@papacode.dev instead".

## Refunding someone
The help email shows the order, its paid date and whether each certificate was issued. In Dodo: Payments → the payment → Initiate Refund. Dodo allows this for 30 days after the payment.

Local test: `npx wrangler dev --var SUPPORT_FAKE:1` prints the email instead of sending it.
