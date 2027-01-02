/* Taller 3D — interfaz y visor */
'use strict';
(() => {
const { MODELS, CATEGORIES } = CAT;
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const c of kids) e.append(c); return e; };
const demoCache = {}; const demo = k => demoCache[k] || (demoCache[k] = K.demoImage(k));
const state = { values: {}, colors: {}, offsets: {}, cat: null, model: null, result: null, gen: 0, montada: true };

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
    if (p.type === 'lienzo' || p.type === 'mano') o[p.k] = await Promise.all((v[p.k] || []).map(async l => l.img ? { ...l, img: await bmp(l.img) } : { ...l })); } return o; }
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
  if (h.startsWith('ver-')) return abreEnlace(h.slice(4));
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
  queueThumbs(g); galeria(c);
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
/* modelos de un mismo grupo (p. ej. San Valentín): lo que cambias en uno (nombres, estilo, colores…) pasa a los demás al abrirlos */
const compartido = {};
function apuntaGrupo(m, ks) { if (!m.grupo) return; const g = compartido[m.grupo] || (compartido[m.grupo] = {}), v = vals(m); for (const k of ks) if (m.comunes.includes(k) && k in v) g[k] = v[k]; }
function traeGrupo(m) { const g = m.grupo && compartido[m.grupo]; if (!g) return; const v = vals(m); let cambia = false; for (const p of m.params) if (p.k in g && m.comunes.includes(p.k) && v[p.k] !== g[p.k] && !(p.opts && !(g[p.k] in p.opts))) { if (p.k === 'paleta') cambia = true; v[p.k] = g[p.k]; } if (cambia) delete state.colors[m.id]; }
function numVal(p, v) { return p.type === 'num' ? +v : p.type === 'sel' && typeof p.def === 'number' ? +v : v; }
const EMOJIS = ['❤️', '⭐', '🌸', '🐾', '🐶', '🐱', '🦜', '🐰', '🦄', '🦋', '🌈', '☀️', '🌙', '🍀', '🎄', '🎅', '⛄', '🎁', '🎂', '👑', '⚽', '🏀', '🎵', '💎'];
function buildForm(m) {
  const f = $('#params'); f.innerHTML = ''; lienzos.clear(); const v = vals(m);
  for (const p of m.params) {
    const box = el('div', { class: 'f' + (p.type === 'chk' ? ' chk' : ''), 'data-k': p.k });
    /* alCambiar: el parámetro puede cambiar otros (p. ej. un ajuste rellena tres campos); devuelve sus claves para actualizar los controles */
    const set = (x) => { const antes = v[p.k]; v[p.k] = numVal(p, x); const ks = p.alCambiar ? p.alCambiar(v, antes) || [] : []; for (const k of ks) { if (k === '*colores') delete state.colors[m.id]; else syncField(m, k); } apuntaGrupo(m, [p.k, ...ks]); refreshVisibility(m); refreshLienzos(); schedule(); };
    if (p.type === 'text') { const i = el('input', { type: 'text', value: v[p.k] ?? '' }); i.addEventListener('input', () => set(i.value)); if (/^detras/.test(p.k)) i.addEventListener('focus', () => fit('atras')); box.append(el('label', {}, p.label), i);
      /* campos de icono/emoji: botonera con emojis para elegir sin teclado (en el campo de icono sustituye; en un texto se inserta donde está el cursor) */
      if (/icono|emoji/i.test(p.label + ' ' + p.k)) { const solo = p.k === 'icono', lista = p.k === 'iconos'; const bar = el('div', { class: 'emojis' });
        for (const e of EMOJIS) { const b = el('button', { type: 'button', title: 'Usar ' + e }, e);
          b.addEventListener('click', () => { if (solo) i.value = e; else if (lista) i.value = (i.value.trim() ? i.value.trim().replace(/,\s*$/, '') + ', ' : '') + e;
            else { const a0 = i.selectionStart ?? i.value.length, a1 = i.selectionEnd ?? a0; i.value = i.value.slice(0, a0) + e + i.value.slice(a1); }
            set(i.value); i.focus(); }); bar.append(b); }
        box.append(bar, el('small', { class: 'pista' }, 'También puedes escribir cualquier emoji: Windows + . (punto) en Windows, Ctrl + Cmd + Espacio en Mac.')); } }
    else if (p.type === 'fecha') { const i = el('input', { type: 'date', value: v[p.k] ?? '' }); i.addEventListener('change', () => { if (i.value) set(i.value); }); box.append(el('label', {}, p.label), i); }
    else if (p.type === 'area') { const i = el('textarea', {}); i.value = v[p.k] ?? ''; i.addEventListener('input', () => set(i.value)); box.append(el('label', {}, p.label), i); }
    else if (p.mini) box.append(...elector(m, p, v, set));
    else if (p.type === 'font') { const s = el('select', {}); for (const fo of K.FONTS) { const o = el('option', { value: fo.id }, fo.name); o.style.fontFamily = `"${fo.fam}"`; s.append(o); } s.value = v[p.k]; s.addEventListener('change', () => set(s.value)); box.append(el('label', {}, p.label), s); }
    else if (p.type === 'sel') { const s = el('select', {}); for (const [k, l] of Object.entries(p.opts)) s.append(el('option', { value: k }, l)); s.value = String(v[p.k]); s.addEventListener('change', () => set(s.value)); box.append(el('label', {}, p.label), s); }
    else if (p.type === 'chk') { const i = el('input', { type: 'checkbox' }); i.checked = !!v[p.k]; i.addEventListener('change', () => set(i.checked)); box.append(el('label', {}, i, p.label)); }
    else if (p.type === 'num') {
      const r = el('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: v[p.k] }); const n = el('input', { type: 'number', min: p.min, max: p.max, step: p.step, value: v[p.k] });
      r.addEventListener('input', () => { n.value = r.value; set(r.value); }); n.addEventListener('change', () => { const x = Math.min(p.max, Math.max(p.min, +n.value || p.def)); n.value = x; r.value = x; set(x); });
      box.append(el('label', {}, p.label, el('em', {}, p.unit ?? 'mm')), el('div', { class: 'row' }, r, n));
    }
    else if (p.type === 'lienzo') box.append(lienzoEditor(m, p, v));
    else if (p.type === 'sitio') box.append(sitioEditor(m, p, v));
    else if (p.type === 'mano') box.append(manoEditor(m, p, v));
    else if (p.type === 'img') {
      const cv = el('canvas', { width: 108, height: 108 }); const draw = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, 108, 108); const im = v[p.k]; const s = Math.min(108 / im.width, 108 / im.height); c.drawImage(im, (108 - im.width * s) / 2, (108 - im.height * s) / 2, im.width * s, im.height * s); }; draw();
      const inp = el('input', { type: 'file', accept: 'image/*' });
      inp.addEventListener('change', () => { const file = inp.files[0]; if (!file) return; const im = new Image(); im.onload = () => { v[p.k] = im; apuntaGrupo(m, [p.k]); draw(); schedule(); }; im.onerror = () => showErr('No se ha podido leer esa imagen.'); im.src = URL.createObjectURL(file); });
      const reset = el('button', { type: 'button', class: 'ghost' }, 'Ejemplo'); reset.addEventListener('click', () => { v[p.k] = demo(p.demo); draw(); schedule(); });
      box.append(el('label', {}, p.label, el('em', {}, p.hint || 'PNG transparente o dibujo negro')), el('div', { class: 'img' }, cv, el('label', { class: 'btn' }, 'Subir imagen', inp), reset));
    }
    const qm = m.params.find(q => q.type === 'sel' && q.opts.mano && q.opts.imagen && m.params.some(z => z.type === 'mano')); if (qm && (p === qm || p.type === 'img')) { const b = el('button', { type: 'button', class: 'ghost encima' }, p === qm ? '🖌️ Pintar encima' : '🖌️ Pintar encima de mi imagen'), ve = () => b.classList.toggle('hidden', p === qm && !['dibujo', 'forma', 'texto'].includes(v[qm.k]) || p === qm && qm.k !== 'modo' && v[qm.k] !== 'dibujo'); b.addEventListener('click', () => pintaEncima(m, qm)); ve(); lienzos.add(ve); box.append(b); }
    if (p.pista) box.append(el('small', { class: 'pista' }, p.pista));
    f.append(box);
  }
  refreshVisibility(m); pintaMedidas(m); histo(m); apunta(m);
}
/* elegir con dibujos: una rejilla de botones en vez de una lista. Las miniaturas se pintan poco a poco y se guardan */
const miniCache = new Map(), miniAbiertas = new Set(); let miniCola = [], miniTimer = 0;
function pintaMinis() { miniTimer = 0; const t0 = performance.now(); while (miniCola.length && performance.now() - t0 < 24) { const f = miniCola.shift(); try { f(); } catch (e) { console.warn('miniatura', e); } } if (miniCola.length) miniTimer = setTimeout(pintaMinis, 16); }
function marcaMini(b, x) { const g = b.querySelector('.mini'); if (!g) return; let nom = ''; g.querySelectorAll('button').forEach(q => { const on = q.dataset.v === String(x); q.classList.toggle('on', on); q.setAttribute('aria-pressed', on); if (on) nom = q.title; }); const e = b.querySelector('label em'); if (e) e.textContent = nom; const pi = b.querySelector('.mini-p'); if (pi) { pi.textContent = pi.textos[x] || ''; pi.classList.toggle('hidden', !pi.textContent); } enfoca(g); }
function elector(m, p, v, set) {
  const ops = p.type === 'font' ? K.FONTS.map(f => [f.id, f.name]) : Object.entries(p.opts), g = el('div', { class: 'mini m-' + p.mini, role: 'group', 'aria-label': p.label }), id = (m.grupo || m.id) + '|' + p.k; let grupo = '';
  for (const [k, nom] of ops) { if (p.grupos && p.grupos[k] !== grupo) { grupo = p.grupos[k]; g.append(el('div', { class: 'mini-g' }, grupo)); }
    const b = el('button', { type: 'button', title: nom, 'data-v': k }); b.addEventListener('click', () => { set(k); marcaMini(b.closest('.f'), k); });
    if (p.mini === 'fuente') { const f = K.FONTS.find(q => q.id === k), s = el('span', {}, String((p.muestra && v[p.muestra]) || p.prueba).slice(0, 12)); s.style.fontFamily = `"${f.fam}"`; s.style.fontWeight = f.w; b.append(s); }
    else if (k === 'no') b.append(el('span', { class: 'mini-t' }, nom)); else if (k === 'propio') b.append(el('span', { class: 'mini-t' }, '⬆ Tu logo'));
    else { const im = el('img', { alt: nom }); b.append(im); const cl = [p.mini, k, p.mini === 'estilo' ? v.nombre1 + '&' + v.nombre2 : p.mini === 'bebe' ? m.params.filter(q => q.type === 'text').map(q => v[q.k]).join('|') + v.iconos : /aleta$/.test(p.mini) && k === 'estilo' ? v.estilo : ''].join('|'); if (miniCache.has(cl)) im.src = miniCache.get(cl); else miniCola.push(() => { if (!im.isConnected) return; const u = CAT.mini(p.mini, k, v).toDataURL(); miniCache.set(cl, u); im.src = u; }); }
    if (k !== 'no' && (/^(estilo|borde|forma|bebe|donde|modo|ventana|regAnilla|recPeana|recAdorno|recTrazo|ado(Plantilla|Base|Acabado|Soporte))$|aleta$/.test(p.mini))) b.append(el('small', {}, nom)); g.append(b); }
  const lab = el('label', {}, p.label, el('em', {})), out = [lab, g]; if (ops.length > 9 || p.mini === 'estilo') { const mas = el('button', { type: 'button', class: 'ghost mini-mas' }), pon = () => { const ab = miniAbiertas.has(id); g.classList.toggle('plegado', !ab); enfoca(g); mas.textContent = ab ? 'Ver menos' : `Ver los ${ops.length}`; }; mas.addEventListener('click', () => { miniAbiertas.has(id) ? miniAbiertas.delete(id) : miniAbiertas.add(id); pon(); }); pon(); out.push(mas); }
  if (p.pistas) { const pi = el('small', { class: 'pista mini-p hidden' }); pi.textos = p.pistas; out.push(pi); }
  setTimeout(() => marcaMini(g.closest('.f') || g, v[p.k])); if (!miniTimer) { const fs = ['dmserif', 'fredoka', 'pacifico', ...(/^(estilo|bebe|adoPlantilla)$/.test(p.mini) ? Object.keys(p.opts).flatMap(k => CAT.fuentesMini(k, p.mini)) : [])]; miniTimer = 1; Promise.all([...new Set(fs)].map(f => K.loadFont(K.font(f)))).then(pintaMinis, pintaMinis); }
  return out;
}
function enfoca(g) { const on = g.querySelector('button.on'); if (on && g.classList.contains('plegado')) g.scrollTop = Math.max(0, on.offsetTop - g.offsetTop - 4); }
function syncField(m, k) { const p = m.params.find(q => q.k === k), b = $('#params').querySelector(`[data-k="${k}"]`); if (!p || !b) return; const x = vals(m)[k]; if (/aleta$/.test(p.mini)) { const im = b.querySelector('button[data-v="estilo"] img'); if (im) im.src = CAT.mini(p.mini, 'estilo', vals(m)).toDataURL(); }
  b.querySelectorAll('select, input[type=range], input[type=number], input[type=text]').forEach(i => { i.value = String(x); }); b.querySelectorAll('textarea, input[type=date]').forEach(i => { i.value = String(x ?? ''); }); b.querySelectorAll('input[type=checkbox]').forEach(i => { i.checked = !!x; }); marcaMini(b, x); }
const lienzos = new Set(); function refreshLienzos() { for (const f of lienzos) f(); }
function refreshVisibility(m) { const v = vals(m); for (const p of m.params) { if (!p.show) continue; const b = $('#params').querySelector(`[data-k="${p.k}"]`); if (b) b.classList.toggle('hidden', !p.show(v)); } }

/* ---------- editor del lienzo (lámpara de litofanía): capas de imagen y texto por parte ----------
   Arrastrar mueve la capa, la rueda la amplía, y los controles de abajo giran, ordenan y borran.
   Las posiciones van en mm desde el centro de la parte, así no cambian al tocar el alto o el ancho. */
/* dibujos propios en una caja de 100 × 100 */
const DIBUJOS = {
  d_calabaza: ['Calabaza', x => { x.ellipse(30, 60, 24, 32, 0, 0, 7); x.closePath(); x.moveTo(94, 60); x.ellipse(70, 60, 24, 32, 0, 0, 7); x.closePath(); x.rect(46, 8, 9, 18); }],
  d_fantasma: ['Fantasma', x => { x.moveTo(15, 95); x.lineTo(15, 45); x.arc(50, 45, 35, Math.PI, 0); x.lineTo(85, 95); x.lineTo(73, 82); x.lineTo(61, 95); x.lineTo(50, 82); x.lineTo(39, 95); x.lineTo(27, 82); x.closePath(); x.moveTo(44, 44); x.arc(38, 44, 6, 0, 7); x.moveTo(68, 44); x.arc(62, 44, 6, 0, 7); }],
  d_luna: ['Luna', x => { x.arc(50, 50, 45, 0.9, 5.4); x.quadraticCurveTo(30, 50, 78, 85.3); x.closePath(); }],
  d_murcielago: ['Murciélago', x => { x.moveTo(50, 78); for (const [a, b, c, d] of [[42, 62, 30, 66], [18, 56, 0, 60], [2, 30, 22, 22], [26, 40, 41, 40], [42, 30, 41, 20], [46, 26, 50, 27], [54, 26, 59, 20], [58, 30, 59, 40], [74, 40, 78, 22], [98, 30, 100, 60], [82, 56, 70, 66], [58, 62, 50, 78]]) x.quadraticCurveTo(a, b, c, d); x.closePath(); }],
  d_tarta: ['Tarta', x => { x.rect(10, 62, 80, 30); x.rect(22, 38, 56, 21); for (const c of [34, 50, 66]) { x.rect(c - 2.5, 20, 5, 16); x.moveTo(c + 3.5, 12); x.ellipse(c, 12, 3.5, 6, 0, 0, 7); } }],
  d_globos: ['Globos', x => { for (const [a, b, r] of [[28, 30, 18], [72, 26, 18], [50, 48, 17]]) { x.moveTo(a + r, b); x.ellipse(a, b, r, r * 1.2, 0, 0, 7); x.closePath(); x.moveTo(a - 1, b + r * 1.2); x.lineTo(49, 97); x.lineTo(51, 97); x.lineTo(a + 1, b + r * 1.2); x.closePath(); } }],
  d_regalo: ['Regalo', x => { x.rect(8, 32, 37, 14); x.rect(55, 32, 37, 14); x.rect(13, 50, 32, 44); x.rect(55, 50, 32, 44); x.moveTo(49, 29); x.bezierCurveTo(10, 28, 22, 0, 49, 29); x.closePath(); x.moveTo(51, 29); x.bezierCurveTo(90, 28, 78, 0, 51, 29); x.closePath(); }],
  d_brindis: ['Copa', x => { x.moveTo(30, 6); x.lineTo(70, 6); x.bezierCurveTo(74, 45, 62, 55, 53, 57); x.lineTo(53, 86); x.lineTo(70, 94); x.lineTo(30, 94); x.lineTo(47, 86); x.lineTo(47, 57); x.bezierCurveTo(38, 55, 26, 45, 30, 6); x.closePath(); }],
  d_anillos: ['Anillos', x => { for (const [a, b] of [[34, 60], [66, 60]]) for (const r of [30, 23]) { x.moveTo(a + r, b); x.arc(a, b, r, 0, 7); x.closePath(); } x.moveTo(34, 29); x.lineTo(24, 15); x.lineTo(29, 8); x.lineTo(39, 8); x.lineTo(44, 15); x.closePath(); }],
  d_biberon: ['Biberón', x => { x.roundRect ? x.roundRect(28, 38, 44, 58, 10) : x.rect(28, 38, 44, 58); x.rect(25, 26, 50, 9); x.moveTo(36, 23); x.quadraticCurveTo(44, 18, 44, 8); x.arc(50, 8, 6, Math.PI, 0); x.quadraticCurveTo(56, 18, 64, 23); x.closePath(); }],
  d_birrete: ['Birrete', x => { x.moveTo(50, 18); x.lineTo(98, 40); x.lineTo(50, 62); x.lineTo(2, 40); x.closePath(); x.moveTo(24, 54); x.lineTo(50, 66); x.lineTo(76, 54); x.lineTo(76, 74); x.quadraticCurveTo(50, 90, 24, 74); x.closePath(); x.rect(88, 48, 4, 30); }],
  d_huevo: ['Huevo de Pascua', x => { x.moveTo(50, 3); x.bezierCurveTo(78, 3, 92, 90, 50, 97); x.bezierCurveTo(8, 90, 22, 3, 50, 3); x.closePath(); x.rect(18, 42, 64, 5); x.rect(16, 64, 68, 5); }],
  d_vela: ['Vela', x => { x.rect(34, 42, 32, 52); x.rect(48.5, 32, 3, 8); x.moveTo(50, 4); x.bezierCurveTo(66, 22, 58, 32, 50, 32); x.bezierCurveTo(42, 32, 34, 22, 50, 4); x.closePath(); }] };
