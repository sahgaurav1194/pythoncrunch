// Adds one to today's totals of chapters started and finished (worker/counts.ts). Nothing about the learner is sent:
// only the course, and whether it is this browser's first chapter ever. Off when the browser asks not to be tracked.
export function count(e: 'start' | 'finish', c: string, first: boolean) {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (!import.meta.env.PROD || n.globalPrivacyControl || n.doNotTrack === '1' || n.webdriver) return;
  fetch('/api/count', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(first ? { e, c, first } : { e, c }) }).catch(() => {});
}
