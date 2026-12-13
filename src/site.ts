// One place for site-wide settings. Each value can be overridden at build time
// with an environment variable (Cloudflare: Workers & Pages → pythoncrunch →
// Settings → Build → Variables and secrets), so switching domain needs no code change.
const env = import.meta.env;

/** Public base URL, no trailing slash. Set SITE_URL when the custom domain is live. */
export const SITE_URL = (env.SITE_URL || 'https://pythoncrunch.sahgaurav1194.workers.dev').replace(/\/+$/, '');

export const SITE_NAME = 'PythonCrunch';
export const SITE_DESCRIPTION =
  'Free, short, animated Python lessons that show what your code does in memory, line by line. For complete beginners and interview prep.';

/** Cloudflare Web Analytics token (empty = no analytics script). */
export const CF_ANALYTICS_TOKEN = env.CF_ANALYTICS_TOKEN || '';

/** Kit (kit.com) form id for the email signup (empty = signup box hidden). */
export const KIT_FORM_ID = env.KIT_FORM_ID || '';

export const abs = (path: string) => SITE_URL + (path.startsWith('/') ? path : '/' + path);