const TEMAS = { 'Navidad': ['arbol', 'bola', 'campana', 'copo', 'galleta', 'lazo', 'd_regalo', 'd_vela', 'estrella'], 'Halloween': ['d_calabaza', 'd_fantasma', 'd_murcielago', 'd_luna'], 'Pascua': ['d_huevo', 'conejo', 'zanahoria', 'flor'], 'Cumpleaños y fiestas': ['d_tarta', 'd_globos', 'd_regalo', 'd_brindis', 'estrella', 'lazo'], 'Amor y boda': ['corazon', 'd_anillos', 'd_brindis', 'flor', 'casa'], 'Bebé': ['d_biberon', 'd_luna', 'conejo', 'estrella', 'nube'], 'Graduación': ['d_birrete', 'estrella', 'd_brindis'], 'En memoria': ['d_vela', 'nube', 'lazo_rosa', 'corazon'], 'Mascotas': ['huella', 'hueso', 'pez', 'loro', 'conejo'], 'Patrones de 360°': 'patrones', 'Todos': null };
const PATRONES = { corazon: 'Corazones', estrella: 'Estrellas', copo: 'Copos', arbol: 'Árboles', flor: 'Flores', huella: 'Huellas', d_calabaza: 'Calabazas', rayas: 'Rayas', aros: 'Aros', puntos: 'Puntos', rombos: 'Rombos', ondas: 'Ondas', zigzag: 'Zigzag' };
const OCASIONES = { 'Navidad': 'Feliz Navidad', 'Año Nuevo': 'Feliz Año Nuevo', 'Reyes': 'Felices Reyes', 'Cumpleaños': 'Feliz cumpleaños', 'Aniversario': 'Feliz aniversario', 'San Valentín': 'Te quiero', 'Boda': 'Nuestra boda', 'Bebé': 'Bienvenido, bebé', 'Comunión': 'Mi primera comunión', 'Graduación': '¡Lo conseguiste!', 'Jubilación': 'Feliz jubilación', 'Pascua': 'Felices Pascuas', 'Día de la madre': 'Feliz día, mamá', 'Día del padre': 'Feliz día, papá', 'Halloween': 'Feliz Halloween', 'En memoria': 'Siempre con nosotros', 'Amistad': 'Amigos para siempre' };
/* parte, capa y paneles abiertos: se conservan al deshacer, que vuelve a crear el formulario */
let seg = 0, sel = 0, bibAbierta = false, bibRelleno = true, bibTema = 'Navidad', colAbierto = false, ocasion = 'Cumpleaños', exAbierto = false, ajAbierto = false, propor = true;
function lienzoEditor(m, p, v) {
  const L = CAT.LITO; let cajas = [], drag = null;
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
    if (seg === TAPA || d0.redonda) { const r = cv.width / 2; x.save(); x.fillStyle = 'rgba(40,40,60,.55)'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.arc(r, r, r, 0, 2 * Math.PI, true); x.fill('evenodd'); x.restore(); }
    if (l && (l.seg || 0) === seg) { const c = cajas.find(c => c.i === sel); if (c) { const lx = l.auto ? 0 : +l.cx || 0, ly = l.auto ? 0 : +l.cy || 0;
      x.save(); x.translate((d.w / 2 + lx) * k, (d.h / 2 + ly) * k); x.rotate((+l.rot || 0) * Math.PI / 180); x.strokeStyle = '#1f7a6d'; x.lineWidth = 2 * dpr; x.setLineDash([6 * dpr, 4 * dpr]); x.strokeRect(-c.w / 2 * k, -c.h / 2 * k, c.w * k, c.h * k); x.restore(); } }
    segBar.innerHTML = ''; const tabs = []; if (d0.n > 1) for (let i = 0; i < d0.n; i++) tabs.push([i, d0.nombre + ' ' + (i + 1)]); else tabs.push([0, 'Alrededor']); if (d0.tapa) tabs.push([TAPA, 'Tapa']);
    if (tabs.length > 1) for (const [i, t] of tabs) { const b = el('button', { type: 'button', class: 'chip' + (i === seg ? ' on' : '') }, t); b.addEventListener('click', () => { seg = i; sel = capas().findIndex(c => (c.seg || 0) === i); draw(); }); segBar.append(b); }
    controles();
  }
  function controles() {
    ctl.innerHTML = ''; const l = capas()[sel]; const d = dims();
    const add = el('div', { class: 'btnrow lz-add' }, el('label', { class: 'chip' }, '+ Imagen', inpImg), (() => { const b = el('button', { type: 'button', class: 'chip' }, '+ Texto'); b.addEventListener('click', () => { capas().push({ t: 'txt', seg, texto: 'Texto', fuente: 'fredoka', tam: Math.round(d.h / 10), cx: 0, cy: Math.round(d.h * 0.3), rot: 0 }); sel = capas().length - 1; changed(); }); return b; })());
    const b0 = (t, fn, title) => { const b = el('button', { type: 'button', class: 'chip', title: title || t }, t); b.addEventListener('click', fn); return b; };
    add.append(b0('+ Hueco', hueco, 'Un recuadro para poner la foto más tarde'), b0('PNG', exportaPng, 'Guarda este dibujo como imagen PNG'));
    const bib = el('details', { class: 'lz-bib' }, el('summary', {}, '+ Dibujo de la biblioteca')); bib.open = bibAbierta; let relleno = bibRelleno;
    const pon = () => { bib.querySelectorAll('div').forEach(n => n.remove()); const g = el('div', { class: 'lz-dibujos' }); const nom = k => DIBUJOS[k] ? DIBUJOS[k][0] : K.SHAPES[k]; if (TEMAS[bibTema] === 'patrones') { for (const [k, n] of Object.entries(PATRONES)) { const b = el('button', { type: 'button', class: 'ghost' }, n); b.addEventListener('click', () => patron(k)); g.append(b); } g.classList.add('lz-pats'); } else for (const [k, n] of (TEMAS[bibTema] || [...Object.keys(K.SHAPES), ...Object.keys(DIBUJOS)]).map(k => [k, nom(k)])) { const b = el('button', { type: 'button', title: n }); const c = dibujo(k, 72, relleno); b.append(c); b.addEventListener('click', () => { const d = dims(); mete({ t: 'img', nombre: n, img: dibujo(k, 900, relleno), auto: false, w: Math.min(d.w, d.h) * 0.4 }); }); g.append(b); }
      const t = el('button', { type: 'button', class: 'ghost' }, relleno ? 'Ver solo el contorno' : 'Ver rellenos'); t.addEventListener('click', () => { relleno = bibRelleno = !relleno; pon(); }); const tm = el('select', {}); for (const n of Object.keys(TEMAS)) tm.append(el('option', { value: n }, n)); tm.value = bibTema; tm.addEventListener('change', () => { bibTema = tm.value; pon(); }); bib.append(el('div', { class: 'btnrow' }, tm, t), g); };
    bib.addEventListener('toggle', () => { bibAbierta = bib.open; if (bib.open && !bib.querySelector('.lz-dibujos')) pon(); }); if (bib.open) pon();
    ctl.append(add, bib, panelCollage(), listaCapas());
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
      const lado = (txt, i, fin) => fila(txt, rango(0, 45, 1, Math.round((fin ? 1 - L.recorte(l)[i] : L.recorte(l)[i]) * 100), x => { const r = r0(); r[i] = fin ? 1 - x / 100 : x / 100; }));
      rc.append(lado('Izquierda', 0, false), lado('Derecha', 2, true), lado('Arriba', 1, false), lado('Abajo', 3, true), (() => { const b = el('button', { type: 'button', class: 'ghost' }, 'Quitar recorte'); b.addEventListener('click', () => { delete l.recorte; changed(); controles(); }); return b; })());
      if (l.recorte && L.recorte(l).some((q, i) => Math.abs(q - (i > 1 ? 1 : 0)) > 0.005)) rc.open = true; ctl.append(rc);
    }
    ctl.append(fila('Giro', rango(-180, 180, 1, +l.rot || 0, x => { fija(l); l.rot = x; })));
    if (l.hueco) ctl.append(el('small', { class: 'pista' }, 'Este hueco no se imprime. Pulsa «Cambiar imagen» para poner la foto.'));
    const cj = cajas.find(c => c.i === sel);
    if (cj) { const ex = el('details', { class: 'lz-rec' }, el('summary', {}, 'Posición y tamaño exactos')); ex.open = exAbierto; ex.addEventListener('toggle', () => { exAbierto = ex.open; });
      const nu = (t, val, fn) => { const i = el('input', { type: 'number', step: 0.5, value: Math.round(val * 10) / 10 }); i.addEventListener('change', () => { const x = +i.value; if (!isFinite(x)) return; fija(l); fn(x); changed(); }); return el('label', {}, t, i); };
      const g = el('div', { class: 'lz-num' }, nu('Izq./dcha. (mm)', l.auto ? 0 : +l.cx || 0, x => { l.cx = x; }), nu('Arriba/abajo (mm)', l.auto ? 0 : +l.cy || 0, x => { l.cy = x; }));
      if (l.t === 'img') { g.append(nu('Ancho (mm)', cj.w, x => { if (x < 1) return; if (!propor) l.estira = (+l.estira || 1) * l.w / x; l.w = x; }), nu('Alto (mm)', cj.h, x => { if (x < 1) return; const h0 = l.w * L.imgTam(l)[1] / L.imgTam(l)[0] * (+l.estira || 1); if (propor) l.w *= x / h0; else l.estira = (+l.estira || 1) * x / h0; }));
        const ck = el('input', { type: 'checkbox' }); ck.checked = propor; ck.addEventListener('change', () => { propor = ck.checked; if (propor && l.estira) { delete l.estira; changed(); } }); ex.append(g, el('label', { class: 'lz-ck' }, ck, 'Mantener la proporción')); } else ex.append(g);
      ctl.append(ex); }
    const aj = el('details', { class: 'lz-rec' }, el('summary', {}, 'Ajustes de esta capa')); aj.open = ajAbierto; aj.addEventListener('toggle', () => { ajAbierto = aj.open; });
    if (l.t === 'img') aj.append(fila('Brillo', rango(-100, 100, 1, +l.brillo || 0, x => { l.brillo = x; })), fila('Contraste', rango(-100, 100, 1, +l.contraste || 0, x => { l.contraste = x; })), fila('Desenfoque', rango(0, 5, 0.1, +l.desenfoque || 0, x => { l.desenfoque = x; })));
    aj.append(fila('Opacidad', rango(0, 100, 1, l.opac == null ? 100 : +l.opac, x => { l.opac = x; })), (() => { const b = el('button', { type: 'button', class: 'ghost' }, 'Quitar ajustes'); b.addEventListener('click', () => { for (const k of ['brillo', 'contraste', 'desenfoque', 'opac']) delete l[k]; changed(); }); return b; })()); ctl.append(aj);
    const al = el('div', { class: 'lz-alin' }); for (const [ay, ny] of [[-1, 'arriba'], [0, 'en medio'], [1, 'abajo']]) for (const [ax, nx] of [[-1, 'a la izquierda'], [0, 'en el centro'], [1, 'a la derecha']]) { const b = el('button', { type: 'button', title: 'Alinear ' + ny + ' ' + nx, 'aria-label': 'Alinear ' + ny + ' ' + nx }, ['↖↑↗', '←•→', '↙↓↘'][ay + 1][ax + 1]); b.addEventListener('click', () => alinea(ax, ay)); al.append(b); }
    ctl.append(fila('Alinear', al));
    const bt = (txt, fn, title) => { const b = el('button', { type: 'button', class: 'ghost', title: title || txt }, txt); b.addEventListener('click', () => { fn(); changed(); }); return b; };
    ctl.append(el('div', { class: 'btnrow lz-acc' },
      bt('Restablecer posición', () => { if (l.t === 'img') { l.auto = true; delete l.w; l.cx = 0; l.cy = 0; l.rot = 0; } else { l.cx = 0; l.cy = 0; l.rot = 0; } }),
      bt('↑', () => { const a = capas(); if (sel < a.length - 1) { [a[sel], a[sel + 1]] = [a[sel + 1], a[sel]]; sel++; } }, 'Poner delante'),
      bt('↓', () => { const a = capas(); if (sel > 0) { [a[sel], a[sel - 1]] = [a[sel - 1], a[sel]]; sel--; } }, 'Poner detrás'),
      bt('Borrar', () => { capas().splice(sel, 1); sel = capas().findIndex(c => (c.seg || 0) === seg); })));
  }
  leeImg(inpImg, im => { const d = dims(); const w = Math.min(d.w / im.width, d.h / im.height) * im.width * 0.8; capas().push({ t: 'img', seg, img: im, auto: false, w, cx: 0, cy: 0, rot: 0 }); sel = capas().length - 1; changed(); });
  leeImg(inpCambia, im => { const l = capas()[sel]; if (l && l.t === 'img') { ponFoto(l, im); changed(); } });
  /* en un hueco, la foto se recorta por el centro para llenar el recuadro sin deformarse */
  function ponFoto(l, im) { if (l.hueco) { const q = l.img.width / l.img.height, r = im.width / im.height; l.recorte = r > q ? [(1 - q / r) / 2, 0, (1 + q / r) / 2, 1] : [0, (1 - r / q) / 2, 1, (1 + r / q) / 2]; delete l.hueco; } l.img = im; }
  function mete(l) { capas().push({ seg, cx: 0, cy: 0, rot: 0, ...l }); sel = capas().length - 1; changed(); }
  /* biblioteca: dibujos propios de Taller 3D (las siluetas de la web) */
  function dibujo(k, px, relleno) { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), m = px * 0.88; x.fillStyle = x.strokeStyle = '#111'; x.lineJoin = 'round'; x.beginPath(); if (DIBUJOS[k]) { x.translate(px * 0.06, px * 0.06); x.scale(px * 0.0088, px * 0.0088); DIBUJOS[k][1](x); x.setTransform(1, 0, 0, 1, 0, 0); } else K.shapePath(x, k, px / 2, px / 2, k === 'pez' || k === 'hueso' ? m : m * 0.86, k === 'pez' || k === 'hueso' ? m * 0.55 : m); if (relleno) x.fill(DIBUJOS[k] ? 'evenodd' : 'nonzero'); else { x.lineWidth = px * 0.07; x.stroke(); x.globalCompositeOperation = 'destination-out'; x.fill(); } return c; }
  function hueco() { const d = dims(); mete(capaHueco(d.w * 0.6, d.h * 0.7)); }
  function capaHueco(w, h, mas = {}) { const c = document.createElement('canvas'), k = 600 / Math.max(w, h); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#888'; x.lineWidth = 8; x.setLineDash([28, 18]); x.strokeRect(6, 6, c.width - 12, c.height - 12); x.setLineDash([]); x.fillStyle = '#555'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${Math.min(c.width / 6, c.height / 3)}px sans-serif`; x.fillText('Tu foto', c.width / 2, c.height / 2); return { t: 'img', seg, img: c, auto: false, w, cx: 0, cy: 0, rot: 0, hueco: true, ...mas }; }
  /* cambia todo lo que hay en esta parte por otras capas (se puede deshacer) */
  function cambiaParte(ls) { const a = capas(), otras = a.filter(l => (l.seg || 0) !== seg); a.length = 0; a.push(...otras, ...ls); sel = a.findIndex(l => l.hueco && (l.seg || 0) === seg); changed(); }
  /* en una vuelta completa solo se ve de frente un tercio: el collage va en el centro */
  const zona = () => { const d = dims(), una = L.segs(v).n === 1 && !L.segs(v).redonda && seg !== TAPA && !'QRS'.includes(v.tipo), r = d.redonda || seg === TAPA ? 0.68 : 1; return { w: Math.min(d.w * (una ? 0.62 : 0.94) * r, d.h * 2.6), h: d.h * 0.94 * r }; };
  function collage(n, titulo) { const z = zona(), hu = z.h * 0.6, g = z.w * 0.05, wu = Math.min((z.w - g * (n - 1)) / n, hu * (n === 1 ? 1.4 : 1.1)), t = (texto, cy, tam, fuente) => ({ t: 'txt', seg, texto, fuente, tam: Math.min(tam, z.w * 1.5 / Math.max(6, texto.length)), cx: 0, cy, rot: 0 });
    cambiaParte([...Array.from({ length: n }, (_, i) => capaHueco(wu, hu, { cx: (i - (n - 1) / 2) * (wu + g) })), t(titulo, -z.h * 0.41, z.h * 0.13, 'pacifico'), t('Tu dedicatoria', z.h * 0.41, z.h * 0.08, 'fredoka')]); }
  /* plantillas propias: guardan la colocación (en proporción) y convierten las fotos en huecos */
  const leePl = () => { try { return JSON.parse(localStorage.getItem('t3d-collages') || '{}'); } catch (e) { return {}; } }, guardaPl = o => { try { localStorage.setItem('t3d-collages', JSON.stringify(o)); } catch (e) { showErr('Este navegador no deja guardar plantillas.'); } };
  function hazPlantilla() { const d = dims(); return capas().map((l, i) => [l, i]).filter(([l]) => (l.seg || 0) === seg && !l.oculta).map(([l, i]) => { const c = cajas.find(c => c.i === i) || { w: d.w / 2, h: d.h / 2 }, o = { cx: (+l.cx || 0) / d.w, cy: (+l.cy || 0) / d.h, rot: +l.rot || 0 }; return l.t === 'txt' ? { ...o, texto: l.texto, fuente: l.fuente, tam: l.tam / d.h } : { ...o, w: Math.min(d.w, c.w) / d.w, h: Math.min(d.h, c.h) / d.h }; }); }
  function usaPlantilla(p) { const d = dims(); cambiaParte(p.map(o => { const b = { cx: o.cx * d.w, cy: o.cy * d.h, rot: o.rot }; return o.texto != null ? { t: 'txt', seg, texto: o.texto, fuente: o.fuente, tam: o.tam * d.h, ...b } : capaHueco(o.w * d.w, o.h * d.h, b); })); }
  function panelCollage() { const de = el('details', { class: 'lz-bib' }, el('summary', {}, 'Collages por ocasión')); de.open = colAbierto; de.addEventListener('toggle', () => { colAbierto = de.open; });
    const oc = el('select', {}); for (const n of Object.keys(OCASIONES)) oc.append(el('option', { value: n }, n)); oc.value = ocasion; oc.addEventListener('change', () => { ocasion = oc.value; });
    const b = (t, fn) => { const x = el('button', { type: 'button', class: 'ghost' }, t); x.addEventListener('click', fn); return x; };
    const mias = leePl(), nm = el('input', { type: 'text', placeholder: 'Nombre de tu plantilla', maxlength: 40 });
    de.append(el('small', { class: 'pista' }, 'Cambia lo que haya en esta parte. Si no te gusta, pulsa Deshacer.'), oc, el('div', { class: 'btnrow' }, b('1 foto', () => collage(1, OCASIONES[ocasion])), b('2 fotos', () => collage(2, OCASIONES[ocasion])), b('3 fotos', () => collage(3, OCASIONES[ocasion]))));
    for (const n of Object.keys(mias)) de.append(el('div', { class: 'btnrow lz-pl' }, el('span', {}, n), b('Usar', () => usaPlantilla(mias[n])), b('Borrar', () => { delete mias[n]; guardaPl(mias); controles(); })));
    de.append(el('div', { class: 'btnrow' }, nm, b('Guardar como plantilla', () => { const n = nm.value.trim(); if (!n) return nm.focus(); mias[n] = hazPlantilla(); guardaPl(mias); controles(); }))); return de; }
  /* patrones que dan la vuelta sin que se note la unión: siempre entra un número entero de repeticiones */
  function patron(k) { const d = dims(), e = Math.min(2400 / d.w, 1600 / d.h), c = document.createElement('canvas'); c.width = Math.round(d.w * e); c.height = Math.round(d.h * e); const x = c.getContext('2d'), W = c.width, H = c.height, n = Math.max(2, 2 * Math.round(d.w / 44)), p = W / n, m = Math.max(1, Math.round(H / p)), q = H / m; x.strokeStyle = x.fillStyle = '#555'; x.lineWidth = p * 0.13; x.beginPath();
    if (k === 'rayas') for (let i = 0; i < n; i++) x.rect((i + 0.25) * p, 0, p / 2, H);
    else if (k === 'aros') for (let j = 0; j < m * 2; j++) x.rect(0, (j + 0.3) * q / 2, W, q * 0.2);
    else if (k === 'puntos') for (let j = 0; j <= m * 2; j++) for (let i = -1; i <= n; i++) { const X = (i + (j % 2 ? 0.5 : 0) + 0.25) * p, Y = (j + 0.5) * q / 2; x.moveTo(X + p * 0.15, Y); x.arc(X, Y, p * 0.15, 0, 7); }
    else if (k === 'rombos') { for (let i = -2 * m - 2; i <= n + 2 * m + 2; i++) { x.moveTo(i * p, 0); x.lineTo((i + m) * p, H); x.moveTo(i * p, 0); x.lineTo((i - m) * p, H); } x.stroke(); x.beginPath(); }
    else if (k === 'ondas' || k === 'zigzag') { for (let j = 0; j <= m * 2; j++) for (let X = -12; X <= W + 12; X += 2) { const u = (X / p + 1) % 1, y = (j + 0.5) * q / 2 + p * 0.16 * (k === 'ondas' ? Math.sin(2 * Math.PI * u) : 4 * Math.abs(u - 0.5) - 1); X > -12 ? x.lineTo(X, y) : x.moveTo(X, y); } x.stroke(); x.beginPath(); }
    else { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = dibujo(k, Math.max(24, Math.round(p * 0.7)), true); x.globalAlpha = 0.8; const X = (i + (j % 2 ? 0.5 : 0)) * p; for (const Z of X + p > W ? [X, X - W] : [X]) x.drawImage(o, Z + p * 0.15, (j + 0.5) * q - p * 0.35, p * 0.7, p * 0.7); } }
    x.fill(); mete({ t: 'img', nombre: 'Patrón: ' + PATRONES[k], img: c, auto: false, w: d.w }); }
  async function exportaPng() { const d = dims(), W = Math.min(4000, Math.round(d.w * 12)), c = document.createElement('canvas'); c.width = W; c.height = Math.max(1, Math.round(W * d.h / d.w)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); L.pinta(x, capas().filter(l => !l.hueco), seg, 0, 0, c.width, c.height, d.w, d.h, 4000);
    c.toBlob(async b => { $('#dl-msg').textContent = await saveFile(m.id + (seg === TAPA ? '-tapa' : L.segs(v).n > 1 ? '-parte-' + (seg + 1) : '') + '.png', b); }, 'image/png'); }
  /* tamaño en mm que ocupa la capa ya girada, para alinearla al borde */
  function alinea(ax, ay) { const l = capas()[sel], c = cajas.find(c => c.i === sel), d = dims(); if (!l || !c) return; fija(l); const a = (+l.rot || 0) * Math.PI / 180, w = Math.abs(c.w * Math.cos(a)) + Math.abs(c.h * Math.sin(a)), h = Math.abs(c.w * Math.sin(a)) + Math.abs(c.h * Math.cos(a)); l.cx = Math.round(ax * (d.w - w) / 2 * 10) / 10; l.cy = Math.round(ay * (d.h - h) / 2 * 10) / 10; changed(); }
  /* lista de capas de esta parte (la de arriba, delante): se arrastra para ordenarlas */
  function listaCapas() { const a = capas(), ids = a.map((l, i) => i).filter(i => (a[i].seg || 0) === seg).reverse(); if (!ids.length) return ''; const ul = el('div', { class: 'lz-lista' });
    for (const i of ids) { const l = a[i], f = el('div', { class: 'lz-capa' + (i === sel ? ' on' : ''), 'data-i': i }, el('b', { title: 'Arrastra para ordenar' }, '⠿'), el('span', {}, l.t === 'txt' ? 'Texto: ' + (l.texto || '') : l.hueco ? 'Hueco para foto' : l.nombre || 'Imagen')); const ojo = el('button', { type: 'button', title: l.oculta ? 'Mostrar esta capa' : 'Ocultar esta capa (no se imprime)', 'aria-label': l.oculta ? 'Mostrar capa' : 'Ocultar capa' }, l.oculta ? '🚫' : '👁'); for (const q of ['pointerdown', 'pointerup']) ojo.addEventListener(q, e => e.stopPropagation()); ojo.addEventListener('click', () => { if (l.oculta) delete l.oculta; else l.oculta = true; changed(); }); f.append(ojo); if (l.oculta) f.classList.add('oculta'); let y0 = 0, mov = false;
      f.addEventListener('pointerdown', e => { y0 = e.clientY; mov = false; f.setPointerCapture(e.pointerId); });
      const bajo = e => { const o = document.elementFromPoint(e.clientX, e.clientY), r = o && o.closest('.lz-capa'); return r && ul.contains(r) ? r : null; };
      f.addEventListener('pointermove', e => { if (!f.hasPointerCapture(e.pointerId)) return; if (Math.abs(e.clientY - y0) > 5) mov = true; ul.querySelectorAll('.lz-capa').forEach(r => r.classList.toggle('sobre', mov && r === bajo(e) && r !== f)); });
      f.addEventListener('pointerup', e => { const r = mov && bajo(e); if (r && r !== f) { const j = +r.dataset.i, [q] = a.splice(i, 1); a.splice(j, 0, q); sel = j; changed(); } else { sel = i; draw(); } });
      ul.append(f); }
    return ul; }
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

