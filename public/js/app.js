/* Taller 3D — interfaz y visor */
'use strict';
(() => {
const { MODELS, CATEGORIES } = CAT;
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const c of kids) e.append(c); return e; };
const demoCache = {}; const demo = k => demoCache[k] || (demoCache[k] = K.demoImage(k));
const state = { values: {}, colors: {}, offsets: {}, cat: null, model: null, result: null, gen: 0 };

/* ---------- motor: Web Worker (segundo plano) o, si no se puede, la propia página ---------- */
const Engine = (() => {
  let worker = null, seq = 0; const wait = new Map(); let local = null;
  const fontCss = (document.querySelector('link[href*="fonts.googleapis"]') || {}).href;
  const call = (op, data) => new Promise((res, rej) => { const id = ++seq; wait.set(id, { res, rej }); worker.postMessage({ id, op, data }); });
  const failAll = (msg) => { for (const p of wait.values()) p.rej(new Error(msg)); wait.clear(); };
  /* modo página: carga Manifold aquí (si se puede) y ejecuta los trabajos directamente */
  function useLocal(why) {
    console.warn('Taller 3D: sin Web Worker (' + why + '); se calcula en la página.');
    if (worker) { worker.terminate(); worker = null; failAll('worker detenido'); }
    return loadLocal();
  }
  function loadLocal() {
    if (local) return local;
    return local = new Promise(res => {
      if (location.protocol === 'file:') return res('local');
      const base = new URL('vendor/manifold/', location.href).href; const sc = document.createElement('script'); sc.src = base + 'manifold.js';
      sc.onload = () => self.ManifoldModule({ locateFile: f => base + f }).then(w => { w.setup(); K.useManifold(w); res('local'); }, () => res('local'));
      sc.onerror = () => res('local'); document.head.append(sc);
    });
  }
  const mode = new Promise(res => {
    if (!window.Worker || location.protocol === 'file:') return res(useLocal('no disponible'));
    try { worker = new Worker('js/worker.js'); } catch (e) { return res(useLocal(e.message)); }
    worker.onmessage = e => { const { id, ok, out, error } = e.data; const p = wait.get(id); if (!p) return; wait.delete(id); ok ? p.res(out) : p.rej(new Error(error)); };
    worker.onerror = e => { e.preventDefault(); failAll('error en el worker'); res(useLocal(e.message || 'error al cargar')); };
    const t = setTimeout(() => res(useLocal('no responde')), 30000);
    call('hello', { fontCss }).then(r => { clearTimeout(t); res(r.ok ? 'worker' : useLocal('sin OffscreenCanvas/FontFace')); }, err => { clearTimeout(t); res(worker ? useLocal(err.message) : loadLocal()); });
  });
  /* las imágenes se pasan al worker como ImageBitmap */
  const bmps = new WeakMap();
  const bmp = im => { if (!bmps.has(im)) bmps.set(im, createImageBitmap(im)); return bmps.get(im); };
  async function prep(m, v) { const o = { ...v }; for (const p of m.params) { if (p.type === 'img' && v[p.k]) o[p.k] = await bmp(v[p.k]);
    if (p.type === 'lienzo') o[p.k] = await Promise.all((v[p.k] || []).map(async l => l.img ? { ...l, img: await bmp(l.img) } : { ...l })); } return o; }
  async function run(op, m, v, extra) {
    if (await mode === 'worker') {
      let data = null; try { data = { id: m && m.id, values: m && await prep(m, v), ...extra }; } catch (e) { console.warn('Imagen no transferible al worker; se calcula en la página.', e); }
      if (data) { try { return await call(op, data); } catch (e) { if (worker) throw e; } }   /* si el worker se cae a mitad, se repite en la página */
    }
    await loadLocal();
    return JOBS[op]({ id: m && m.id, values: v, ...extra });
  }
  return { mode, run, gen: (m, v) => run('gen', m, v), thumb: (m, v) => run('thumb', m, v), zip: (data) => run('zip', null, null, data) };
})();

/* ---------- descargas ---------- */
async function saveFile(name, blob) {
  try { const url = URL.createObjectURL(blob); const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return 'Descarga iniciada.'; }
  catch (e) { return 'Este navegador no permite la descarga.'; }
}

