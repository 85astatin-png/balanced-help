// Planın HTML'i: site derlemesi (rehberlerdeki hazır plan) ve tarayıcıdaki hesaplayıcı aynı işlevi kullanır.
// Metinler uygulamanın kendi çevirileri (i18n/src), biçim uygulamadaki gibi.
import { makePlan } from './planner.js';
import { money } from './money.js';
import { LADDERS } from './ladders.js';
import { productId } from './products.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const tr = (dict) => (key, v = {}) => String(dict[key]).replace(/\{(\w)\}/g, (m, k) => (k in v ? v[k] : m));

/** Mağazanın 80 ağırlığı, uygulamadaki gibi: n. ağırlık n kg. */
export const itemsFor = (sf) => LADDERS[sf].prices.map((price, i) => ({ id: productId(i + 1), kg: i + 1, price }));

/** sf: ISO3 mağaza, balance: en küçük birimde tam sayı, lang: sayfa dili (Intl etiketi). */
export function planFor(sf, balance, lang) {
  const M = money(LADDERS[sf].currency, lang);
  return { M, plan: makePlan(itemsFor(sf), balance, sf) };
}

/** Ağırlıkların kısa listesi: "4 × 3 kg (4,90 ₺) + 1 × 2 kg (3,99 ₺)" */
export function itemsText(plan, M, t) {
  return plan.lines.map((l) => `${l.qty} × ${t('kg', { k: l.kg })} (${M.format(l.price)})`).join(' + ');
}

export function planHtml(plan, M, t) {
  if (!plan) return `<p class="pstate no">${esc(t('no_plan'))}</p>`;
  const sub = plan.taxed
    ? (plan.fromCard > 0 ? t('card_tax', { p: M.format(plan.fromCard) }) : '')
    : plan.fromCard > 0 ? t('card', { p: M.format(plan.fromCard) }) : t('no_card');
  const lines = plan.lines.map((l) => `<li><span class="kg">${esc(t('kg', { k: l.kg }))}</span><span class="qp">${l.qty} × ${esc(M.format(l.price))}</span></li>`).join('');
  const card = plan.taxed ? t('plus_tax', { p: M.format(plan.fromCard) }) : M.format(plan.fromCard);
  const rows = [
    [t(plan.taxed ? 'total_tax' : 'total', { n: plan.count }), M.format(plan.total)],
    [t('from_balance'), M.format(plan.fromBalance)],
    [t('from_card'), card],
  ].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
  return `<p class="pstate ok">${esc(t('zero', { p: M.format(0) }))}</p>${sub ? `<p class="psub">${esc(sub)}</p>` : ''}
<ul class="plines">${lines}</ul>
<dl class="psum">${rows}</dl>${plan.taxed ? `<p class="ptax">${esc(t('a_tax'))}</p>` : ''}`;
}
