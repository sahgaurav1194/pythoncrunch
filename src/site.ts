// One place for site-wide settings. Each value can be overridden at build time
// with an environment variable (Cloudflare: Workers & Pages → pythoncrunch (the Worker's name) →
// Settings → Build → Variables and secrets), so switching domain needs no code change.
const env = import.meta.env;

/** Public base URL, no trailing slash. Set SITE_URL when the custom domain is live. */
export const SITE_URL = (env.SITE_URL || 'https://pythoncrunch.sahgaurav1194.workers.dev').replace(/\/+$/, '');

/** The umbrella brand (papacode.dev). Courses go by their plain names; see src/courses.ts. */
export const SITE_NAME = 'PapaCode';
export const SITE_DESCRIPTION =
  'Learn Python, SQL, ML and AI, one animated step at a time. Short animated chapters, interview questions and practice for beginners and job-seekers. Free.';

export const PYTHON_NAME = 'Python';
export const PYTHON_DESCRIPTION =
  'Free, short, animated Python chapters that show what your code does in memory, line by line. For complete beginners and interview prep.';

/** Cloudflare Web Analytics token (empty = no analytics script). */
export const CF_ANALYTICS_TOKEN = env.CF_ANALYTICS_TOKEN || '';

/** Kit (kit.com) form id for the email signup (empty = signup box hidden). */
export const KIT_FORM_ID = env.KIT_FORM_ID || '';

/** Forwards to the owner's inbox (Cloudflare Email Routing). */
export const SUPPORT_EMAIL = 'support@papacode.dev';

export const abs = (path: string) => SITE_URL + (path.startsWith('/') ? path : '/' + path);

/** Amazon Associates (amazon.in) tag, e.g. "papacode-21", added to the book links (empty = plain links). */
export const AMAZON_AFFILIATE_TAG = env.AMAZON_AFFILIATE_TAG || '';