/* ---------- navegación ---------- */
function route() {
  const h = location.hash.slice(1); setNav(h);
  if (h.startsWith('m-') && MODELS[h.slice(2)] && !MODELS[h.slice(2)].soon) return openModel(h.slice(2));
  const c = CATEGORIES.find(c => c.id === h); if (c) return openCat(c);
  if (h === 'modelos') return openAll(); if (h === 'favoritos') return openFav(); if (h === 'herramientas') return openTools();
  if (h === 'svg') return openSvg(); if (h === 'generador-qr') return openQrTool();
  if (h === 'mejoras-panel') return Mejoras.panel(); if (h === 'mejoras' || h.startsWith('mejoras-')) return Mejoras.abrir(h.slice(8));
  openHome();
}
function setNav(h) { const map = { mejoras: 'mejoras', 'mejoras-panel': 'mejoras', modelos: 'modelos', favoritos: 'favoritos', herramientas: 'herramientas', svg: 'herramientas', 'generador-qr': 'herramientas', pruebas: 'herramientas' }; const k = map[h] || (h.startsWith('mejoras-') ? 'mejoras' : h === '' || h === 'inicio' ? 'inicio' : ''); document.querySelectorAll('.mainnav a').forEach(a => a.classList.toggle('on', a.dataset.nav === k)); }
function show(id) { for (const v of ['view-home', 'view-cat', 'view-page', 'view-editor']) $('#' + v).classList.toggle('hidden', v !== id); window.scrollTo(0, 0); }
/* favoritos (solo en este navegador) */
function favs() { try { return new Set(JSON.parse(localStorage.getItem('t3d-fav') || '[]')); } catch (e) { return new Set(); } }
function toggleFav(id) { const f = favs(); f.has(id) ? f.delete(id) : f.add(id); try { localStorage.setItem('t3d-fav', JSON.stringify([...f])); } catch (e) { } return f.has(id); }
function uniqueModels() { const seen = new Set(), out = []; for (const c of CATEGORIES.filter(c => !c.hidden)) for (const id of c.models) if (!seen.has(id) && MODELS[id] && !MODELS[id].soon) { seen.add(id); out.push({ m: MODELS[id], cat: c.id }); } return out; }
function page(title, desc) { show('view-page'); stopViewer(); const v = $('#view-page'); v.innerHTML = ''; const head = el('section', { class: 'cat-head' }, el('h1', {}, title), el('p', {}, desc)); v.append(head); return v; }
function openAll() {
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: 'Modelos' }]); const all = uniqueModels(); const v = page('Todos los modelos', all.length + ' modelos para personalizar e imprimir.');
  const q = el('input', { type: 'search', placeholder: 'Buscar modelo…' }); const chips = el('div', { class: 'chips' }); const grid = el('section', { class: 'grid models' }); let cat = '';
  const draw = () => { grid.innerHTML = ''; const t = q.value.trim().toLowerCase(); const list = all.filter(x => (!cat || CATEGORIES.find(c => c.id === cat).models.includes(x.m.id)) && (!t || (x.m.name + ' ' + x.m.desc).toLowerCase().includes(t)));
    list.forEach(x => grid.append(modelCard(x.m))); if (!list.length) grid.append(el('p', { class: 'empty' }, 'Nada por aquí.')); queueThumbs(grid); };
  const mk = (id, label) => { const b = el('button', { class: 'chip' + (cat === id ? ' on' : ''), type: 'button' }, label); b.addEventListener('click', () => { cat = id; chips.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); b.classList.add('on'); draw(); }); return b; };
  chips.append(mk('', 'Todos')); CATEGORIES.filter(c => !c.hidden).forEach(c => chips.append(mk(c.id, c.icon + ' ' + c.name)));
  q.addEventListener('input', draw); v.append(el('div', { class: 'search', style: 'text-align:center' }, q), chips, grid); draw();
}
function openFav() {
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: 'Favoritos' }]); const f = favs(); const v = page('Favoritos', 'Los modelos que marcas con el corazón se guardan en este navegador.');
  const grid = el('section', { class: 'grid models' }); [...f].filter(id => MODELS[id]).forEach(id => grid.append(modelCard(MODELS[id])));
  if (!f.size) grid.append(el('p', { class: 'empty' }, 'Aún no tienes favoritos. Pulsa ♡ en cualquier modelo.')); v.append(grid); queueThumbs(grid);
}
function openTools() {
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: 'Herramientas' }]); const v = page('Herramientas', 'Utilidades para impresión 3D y diseño.');
  const g = el('section', { class: 'grid tools' }); const t = (href, ic, name, desc) => el('a', { class: 'card tool', href }, el('div', { class: 'ic' }, ic), el('div', {}, el('b', {}, name), el('p', {}, desc)));
  g.append(t('#svg', '🖼️', 'Conversor a SVG', 'Convierte imágenes PNG, JPEG o WebP en un SVG vectorial para usar en modelos 3D, corte o Cricut.'), t('#generador-qr', '🔳', 'Generador de QR', 'Crea códigos QR desde cualquier enlace o texto y descárgalos en PNG o SVG.'), t('#pruebas', '📏', 'Archivos de prueba', 'Calibración, tolerancias, puentes y roscas para ajustar tu impresora.'));
  v.append(g);
}
function numField(label, val, min, max, step, unit = '') { const r = el('input', { type: 'range', min, max, step, value: val }); const n = el('input', { type: 'number', min, max, step, value: val }); r.addEventListener('input', () => { n.value = r.value; n.dispatchEvent(new Event('sync')); }); n.addEventListener('change', () => { r.value = n.value; n.dispatchEvent(new Event('sync')); }); const box = el('div', { class: 'f' }, el('label', {}, label, el('em', {}, unit)), el('div', { class: 'row' }, r, n)); box.val = () => +n.value; box.on = fn => n.addEventListener('sync', fn); return box; }
function openSvg() {
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: 'Herramientas', href: '#herramientas' }, { label: 'Conversor a SVG' }]); const v = page('Conversor a SVG', 'Sube una imagen y conviértela en trazados vectoriales. Todo se hace en tu navegador.');
  let img = demo('logo'); const inp = el('input', { type: 'file', accept: 'image/*' }); const thr = numField('Umbral', 55, 5, 95, 1, '%'), width = numField('Ancho del SVG', 100, 10, 400, 1, 'mm'), smooth = numField('Simplificar', 0.15, 0.02, 1, 0.01, 'mm'), clean = numField('Limpiar manchas', 0.4, 0, 3, 0.1, 'mm');
  const modeS = el('select', {}); for (const [k, l] of [['auto', 'Automático'], ['dark', 'Zonas oscuras'], ['light', 'Zonas claras'], ['alpha', 'Transparencia (PNG)']]) modeS.append(el('option', { value: k }, l));
  const prev = el('div', { class: 'toolprev' }); const info = el('p', { class: 'muted small' }); let svgText = '';
  const run = () => { try { const W = width.val(); const H = W * img.height / img.width; const F = K.frame(W, H, { margin: 2, maxPx: 1000 }); let m = F.image(img, 0, 0, W, H, { thr: thr.val(), mode: modeS.value }); if (clean.val() > 0) m = K.open(F, m, clean.val() / 2);
      const loops = K.traceLoops(F, m, smooth.val()); const d = loops.map(l => 'M' + l.map(([x, y]) => (x + W / 2).toFixed(2) + ' ' + (H / 2 - y).toFixed(2)).join('L') + 'Z').join('');
      svgText = `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(1)}mm" height="${H.toFixed(1)}mm" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}"><path fill="#000" fill-rule="evenodd" d="${d}"/></svg>`;
      prev.innerHTML = svgText; info.textContent = `${loops.length} trazados · ${W.toFixed(0)} × ${H.toFixed(0)} mm`; } catch (e) { info.textContent = 'No se ha podido convertir: ' + e.message; } };
  inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; const im = new Image(); im.onload = () => { img = im; run(); }; im.src = URL.createObjectURL(f); });
  [thr, width, smooth, clean].forEach(x => x.on(run)); modeS.addEventListener('change', run);
  const dl = el('button', { class: 'primary', type: 'button' }, 'Descargar SVG'); const msg = el('p', { class: 'muted small' }); dl.addEventListener('click', async () => { msg.textContent = await saveFile('imagen.svg', new Blob([svgText], { type: 'image/svg+xml' })); });
  v.append(el('div', { class: 'toolbox' }, el('aside', { class: 'panel' }, el('div', { class: 'f' }, el('label', {}, 'Imagen'), el('div', { class: 'img' }, el('label', { class: 'btn' }, 'Subir imagen', inp))), el('div', { class: 'f' }, el('label', {}, 'Qué convertir'), modeS), thr, width, smooth, clean, info, dl, msg), prev)); run();
}
function openQrTool() {
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: 'Herramientas', href: '#herramientas' }, { label: 'Generador de QR' }]); const v = page('Generador de QR', 'Código QR desde cualquier enlace o texto, en PNG o SVG.');
  const txt = el('textarea', {}); txt.value = 'https://'; const size = numField('Tamaño (PNG)', 800, 200, 2000, 50, 'px'), margin = numField('Margen', 2, 0, 8, 1, 'módulos');
  const fg = el('input', { type: 'color', value: '#22223b' }), bg = el('input', { type: 'color', value: '#ffffff' }); const prev = el('div', { class: 'toolprev' }); const cv = el('canvas', {}); prev.append(cv); let svgText = '';
  const run = () => { const q = K.makeQR(txt.value || ' '); const n = q.getModuleCount(), mg = margin.val(), tot = n + 2 * mg, px = size.val(); cv.width = cv.height = px; const x = cv.getContext('2d'); x.fillStyle = bg.value; x.fillRect(0, 0, px, px); x.fillStyle = fg.value; const c = px / tot;
    let rects = ''; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) { x.fillRect(Math.floor((k + mg) * c), Math.floor((r + mg) * c), Math.ceil(c), Math.ceil(c)); rects += `M${k + mg} ${r + mg}h1v1h-1z`; }
    svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg.value}"/><path fill="${fg.value}" d="${rects}"/></svg>`; };
  [size, margin].forEach(f => f.on(run)); [txt, fg, bg].forEach(e => e.addEventListener('input', run));
  const msg = el('p', { class: 'muted small' }); const bP = el('button', { class: 'primary', type: 'button' }, 'Descargar PNG'), bS = el('button', { class: 'primary', type: 'button' }, 'Descargar SVG');
  bP.addEventListener('click', () => cv.toBlob(async b => { msg.textContent = await saveFile('codigo-qr.png', b); }, 'image/png')); bS.addEventListener('click', async () => { msg.textContent = await saveFile('codigo-qr.svg', new Blob([svgText], { type: 'image/svg+xml' })); });
  v.append(el('div', { class: 'toolbox' }, el('aside', { class: 'panel' }, el('div', { class: 'f' }, el('label', {}, 'Enlace o texto'), txt), size, margin, el('div', { class: 'f' }, el('label', {}, 'Colores'), el('div', { class: 'row' }, fg, el('span', { class: 'small muted' }, 'código'), bg, el('span', { class: 'small muted' }, 'fondo'))), el('div', { class: 'btnrow' }, bP, bS), msg), prev)); run();
}
function crumbs(parts) { const c = $('#crumbs'); c.innerHTML = ''; parts.forEach((p, i) => { if (i) c.append(' / '); c.append(p.href ? el('a', { href: p.href }, p.label) : el('span', {}, p.label)); }); }
function openHome() { show('view-home'); crumbs([]); stopViewer(); }
function openCat(c) {
  state.cat = c; show('view-cat'); crumbs(c.hidden ? [{ label: 'Inicio', href: '#inicio' }, { label: 'Herramientas', href: '#herramientas' }, { label: c.name }] : [{ label: 'Inicio', href: '#inicio' }, { label: c.name }]); stopViewer();
  $('#cat-title').textContent = c.name; $('#cat-desc').textContent = c.desc; $('#cat-count').textContent = c.models.length + ' modelos';
  const g = $('#cat-models'); g.innerHTML = ''; c.models.forEach(id => g.append(modelCard(MODELS[id])));
  queueThumbs(g);
}
function modelCard(m) {
  if (m.soon) return el('div', { class: 'card soon' }, el('div', { class: 'thumb' }, '⏳'), el('div', { class: 't' }, el('b', {}, m.name), el('span', {}, 'Necesita geometría esculpida; no incluido aún.')));
  const th = el('div', { class: 'thumb', 'data-model': m.id }, '…');
  const fv = el('button', { class: 'fav', type: 'button', title: 'Favorito' }, favs().has(m.id) ? '♥' : '♡'); fv.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fv.textContent = toggleFav(m.id) ? '♥' : '♡'; });
  return el('a', { class: 'card', href: '#m-' + m.id }, fv, th, el('div', { class: 't' }, el('b', {}, m.name), el('span', {}, m.desc)));
}
function renderCats() {
  const g = $('#cats'); CATEGORIES.filter(c => !c.hidden).forEach(c => g.append(el('a', { class: 'card cat', href: '#' + c.id }, el('div', { class: 'thumb' }, c.icon), el('div', { class: 't' }, el('b', {}, c.name), el('span', {}, c.desc), el('small', {}, c.models.filter(id => !MODELS[id].soon).length + ' modelos')))));
  $('#q').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); const r = $('#results'); r.innerHTML = '';
    if (!q) { r.classList.add('hidden'); $('#cats').classList.remove('hidden'); return; }
    const found = uniqueModels().map(x => x.m).filter(m => (m.name + ' ' + (m.desc || '')).toLowerCase().includes(q)); found.forEach(m => r.append(modelCard(m)));
    if (!found.length) r.append(el('p', { class: 'muted' }, 'Nada con ese nombre.'));
    r.classList.remove('hidden'); $('#cats').classList.add('hidden'); queueThumbs(r); });
}