/* ---------- colocar a mano los textos de un dibujo ----------
   Se toca un texto y se arrastra; la bolita de arriba lo gira y el cuadrado cambia el tamaño. También añade textos, corazones y líneas.
   El dibujo es el de verdad, a menos resolución: CAT.sitio devuelve las máscaras y dónde ha quedado cada texto. */
const sitioAbierto = new Set();
function sitioEditor(m, p, v) {
  const box = el('details', { class: 'st' }), cv = el('canvas', { class: 'st-cv', tabindex: 0, 'aria-label': 'Dibujo para colocar los textos' }), chips = el('div', { class: 'st-chips' }), ctl = el('div', { class: 'lz-ctl' }), hint = el('small', { class: 'pista' }, 'Toca un texto o una línea y arrástralo. La bolita lo gira y el cuadrado cambia el tamaño.');
  let vi = null, sel = null, drag = null, marcha = false, otra = false, lento = 0, base = null, turno = 0; const PX = 560;
  const st = () => v[p.k] || {}, pon = f => { const o = copiaV(st()); f(o); for (const k of Object.keys(o)) if (k !== 'mas' && !Object.keys(o[k]).length || k === 'mas' && !o.mas.length) delete o[k]; v[p.k] = o; };
  const idDe = e => e.mas != null ? 'm' + e.mas : e.id, busca = () => vi && vi.els.find(e => idDe(e) === sel && !e.no), dato = (o, e) => e.mas != null ? o.mas[e.mas] : o[e.id] || (o[e.id] = {});
  const cambia = (e, f, ya = true) => { pon(o => f(dato(o, e))); pide(); if (ya) schedule(); };
  /* recalcular el dibujo: uno detrás de otro, sin acumular */
  async function pide() { if (!box.open) return; if (marcha) { otra = true; return; } marcha = true; const n = ++turno;
    try { do { otra = false; const fs = new Set(m.params.filter(q => q.type === 'font').map(q => v[q.k])); for (const q of Object.values(st()).flat()) if (q && q.f) fs.add(q.f); await Promise.all([...fs].map(f => K.loadFont(K.font(f)))); await new Promise(r => requestAnimationFrame(r)); if (!box.isConnected && n > 1) return; const t0 = performance.now(); vi = CAT.sitio(m.id, v, drag && lento > 90 ? 300 : drag || !box.classList.contains('grande') ? PX : 1000); lento = performance.now() - t0; hazBase(); pinta(); } while (otra); hint.classList.remove('mal'); }
    catch (e) { console.warn('colocar', e); hint.textContent = String(e.message || e); hint.classList.add('mal'); } finally { marcha = false; if (!drag) listas(false); } }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function hazBase() { const F = vi.F, c = document.createElement('canvas'); c.width = F.w; c.height = F.h; const x = c.getContext('2d'), im = x.createImageData(F.w, F.h), d = im.data, capa = (M, col, a = 255) => { const [r, g, b] = rgb(col); for (let i = 0; i < M.length; i++) if (M[i]) { const j = i * 4; d[j] = r; d[j + 1] = g; d[j + 2] = b; d[j + 3] = a; } };
    capa(vi.S, vi.col[0]); for (const q of vi.cuer) if (!q.n) capa(q.m, vi.col[q.c - 1]); for (const f of vi.fotos) capa(f, '#A9C4D6'); for (const q of vi.pinta) if (!q.c) capa(q.m, '#8c8c98', 90); else if (q.fin !== 'grabado') capa(q.m, vi.col[q.c - 1]); else { const [r, g, b] = rgb(vi.col[0]), k = r + g + b > 380 ? 0.72 : 1.5; capa(q.m, '#' + [r, g, b].map(z => Math.min(255, Math.round(z * k + (k > 1 ? 30 : 0))).toString(16).padStart(2, '0')).join('')); } x.putImageData(im, 0, 0); base = c; }
  const esc = () => cv.width / vi.F.W, tam = () => { const r = cv.getBoundingClientRect(); return r.width ? vi.F.W / r.width : 1; };   /* mm por píxel de pantalla */
  function pinta() { if (!vi || !base) return; const F = vi.F, caja = cv.parentElement; cv.style.width = box.classList.contains('grande') ? Math.min(caja.clientWidth, window.innerHeight * 0.86 * F.W / F.H) + 'px' : ''; const W = Math.min(1400, Math.round((cv.clientWidth || 320) * (window.devicePixelRatio || 1))); if (cv.width !== W || Math.abs(cv.height - W * F.H / F.W) > 1) { cv.width = W; cv.height = Math.round(W * F.H / F.W); }
    const x = cv.getContext('2d'), k = esc(), t = tam(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
    for (const [a, b, y, h, c] of vi.pies || []) { x.fillStyle = vi.col[c - 1]; x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = t; x.beginPath(); x.rect(a, y, b - a, h); x.fill(); x.stroke(); }
    x.fillStyle = '#6b6b78'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [a, b, s] of vi.rotulos || []) { x.font = `600 ${Math.max(vi.rot, 11 * t)}px sans-serif`; x.fillText(s, a, b); }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(base, -F.W / 2, -F.H / 2, F.W, F.H);
    for (const e of vi.els) { if (e.no) continue; const on = idDe(e) === sel; if (e.tipo === 'raya' && !on) continue; x.lineWidth = (on ? 1.6 : 1) * t; x.strokeStyle = on ? '#1f7a6d' : 'rgba(31,122,109,.45)'; x.setLineDash([4 * t, 3 * t]); if (e.tipo === 'lin') { if (on) { x.setLineDash([]); for (const [a, b] of [[e.x, e.y], [e.x2, e.y2], [e.xm, e.ym]]) bola(x, a, b, t); } continue; }
      x.save(); x.translate(e.x, e.y); x.rotate(e.g); const a = e.w / 2 + 3 * t, b = e.h / 2 + 3 * t; x.strokeRect(-a, -b, 2 * a, 2 * b); x.setLineDash([]); if (on) { x.beginPath(); x.moveTo(0, -b); x.lineTo(0, -b - 16 * t); x.stroke(); bola(x, 0, -b - 16 * t, t); x.fillStyle = '#1f7a6d'; x.fillRect(a - 6 * t, b - 6 * t, 12 * t, 12 * t); } x.restore(); } x.setLineDash([]); }
  const bola = (x, a, b, t) => { x.beginPath(); x.arc(a, b, 7 * t, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2 * t; x.strokeStyle = '#1f7a6d'; x.stroke(); };
  const mm = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2) * vi.F.W / r.width, (e.clientY - r.top - r.height / 2) * vi.F.H / r.height]; }, loc = (e, [x, y]) => { const C = Math.cos(e.g), N = Math.sin(e.g), a = x - e.x, b = y - e.y; return [a * C + b * N, b * C - a * N]; }, cerca = (a, b, c, d, r) => Math.hypot(a - c, b - d) < r;
  const alSeg = ([x, y], e) => { let m0 = 1e9; for (let i = 0; i <= 20; i++) { const s = i / 20, cx = 2 * e.xm - (e.x + e.x2) / 2, cy = 2 * e.ym - (e.y + e.y2) / 2, a = (1 - s) ** 2 * e.x + 2 * s * (1 - s) * cx + s * s * e.x2, b = (1 - s) ** 2 * e.y + 2 * s * (1 - s) * cy + s * s * e.y2; m0 = Math.min(m0, Math.hypot(x - a, y - b)); } return m0; };
  /* una línea del dibujo solo se coge tocándola, no tocando dentro de su caja */
  const toca = (e, [x, y], r) => { const F = vi.F, n = Math.ceil(r * F.res), a = Math.round((x + F.W / 2) * F.res), b = Math.round((y + F.H / 2) * F.res); for (let j = Math.max(0, b - n); j <= Math.min(F.h - 1, b + n); j++) for (let i = Math.max(0, a - n); i <= Math.min(F.w - 1, a + n); i++) if (e.M[j * F.w + i]) return true; return false; };
  cv.addEventListener('pointerdown', ev => { if (!vi) return; const P = mm(ev), t = tam(), R = 13 * t, s = busca(); let que = null;
    if (s && s.tipo === 'lin') que = cerca(...P, s.x, s.y, R) ? 'p1' : cerca(...P, s.x2, s.y2, R) ? 'p2' : cerca(...P, s.xm, s.ym, R) ? 'cv' : null; else if (s) { const L = loc(s, P), a = s.w / 2 + 3 * t, b = s.h / 2 + 3 * t; que = cerca(...L, 0, -b - 16 * t, R) ? 'gira' : cerca(...L, a, b, R) ? 'tam' : null; }
    let e = que ? s : null; if (!e) { const c = vi.els.filter(q => !q.no && (q.tipo === 'lin' ? alSeg(P, q) < 9 * t : q.tipo === 'raya' ? toca(q, P, 7 * t) : (([a, b]) => Math.abs(a) < q.w / 2 + 5 * t && Math.abs(b) < q.h / 2 + 5 * t)(loc(q, P)))).sort((a, b) => (a.tipo === 'raya') - (b.tipo === 'raya') || (a.w * a.h || 0) - (b.w * b.h || 0)); e = c.find(q => idDe(q) === sel) || c[0]; que = 'mueve'; }
    if (!e) { if (sel) { sel = null; pinta(); listas(); } return; } sel = idDe(e); drag = { que, P, e, q: { ...e.q }, id: ev.pointerId, mov: false }; cv.setPointerCapture(ev.pointerId); cv.focus({ preventScroll: true }); pinta(); listas(); ev.preventDefault(); });
  const r1 = z => Math.round(z * 10) / 10;
  cv.addEventListener('pointermove', ev => { if (!drag) return; const P = mm(ev), { e, q, que } = drag, k = e.k || vi.k, dx = (P[0] - drag.P[0]) / k, dy = (P[1] - drag.P[1]) / k; if (!drag.mov && Math.hypot(dx, dy) * k < 2.5 * tam()) return; drag.mov = true; const F0 = vi.F0 || vi.F, W = F0.W / 2 / k - 2, H = F0.H / 2 / k - 2, L = (z, n) => Math.max(-n, Math.min(n, z)), B = (z, a, b) => Math.max(a, Math.min(b, z)), [l0, l1, l2, l3] = e.lim || [-W * k, W * k, -H * k, H * k];
    cambia(e, o => {
      if (que === 'mueve') { if (e.tipo === 'lin') for (const [a, b] of [['x', 'y'], ['x2', 'y2']]) { o[a] = r1(L(q[a] + dx, W)); o[b] = r1(L(q[b] + dy, H)); } else if (e.mas != null) { o.x = r1(L(q.x + dx, W)); o.y = r1(L(q.y + dy, H)); } else { o.dx = r1((+q.dx || 0) + (B(e.x + dx * k, l0 + 1, l1 - 1) - e.x) / k); o.dy = r1((+q.dy || 0) + (B(e.y + dy * k, l2 + 1, l3 - 1) - e.y) / k); } }
      else if (que === 'gira') { let g = Math.atan2(P[1] - e.y, P[0] - e.x) * 180 / Math.PI + 90 - e.g * 180 / Math.PI; let n = Math.round((+q.g || 0) + g); n = ((n + 180) % 360 + 360) % 360 - 180; const total = n + e.g * 180 / Math.PI - (+q.g || 0); if (Math.abs(total) < 3) n = Math.round((n - total) * 10) / 10; o.g = n; }
      else if (que === 'tam') { const f = Math.max(0.15, Math.hypot(P[0] - e.x, P[1] - e.y) / Math.hypot(drag.P[0] - e.x, drag.P[1] - e.y)); if (e.mas != null) o.h = r1(Math.max(4, Math.min(120, q.h * f))); else o.s = Math.round(Math.max(30, Math.min(300, (+q.s || 100) * f))); }
      else if (que === 'cv') { const d = Math.hypot(q.x2 - q.x, q.y2 - q.y) || 1; o.cv = r1((+q.cv || 0) + (dx * (q.y2 - q.y) - dy * (q.x2 - q.x)) / d); }
      else { const [a, b] = que === 'p1' ? ['x', 'y'] : ['x2', 'y2']; o[a] = r1(L(q[a] + dx, W)); o[b] = r1(L(q[b] + dy, H)); } }, false); });
  const suelta = () => { if (!drag) return; const mov = drag.mov; drag = null; if (mov) { pide(); schedule(); } }; cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
  cv.addEventListener('keydown', ev => { const e = busca(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!e) return; if (d) { ev.preventDefault(); const n = ev.shiftKey ? 5 : 0.5; cambia(e, o => { if (e.tipo === 'lin') { o.x2 = r1(o.x2 + d[0] * n); o.y2 = r1(o.y2 + d[1] * n); } if (e.mas != null) { o.x = r1(o.x + d[0] * n); o.y = r1(o.y + d[1] * n); } else { o.dx = r1((+o.dx || 0) + d[0] * n); o.dy = r1((+o.dy || 0) + d[1] * n); } }); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); quita(e); } });
  function quita(e) { if (e.mas != null) { pon(o => o.mas.splice(e.mas, 1)); sel = null; } else pon(o => { (o[e.id] || (o[e.id] = {})).no = true; }); if (e.mas == null) sel = null; pide(); schedule(); }
  function mete(l) { const n = ((st().mas || []).length); if (n >= 20) return; pon(o => { (o.mas || (o.mas = [])).push(l); }); sel = 'm' + n; pide(); schedule(); }
  const bt = (t, f, c = 'ghost') => { const b = el('button', { type: 'button', class: c }, t); b.addEventListener('click', f); return b; };
  /* sin forzar no se rehacen los controles mientras se escribe o se desliza en uno */
  function listas(todo = true) { const usa = document.activeElement, deja = !todo && ctl.contains(usa) && /^(INPUT|SELECT)$/.test(usa.tagName); chips.innerHTML = ''; if (!deja) ctl.innerHTML = ''; if (!vi) return; const cor = e => (e.et || '(vacío)').replace(/\s+/g, ' ').slice(0, 18);
    for (const e of vi.els) { const b = bt(e.no ? '＋ ' + cor(e) : cor(e), () => { if (e.no) { pon(o => { delete o[e.id].no; }); sel = e.id; pide(); schedule(); } else { sel = idDe(e); pinta(); listas(); } }, 'st-chip' + (idDe(e) === sel ? ' on' : '') + (e.no ? ' no' : '')); if (e.no) b.title = 'Lo has quitado. Toca para volver a ponerlo.'; chips.append(b); }
    if (deja) return; const W = vi.w, H = vi.h, e = busca(), fila = (t, i) => el('label', { class: 'lz-row' }, t, i), rango = (a, b, s, x, f) => { const r = el('input', { type: 'range', min: a, max: b, step: s, value: x }), n = el('input', { type: 'number', min: a, max: b, step: s, value: x }), pasa = (z, ya) => { cambia(e, o => f(o, z), ya); }; r.addEventListener('input', () => { n.value = r.value; pasa(+r.value); }); n.addEventListener('change', () => { const z = Math.max(a, Math.min(b, +n.value || 0)); n.value = r.value = z; pasa(z); }); return el('div', { class: 'st-r' }, r, n); };
    if (e) { const q = e.q;
      if (e.mas != null && e.tipo === 'txt') { const i = el('input', { type: 'text', value: q.texto || '', maxlength: 60 }); i.addEventListener('input', () => cambia(e, o => { o.texto = i.value; })); ctl.append(fila('Texto', i)); }
      if (e.tipo === 'txt') { const f = el('select', {}, el('option', { value: '' }, 'La del dibujo')), ajena = +v.espacio || 0; for (const fo of K.FONTS) f.append(el('option', { value: fo.id }, fo.name)); f.value = q.f || ''; f.addEventListener('change', () => cambia(e, o => { if (f.value) o.f = f.value; else delete o.f; })); ctl.append(fila('Letra', f), ...(e.mas == null ? [fila('Separación entre letras, en %', rango(-10, 60, 1, +(q.sp ?? ajena), (o, z) => { if (z === ajena) delete o.sp; else o.sp = z; }))] : [])); }
      if (e.tipo === 'lin') ctl.append(fila('Grosor', rango(1, 8, 0.2, +q.gr || 2.4, (o, z) => { o.gr = z; })), fila('Curva', rango(-60, 60, 1, +q.cv || 0, (o, z) => { o.cv = z; })));
      else { ctl.append(fila('Tamaño', e.mas != null ? rango(4, 120, 0.5, q.h, (o, z) => { o.h = z; }) : rango(30, 300, 1, +q.s || 100, (o, z) => { o.s = z; })), fila('Giro', rango(-180, 180, 1, +q.g || 0, (o, z) => { o.g = z; }))); if (e.curva) ctl.append(fila('Curva', rango(-20, 20, 0.5, +q.cv || 0, (o, z) => { o.cv = z; }))); }
      if (e.tipo === 'cor' && e.mas != null) { const s = el('select', {}); for (const [k, t] of [['lleno', 'Relleno'], ['hueco', 'Solo el borde'], ['rayas', 'Rayado'], ['cruz', 'Rayado cruzado']]) s.append(el('option', { value: k }, t)); s.value = q.r || 'lleno'; s.addEventListener('change', () => cambia(e, o => { o.r = s.value; })); ctl.append(fila('Relleno', s)); }
      if (e.tipo === 'dib') { const s = el('select', {}); for (const [k, t] of vi.amo.dibs) s.append(el('option', { value: k }, t)); s.value = q.k; s.addEventListener('change', () => { s.blur(); cambia(e, o => { o.k = s.value; }); }); ctl.append(fila('Dibujo', s));
        if (q.k === 'propio') { const i = el('input', { type: 'file', accept: 'image/*' }); i.addEventListener('change', () => { const file = i.files[0]; if (!file) return; const im = new Image(); im.onload = () => { v.img = im; apuntaGrupo(m, ['img']); syncField(m, 'img'); pide(); schedule(); }; im.onerror = () => showErr('No se ha podido leer esa imagen.'); im.src = URL.createObjectURL(file); }); ctl.append(el('div', { class: 'img' }, el('label', { class: 'btn' }, 'Subir imagen', i)), el('small', { class: 'pista' }, 'PNG transparente, SVG o dibujo con el fondo liso. Si tiene colores, cada uno sale con su filamento.')); } }
      if (vi.amo && vi.amo.alto && e.tipo !== 'lin') ctl.append(fila('Más alto, en mm', rango(0, 5, 0.2, +q.al || 0, (o, z) => { if (z) o.al = z; else delete o.al; })));
      const cs = el('div', { class: 'st-cols' }); if (!vi.uno && e.c0) vi.col.forEach((c, i) => { if (vi.sinBase && !i || vi.amo && i > 5) return; const b = bt('', () => cambia(e, o => { if (i + 1 === e.c0) delete o.c; else o.c = i + 1; }), i + 1 === e.c ? 'on' : ''); b.style.background = c; b.title = b.ariaLabel = 'Color ' + (i + 1); cs.append(b); }); if (cs.children.length) ctl.append(fila('Color', cs));
      if (e.rel) { const g = el('div', { class: 'st-chips' }); for (const [k, t] of [['relieve', 'Relieve'], ...(vi.uno ? [] : [['ras', 'A ras']]), ['grabado', 'Grabado']]) g.append(bt(t, () => cambia(e, o => { o.fin = k; }), 'st-chip' + (e.fin === k ? ' on' : ''))); ctl.append(fila('Acabado', g)); }
      if (e.raya != null) { const c = el('input', { type: 'checkbox' }); c.checked = e.raya; c.addEventListener('change', () => cambia(e, o => { o.raya = c.checked; })); ctl.append(el('label', { class: 'lz-ck' }, c, 'Con su propia línea debajo')); }
      if (vi.amo && e.mas != null) { const mueve = d => { const n = e.mas + d, l = st().mas || []; if (n < 0 || n >= l.length) return; pon(o => { const a = o.mas; [a[e.mas], a[n]] = [a[n], a[e.mas]]; }); sel = 'm' + n; pide(); schedule(); };
        ctl.append(el('div', { class: 'btnrow' }, bt('Copiar', () => { const c = copiaV(q); c.x = r1(c.x + 6); c.y = r1(c.y + 6); if (c.x2 != null) { c.x2 = r1(c.x2 + 6); c.y2 = r1(c.y2 + 6); } mete(c); }), bt('Más delante', () => mueve(1)), bt('Más atrás', () => mueve(-1)), bt(q.tras ? 'Delante de los nombres' : 'Detrás de los nombres', () => cambia(e, o => { if (o.tras) delete o.tras; else o.tras = true; })), bt('Centrar', () => cambia(e, o => { if (o.x2 != null) o.x2 = r1(o.x2 - o.x); o.x = 0; })), ...(e.tipo === 'dib' ? [bt('Espejo', () => cambia(e, o => { if (o.esp) delete o.esp; else o.esp = true; })), ...(q.c ? [bt('Sus colores', () => cambia(e, o => { delete o.c; }))] : [])] : []))); }
      ctl.append(el('div', { class: 'btnrow' }, ...(e.mas == null && Object.keys(st()[e.id] || {}).length ? [bt('Volver a su sitio', () => { pon(o => { delete o[e.id]; }); pide(); schedule(); })] : []), bt(e.mas != null ? 'Borrar' : 'Quitar', () => quita(e)))); }
    const A = vi.amo, lib = A ? { txt: { t: 'txt', texto: 'Hola', x: 0, y: r1(A.h * 0.3), h: r1(Math.max(5, A.h * 0.1)), g: 0 }, cor: { t: 'cor', x: r1(A.w * 0.2), y: r1(-A.h * 0.15), h: r1(Math.max(5, A.h * 0.12)), g: 0 }, dib: { t: 'dib', k: 'osito', x: r1(-A.w * 0.2), y: r1(-A.h * 0.15), h: r1(Math.max(8, A.h * 0.2)), g: 0 }, lin: { t: 'lin', x: r1(-A.w * 0.2), y: r1(A.h * 0.2), x2: r1(A.w * 0.2), y2: r1(A.h * 0.2), cv: 0, gr: 1.6 } } : vi.lin ? { txt: { t: 'txt', texto: 'Hola', x: 0, y: -H / 2 + 8, h: 14, g: 0 }, cor: { t: 'cor', x: W / 2 - 14, y: -H / 2 + 12, h: 16, g: 0 } } : { txt: { t: 'txt', texto: 'Hola', x: -W / 4, y: H / 2 - H * 0.1, h: H * 0.1, g: 0 }, cor: { t: 'cor', x: W / 2 - W * 0.12, y: H / 2 - H * 0.14, h: H * 0.14, g: 0 } };
    ctl.append(el('div', { class: 'btnrow' }, ...(vi.soloMover ? [] : [bt('＋ Texto', () => mete(lib.txt)), bt('＋ Corazón', () => mete(lib.cor)), ...(A ? [bt('＋ Dibujo', () => mete(lib.dib))] : []), bt('＋ Línea', () => mete(A ? lib.lin : { t: 'lin', x: -W * 0.25, y: -H * 0.3, x2: W * 0.25, y2: -H * 0.3, cv: 0, gr: 2.4 }))]), ...(Object.keys(st()).length ? [bt('Colocar todo solo', () => { v[p.k] = {}; sel = null; pide(); schedule(); })] : []))); }
  const gr = bt('⛶ Más grande', () => { const g = box.classList.toggle('grande'); gr.textContent = g ? '✕ Cerrar' : '⛶ Más grande'; document.body.classList.toggle('st-tapa', g); requestAnimationFrame(pinta); pide(); }, 'ghost st-gr'), des = bt('↶ Deshacer', () => mueveHisto(-1), 'ghost h-des'), reh = bt('↷ Rehacer', () => mueveHisto(1), 'ghost h-reh'); des.title = 'Deshacer (Ctrl + Z)'; reh.title = 'Rehacer (Ctrl + Y)'; des.disabled = reh.disabled = true;
  box.elegido = x => { if (x) sel = x; return sel; };
  box.append(el('summary', {}, p.label), el('div', { class: 'st-caja' }, el('div', { class: 'btnrow st-barra' }, des, reh, gr), el('div', { class: 'lz-wrap' }, cv), hint, chips, ctl)); box.open = sitioAbierto.has(m.id); box.addEventListener('toggle', () => { if (box.open) { sitioAbierto.add(m.id); pide(); } else { sitioAbierto.delete(m.id); if (box.classList.contains('grande')) gr.click(); } });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('grande')) gr.click(); }); document.body.classList.remove('st-tapa');
  let antes = huellaV(v); lienzos.add(() => { const h = huellaV(v); if (h !== antes) { antes = h; pide(); } }); if (box.open) pide(); return box;
}

