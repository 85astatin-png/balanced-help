// Planlayıcı: bakiyeyi TAM 0 yapan satın alma planı. Saf modül, DOM ve mağaza yok.
// Bütün tutarlar para biriminin en küçük biriminde tam sayıdır (kuruş, sent, yen).

// Fiyata verginin kasada eklendiği mağazalar. Buralarda kesin tutar önceden bilinmez.
export const TAX_ADDED = new Set(['USA', 'CAN']);
export const MAX_QTY = 10; // tek onayda aynı ağırlıktan en çok
export const MAX_SHEETS = 5; // planda en çok kaç onay penceresi
const MAX_OPS = 60e6;

const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };

// En az onayla, sonra en az ağırlıkla toplam = t veren tablo. 1..n için.
function table(prices, n) {
  const cost = new Float64Array(n + 1).fill(Infinity);
  const from = new Int32Array(n + 1).fill(-1); // fiyat no * 16 + adet
  cost[0] = 0;
  let maxq = MAX_QTY;
  while (maxq > 1 && n * prices.length * maxq > MAX_OPS) maxq--;
  const moves = [];
  prices.forEach((p, i) => { for (let q = 1; q <= maxq; q++) moves.push([p * q, 1 + q / 1000, i * 16 + q]); });
  for (let v = 1; v <= n; v++) {
    let best = Infinity, b = -1;
    for (let m = 0; m < moves.length; m++) {
      const d = moves[m][0];
      if (d > v) continue;
      const c = cost[v - d] + moves[m][1];
      if (c < best - 1e-9) { best = c; b = moves[m][2]; }
    }
    cost[v] = best;
    from[v] = b;
  }
  return { cost, from };
}

function unwind(tab, prices, v) {
  const qty = new Map();
  while (v > 0) {
    const i = tab.from[v] >> 4, q = tab.from[v] & 15;
    qty.set(i, (qty.get(i) || 0) + q);
    v -= prices[i] * q;
  }
  return qty;
}

// Onay pencereleri: büyük ağırlık önce. 10'dan çok olan bölünür.
function toLines(qty, items) {
  const lines = [];
  for (const [i, n] of qty) for (let left = n; left > 0; left -= MAX_QTY) lines.push({ ...items[i], qty: Math.min(left, MAX_QTY) });
  return lines.sort((a, b) => b.price - a.price || b.qty - a.qty);
}

function finish(lines, balance, taxed) {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  return {
    lines, total, taxed,
    count: lines.reduce((s, l) => s + l.qty, 0),
    fromBalance: balance,
    fromCard: total - balance, // taxed ise en az bu kadar
    left: 0,
  };
}

/**
 * items: [{id, price, kg}], balance: tam sayı, storefront: ISO3.
 * Dönen plan her zaman toplam >= balance; kuruş bırakan plan dönmez. Yoksa null.
 */
export function makePlan(items, balance, storefront = '') {
  const list = [...items].filter((i) => Number.isInteger(i.price) && i.price > 0).sort((a, b) => a.price - b.price);
  if (!list.length || !Number.isInteger(balance) || balance <= 0) return null;
  const taxed = TAX_ADDED.has(storefront);
  const max = list[list.length - 1].price;

  // Vergi bilinmiyorsa: bakiyeyi karşılayan tek ağırlık. Üstü ve vergi karttan.
  if (taxed) {
    const one = list.find((i) => i.price >= balance);
    if (one) return finish([{ ...one, qty: 1 }], balance, true);
  }

  // Ortak bölene indir; büyük bakiyede tavan ağırlıkla başla, kalanı tara.
  const g = list.reduce((a, i) => gcd(a, i.price), 0);
  const prices = list.map((i) => i.price / g);
  const top = max / g;
  const need = Math.ceil(balance / g);
  const win = Math.min(2 * top, Math.max(top + 1, Math.floor(MAX_OPS / prices.length / 2)));
  const heads = Math.max(0, Math.ceil((need - win) / top));
  if (heads > MAX_QTY * (MAX_SHEETS - 1)) return null;
  const rest = need - heads * top;
  const cover = prices.find((p) => p >= rest); // en kötü hâlde bu tek ağırlık yeter
  const n = cover || rest + top;
  const tab = table(prices, n);
  const headSheets = Math.ceil(heads / MAX_QTY);

  for (let v = rest; v <= n; v++) {
    if (Math.floor(tab.cost[v]) + headSheets > MAX_SHEETS) continue;
    const qty = unwind(tab, prices, v);
    if (heads) qty.set(list.length - 1, (qty.get(list.length - 1) || 0) + heads);
    return finish(toLines(qty, list), balance, taxed);
  }
  return null;
}

/** Kullanıcının elle dizdiği ağırlıklar. Bakiyeyi karşılamıyorsa null: satın alınamaz. */
export function manualPlan(chosen, balance, storefront = '') {
  const total = chosen.reduce((s, i) => s + i.price, 0);
  if (!chosen.length || total < balance) return null;
  const qty = new Map(), items = [];
  for (const c of chosen) {
    let k = items.findIndex((i) => i.id === c.id);
    if (k < 0) k = items.push(c) - 1;
    qty.set(k, (qty.get(k) || 0) + 1);
  }
  return finish(toLines(qty, items), balance, TAX_ADDED.has(storefront));
}

/** Bir satır alındıktan sonra kalan bakiye. Vergili mağazada kalan bilinmez: null. */
export function afterLine(balance, line, storefront = '') {
  const spent = line.price * line.qty;
  if (spent >= balance) return 0;
  return TAX_ADDED.has(storefront) ? null : balance - spent;
}