/* ---------- parámetros ---------- */
function defaults(m) { const v = {}; for (const p of m.params) v[p.k] = p.type === 'img' ? demo(p.demo) : p.type === 'lienzo' ? p.nuevo(demo) : p.def; return v; }
function vals(m) { if (!state.values[m.id]) state.values[m.id] = defaults(m); return state.values[m.id]; }
function numVal(p, v) { return p.type === 'num' ? +v : p.type === 'sel' && typeof p.def === 'number' ? +v : v; }
const EMOJIS = ['❤️', '⭐', '🌸', '🐾', '🐶', '🐱', '🦜', '🐰', '🦄', '🦋', '🌈', '☀️', '🌙', '🍀', '🎄', '🎅', '⛄', '🎁', '🎂', '👑', '⚽', '🏀', '🎵', '💎'];
function buildForm(m) {
  const f = $('#params'); f.innerHTML = ''; lienzos.clear(); const v = vals(m);
  for (const p of m.params) {
    const box = el('div', { class: 'f' + (p.type === 'chk' ? ' chk' : ''), 'data-k': p.k });
    /* alCambiar: el parámetro puede cambiar otros (p. ej. un ajuste rellena tres campos); devuelve sus claves para actualizar los controles */
    const set = (x) => { v[p.k] = numVal(p, x); if (p.alCambiar) for (const k of p.alCambiar(v) || []) syncField(m, k); refreshVisibility(m); refreshLienzos(); schedule(); };
    if (p.type === 'text') { const i = el('input', { type: 'text', value: v[p.k] ?? '' }); i.addEventListener('input', () => set(i.value)); if (/^detras/.test(p.k)) i.addEventListener('focus', () => fit('atras')); box.append(el('label', {}, p.label), i);
      /* campos de icono/emoji: botonera con emojis para elegir sin teclado (en el campo de icono sustituye; en un texto se inserta donde está el cursor) */
      if (/icono|emoji/i.test(p.label + ' ' + p.k)) { const solo = p.k === 'icono', lista = p.k === 'iconos'; const bar = el('div', { class: 'emojis' });
        for (const e of EMOJIS) { const b = el('button', { type: 'button', title: 'Usar ' + e }, e);
          b.addEventListener('click', () => { if (solo) i.value = e; else if (lista) i.value = (i.value.trim() ? i.value.trim().replace(/,\s*$/, '') + ', ' : '') + e;
            else { const a0 = i.selectionStart ?? i.value.length, a1 = i.selectionEnd ?? a0; i.value = i.value.slice(0, a0) + e + i.value.slice(a1); }
            set(i.value); i.focus(); }); bar.append(b); }
        box.append(bar, el('small', { class: 'pista' }, 'También puedes escribir cualquier emoji: Windows + . (punto) en Windows, Ctrl + Cmd + Espacio en Mac.')); } }
    else if (p.type === 'area') { const i = el('textarea', {}); i.value = v[p.k] ?? ''; i.addEventListener('input', () => set(i.value)); box.append(el('label', {}, p.label), i); }
    else if (p.type === 'font') { const s = el('select', {}); for (const fo of K.FONTS) { const o = el('option', { value: fo.id }, fo.name); o.style.fontFamily = `"${fo.fam}"`; s.append(o); } s.value = v[p.k]; s.addEventListener('change', () => set(s.value)); box.append(el('label', {}, p.label), s); }
    else if (p.type === 'sel') { const s = el('select', {}); for (const [k, l] of Object.entries(p.opts)) s.append(el('option', { value: k }, l)); s.value = String(v[p.k]); s.addEventListener('change', () => set(s.value)); box.append(el('label', {}, p.label), s); }
    else if (p.type === 'chk') { const i = el('input', { type: 'checkbox' }); i.checked = !!v[p.k]; i.addEventListener('change', () => set(i.checked)); box.append(el('label', {}, i, p.label)); }
    else if (p.type === 'num') {
      const r = el('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: v[p.k] }); const n = el('input', { type: 'number', min: p.min, max: p.max, step: p.step, value: v[p.k] });
      r.addEventListener('input', () => { n.value = r.value; set(r.value); }); n.addEventListener('change', () => { const x = Math.min(p.max, Math.max(p.min, +n.value || p.def)); n.value = x; r.value = x; set(x); });
      box.append(el('label', {}, p.label, el('em', {}, p.unit ?? 'mm')), el('div', { class: 'row' }, r, n));
    }
    else if (p.type === 'lienzo') box.append(lienzoEditor(m, p, v));
    else if (p.type === 'img') {
      const cv = el('canvas', { width: 108, height: 108 }); const draw = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, 108, 108); const im = v[p.k]; const s = Math.min(108 / im.width, 108 / im.height); c.drawImage(im, (108 - im.width * s) / 2, (108 - im.height * s) / 2, im.width * s, im.height * s); }; draw();
      const inp = el('input', { type: 'file', accept: 'image/*' });
      inp.addEventListener('change', () => { const file = inp.files[0]; if (!file) return; const im = new Image(); im.onload = () => { v[p.k] = im; draw(); schedule(); }; im.onerror = () => showErr('No se ha podido leer esa imagen.'); im.src = URL.createObjectURL(file); });
      const reset = el('button', { type: 'button', class: 'ghost' }, 'Ejemplo'); reset.addEventListener('click', () => { v[p.k] = demo(p.demo); draw(); schedule(); });
      box.append(el('label', {}, p.label, el('em', {}, p.hint || 'PNG transparente o dibujo negro')), el('div', { class: 'img' }, cv, el('label', { class: 'btn' }, 'Subir imagen', inp), reset));
    }
    f.append(box);
  }
  refreshVisibility(m);
}
function syncField(m, k) { const p = m.params.find(q => q.k === k), b = $('#params').querySelector(`[data-k="${k}"]`); if (!p || !b) return; const x = vals(m)[k];
  b.querySelectorAll('select, input[type=range], input[type=number], input[type=text]').forEach(i => { i.value = String(x); }); }