/* ---------- dibujar a mano (cortadores y compañía) ----------
   Lo que se ve es lo que se corta: la masa en color galleta, lo que marca en marrón y los agujeros a rayas. La lista de cosas va en v[p.k]; la pinta CAT.cortMano. */
const MANO_ROL = { linea: 'Línea que marca', relleno: 'Relleno que marca', masa: 'Masa (la silueta)', hueco: 'Agujero' }, MANO_COL = { masa: 'Galleta', linea: 'Marca', relleno: 'Marca rellena', hueco: 'Agujero' }, manoUso = { rol: 'masa', gr: 2, goma: 6, borra: '', forma: 'corazon', pin: { masa: 14, linea: 2.5, hueco: 8 }, sim: false, util: '', de: '' };
/* pintar encima de lo que hay puesto: la imagen subida, un dibujo nuestro, una forma o un texto */
function pintaEncima(m, q) { const v = vals(m); v.mano = CAT.cortEncima(v, v[q.k]); v[q.k] = 'mano'; Object.assign(manoUso, { util: 'pincel', rol: 'linea', de: m.id }); apuntaGrupo(m, [q.k, 'mano']); buildForm(m); schedule(); const b = $('#params .mano'); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
function manoEditor(m, p, v) {
  const box = el('details', { class: 'st mano', open: '' }), cv = el('canvas', { class: 'st-cv', tabindex: 0, 'aria-label': 'Hoja para dibujar' }), utiles = el('div', { class: 'st-chips' }), ctl = el('div', { class: 'lz-ctl' }), hint = el('small', { class: 'pista' });
  let sel = null, drag = null, curso = null, capas = null, vista = v[p.k], raya = null; if (manoUso.de !== m.id) Object.assign(manoUso, { de: m.id, util: (v[p.k] || []).length ? 'sel' : 'pincel', rol: (v[p.k] || []).length ? 'linea' : 'masa' }); let util = manoUso.util;
  const L = () => v[p.k] || [], r1 = z => Math.round(z * 10) / 10, pon = (l, ya = true) => { vista = v[p.k] = l; capas = null; pinta(); if (ya) schedule(); }, cambia = (i, f, ya = true) => { const l = copiaV(L()); f(l[i]); pon(l, ya); };
  const bt = (t, f, c = 'ghost') => { const b = el('button', { type: 'button', class: c }, t); b.addEventListener('click', f); return b; };
  const W = () => cv.width, k = () => W() / 108, tam = () => { const r = cv.getBoundingClientRect(); return r.width ? 108 / r.width : 0.3; };   /* unidades por píxel de pantalla */
  const fuentes = () => Promise.all([...new Set(L().filter(o => o.t === 'txt').map(o => o.f || 'fredoka'))].map(f => K.loadFont(K.font(f))));
  function tinte(c, col) { const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; const x = q.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; if (col === 'rayas') { x.fillStyle = '#fff'; x.fillRect(0, 0, q.width, q.height); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#c2566b'; x.lineWidth = q.width / 180; for (let i = -q.width; i < q.width; i += q.width / 45) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + q.width, q.height); x.stroke(); } } else { x.fillStyle = col; x.fillRect(0, 0, q.width, q.height); } return q; }
  function pinta() { const caja = cv.parentElement; if (!caja || !cv.isConnected) return; cv.style.width = box.classList.contains('grande') ? Math.min(caja.clientWidth, window.innerHeight * 0.86) + 'px' : ''; const w = Math.min(1300, Math.round((cv.clientWidth || 320) * (window.devicePixelRatio || 1))); if (cv.width !== w) cv.width = cv.height = w; if (!capas || curso) { const q = CAT.cortMano(curso ? [...L(), curso, ...(manoUso.sim ? [{ ...curso, e: true }] : [])] : L(), drag || curso ? 420 : 800); capas = { F: drag || curso ? capas && capas.F : dentroDe(q), M: tinte(q.M, '#E3BC84'), T: tinte(q.T, '#7A4A2A'), X: tinte(q.V, 'rayas') }; }
    const x = cv.getContext('2d'), t = tam(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, w); x.setTransform(k(), 0, 0, k(), w / 2, w / 2); x.lineWidth = 0.5 * t; x.strokeStyle = 'rgba(40,40,70,.13)'; x.beginPath(); for (let i = -50; i <= 50; i += 10) { x.moveTo(i, -50); x.lineTo(i, 50); x.moveTo(-50, i); x.lineTo(50, i); } x.stroke();
    x.imageSmoothingQuality = 'high'; for (const o of L()) if (o.r === 'calco' && o.img) { const [a, b] = CAT.cortManoMedida(o), s = (+o.s || 100) / 100; x.save(); x.translate(+o.x || 0, +o.y || 0); x.rotate((+o.g || 0) * Math.PI / 180); x.scale(o.e ? -s : s, s); x.globalAlpha = 0.45; x.drawImage(o.img, -a / 2, -b / 2, a, b); x.restore(); }
    for (const c of ['F', 'M', 'T', 'X']) if (capas[c]) x.drawImage(capas[c], -50, -50, 100, 100);
    if (!L().length && !curso) { x.fillStyle = '#8a8577'; x.textAlign = 'center'; x.font = '600 5px Montserrat, sans-serif'; x.fillText('Pinta aquí tu galleta', 0, -2); x.font = '500 3.4px Montserrat, sans-serif'; x.fillText('con el dedo o con el ratón', 0, 5); }
    if (raya && !drag && (util === 'pincel' || util === 'goma')) { x.beginPath(); x.arc(...raya, grosor() / 2, 0, 7); x.lineWidth = 1.2 * t; x.strokeStyle = 'rgba(31,122,109,.9)'; x.stroke(); }
    const o = L()[sel]; if (o && !curso) { if (util === 'nodos' && o.pts) { for (const q of o.pts.map(a => aFuera(o, a))) bola(x, ...q, t, 6); } else if (util === 'sel') { const [a, b] = CAT.cortManoMedida(o).map(z => z * (+o.s || 100) / 200 + 2 * t); x.save(); x.translate(o.x || 0, o.y || 0); x.rotate((+o.g || 0) * Math.PI / 180); x.strokeStyle = '#1f7a6d'; x.lineWidth = 1.6 * t; x.setLineDash([4 * t, 3 * t]); x.strokeRect(-a, -b, 2 * a, 2 * b); x.setLineDash([]); x.beginPath(); x.moveTo(0, -b); x.lineTo(0, -b - 16 * t); x.stroke(); bola(x, 0, -b - 16 * t, t, 7); x.fillStyle = '#1f7a6d'; x.fillRect(a - 6 * t, b - 6 * t, 12 * t, 12 * t); x.restore(); } }
    if (util === 'puntos' && curso) for (const q of curso.pts) bola(x, ...q, t, 5); }
  const grosor = () => util === 'goma' ? manoUso.goma : util === 'pincel' ? manoUso.pin[rolP()] : manoUso.gr, rolP = () => util === 'pincel' && manoUso.rol === 'relleno' ? 'linea' : manoUso.rol, borraQ = () => manoUso.borra || (L().some(o => o.t === 'dib' || o.t === 'img' || ['linea', 'relleno'].includes(o.r)) ? 'goma' : 'quita');
  /* lo que queda encerrado también será galleta: se enseña en claro */
  function dentroDe(q) { const n = 200, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(q.M, 0, 0, n, n); x.drawImage(q.T, 0, 0, n, n); const a = x.getImageData(0, 0, n, n); x.clearRect(0, 0, n, n); x.drawImage(q.X, 0, 0, n, n); const h = x.getImageData(0, 0, n, n).data, f = new Uint8Array(n * n), pila = []; const va = i => { if (!f[i] && a.data[i * 4 + 3] < 100) { f[i] = 1; pila.push(i); } }; for (let i = 0; i < n; i++) { va(i); va(n * (n - 1) + i); va(i * n); va(i * n + n - 1); } while (pila.length) { const i = pila.pop(), u = i % n; if (u) va(i - 1); if (u < n - 1) va(i + 1); if (i >= n) va(i - n); if (i < n * (n - 1)) va(i + n); }
    for (let i = 0; i < n * n; i++) { const on = !f[i] && h[i * 4 + 3] < 100; a.data.set([240, 217, 181, on ? 255 : 0], i * 4); } x.putImageData(a, 0, 0); return c; }
  const bola = (x, a, b, t, r) => { x.beginPath(); x.arc(a, b, r * t, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2 * t; x.strokeStyle = '#1f7a6d'; x.stroke(); };
  /* del sitio de la cosa a la hoja y al revés */
  const aFuera = (o, [a, b]) => { const s = (+o.s || 100) / 100, g = (+o.g || 0) * Math.PI / 180, c = Math.cos(g), n = Math.sin(g), i = (o.e ? -a : a) * s, j = b * s; return [(+o.x || 0) + i * c - j * n, (+o.y || 0) + i * n + j * c]; }, aDentro = (o, [a, b]) => { const s = (+o.s || 100) / 100, g = (+o.g || 0) * Math.PI / 180, c = Math.cos(g), n = Math.sin(g), i = a - (+o.x || 0), j = b - (+o.y || 0), u = (i * c + j * n) / s; return [o.e ? -u : u, (j * c - i * n) / s]; };
  const raton = ev => { const r = cv.getBoundingClientRect(), z = q => Math.max(-54, Math.min(54, q)); return [z((ev.clientX - r.left - r.width / 2) * 108 / r.width), z((ev.clientY - r.top - r.height / 2) * 108 / r.height)]; };
  const alTrazo = (q, pts, cer) => { let m0 = 1e9; for (let i = 0; i < pts.length - (cer ? 0 : 1); i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length], l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((q[0] - a) * (c - a) + (q[1] - b) * (d - b)) / l)); m0 = Math.min(m0, Math.hypot(q[0] - a - t * (c - a), q[1] - b - t * (d - b))); } return pts.length > 1 ? m0 : Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]); };
  const dentro = (q, pts) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > q[1]) !== (pts[j][1] > q[1]) && q[0] < (pts[j][0] - pts[i][0]) * (q[1] - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) d = !d; return d; };
  function busca(q) { const t = tam(), c = []; L().forEach((o, i) => { const P = aDentro(o, q), s = (+o.s || 100) / 100, [a, b] = CAT.cortManoMedida(o), toca = o.pts ? alTrazo(P, o.pts, o.cerrado) < (+o.gr || 2) / s / 2 + 7 * t / s || o.cerrado && o.r !== 'linea' && o.r !== 'goma' && dentro(P, o.pts) : Math.abs(P[0]) < a / 2 + 3 * t && Math.abs(P[1]) < b / 2 + 3 * t; if (toca) c.push([i, o.pts ? 0 : a * b * s * s]); }); c.sort((a, b) => a[1] - b[1] || b[0] - a[0]); return (c.find(a => a[0] === sel) || c[0] || [null])[0]; }
  /* menos puntos, sin que se note (Douglas-Peucker) */
  function limpia(pts, e) { if (pts.length < 3) return pts; let m0 = 0, n = 0; const [a, b] = pts[0], [c, d] = pts[pts.length - 1], l = Math.hypot(c - a, d - b); for (let i = 1; i < pts.length - 1; i++) { const q = l < 0.01 ? Math.hypot(pts[i][0] - a, pts[i][1] - b) : Math.abs((c - a) * (b - pts[i][1]) - (a - pts[i][0]) * (d - b)) / l; if (q > m0) { m0 = q; n = i; } } return m0 > e ? [...limpia(pts.slice(0, n + 1), e).slice(0, -1), ...limpia(pts.slice(n), e)] : [pts[0], pts[pts.length - 1]]; }
  /* un trazo acabado: se centra en su sitio para poder moverlo y girarlo */
  function centra(o) { const X = o.pts.map(q => q[0]), Y = o.pts.map(q => q[1]), a = (Math.min(...X) + Math.max(...X)) / 2, b = (Math.min(...Y) + Math.max(...Y)) / 2; return { ...o, x: r1(a), y: r1(b), pts: o.pts.map(q => [r1(q[0] - a), r1(q[1] - b)]) }; }
  function acaba() { const o = curso; curso = null; if (!o || !o.pts.length || util === 'puntos' && o.pts.length < 2) { capas = null; pinta(); return; } if (L().length >= 300) { aviso('Ya hay 300 cosas en la hoja: borra alguna.'); capas = null; pinta(); return; } const c = centra(o), n = L().length; pon([...L(), c, ...(manoUso.sim ? [{ ...copiaV(c), x: r1(-c.x), e: true }] : [])]); sel = util === 'pincel' || util === 'goma' ? null : n; pinta(); listas(); }
  const aviso = t => { hint.textContent = t; hint.classList.add('mal'); setTimeout(ayuda, 4000); }, nuevo = pts => { const goma = util === 'goma', rol = goma ? borraQ() : rolP(); return { t: 'trazo', pts, r: rol, gr: grosor(), ...(util === 'pincel' || goma ? { lleno: false } : rol === 'masa' || rol === 'relleno' || rol === 'hueco' ? { cerrado: util !== 'recta', lleno: util !== 'recta' } : {}), ...(util === 'recta' || util === 'puntos' ? { recto: true } : {}) }; };
  cv.addEventListener('pointerdown', ev => { if (ev.button > 0) return; const q = raton(ev), t = tam(), R = 13 * t; cv.focus({ preventScroll: true }); ev.preventDefault(); if (drag) return;
    if (util === 'puntos') { if (curso && curso.pts.length > 2 && Math.hypot(q[0] - curso.pts[0][0], q[1] - curso.pts[0][1]) < R) { curso.cerrado = true; acaba(); return; } if (!curso) curso = nuevo([]); curso.pts.push(q.map(r1)); pinta(); listas(); return; }
    cv.setPointerCapture(ev.pointerId); if (['pincel', 'lapiz', 'recta', 'goma'].includes(util)) { curso = nuevo([q]); drag = { que: util, q, id: ev.pointerId }; pinta(); return; }
    const o = L()[sel]; if (util === 'nodos') { if (o && o.pts) { const c = o.pts.map((a, i) => [Math.hypot(...aFuera(o, a).map((z, j) => z - q[j])), i]).sort((a, b) => a[0] - b[0])[0]; if (c[0] < R) { drag = { que: 'nodo', i: c[1], q, o }; return; } } const i = busca(q); sel = i != null && L()[i].pts ? i : null; pinta(); listas(); return; }
    if (o) { const g = (+o.g || 0) * Math.PI / 180, i = q[0] - (+o.x || 0), j = q[1] - (+o.y || 0), P = [i * Math.cos(g) + j * Math.sin(g), j * Math.cos(g) - i * Math.sin(g)], [a, b] = CAT.cortManoMedida(o).map(z => z * (+o.s || 100) / 200 + 2 * t), que = Math.hypot(P[0], P[1] + b + 16 * t) < R ? 'gira' : Math.hypot(P[0] - a, P[1] - b) < R ? 'tam' : null; if (que) { drag = { que, q, o }; return; } }
    const i = busca(q); if (i !== sel) { sel = i; listas(); } if (i != null) drag = { que: 'mueve', q, o: L()[i] }; pinta(); });
  cv.addEventListener('pointerleave', () => { if (raya) { raya = null; pinta(); } });
  cv.addEventListener('pointermove', ev => { if (!drag) { if (ev.pointerType === 'mouse' && (util === 'pincel' || util === 'goma')) { raya = raton(ev); pinta(); } return; } const q = raton(ev), { que, o } = drag; if (que === 'pincel' || que === 'lapiz' || que === 'goma') { for (const e of ev.getCoalescedEvents && ev.getCoalescedEvents().length ? ev.getCoalescedEvents() : [ev]) { const a = raton(e), b = curso.pts[curso.pts.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5) curso.pts.push(a); } pinta(); return; }
    if (que === 'recta') { let b = q; if (ev.shiftKey) { const a = Math.round(Math.atan2(q[1] - drag.q[1], q[0] - drag.q[0]) / (Math.PI / 12)) * Math.PI / 12, d = Math.hypot(q[0] - drag.q[0], q[1] - drag.q[1]); b = [drag.q[0] + d * Math.cos(a), drag.q[1] + d * Math.sin(a)]; } curso.pts = [drag.q, b]; pinta(); return; }
    const dx = q[0] - drag.q[0], dy = q[1] - drag.q[1]; if (!drag.mov && Math.hypot(dx, dy) < 2.5 * tam()) return; drag.mov = true;
    cambia(sel, n => { if (que === 'mueve') { n.x = r1((+o.x || 0) + dx); n.y = r1((+o.y || 0) + dy); if (Math.abs(n.x) < 1.2 * tam() * 3) n.x = 0; } else if (que === 'gira') { let g = Math.round(Math.atan2(q[1] - (+o.y || 0), q[0] - (+o.x || 0)) * 180 / Math.PI + 90); g = ((g + 180) % 360 + 360) % 360 - 180; for (const a of [-180, -90, 0, 90, 180]) if (Math.abs(g - a) < 4) g = a; n.g = g; } else if (que === 'tam') n.s = Math.round(Math.max(5, Math.min(600, (+o.s || 100) * Math.hypot(q[0] - (+o.x || 0), q[1] - (+o.y || 0)) / Math.max(0.5, Math.hypot(drag.q[0] - (+o.x || 0), drag.q[1] - (+o.y || 0)))))); else if (que === 'nodo') n.pts[drag.i] = aDentro(o, q).map(r1); }, false); });
  const suelta = () => { if (!drag) return; const d = drag; drag = null; capas = null; if (curso) { curso.pts = util === 'recta' ? curso.pts : limpia(curso.pts, 0.35); const a = curso.pts; if (util === 'pincel' && curso.r === 'masa' && a.length > 3 && Math.hypot(a[0][0] - a[a.length - 1][0], a[0][1] - a[a.length - 1][1]) < Math.max(5, curso.gr * 0.8)) { curso.cerrado = true; curso.lleno = true; } if (util === 'lapiz' && a.length > 3 && Math.hypot(a[0][0] - a[a.length - 1][0], a[0][1] - a[a.length - 1][1]) < 5) { curso.cerrado = true; if (Math.hypot(a[0][0] - a[a.length - 1][0], a[0][1] - a[a.length - 1][1]) < 2) a.pop(); } if (util === 'recta' && a.length < 2) { curso = null; pinta(); return; } acaba(); } else if (d.mov) { pinta(); schedule(); listas(); } }; cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
  cv.addEventListener('dblclick', ev => { if (util === 'puntos' && curso) { ev.preventDefault(); const a = curso.pts; if (a.length > 1 && Math.hypot(a[a.length - 1][0] - a[a.length - 2][0], a[a.length - 1][1] - a[a.length - 2][1]) < 1.5) a.pop(); acaba(); } });
  cv.addEventListener('keydown', ev => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (curso && util === 'puntos' && (ev.key === 'Enter' || ev.key === 'Escape')) { ev.preventDefault(); ev.stopPropagation(); acaba(); return; } if (!L()[sel]) return; if (d) { ev.preventDefault(); const n = ev.shiftKey ? 5 : 0.5; cambia(sel, o => { o.x = r1((+o.x || 0) + d[0] * n); o.y = r1((+o.y || 0) + d[1] * n); }); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); borra(); } });
  function borra() { const l = L().slice(); l.splice(sel, 1); sel = null; pon(l); listas(); }
  function mete(o) { if (L().length >= 300) return aviso('Ya hay 300 cosas en la hoja: borra alguna.'); util = manoUso.util = 'sel'; curso = null; pon([...L(), o]); sel = L().length - 1; if (o.t === 'txt') fuentes().then(() => { capas = null; pinta(); }); pinta(); listas(); }
  const UT = { pincel: ['🖌️ Pincel', 'Pinta como con un rotulador. «Galleta» es la forma que se corta (si das la vuelta entera, se rellena) y «Marca», lo que queda dibujado en la masa.'], lapiz: ['✏️ Lápiz', 'Dibuja el contorno: si acabas donde empezaste, se cierra y se rellena solo.'], goma: ['⌫ Goma', 'Borra por donde pasas. Elige si borras solo lo que marca o también la galleta.'], sel: ['↖ Elegir', 'Toca algo y arrástralo. La bolita lo gira y el cuadrado cambia el tamaño.'], recta: ['╱ Recta', 'Arrastra de un punto a otro. Con Mayúsculas va en ángulos justos.'], puntos: ['⬠ Por puntos', 'Toca para poner cada esquina. Toca la primera para cerrar, o pulsa «Terminar».'], nodos: ['⋰ Mover puntos', 'Toca un trazo y mueve sus puntos uno a uno.'] };
  function ayuda() { hint.classList.remove('mal'); hint.textContent = util === 'pincel' && manoUso.rol === 'masa' && L().length && !L().some(o => o.r !== 'masa' || o.t === 'dib') ? 'Ahora elige «Marca» y píntale la cara, los botones o lo que quieras.' : UT[util][1]; }
  function archivo(fn) { const ar = el('input', { type: 'file', accept: 'image/*' }); ar.addEventListener('change', () => { const f = ar.files[0]; if (!f) return; const im = new Image(); im.onload = () => { if (!im.width) { im.width = im.height = 600; } fn(im); ar.value = ''; }; im.onerror = () => aviso('No se ha podido leer esa imagen.'); im.src = URL.createObjectURL(f); }); return ar; }
  /* empezar: hoja vacía, o una imagen para pintarle encima. Lo que había se recupera con Deshacer */
  const empieza = (l, rol) => { const habia = L().length; curso = null; sel = null; util = manoUso.util = 'pincel'; manoUso.rol = rol; pon(l); listas(); if (l.length) { hint.textContent = 'Píntale lo que quieras con «Marca» o «Galleta». Si la imagen sale muy clara o muy oscura, tócala con «Elegir» y mueve «Qué es oscuro».'; } else if (habia) hint.textContent = 'Hoja vacía. Si quieres recuperar lo de antes, pulsa «Deshacer».'; };
  const inicio = el('div', { class: 'btnrow mano-ini' }, bt('✏️ Pintar de cero', () => empieza([], 'masa')), el('label', { class: 'btn' }, '🖼️ Pintar sobre una imagen', archivo(im => empieza([{ t: 'img', img: im, x: 0, y: 0, s: 95, g: 0 }], 'linea'))));
  const nombre = o => o.t === 'dib' ? CAT.CORT_NOM[o.k] : o.t === 'form' ? K.SHAPES[o.k] : o.t === 'txt' ? 'Texto' : o.t === 'img' ? 'Imagen' : o.r === 'goma' || o.r === 'quita' ? 'Goma' : 'Trazo';
  const masa = () => L().some(o => o.t === 'dib' || o.r === 'masa' || o.t === 'img');
  function listas(todo = true) { ayuda(); utiles.innerHTML = ''; for (const [q, [t]] of Object.entries(UT)) utiles.append(bt(t, () => { if (curso) acaba(); util = manoUso.util = q; raya = null; if (q !== 'sel' && q !== 'nodos') sel = null; pinta(); listas(); }, 'st-chip' + (q === util ? ' on' : '')));
    const usa = document.activeElement; if (!todo && ctl.contains(usa) && /^(INPUT|SELECT)$/.test(usa.tagName)) return; ctl.innerHTML = ''; const fila = (t, i) => el('label', { class: 'lz-row' }, t, i), lista = (ops, x, f) => { const s = el('select', {}); for (const [q, t] of Object.entries(ops)) s.append(el('option', { value: q }, t)); s.value = x; s.addEventListener('change', () => f(s.value)); return s; }, rango = (a, b, s, x, f) => { const r = el('input', { type: 'range', min: a, max: b, step: s, value: x }), n = el('input', { type: 'number', min: a, max: b, step: s, value: x }); r.addEventListener('input', () => { n.value = r.value; f(+r.value); }); n.addEventListener('change', () => { const z = Math.max(a, Math.min(b, +n.value || 0)); n.value = r.value = z; f(z); }); return el('div', { class: 'st-r' }, r, n); };
    const o = L()[sel], de = f => z => cambia(sel, q => f(q, z));
    const chips = (ops, x, f) => el('div', { class: 'st-chips' }, ...Object.entries(ops).map(([q, t]) => { const b = bt(t, () => { f(q); pinta(); listas(); }, 'st-chip c-' + q + (q === x ? ' on' : '')); b.setAttribute('aria-pressed', q === x); return b; })), simetria = () => { const b = bt('⇋ A los dos lados a la vez', () => { manoUso.sim = !manoUso.sim; listas(); }, 'st-chip' + (manoUso.sim ? ' on' : '')); b.setAttribute('aria-pressed', manoUso.sim); return b; };
    if (util === 'goma') ctl.append(chips({ goma: 'Borrar lo que marca', quita: 'Borrar todo' }, borraQ(), z => { manoUso.borra = z; }), fila('Grosor', rango(1, 30, 0.5, manoUso.goma, z => { manoUso.goma = z; })), el('div', { class: 'st-chips' }, simetria())); else if (['pincel', 'lapiz', 'recta', 'puntos'].includes(util)) { const col = { ...MANO_COL }; if (util === 'pincel' || util === 'recta') delete col.relleno; ctl.append(chips(col, util === 'pincel' || util === 'recta' && manoUso.rol === 'relleno' ? (manoUso.rol === 'relleno' ? 'linea' : manoUso.rol) : manoUso.rol, z => { manoUso.rol = z; if (curso) curso.r = z; }), fila('Grosor', rango(0.5, 30, 0.1, grosor(), z => { if (util === 'pincel') manoUso.pin[rolP()] = z; else manoUso.gr = z; })), el('div', { class: 'st-chips' }, simetria())); if (curso) ctl.append(el('div', { class: 'btnrow' }, bt('Terminar', acaba), bt('Cerrar la forma', () => { curso.cerrado = true; acaba(); }), bt('Dejarlo', () => { curso = null; capas = null; pinta(); listas(); }))); }
    if (o) { ctl.append(el('b', {}, nombre(o))); if (o.t === 'txt') { const i = el('input', { type: 'text', value: o.texto || '', maxlength: 60 }); i.addEventListener('input', () => cambia(sel, q => { q.texto = i.value; })); const f = Object.fromEntries(K.FONTS.map(q => [q.id, q.name])); ctl.append(fila('Texto', i), fila('Letra', lista(f, o.f || 'fredoka', z => { cambia(sel, q => { q.f = z; }); fuentes().then(() => { capas = null; pinta(); }); }))); }
      if (o.t !== 'dib' && o.t !== 'img' && o.r !== 'goma' && o.r !== 'quita') { const ops = { ...MANO_ROL }; if (o.t === 'txt') delete ops.linea; ctl.append(fila('Qué hace', lista(ops, o.r || 'linea', z => { cambia(sel, q => { q.r = z; if (q.pts && z !== 'linea' && !q.recto) { q.cerrado = true; q.lleno = true; } else if (q.pts && z !== 'linea' && q.cerrado) q.lleno = true; }); listas(); }))); }
      if (o.t === 'txt' && o.r === 'masa') ctl.append(fila('Borde', rango(0, 15, 0.5, +o.gr || 0, de((q, z) => { q.gr = z; })))); if (o.pts || o.t === 'form' && (o.r || 'linea') === 'linea') ctl.append(fila('Grosor', rango(0.5, 30, 0.1, +o.gr || 2, de((q, z) => { q.gr = z; })))); if (o.t === 'form') ctl.append(fila('Forma', lista(Object.fromEntries(MANO_FORMAS.map(q => [q, K.SHAPES[q]])), o.k, z => { cambia(sel, q => { q.k = z; }); listas(); })), fila('Ancho', rango(2, 110, 0.5, o.w, de((q, z) => { q.w = z; }))), fila('Alto', rango(2, 110, 0.5, o.h, de((q, z) => { q.h = z; }))));
      if (o.t === 'img') { ctl.append(fila('Qué hace', lista({ sale: 'Sale en el diseño', calco: 'Solo para calcar encima (no sale)' }, o.r === 'calco' ? 'calco' : 'sale', z => { cambia(sel, q => { if (z === 'calco') q.r = 'calco'; else delete q.r; }); listas(); }))); if (o.r !== 'calco') ctl.append(fila('Qué es oscuro', rango(5, 95, 1, o.u ?? 55, de((q, z) => { q.u = z; })))); } ctl.append(fila('Tamaño %', rango(5, 400, 1, +o.s || 100, de((q, z) => { q.s = z; }))), fila('Giro', rango(-180, 180, 1, +o.g || 0, de((q, z) => { q.g = z; }))));
      const orden = d => { const l = L().slice(), n = sel + d; if (n < 0 || n >= l.length) return; [l[sel], l[n]] = [l[n], l[sel]]; sel = n; pon(l); listas(); }; ctl.append(el('div', { class: 'btnrow' }, bt('Copiar', () => { const c = copiaV(o); c.x = r1((+c.x || 0) + 6); c.y = r1((+c.y || 0) + 6); mete(c); }), bt('Copiar al otro lado', () => { const c = copiaV(o); c.x = -(+c.x || 0); c.g = -(+c.g || 0); c.e = !c.e; mete(c); }), bt('Espejo', () => cambia(sel, q => { q.e = !q.e; })), bt('Centrar', () => cambia(sel, q => { q.x = 0; })), bt('Más delante', () => orden(1)), bt('Más atrás', () => orden(-1)), ...(o.pts && util !== 'nodos' ? [bt('Mover puntos', () => { util = manoUso.util = 'nodos'; pinta(); listas(); })] : []), bt('Borrar', borra))); }
    const rolF = () => masa() ? 'linea' : 'masa', fo = lista(Object.fromEntries(MANO_FORMAS.map(q => [q, K.SHAPES[q]])), manoUso.forma, z => { manoUso.forma = z; }), di = lista(CAT.CORT_NOM, 'conejo', () => {}), ar = archivo(im => mete({ t: 'img', img: im, x: 0, y: 0, s: 90, g: 0 }));
    ctl.append(el('div', { class: 'mano-mas' }, el('b', {}, 'Añadir'), el('div', { class: 'btnrow' }, fo, bt('＋ Forma', () => mete({ t: 'form', k: manoUso.forma, x: 0, y: 0, w: masa() ? 24 : 90, h: masa() ? 24 : 90, g: 0, gr: 2, r: rolF() }))), el('div', { class: 'btnrow' }, di, bt('＋ Dibujo', () => mete({ t: 'dib', k: di.value, x: 0, y: 0, s: masa() ? 40 : 100, g: 0 }))), el('div', { class: 'btnrow' }, bt('＋ Texto', () => mete({ t: 'txt', texto: 'Ana', x: 0, y: 0, s: 100, g: 0, r: 'relleno' })), el('label', { class: 'btn' }, '＋ Imagen', ar)))); }
  const gr = bt('⛶ Más grande', () => { const g = box.classList.toggle('grande'); gr.textContent = g ? '✕ Cerrar' : '⛶ Más grande'; document.body.classList.toggle('st-tapa', g); requestAnimationFrame(pinta); }, 'ghost st-gr'), des = bt('↶ Deshacer', () => mueveHisto(-1), 'ghost h-des'), reh = bt('↷ Rehacer', () => mueveHisto(1), 'ghost h-reh'); des.title = 'Deshacer (Ctrl + Z)'; reh.title = 'Rehacer (Ctrl + Y)'; des.disabled = reh.disabled = true;
  box.elegido = x => { if (x != null) { sel = +x; listas(); pinta(); } return sel == null ? null : String(sel); };
  box.append(el('summary', {}, p.label), el('div', { class: 'st-caja' }, inicio, el('div', { class: 'btnrow st-barra' }, des, reh, gr), el('div', { class: 'lz-wrap' }, cv), utiles, hint, ctl)); document.body.classList.remove('st-tapa');
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('grande')) gr.click(); }); box.addEventListener('toggle', () => { if (box.open) requestAnimationFrame(pinta); else if (box.classList.contains('grande')) gr.click(); });
  lienzos.add(() => { if (v[p.k] !== vista) { vista = v[p.k]; capas = null; if (!L()[sel]) sel = null; if (!L().length && !curso) { util = manoUso.util = 'pincel'; manoUso.rol = 'masa'; } if (!ctl.contains(document.activeElement)) listas(); } requestAnimationFrame(pinta); }); window.addEventListener('resize', () => { if (cv.isConnected) pinta(); });
  listas(); fuentes().then(() => requestAnimationFrame(() => { capas = null; pinta(); })); return box;
}
const MANO_FORMAS = ['circulo', 'ovalo', 'corazon', 'estrella', 'flor', 'nube', 'cuadrado', 'rect', 'capsula', 'hexagono', 'octogono', 'arco', 'gota', 'ondulado', 'escudo', 'lazo', 'huella', 'hueso', 'pez', 'arbol', 'bola', 'campana', 'casa', 'conejo', 'galleta', 'zanahoria'];

