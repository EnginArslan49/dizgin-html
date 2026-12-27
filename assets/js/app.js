import { plan, split } from './engine.js';
import { transact } from './fs.js';
const $ = id => document.getElementById(id), el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls || '' });
// Tercihlerin tarayıcıda saklanması sağlandı.
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let dest = null, inPlace = false, save = 'copy', T = {}, items = [], dir = null, existing = new Map(), last = null, limit = 200, busy = false, aborter, rows = [];
let lang = store.get('lang') || 'tr';
const t = k => T[k] ?? k;
const canMove = () => !!window.showDirectoryPicker && !!window.FileSystemFileHandle && 'move' in FileSystemFileHandle.prototype;

const fields = [['newName'], ['ascii', 'check'], ['prefix'], ['suffix'], ['find'], ['replace'], ['matchCase', 'check'], ['remove'], ['trim', 'check'], ['collapse', 'check'],
  ['spaces', ['', '_', '-']], ['case', ['', 'upper', 'lower', 'title', 'first']], ['date', ['', 'modified', 'custom']], ['customDate', 'date'], ['format', ['iso', 'dmy', 'compact']],
  ['number', ['', 'after', 'before']], ['start', 'number', 1], ['step', 'number', 1], ['digits', 'number', 3], ['sep', 'text', '_'], ['changeExt', 'check'], ['newExt']];
const groups = { name: ['newName'], add: ['prefix', 'suffix'], replace: ['find', 'replace', 'matchCase'], number: ['number', 'start', 'digits', 'step', 'sep'], date: ['date', 'customDate', 'format'], case: ['case'], clean: ['ascii', 'trim', 'collapse', 'spaces', 'remove'], adv: ['changeExt', 'newExt'] };
let tab = 'name';
function showTab() {
  for (const b of $('tabs').children) {
    b.classList.toggle('on', b.dataset.g === tab);
    b.classList.toggle('used', groups[b.dataset.g].some(id => { const i = $('r_' + id); return i.type === 'checkbox' ? i.checked : i.value !== i.dataset.def; }));
  }
  for (const p of $('rules').children) p.classList.toggle('d-none', p.dataset.g !== tab);
}
// Kural alanları sekmelere ayrılarak oluşturuldu.
function buildRules() {
  const old = rules();
  const control = id => {
    const [, type = 'text', d = ''] = fields.find(f => f[0] === id), list = Array.isArray(type), check = type === 'check';
    const wrap = el('label', '', 'col-12 col-sm-6');
    const input = el(list ? 'select' : 'input', '', list ? 'form-select' : check ? 'form-check-input me-2' : 'form-control');
    if (list) input.append(...type.map(v => new Option(t(id + '_' + v), v))); else input.type = check ? 'checkbox' : type;
    input.id = 'r_' + id; input.autocomplete = 'off'; input.spellcheck = false; // Eski girişlerin önerilmesi kapatıldı.
    input.dataset.def = String(list ? type[0] : d);
    if (check) { input.checked = !!old[id]; wrap.append(input, t(id)); } else { input.value = old[id] ?? input.dataset.def; wrap.append(el('span', t(id), 'd-block mb-1'), input); }
    return wrap;
  };
  $('rules').replaceChildren(...Object.entries(groups).map(([g, ids]) => { const p = el('div', '', 'row g-3'); p.dataset.g = g; p.append(...ids.map(control)); return p; }));
  $('tabs').replaceChildren(...Object.keys(groups).map(g => { const b = el('button', t('t_' + g), 'btn'); b.type = 'button'; b.dataset.g = g; b.onclick = () => { tab = g; showTab(); }; return b; }));
  $('r_newName').placeholder = t('newNameHint');
  showTab();
}
function rules() {
  return Object.fromEntries(fields.map(([id]) => { const i = $('r_' + id); return [id, i ? (i.type === 'checkbox' ? i.checked : i.value) : undefined]; }));
}
const toast = (icon, key) => Swal.fire({ toast: true, position: 'bottom-end', icon, title: t(key), showConfirmButton: false, showCloseButton: true, timer: { success: 2500, info: 3000, warning: 4000, error: 5000 }[icon] });
const modal = (title, text, extra = {}) => Swal.fire({ title, html: el('div', text, 'pre'), backdrop: true, confirmButtonText: t('ok'), cancelButtonText: t('cancel'), ...extra });