const lienzos = new Set(); function refreshLienzos() { for (const f of lienzos) f(); }
function refreshVisibility(m) { const v = vals(m); for (const p of m.params) { if (!p.show) continue; const b = $('#params').querySelector(`[data-k="${p.k}"]`); if (b) b.classList.toggle('hidden', !p.show(v)); } }

/* ---------- editor del lienzo (lámpara de litofanía): capas de imagen y texto por parte ----------
   Arrastrar mueve la capa, la rueda la amplía, y los controles de abajo giran, ordenan y borran.
   Las posiciones van en mm desde el centro de la parte, así no cambian al tocar el alto o el ancho. */
function lienzoEditor(m, p, v) {
  const L = CAT.LITO; let seg = 0, sel = 0, cajas = [], drag = null;
  const capas = () => v[p.k] || (v[p.k] = []);
  const segBar = el('div', { class: 'chips lz-segs' }), cv = el('canvas', { class: 'lz-cv' }), ctl = el('div', { class: 'lz-ctl' });
  const hint = el('small', { class: 'pista' }, 'Arrastra para colocar y usa la rueda (o «Escala») para acercar. Lo oscuro sale más grueso y se ve más oscuro con la luz.');
  const inpImg = el('input', { type: 'file', accept: 'image/*' }), inpCambia = el('input', { type: 'file', accept: 'image/*' });
  const leeImg = (inp, fn) => inp.addEventListener('change', () => { const file = inp.files[0]; if (!file) return; const im = new Image(); im.onload = () => { fn(im); inp.value = ''; }; im.onerror = () => showErr('No se ha podido leer esa imagen.'); im.src = URL.createObjectURL(file); });
  const TAPA = 9; /* la foto de la tapa (tipo B) va en la capa 9 */
  const dims = () => { const d = L.segs(v); if (seg === TAPA && d.tapa) return { ...d, w: d.tapa, h: d.tapa }; return d; };
  const changed = () => { draw(); schedule(); };
  /* una capa «auto» (cubre la parte) pasa a tener posición propia al tocarla */
  const fija = l => { if (l.t === 'img' && l.auto) { const d = dims(), [iw, ih] = L.imgTam(l); l.w = Math.max(d.w / iw, d.h / ih) * iw; l.cx = 0; l.cy = 0; l.rot = l.rot || 0; l.auto = false; } return l; };
  const cubre = (l, d) => { const [iw, ih] = L.imgTam(l); return Math.max(d.w / iw, d.h / ih) * iw; };
  function draw() {
    const d0 = L.segs(v); if (seg === TAPA ? !d0.tapa : seg >= d0.n) seg = 0; const d = dims();
    const W = Math.min(cv.parentNode ? cv.parentNode.clientWidth || 300 : 300, 340), H = Math.min(W * d.h / d.w, 420), Wc = H * d.w / d.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(Wc * dpr); cv.height = Math.round(H * dpr); cv.style.width = Wc + 'px'; cv.style.height = H + 'px';
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    cajas = L.pinta(x, capas(), seg, 0, 0, cv.width, cv.height, d.w, d.h, 1200);
    const k = cv.width / d.w, l = capas()[sel];
    if (seg === TAPA) { const r = cv.width / 2; x.save(); x.fillStyle = 'rgba(40,40,60,.55)'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.arc(r, r, r, 0, 2 * Math.PI, true); x.fill('evenodd'); x.restore(); }
    if (l && (l.seg || 0) === seg) { const c = cajas.find(c => c.i === sel); if (c) { const lx = l.auto ? 0 : +l.cx || 0, ly = l.auto ? 0 : +l.cy || 0;
      x.save(); x.translate((d.w / 2 + lx) * k, (d.h / 2 + ly) * k); x.rotate((+l.rot || 0) * Math.PI / 180); x.strokeStyle = '#1f7a6d'; x.lineWidth = 2 * dpr; x.setLineDash([6 * dpr, 4 * dpr]); x.strokeRect(-c.w / 2 * k, -c.h / 2 * k, c.w * k, c.h * k); x.restore(); } }
    segBar.innerHTML = ''; const tabs = []; if (d0.n > 1) for (let i = 0; i < d0.n; i++) tabs.push([i, d0.nombre + ' ' + (i + 1)]); else tabs.push([0, 'Alrededor']); if (d0.tapa) tabs.push([TAPA, 'Tapa']);
    if (tabs.length > 1) for (const [i, t] of tabs) { const b = el('button', { type: 'button', class: 'chip' + (i === seg ? ' on' : '') }, t); b.addEventListener('click', () => { seg = i; sel = capas().findIndex(c => (c.seg || 0) === i); draw(); }); segBar.append(b); }
    controles();
  }
  function controles() {
    ctl.innerHTML = ''; const l = capas()[sel]; const d = dims();
    const add = el('div', { class: 'btnrow lz-add' }, el('label', { class: 'chip' }, '+ Imagen', inpImg), (() => { const b = el('button', { type: 'button', class: 'chip' }, '+ Texto'); b.addEventListener('click', () => { capas().push({ t: 'txt', seg, texto: 'Texto', fuente: 'fredoka', tam: Math.round(d.h / 10), cx: 0, cy: Math.round(d.h * 0.3), rot: 0 }); sel = capas().length - 1; changed(); }); return b; })());
    ctl.append(add);
    if (!l || (l.seg || 0) !== seg) { ctl.append(el('small', { class: 'pista' }, capas().some(c => (c.seg || 0) === seg) ? 'Toca una capa en el dibujo para editarla.' : 'Esta parte está vacía: sale lisa y deja pasar la luz.')); return; }
    const fila = (label, input) => el('div', { class: 'lz-row' }, el('span', {}, label), input);
    const rango = (min, max, step, val, fn) => { const r = el('input', { type: 'range', min, max, step, value: val }); r.addEventListener('input', () => { fn(+r.value); draw(); }); r.addEventListener('change', () => schedule()); return r; };
    if (l.t === 'txt') {
      const t = el('input', { type: 'text', value: l.texto || '' }); t.addEventListener('input', () => { l.texto = t.value; changed(); });
      const f = el('select', {}); for (const fo of K.FONTS) { const o = el('option', { value: fo.id }, fo.name); o.style.fontFamily = `"${fo.fam}"`; f.append(o); } f.value = l.fuente || 'fredoka';
      f.addEventListener('change', () => { l.fuente = f.value; const fo = K.font(f.value); (document.fonts ? document.fonts.load(`${fo.w} 20px "${fo.fam}"`) : Promise.resolve()).then(changed, changed); });
      ctl.append(fila('Texto', t), fila('Fuente', f), fila('Tamaño', rango(3, Math.round(d.h / 2), 0.5, l.tam || 10, x => { l.tam = x; })));
    } else {
      const cam = el('label', { class: 'chip' }, 'Cambiar imagen', inpCambia);
      const ajusta = (txt, fn) => { const b = el('button', { type: 'button', class: 'ghost' }, txt); b.addEventListener('click', () => { const [iw, ih] = L.imgTam(l); l.auto = false; l.cx = 0; l.cy = 0; l.rot = 0; l.w = fn(iw, ih); changed(); }); return b; };
      ctl.append(el('div', { class: 'btnrow' }, cam, ajusta('Ajustar al ancho', () => d.w), ajusta('Ajustar al alto', (iw, ih) => d.h * iw / ih), ajusta('Entera', (iw, ih) => Math.min(d.w / iw, d.h / ih) * iw)), fila('Escala', rango(0.1, 4, 0.01, l.auto ? 1 : (+l.w || 1) / cubre(l, d), x => { fija(l); l.w = x * cubre(l, d); })));
      /* recorte: cuánto se quita de cada lado de la imagen (en %); la capa conserva su ancho y su posición */
      const rc = el('details', { class: 'lz-rec' }, el('summary', {}, 'Recortar imagen'));
      const r0 = () => l.recorte || (l.recorte = [0, 0, 1, 1]);
      const lado = (txt, i, fin) => fila(txt, rango(0, 45, 1, Math.round((fin ? 1 - r0()[i] : r0()[i]) * 100), x => { const r = r0(); r[i] = fin ? 1 - x / 100 : x / 100; }));
      rc.append(lado('Izquierda', 0, false), lado('Derecha', 2, true), lado('Arriba', 1, false), lado('Abajo', 3, true), (() => { const b = el('button', { type: 'button', class: 'ghost' }, 'Quitar recorte'); b.addEventListener('click', () => { delete l.recorte; changed(); controles(); }); return b; })());
      if (l.recorte) rc.open = true; ctl.append(rc);
    }
    ctl.append(fila('Giro', rango(-180, 180, 1, +l.rot || 0, x => { fija(l); l.rot = x; })));
    const bt = (txt, fn, title) => { const b = el('button', { type: 'button', class: 'ghost', title: title || txt }, txt); b.addEventListener('click', () => { fn(); changed(); }); return b; };
    ctl.append(el('div', { class: 'btnrow lz-acc' },
      bt('Restablecer posición', () => { if (l.t === 'img') { l.auto = true; delete l.w; l.cx = 0; l.cy = 0; l.rot = 0; } else { l.cx = 0; l.cy = 0; l.rot = 0; } }),
      bt('↑', () => { const a = capas(); if (sel < a.length - 1) { [a[sel], a[sel + 1]] = [a[sel + 1], a[sel]]; sel++; } }, 'Poner delante'),
      bt('↓', () => { const a = capas(); if (sel > 0) { [a[sel], a[sel - 1]] = [a[sel - 1], a[sel]]; sel--; } }, 'Poner detrás'),
      bt('Borrar', () => { capas().splice(sel, 1); sel = capas().findIndex(c => (c.seg || 0) === seg); })));
  }
  leeImg(inpImg, im => { const d = dims(); const w = Math.min(d.w / im.width, d.h / im.height) * im.width * 0.8; capas().push({ t: 'img', seg, img: im, auto: false, w, cx: 0, cy: 0, rot: 0 }); sel = capas().length - 1; changed(); });
  leeImg(inpCambia, im => { const l = capas()[sel]; if (l && l.t === 'img') { l.img = im; changed(); } });
  /* tocar: elige la capa de arriba que está bajo el dedo y la arrastra */
  const mm = e => { const r = cv.getBoundingClientRect(), d = dims(); return [(e.clientX - r.left) / r.width * d.w - d.w / 2, (e.clientY - r.top) / r.height * d.h - d.h / 2]; };
  const dentro = (l, c, [px, py]) => { const lx = l.auto ? 0 : +l.cx || 0, ly = l.auto ? 0 : +l.cy || 0, a = -(+l.rot || 0) * Math.PI / 180, dx = px - lx, dy = py - ly; const u = dx * Math.cos(a) - dy * Math.sin(a), w = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(u) <= c.w / 2 && Math.abs(w) <= c.h / 2; };
  cv.addEventListener('pointerdown', e => { const pt = mm(e); const a = capas(); let hit = -1; for (let i = cajas.length - 1; i >= 0; i--) { const c = cajas[i]; if (dentro(a[c.i], c, pt)) { hit = c.i; break; } }
    if (hit < 0) { if (a[sel] && (a[sel].seg || 0) === seg && cajas.some(c => c.i === sel)) hit = sel; else { sel = -1; draw(); return; } }
    sel = hit; const l = fija(a[sel]); drag = { id: e.pointerId, p0: pt, c0: [+l.cx || 0, +l.cy || 0] }; cv.setPointerCapture(e.pointerId); draw(); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const pt = mm(e), l = capas()[sel]; l.cx = Math.round((drag.c0[0] + pt[0] - drag.p0[0]) * 10) / 10; l.cy = Math.round((drag.c0[1] + pt[1] - drag.p0[1]) * 10) / 10; draw(); });
  const fin = () => { if (!drag) return; drag = null; schedule(); }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
  let wt = 0; cv.addEventListener('wheel', e => { const l = capas()[sel]; if (!l || (l.seg || 0) !== seg) return; e.preventDefault(); fija(l); const f = Math.exp(-e.deltaY * 0.0012); if (l.t === 'txt') l.tam = Math.max(2, (+l.tam || 10) * f); else l.w = Math.max(2, (+l.w || 10) * f); draw(); controles(); clearTimeout(wt); wt = setTimeout(schedule, 250); }, { passive: false });
  const box = el('div', { class: 'lz' }, el('label', {}, p.label), segBar, el('div', { class: 'lz-wrap' }, cv), hint, ctl);
  lienzos.add(draw); requestAnimationFrame(draw); if (document.fonts) document.fonts.ready.then(draw);
  return box;
}