/* ---------- deshacer y rehacer ----------
   Copias de los valores del modelo (las imágenes van por referencia). Los cambios seguidos en menos de medio segundo cuentan como uno. */
const historia = {}; let apTimer = null; const imgIds = new WeakMap(); let imgSeq = 0;
const huellaV = v => JSON.stringify(v, (k, x) => { if (esImg(x)) { if (!imgIds.has(x)) imgIds.set(x, ++imgSeq); return 'img' + imgIds.get(x); } return x; });
const copiaV = x => esImg(x) ? x : Array.isArray(x) ? x.map(copiaV) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, copiaV(y)])) : x;
function histo(m) { const h = historia[m.id] || (historia[m.id] = { pila: [], i: -1 }); if (h.i < 0) { h.pila = [copiaV(vals(m))]; h.i = 0; } document.querySelectorAll('#btn-deshacer,.h-des').forEach(b => { b.disabled = h.i <= 0; }); document.querySelectorAll('#btn-rehacer,.h-reh').forEach(b => { b.disabled = h.i >= h.pila.length - 1; }); return h; }
function apuntaYa(m) { clearTimeout(apTimer); apTimer = null; const h = histo(m), v = vals(m); if (huellaV(h.pila[h.i]) !== huellaV(v)) { h.pila.length = h.i + 1; h.pila.push(copiaV(v)); if (h.pila.length > 60) h.pila.shift(); h.i = h.pila.length - 1; } histo(m); }
function apunta(m) { clearTimeout(apTimer); apTimer = setTimeout(() => apuntaYa(m), 450); }
function mueveHisto(d) { const m = state.model; if (!m) return; if (apTimer) apuntaYa(m); const h = histo(m), i = h.i + d; if (i < 0 || i >= h.pila.length) return; h.i = i; state.values[m.id] = copiaV(h.pila[i]);
  /* el formulario se rehace entero: se guarda lo que se veía (altura, editor ampliado, lo elegido y el dibujo) para que nada salte */
  const f = $('#params'), a = f.querySelector('.st'), g = a && a.classList.contains('grande'), s = a && a.elegido && a.elegido(), c0 = a && a.querySelector('.st-cv'), y = window.scrollY; f.style.minHeight = f.offsetHeight + 'px'; buildForm(m); const b = f.querySelector('.st');
  if (b && c0 && c0.width) { const c = b.querySelector('.st-cv'); c.width = c0.width; c.height = c0.height; c.getContext('2d').drawImage(c0, 0, 0); } if (b && s) b.elegido(s); if (b && g) b.querySelector('.st-gr').click(); window.scrollTo(0, y); setTimeout(() => { f.style.minHeight = ''; }, 900); histo(m); clearTimeout(timer); timer = setTimeout(regenerate, 280); }

