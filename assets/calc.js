// Hesaplayıcı: uygulamanın planlayıcısı ve mağaza fiyat merdivenleri, sayfanın içinde. Ağ isteği yok.
import { LADDERS } from './ladders.js';
import { money } from './money.js';
import { planFor, planHtml, tr } from './plan-view.js';

const C = JSON.parse(document.getElementById('calc-cfg').textContent);
const t = tr(C.t);
const $ = (id) => document.getElementById(id);
const form = $('calc'), sf = $('calc-sf'), bal = $('calc-bal'), out = $('calc-out'), err = $('calc-err');

// Mağaza: ?sf= > tarayıcının bölgesi (sayfanın dilindeyse) > sayfanın dili. Rehberlerde tutar ve mağaza sabit gelir.
const has = (v) => v && [...sf.options].some((o) => o.value === v);
try {
  const q = new URLSearchParams(location.search);
  const want = (q.get('sf') || '').toUpperCase();
  const nav = String(navigator.language || '').split('-');
  const fromNav = nav[1] && nav[0].toLowerCase() === C.lang.split('-')[0] ? C.a2[nav[1].toUpperCase()] : '';
  if (!C.fixed && has(want)) sf.value = want;
  else if (!C.fixed && has(fromNav)) sf.value = fromNav;
  const b = q.get('b');
  if (!C.fixed && b && !bal.value) bal.value = b;
} catch { /* adres okunamazsa varsayılan kalır */ }

function fit() {
  const M = money(LADDERS[sf.value].currency, C.lang);
  $('calc-cur').textContent = M.symbol;
  form.classList.toggle('after', !M.symbolFirst);
  bal.placeholder = M.plain(LADDERS[sf.value].sample);
  return M;
}

function run() {
  const M = fit();
  const v = M.parse(bal.value);
  if (!(v > 0)) {
    err.textContent = `${t('enter')}. ${t('example', { p: M.format(LADDERS[sf.value].sample) })}`;
    err.hidden = false;
    bal.setAttribute('aria-invalid', 'true');
    out.innerHTML = '';
    return;
  }
  err.hidden = true;
  bal.removeAttribute('aria-invalid');
  const { plan } = planFor(sf.value, v, C.lang);
  out.innerHTML = planHtml(plan, M, t);
}

form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
sf.addEventListener('change', () => { if (bal.value.trim()) run(); else { fit(); out.innerHTML = ''; } });
if (bal.value.trim()) run(); else fit();
form.dataset.ready = '1';