/* ---------- generación ---------- */
let timer = null, running = false, again = false;
function schedule() { clearTimeout(timer); timer = setTimeout(regenerate, 280); }
/* una generación a la vez; si cambias algo mientras calcula, al terminar se repite con lo último */
async function regenerate() {
  const m = state.model; if (!m) return;
  if (running) { again = true; return; }
  running = true; again = false; const my = ++state.gen;
  $('#busy').classList.remove('hidden'); hideErr();
  try {
    const res = await Engine.gen(m, vals(m));
    if (my === state.gen && state.model === m && !again) {
      const cols = state.colors[m.id] || (state.colors[m.id] = {});
      res.parts.forEach(p => { if (cols[p.name]) p.color = cols[p.name]; });
      const hayLuz = res.parts.some(p => p.mesh.luz); if (!hayLuz && state.encendida) { state.encendida = false; $('#btn-luz').classList.remove('on'); $('#viewer').classList.remove('noche'); }
      $('#btn-luz').classList.toggle('hidden', !hayLuz);
      state.result = res; showMeshes(res.parts); renderLayers(res.parts);
      const imp = $('#dl-impresora'); imp.classList.toggle('hidden', !res.placas); if (res.placas) { try { imp.querySelector('select').value = localStorage.getItem('t3d-impresora') || 'A1'; } catch (e) { } }
      const note = [m.note, res.note].filter(Boolean).join(' '); $('#m-note').textContent = note; $('#m-note').classList.toggle('hidden', !note);
      if (!res.parts.length) showErr('Con estos valores no sale ninguna pieza. Revisa el texto o la imagen.');
    }
  } catch (e) { console.error(e); if (state.model === m && !again) showErr('No se ha podido generar: ' + (e.message || e)); }
  finally { running = false; if (again) regenerate(); else $('#busy').classList.add('hidden'); }
}
function showErr(t) { $('#err').textContent = t; $('#err').classList.remove('hidden'); }
function hideErr() { $('#err').classList.add('hidden'); }
function renderLayers(parts) {
  const box = $('#layers'); box.innerHTML = ''; const cols = state.colors[state.model.id];
  parts.forEach((p, i) => { const c = el('input', { type: 'color', value: p.color }); c.addEventListener('input', () => { p.color = c.value; cols[p.name] = c.value; meshes[i] && meshes[i].material.color.set(c.value); });
    box.append(el('div', { class: 'layer' }, c, el('span', {}, p.name), el('small', {}, p.z1 !== undefined ? `${p.z0.toFixed(1)}–${p.z1.toFixed(1)} mm` : ''))); });
}
async function download() {
  const r = state.result, m = state.model; if (!r || !r.parts.length) return; const btn = $('#btn-dl'); btn.disabled = true; $('#dl-msg').textContent = 'Preparando archivos…';
  try {
    const v = vals(m); const tag = String(v.texto || v.nombre || v.usuario || v.letra || '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 24);
    const base = m.id + (tag ? '-' + tag : '');
    const readme = `${m.name}\nGenerado con Taller 3D.\n\n${base}.3mf: cada capa es una pieza con su color (asígnale filamento en el laminador).\n${base}.stl: {STL}\n\nPiezas:\n` + r.parts.map(p => `- ${p.name}${p.z1 !== undefined ? ` (z ${p.z0}–${p.z1} mm)` : ''}`).join('\n') + '\n';
    const impresora = $('#dl-impresora select').value; try { localStorage.setItem('t3d-impresora', impresora); } catch (e) { }
    const readme2 = r.placas ? readme.replace('cada capa es una pieza con su color (asígnale filamento en el laminador).', `proyecto de Bambu Studio (${impresora}) con cada pieza en su placa: ` + r.placas.map((p, i) => `${i + 1}) ${p.nombre}`).join(', ') + '.') : readme;
    const { blob, bambu } = await Engine.zip({ parts: partsColocadas(r.parts).map(p => ({ name: p.name, color: p.color, mesh: p.mesh })), title: m.name, base, readme: readme2, placas: r.placas, impresora });
    $('#dl-msg').textContent = await saveFile(base + '.zip', blob) + (bambu && bambu !== 'ok' ? ' Ojo: no se han podido bajar los ajustes de Bambu, así que el 3MF va sin placas (' + bambu + ').' : '');
  } catch (e) { console.error(e); $('#dl-msg').textContent = 'Error al crear los archivos: ' + (e.message || e); }
  btn.disabled = false;
}

/* ---------- visor three.js ---------- */
let renderer, scene, camera, controls, meshes = [], group, raf = 0, grid;
function initViewer() {
  if (renderer) return;
  const box = $('#viewer'); renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); box.append(renderer.domElement);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(35, 1, 1, 5000); camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.75)); const d1 = new THREE.DirectionalLight(0xffffff, 0.75); d1.position.set(80, -120, 200); scene.add(d1); const d2 = new THREE.DirectionalLight(0xffffff, 0.3); d2.position.set(-150, 100, 80); scene.add(d2); const d3 = new THREE.DirectionalLight(0xffffff, 0.55); d3.position.set(40, 60, -200); scene.add(d3);
  grid = new THREE.GridHelper(400, 40, 0xb8c2c8, 0xcfd6da); grid.rotation.x = Math.PI / 2; scene.add(grid);
  group = new THREE.Group(); scene.add(group);
  controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
  new ResizeObserver(resize).observe(box); resize();
  $('#btn-top').onclick = () => fit(true); $('#btn-iso').onclick = () => fit(false); $('#btn-atras').onclick = () => fit('atras');
  $('#btn-mover').onclick = () => setMover(!mover);
  $('#btn-luz').onclick = () => { state.encendida = !state.encendida; $('#btn-luz').classList.toggle('on', state.encendida); $('#viewer').classList.toggle('noche', state.encendida); grid.visible = !state.encendida; if (state.result) showMeshes(state.result.parts); };
  $('#btn-recolocar').onclick = () => { const k = state.model && state.model.id; if (k) delete state.offsets[k]; aplicarOffsets(); };
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', arrastreIni); cv.addEventListener('pointermove', arrastreMov); cv.addEventListener('pointerup', arrastreFin); cv.addEventListener('pointercancel', arrastreFin);
}
/* ---------- mover piezas sobre la placa ----------
   Las partes cuyas huellas se tocan forman una pieza (p. ej. una malla y su diseño) y se mueven juntas.
   El desplazamiento se guarda por modelo y se aplica al descargar. */