/* ---------- medidas propias: guarda con nombre los números y opciones de un modelo (sin fotos ni textos) en este navegador ---------- */
const leeMedidas = () => { try { return JSON.parse(localStorage.getItem('t3d-medidas') || '{}'); } catch (e) { return {}; } };
function pintaMedidas(m) {
  const box = $('#medidas'); box.innerHTML = ''; const todas = leeMedidas(), mias = todas[m.id] || {}, noms = Object.keys(mias).sort();
  const guarda = () => { todas[m.id] = mias; try { localStorage.setItem('t3d-medidas', JSON.stringify(todas)); return true; } catch (e) { showErr('Este navegador no deja guardar las medidas.'); return false; } };
  const lista = el('select', {}, el('option', { value: '' }, noms.length ? 'Elige unas medidas guardadas…' : 'Todavía no has guardado ninguna')); for (const n of noms) lista.append(el('option', { value: n }, n));
  const nombre = el('input', { type: 'text', placeholder: 'Nombre, p. ej. «Bola de Aurora»', maxlength: 40 }); const b = (t, fn) => { const x = el('button', { type: 'button', class: 'ghost' }, t); x.addEventListener('click', fn); return x; };
  const abierto = box.open;
  box.append(el('summary', {}, 'Mis medidas'), el('div', { class: 'btnrow' }, lista, b('Usar', () => { const e = mias[lista.value]; if (!e) return; const v = vals(m); for (const p of m.params) if (p.k in e) v[p.k] = e[p.k]; buildForm(m); schedule(); }), b('Borrar', () => { if (!mias[lista.value]) return; delete mias[lista.value]; if (guarda()) pintaMedidas(m); })),
    el('div', { class: 'btnrow' }, nombre, b('Guardar estas medidas', () => { const n = nombre.value.trim(); if (!n) { nombre.focus(); return; } const v = vals(m), e = {}; for (const p of m.params) if (['num', 'sel', 'chk'].includes(p.type)) e[p.k] = v[p.k]; mias[n] = e; if (guarda()) pintaMedidas(m); })));
  box.open = abierto;
}

