export const fold = s => s.normalize('NFC').toUpperCase();
export const split = n => { const i = n.lastIndexOf('.'); return i > 0 ? [n.slice(0, i), n.slice(i)] : [n, '']; };
// Geçersiz ve sistemce ayrılmış adlar denetlendi.
export function invalid(n) {
  return !n || n === '.' || n === '..' || /[<>:"\/\\|?*\u0000-\u001f]/.test(n) || /[. ]$/.test(n)
    || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])\s*(\.|$)/i.test(n)
    || new TextEncoder().encode(n).length > 255;
}
function day(ms, f) {
  const d = new Date(ms), y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), g = String(d.getDate()).padStart(2, '0');
  return f === 'dmy' ? `${g}-${m}-${y}` : f === 'compact' ? `${y}${m}${g}` : `${y}-${m}-${g}`;
}
// Kurallar sırayla uygulanarak yeni ad üretildi.
export function rename(name, r, i, mtime) {
  let [s, e] = split(name.normalize('NFC'));
  if (r.newName) s = r.newName;
  for (const c of r.remove || '') s = s.replaceAll(c, '');
  if (r.trim) s = s.trim();
  if (r.collapse) s = s.replace(/ {2,}/g, ' ');
  if (r.spaces) s = s.replaceAll(' ', r.spaces);
  const up = t => t.toLocaleUpperCase('tr'), low = t => t.toLocaleLowerCase('tr');
  if (r.case === 'upper') s = up(s);
  if (r.case === 'lower') s = low(s);
  if (r.case === 'title') s = low(s).replace(/(^|[\s_-])(\p{L})/gu, (_, a, b) => a + up(b));
  if (r.case === 'first') s = up(s.slice(0, 1)) + low(s.slice(1));
  if (r.date) {
    const [y, m, d] = (r.customDate || '').split('-').map(Number);
    s += '_' + day(r.date === 'custom' && y ? new Date(y, m - 1, d) : mtime, r.format);
  }
  s = (r.prefix || '') + s + (r.suffix || '');
  const pos = r.number || (r.newName ? 'before' : '');
  if (pos) {
    const n = String((+r.start || 0) + i * (+r.step || 1)).padStart(+r.digits || 1, '0'), sep = r.number ? (r.sep ?? '_') : '-'; // Yeni adda numara başa eklendi.
    s = pos === 'before' ? n + sep + s : s + sep + n;
  }
  // Bul/değiştir, önek ve sonek dahil oluşan adın tamamına uygulandı.
  if (r.find) s = s.replace(new RegExp(r.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), r.matchCase ? 'gu' : 'giu'), () => r.replace || '');
  if (r.ascii) s = s.replace(/[çğıöşüÇĞİÖŞÜâîûÂÎÛ]/g, c => 'cgiosuCGIOSUaiuAIU'['çğıöşüÇĞİÖŞÜâîûÂÎÛ'.indexOf(c)]);
  if (r.changeExt) e = r.newExt ? '.' + r.newExt.replace(/^\./, '') : '';
  // Kural bir şey değiştirmediyse dosyanın özgün adı aynen korundu.
  const out = s + e;
  return out === name.normalize('NFC') ? name : out;
}
// items: {name, dir, mtime, selected}; existing: Map(dir -> names)
// Ön izleme hazırlandı ve çakışmalar tespit edildi.
export function plan(items, rules, existing = new Map()) {
  let i = 0;
  const out = items.map(f => ({ f, neu: f.selected ? rename(f.name, rules, i++, f.mtime) : f.name }));
  const key = (d, n) => d + '/' + fold(n);
  const moving = new Set(out.filter(o => o.neu !== o.f.name).map(o => key(o.f.dir, o.f.name)));
  const taken = new Set();
  for (const [d, names] of existing) for (const n of names) if (!moving.has(key(d, n))) taken.add(key(d, n));
  for (const o of out) if (o.neu === o.f.name) taken.add(key(o.f.dir, o.neu));
  const count = new Map();
  for (const o of out) if (o.neu !== o.f.name) count.set(key(o.f.dir, o.neu), (count.get(key(o.f.dir, o.neu)) || 0) + 1);
  for (const o of out) {
    const k = key(o.f.dir, o.neu);
    o.status = o.neu === o.f.name ? 'same' : invalid(o.neu) ? 'invalid' : count.get(k) > 1 || taken.has(k) ? 'conflict' : 'ok';
  }
  return out;
}