let mover = false, grupos = [], arr = null; const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
function setMover(on) { mover = on; $('#btn-mover').classList.toggle('on', on); controls.enableRotate = !on; renderer.domElement.style.cursor = on ? 'grab' : ''; }
const agrupar = parts => K.agrupar(parts);
const offs = () => { const k = state.model && state.model.id; if (!k) return []; const o = state.offsets[k]; return o && o.n === grupos.length ? o.v : []; };
function aplicarOffsets() {
  const v = offs(); grupos.forEach((g, gi) => { const d = v[gi] || [0, 0]; for (const i of g) if (meshes[i]) { meshes[i].position.x = d[0]; meshes[i].position.y = d[1]; } });
  $('#btn-recolocar').classList.toggle('hidden', !v.some(d => d && (d[0] || d[1]))); actualizaDims();
}
function puntoPlaca(e) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, camera); return ray.ray.intersectPlane(plano, new THREE.Vector3()); }
function arrastreIni(e) {
  if (!mover || e.button !== 0) return; const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, camera);
  const hit = ray.intersectObjects(meshes)[0]; if (!hit) return; const mi = meshes.indexOf(hit.object); const gi = grupos.findIndex(g => g.includes(mi)); const p = puntoPlaca(e); if (gi < 0 || !p) return;
  const k = state.model.id; if (!state.offsets[k] || state.offsets[k].n !== grupos.length) state.offsets[k] = { n: grupos.length, v: grupos.map(() => [0, 0]) };
  const d = state.offsets[k].v[gi]; arr = { gi, p0: p, d0: [d[0], d[1]], id: e.pointerId }; controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); renderer.domElement.style.cursor = 'grabbing';
}
function arrastreMov(e) {
  if (!arr) return; const p = puntoPlaca(e); if (!p) return; const d = state.offsets[state.model.id].v[arr.gi];
  d[0] = Math.round((arr.d0[0] + p.x - arr.p0.x) * 10) / 10; d[1] = Math.round((arr.d0[1] + p.y - arr.p0.y) * 10) / 10;
  for (const i of grupos[arr.gi]) { meshes[i].position.x = d[0]; meshes[i].position.y = d[1]; }
}
function arrastreFin() { if (!arr) return; try { renderer.domElement.releasePointerCapture(arr.id); } catch (er) { } arr = null; controls.enabled = true; renderer.domElement.style.cursor = mover ? 'grab' : ''; aplicarOffsets(); }
/* piezas con el desplazamiento aplicado (para descargar) */
function partsColocadas(parts) {
  const v = offs(); const de = new Array(parts.length).fill(null); grupos.forEach((g, gi) => { const d = v[gi]; if (d && (d[0] || d[1])) for (const i of g) de[i] = d; });
  return parts.map((p, i) => { const d = de[i]; if (!d) return p; const P = Float32Array.from(p.mesh.pos); for (let j = 0; j < P.length; j += 3) { P[j] += d[0]; P[j + 1] += d[1]; } return { ...p, mesh: { pos: P, idx: p.mesh.idx } }; });
}
function actualizaDims() {
  if (!group) return; const bb = new THREE.Box3().setFromObject(group); const s = bb.getSize(new THREE.Vector3()); const r = state.result;
  $('#dims').textContent = isFinite(s.x) && r ? `${s.x.toFixed(1)} × ${s.y.toFixed(1)} × ${s.z.toFixed(1)} mm · ${r.parts.reduce((a, p) => a + p.mesh.idx.length / 3, 0).toLocaleString('es-ES')} triángulos` : '—';
}
function resize() { if (!renderer) return; const b = $('#viewer'); const w = b.clientWidth, h = b.clientHeight || 1; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function loop() { raf = requestAnimationFrame(loop); controls.update(); grid.visible = !state.encendida && camera.position.z > 0; renderer.render(scene, camera); }
function stopViewer() { cancelAnimationFrame(raf); raf = 0; }
function showMeshes(parts) {
  for (const m of meshes) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } meshes = [];
  for (const p of parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.mesh.pos instanceof Float32Array ? p.mesh.pos : Float32Array.from(p.mesh.pos), 3)); g.setIndex(new THREE.BufferAttribute(p.mesh.idx instanceof Uint32Array ? p.mesh.idx : Uint32Array.from(p.mesh.idx), 1));
    /* encendida: cada vértice brilla según la luz que deja pasar su grosor (luz cálida) */
    const conLuz = !!(state.encendida && p.mesh.luz && p.mesh.luz.length * 3 === g.attributes.position.array.length);
    if (conLuz) { const b = p.mesh.luz, col = new Float32Array(b.length * 3); for (let i = 0; i < b.length; i++) { const v = 0.04 + 0.96 * b[i]; col[i * 3] = v; col[i * 3 + 1] = v * 0.82; col[i * 3 + 2] = v * 0.55; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals();
    let mat; if (conLuz) mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    else mat = new THREE.MeshStandardMaterial({ color: state.encendida ? new THREE.Color(p.color).multiplyScalar(0.25) : p.color, roughness: 0.62, metalness: 0.02, flatShading: false });
    const mesh = new THREE.Mesh(ng, mat); group.add(mesh); meshes.push(mesh); }
  grupos = agrupar(parts); aplicarOffsets();
  if (state.refit) { fit(false); state.refit = false; }
}
function fit(top) {
  const bb = new THREE.Box3().setFromObject(group); if (bb.isEmpty()) return; const c = bb.getCenter(new THREE.Vector3()); const s = bb.getSize(new THREE.Vector3()); const r = Math.max(s.x, s.y, s.z * 1.5, 20);
  const dist = r / Math.tan(camera.fov * Math.PI / 360) * 0.75;
  /* 'atras': desde abajo, como si se le diera la vuelta a la pieza (el texto de atrás se lee al derecho) */
  if (top === 'atras') camera.position.set(c.x, c.y + 0.001, c.z - dist); else if (top) camera.position.set(c.x, c.y - 0.001, c.z + dist); else camera.position.set(c.x + dist * 0.35, c.y - dist * 0.75, c.z + dist * 0.6);
  controls.target.copy(c); camera.near = dist / 100; camera.far = dist * 20; camera.updateProjectionMatrix(); controls.update();
}
function openModel(id) {
  const m = MODELS[id]; state.model = m; show('view-editor');
  const c = state.cat && state.cat.models.includes(id) ? state.cat : CATEGORIES.find(c => c.models.includes(id));
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: c.name, href: '#' + c.id }, { label: m.name }]);
  $('#m-title').textContent = m.name; $('#m-desc').textContent = m.desc; $('#dl-msg').textContent = ''; $('#m-fallo').href = '#mejoras-' + id;
  thumbQ = []; initViewer(); if (!raf) loop(); state.refit = true; resize(); buildForm(m); regenerate();
}

