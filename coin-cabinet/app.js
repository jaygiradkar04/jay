{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const BASE = window.COINS, DAY = { group: 'All', q: '', sort: 'year', scale: false, turned: false };
let extra = [], notes = {}, db = null, assets = null, sample = null, limits = null, cur = null;

/* ---------- coin outlines, shared by the 3D edge and the add-a-coin crop ---------- */
const radius = (shape, t) => {
  if (Array.isArray(shape)) { const k = shape.length, p = ((t / (2 * Math.PI)) % 1 + 1) % 1 * k, i = Math.floor(p); return .985 * (shape[i % k] * (1 - p + i) + shape[(i + 1) % k] * (p - i)); }
  const lobes = { scallop: 8, scallop12: 12 }[shape], w = lobes === 12 ? .025 : .035;
  if (lobes) return (1 + w * Math.cos(lobes * (t + Math.PI / 2))) / (1 + w);
  const n = { square: 4, hex: 6 }[shape];
  if (!n) return 1;
  const c = .58, a = Math.PI / n, ap = 1 - c, cr = ap / Math.cos(a), tc = Math.atan2(ap * Math.tan(a), 1);
  const u = ((t + Math.PI / 2) % (2 * a) + 2 * a) % (2 * a);           // 0 = corner, pointing up
  const d = Math.min(u, 2 * a - u), fromSide = a - d;
  const r = fromSide <= tc ? 1 / Math.cos(fromSide) : cr * Math.cos(d) + Math.sqrt(Math.max(0, c * c - (cr * Math.sin(d)) ** 2));
  return r / (cr + c);
};
const loop = (shape, R) => Array.from({ length: 121 }, (_, i) => { const t = i / 120 * 2 * Math.PI, r = R * radius(shape, t); return [r * Math.cos(t), r * Math.sin(t)]; });
const clip = shape => {
  const p = loop(shape, 49.2);
  if (shape === 'holed') p.push(...loop('round', 11.5).reverse(), p[0]);
  return `polygon(evenodd,${p.map(([x, y]) => `${(50 + x).toFixed(2)}% ${(50 + y).toFixed(2)}%`).join(',')})`;
};

/* ---------- data ---------- */
const all = () => [...BASE, ...extra].map(c => {
  const set = notes[c.id]?.date;
  return set ? { ...c, when: set, year: parseInt(set) || c.year, settled: true } : c;
});
/* ---------- market price by condition ---------- */
const PRICE = window.PRICES, GRADES = ['G', 'VG', 'F', 'VF', 'XF', 'AU', 'UNC'];
const GRADE = { G: 'Good (heavily worn)', VG: 'Very Good (well worn)', F: 'Fine (clear, even wear)', VF: 'Very Fine (light wear)', XF: 'Extremely Fine (slight wear)', AU: 'About Uncirculated (a trace of wear)', UNC: 'Uncirculated (no wear)' };
const gradeOf = c => { const g = notes[c.id]?.grade || PRICE.coins[c.id]?.grade || c.grade; return GRADE[g] ? g : ''; };
const usd = v => '$' + v.toFixed(2);
const inr = v => v * PRICE.inr < 1 ? 'under ₹1' : '₹' + Math.round(v * PRICE.inr).toLocaleString('en-IN');
// The listed price at this grade; where none is listed, the nearest grades on either side set the limits.
const priceOf = c => {
  const p = PRICE.coins[c.id], own = parseFloat(c.price);
  if (!p) return own > 0 ? { lo: own, hi: own, usd: usd(own), inr: inr(own) } : null;
  const hit = p.v.filter(([y]) => y && y.split(' ').some(k => String(c.when).includes(k))), rows = (hit.length ? hit : p.v).map(x => x[1]);
  const at = i => rows.map(x => x[GRADES[i]]).filter(v => v != null), g = GRADES.indexOf(gradeOf(c));
  let lo, hi, pre = ''; const here = at(g);
  if (here.length) { lo = Math.min(...here); hi = Math.max(...here); }
  else {
    let a = g - 1, b = g + 1; while (a >= 0 && !at(a).length) a--; while (b < GRADES.length && !at(b).length) b++;
    const under = a >= 0 ? at(a) : [], over = b < GRADES.length ? at(b) : [];
    if (under.length && over.length) { lo = Math.min(...under); hi = Math.max(...over); if (lo > hi) [lo, hi] = [hi, lo]; }
    else { const only = under.length ? under : over; lo = Math.min(...only); hi = Math.max(...only); pre = under.length ? 'from ' : 'up to '; if (pre === 'from ') hi = lo; else lo = hi; }
  }
  const span = f => pre + (f(lo) === f(hi) ? f(hi) : `${f(lo)} to ${f(hi)}`);
  return { lo, hi, usd: span(usd), inr: span(inr), listed: here.length > 0 };
};
const cap = s => s[0].toUpperCase() + s.slice(1);

const pic = (c, side) => c.photos ? (c.photos[side] ? '/_blob/' + encodeURIComponent(c.photos[side]) : pic(c, side === 'obv' ? 'rev' : 'obv')) : `coins/${c.id}-${side}.webp`;
const find = id => all().find(c => c.id === id);
const metalKind = m => /brass/i.test(m) ? 'brass' : /zinc|^copper$|gold/i.test(m) ? 'copper' : /bronze/i.test(m) ? 'bronze' : /alumin/i.test(m) ? 'alu' : /silver/i.test(m) ? 'silver' : 'steel';
const EDGE = { brass: '#7d6430', copper: '#8a5026', bronze: '#4b3524', alu: '#a3a7a9', silver: '#b5b7b4', steel: '#8b8f90' };
const order = {
  year: (a, b) => (a.year || 9999) - (b.year || 9999), new: (a, b) => (b.year || 0) - (a.year || 0),
  dia: (a, b) => (b.dia || 0) - (a.dia || 0), metal: (a, b) => a.metal.localeCompare(b.metal) || a.year - b.year,
  price: (a, b) => (priceOf(b)?.hi || 0) - (priceOf(a)?.hi || 0) };
const shown = () => {
  const q = DAY.q.toLowerCase().split(/\s+/).filter(Boolean);
  return all().filter(c => DAY.group === 'All' || c.group === DAY.group)
    .filter(c => { const t = [c.name, c.short, c.group, c.when, c.metal, c.value, c.obv, c.rev, c.story, c.mark].join(' ').toLowerCase(); return q.every(w => t.includes(w)); })
    .sort(order[DAY.sort]);
};

/* ---------- tray ---------- */
const tray = $('tray');
const drawTabs = () => {
  const n = {}; all().forEach(c => n[c.group] = (n[c.group] || 0) + 1);
  if (DAY.group !== 'All' && !n[DAY.group]) DAY.group = 'All';
  $('drawers').innerHTML = [['All', all().length], ...Object.entries(n).sort((a, b) => b[1] - a[1])]
    .map(([g, k]) => `<button type="button" data-g="${esc(g)}" aria-pressed="${g === DAY.group}">${g === 'All' ? 'Whole cabinet' : esc(g)}<b>${k}</b></button>`).join('');
  $('groups').innerHTML = Object.keys(n).map(g => `<option value="${esc(g)}">`).join('');
  const ys = all().filter(c => !c.unplaced || c.settled).map(c => c.year).filter(Boolean);
  $('lede').textContent = `${all().length} coins, ${Math.min(...ys)} to ${Math.max(...ys)}. Pick one up to turn it over and look closer.`;
  const worth = all().map(priceOf).filter(Boolean);
  $('worth').textContent = `At current listed prices, in the condition each one is in, they add up to at most about ${usd(worth.reduce((t, p) => t + p.hi, 0))} (${inr(worth.reduce((t, p) => t + p.hi, 0))}).`;
};
let columns = 0;
const drawTray = () => {
  const list = shown(), max = Math.max(26, ...all().map(c => c.dia || 0));
  const canAdd = !!(db && assets);
  let h = list.map(c => `<button type="button" class="well" data-id="${esc(c.id)}" aria-label="${esc(c.name)}, ${esc(c.when || 'undated')}">
    <span class="cup"><img src="${esc(pic(c, DAY.turned ? 'rev' : 'obv'))}" alt="" width="640" height="640" style="--d:${DAY.scale ? ((c.dia || 22) / max * 1.09).toFixed(3) : 1}"></span>
    <span class="tick"><b>${esc(c.when || 'Undated')}</b>${esc(c.short || c.name)}${priceOf(c) ? `<i>${esc(priceOf(c).usd)}</i>` : ''}</span></button>`).join('');
  if (canAdd) h += `<button type="button" class="well plus" id="plus"><span class="cup" aria-hidden="true">+</span><span class="tick">Add a coin</span></button>`;
  columns = getComputedStyle(tray).gridTemplateColumns.split(' ').length;
  const used = list.length + canAdd, spare = (columns - used % columns) % columns;
  h += '<div class="well empty" aria-hidden="true"><span class="cup"></span></div>'.repeat(spare);
  tray.innerHTML = h;
  $('none').hidden = list.length > 0;
};
const slide = () => { tray.classList.remove('slide'); void tray.offsetWidth; tray.classList.add('slide'); };
$('drawers').onclick = e => { const b = e.target.closest('button'); if (!b) return; DAY.group = b.dataset.g; drawTabs(); drawTray(); slide(); };
$('find').oninput = e => { DAY.q = e.target.value; drawTray(); };
$('sort').onchange = e => { DAY.sort = e.target.value; drawTray(); slide(); };
const toggle = (id, key) => $(id).onclick = e => { DAY[key] = !DAY[key]; e.currentTarget.setAttribute('aria-pressed', DAY[key]); drawTray(); };
toggle('scale', 'scale'); toggle('turn', 'turned');
tray.onclick = e => { const b = e.target.closest('button'); if (!b) return; b.id === 'plus' ? openAdd() : open(b.dataset.id); };

/* ---------- timeline ---------- */
const EVENTS = [[1858, 'Crown rule begins'], [1947, 'India becomes independent'], [1957, 'The rupee divides into 100 paise']];
const drawTime = () => {
  const el = $('time'), W = el.clientWidth; if (!W) return;
  const list = all().filter(c => c.year && (!c.unplaced || c.settled)).sort(order.year), s = W < 520 ? 34 : 54, g = 4;
  const lo = Math.floor(Math.min(...list.map(c => c.year), 1835) / 10) * 10 - 5, hi = Math.max(2030, ...list.map(c => c.year + 5));
  const x = y => (y - lo) / (hi - lo) * W, put = [];
  for (const c of list) {
    const cx = Math.max(s / 2, Math.min(W - s / 2, x(c.year))); let r = 0;
    while (put.some(p => p.r === r && Math.abs(p.cx - cx) < s + g)) r++;
    put.push({ c, cx, r });
  }
  const top = (Math.max(...put.map(p => p.r)) + 1) * (s + g) + 8, step = W < 520 ? 100 : 50, ys = [];
  for (let y = Math.ceil(lo / step) * step; y <= hi; y += step) ys.push(y);
  const row = 30, base = top + 34;
  el.style.height = base + EVENTS.length * row + 8 + 'px';
  el.innerHTML = put.map(p => `<button type="button" data-id="${esc(p.c.id)}" aria-label="${esc(p.c.name)}, ${esc(p.c.when)}" title="${esc(p.c.when)}, ${esc(p.c.name)}" style="width:${s}px;left:${p.cx - s / 2}px;top:${top - 6 - (p.r + 1) * (s + g)}px"><img src="${esc(pic(p.c, 'obv'))}" alt=""></button>`).join('')
    + `<div class="axis" style="top:${top}px"></div>` + ys.map(y => `<span class="yr" style="left:${Math.max(20, Math.min(W - 20, x(y)))}px;top:${top + 10}px">${y}</span>`).join('')
    + EVENTS.map(([y, t], i) => `<div class="ev${x(y) > W * .55 ? ' l' : ''}" style="left:${x(y)}px;top:${top + 3}px;height:${base - top + (i + 1) * row - 8}px">${y}: ${t}</div>`).join('');
};
$('time').onclick = e => { const b = e.target.closest('button'); if (b) open(b.dataset.id); };

/* ---------- dates to settle ---------- */
const picker = c => `<div class="pick" data-id="${esc(c.id)}">${(c.options || []).map(o => `<button type="button" data-date="${esc(o)}" aria-pressed="${notes[c.id]?.date === o}">It’s ${esc(o)}</button>`).join('')}</div>`;
const DATE_ON_BACK = /^(?!eic).*quarter-anna|twelfth|pice|maratha|25p-1985/;
const drawDoubts = () => {
  const list = all().filter(c => c.doubt && !c.settled).sort((a, b) => !!b.options - !!a.options || a.year - b.year);
  $('doubts').hidden = !list.length;
  $('dlist').innerHTML = list.map(c => `<div class="dq"><img src="${esc(pic(c, DATE_ON_BACK.test(c.id) ? 'rev' : 'obv'))}" alt="" width="96" height="96"><h3>${esc(c.name)}</h3><p>${esc(c.doubt)}</p>${db && assets && c.options ? picker(c) : ''}<div class="pick"><button type="button" data-open="${esc(c.id)}">Look closer</button></div></div>`).join('');
};
const pickDate = e => {
  const o = e.target.closest('[data-open]'); if (o) return open(o.dataset.open);
  const b = e.target.closest('[data-date]'); if (!b) return;
  const id = b.parentNode.dataset.id;
  saveNote(id, { date: notes[id]?.date === b.dataset.date ? '' : b.dataset.date });
};
$('dlist').onclick = pickDate;

/* ---------- saving ---------- */
const chain = {};
const saveNote = (id, part) => {
  notes[id] = { ...notes[id], ...part };
  if ('date' in part || 'grade' in part) { drawTabs(); drawTray(); drawTime(); drawDoubts(); if (cur === id) drawCard(); }
  if ('grade' in part && cur === id) $('n-grade')?.focus();
  const say = $('saved'); if (say) say.textContent = 'Saving';
  chain[id] = (chain[id] || Promise.resolve()).then(() => db.doc('notes/' + id).set({ ...notes[id] }))
    .then(() => { const s = $('saved'); if (s && cur === id) s.textContent = 'Saved'; })
    .catch(() => { const s = $('saved'); if (s && cur === id) s.textContent = 'Not saved. Check your connection and type again.'; });
};

/* ---------- examination table ---------- */
const exam = $('exam'), turner = $('turner'), glass = $('glass');
let ry = 0, rx = -8, vy = 0, goal = 0, held = false, raf = 0, look = false;
const back = () => Math.cos(ry * Math.PI / 180) < 0;
const paint = () => {
  const c3 = turner.firstElementChild; if (!c3) return;
  c3.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  const a = ((ry % 360) + 360) % 360;
  c3.style.setProperty('--lx', 35 + 60 * Math.sin(a * Math.PI / 180) * (back() ? -1 : 1) + '%');
  c3.style.setProperty('--ly', 25 - rx + '%');
};
let faceSaid = null;
const saySide = () => {
  const c = find(cur); if (!c) return; const b = back(); if (faceSaid === b) return; faceSaid = b;
  $('side').textContent = (b ? 'Back. ' : 'Front. ') + ((b ? c.rev : c.obv) || '');
};
const tick = () => {
  raf = 0; if (!exam.open) return;
  if (!held) {
    vy += (goal - ry) * .045; vy *= .84; ry += vy; rx += (-8 - rx) * .08;
    if (calm) { ry = goal; vy = 0; rx = -8; }
  }
  paint(); saySide();
  if (held || Math.abs(vy) > .02 || Math.abs(goal - ry) > .05 || Math.abs(rx + 8) > .05) raf = requestAnimationFrame(tick);
};
const wake = () => raf || (raf = requestAnimationFrame(tick));
const turnOver = () => { goal = Math.round(goal / 180) * 180 + 180; wake(); };
const drawCoin = c => {
  const lump = c.shape === 'lump' && c.outline, k = clip(lump || c.shape), t = lump ? 26 : 9, e = EDGE[metalKind(c.metal || '')];
  turner.innerHTML = `<div class="c3" style="--clip:${k}">` +
    Array.from({ length: t }, (_, i) => `<div style="background:${e};clip-path:${k};transform:translateZ(${i - (t - 1) / 2}px);filter:brightness(${i % 2 ? .82 : 1})"></div>`).join('') +
    `<div class="fc" style="transform:translateZ(${t / 2 + .4}px)"><img src="${esc(pic(c, 'obv'))}" alt="Front of ${esc(c.name)}" draggable="false"></div>
     <div class="fc" style="transform:rotateY(180deg) translateZ(${t / 2 + .4}px)"><img src="${esc(pic(c, 'rev'))}" alt="Back of ${esc(c.name)}" draggable="false"></div></div>`;
};
const priceBlock = (c, can) => {
  const p = PRICE.coins[c.id], v = priceOf(c), g = gradeOf(c), mine = notes[c.id]?.grade; if (!v && !g) return '';
  const src = [p?.src, p?.src2].filter(Boolean);
  return `<section class="price" aria-label="Market price"><h3>${v ? `${esc(cap(v.usd))} <span>${esc(v.inr)}</span>` : 'No price yet'}</h3>
    ${p && can ? `<label>Condition<select id="n-grade">${GRADES.map(k => `<option value="${k}"${k === g ? ' selected' : ''}>${GRADE[k]}</option>`).join('')}</select></label>` : g ? `<p><b>${GRADE[g]}</b></p>` : ''}
    ${p ? `<p>${mine && mine !== p.grade ? `You set this condition. From the photos it looked ${esc(GRADE[p.grade])}.` : `${esc(p.why)} Judged from your photos.`}${v.listed ? '' : ' No price is listed for this exact condition, so this comes from the nearest one.'}</p>` : ''}
    ${p?.note ? `<p>${esc(p.note)}</p>` : ''}
    <small>${p ? `Checked ${PRICE.checked}. ` : 'Price entered with this coin. '}${src.map(s => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join(', ')}</small></section>`;
};
const drawCard = () => {
  const c = find(cur); if (!c) return;
  const rows = [['Value', c.value], ['Metal', c.metal], ['Weight', c.weight ? c.weight + ' g' : ''], ['Diameter', c.dia ? c.dia + ' mm' : ''], ['Mint mark', c.mark], ['Number made', c.mintage], ['Catalogue', c.ref]].filter(r => r[1]);
  const n = notes[c.id] || {}, can = db && assets;
  const src = (c.src || []).filter(s => /^https?:\/\//.test(s[1]));
  $('card').innerHTML = `<div><h2 id="xname">${esc(c.name)}</h2><p class="big">${esc(c.when || 'Undated')}, ${esc(c.group)}</p></div>
    ${priceBlock(c, can)}
    ${c.story ? `<p>${esc(c.story)}</p>` : ''}
    ${c.doubt && !c.settled ? `<div class="warn light"><p>${esc(c.doubt)}</p>${can && c.options ? picker(c) : ''}</div>` : ''}
    ${c.settled ? `<p class="light">You set this date. <button type="button" id="unset">Undo</button></p>` : ''}
    <dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
    ${can ? `<label>Where it came from<input id="n-got" maxlength="200" value="${esc(n.got)}" placeholder="Grandfather’s tin, a trip, a shop"></label>
    <label>Your notes<textarea id="n-note" rows="3" maxlength="3000">${esc(n.note)}</textarea></label><small id="saved" role="status"></small>`
    : (n.got || n.note) ? `<p>${esc(n.got)}</p><p>${esc(n.note)}</p>` : ''}
    ${src.length ? `<div class="links">${src.map(s => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join('')}</div>` : ''}
    ${can && c.photos ? `<div class="pick light"><button type="button" id="edit">Edit this coin</button><button type="button" id="del">Remove it</button></div>` : ''}`;
};
let wait = 0;
$('card').oninput = e => {
  const k = { 'n-got': 'got', 'n-note': 'note' }[e.target.id]; if (!k) return;
  const id = cur, val = e.target.value; notes[id] = { ...notes[id], [k]: val };
  clearTimeout(wait); wait = setTimeout(() => { wait = 0; saveNote(id, {}); }, 700);
};
$('card').addEventListener('change', e => { if (e.target.id === 'n-grade') return saveNote(cur, { grade: e.target.value === PRICE.coins[cur]?.grade ? '' : e.target.value }); if (/^n-/.test(e.target.id) && wait) { clearTimeout(wait); wait = 0; saveNote(cur, {}); } });
$('card').onclick = e => {
  if (e.target.id === 'unset') return saveNote(cur, { date: '' });
  if (e.target.id === 'edit') { const c = find(cur); exam.close(); return openAdd(c); }
  if (e.target.id === 'del') {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Remove for good?'; return; }
    return removeCoin(cur, e.target);
  }
  pickDate(e);
};
const setLook = on => { look = on; glass.hidden = true; turner.classList.toggle('look', on); $('loupe').setAttribute('aria-pressed', on); if (on) aim(.5, .42); };
const show = id => {
  if (wait) { clearTimeout(wait); wait = 0; saveNote(cur, {}); }
  const c = find(id); if (!c) return;
  cur = id; faceSaid = null; ry = calm ? 0 : -150; goal = 0; vy = 0; rx = -8;
  drawCoin(c); drawCard(); setLook(false); $('card').scrollTop = 0; exam.scrollTop = 0; wake();
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
};
const open = id => { if (!find(id)) return; if (!exam.open) exam.showModal(); show(id); $('flip').focus({ preventScroll: true }); };
exam.addEventListener('close', () => {
  if (wait) { clearTimeout(wait); wait = 0; saveNote(cur, {}); }
  const id = cur; cur = null; history.replaceState(null, '', location.pathname + location.search);
  tray.querySelector(`[data-id="${CSS.escape(id || '')}"]`)?.focus({ preventScroll: true });
});
const step = d => { const l = shown(), pool = l.some(c => c.id === cur) ? l : all().sort(order.year), i = pool.findIndex(c => c.id === cur); show(pool[(i + d + pool.length) % pool.length].id); };
$('prev').onclick = () => step(-1); $('nxt').onclick = () => step(1); $('shut').onclick = () => exam.close();
$('flip').onclick = () => { turnOver(); if (look) aim(.5, .42, true); };
$('loupe').onclick = () => setLook(!look);
exam.addEventListener('click', e => { if (e.target === exam) exam.close(); });
exam.addEventListener('keydown', e => {
  if (/input|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'f') $('flip').click(); else if (e.key === 'l') $('loupe').click(); else return;
  e.preventDefault();
});

/* loupe */
const aim = (u, v, turning) => {
  const c = find(cur); if (!c) return;
  const r = turner.getBoundingClientRect(), s = $('stage').getBoundingClientRect(), D = 192, Z = 2.6;
  const b = turning ? Math.cos(goal * Math.PI / 180) < 0 : back();
  glass.hidden = false;
  glass.style.left = r.left - s.left + u * r.width + 'px'; glass.style.top = r.top - s.top + v * r.height + 'px';
  glass.style.backgroundImage = `url("${pic(c, b ? 'rev' : 'obv')}")`;
  glass.style.backgroundSize = r.width * Z + 'px'; glass.style.backgroundPosition = `${D / 2 - u * r.width * Z}px ${D / 2 - v * r.height * Z}px`;
};
let px = 0, py = 0, moved = 0;
const at = e => { const r = turner.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
turner.onpointerdown = e => { try { turner.setPointerCapture(e.pointerId); } catch { } px = e.clientX; py = e.clientY; moved = 0; if (look) return aim(...at(e)); held = true; vy = 0; wake(); };
turner.onpointermove = e => {
  if (look) return aim(...at(e));
  if (!held) return;
  const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  vy = dx * .55; ry += vy; rx = Math.max(-50, Math.min(50, rx - dy * .4));
};
const drop = () => { if (!held) return; held = false; if (moved < 6) turnOver(); else { goal = Math.round((ry + vy * 9) / 180) * 180; wake(); } };
turner.onpointerup = drop; turner.onpointercancel = drop;

/* ring: a synthesised ping, pitched by size and metal */
let ac;
$('ring').onclick = () => {
  const c = find(cur), A = window.AudioContext || window.webkitAudioContext; if (!c || !A) return;
  try {
    ac = ac || new A(); ac.resume?.();
    const m = metalKind(c.metal || ''), f = 5200 * (20 / (c.dia || 22)) * ({ alu: 1.15, copper: .8, bronze: .85, brass: .9, silver: .78, steel: 1.1 }[m]), len = { alu: .25, copper: .7, bronze: .9, brass: .8, silver: 1.6, steel: 1.1 }[m], t = ac.currentTime;
    [[1, .16], [1.52, .08], [2.31, .05], [.52, .05]].forEach(([k, g]) => {
      const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = Math.min(15000, f * k);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .003); v.gain.exponentialRampToValueAtTime(.0001, t + len / k ** .5);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len * 1.6);
    });
  } catch { }
  if (!calm) { vy += 9; wake(); }
};

/* ---------- loupe quiz ---------- */
const TOO_WORN = new Set(['vic-quarter-anna-dark', 'edvii-twelfth-anna', 'vic-quarter-anna-worn']);   // backs with nothing left to recognise
let quiz = null, right = 0, tries = 0;
const deal = () => {
  const pool = all(); if (pool.length < 4) return;
  let c; do c = pool[Math.random() * pool.length | 0]; while (quiz && c.id === quiz.id);
  const twins = pool.filter(p => p.id !== c.id && p.short !== c.short).sort(() => Math.random() - .5).slice(0, 3);
  quiz = { id: c.id, done: false };
  const a = Math.random() * 6.283, r = .1 + Math.random() * .14, u = .5 + r * Math.cos(a), v = .5 + r * Math.sin(a), Z = 2.8;
  $('lens').style.background = `#5d8374 url("${pic(c, TOO_WORN.has(c.id) || Math.random() < .5 ? 'obv' : 'rev')}") no-repeat`;
  $('lens').style.backgroundSize = Z * 100 + '%';
  $('lens').style.backgroundPosition = `${(u * Z - .5) / (Z - 1) * 100}% ${(v * Z - .5) / (Z - 1) * 100}%`;
  $('opts').innerHTML = [c, ...twins].sort(() => Math.random() - .5).map(o => `<button type="button" data-id="${esc(o.id)}">${esc(o.name)}, ${esc(o.when)}</button>`).join('');
};
$('opts').onclick = e => {
  const b = e.target.closest('button'); if (!b || !quiz) return; if (quiz.done) return open(b.dataset.id);
  quiz.done = true; tries++; const ok = b.dataset.id === quiz.id; right += ok;
  $('opts').querySelectorAll('button').forEach(x => { if (x.dataset.id === quiz.id) x.classList.add('yes'); else if (x === b) x.classList.add('no'); });
  $('said').textContent = (ok ? 'Yes. ' : `Not this time. It’s the ${find(quiz.id).name}. `) + `${right} right out of ${tries}. Press a name to pick up that coin.`;
};
$('next').onclick = () => { deal(); $('said').textContent = 'Pick the coin you think this detail comes from.'; };

/* ---------- add or edit a coin ---------- */
const add = $('add'), SIDES = ['obv', 'rev'], face = {};
let editing = null, asking = null;
const drawFace = s => {
  const f = face[s], c = f.cv, g = c.getContext('2d'), N = c.width, shape = $('f-shape').value;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#8fb3a2'; g.fillRect(0, 0, N, N);
  if (f.img) { place(g, f, N); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath(); g.rect(0, 0, N, N); trace(g, shape, N, N * .44); g.fillStyle = '#260a07b0'; g.fill('evenodd');
  g.beginPath(); trace(g, shape, N, N * .44); g.lineWidth = 3; g.strokeStyle = '#dda83c'; g.stroke();
  if (!f.img) { g.fillStyle = '#1d130e'; g.font = '26px serif'; g.textAlign = 'center'; g.fillText('No photo yet', N / 2, N / 2 - (shape === 'holed' ? 70 : 0)); }
};
const trace = (g, shape, N, R) => {
  loop(shape, R).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](N / 2 + x, N / 2 + y)); g.closePath();
  if (shape === 'holed') { loop('round', R * .23).reverse().forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](N / 2 + x, N / 2 + y)); g.closePath(); }
};
const place = (g, f, N, k = 1) => {                       // k: enlarge so the outline fills the exported square
  const s = N * .88 / Math.min(f.img.width, f.img.height) * f.zoom * k;
  g.translate(N / 2 + f.x * N * k, N / 2 + f.y * N * k); g.rotate(f.rot * Math.PI / 180); g.scale(s, s); g.drawImage(f.img, -f.img.width / 2, -f.img.height / 2);
};
for (const s of SIDES) {
  const box = $('face-' + s);
  box.insertAdjacentHTML('beforeend', `<canvas width="520" height="520" aria-label="Crop preview"></canvas>
    <label class="f">Photo<input type="file" id="p-${s}" accept="image/*"></label>
    <label class="f">Zoom<input type="range" id="z-${s}" min="0" max="100" value="0"></label>
    <label class="f">Turn<input type="range" id="r-${s}" min="-180" max="180" value="0"></label>`);
  const f = face[s] = { cv: box.querySelector('canvas'), img: null, x: 0, y: 0, zoom: 1, rot: 0 };
  $('p-' + s).onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2400 / Math.max(b.width, b.height)), c = document.createElement('canvas');
      c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
      Object.assign(f, { img: c, x: 0, y: 0, zoom: 1, rot: 0 }); $('z-' + s).value = 0; $('r-' + s).value = 0; $('addmsg').textContent = '';
    } catch { $('addmsg').textContent = 'That photo could not be opened. Try saving it as a JPEG first.'; }
    drawFace(s); gate();
  };
  $('z-' + s).oninput = e => { const z = 1.055 ** +e.target.value, k = z / f.zoom; f.zoom = z; f.x *= k; f.y *= k; drawFace(s); };
  $('r-' + s).oninput = e => { const d = (+e.target.value - f.rot) * Math.PI / 180, x = f.x, y = f.y; f.rot = +e.target.value; f.x = x * Math.cos(d) - y * Math.sin(d); f.y = x * Math.sin(d) + y * Math.cos(d); drawFace(s); };
  let grab = null;
  f.cv.onpointerdown = e => { if (!f.img) return; f.cv.setPointerCapture(e.pointerId); grab = [e.clientX, e.clientY]; };
  f.cv.onpointermove = e => { if (!grab) return; const w = f.cv.clientWidth; f.x += (e.clientX - grab[0]) / w; f.y += (e.clientY - grab[1]) / w; grab = [e.clientX, e.clientY]; drawFace(s); };
  f.cv.onpointerup = f.cv.onpointercancel = () => grab = null;
}
$('f-shape').onchange = () => SIDES.forEach(drawFace);
const crop = (s, type) => new Promise((ok, no) => {
  const f = face[s], N = 640, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N;
  g.beginPath(); trace(g, $('f-shape').value, N, N / 2 - 2); g.clip('evenodd'); place(g, f, N, .5 / .44);
  c.toBlob(b => b ? ok(b) : no(new Error('crop')), type, .88);
});
const gate = () => { $('ask').disabled = !SIDES.some(s => face[s].img) || !!asking; };
const FIELDS = ['name', 'group', 'when', 'value', 'metal', 'dia', 'weight', 'mark', 'mintage', 'grade', 'price', 'story', 'doubt'];
let found = [];
const clearForm = () => { FIELDS.forEach(k => $('f-' + k).value = ''); $('f-shape').value = 'round'; found = []; SIDES.forEach(s => { Object.assign(face[s], { img: null, x: 0, y: 0, zoom: 1, rot: 0 }); $('p-' + s).value = ''; $('z-' + s).value = 0; $('r-' + s).value = 0; }); };
const openAdd = c => {
  if (c || editing) clearForm();
  editing = c || null;
  if (c) { FIELDS.forEach(k => $('f-' + k).value = c[k] ?? ''); $('f-shape').value = c.shape || 'round'; found = c.src || []; }
  $('addh').textContent = c ? 'Edit this coin' : 'Add a coin';
  document.querySelector('#add .hint').textContent = c ? 'Leave the photos empty to keep the ones you have.' : 'Choose a photo of each side, then drag it and use the sliders until the coin fills the outline.';
  $('addmsg').textContent = ''; SIDES.forEach(drawFace); gate(); add.showModal();
};
$('cancel').onclick = () => { asking?.abort(); add.close(); };
$('ask').onclick = async () => {
  asking = new AbortController(); gate(); $('askmsg').textContent = 'Claude is looking at the photos. This can take a minute.';
  try {
    const use = SIDES.filter(s => face[s].img), images = await Promise.all(use.map(s => crop(s, 'image/png')));
    const r = await sample.json(`You are a careful numismatist. The ${images.length} image(s) show ${use.map(s => s === 'obv' ? 'the front' : 'the back').join(' and ')} of one coin.${$('f-name').value ? ' The owner calls it: ' + $('f-name').value.slice(0, 80) + '.' : ''}
Identify it. Read the date and mint mark only if they are actually legible; never guess them. Reply with only one JSON object with these string fields, using "" when unknown:
{"name":"short plain name","group":"issuing country","when":"date as on the coin, Gregorian","value":"face value","metal":"","dia":"catalogue diameter in mm, digits only","weight":"catalogue weight in grams, digits only","mark":"mint mark and mint, or None visible","mintage":"","grade":"condition, one of G|VG|F|VF|XF|AU|UNC, lowered for damage","price":"current market price in US dollars for that condition, digits only, empty unless you found one by searching","shape":"round|holed|square|hex|scallop","story":"two or three plain factual sentences on what is shown and why it is interesting","doubt":"what the photos cannot settle, or empty","sources":[{"title":"","url":"https://"}]}
Only list sources you actually found by searching.`, { images, signal: asking.signal, ...(limits?.webSearch ? { webSearch: true } : {}) });
    if (!r || typeof r !== 'object') throw { code: 'invalid_json' };
    FIELDS.forEach(k => { if (typeof r[k] === 'string' || typeof r[k] === 'number') { const el = $('f-' + k); if (String(r[k]).trim()) el.value = String(r[k]).slice(0, el.maxLength > 0 ? el.maxLength : 1500); } });
    if ([...$('f-shape').options].some(o => o.value === r.shape)) { $('f-shape').value = r.shape; SIDES.forEach(drawFace); }
    found = (Array.isArray(r.sources) ? r.sources : []).filter(s => /^https?:\/\//.test(s?.url)).slice(0, 4).map(s => [String(s.title || s.url).slice(0, 120), String(s.url).slice(0, 500)]);
    $('askmsg').textContent = `Filled in${found.length ? ` from ${found.length} source${found.length > 1 ? 's' : ''}` : ' from memory, without a web source'}. Check every field against the coin before you save.`;
  } catch (e) {
    const code = e?.code;
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'images_unavailable'].includes(code)) $('ask').hidden = true;
    $('askmsg').textContent = code === 'cancelled' ? '' : code === 'rate_limited' ? 'Claude is busy or your usage limit is reached. Try again later, or fill it in yourself.' : $('ask').hidden ? 'Claude isn’t available here. You can fill it in yourself.' : 'Claude couldn’t identify this one. Try a sharper photo, or fill it in yourself.';
  }
  asking = null; gate();
};
$('form').onsubmit = async e => {
  e.preventDefault(); const msg = $('addmsg'), btn = $('save');
  if (!editing && !SIDES.some(s => face[s].img)) { msg.textContent = 'Add a photo of at least one side first.'; return; }
  btn.disabled = true; msg.textContent = 'Saving your coin';
  try {
    const photos = { ...(editing?.photos || {}) }, old = [];
    for (const s of SIDES) if (face[s].img) { const up = await assets.upload(await crop(s, 'image/webp')); if (photos[s]) old.push(photos[s]); photos[s] = up.id; }
    const d = {}; FIELDS.forEach(k => d[k] = $('f-' + k).value.trim());
    const num = v => { const n = parseFloat(String(v).replace(',', '.')); return n > 0 ? n : null; };
    const y = /\d{3,4}/.exec(d.when);
    const doc = { ...d, dia: num(d.dia), weight: num(d.weight), price: num(d.price), year: y ? +y[0] : null, short: d.value || d.name, shape: $('f-shape').value, photos, src: found.map(([title, url]) => ({ title, url })), added: editing?.added || new Date().toISOString() };
    const ref = editing ? db.doc('coins/' + editing.id) : db.collection('coins').doc('c-' + Date.now().toString(36));
    await ref.set(doc);
    old.forEach(id => assets.delete(id).catch(() => { }));
    msg.textContent = ''; clearForm(); editing = null; add.close(); DAY.group = 'All'; DAY.q = ''; $('find').value = ''; drawTabs(); drawTray();
  } catch (x) {
    msg.textContent = x?.code === 'quota_exceeded' ? 'The cabinet’s storage is full. Remove a coin and try again.' : 'Your coin was not saved. Nothing you typed is lost, so try again.';
  }
  btn.disabled = false;
};
const removeCoin = async (id, btn) => {
  const c = extra.find(x => x.id === id); btn.disabled = true;
  try { await db.doc('coins/' + id).delete(); exam.close(); Object.values(c?.photos || {}).forEach(p => assets.delete(p).catch(() => { })); }
  catch { btn.disabled = false; btn.textContent = 'Not removed. Try again'; }
};

