// Browser side of paid certificates (worker/certs.ts): config, tester flag, checkout, and opening a bought
// certificate. Small on purpose: Certificate.astro, /certificates/ and the sale banner import it.
// Bought certificates are remembered in localStorage 'pc-certs' as { course: certificateId } (synced).
export type CertView = { id: string; course: string; courseName: string; status: string; name: string; issued: number | null; test: boolean };
export type Config = { enabled: boolean; mode: 'test' | 'live' };

const CFG = 'pc-cert-cfg';

/** ?certtest=1 turns the paid flow on in this browser while Dodo is in test mode; ?certtest=0 turns it off. */
export function tester(): boolean {
  try {
    const f = new URLSearchParams(location.search).get('certtest');
    if (f === '1') localStorage.setItem('pc-cert-test', '1');
    else if (f === '0') localStorage.removeItem('pc-cert-test');
    return localStorage.getItem('pc-cert-test') === '1';
  } catch { return false; }
}

export async function config(): Promise<Config | null> {
  try {
    const hit = JSON.parse(sessionStorage.getItem(CFG) || 'null');
    if (hit && Date.now() - hit.at < 10 * 60_000) return hit.cfg;
  } catch {}
  try {
    const r = await fetch('/api/cert/config');
    if (!r.ok) return null;
    const cfg = (await r.json()) as Config;
    try { sessionStorage.setItem(CFG, JSON.stringify({ at: Date.now(), cfg })); } catch {}
    return cfg;
  } catch { return null; }
}

/** True when this visitor should see paid certificates (live mode, or a tester in test mode). */
export async function paidOn(): Promise<Config | null> {
  const cfg = await config();
  if (!cfg?.enabled) return null;
  return cfg.mode === 'live' || tester() ? cfg : null;
}

export const bought = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem('pc-certs') || '{}') || {}; } catch { return {}; } };
export function remember(certs: { course: string; id: string }[]) {
  const all = bought();
  for (const c of certs) all[c.course] = c.id;
  try { localStorage.setItem('pc-certs', JSON.stringify(all)); } catch {}
}

/** Drops a refunded certificate, so the course can be bought again. */
export function forget(course: string) {
  const all = bought(); delete all[course];
  try { localStorage.setItem('pc-certs', JSON.stringify(all)); } catch {}
}

/** Lessons finished per course key, from 'pc-progress'. */
export function doneCounts(): Record<string, number> {
  const out: Record<string, number> = {};
  try {
    for (const k of Object.keys(JSON.parse(localStorage.getItem('pc-progress') || '{}').done || {})) {
      const c = k.split('/')[0]; out[c] = (out[c] || 0) + 1;
    }
  } catch {}
  return out;
}

export async function checkout(courses: string[], name: string): Promise<string> {
  const r = await fetch('/api/cert/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ courses, name }) });
  const out = await r.json().catch(() => ({}));
  if (r.ok && out.url) { location.href = out.url; return ''; }
  return out.error || 'Something went wrong. Please try again.';
}

export async function status(id: string): Promise<CertView | null> {
  try { const r = await fetch(`/api/cert/status?id=${encodeURIComponent(id)}`); return r.ok ? await r.json() : null; } catch { return null; }
}

/** Issues the certificate if needed and draws it into `out`. Call only when every lesson is done. */
export async function open(out: HTMLElement, id: string, celebrate = false): Promise<CertView | null> {
  let c: CertView | null = null;
  try {
    const r = await fetch('/api/cert/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    c = r.ok ? await r.json() : null;
  } catch {}
  if (!c?.issued) return null;
  const { makeCertificate } = await import('./certificate');
  makeCertificate(out, { name: c.name, course: c.courseName, key: c.course, id: c.id, issued: c.issued, celebrate, test: c.test });
  return c;
}