/* ---------- miniaturas (vista superior, baja resolución) ---------- */
const thumbCache = {}; let thumbQ = [], thumbBusy = false;
function queueThumbs(root) { thumbQ = [...root.querySelectorAll('[data-model]')]; if (!thumbBusy) nextThumb(); }
async function nextThumb() {
  const node = thumbQ.shift(); if (!node) { thumbBusy = false; return; } thumbBusy = true;
  const id = node.dataset.model;
  try { if (!thumbCache[id]) thumbCache[id] = await makeThumb(MODELS[id]); node.innerHTML = ''; const cv = el('canvas', { width: 240, height: 180 }); cv.getContext('2d').drawImage(thumbCache[id], 0, 0); node.append(cv); }
  catch (e) { console.warn('miniatura', id, e); node.textContent = '🧩'; }
  setTimeout(nextThumb, 10);
}
function makeThumb(m) { return Engine.thumb(m, defaults(m)); }

$('#btn-dl').addEventListener('click', download);

/* ---------- guardar y abrir el diseño ----------
   Un archivo .t3d.json con el modelo, todos los valores (capas, textos, ajustes) y los colores; las imágenes van dentro. */
const esImg = x => x && typeof x === 'object' && ((typeof HTMLImageElement !== 'undefined' && x instanceof HTMLImageElement) || (typeof HTMLCanvasElement !== 'undefined' && x instanceof HTMLCanvasElement) || (typeof ImageBitmap !== 'undefined' && x instanceof ImageBitmap));
function imgDato(im) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0);
  return w * h > 1500000 ? c.toDataURL('image/jpeg', 0.95) : c.toDataURL('image/png'); }