/* ---------- generación ---------- */
let timer = null, running = false, again = false;
function schedule() { if (state.model) apunta(state.model); clearTimeout(timer); timer = setTimeout(regenerate, 280); }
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
      res.parts.forEach(p => { const c = cols[p.de || p.name]; if (c) p.color = c; });
      const hayLuz = res.parts.some(p => p.mesh.luz); if (!hayLuz && state.encendida) { state.encendida = false; $('#btn-luz').classList.remove('on'); $('#viewer').classList.remove('noche'); }
      $('#btn-luz').classList.toggle('hidden', !hayLuz); const hayMontaje = res.parts.some(p => p.montaje); $('#btn-frente').classList.toggle('hidden', !hayLuz && !hayMontaje); $('#btn-montada').classList.toggle('hidden', !hayMontaje);
      state.result = res; showMeshes(res.parts); renderLayers(res.parts);
      const imp = $('#dl-impresora'); imp.classList.toggle('hidden', !res.placas); if (res.placas) { try { imp.querySelector('select').value = localStorage.getItem('t3d-impresora') || 'A1'; } catch (e) { } }
      const note = [m.note, res.note].filter(Boolean).join(' '); $('#m-note').textContent = note; $('#m-note').classList.toggle('hidden', !note);
      if (!res.parts.length) showErr('Con estos valores no sale ninguna pieza. Revisa el texto o la imagen.');
    }
  } catch (e) { console.error(e); if (state.model === m && !again) showErr(/^La hoja está vacía/.test(e.message) ? 'La hoja está vacía: pinta algo en ella y aquí verás cómo queda.' : 'No se ha podido generar: ' + (e.message || e)); }
  finally { running = false; if (again) regenerate(); else $('#busy').classList.add('hidden'); }
}
function showErr(t) { $('#err').textContent = t; $('#err').classList.remove('hidden'); }
function hideErr() { $('#err').classList.add('hidden'); }
const MUESTRAS = [['#ffffff', 'Blanco'], ['#1d1e23', 'Negro'], ['#3a8fe8', 'Azul'], ['#1f3a7a', 'Azul marino'], ['#d8262f', 'Rojo'], ['#f27a2a', 'Naranja'], ['#f5c52b', 'Amarillo'], ['#2fa36b', 'Verde'], ['#ef6f9c', 'Rosa'], ['#8c9096', 'Gris'], ['#8e1b34', 'Granate'], ['#a5d8df', 'Celeste']];
function renderLayers(parts) {
  const box = $('#layers'); box.innerHTML = ''; const cols = state.colors[state.model.id];
  /* las piezas repetidas (p. ej. 20 placas de nombre) comparten un solo color: 'de' dice de qué son */
  const vistos = new Set();
  parts.forEach(p => { const de = p.de || p.name; if (p.de) { if (vistos.has(de)) return; vistos.add(de); }
    const c = el('input', { type: 'color', value: p.color }); c.addEventListener('input', () => { cols[de] = c.value; parts.forEach((q, j) => { if (q === p || (p.de && q.de === de)) { q.color = c.value; meshes[j] && meshes[j].material.color.set(c.value); } }); });
    box.append(el('div', { class: 'layer' }, c, el('span', {}, de), el('small', {}, p.z1 !== undefined ? `${p.z0.toFixed(1)}–${p.z1.toFixed(1)} mm` : '')));
    if (state.model.muestras) { const f = el('div', { class: 'muestras' }); for (const [h, n] of MUESTRAS) { const b = el('button', { type: 'button', title: n }); b.style.background = h; b.addEventListener('click', () => { c.value = h; c.dispatchEvent(new Event('input')); }); f.append(b); } box.append(f); } });
  if (state.model.muestras) box.append(el('p', { class: 'muted small' }, 'El mismo color en dos sitios = un filamento menos.'));
}
async function download() {
  const r = state.result, m = state.model; if (!r || !r.parts.length) return; const btn = $('#btn-dl'); btn.disabled = true; $('#dl-msg').textContent = 'Preparando archivos…';
  try {
    const v = vals(m); const tag = String(v.texto || v.nombre || v.nombre1 || v.usuario || v.letra || '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 24);
    const base = m.id + (tag ? '-' + tag : '');
    const readme = `${m.name}\nGenerado con Taller 3D.\n\n${base}.3mf: cada capa es una pieza con su color (asígnale filamento en el laminador).\n${base}.stl: {STL}\n\nPiezas:\n` + r.parts.map(p => `- ${p.name}${p.z1 !== undefined ? ` (z ${p.z0}–${p.z1} mm)` : ''}`).join('\n') + '\n';
    const impresora = $('#dl-impresora select').value; try { localStorage.setItem('t3d-impresora', impresora); } catch (e) { }
    const readme2 = r.placas ? readme.replace('cada capa es una pieza con su color (asígnale filamento en el laminador).', `proyecto de Bambu Studio (${impresora}) repartido en placas: ` + r.placas.map((p, i) => `${i + 1}) ${p.nombre}`).join(', ') + '.') : readme;
    const { blob, bambu } = await Engine.zip({ parts: partsColocadas(r.parts).map(p => ({ name: p.name, color: p.color, mesh: p.mesh })), title: m.name, base, readme: readme2, placas: r.placas, impresora });
    $('#dl-msg').textContent = await saveFile(base + '.zip', blob) + (bambu && bambu !== 'ok' ? ' Ojo: no se han podido bajar los ajustes de Bambu, así que el 3MF va sin placas (' + bambu + ').' : '');
  } catch (e) { console.error(e); $('#dl-msg').textContent = 'Error al crear los archivos: ' + (e.message || e); }
  btn.disabled = false;
}

/* ---------- visor three.js ---------- */
let luces = () => { }, renderer, scene, camera, controls, meshes = [], group, raf = 0, grid;
function initViewer() {
  if (renderer) return;
  const box = $('#viewer'); renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); box.append(renderer.domElement);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(35, 1, 1, 5000); camera.up.set(0, 0, 1);
  const he = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.75); scene.add(he); const d1 = new THREE.DirectionalLight(0xffffff, 0.75); d1.position.set(80, -120, 200); scene.add(d1); const d2 = new THREE.DirectionalLight(0xffffff, 0.3); d2.position.set(-150, 100, 80); scene.add(d2); const d3 = new THREE.DirectionalLight(0xffffff, 0.55); d3.position.set(40, 60, -200); scene.add(d3); const d4 = new THREE.DirectionalLight(0xffffff, 0); d4.position.set(30, -200, 50); scene.add(d4);
  /* en los regalos de San Valentín, luz neutra de frente: los colores se ven como son también en las piezas de pie */
  luces = con => { he.groundColor.set(con ? 0xe2e0de : 0x8899aa); he.intensity = con ? 0.52 : 0.75; d1.intensity = con ? 0.36 : 0.75; d4.intensity = con ? 0.22 : 0; };
  grid = new THREE.GridHelper(400, 40, 0xb8c2c8, 0xcfd6da); grid.rotation.x = Math.PI / 2; scene.add(grid);
  group = new THREE.Group(); scene.add(group);
  controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
  new ResizeObserver(resize).observe(box); resize();
  $('#btn-top').onclick = () => fit(true); $('#btn-iso').onclick = () => fit(false); $('#btn-atras').onclick = () => fit('atras'); $('#btn-frente').onclick = () => { if (!state.montada && state.result && state.result.parts.some(p => p.montaje)) setMontada(true); fit('frente'); };
  $('#btn-montada').onclick = () => setMontada(!state.montada); $('#btn-montada').classList.toggle('on', state.montada);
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
function setMover(on) { mover = on; if (on && state.montada && state.result && state.result.parts.some(p => p.montaje)) setMontada(false); $('#btn-mover').classList.toggle('on', on); controls.enableRotate = !on; renderer.domElement.style.cursor = on ? 'grab' : ''; }
/* montada: las piezas en su sitio, como quedan en la mesa (solo en la vista; se descargan tumbadas para imprimir) */
function setMontada(on) { state.montada = on; $('#btn-montada').classList.toggle('on', on); if (on && mover) setMover(false); if (state.result) { state.refit = true; showMeshes(state.result.parts); } }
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
let refs = null;
function showMeshes(parts) {
  for (const m of meshes) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } meshes = [];
  for (const p of parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.mesh.pos instanceof Float32Array ? p.mesh.pos : Float32Array.from(p.mesh.pos), 3)); g.setIndex(new THREE.BufferAttribute(p.mesh.idx instanceof Uint32Array ? p.mesh.idx : Uint32Array.from(p.mesh.idx), 1));
    /* encendida: cada vértice brilla según la luz que deja pasar su grosor (luz cálida) */
    const conLuz = !!(state.encendida && p.mesh.luz && p.mesh.luz.length * 3 === g.attributes.position.array.length);
    if (conLuz) { const b = p.mesh.luz, col = new Float32Array(b.length * 3); for (let i = 0; i < b.length; i++) { const v = 0.04 + 0.96 * b[i]; col[i * 3] = v; col[i * 3 + 1] = v * 0.82; col[i * 3 + 2] = v * 0.55; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals();
    let mat; if (conLuz) mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    else mat = new THREE.MeshStandardMaterial({ color: state.encendida ? new THREE.Color(p.color).multiplyScalar(0.25) : p.color, roughness: 0.62, metalness: 0.02, flatShading: false });
    const mesh = new THREE.Mesh(ng, mat); if (state.montada && p.montaje) { mesh.matrixAutoUpdate = false; mesh.matrix.fromArray(p.montaje); } group.add(mesh); meshes.push(mesh); }
  /* objeto de referencia (lápiz, pajita…): solo se ve, no se descarga ni cuenta en las medidas */
  if (refs) { scene.remove(refs); refs.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); refs = null; }
  const rf = state.montada && state.result && state.result.parts === parts && state.result.ref; if (rf && rf.length) { refs = new THREE.Group(); for (const p of rf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.mesh.pos, 3)); g.setIndex(new THREE.BufferAttribute(p.mesh.idx, 1)); const n = g.toNonIndexed(); g.dispose(); n.computeVertexNormals(); refs.add(new THREE.Mesh(n, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 }))); } scene.add(refs); }
  grupos = agrupar(parts); aplicarOffsets();
  if (state.refit) { fit(false); state.refit = false; }
}
function fit(top) {
  if (top === 'frente' && meshes[0]) { /* de frente a la primera foto: 'frente' dice hacia qué lado mira la pieza */
    const f = state.result && state.result.frente; if (f === 'arriba') return fit(true);
    const redonda = typeof f === 'number', b = new THREE.Box3().setFromObject(redonda ? meshes[0] : group), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), a = redonda ? f : -Math.PI / 2;
    const d = Math.max(s.z, redonda ? s.x : s.x / Math.max(0.5, camera.aspect), 20) / Math.tan(camera.fov * Math.PI / 360) * (state.model && state.model.muestras ? 0.6 : 0.7) + s.y / 2; camera.position.set(c.x + d * Math.cos(a), c.y + d * Math.sin(a), c.z + d * 0.04); controls.target.copy(c); camera.near = d / 100; camera.far = d * 20; camera.updateProjectionMatrix(); controls.update(); return; }
  const conRef = !!(refs && state.model && state.model.grupo === 'cortador'), bb = new THREE.Box3().setFromObject(group); if (bb.isEmpty()) return; if (conRef) bb.expandByObject(refs); const c = bb.getCenter(new THREE.Vector3()); const s = bb.getSize(new THREE.Vector3()); const pie = state.model && state.model.muestras && state.montada && !(state.result && state.result.tumbado), plano = !pie && (!refs || conRef) && !!(state.model && state.model.muestras && state.result && state.result.tumbado), r = plano ? Math.max(s.x * 0.84 / camera.aspect, s.y * 0.95, 14) : pie ? Math.max(s.z * 1.12, s.x * 1.06 / Math.min(1.5, camera.aspect), s.y * 0.8, 20) : Math.max(s.x, s.y, s.z * 1.5, 20) * (refs ? Math.max(1.4, Math.min(1.9, 1.5 / camera.aspect)) : 1);   /* con el lápiz o la pajita puestos, un poco más lejos */
  const dist = r / Math.tan(camera.fov * Math.PI / 360) * 0.75;
  /* 'atras': desde detrás si la pieza está de pie; si no, desde abajo, como si se le diera la vuelta (el texto de atrás se lee al derecho) */
  if (top === 'atras' && pie) camera.position.set(c.x - dist * 0.34, c.y + dist * 0.94, c.z + dist * 0.36); else if (top === 'atras') camera.position.set(c.x, c.y + 0.001, c.z - dist); else if (top) camera.position.set(c.x, c.y - 0.001, c.z + dist); else if (pie) camera.position.set(c.x + dist * 0.3, c.y - dist * 0.98, c.z + dist * 0.34); else if (state.result && state.result.tumbado) camera.position.set(c.x, c.y - dist * 0.42, c.z + dist * 0.95); else camera.position.set(c.x + dist * 0.35, c.y - dist * 0.75, c.z + dist * 0.6);
  controls.target.copy(c); camera.near = dist / 100; camera.far = dist * 20; camera.updateProjectionMatrix(); controls.update();
}
function openModel(id) {
  const m = MODELS[id]; if (state.model !== m) seg = sel = 0; state.model = m; show('view-editor');
  const c = state.cat && state.cat.models.includes(id) ? state.cat : CATEGORIES.find(c => c.models.includes(id));
  crumbs([{ label: 'Inicio', href: '#inicio' }, { label: c.name, href: '#' + c.id }, { label: m.name }]);
  $('#m-title').textContent = m.name; $('#m-desc').textContent = m.desc; $('#dl-msg').textContent = ''; $('#m-fallo').href = '#mejoras-' + id; $('#enlace').classList.add('hidden');
  thumbQ = []; initViewer(); luces(!!m.muestras); if (!raf) loop(); state.refit = true; resize(); traeGrupo(m); buildForm(m); regenerate();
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

/* ---------- diseños hechos y enlaces para compartir ---------- */
/* abre un modelo con unos valores dados; lo que no venga queda como de fábrica */
function ponDiseno(m, valores, colores = {}) { const base = defaults(m); for (const p of m.params) if (p.k in valores) base[p.k] = valores[p.k]; state.values[m.id] = base; state.colors[m.id] = colores; delete state.offsets[m.id]; if (m.grupo) delete compartido[m.grupo]; if (location.hash === '#m-' + m.id) openModel(m.id); else location.hash = '#m-' + m.id; }
let galTema = null; const galMini = new Map(); let galTurno = 0;
function galeria(c) {
  const caja = $('#cat-galeria'); caja.innerHTML = ''; const G = c.id === 'cortadores' ? CAT.CORT_GAL : []; caja.classList.toggle('hidden', !G.length); if (!G.length) return;
  const chips = el('div', { class: 'chips' }), g = el('section', { class: 'grid models' }); galTema = galTema || 'navidad';
  const pinta = async () => { const n = ++galTurno; chips.innerHTML = ''; for (const [k, t] of Object.entries(CAT.CORT_GAL_TEMA)) { const b = el('button', { type: 'button', class: 'chip' + (k === galTema ? ' on' : '') }, t); b.addEventListener('click', () => { galTema = k; pinta(); }); chips.append(b); }
    g.innerHTML = ''; const L = G.map((d, i) => [d, i]).filter(([d]) => d[1] === galTema), cajas = L.map(([d, i]) => { const th = el('div', { class: 'thumb' }, '…'), a = el('a', { class: 'card', href: '#m-' + d[2] }, th, el('div', { class: 't' }, el('b', {}, d[0]), el('span', {}, MODELS[d[2]].name))); a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.button) return; e.preventDefault(); ponDiseno(MODELS[d[2]], d[3]); }); g.append(a); return [th, d, i]; });
    while (thumbBusy && n === galTurno) await new Promise(r => setTimeout(r, 200));   /* primero las de los modelos */
    for (const [th, d, i] of cajas) { if (n !== galTurno || !th.isConnected || $('#view-cat').classList.contains('hidden')) return; try { if (!galMini.has(i)) galMini.set(i, await Engine.thumb(MODELS[d[2]], { ...defaults(MODELS[d[2]]), ...d[3] })); const cv = el('canvas', { width: 240, height: 180 }); cv.getContext('2d').drawImage(galMini.get(i), 0, 0); th.innerHTML = ''; th.append(cv); } catch (e) { console.warn('diseño', d[0], e); th.textContent = '🧩'; } } };
  caja.append(el('div', { class: 'cat-head gal-head' }, el('h2', {}, 'Diseños listos para abrir'), el('p', {}, 'Abre uno y cámbialo a tu gusto: el tamaño, el nombre o el dibujo.')), chips, g); pinta();
}
/* enlace: lleva dentro el modelo y solo lo que se ha cambiado. No pasa por ningún servidor: va detrás de la almohadilla. Las imágenes subidas no caben */
const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pasa = async (u, x) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(x)).arrayBuffer());
async function hazEnlace(m) {
  const v = vals(m), d = defaults(m), o = {}; let fotos = 0; const sinImg = x => { if (esImg(x)) return undefined; if (Array.isArray(x)) return x.filter(q => { const f = q && typeof q === 'object' && Object.values(q).some(esImg); if (f) fotos++; return !f; }).map(sinImg); if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([, y]) => !esImg(y)).map(([k, y]) => [k, sinImg(y)])); return x; };
  for (const p of m.params) { if (p.type === 'img') { if (v[p.k] !== d[p.k] && (!p.show || p.show(v))) fotos++; continue; } if (p.type === 'lienzo') { if ((v[p.k] || []).some(l => l.img && l.img !== demo('foto'))) fotos++; continue; } if (huellaV(v[p.k]) !== huellaV(d[p.k])) o[p.k] = sinImg(v[p.k]); }
  const c = state.colors[m.id] || {}, t = new TextEncoder().encode(JSON.stringify([m.id, o, ...(Object.keys(c).length ? [c] : [])]));
  let q; try { q = 'z' + b64(await pasa(t, new CompressionStream('deflate-raw'))); } catch (e) { q = 'j' + b64(t); } return { url: location.origin + location.pathname + '#ver-' + q, fotos };
}
/* lo que llega en un enlace no es de fiar: cada ajuste se comprueba contra lo que admite el modelo */
function limpiaEnlace(m, o) {
  const num = (x, a, b) => Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : undefined, txt = (x, n = 400) => typeof x === 'string' ? x.slice(0, n) : undefined, out = {};
  const suelto = (x, h = 0) => typeof x === 'number' ? num(x, -5000, 5000) : typeof x === 'boolean' ? x : typeof x === 'string' ? x.slice(0, 200) : h > 5 || !x ? undefined : Array.isArray(x) ? x.slice(0, 400).map(y => suelto(y, h + 1)).filter(y => y !== undefined) : typeof x === 'object' ? Object.fromEntries(Object.entries(x).slice(0, 80).filter(([k]) => /^\w{1,40}$/.test(k) && k !== '__proto__').map(([k, y]) => [k, suelto(y, h + 1)]).filter(([, y]) => y !== undefined)) : undefined;
  const cosa = q => { const r = suelto(q); if (!r || !['dib', 'form', 'txt', 'trazo'].includes(r.t)) return null; for (const k of ['x', 'y', 'g', 's', 'gr', 'w', 'h']) if (k in r) { r[k] = num(r[k], k === 'x' || k === 'y' || k === 'g' ? -400 : 0.1, 600); if (r[k] === undefined) return null; } if (r.t === 'form' && !(Object.hasOwn(K.SHAPES, r.k) && r.w && r.h) || r.t === 'dib' && !Object.hasOwn(CAT.CORT_NOM, r.k)) return null; if (r.t === 'txt' && (typeof r.texto !== 'string' || r.f && !K.FONTS.some(f => f.id === r.f))) return null; if (r.t === 'trazo') { if (!Array.isArray(r.pts) || !r.pts.length || !r.pts.every(a => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite))) return null; } return r; };
  for (const p of m.params) { if (!o || !Object.hasOwn(o, p.k)) continue; const x = o[p.k]; let y; if (p.type === 'num') y = num(x, p.min, p.max); else if (p.type === 'sel') y = Object.hasOwn(p.opts, String(x)) ? numVal(p, String(x)) : undefined; else if (p.type === 'chk') y = !!x; else if (p.type === 'font') y = K.FONTS.some(f => f.id === x) ? x : undefined; else if (p.type === 'text' || p.type === 'area') y = txt(x, 2000); else if (p.type === 'fecha') y = /^\d{4}-\d\d-\d\d$/.test(x) ? x : undefined; else if (p.type === 'mano') y = Array.isArray(x) ? x.slice(0, 300).map(cosa).filter(Boolean) : undefined; else if (p.type === 'sitio') y = x && typeof x === 'object' && !Array.isArray(x) ? suelto(x) : undefined; if (y !== undefined) out[p.k] = y; } return out;
}
async function abreEnlace(s) {
  try { let u = deB64(s.slice(1)); if (s[0] === 'z') u = await pasa(u, new DecompressionStream('deflate-raw')); if (u.length > 400000) throw new Error('demasiado grande'); const [id, o, c] = JSON.parse(new TextDecoder().decode(u)), m = Object.hasOwn(MODELS, id) ? MODELS[id] : null; if (!m || m.soon) throw new Error('modelo desconocido');
    const col = {}; for (const [k, x] of Object.entries(c || {}).slice(0, 60)) if (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) col[k.slice(0, 80)] = x; history.replaceState(null, '', '#m-' + id); ponDiseno(m, limpiaEnlace(m, o), col); $('#dl-msg').textContent = 'Diseño abierto desde un enlace. Cámbialo sin miedo: el original no se toca.';
  } catch (e) { console.warn('enlace', e); history.replaceState(null, '', '#inicio'); openHome(); alert2('Ese enlace está cortado o no es de un diseño de Taller 3D. Pide que te lo manden otra vez.'); }
}
function alert2(t) { const d = el('div', { class: 'aviso-enlace', role: 'alert' }, t, el('button', { type: 'button', class: 'ghost' }, 'Vale')); d.querySelector('button').addEventListener('click', () => d.remove()); document.body.append(d); }
/* compartir la web entera: en el móvil abre WhatsApp y demás con el texto puesto; en el ordenador lo copia */
async function compartirWeb() {
  const b = $('#btn-web'), url = location.origin + location.pathname, text = 'Mira Taller 3D: eliges un diseño, le pones tu nombre y lo descargas para imprimirlo en 3D. Hay llaveros, toppers, cortadores de galletas, lámparas y regalos. Es gratis y sin registrarse.', movil = navigator.share && matchMedia('(pointer: coarse)').matches;
  if (movil) { try { await navigator.share({ title: 'Taller 3D', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = '✓ Texto y enlace copiados: pégalos donde quieras'; setTimeout(() => { b.textContent = '📣 Compartir Taller 3D'; }, 4000); } catch (e) { alert2(text + ' ' + url); }
}
async function compartir() {
  const m = state.model; if (!m) return; const { url, fotos } = await hazEnlace(m), caja = $('#enlace'); caja.innerHTML = ''; const i = el('input', { type: 'text', readonly: '', 'aria-label': 'Enlace del diseño' }); i.value = url; i.addEventListener('focus', () => i.select()); let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { }
  caja.append(i, el('p', { class: 'muted small' }, (ok ? 'Enlace copiado: pégalo donde quieras. ' : 'Copia este enlace y pégalo donde quieras. ') + 'Quien lo abra verá este diseño y podrá cambiar su copia.' + (fotos ? ' Ojo: las imágenes que has subido no van en el enlace. Para eso usa «Guardar diseño».' : ''))); caja.classList.remove('hidden'); if (!ok) i.focus();
}
/* ---------- guardar y abrir el diseño ----------
   Un archivo .t3d.json con el modelo, todos los valores (capas, textos, ajustes) y los colores; las imágenes van dentro. */
var esImg = x => x && typeof x === 'object' && ((typeof HTMLImageElement !== 'undefined' && x instanceof HTMLImageElement) || (typeof HTMLCanvasElement !== 'undefined' && x instanceof HTMLCanvasElement) || (typeof ImageBitmap !== 'undefined' && x instanceof ImageBitmap));
function imgDato(im) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0);
  return w * h > 1500000 ? c.toDataURL('image/jpeg', 0.95) : c.toDataURL('image/png'); }
function aGuardar(x) { if (esImg(x)) return { __img: imgDato(x) }; if (Array.isArray(x)) return x.map(aGuardar); if (x && typeof x === 'object') { const o = {}; for (const k in x) o[k] = aGuardar(x[k]); return o; } return x; }
async function deGuardado(x) { if (Array.isArray(x)) return Promise.all(x.map(deGuardado));
  if (x && typeof x === 'object') { if (typeof x.__img === 'string') return new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error('una imagen del archivo está dañada')); im.src = x.__img; });
    const o = {}; for (const k in x) o[k] = await deGuardado(x[k]); return o; } return x; }