/* ---------- start ---------- */
const drawAll = () => { drawTabs(); drawTray(); drawTime(); drawDoubts(); };
drawAll(); deal();
let lastW = 0;
const fit = new ResizeObserver(() => { const w = $('time').clientWidth; if (w === lastW) return; lastW = w; drawTime(); if (getComputedStyle(tray).gridTemplateColumns.split(' ').length !== columns) drawTray(); });
fit.observe($('time'));
const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && id !== cur && find(id)) open(id); };
addEventListener('hashchange', fromHash); fromHash();

(async () => {
  if (!window.claude?.use) return;
  [db, assets] = await Promise.all([claude.use('db'), claude.use('assets')]).catch(() => [null, null]);
  if (!db) return;
  const refresh = () => { drawAll(); if (cur && !/^n-/.test(document.activeElement?.id || '')) drawCard(); fromHash(); };
  refresh();
  db.collection('coins').onSnapshot(s => {
    extra = s.docs.map(d => { const x = d.data(); return { ...x, id: d.id, name: x.name || 'Unnamed coin', metal: x.metal || '', group: x.group || 'Unsorted', photos: x.photos || {}, src: (x.src || []).map(q => [q.title, q.url]) }; });
    refresh();
  }, () => { });
  db.collection('notes').onSnapshot(s => {
    s.docs.forEach(d => { if (!(d.id === cur && wait)) notes[d.id] = { ...d.data() }; }); refresh();
  }, () => { });
  if (!assets) return;
  sample = await claude.use('sample').catch(() => null);
  limits = sample && await sample.limits().catch(() => null);
  $('askrow').hidden = !limits?.images;
})();
}