function aGuardar(x) { if (esImg(x)) return { __img: imgDato(x) }; if (Array.isArray(x)) return x.map(aGuardar); if (x && typeof x === 'object') { const o = {}; for (const k in x) o[k] = aGuardar(x[k]); return o; } return x; }
async function deGuardado(x) { if (Array.isArray(x)) return Promise.all(x.map(deGuardado));
  if (x && typeof x === 'object') { if (typeof x.__img === 'string') return new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error('una imagen del archivo está dañada')); im.src = x.__img; });
    const o = {}; for (const k in x) o[k] = await deGuardado(x[k]); return o; } return x; }
async function guardarDiseno() {
  const m = state.model; if (!m) return; const v = vals(m);
  const datos = { app: 'Taller 3D', version: 1, modelo: m.id, nombre: m.name, fecha: new Date().toISOString(), valores: aGuardar(v), colores: state.colors[m.id] || {} };
  const tag = String(v.texto || v.nombre || v.usuario || v.letra || '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 24);
  $('#dl-msg').textContent = await saveFile(m.id + (tag ? '-' + tag : '') + '.t3d.json', new Blob([JSON.stringify(datos)], { type: 'application/json' })) + ' Ábrelo otro día con «Abrir diseño».';
}
async function abrirDiseno(file) {
  try { const d = JSON.parse(await file.text()); const m = MODELS[d && d.modelo];
    if (!d || d.app !== 'Taller 3D' || !m) throw new Error('no es un diseño de Taller 3D');
    const v = await deGuardado(d.valores || {}); const base = defaults(m); for (const p of m.params) if (p.k in v) base[p.k] = v[p.k];
    state.values[m.id] = base; state.colors[m.id] = d.colores || {}; delete state.offsets[m.id];
    if (location.hash === '#m-' + m.id) openModel(m.id); else location.hash = '#m-' + m.id;
    $('#dl-msg').textContent = 'Diseño abierto: ' + m.name + '.';
  } catch (e) { console.error(e); showErr('No se ha podido abrir el diseño: ' + (e.message || e)); }
}
$('#btn-guardar').addEventListener('click', guardarDiseno);
$('#inp-abrir').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) abrirDiseno(f); });
window.T3DUI = { el, page, crumbs };
renderCats(); window.addEventListener('hashchange', route); route();
window.__T3D = { Engine, MODELS, defaults, makeThumb, vals };
})();
