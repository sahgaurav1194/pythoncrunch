// The New Year sale pill (bottom left, fixed, so it never moves the page). Shown by Base.astro only while the
// sale lasts; appears only once paid certificates are on for this visitor (live, or a tester in test mode).
// Closing it is remembered in localStorage 'pc-sale-x' (per sale).
import { paidOn } from './certShop';
import { CERT_SALE, CERT_REGULAR, SALE_ENDS, SALE_ENDS_LABEL, SALE_NAME, TIERS, rupees } from './certPrice';

export async function show() {
  if (!(await paidOn()) || document.getElementById('sale-pill')) return;
  const el = document.createElement('div');
  el.id = 'sale-pill'; el.className = 'sale-pill'; el.setAttribute('role', 'note');
  el.innerHTML = `<a href="/certificates/">🎆 <b>${SALE_NAME}</b>: course certificates ${rupees(CERT_SALE)} (then ${rupees(CERT_REGULAR)}) until ${SALE_ENDS_LABEL}. Bundle and save up to ${TIERS[0][1]}% →</a>`
    + '<button type="button" aria-label="Close">✕</button>';
  el.querySelector('button')!.addEventListener('click', () => {
    el.remove();
    try { localStorage.setItem('pc-sale-x', String(SALE_ENDS)); } catch {}
  });
  document.body.append(el);
}