async function guardarDiseno() {
  const m = state.model; if (!m) return; const v = vals(m);
  const datos = { app: 'Taller 3D', version: 1, modelo: m.id, nombre: m.name, fecha: new Date().toISOString(), valores: aGuardar(v), colores: state.colors[m.id] || {} };
  const tag = String(v.texto || v.nombre || v.nombre1 || v.usuario || v.letra || '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 24);
  $('#dl-msg').textContent = await saveFile(m.id + (tag ? '-' + tag : '') + '.t3d.json', new Blob([JSON.stringify(datos)], { type: 'application/json' })) + ' Ábrelo otro día con «Abrir diseño».';
}
async function abrirDiseno(file) {
  try { const d = JSON.parse(await file.text());
    /* los diseños hechos cuando las formas E–S estaban dentro de la lámpara se abren en su modelo de ahora */
    if (d && d.modelo === 'lamp-litofania' && d.valores) d.modelo = CAT.LITO.modelo[d.valores.tipo] || d.modelo; const m = MODELS[d && d.modelo];
    if (!d || d.app !== 'Taller 3D' || !m) throw new Error('no es un diseño de Taller 3D');
    const v = await deGuardado(d.valores || {}); const base = defaults(m); for (const p of m.params) if (p.k in v) base[p.k] = v[p.k]; 
    state.values[m.id] = base; state.colors[m.id] = d.colores || {}; delete state.offsets[m.id]; if (m.grupo) delete compartido[m.grupo];
    if (location.hash === '#m-' + m.id) openModel(m.id); else location.hash = '#m-' + m.id;
    $('#dl-msg').textContent = 'Diseño abierto: ' + m.name + '.';
  } catch (e) { console.error(e); showErr('No se ha podido abrir el diseño: ' + (e.message || e)); }
}
$('#btn-guardar').addEventListener('click', guardarDiseno); $('#btn-enlace').addEventListener('click', compartir); $('#btn-web').addEventListener('click', compartirWeb);
$('#btn-deshacer').addEventListener('click', () => mueveHisto(-1)); $('#btn-rehacer').addEventListener('click', () => mueveHisto(1));
/* ampliar la vista 3D: ocupa toda la ventana hasta pulsar otra vez o Escape */
const amplia = on => { $('.stage').classList.toggle('amplia', on); $('#btn-ampliar').textContent = on ? '✕ Cerrar' : '⛶ Ampliar'; };
$('#btn-ampliar').addEventListener('click', () => amplia(!$('.stage').classList.contains('amplia')));
window.addEventListener('hashchange', () => amplia(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') amplia(false);
  if ($('#view-editor').classList.contains('hidden') || !(e.ctrlKey || e.metaKey) || e.altKey) return; const t = e.target; if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /text|number|search/.test(t.type)))) return;
  const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); mueveHisto(k === 'y' || e.shiftKey ? 1 : -1); } });
$('#inp-abrir').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) abrirDiseno(f); });
window.T3DUI = { el, page, crumbs };
renderCats(); window.addEventListener('hashchange', route); route();
window.__T3D = { Engine, MODELS, defaults, makeThumb, vals };
})();
