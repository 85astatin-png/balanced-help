// Para: mağazanın para birimi, kullanıcının dili. Tutarlar en küçük birimde tam sayı.

// Mağaza fiyatı zaten tam sayı gösterilen birimler (00 yazılmaz).
const TRIM = new Set(['IDR', 'TWD', 'HUF', 'COP', 'KZT', 'NGN', 'PKR', 'TZS', 'INR', 'PHP', 'THB', 'RUB', 'CZK', 'CLP', 'ISK']);

export function money(currency, locale) {
  const loc = locale + (locale.includes('-u-') ? '' : '-u-nu-latn');
  const make = (extra) => {
    try { return new Intl.NumberFormat(loc, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...extra }); }
    catch { return new Intl.NumberFormat('en', { style: 'currency', currency, ...extra }); }
  };
  const full = make({});
  const digits = full.resolvedOptions().maximumFractionDigits;
  const short = digits && TRIM.has(currency) ? make({ minimumFractionDigits: 0, maximumFractionDigits: 0 }) : full;
  const scale = 10 ** digits;
  const parts = full.formatToParts(1234.5);
  const symbol = parts.find((p) => p.type === 'currency').value;
  const symbolFirst = parts.findIndex((p) => p.type === 'currency') < parts.findIndex((p) => p.type === 'integer');
  // Türkçede simge sayıdan sonra ve boşlukla: 17,98 ₺
  const tr = currency === 'TRY' && locale.startsWith('tr');
  const strip = (s) => s.replace(/[‎‏؜]/g, '').replace(/[  ]/g, ' ');
  const plain = new Intl.NumberFormat(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
  return {
    currency, digits, scale, symbol: tr ? '₺' : symbol, symbolFirst: tr ? false : symbolFirst,
    format(minor) {
      const v = minor / scale;
      if (tr) return plain.format(v).replace(/(\d)(?=(\d{3})+(?!\d))/g, (m, a, b, off, s) => (off < s.indexOf(',') ? a + '.' : a)) + ' ₺';
      return strip((Number.isInteger(v) ? short : full).format(v));
    },
    plain: (minor) => (short !== full && minor % scale === 0 ? String(minor / scale) : plain.format(minor / scale)),
    fromDecimal: (s) => Math.round(Number(s) * scale),
    parse: (text) => parse(text, digits),
  };
}

const DIGITS = /[٠-٩۰-۹०-९০-৯૦-૯೦-೯൦-൯୦-୯੦-੯௦-௯౦-౯๐-๙０-９]/g;
const ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0ae6, 0x0ce6, 0x0d66, 0x0b66, 0x0a66, 0x0be6, 0x0c66, 0x0e50, 0xff10];
const latin = (c) => { const n = c.codePointAt(0); const z = ZEROS.find((b) => n >= b && n < b + 10); return String(n - z); };

/** Yazılan tutar. Anlaşılmıyorsa NaN. Boşsa null. Nokta ve virgül ikisi de kabul. */
export function parse(text, digits) {
  let s = String(text).replace(DIGITS, latin).replace(/[٫]/g, ',').replace(/[٬]/g, '.').replace(/[^\d.,]/g, (c) => (/[-−]/.test(c) ? 'x' : ''));
  if (!s) return String(text).trim() ? NaN : null;
  if (s.includes('x')) return NaN;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  let int = s, frac = '';
  if (last >= 0) {
    const tail = s.slice(last + 1);
    const seps = s.replace(/\d/g, '');
    const mixed = seps.includes('.') && seps.includes(',');
    // Tek ayraç + 3 hane: binlik. Aksi hâlde ondalık.
    const group = tail.length === 3 && !mixed || (!mixed && seps.length > 1);
    if (group) {
      if (!/^\d{1,3}([.,]\d{3})+$/.test(s) || (digits === 3)) return NaN;
      int = s;
    } else { int = s.slice(0, last); frac = tail; }
  }
  const head = int.replace(/[.,]/g, '');
  if (/[.,]/.test(int) && !/^\d{1,3}([.,]\d{3})+$/.test(int)) return NaN;
  if (frac.length > digits && /[^0]/.test(frac.slice(digits))) return NaN;
  if (!head && !frac) return NaN;
  const v = Number(head || 0) * 10 ** digits + Number(frac.slice(0, digits).padEnd(digits, '0') || 0);
  return Number.isSafeInteger(v) && v <= 1e11 ? v : NaN;
}