function render() {
  for (const o of document.getElementsByName('save')) { o.checked = o.value === save; if (o.value === 'orig') o.disabled = busy || !canMove(); }
  rows = plan(items, rules(), save === 'orig' && inPlace ? existing : new Map());
  const n = s => rows.filter(r => r.status === s).length;
  $('summary').textContent = items.length ? `${t('total')}: ${rows.length} | ${t('selected')}: ${rows.filter(r => r.f.selected).length} | ${t('change')}: ${n('ok')} | ${t('bad')}: ${n('invalid')} | ${t('conflicts')}: ${n('conflict')}` : t('empty');
  const frag = document.createDocumentFragment();
  // Sorunlu dosyalar listenin başına alındı.
  const isBad = r => r.status === 'invalid' || r.status === 'conflict';
  for (const r of [...rows].sort((x, y) => isBad(y) - isBad(x)).slice(0, limit)) {
    const tr = el('tr'), box = el('input'); box.type = 'checkbox'; box.checked = r.f.selected; box.disabled = busy; box.ariaLabel = r.f.name;
    box.onchange = () => { r.f.selected = box.checked; render(); };
    const first = el('td'); first.append(box);
    const name = el('td', r.f.dir + r.f.name);
    name.append(el('small', `${(r.f.size / 1024).toFixed(1)} KB, ${new Date(r.f.mtime).toLocaleDateString(lang)}`, 'd-block text-secondary'));
    tr.append(first, name, el('td', r.neu, r.status === 'ok' ? 'fw-semibold' : ''), el('td', t('s_' + r.status), { ok: 'text-success', same: 'text-secondary' }[r.status] || 'text-danger'));
    tr.className = isBad(r) ? 'bad' : '';
    [...tr.children].slice(1).forEach((td, i) => { td.dataset.label = t(['old', 'new', 'status'][i]); });
    if (isBad(r)) tr.lastChild.append(el('small', t('why_' + r.status), 'd-block'));
    frag.append(tr);
  }
  $('rows').replaceChildren(frag);
  // Hata varsa uyarı kutusu ve 3. adım kırmızıya döndürüldü.
  const problems = rows.filter(isBad).length;
  $('alert').textContent = `${problems} ${t('alert')}`;
  $('alert').classList.toggle('d-none', !problems);
  $('alert').closest('section').classList.toggle('has-error', !!problems);
  let typed = false;
  for (const id of ['newName', 'prefix', 'suffix', 'replace', 'sep', 'newExt']) {
    const input = $('r_' + id), wrong = /[<>:"\/\\|?*]/.test(input.value);
    input.classList.toggle('is-invalid', wrong); typed ||= wrong;
  }
  if (typed) { $('alert').textContent = t('badChars'); $('alert').classList.remove('d-none'); }
  document.body.classList.toggle('working', !!(dir || items.length));
  const valid = n('ok') && !n('invalid') && !n('conflict') && !busy;
  const pick = !!window.showDirectoryPicker;
  // Henüz değişiklik yoksa sıfır sayaçları yerine yönlendirici bir cümle gösterildi.
  if (items.length && !n('ok') && !n('invalid') && !n('conflict')) $('summary').textContent = `${items.filter(f => f.selected).length} ${t('noRule')}`;
  // Üst onay kutusu ve hedef klasör bilgisi güncellendi.
  const chosenCount = items.filter(f => f.selected).length;
  $('all').checked = !!items.length && chosenCount === items.length;
  $('all').indeterminate = chosenCount > 0 && chosenCount < items.length;
  $('destBox').classList.toggle('d-none', !pick);
  $('destName').textContent = dest ? dest.name : t('destNone');
  $('destName').classList.toggle('text-danger', !dest);
  $('zip').disabled = !valid; $('apply').disabled = !valid || !dest; $('undo').disabled = !last || busy;
  $('apply').textContent = t(save === 'orig' ? 'apply' : 'saveCopy');
  $('apply').classList.toggle('d-none', !pick); $('zip').classList.toggle('d-none', pick);
  for (const s of document.querySelectorAll('.need')) s.classList.toggle('d-none', !items.length && !dir);
  $('step1').classList.toggle('d-none', !!(dir || items.length));
  $('mode').textContent = window.showDirectoryPicker ? (items.length ? t(save !== 'orig' ? 'modeZip' : inPlace ? 'modeReal' : 'looseNote') : '') : t('modeUnsupported');
  const first = rows.find(r => r.f.selected);
  $('example').textContent = first ? `${t('example')}: ${first.f.name} → ${first.neu}` : '';
  showTab();
}
const entry = (file, path, handle) => ({ name: file.name, dir: path, size: file.size, mtime: file.lastModified, file, handle, selected: true });
// Seçilen klasörün üst düzey dosyaları listelendi.
async function loadDir(handle) {
  const list = [], names = [];
  for await (const h of handle.values()) { names.push(h.name); if (h.kind === 'file') list.push(entry(await h.getFile(), '', h)); }
  list.sort((a, b) => a.name.localeCompare(b.name, lang, { numeric: true }));
  dir = handle; items = list; existing = new Map([['', names]]);
}
function reset() { dest = null; inPlace = false; save = 'copy'; items = []; dir = null; existing = new Map(); last = null; limit = 200; $('report').classList.add('d-none'); $('bar').value = 0; $('bar').classList.add('d-none'); $('progress').textContent = ''; }
function addFiles(input) {
  if (dir) reset();
  for (const f of input.files) {
    const path = f.webkitRelativePath.slice(0, f.webkitRelativePath.lastIndexOf('/') + 1);
    items.push(entry(f, path));
  }
  input.value = ''; render();
}
function progress(p) { const v = Math.round(p); $('bar').style.width = v + '%'; $('pct').textContent = v + '%'; $('meter').ariaValueNow = v; }
function lock(on) {
  busy = on;
  if (on) { aborter = new AbortController(); progress(0); $('progress').textContent = t('wait'); $('stop').disabled = false; $('busy').showModal(); }
  else if ($('busy').open) $('busy').close();
}
function report(lines) { $('report').textContent = lines.join('\n'); $('report').classList.remove('d-none'); }

// Onay alındıktan sonra adlar değiştirildi ve sonuç raporlandı.
async function run(jobs, isUndo) {
  const ask = await modal(t(isUndo ? 'undo' : 'apply'), `${t('change')}: ${jobs.length}\n${t('warn')}`, { showCancelButton: true, icon: 'warning' });
  if (!ask.isConfirmed) return;
  const target = dir;
  try {
    if (await target.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('error', 'e_permission');
    lock(true);
    const res = await transact(target, jobs, aborter.signal, (a, b) => {
      progress(a / b * 100);
    });
    last = res.ok && !isUndo ? jobs.map(j => ({ handle: j.handle, old: j.neu, neu: j.old, size: j.size, mtime: j.mtime })) : res.ok ? null : last;
    const good = res.ok ? jobs.length : 0;
    report([`${t('success')}: ${good} | ${t('failure')}: ${jobs.length - good}`,
      ...(res.ok ? jobs.map(j => `${j.old} → ${j.neu}`) : [t('e_' + (T['e_' + res.error] ? res.error : 'unknown')), t(res.stuck.length ? 'stuck' : 'rolled'), ...res.stuck.map(j => `${j.old} → ${j.at}`)])]);
    await loadDir(target);
    lock(false);
    if (res.stuck.length) await modal(t('failure'), t('stuck'), { icon: 'error' });
    else if (res.ok) finish(`${t('success')}: ${jobs.length}`, isUndo ? null : last, target);
    else toast('error', 'failure');
  } catch { toast('error', 'e_unknown'); }
  finally { lock(false); render(); }
}
// Her şey sıfırlandı, sayfanın başına dönüldü ve teşekkür mesajı gösterildi.
async function finish(summary, undoJobs, target) {
  reset(); tab = 'name'; $('rules').replaceChildren(); buildRules(); $('all').checked = true; render(); scrollTo({ top: 0 });
  const r = await modal(t('thanksTitle'), `${summary}\n\n${t('thanks')}`, { icon: 'success', showDenyButton: !!undoJobs, denyButtonText: t('undo') });
  if (!r.isDenied) return;
  try {
    await loadDir(target); last = undoJobs; save = 'orig'; render();
    await run(undoJobs.map(j => ({ ...j })), true);
  } catch { toast('error', 'e_unknown'); }
}
// Seçilen dosyalar, silinebilmeleri için tarayıcı bağlantılarıyla listeye eklendi.
async function addHandles(handles) {
  if (dir) reset();
  for (const h of handles) items.push(entry(await h.getFile(), '', h));
  render();
}
// Kopyalar doğrulandıktan sonra asıllar kaldırıldı; yalnızca izin gerekirse kullanıcıya soruldu. Silinemeyenler geri döndürüldü.
async function removeOriginals(list) {
  let left = list, first = true;
  while (left.length) {
    if (!first && !(await modal(t('delTitle'), `${left.length} ${t('delAsk')}`, { showCancelButton: true })).isConfirmed) break;
    const failed = [];
    for (const r of left) {
      try {
        const now = await r.f.handle.getFile();
        if (now.size !== r.f.size || now.lastModified !== r.f.mtime) throw new Error('changed');
        if (await r.f.handle.requestPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('permission');
        await r.f.handle.remove();
      } catch { failed.push(r); }
    }
    if (!first && failed.length === left.length) break;
    left = failed; first = false;
  }
  return left;
}
// Açılan klasörden başka yere taşımada, kaynak klasörün yazma izni önceden alındı.
async function moveTo() {
  if (dir && await dir.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('error', 'e_permission');
  await copyTo();
}
// Orijinallere dokunulmadan ZIP hazırlandı.
async function makeZip() {
  const chosen = rows.filter(r => r.f.selected);
  if (chosen.reduce((s, r) => s + r.f.size, 0) > 500 * 1024 * 1024) return toast('error', 'tooBig');
  try {
    lock(true);
    const zip = new JSZip();
    for (const r of chosen) zip.file(r.f.dir + r.neu, r.f.file, { date: new Date(r.f.mtime) });
    const blob = await new Promise((resolve, reject) => {
      const parts = [], stream = zip.generateInternalStream({ type: 'uint8array', streamFiles: true });
      aborter.signal.addEventListener('abort', () => { stream.pause(); reject(new Error('stopped')); });
      stream.on('data', (d, m) => { parts.push(d); progress(m.percent); }).on('error', reject)
        .on('end', () => resolve(new Blob(parts, { type: 'application/zip' }))).resume();
    });
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'Dizgin - Engin ARSLAN.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    report([t('zipDone'), ...chosen.map(r => `${r.f.dir}${r.f.name} → ${r.neu}`)]); lock(false); finish(t('zipDone'));
  } catch (e) { lock(false); toast(e.message === 'stopped' ? 'info' : 'error', e.message === 'stopped' ? 'e_stopped' : 'e_unknown'); }
  finally { lock(false); render(); }
}
// Kopyalar yeni klasöre yazıldı; hata veya durdurmada yalnızca bu klasör silindi.
async function copyTo() {
  let root, name = '', made = false;
  const chosen = rows.filter(r => r.f.selected), moving = save === 'orig';
  try {
    root = dest;
    if (await root.requestPermission({ mode: 'readwrite' }) !== 'granted') return toast('error', 'e_permission');
    for (let n = 1; !name; n++) {
      const candidate = 'Dizgin - Engin ARSLAN' + (n > 1 ? ` (${n})` : '');
      try { await root.getDirectoryHandle(candidate); }
      catch (e) { if (e.name === 'NotFoundError') name = candidate; else if (e.name !== 'TypeMismatchError') throw e; }
    }
    lock(true);
    const out = await root.getDirectoryHandle(name, { create: true }); made = true;
    for (const [i, r] of chosen.entries()) {
      aborter.signal.throwIfAborted();
      const handle = await out.getFileHandle(r.neu, { create: true });
      await r.f.file.stream().pipeTo(await handle.createWritable(), { signal: aborter.signal });
      if ((await handle.getFile()).size !== r.f.size) throw new Error('verify');
      progress((i + 1) / chosen.length * 100);
    }
    lock(false);
    const left = moving ? await removeOriginals(chosen) : [];
    const summary = [`${t(moving ? 'moved' : 'success')}: ${chosen.length - left.length}`, name];
    if (left.length) summary.push(`${t('remain')}: ${left.map(r => r.f.name).join(', ')}`);
    finish(summary.join('\n'));
  } catch (e) {
    const stopped = aborter?.signal.aborted;
    let left = false;
    if (made) await root.removeEntry(name, { recursive: true }).catch(() => { left = true; });
    lock(false);
    if (e.name === 'AbortError' && !made) return;
    report([t(stopped ? 'e_stopped' : 'e_unknown'), left ? `${t('stuck')} ${name}` : t('rolled')]); toast('error', 'failure');
  } finally { render(); }
}
// Seçilen dil yüklendi ve kaydedildi.
async function setLang(l) {
  const res = await fetch(`locales/${l}.json`); if (!res.ok) throw new Error('locale');
  T = await res.json(); lang = l; store.set('lang', l); document.documentElement.lang = l;
  for (const n of document.querySelectorAll('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  $('code').textContent = l.toUpperCase();
  for (const b of $('lang').querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.l === l); $('theme').ariaLabel = t('theme'); $('theme').title = t('theme');
  buildRules(); render();
}
const theme = v => { document.documentElement.dataset.bsTheme = v; };
async function init() {
  theme(store.get('theme') || 'light');
  await setLang(lang);
  if (!window.Swal || !window.JSZip) { $('mode').textContent = t('cdn'); document.querySelectorAll('button, input').forEach(c => c.disabled = true); return; }
  // Mesaj yalnızca butonla açıldı; "Kapat" seçilirse buton kalıcı olarak gizlendi.
  $('dev').classList.toggle('d-none', store.get('devHidden') === '1');
  const devMsg = async () => {
    // İmza sağa yaslandı ve sosyal medya ikonları eklendi.
    const body = el('div');
    body.append(el('div', t('devText'), 'pre'), el('div', t('sign'), 'sign'), document.querySelector('.social').cloneNode(true));
    body.lastChild.classList.add('inmodal');
    const r = await modal(t('dev'), '', { html: body, confirmButtonText: t('devClose'), customClass: { popup: 'devpop' } });
    if (r.isConfirmed) { store.set('devHidden', '1'); $('dev').classList.add('d-none'); }
  };
  // Mobil menü açılıp kapatıldı.
  const menu = open => { $('menu').classList.toggle('open', open); $('burger').setAttribute('aria-expanded', open); };
  $('burger').onclick = () => menu(!$('menu').classList.contains('open'));
  $('menu').onclick = e => { if (e.target.closest('a, button')) menu(false); };
  // Menü dışına dokunulunca menü kapatıldı.
  document.addEventListener('click', e => { if (!e.target.closest('.top')) menu(false); });
  // SSS yalnızca menüden açıldı.
  $('faqBtn').onclick = e => {
    e.preventDefault();
    const box = el('div', '', 'faqbox'); box.append(...[...document.querySelectorAll('#sss details')].map(d => d.cloneNode(true)));
    modal(t('faq'), '', { html: box });
  };
  // Dil kutusu dışına tıklanınca kapatıldı.
  document.addEventListener('click', e => { if (!$('lang').contains(e.target)) $('lang').open = false; });
  // Sürükleme sırasında ekran karartıldı ve ortada yazı gösterildi.
  const veil = el('div', '', 'veil'); veil.hidden = true; document.body.append(veil);
  const canDrop = e => e.dataTransfer.types.includes('Files') && !busy && !document.querySelector('.swal2-popup:not(.swal2-toast)');
  document.addEventListener('dragover', e => { e.preventDefault(); if (canDrop(e)) { veil.textContent = t('dropNow'); veil.hidden = false; } });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) veil.hidden = true; });
  // Sayfanın herhangi bir yerine bırakılan klasör veya dosyalar eklendi.
  document.addEventListener('drop', async e => {
    e.preventDefault(); veil.hidden = true;
    if (!canDrop(e)) return;
    const files = [...e.dataTransfer.files], pending = [...e.dataTransfer.items].map(i => i.getAsFileSystemHandle?.());
    try {
      const handles = (await Promise.all(pending)).filter(Boolean), handle = handles[0];
      if (handle?.kind === 'directory') { reset(); await loadDir(handle); render(); }
      else if (handles.length && handles.every(h => h.kind === 'file')) await addHandles(handles);
      else addFiles({ files });
    } catch { toast('error', 'e_unknown'); }
  });
  // Yukarı çık butonu kaydırmaya göre gösterildi.
  addEventListener('scroll', () => { $('up').hidden = scrollY < 250; }, { passive: true });
  $('up').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  for (const o of document.getElementsByName('save')) o.onchange = async () => {
    if (o.value === 'orig') {
      const r = await modal(t('optOrig'), t('looseNote'), { icon: 'warning', showCancelButton: true, confirmButtonText: t('accept') });
      // Silinemeyecek dosyalarda taşıma seçeneği açılmadı; sessizce kopyalama yapılmadı.
      const movable = !!dir || items.every(f => !f.selected || typeof f.handle?.remove === 'function');
      if (r.isConfirmed && !movable) toast('warning', 'noMove');
      save = r.isConfirmed && movable ? 'orig' : 'copy';
    } else save = 'copy';
    render();
  };
  $('dev').onclick = devMsg; $('guide').onclick = () => modal(t('guide'), t('guideText'));
  $('lang').onclick = e => { const b = e.target.closest('button'); if (!b || busy) return; $('lang').open = false; setLang(b.dataset.l).catch(() => toast('error', 'e_unknown')); };
  $('theme').onclick = () => { const v = document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark'; theme(v); store.set('theme', v); };
  $('pickDir').hidden = !window.showDirectoryPicker;
  $('pickDir').onclick = async () => {
    try { const h = await showDirectoryPicker(); reset(); await loadDir(h); render(); }
    catch (e) { if (e.name !== 'AbortError') toast('error', 'e_unknown'); }
  };
  $('files').onchange = e => addFiles(e.target);
  if (window.showOpenFilePicker) $('files').closest('label').onclick = async e => {
    e.preventDefault();
    try { await addHandles(await showOpenFilePicker({ multiple: true })); }
    catch (error) { if (error.name !== 'AbortError') toast('error', 'e_unknown'); }
  };
  $('clear').onclick = () => { reset(); render(); };
  $('rules').oninput = () => render();
  $('reset').onclick = () => { $('rules').replaceChildren(); buildRules(); render(); };
  for (const l of document.querySelectorAll('label.pick')) l.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); l.querySelector('input').click(); } };
  $('all').onchange = e => { items.forEach(f => f.selected = e.target.checked); render(); };
  // Liste sonuna yaklaşıldığında sıradaki dosyalar kendiliğinden yüklendi.
  const list = document.querySelector('.list');
  list.onscroll = () => {
    if (limit >= rows.length || list.scrollTop + list.clientHeight < list.scrollHeight - 200) return;
    const top = list.scrollTop; limit += 200; render(); list.scrollTop = top;
  };
  $('apply').onclick = () => save !== 'orig' ? copyTo() : !inPlace ? moveTo() : run(rows.filter(r => r.status === 'ok').map(r => ({ handle: r.f.handle, old: r.f.name, neu: r.neu, size: r.f.size, mtime: r.f.mtime })));
  $('undo').onclick = () => run(last.map(j => ({ ...j })), true);
  $('zip').onclick = makeZip;
  // Hedef klasör yalnızca kullanıcı seçtiğinde atandı; varsayılan verilmedi.
  $('destBtn').onclick = async () => {
    try {
      const handle = await showDirectoryPicker({ mode: 'readwrite' });
      inPlace = !!dir && await dir.isSameEntry(handle); dest = handle; render();
    } catch (e) { if (e.name !== 'AbortError') toast('error', 'e_unknown'); }
  };
  $('stop').onclick = () => { $('stop').disabled = true; $('progress').textContent = t('undoing'); aborter.abort(); };
  $('busy').oncancel = e => e.preventDefault();
  $('busy').onclose = () => { if (busy) $('busy').showModal(); };
  $('kvkk').onclick = () => {
    // E-posta adresi yerine Gmail'e yönlendiren buton eklendi.
    const body = el('div'), link = el('a', '', 'mailbtn'), icon = el('i', '', 'bi bi-envelope-at-fill');
    Object.assign(link, { href: 'https://mail.google.com/mail/?view=cm&fs=1&to=arslanengin3175@mail.com', target: '_blank', rel: 'noopener noreferrer', title: t('mail'), ariaLabel: t('mail') });
    link.append(icon); body.append(el('div', t('kvkkText'), 'pre'), link);
    modal(t('kvkk'), '', { html: body });
  };
  addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });
}
init().catch(() => { $('mode').textContent = 'Uygulama açılamadı. Lütfen sayfayı yenileyin.'; });
