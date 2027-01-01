/* Taller 3D — catálogo de modelos (código original) */
'use strict';
const CAT = (() => {
const { frame, or, and, sub, dilate, erode, close, outline, ring, fillHoles, bbox, extreme, shift, mirrorTo, components, font, measure, fitSize } = K;
const C = { blanco: '#F4F1EA', negro: '#2B2D42', rojo: '#E4572E', rosa: '#EF6F9C', azul: '#3D7DD8', celeste: '#7EC8E3', verde: '#3BA776', oro: '#E0B13A', lila: '#8E6CCF', marron: '#9C6B4A', gris: '#9AA0A6', naranja: '#F39237', crema: '#E9D8B4', translucido: '#F8F6F0' };

/* ---------- parámetros ---------- */
const txt = (k, label, def, o = {}) => ({ k, label, type: 'text', def, ...o });
const area = (k, label, def, o = {}) => ({ k, label, type: 'area', def, ...o });
const fnt = (k = 'fuente', label = 'Fuente', def = 'pacifico', o = {}) => ({ k, label, type: 'font', def, ...o });
const num = (k, label, def, min, max, step = 0.5, o = {}) => ({ k, label, type: 'num', def, min, max, step, unit: 'mm', ...o });
const cnt = (k, label, def, min, max, o = {}) => ({ k, label, type: 'num', def, min, max, step: 1, unit: '', ...o });
const sel = (k, label, def, opts, o = {}) => ({ k, label, type: 'sel', def, opts, ...o });
const chk = (k, label, def, o = {}) => ({ k, label, type: 'chk', def, ...o });
const fec = (k, label, def, o = {}) => ({ k, label, type: 'fecha', def, ...o });
const img = (k, label, demo = 'dibujo', o = {}) => ({ k, label, type: 'img', demo, ...o });
const shp = (def, list, k = 'forma', label = 'Forma') => sel(k, label, def, Object.fromEntries(list.map(s => [s, K.SHAPES[s]])));
const pat = (def, k = 'patron', label = 'Patrón') => sel(k, label, def, K.PATTERNS);
const HOLE = (def = 'arriba') => [sel('agujero', 'Anilla', def, { arriba: 'Arriba', izq: 'Izquierda', der: 'Derecha', abajo: 'Abajo', no: 'Sin anilla' }), num('dAg', 'Ø agujero', 4.5, 3, 8, 0.5, { show: p => p.agujero !== 'no' }), num('movAg', 'Mover anilla', 0, -100, 100, 5, { unit: '%', show: p => p.agujero !== 'no' })];
const STAND = (def = true) => chk('peana', 'Incluir peana (soporte con ranura)', def);

/* ---------- utilidades ---------- */
const lines = (s, d) => { const a = String(s ?? '').split('\n').map(t => t.trim()).filter(Boolean); return a.length ? a : [d]; };
const L = (name, mask, z0, z1, color) => ({ name, mask, z0, z1, color });
const LM = (name, mesh, color) => ({ name, mesh, color });
function tdim(t, f, width, lh) { const m = measure(t, f, lh); const s = width / m.w; return { s, w: width, h: m.h * s }; }
function imgFit(im, maxW, maxH) { const r = (im.width || 1) / (im.height || 1); let w = maxW, h = maxW / r; if (h > maxH) { h = maxH; w = maxH * r; } return { w, h }; }
/* anilla en una pestaña por fuera del borde: el agujero no recorta la figura.
   pos: arriba | izq | der | abajo | no; ya,yb: franja vertical donde buscar el borde (izq/der); mov: -100..100 % a lo largo del borde */
function holeTab(F, base, pos, d, ya, yb, mov = 0) {
  if (!pos || pos === 'no') return { base, hole: null, clear: null };
  const r = d / 2, R = r + 2.4, gap = r + 0.6, bb = bbox(F, base), k = Math.max(-1, Math.min(1, (+mov || 0) / 100)) * 0.85; let c;
  if (pos === 'izq' || pos === 'der') {
    const y = bb.cy + k * bb.bh / 2; const e = ya !== undefined && !k ? extreme(F, base, pos === 'izq' ? 'left' : 'right', ya, yb) : extreme(F, base, pos === 'izq' ? 'left' : 'right', y - 1, y + 1);
    c = [e[0] + (pos === 'izq' ? -gap : gap), e[1]];
  } else {
    const x = bb.cx + k * bb.bw / 2; const s = bb.bw; const dir = pos === 'abajo' ? 'bottom' : 'top';
    const e = k ? extreme(F, base, dir, x - 1, x + 1) : extreme(F, base, dir, bb.x0 + s * 0.38, bb.x1 - s * 0.38);
    c = [e[0], e[1] + (pos === 'abajo' ? gap : -gap)];
  }
  const hole = F.disk(c[0], c[1], r);
  const nb = sub(close(F, or(base, F.disk(c[0], c[1], R)), 1.2), hole);
  return { base: nb, hole, clear: F.disk(c[0], c[1], gap) };
}
/* lengüeta inferior + peana con ranura (en posición y0) */
function standParts(F, tabW, thick, cx, y0) {
  const len = tabW + 18, dep = Math.max(20, thick * 5);
  const blk = F.rectC(cx, y0 + dep / 2, len, dep, 3);
  const slot = F.rectC(cx, y0 + dep / 2, tabW + 0.6, thick + 0.4, 0);
  return [L('Peana', blk, 0, 2.5, C.negro), L('Peana (ranura)', sub(blk, slot), 2.5, 10, C.negro)];
}
const tabMask = (F, cx, yTop, tabW, h = 7) => F.rect(cx - tabW / 2, yTop - 1, cx + tabW / 2, yTop + h, 0.5);
function clipText(F, m, region) { return and(m, region); }
const FIT = { circulo: [.74, .58], ovalo: [.8, .6], ondulado: [.68, .52], ovalo_ondulado: [.74, .55], corazon: [.6, .42, 0, -.1], estrella: [.42, .26, 0, .1], hexagono: [.74, .55], octogono: [.74, .55],
  cuadrado: [.82, .7], rect: [.88, .74], capsula: [.8, .64], arco: [.8, .62, 0, .08], hueso: [.62, .52], pez: [.55, .55, .12], loro: [.56, .36, -.06, .08], huella: [.42, .26, 0, .16], conejo: [.62, .3, 0, .26], zanahoria: [.5, .34, .06],
  flor: [.6, .5], nube: [.7, .45, 0, .1], escudo: [.74, .5, 0, -.08], bola: [.64, .48, 0, .1], arbol: [.48, .22, 0, .26], campana: [.6, .28, 0, .14], casa: [.66, .45, 0, .22], galleta: [.48, .2, 0, .06],
  lazo: [.3, .2], copo: [.5, .22], gota: [.6, .38, 0, .28], marcapaginas: [.7, .8] };

/* ===================================================== GENERADORES ===================================================== */

/* llavero / letrero de nombre con contorno (2 o 3 colores, icono opcional) */
function gNombre(p, o = {}) {
  const f = font(p.fuente); const t = lines(p.texto, 'Maria'); const d = tdim(t, f, p.ancho);
  const b = p.borde, b2 = o.tres ? p.borde2 : 0; const iconW = o.icono ? d.h * 1.15 : 0; const R = (p.dAg || 4) / 2 + 4;
  const F = frame(p.ancho + iconW + 2 * (b + b2) + 4 * R, d.h + 2 * (b + b2) + 4 * R + (o.pie ? 6 : 0));
  const tx = iconW ? iconW / 2 + 1 : 0;
  let T = F.text(t, f, d.s, tx, 0);
  if (o.icono) { const im = p.img; const s = imgFit(im, iconW, iconW); T = or(T, IM(F, p, tx - p.ancho / 2 - 1.5 - iconW / 2, 0, s.w, s.h)); }
  let mid = close(F, dilate(F, T, b), Math.min(1.5, b));
  let base = o.tres ? close(F, dilate(F, T, b + b2), 1.5) : mid;
  if (o.pie) { const bb = bbox(F, base); const bar = F.rect(bb.x0 + 2, bb.y1 - 5, bb.x1 - 2, bb.y1, 1); base = or(base, bar); if (!o.tres) mid = base; }
  const h = holeTab(F, base, o.sinAnilla ? 'no' : p.agujero, p.dAg, undefined, undefined, p.movAg); base = h.base;
  const cl = h.clear ? (m) => sub(m, h.clear) : (m) => m;
  const hb = p.hBase, ht = p.hTexto;
  if (o.tres) return { F, layers: [L('Base', base, 0, hb, p.c1 || C.negro), L('Contorno', cl(mid), hb, hb + p.hMedio, C.blanco), L('Texto', cl(T), hb + p.hMedio, hb + p.hMedio + ht, C.rosa)] };
  return { F, layers: [L('Base', base, 0, hb, C.rosa), L('Texto', cl(T), hb, hb + ht, C.blanco)] };
}
/* nombres superpuestos */
function gSuperpuestos(p, o = {}) {
  const f1 = font(p.fuente), f2 = font(p.fuente2); const d1 = tdim(lines(p.texto, 'Elisa'), f1, p.ancho), d2 = tdim(lines(p.texto2, 'Borges'), f2, p.ancho * p.escala2);
  const H = d1.h + d2.h * 0.75; const R = (p.dAg || 4) / 2 + 4;
  const F = frame(p.ancho * 1.25 + 2 * p.borde + 4 * R, H + 2 * p.borde + 4 * R);
  const y1 = -H / 2 + d1.h / 2, y2 = y1 + d1.h / 2 + d2.h * 0.25;
  const T1 = F.text(lines(p.texto, 'Elisa'), f1, d1.s, -p.ancho * 0.08, y1), T2 = F.text(lines(p.texto2, 'Borges'), f2, d2.s, p.ancho * 0.12, y2);
  let base = close(F, dilate(F, or(T1, T2), p.borde), 1.5);
  const h = holeTab(F, base, o.sinAnilla ? 'no' : p.agujero, p.dAg, undefined, undefined, p.movAg); base = h.base;
  const cl = m => h.clear ? sub(m, h.clear) : m;
  const hb = p.hBase;
  return { F, layers: [L('Base', base, 0, hb, C.negro), L('Nombre 1', cl(sub(T1, dilate(F, T2, 0.8))), hb, hb + p.hTexto, C.lila), L('Nombre 2', cl(T2), hb, hb + p.hTexto + 0.6, C.oro)] };
}
/* placa con forma: texto 1-2 líneas, icono, borde, anilla, NFC, glaseado */
function gPlaca(p, o = {}) {
  const forma = o.forma || p.forma; const W = p.ancho, H = p.alto ?? p.ancho; const R = (p.dAg || 4) / 2 + 4;
  const F = frame(W + 4 * R, H + 4 * R);
  let S = forma === 'imagen' ? fillHoles(F, close(F, IMS(F, p, 0, 0, ...Object.values(imgFit(p.img, W, H))), 1.5)) : F.shape(forma, 0, 0, W, H);
  const fit = FIT[forma] || [.6, .45]; const bw = W * fit[0], bh = H * fit[1]; const cx = W * (fit[2] || 0), cy = H * (fit[3] || 0);
  const f1 = font(p.fuente), f2 = font(p.fuente2 || p.fuente);
  const t1 = lines(p.texto, ''), t2 = p.texto2 ? lines(p.texto2, '') : null, ic = p.icono ? [p.icono] : null;
  const m1 = measure(t1, f1), m2 = t2 ? measure(t2, f2) : null, mi = ic ? measure(ic, font('emoji')) : null;
  const k2 = p.escala2 || 0.42, gap = 0.12;
  const hTot = s => s * (m1.h + (m2 ? gap + m2.h * k2 : 0) + (mi ? mi.h * 0.9 + gap : 0));
  let s0 = Math.min(bw / m1.w, m2 ? bw / (m2.w * k2) : Infinity, bh / (hTot(1)));
  if (o.maxTexto) s0 = Math.min(s0, o.maxTexto);
  const rim = p.borde || 0;
  const h = holeTab(F, S, p.agujero, p.dAg, undefined, undefined, p.movAg); let base = h.base;
  const cl = m => h.clear ? sub(m, h.clear) : m;
  /* el texto tiene que caber entero dentro de la forma (sin pisar el borde ni el agujero): si se sale, se encoge */
  const dentro = h.clear ? sub(erode(F, S, rim + 0.8), dilate(F, h.clear, 0.6)) : erode(F, S, rim + 0.8);
  const textos = s => { let T = F.blank(), sI = s;
    if (p.conImagen && p.img) { const ih = bh * 0.55; const sz = imgFit(p.img, bw, ih); T = or(T, IM(F, p, cx, cy - bh / 2 + sz.h / 2, sz.w, sz.h)); const rest = bh - sz.h - 1.5; sI = Math.min(s, bw / m1.w, rest / (m1.h + (m2 ? gap + m2.h * k2 : 0))); }
    let y = p.conImagen && p.img ? cy - bh / 2 + bh * 0.55 + 1.5 : cy - hTot(sI) / 2;
    if (mi) { const hi = mi.h * sI * 0.9; T = or(T, F.text(ic, font('emoji'), sI * 0.9, cx, y + hi / 2)); y += hi + gap * sI; }
    if (p.texto) { T = or(T, F.text(t1, f1, sI, cx, y + m1.h * sI / 2, { bold: p.gordo || 0 })); y += m1.h * sI + gap * sI; }
    if (m2) T = or(T, F.text(t2, f2, sI * k2, cx, y + m2.h * sI * k2 / 2, { bold: p.gordo || 0 }));
    return T; };
  let T = textos(s0);
  for (let i = 0; i < 14; i++) { const n = K.count(T); if (!n || K.count(sub(T, dentro)) <= n * 0.002) break; s0 *= 0.93; T = textos(s0); }
  T = and(T, erode(F, S, rim + 0.8));   /* mismo recorte que antes (el agujero lo quita cl()) */
  const hb = p.hBase, hr = p.hRel; const layers = [];
  if (p.nfc) { const pocket = F.disk(0, 0, p.dNfc / 2 + 0.3); layers.push(L('Base', base, 0, 0.8, o.c1 || C.azul), L('Hueco NFC (pausa aquí)', sub(base, pocket), 0.8, 0.8 + p.eNfc, o.c1 || C.azul), L('Tapa', base, 0.8 + p.eNfc, Math.max(hb, 1.8 + p.eNfc), o.c1 || C.azul)); }
  else if (p.detras || p.detras2) {
    /* texto por detrás: A RAS y de otro color en las primeras capas (esa cara va contra la cama, en espejo).
       Hundido no sirve: con letra pequeña la primera capa se aplasta y cierra las letras (probado impreso).
       En relieve tampoco: quedaría colgando contra la cama. */
    const tb = [p.detras, p.detras2].filter(Boolean); const zb = Math.min(p.hAtras ?? 0.6, hb - 0.6); const gb = p.gordoAtras ?? 0.2;
    /* engrosado (0,2 mm por defecto): un trazo más fino que la boquilla no sale, y con letra pequeña se perdían las íes */
    const atras = s => and(F.text(tb, f1, s, cx, cy, { mirror: true, bold: gb }), dentro);
    let sb = fitSize(tb, f1, bw, bh), Tb = atras(sb);
    for (let i = 0; i < 14; i++) { const n = K.count(F.text(tb, f1, sb, cx, cy, { mirror: true, bold: gb })); if (!n || n - K.count(Tb) <= n * 0.002) break; sb *= 0.93; Tb = atras(sb); }
    layers.push(L('Base: cara de atrás', sub(base, Tb), 0, zb, o.c1 || C.azul), L('Texto de atrás', Tb, 0, zb, o.c2 || C.blanco), L('Base', base, zb, hb, o.c1 || C.azul));
  }
  else layers.push(L('Base', base, 0, hb, o.c1 || C.azul));
  const top = layers[layers.length - 1].z1;
  if (rim > 0) layers.push(L('Borde', cl(ring(F, S, rim)), top, top + hr, o.c2 || C.blanco));
  if (p.glaseado) layers.push(L('Glaseado', cl(ring(F, erode(F, S, 2.4), 1)), top, top + hr, C.blanco));
  layers.push(L('Texto', cl(T), top, top + hr, o.c2 || C.blanco));
  return { F, layers };
}
/* marco para chapa (llavero / imán / test) */
function gChapa(p, o = {}) {
  if (o.test) {
    const ds = [-0.6, -0.3, 0, 0.3, 0.6].map(x => +(p.dChapa + x).toFixed(1)); const sp = p.dChapa + 8;
    const F = frame(sp * ds.length, p.dChapa + 20); const layers = [];
    let rings = F.blank(), labels = F.blank(), tabs = F.blank();
    ds.forEach((d, i) => { const x = (i - (ds.length - 1) / 2) * sp; rings = or(rings, sub(F.disk(x, 0, d / 2 + 1.6), F.disk(x, 0, d / 2)));
      const ty = d / 2 + 5; tabs = or(tabs, F.rectC(x, ty, 16, 8, 2)); labels = or(labels, F.text([(ds[i] - p.dChapa >= 0 ? '+' : '') + (ds[i] - p.dChapa).toFixed(1)], font('montserrat'), 4.2, x, ty)); });
    return { F, layers: [L('Aros de prueba', or(rings, tabs), 0, p.hChapa + 1.2, C.azul), L('Etiquetas', labels, p.hChapa + 1.2, p.hChapa + 1.8, C.blanco)] };
  }
  const D = p.dChapa + p.holgura; const k = p.forma === 'circulo' ? 1 : (p.forma === 'estrella' ? 1.75 : p.forma === 'arbol' || p.forma === 'galleta' ? 1.6 : 1.22);
  const Wo = (D + 2 * p.pared) * k; const R = (p.dAg || 4) / 2 + 4;
  const F = frame(Wo + 4 * R, Wo + 4 * R);
  const fit = FIT[p.forma] || [0, 0]; const cy = p.forma === 'circulo' ? 0 : Wo * (fit[3] || 0);
  const S = or(F.shape(p.forma, 0, 0, Wo, Wo), F.disk(0, cy, D / 2 + p.pared));
  const pocket = F.disk(0, cy, D / 2), lipIn = F.disk(0, cy, D / 2 - p.labio);
  const h = holeTab(F, S, o.iman ? 'no' : p.agujero, p.dAg, undefined, undefined, p.movAg); const base = h.base;
  const fondo = o.iman ? sub(base, F.disk(0, cy, D / 2 - 3)) : base;
  const f0 = 1.2, hc = p.hChapa;
  const ztop = f0 + hc + 0.8; const layers = [L('Fondo', fondo, 0, f0, C.azul), L('Pared', sub(base, pocket), f0, f0 + hc, C.azul), L('Pestaña de sujeción', sub(base, lipIn), f0 + hc, ztop, C.azul)];
  if (p.adorno && p.adorno !== 'no') { const bb = bbox(F, S); let ad;
    if (p.adorno === 'lazo') ad = F.shape('lazo', 0, bb.y0 + Wo * 0.06, Wo * 0.55, Wo * 0.36);
    else if (p.adorno === 'acebo') ad = F.draw(c => { const x = bb.x0 + Wo * 0.2, y = bb.y0 + Wo * 0.2, r = Wo * 0.13; for (const a of [-0.5, 0.9]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(r * 0.9, 0, r, r * 0.42, 0, 0, Math.PI * 2); c.fill(); c.restore(); } });
    else ad = F.blank();
    const berries = p.adorno === 'acebo' ? F.draw(c => { const x = bb.x0 + Wo * 0.2, y = bb.y0 + Wo * 0.2, r = Wo * 0.05; for (const [dx, dy] of [[0, 0], [r * 1.6, r * 0.6], [r * 0.4, r * 1.7]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, Math.PI * 2); c.fill(); } }) : F.blank();
    const keep = dilate(F, pocket, 0.4); ad = sub(ad, keep); const be = sub(berries, keep);
    if (h.clear) { ad = sub(ad, h.clear); }
    for (const Lr of layers) Lr.mask = sub(Lr.mask, ad, be);
    layers.push(L(p.adorno === 'lazo' ? 'Lazo' : 'Hojas de acebo', ad, 0, ztop + 0.6, p.adorno === 'lazo' ? C.rojo : C.verde)); if (K.count(be)) layers.push(L('Bayas', be, 0, ztop + 1, C.rojo)); }
  return { F, layers };
}
/* llavero espejo con texto en arco */
function gEspejo(p) {
  const r0 = p.dEspejo / 2 + 0.25, R = r0 + p.banda; const F = frame(2 * R + 16, 2 * R + 16);
  const h = holeTab(F, F.disk(0, 0, R), p.agujero, p.dAg, undefined, undefined, p.movAg); const f = font(p.fuente);
  const rT = r0 + p.banda * 0.28; const sz = p.banda * 0.62;
  let T = F.blank(); if (p.texto) T = or(T, F.arcText(p.texto, f, sz, 0, 0, rT, false)); if (p.texto2) T = or(T, F.arcText(p.texto2, f, sz, 0, 0, rT + sz * 0.15, true));
  T = and(T, sub(F.disk(0, 0, R - 0.8), F.disk(0, 0, r0 + 0.6)));
  const cl = m => h.clear ? sub(m, h.clear) : m;
  return { F, layers: [L('Fondo', h.base, 0, 2, C.rojo), L('Aro (espejo dentro)', cl(sub(F.disk(0, 0, R), F.disk(0, 0, r0))), 2, 2 + p.hEspejo, C.rojo), L('Texto', cl(T), 2 + p.hEspejo, 2 + p.hEspejo + 0.8, C.blanco)] };
}
/* medallón flor con nombre en arco */
function gRosa(p) {
  const R = p.diametro / 2; const F = frame(2 * R + 16, 2 * R + 16);
  const outer = F.shape('ondulado', 0, 0, 2 * R, 2 * R); const h = holeTab(F, outer, p.agujero, p.dAg, undefined, undefined, p.movAg); const cl = m => h.clear ? sub(m, h.clear) : m;
  const cy = p.texto ? -R * 0.14 : 0; const rr = R * (p.texto ? 0.6 : 0.78); const layers = [L('Base', h.base, 0, 2.2, C.verde)];
  const rings = 5; let z = 2.2;
  for (let k = 0; k < rings; k++) { const sc = 1 - k * 0.19; const pet = F.draw(c => { c.translate(0, cy); c.rotate(k * 0.55); K.shapePath(c, 'flor', 0, 0, 2 * rr * sc, 2 * rr * sc); c.fill(); });
    const gap = F.draw(c => { c.translate(0, cy); c.rotate(k * 0.55); c.lineWidth = 0.7; const n = 8; c.beginPath(); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n + Math.PI / n; c.moveTo(0, 0); c.lineTo(Math.cos(a) * rr * sc, Math.sin(a) * rr * sc); } c.stroke(); });
    const layer = sub(pet, k < rings - 1 ? gap : F.blank(), k > 0 ? F.blank() : F.blank()); layers.push(L('Pétalos ' + (k + 1), cl(sub(layer, ring(F, layer, 0.45))), z, z + 0.9 + k * 0.15, C.rosa)); z += 0.9 + k * 0.15; }
  layers.push(L('Centro', F.draw(c => { c.translate(0, cy); c.lineWidth = 0.8; c.beginPath(); for (let a = 0; a < 6 * Math.PI; a += 0.1) { const r = rr * 0.04 * a; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); }), z, z + 0.6, C.rosa));
  if (p.texto) { const f = font(p.fuente); const T = F.arcText(p.texto, f, R * 0.2, 0, -R * 0.1, R * 0.7, true); layers.push(L('Texto', cl(and(T, erode(F, outer, 1.5))), 2.2, 3.2, C.blanco)); }
  layers.push(L('Borde', cl(ring(F, outer, 1.6)), 2.2, 3.2, C.rosa));
  return { F, layers };
}
/* abrelatas: bolsillo horizontal abierto por la punta donde entra la anilla de la lata */
const RANURA = () => [num('grosor', 'Grosor del llavero', 6.4, 4.8, 9, 0.1), num('anchoR', 'Ancho de la ranura', 16, 12, 22, 0.2), num('baseR', 'Altura inicial de la ranura', 0.8, 0.4, 2, 0.1), num('altoR', 'Alto de la ranura', 2.6, 1.6, 3.6, 0.1), num('fondoR', 'Profundidad de la ranura', 16, 10, 24, 0.5), chk('circR', 'Alivio circular en la entrada', true)];
function abreCapas(F, base, pocket, p, color, nfcPocket) {
  const f = p.baseR || 0.8, sh = p.altoR || 2.6; let T = Math.max(p.grosor || 6.4, f + sh + 1.6); const c = color || C.blanco;
  const e = p.eNfc || 1; let zN = null; if (nfcPocket) { T = Math.max(T, f + sh + 0.8 + e + 0.8); zN = T - 0.8 - e; }
  const nota = nfcPocket ? ` Pon una pausa a ${(zN + e).toFixed(1)} mm (cuando el hueco NFC queda abierto, antes de taparlo) y mete la etiqueta.` : '';
  /* con Manifold: una sola pieza maciza con la ranura y el hueco NFC restados en 3D */
  if (K.hasCSG()) {
    try {
      const s = K.subtract(K.maskSolid(F, base, 0, T), K.maskSolid(F, pocket, f, f + sh), nfcPocket ? K.maskSolid(F, nfcPocket, zN, zN + e) : null);
      return { layers: [LM('Base', K.solidMesh(s), c)], T, nota };
    } catch (err) { console.warn('abrelatas: sin Manifold, se usan capas', err); }
  }
  /* sin Manifold: la misma geometría apilando capas */
  const out = [L('Base', base, 0, f, c), L('Base (ranura)', sub(base, pocket), f, f + sh, c)];
  if (nfcPocket) { if (zN > f + sh + 0.01) out.push(L('Base (techo)', base, f + sh, zN, c)); out.push(L('Base (hueco NFC)', sub(base, nfcPocket), zN, zN + e, c), L('Base (cierre)', base, zN + e, T, c)); }
  else out.push(L('Base (techo)', base, f + sh, T, c));
  return { layers: out, T, nota };
}
const NOTA_ABRE = 'Mete la anilla de la lata en la ranura de la punta y levanta el llavero para abrirla sin usar las uñas. La ranura se imprime sin soportes (es un puente corto).';
function gAbrelatas(p) {
  const L0 = p.largo, aR = p.anchoR, Wd = Math.max(p.anchoP, aR + 4.4); const F = frame(L0 + 10, Wd + 10); const x0 = -L0 / 2, x1 = L0 / 2;
  const body = F.draw(c => { c.beginPath(); c.moveTo(x0 + Wd / 2, -Wd / 2); c.lineTo(x1 - 3, -Wd / 2); c.quadraticCurveTo(x1, -Wd / 2, x1, -Wd / 2 + 3); c.lineTo(x1, Wd / 2 - 3); c.quadraticCurveTo(x1, Wd / 2, x1 - 3, Wd / 2); c.lineTo(x0 + Wd / 2, Wd / 2); c.arc(x0 + Wd / 2, 0, Wd / 2, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill(); });
  const S = sub(body, F.disk(x0 + Wd / 2, 0, 2.6)); const pocket = F.rect(x1 - p.fondoR, -aR / 2, x1 + 3, aR / 2, 0.8);
  const S2 = p.circR ? sub(S, F.disk(x1, 0, aR * 0.28)) : S; const ab = abreCapas(F, S2, pocket, p, C.rosa);
  const f = font(p.fuente); const xa = x0 + Wd + 1, xb = x1 - 2; const tw = xb - xa; const t = lines(p.texto, 'Ana'); const sz = fitSize(t, f, tw, Wd * 0.62); const T = and(F.text(t, f, sz, (xa + xb) / 2, 0), erode(F, S2, 1.4));
  return { F, layers: [...ab.layers, L('Texto', T, ab.T, ab.T + 0.8, C.blanco)], note: NOTA_ABRE };
}
/* imagen con bordes altos (resina) */
function gResina(p) {
  const s = imgFit(p.img, p.ancho, p.ancho); const F = frame(s.w + 20, s.h + 20);
  const Lm = F.image(p.img, 0, 0, s.w, s.h, { thr: p.umbral });
  const O = fillHoles(F, close(F, dilate(F, Lm, 0.4), 2));
  const outer = dilate(F, O, p.pared);
  const h = holeTab(F, outer, p.agujero, p.dAg, undefined, undefined, p.movAg);
  const walls = or(outline(F, O, p.pared), dilate(F, and(Lm, O), 0.25));
  return { F, layers: [L('Fondo', h.base, 0, 1.6, C.marron), L('Paredes', h.clear ? sub(walls, h.hole) : walls, 1.6, 1.6 + p.hPared, C.oro)] };
}
/* topper de tarta */
function gTopper(p) {
  const f = font(p.fuente); const tn = lines(p.nombre, 'ELISA'); const dn = tdim(tn, f, p.ancho);
  const num = String(p.numero || '').trim(); const dN = num ? tdim([num], f, 1) : null; const sN = num ? dn.s * 1.7 : 0; const hN = num ? measure([num], f).h * sN : 0;
  const Ht = hN + dn.h - (num ? dn.h * 0.12 : 0); const Lp = p.largo;
  const F = frame(p.ancho + 2 * p.contorno + 10, Ht + 2 * p.contorno + Lp + 10);
  const y0 = -(Ht + Lp) / 2 + p.contorno; let T = F.blank();
  if (num) T = or(T, F.text([num], f, sN, 0, y0 + hN / 2));
  T = or(T, F.text(tn, f, dn.s, 0, y0 + Ht - dn.h / 2));
  if (p.icono) { const ic = [p.icono]; const fe = font('emoji'); const sz = dn.h * 1.1; const xi = num ? -p.ancho * 0.32 : 0; T = or(T, F.text(ic, fe, sz, xi, y0 + (num ? hN * 0.4 : -sz * 0.2))); }
  let base = close(F, dilate(F, T, p.contorno), 3);
  const xs = p.palitos == 2 ? [-p.ancho * 0.22, p.ancho * 0.22] : [0];
  for (const x of xs) { const e = extreme(F, base, 'bottom', x - 1, x + 1); const yb = e[1] - 4; const yE = yb + Lp; base = or(base, F.draw(c => { c.beginPath(); c.moveTo(x - 2.6, yb); c.lineTo(x + 2.6, yb); c.lineTo(x + 2.6, yE - 6); c.lineTo(x, yE); c.lineTo(x - 2.6, yE - 6); c.closePath(); c.fill(); })); }
  const layers = [L('Base', base, 0, p.grosor, C.rosa)]; if (p.capa > 0) layers.push(L('Texto', T, p.grosor, p.grosor + p.capa, C.blanco));
  return { F, layers };
}
/* topper circular con ventana para purpurina */
function gTopperCirc(p) {
  const R = p.diametro / 2; const f = font(p.fuente); const Lp = p.largo;
  const F = frame(2 * R + 24, 2 * R + Lp + 30);
  const cy = -Lp / 2; const D = F.disk(0, cy, R); const rim = ring(F, D, 4);
  const tn = lines(p.nombre, 'ELISA'); const dn = tdim(tn, f, 2 * R * 1.05); const Tn = F.text(tn, f, dn.s, 0, cy + R - dn.h * 0.15);
  const num = String(p.numero || '').trim(); const Tnum = num ? F.text([num], f, R * 0.95, R * 0.72, cy - R * 0.55) : F.blank();
  const T = or(Tn, Tnum); const outl = close(F, dilate(F, T, 2.5), 2);
  const e = extreme(F, or(D, outl), 'bottom', -1, 1); const stick = F.draw(c => { c.beginPath(); c.moveTo(-2.8, e[1] - 4); c.lineTo(2.8, e[1] - 4); c.lineTo(2.8, e[1] + Lp - 6); c.lineTo(0, e[1] + Lp); c.lineTo(-2.8, e[1] + Lp - 6); c.closePath(); c.fill(); });
  return { F, layers: [L('Fondo', or(D, stick), 0, 1.2, C.blanco), L('Aro (ventana)', or(rim, outl), 1.2, 5, C.rosa), L('Nombre y número', T, 5, 6.2, C.blanco)] };
}
function gPalillos(p) {
  const R = p.diametro / 2; const F = frame(2 * R + 8, 2 * R + 8); const g = p.base === 'gruesa' ? 7 : 2.6;
  const B = F.shape(p.forma, 0, 0, 2 * R, 2 * R); const tubo = sub(F.disk(0, 0, p.dPalillo / 2 + 3), F.disk(0, 0, p.dPalillo / 2 + 0.2));
  return { F, layers: [L('Base', B, 0, g, C.gris), L('Tubo', tubo, g, g + p.hTubo, C.gris)] };
}
function gSoporteFoto(p) {
  const f = font(p.fuente); const t = lines(p.texto, 'ELISA'); const d = tdim(t, f, p.ancho - 10);
  const dep = d.h + 14; const F = frame(p.ancho + 6, dep + 6);
  const B = F.rectC(0, 0, p.ancho, dep, 3); const ys = -dep / 2 + 5; const slot = F.rect(-p.ancho / 2 + 4, ys - 0.9, p.ancho / 2 - 4, ys + 0.9);
  const T = F.text(t, f, d.s, 0, dep / 2 - d.h / 2 - 3);
  return { F, layers: [L('Base', B, 0, 2, C.azul), L('Cuerpo con ranura', sub(B, slot), 2, p.alto, C.azul), L('Texto', and(T, erode(F, B, 1)), p.alto, p.alto + 1.2, C.blanco)] };
}
/* marco: cuadro con peana o portafotos colgante; foto deslizable */
function gMarco(p, o = {}) {
  const fw = p.fotoAncho, fh = p.fotoAlto, b = p.borde; const W = fw + 2 * b, H = fh + 2 * b + (p.texto ? b * 0.9 : 0);
  const tabW = Math.min(W * 0.5, 60); const st = p.peana && !o.colgar;
  const F = frame(W + 10, H + (st ? 34 : 14));
  const cy = st ? -14 : 4; const forma = p.forma;
  const Sout = F.shape(forma, 0, cy, W, H); const yTopPhoto = cy - H / 2 + b;
  const win = F.shape(forma === 'arco' ? 'arco' : forma === 'corazon' ? 'corazon' : 'rect', 0, yTopPhoto + fh / 2, fw - 6, fh - 6);
  const slide = F.rect(-fw / 2 - 0.3, cy - H / 2 - 5, fw / 2 + 0.3, yTopPhoto + fh + 0.3, 0);
  let back = Sout, cl = m => m;
  if (o.colgar) { const h = holeTab(F, Sout, 'arriba', 4); back = h.base; cl = m => h.clear ? sub(m, h.clear) : m; }
  const layers = [L('Trasera', back, 0, 1.4, C.blanco), L('Separador (la foto entra por arriba)', cl(sub(Sout, slide)), 1.4, 2.2, C.blanco), L('Frente', cl(sub(Sout, win)), 2.2, 4, C.rojo)];
  if (p.texto) { const f = font(p.fuente); const zone = F.rectC(0, cy + H / 2 - b * 0.95, W - 2 * b, b * 1.4); const s = fitSize(lines(p.texto, ''), f, W - 2 * b, b * 1.25); layers.push(L('Texto', and(F.text(lines(p.texto, ''), f, s, 0, cy + H / 2 - b * 0.95), zone), 4, 5, C.blanco)); }
  if (st) { const yb = cy + H / 2; const tab = tabMask(F, 0, yb, tabW, 7); layers[0].mask = or(layers[0].mask, tab); layers[1].mask = or(layers[1].mask, tab); layers[2].mask = or(layers[2].mask, tab); layers.push(...standParts(F, tabW, 4, 0, yb + 9)); }
  return { F, layers };
}
/* soporte de tarta (torno, 2 piezas) */
function gTarta(p) {
  const Rp = p.diametro / 2, Rf = p.dPie / 2, rc = p.dColumna / 2, H = p.alto; const layers = [];
  const F = frame(2 * Rp + 4, 2 * Rp + 4, { margin: 3, maxPx: 1100, res: 4 }); const plate = p.borde === 'ondulado' ? F.shape('ondulado', 0, 0, 2 * Rp, 2 * Rp) : F.disk(0, 0, Rp);
  const xp = -Rp - 4; layers.push(LM('Plato', mm(F, sub(plate, F.disk(0, 0, 6.4)), 0, 3, xp), C.blanco), LM('Plato (cara superior)', mm(F, plate, 3, 4.5, xp), C.blanco));
  if (p.borde === 'ondulado') layers.push(LM('Ribete', mm(F, ring(F, plate, 2), 4.5, 5.5, xp), C.rosa));
  const xf = Rf + 4 + p.estria; const m2 = K.newMesh();
  if (p.estrias > 0) { const prof = z => rc + (Rf - rc) * Math.pow(Math.max(0, 1 - z / (H * 0.9)), 1.6); K.tube((a, z) => prof(z) + p.estria * Math.max(0, 1 - z / H) * (0.5 + 0.5 * Math.cos(p.estrias * a)), null, 0, H, p.estrias * 8, Math.round(H / 0.8), xf, 0, m2); K.lathe([[0, H - 0.5], [6, H - 0.5], [6, H + 2.8], [0, H + 2.8]], xf, 0, 64, m2); }
  else K.lathe([[0, 0], [Rf, 0], [Rf, 3], [rc, 3 + (Rf - rc)], [rc, H], [6, H], [6, H + 2.8], [0, H + 2.8]], xf, 0, 128, m2);
  layers.push(LM('Pie', m2, C.rosa));
  return { layers, note: 'El plato se imprime con la cara de arriba hacia arriba; el pie encaja en el hueco central de debajo.' };
}
/* letrero multicapa a partir de imagen */
function gMulticapa(p) {
  const s = imgFit(p.img, p.ancho, p.ancho); const F = frame(s.w + 2 * p.offset + 8, s.h + 2 * p.offset + 8);
  const Lu = F.lum(p.img, 0, 0, s.w, s.h); const n = F.n; const O = new Uint8Array(n), D = new Uint8Array(n);
  const t1 = 0.93, t2 = p.umbral / 100; for (let i = 0; i < n; i++) { if (Lu[i] >= 0 && Lu[i] < t1) O[i] = 1; if (Lu[i] >= 0 && Lu[i] < t2) D[i] = 1; }
  const cI = IMK(F, p, 0, 0, s.w, s.h); if (cI) { O.set(cI.all); D.set(cI.all); }
  const Of = fillHoles(F, close(F, O, 1)); const base = close(F, dilate(F, Of, p.offset), 2);
  return { F, layers: [L('Capa 1 (contorno)', base, 0, 3, C.oro), L('Capa 2 (silueta)', Of, 3, 4.6, C.lila), L('Capa 3 (detalles)', and(D, Of), 4.6, 5.6, C.blanco)] };
}
/* placa de dibujo (line art) / placa de rayas, con peana */
function gPlacaDibujo(p, o = {}) {
  const W = p.ancho, H = p.alto; const tabW = Math.min(W * 0.5, 50); const st = p.peana;
  const F = frame(W + 8, H + (st ? 34 : 8)); const cy = st ? -13 : 0;
  const S = F.shape(p.forma, 0, cy, W, H); const inner = erode(F, S, 2);
  let det;
  if (o.rayas) det = F.pattern(p.patron, p.sep, p.grosorLinea);
  else { const s = imgFit(p.img, W * 0.86, H * 0.86); det = IM(F, p, 0, cy, s.w, s.h); }
  let T = F.blank(); if (p.texto) { const f = font(p.fuente); const t = lines(p.texto, ''); const s = fitSize(t, f, W * 0.8, H * 0.35); T = F.text(t, f, s, 0, cy + (o.rayas ? 0 : H * 0.3)); }
  det = sub(and(det, inner), dilate(F, T, o.rayas ? 2.2 : 0.8));
  const layers = [L('Placa', S, 0, 2.4, o.rayas ? C.crema : C.blanco), L('Dibujo', or(det, ring(F, S, 1.4)), 2.4, 3.2, C.negro)];
  if (p.texto) layers.push(L('Texto', and(o.rayas ? dilate(F, T, 0) : T, inner), 2.4, 3.6, o.rayas ? C.marron : C.negro));
  if (st) { const yb = cy + H / 2; const tab = tabMask(F, 0, yb, tabW); layers[0].mask = or(layers[0].mask, tab); layers.push(...standParts(F, tabW, 2.4, 0, yb + 9)); }
  return { F, layers };
}
/* caja con tapa (y divisiones) */
function gCaja(p) {
  const W = p.ancho, D = p.fondo, g = 1.8, tol = 0.25; const F = frame(2 * W + 12, D + 4);
  const xb = -W / 2 - 4, xt = W / 2 + 4;
  const box = F.rectC(xb, 0, W, D, 4); let inner = erode(F, box, g);
  if (p.cols > 1 || p.filas > 1) { const div = F.draw(c => { c.lineWidth = 1.2; c.beginPath(); for (let i = 1; i < p.cols; i++) { const x = xb - W / 2 + i * W / p.cols; c.moveTo(x, -D / 2); c.lineTo(x, D / 2); } for (let j = 1; j < p.filas; j++) { const y = -D / 2 + j * D / p.filas; c.moveTo(xb - W / 2, y); c.lineTo(xb + W / 2, y); } c.stroke(); }); inner = sub(inner, div); }
  const lid = F.rectC(xt, 0, W, D, 4); const lip = sub(erode(F, lid, g + tol), erode(F, lid, g + tol + 1.4));
  let txt = F.blank(); if (p.texto) { const f = font(p.fuente); const t = lines(p.texto, ''); const s = fitSize(t, f, W * 0.8, D * 0.6); txt = and(F.text(t, f, s, xt, 0, { mirror: true }), erode(F, lid, 3)); }
  return { F, layers: [L('Caja: suelo', box, 0, 1.6, C.lila), L('Caja: paredes', sub(box, inner), 1.6, p.alto, C.lila), L('Tapa (cara superior abajo)', sub(lid, txt), 0, 0.6, C.lila), L('Nombre grabado', txt, 0, 0.6, C.blanco), L('Tapa', lid, 0.6, 2, C.lila), L('Tapa: encaje', lip, 2, 5, C.lila)] };
}
/* estuche tubular / bote con tapa (torno) */
function mm(F, mask, z0, z1, dx = 0, dy = 0) { const m = K.maskToMesh(F, mask, z0, z1); K.fixOrientation(m); return K.translateMesh(m, dx, dy); }
/* tapa con nombre incrustado: la cara superior se imprime contra la cama (texto en espejo) */
function capDisc(p, R, tt, cx, color) {
  const F = frame(2 * R + 2, 2 * R + 2, { margin: 3 }); const D = F.disk(0, 0, R); const out = [];
  if (p.nombre) { const f = font(p.fuente); const t = lines(p.nombre, ''); const s = fitSize(t, f, R * 1.45, R * 0.9); const T = and(F.text(t, f, s, 0, 0, { mirror: true }), erode(F, D, 1.2));
    out.push(LM('Tapa: cara superior', mm(F, sub(D, T), 0, 0.6, cx), color), LM('Nombre incrustado', mm(F, T, 0, 0.6, cx), C.blanco), LM('Tapa', mm(F, D, 0.6, tt, cx), color)); }
  else out.push(LM('Tapa', mm(F, D, 0, tt, cx), color));
  return out;
}
function gTubo(p, o = {}) {
  const Ri = p.dInt / 2, tol = p.holgura, f = 1.6; const layers = [];
  if (p.rosca) {
    const d = 0.9, P = p.paso || 2.5; const Ln = Math.min(o.bote ? 8 : 9, p.alto * 0.4); const Rn = Ri + Math.max(1.2, p.pared * 0.8); const Rci = Rn + tol; const R = Rci + d + Math.max(1.4, p.pared);
    const Hb = p.alto - Ln; const xb = -R - 4, xc = R + 4;
    const b = K.newMesh();
    if ((p.textura && p.textura !== 'no') || p.nombreCuerpo) {
      const C0 = 2 * Math.PI * R, Hc = Hb - f; const G = frame(C0, Hc, { margin: 1, maxPx: 700, res: 3 }); let D = G.blank();
      if (p.textura && p.textura !== 'no') D = G.pattern(p.textura, p.sep || 4, 0.9, 3);
      if (p.nombreCuerpo) { const fn = font(p.fuenteCuerpo || p.fuente); const t = [p.nombreCuerpo]; const sz = fitSize(t, fn, Hc * 0.8, C0 * 0.3); const T = G.text(t, fn, sz, 0, 0, { rot: -Math.PI / 2, mirror: false }); D = or(sub(D, dilate(G, T, 1.2)), T); }
      D = and(D, G.rect(-C0, -Hc / 2 + 1.5, C0, Hc / 2 - 1.5)); const smp = sampler(G, D);
      K.lathe([[0, 0], [R, 0], [R, f], [0, f]], xb, 0, 128, b);
      K.tube((a, z) => R - 0.6 * smp(a / (2 * Math.PI) * C0 - C0 / 2, -(z - f - Hc / 2)), () => Ri, f, Hb, Math.min(700, Math.round(C0 * 3)), Math.round(Hc * 3), xb, 0, b);
    } else K.lathe([[0, 0], [R, 0], [R, Hb], [Ri, Hb], [Ri, f], [0, f]], xb, 0, 128, b);
    const fade = (z, z0, z1) => Math.max(0, Math.min(1, (z - z0) / 1.2, (z1 - z) / 1.2));
    K.tube((a, z) => Rn + d * K.threadProfile(a, z, P, d) * fade(z, Hb, p.alto), () => Ri, Hb, p.alto, 128, Math.ceil(Ln / 0.12), xb, 0, b);
    layers.push(LM(o.bote ? 'Bote' : 'Cuerpo', b, C.oro));
    const tt = 1.6, Lc = o.bote ? Ln + 1 : Math.max(p.tapa, Ln + 3); const zt0 = tt + Lc - Ln - 0.3;
    layers.push(...capDisc(p, R, tt, xc, C.negro));
    const c = K.newMesh(); K.tube(() => R, (a, z) => z < zt0 ? Rci + d + 0.2 : Rci + d * K.threadProfile(a, z, P, d) * fade(z, zt0, tt + Lc), tt, tt + Lc, 128, Math.ceil(Lc / 0.12), xc, 0, c);
    layers.push(LM('Tapa: rosca', c, C.negro));
    return { layers, note: 'Rosca de paso ' + P + ' mm. Si aprieta, sube la holgura 0,1 mm.' };
  }
  const w = p.pared, R = Ri + w;
  if (o.bote) {
    const m1 = K.newMesh(); K.lathe([[0, 0], [R, 0], [R, p.alto], [Ri, p.alto], [Ri, f], [0, f]], -R - 4, 0, 128, m1); layers.push(LM('Bote', m1, C.oro));
    layers.push(...capDisc(p, R + 0.6, 2, R + 4, C.negro)); const pr = Ri - tol; const m2 = K.newMesh(); K.lathe([[pr - 1.4, 2], [pr, 2], [pr, 7], [pr - 1.4, 7]], R + 4, 0, 128, m2); layers.push(LM('Tapa: encaje', m2, C.negro));
  } else {
    const Rc = R + tol + w; const m1 = K.newMesh(); K.lathe([[0, 0], [R, 0], [R, p.alto], [Ri, p.alto], [Ri, f], [0, f]], -Rc - 3, 0, 96, m1); layers.push(LM('Cuerpo', m1, C.oro));
    layers.push(...capDisc(p, Rc, f, Rc + 3, C.negro)); const m2 = K.newMesh(); K.lathe([[R + tol, f], [Rc, f], [Rc, p.tapa], [R + tol, p.tapa]], Rc + 3, 0, 96, m2); layers.push(LM('Tapa: tubo', m2, C.negro));
  }
  return { layers };
}
function gFamilia(p) {
  const f = font(p.fuente); const names = lines(p.nombres, 'Familia'); const H = p.alto, gap = 7;
  const ws = names.map(n => tdim([n], f, 1)); const s = Math.min(...ws.map(d => 1 / d.h)) * H * 0.55; const Hk = p.forma && p.forma !== 'capsula' ? 1.6 : 1;
  const widths = names.map(n => Math.min(p.anchoMax, measure([n], f).w * s + H * 0.9));
  const tot = names.length * H * Hk + (names.length - 1) * gap; const F = frame(Math.max(...widths) * 1.1 + 8, tot + 14);
  let plates = F.blank(), T = F.blank();
  names.forEach((n, i) => { const cy = -tot / 2 + i * (H * Hk + gap) + H * Hk / 2; const fm = p.forma === 'mixto' ? (i === names.length - 1 ? 'huella' : 'corazon') : (p.forma || 'capsula'); let pl = fm === 'capsula' ? F.shape('capsula', 0, cy, widths[i], H) : F.shape(fm, 0, cy, fm === 'huella' ? H * 1.5 : Math.min(widths[i] * 0.95, H * 2.4), fm === 'huella' ? H * 1.5 : H * 1.6);
    const holes = []; const yt = extreme(F, pl, 'top', -2, 2)[1], yb2 = extreme(F, pl, 'bottom', -2, 2)[1]; if (i === 0) { pl = or(pl, F.disk(0, yt, 4.5)); holes.push(F.disk(0, yt - 1, 2)); } else { pl = or(pl, F.disk(0, yt + 3, 3.4)); holes.push(F.disk(0, yt + 3.2, 1.6)); } if (i < names.length - 1) { pl = or(pl, F.disk(0, yb2 - 3, 3.4)); holes.push(F.disk(0, yb2 - 3.2, 1.6)); }
    pl = sub(pl, ...holes); plates = or(plates, pl); const sz = fm === 'capsula' ? Math.min(s, (widths[i] - H * 0.9) / measure([n], f).w) : fitSize([n], f, (fm === 'huella' ? H * 1.5 : widths[i] * 0.95) * 0.6, H * Hk * (fm === 'huella' ? 0.25 : 0.38)); const ty = fm === 'corazon' ? cy - H * Hk * 0.08 : fm === 'huella' ? cy + H * Hk * 0.22 : cy; T = or(T, and(F.text([n], f, sz, 0, ty), sub(erode(F, pl, 1.2), ...holes.map(hh => dilate(F, hh, 2))))); });
  return { F, layers: [L('Placas', plates, 0, 3, C.marron), L('Nombres', T, 3, 4, C.blanco)] };
}
function gLitofania(p) {
  const s = imgFit(p.img, p.ancho, p.ancho * 1.5); const res = Math.min(4, 420 / Math.max(s.w, s.h)); const nx = Math.round(s.w * res) + 1, ny = Math.round(s.h * res) + 1;
  const c = K.canvas(nx, ny); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, nx, ny); x.drawImage(p.img, 0, 0, nx, ny);
  const d = x.getImageData(0, 0, nx, ny).data; const hm = new Float32Array(nx * ny); const step = 1 / res; const fb = p.marco * res;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let L = (0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]) / 255; if (p.invertir) L = 1 - L;
    let z = p.eMax - (p.eMax - p.eMin) * L; if (i < fb || j < fb || i >= nx - fb || j >= ny - fb) z = p.eMax + (p.marco ? 0.6 : 0); hm[k] = z; }
  const m = K.heightMesh(hm, nx, ny, step); K.fixOrientation(m);
  return { layers: [LM('Litofanía', m, C.translucido)], note: 'Imprime en vertical, en blanco, relleno 100 %.' };
}
/* lámpara de litofanía para el kit de luz MH001 (disco LED Ø59,5 × 8,3 mm a presión en la base).
   Tipos: A cilindro con tapa · B cilindro con foto en la tapa · C cubo de 4 caras · D pantalla cónica con pie.
   Todo sale colocado para imprimir: pantalla y caras de pie, base y tapa con la cara de fuera sobre la cama. */
const PUCK = { d: 59.5, h: 8.3 };
const LITO_CABLE = 5;      /* hondo del canal del cable bajo el disco LED */
const LITO_USB = 10;       /* radio del agujero del pie (D): por él pasa el enchufe USB con su funda (≈16 × 8 mm) */
/* ajustes de relieve: rellenan los tres campos, que luego se pueden cambiar a mano */
const LITO_REL = { predet: { eMax: 3.2, eMin: 0.8, precision: 0.3 }, estandar: { eMax: 2.2, eMin: 0, precision: 0.3 }, fino: { eMax: 2.4, eMin: 0, precision: 0.3 }, extremo: { eMax: 3, eMin: 0, precision: 0.2 } };
/* grosor total = pared + relieve (de mínimo a máximo según lo oscuro) */
function litoAjustes(p) { const pared = +p.pared || 0.8, eMax = Math.max(0.2, +p.eMax || 3.2), eMin = Math.min(Math.max(0, p.eMin == null ? 0.8 : +p.eMin), eMax - 0.1);
  return { eMin: pared + eMin, eMax: pared + eMax, paso: Math.max(+p.precision || 0.3, 0.15, K.QUALITY.res < 4 ? 0.8 : 0) }; }   /* en las miniaturas, malla gruesa */
/* partes del lienzo: tamaño en mm de cada parte (o cara del cubo) */
/* refuerzo del borde lateral de caras y paneles: baja a 45° desde el marco hasta la foto (d = mm desde el marco) */
const litoRefuerzo = (eMax, d, g) => Math.max(g, eMax - Math.max(0, d));
function litoSegs(p) { const eT = (+p.pared || 0.8) + (+p.eMax || 3.2), H = +p.alto || 120;
  if (p.tipo === 'C') { const a = p.ancho / 2 - eT; return { n: 4, nombre: 'Cara', w: 2 * (a - 4), h: H }; }
  if (LITO_TUBO.includes(p.tipo)) { const F = litoForma(p, eT); return { n: F.N, nombre: F.nl && F.N === F.nl ? 'Lado' : 'Parte', w: F.w, h: H }; }
  if (p.tipo === 'H') { const D = +p.diam || 150; return { n: 1, nombre: 'Foto', w: D, h: D, redonda: true }; }
  if (LITO_PANEL.includes(p.tipo)) return { n: 1, nombre: 'Foto', w: +p.panelW || 200, h: H };
  const N = Math.max(1, Math.min(4, +p.partes || 1));
  if (p.tipo === 'E') { const Rm = (+p.diam || 120) / 2 - eT / 2; return { n: N, nombre: 'Parte', w: 2 * Math.PI * Rm / N, h: Rm * (+p.banda || 120) * Math.PI / 180 }; }
  const Rb = (p.tipo === 'F' ? +p.diamAbajo || 140 : p.ancho) / 2 - eT, Rt = p.tipo === 'D' ? Rb * 0.72 : p.tipo === 'F' ? (+p.diamArriba || 90) / 2 - eT : Rb; return { n: N, nombre: 'Parte', w: 2 * Math.PI * ((Rb + Rt) / 2 + eT / 2) / N, h: H, tapa: p.tipo === 'B' ? 2 * (Rt - 2) : 0 }; }
const LITO_TAPA = 9;
/* ajustes de laminado de las piezas con foto: macizas (la luz pasa según el grosor) y con borde de adherencia */
const LITO_LAM = { enable_support: '0', sparse_infill_density: '100%', skeleton_infill_density: '100%', skin_infill_density: '100%', brim_type: 'outer_only', brim_width: '5', brim_object_gap: '0',
  /* todo paredes en vez de relleno en zigzag, y despacio: con el perfil normal los bordes finos vibran y se deshacen en la parte alta */
  wall_loops: '10', wall_generator: 'arachne', velocidades: { outer_wall_speed: 60, inner_wall_speed: 80, sparse_infill_speed: 80, internal_solid_infill_speed: 80, gap_infill_speed: 50 } };   /* capas de la foto de la tapa (tipo B) */
/* dibuja las capas de una parte: zona de W×H px que mide Wmm×Hmm. Imagen: auto = cubre la parte; si no, cx, cy (mm desde el centro), w (mm), rot (°).
   Texto: texto, fuente, tam (alto de letra en mm), cx, cy, rot. Devuelve las cajas de cada capa (para el editor). */
/* recorte de una capa de imagen: fracciones [izq, arriba, dcha, abajo] de la imagen original; tamaño en px de la parte que queda */
const litoRecorte = l => { const c = l.recorte || [0, 0, 1, 1]; const x0 = Math.min(Math.max(0, +c[0] || 0), 0.95), y0 = Math.min(Math.max(0, +c[1] || 0), 0.95);
  return [x0, y0, Math.max(x0 + 0.05, Math.min(1, c[2] == null ? 1 : +c[2])), Math.max(y0 + 0.05, Math.min(1, c[3] == null ? 1 : +c[3]))]; };
/* ajustes de una sola capa: brillo y contraste (-100…100) y desenfoque en mm; sale en gris, que es lo que cuenta para el grosor */
function litoFiltra(im, sx, sy, sw, sh, W, H, k, l) {
  const e = Math.min(1, 1600 / Math.max(W, H)), w = Math.max(1, Math.round(W * e)), h = Math.max(1, Math.round(H * e)), c = K.canvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, Math.max(0.5, sw), Math.max(0.5, sh), 0, 0, w, h);
  const D = x.getImageData(0, 0, w, h), d = D.data, n = w * h, b = (+l.brillo || 0) / 100, ct = 1 + (+l.contraste || 0) / 100; let G = new Float32Array(n), A = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = ((0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255 - 0.5) * ct + 0.5 + b; A[i] = d[i * 4 + 3] / 255; G[i] = Math.min(1, Math.max(0, v)) * A[i]; }
  const r = Math.round((+l.desenfoque || 0) * k * e / 1.6); if (r > 0) { G = litoBorrosa(G, w, h, r); A = litoBorrosa(A, w, h, r); }
  for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = A[i] > 0.002 ? 255 * G[i] / A[i] : 255; d[i * 4 + 3] = 255 * A[i]; } x.putImageData(D, 0, 0); return c; }
const litoImgTam = l => { const r = litoRecorte(l), iw = (l.img && l.img.width) || 1, ih = (l.img && l.img.height) || 1; return [Math.max(1, iw * (r[2] - r[0])), Math.max(1, ih * (r[3] - r[1]))]; };
function litoPinta(x, capas, seg, X, Y, W, H, Wmm, Hmm, muestreo = 3000) {
  const k = W / Wmm, cajas = [];
  (capas || []).forEach((l, i) => { if ((l.seg || 0) !== seg || l.oculta) return; x.save(); if (l.opac != null) x.globalAlpha = Math.min(1, Math.max(0, +l.opac / 100)); x.translate(X + (Wmm / 2 + (+l.cx || 0)) * k, Y + (Hmm / 2 + (+l.cy || 0)) * k); x.rotate((+l.rot || 0) * Math.PI / 180);
    if (l.t === 'txt') { const t = String(l.texto || ''); const f = font(l.fuente); const px = Math.max(1, (+l.tam || 10) * k * 1.35); x.font = `${f.w} ${px}px "${f.fam}", sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = l.color || '#000'; x.fillText(t, 0, 0); const w = x.measureText(t).width; cajas.push({ i, w: w / k, h: px / k * 0.9 }); }
    else if (l.img) { let im = l.img; const rc = litoRecorte(l), W0 = im.width || 1, H0 = im.height || 1; const [iw, ih] = litoImgTam(l); const w = l.auto ? Math.max(Wmm / iw, Hmm / ih) * iw : +l.w || Wmm, h = w * ih / iw * (l.auto ? 1 : +l.estira || 1);
      let sx = rc[0] * W0, sy = rc[1] * H0, sw = iw, sh = ih;
      const big = Math.max(W0, H0); if (big > muestreo) { const s = muestreo / big; const c = K.canvas(Math.max(1, Math.round(W0 * s)), Math.max(1, Math.round(H0 * s))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im = c; sx *= s; sy *= s; sw *= s; sh *= s; }
      if (+l.brillo || +l.contraste || +l.desenfoque) { const f = litoFiltra(im, sx, sy, sw, sh, w * k, h * k, k, l); im = f; sx = sy = 0; sw = f.width; sh = f.height; }
      x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, Math.max(0.5, sw), Math.max(0.5, sh), -w / 2 * k, -h / 2 * k, w * k, h * k); cajas.push({ i, w, h }); }
    x.restore(); });
  return cajas;
}
/* desenfoque de caja (dos pasadas) de radio r px */
function litoBorrosa(L0, w, h, r) { let L = L0; for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(L.length), out = new Float32Array(L.length);
    for (let j = 0; j < h; j++) { let s = 0, n = 0; for (let i = -r; i < w + r; i++) { if (i + r < w) { s += L[j * w + i + r]; n++; } if (i - r - 1 >= 0) { s -= L[j * w + i - r - 1]; n--; } if (i >= 0 && i < w) o[j * w + i] = s / n; } }
    for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let j = -r; j < h + r; j++) { if (j + r < h) { s += o[(j + r) * w + i]; n++; } if (j - r - 1 >= 0) { s -= o[(j - r - 1) * w + i]; n--; } if (j >= 0 && j < h) out[j * w + i] = s / n; } } L = out; }
  return L; }
/* vista encendida: luz que pasa por cada vértice según el grosor (t en mm) */
function litoLuz(m, grosor, tMin) { const P = m.pos, n = P.length / 3, b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = grosor(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); b[i] = Math.min(1, Math.exp(-1.15 * Math.max(0, t - tMin))); } m.luz = b; return m; }
function litoClaridad(cv, w, h, p) {
  const d = cv.getContext('2d').getImageData(0, 0, w, h).data; let L = new Float32Array(w * h);
  const br = (+p.brillo || 0) / 100, ct = 1 + (+p.contraste || 0) / 100, g = +p.gamma || 1;
  for (let i = 0; i < L.length; i++) L[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
  /* mejora automática: estira los niveles (del 1 % más oscuro al 1 % más claro, sin contar el blanco de las partes vacías) y realza un poco los detalles */
  const MJ = { suave: [0.5, 0.25], equilibrada: [0.8, 0.5], fuerte: [1, 0.9], auto: [0.85, 0.6] }[p.mejora];
  if (MJ) { const hs = new Uint32Array(256); let n = 0; for (let i = 0; i < L.length; i++) { if (L[i] > 0.995) continue; hs[Math.round(L[i] * 255)]++; n++; }
    if (n > 50) { let a = 0, lo = 0, hi = 255; for (let q = 0; q < 256; q++) { a += hs[q]; if (a >= n * 0.01) { lo = q; break; } } a = 0; for (let q = 255; q >= 0; q--) { a += hs[q]; if (a >= n * 0.01) { hi = q; break; } }
      if (hi - lo > 8) { lo /= 255; hi /= 255; for (let i = 0; i < L.length; i++) { if (L[i] > 0.995) continue; L[i] += MJ[0] * (Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo))) - L[i]); } } }
    const ru = Math.max(1, Math.round(0.8 / p._paso)), bl = litoBorrosa(L, w, h, ru); for (let i = 0; i < L.length; i++) L[i] += MJ[1] * (L[i] - bl[i]); }
  for (let i = 0; i < L.length; i++) { let v = (L[i] - 0.5) * ct + 0.5 + br; v = Math.min(1, Math.max(0, v)); L[i] = Math.pow(v, 1 / g); }
  const r = Math.round((+p.suavizado || 0) / p._paso); if (r > 0) L = litoBorrosa(L, w, h, r);
  if (p.invertir) for (let i = 0; i < L.length; i++) L[i] = 1 - L[i];
  return L;
}
const litoGrosor = (p, v) => p._eMin + (p._eMax - p._eMin) * (1 - v);
/* pantalla redonda o cónica: radio interior rIn(z), grosor hacia fuera grosor(s, j); malla cerrada */
function litoPantalla(rIn, grosor, Ht, ns, nz) {
  const m = K.newMesh(); const P = m.pos, I = m.idx;
  for (let j = 0; j <= nz; j++) { const z = Ht * j / nz, r0 = rIn(z); for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns, r = r0 + grosor(s, j); P.push(r * Math.cos(a), r * Math.sin(a), z); } }
  const ib = P.length / 3; for (const z of [0, Ht]) { const r = rIn(z); for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns; P.push(r * Math.cos(a), r * Math.sin(a), z); } }
  const O = (j, s) => j * ns + (s % ns), N = (k, s) => ib + k * ns + (s % ns);
  for (let j = 0; j < nz; j++) for (let s = 0; s < ns; s++) I.push(O(j, s), O(j, s + 1), O(j + 1, s + 1), O(j, s), O(j + 1, s + 1), O(j + 1, s));
  for (let s = 0; s < ns; s++) { I.push(N(0, s), N(1, s + 1), N(0, s + 1), N(0, s), N(1, s), N(1, s + 1));
    I.push(O(0, s), N(0, s), N(0, s + 1), O(0, s), N(0, s + 1), O(0, s + 1)); I.push(O(nz, s), O(nz, s + 1), N(1, s + 1), O(nz, s), N(1, s + 1), N(1, s)); }
  K.fixOrientation(m); return m;
}
/* disco plano (foto de la tapa del tipo B): cara lisa en z=0 y relieve hacia arriba */
function litoDisco(R, grosor, paso) {
  const m = K.newMesh(); const P = m.pos, I = m.idx; const nr = Math.max(4, Math.round(R / paso)), ns = Math.max(48, Math.round(2 * Math.PI * R / paso));
  P.push(0, 0, grosor(0, 0)); for (let i = 1; i <= nr; i++) { const r = R * i / nr; for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns, x = r * Math.cos(a), y = r * Math.sin(a); P.push(x, y, i === nr ? grosor(R * 2, 0) : grosor(x, y)); } }
  const T = (i, s) => 1 + (i - 1) * ns + (s % ns); const bc = P.length / 3; P.push(0, 0, 0); const bb = P.length / 3; for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns; P.push(R * Math.cos(a), R * Math.sin(a), 0); }
  for (let s = 0; s < ns; s++) { I.push(0, T(1, s), T(1, s + 1)); I.push(bc, bb + (s + 1) % ns, bb + s); I.push(T(nr, s), bb + s, bb + (s + 1) % ns, T(nr, s), bb + (s + 1) % ns, T(nr, s + 1)); }
  for (let i = 1; i < nr; i++) for (let s = 0; s < ns; s++) I.push(T(i, s), T(i + 1, s), T(i + 1, s + 1), T(i, s), T(i + 1, s + 1), T(i, s + 1));
  K.fixOrientation(m); return { mesh: m, ns };
}
/* sin voladizos: las pantallas y caras se imprimen de pie, así que el grosor no puede crecer hacia arriba más de lo que sube
   (45°). Columna de abajo arriba; fijo = bordes que encajan en las ranuras (no se tocan). Dentro de la imagen se rebaja lo que
   sobresale por debajo de lo oscuro; justo debajo de un borde grueso se hace una rampa de 45° hasta él. */
function litoSinVoladizo(v, fijo, dz) {
  const n = v.length; for (let k = 1; k < n; k++) if (!fijo[k]) v[k] = Math.min(v[k], v[k - 1] + dz);
  for (let k = n - 2; k >= 0; k--) if (!fijo[k]) v[k] = Math.max(v[k], v[k + 1] - dz);
  return v;
}
/* cara plana del cubo, de pie: ancho W (x), alto Hp (z), relieve hacia -y desde y=0 */
function litoCara(W, Hp, grosor, paso, fijo) {
  const nx = Math.max(2, Math.round(W / paso)) + 1, ny = Math.max(2, Math.round(Hp / paso)) + 1; const hm = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) hm[j * nx + i] = grosor(i, j, nx, ny);
  /* fila j = 0 es la de arriba */
  if (fijo) { const dz = Hp / (ny - 1), col = new Float32Array(ny), fx = new Uint8Array(ny);
    for (let i = 0; i < nx; i++) { for (let k = 0; k < ny; k++) { const j = ny - 1 - k; col[k] = hm[j * nx + i]; fx[k] = fijo(i, j, nx, ny) ? 1 : 0; } litoSinVoladizo(col, fx, dz); for (let k = 0; k < ny; k++) hm[(ny - 1 - k) * nx + i] = col[k]; } }
  const m = K.heightMesh(hm, nx, ny, W / (nx - 1)); const sy = (Hp / (ny - 1)) / (W / (nx - 1)); const P = m.pos;
  for (let k = 0; k < P.length; k += 3) { const x = P[k], y = P[k + 1] * sy, z = P[k + 2]; P[k] = x; P[k + 1] = -z; P[k + 2] = y + Hp / 2; }
  K.fixOrientation(m); return m;
}
const mBox = (x0, y0, z0, x1, y1, z1) => { const k = K.keep; return k(k(K.mf().Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0])); };
const mCyl = (h, r0, r1, z0 = 0, segs = 128, x = 0, y = 0) => { const k = K.keep; return k(k(K.mf().Manifold.cylinder(h, r0, r1 ?? r0, segs)).translate([x, y, z0])); };
const mAro = (h, ra, rb, z0, segs = 160) => K.subtract(mCyl(h, rb, rb, z0, segs), mCyl(h + 2, ra, ra, z0 - 1, segs));
/* hueco de la luz desde arriba (zTop): disco LED MH001 con salida del cable, o vela LED de té con agujero debajo para sacarla */
function litoHuecoLed(zTop, h, bajo, p = {}) {
  if (p.luz === 'vela') { const rv = (+p.velaD || 38) / 2 + h, pd = 8, zp = zTop - pd, ra = Math.min(12, rv * 0.55);
    return [mCyl(pd + 1, rv, rv, zp, 96), bajo === 'hueco' ? mCyl(zp + 2, ra, ra, -1, 48) : mCyl(11, ra, ra, zp - 10, 48)]; }
  const rp = PUCK.d / 2 + h / 2, pd = PUCK.h + 0.4, zp = zTop - pd;
  /* canal del cable: sale por el lado del disco y va por el suelo del hueco hasta el centro (10 de ancho, 5 de hondo) */
  const l = [mCyl(pd + 1, rp, rp, zp, 128), mBox(-5, -rp - 3, zp - LITO_CABLE, 5, 0, zTop + 1)];
  if (bajo === 'hueco') l.push(mCyl(zp + 1, 22, 22, -1, 96), mBox(-5, -200, -1, 5, 0, Math.min(6, zp - LITO_CABLE - 0.01)), mBox(-5, -rp - 3, -1, 5, -rp + 0.01, zTop + 1));
  return l;
}
/* coloca las piezas en fila (x) separadas 10 mm, centradas en y */
/* orejas: dos láminas de 0,6 mm bajo las esquinas de una cara, para que no se levante al enfriarse (el brim solo tiene una capa
   y se rompe). Se cortan al acabar. Van como pieza aparte, encima de la cara ya colocada: el laminador las funde */
function litoOrejas(cara, alto = 0.6) {
  const P = cara.mesh.pos; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
  const cy = (y0 + y1) / 2, m = K.solidMesh(K.union([x0, x1].map(x => mCyl(alto, 10, 10, 0, 64, x, cy)))); return LM(cara.name + ': orejas', m, cara.color);
}
const litoCaras = (list, p) => { litoFila(list, p.orejas === false ? 10 : 26); return p.orejas === false ? list : [...list, ...list.filter(l => /^Cara \d$/.test(l.name)).map(l => litoOrejas(l))]; };
const litoPlacasCaras = p => [1, 2, 3, 4].map(c => ({ nombre: 'Cara ' + c, partes: p.orejas === false ? ['Cara ' + c] : ['Cara ' + c, 'Cara ' + c + ': orejas'], ajustes: LITO_LAM }));
function litoFila(list, gap = 10) {
  const bb = list.map(L => { const P = L.mesh.pos; let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) { if (P[i + c] < a[c]) a[c] = P[i + c]; if (P[i + c] > b[c]) b[c] = P[i + c]; } return [a, b]; });
  const tot = bb.reduce((s, [a, b]) => s + b[0] - a[0], 0) + gap * (list.length - 1); let x = -tot / 2;
  list.forEach((L, i) => { const [a, b] = bb[i]; K.translateMesh(L.mesh, x - a[0], -(a[1] + b[1]) / 2, -a[2]); x += b[0] - a[0] + gap; });
  return list;
}
/* tira LED USB: cilindro hueco en el centro de la base para enrollar la tira en espiral, ranura en el suelo por la que
   sube la tira desde abajo, pegada al cilindro, y canal por debajo de la base hasta el borde para el cable */
const LITO_TIRA = { pared: 2.4, canal: 5 };
function litoTira(p, a, HB, zT) {
  const tw = +p.tiraAncho || 10, R = Math.min(Math.max(8, (+p.tiraD || 30) / 2), a - 8, 30), e = LITO_TIRA.pared, cw = Math.max(10, tw + 2);
  const torre = K.subtract(mCyl(zT - HB + 1, R, R, HB - 1, 96), mCyl(zT - HB + 2, R - e, R - e, HB, 96));
  const huecos = [mBox(-(tw + 1) / 2, R - 0.6, -1, (tw + 1) / 2, R + 3, HB + 0.01),        /* ranura de la tira, pegada al cilindro */
    mBox(-cw / 2, R - 0.6, -1, cw / 2, 200, LITO_TIRA.canal)];                               /* canal del cable por debajo hasta el borde */
  const vueltas = (zT - HB) / (tw + 1), largo = Math.ceil(vueltas * Math.PI * 2 * R / 100) * 10;
  return { torre, huecos, R, largo };
}
/* casquete (media esfera) de pie, con el ecuador en z=0: radio interior Ri, grosor hacia fuera g(s, k) (anillo k: 0 = ecuador … nk);
   arriba acaba en la latitud phi1: abierto (boca) o cerrado con un polo */
function litoCasquete(Ri, g, ns, nk, phi1, cerrado) {
  const m = K.newMesh(), P = m.pos, I = m.idx;
  for (let k = 0; k <= nk; k++) { const f = phi1 * k / nk, cf = Math.cos(f), sf = Math.sin(f); for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns, r = Ri + g(s, k); P.push(r * cf * Math.cos(a), r * cf * Math.sin(a), r * sf); } }
  const ib = P.length / 3; for (let k = 0; k <= nk; k++) { const f = phi1 * k / nk; for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns; P.push(Ri * Math.cos(f) * Math.cos(a), Ri * Math.cos(f) * Math.sin(a), Ri * Math.sin(f)); } }
  const O = (k, s) => k * ns + (s % ns), N = (k, s) => ib + k * ns + (s % ns);
  for (let k = 0; k < nk; k++) for (let s = 0; s < ns; s++) { I.push(O(k, s), O(k, s + 1), O(k + 1, s + 1), O(k, s), O(k + 1, s + 1), O(k + 1, s)); I.push(N(k, s), N(k + 1, s + 1), N(k, s + 1), N(k, s), N(k + 1, s), N(k + 1, s + 1)); }
  for (let s = 0; s < ns; s++) I.push(O(0, s), N(0, s), N(0, s + 1), O(0, s), N(0, s + 1), O(0, s + 1));
  if (cerrado) { const po = P.length / 3; P.push(0, 0, Ri + g(0, nk)); const pi = po + 1; P.push(0, 0, Ri);
    for (let s = 0; s < ns; s++) { I.push(O(nk, s), O(nk, s + 1), po); I.push(N(nk, s), pi, N(nk, s + 1)); } }
  else for (let s = 0; s < ns; s++) I.push(O(nk, s), O(nk, s + 1), N(nk, s + 1), O(nk, s), N(nk, s + 1), N(nk, s));
  K.fixOrientation(m); return m;
}
/* E · esfera / globo: dos mitades que se imprimen con el ecuador sobre la cama y se unen con 6 trocitos de filamento de 1,75 mm
   (y pegamento); la franja de la unión (3 mm a cada lado) va al grosor máximo para que quepan. La boca (con cuello para el LED o para el soporte del techo) va en la mitad de arriba o en la de abajo. */
const LITO_ESF = { bola: { diam: 63.5, boca: 24, cuello: 8, labio: 'recto', banda: 90, arriba: true }, mesa: { diam: 120, boca: 60.5, cuello: 8, labio: 'recto', banda: 120, arriba: false },
  techo325: { diam: 152.4, boca: 77.7, cuello: 20, labio: 'reborde', banda: 135, arriba: true }, techo225: { diam: 122.2, boca: 52.3, cuello: 18, labio: 'reborde', banda: 120, arriba: true },
  colgante: { diam: 180, boca: 42, cuello: 12, labio: 'recto', banda: 135, arriba: true },
  /* de fondo plano: globo cortado por abajo sobre su base */
  plano125: { diam: 125, boca: 72, cuello: 4, labio: 'recto', banda: 100, arriba: false, base: true }, plano145: { diam: 145, boca: 95, cuello: 4, labio: 'recto', banda: 85, arriba: false, base: true }, plano105: { diam: 105, boca: 62, cuello: 4, labio: 'recto', banda: 95, arriba: false, base: true } };
function litoCuello(p, h, Ri, Ro) {
  const rb = Math.min((+p.boca || 24) / 2 + h / 2, Ri - 4), wN = +p.cuelloG > 0 ? Math.max(1.2, +p.cuelloG) : Math.max(2.4, (Ro - Ri) * rb / Ri + 1), zi = Math.sqrt(Math.max(1, Ri * Ri - rb * rb)), zo = Math.sqrt(Math.max(1, Ro * Ro - rb * rb));
  const cu = Math.max(0, +p.cuello || 0), z1 = zo + cu, r = rb + wN, vu = p.labioV == null ? 1.5 : Math.max(0, +p.labioV), lh = Math.max(1, +p.labioH || 3); const sol = [mCyl(z1 - zi + 0.5, r, r, zi - 0.5, 128)]; let rx = r;
  /* labio: reborde recto con chaflán de 45° por debajo, o inclinado (cono hasta el borde) */
  if (vu > 0 && p.labio === 'reborde' && cu >= lh + vu) { sol.push(mCyl(vu, r, r + vu, z1 - lh - vu, 128), mCyl(lh, r + vu, r + vu, z1 - lh, 128)); rx = r + vu; }
  if (vu > 0 && p.labio === 'inclinado' && cu >= Math.max(lh, vu)) { const l = Math.max(lh, vu); sol.push(mCyl(l, r, r + vu, z1 - l, 128)); rx = r + vu; }
  return { sol, hueco: mCyl(z1 + 2, rb, rb, zi - 2, 128), rb, wN, z1, rx, cu };
}
/* base para apoyar el globo por el cuello: asiento para la boca y, debajo, el hueco de la luz si cabe */
function litoBaseGlobo(p, h, c, D) {
  const dg = Math.min(5, Math.max(2, c.cu)), HB = 15, R = Math.max(c.rx + 6, D * 0.28), rl = p.luz === 'vela' ? (+p.velaD || 38) / 2 + h : PUCK.d / 2 + h, cabe = p.luz !== 'tira' && rl <= c.rb + 0.6;
  const s = K.subtract(mCyl(HB + dg, R, R, 0, 160), mCyl(dg + 1, c.rx + h, c.rx + h, HB, 160), ...(cabe ? litoHuecoLed(HB, h, 'hueco', p) : [mCyl(HB + 2, c.rb - 1, c.rb - 1, -1, 96), mBox(-5, -200, -1, 5, 0, 5)]));
  return { s, cabe };
}
function litoEsfera(p, h, eMin, eMax, paso, out) {
  const D = Math.max(40, +p.diam || 120), Ri = D / 2 - eMax, Ro = D / 2, Rm = Ri + eMax / 2, banda = Math.min(170, Math.max(20, +p.banda || 120)) * Math.PI / 180;
  const N = Math.max(1, Math.min(4, +p.partes || 1)), arriba = !p.baseEsf && p.bocaArriba !== false && p.bocaArriba !== 'false';
  const rb = Math.min((+p.boca || 24) / 2 + h / 2, Ri - 4), phiB = Math.acos(Math.min(0.999, rb / Ri)), phiC = Math.PI / 2 - Math.min(0.2, 1 / Ri);
  const ns = Math.max(96, Math.round(2 * Math.PI * Rm / paso)), nv = Math.max(4, Math.round(Rm * banda / paso));
  const cv = K.canvas(ns, nv), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, ns, nv);
  for (let k = 0; k < N; k++) { const X0 = Math.round(ns * k / N), X1 = Math.round(ns * (k + 1) / N); x.save(); x.beginPath(); x.rect(X0, 0, X1 - X0, nv); x.clip(); litoPinta(x, p.capas, k, X0, 0, X1 - X0, nv, 2 * Math.PI * Rm / N, Rm * banda, +p.muestreo || 3000); x.restore(); }
  const L = litoClaridad(cv, ns, nv, p), feq = 3 / Rm;
  /* grosor en el punto (ángulo a, latitud f) de la esfera montada; el ecuador (unión) y fuera de la banda van al grosor máximo */
  const gr = (a, f) => { if (Math.abs(f) < feq || Math.abs(f) > banda / 2) return eMax; const u = ((a / (2 * Math.PI)) % 1 + 1) % 1, v = (banda / 2 - f) / banda;
    return litoGrosor(p, L[Math.min(nv - 1, Math.max(0, Math.round(v * (nv - 1)))) * ns + Math.min(ns - 1, Math.round(u * (ns - 1)))]); };
  const mitad = (inferior, conBoca) => {
    const phi1 = conBoca ? phiB : phiC, nk = Math.max(8, Math.round(Ri * phi1 / paso)), G = new Float32Array((nk + 1) * ns), col = new Float32Array(nk + 1), fx = new Uint8Array(nk + 1);
    /* la mitad de abajo se imprime girada 180° sobre x: el punto (a, f) de la pieza es (-a, -f) en la esfera montada */
    for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns; for (let k = 0; k <= nk; k++) { const f = phi1 * k / nk; col[k] = inferior ? gr(-a, -f) : gr(a, f); fx[k] = (Math.abs(f) < feq || f > banda / 2) ? 1 : 0; }
      litoSinVoladizo(col, fx, Ri * phi1 / nk); for (let k = 0; k <= nk; k++) G[k * ns + s] = col[k]; }
    let sol = K.meshSolid(litoCasquete(Ri, (s, k) => G[k * ns + s], ns, nk, phi1, !conBoca));
    const pins = [0, 60, 120, 180, 240, 300].map(d => { const t = (d + 30) * Math.PI / 180; return mCyl(3, 1, 1, -0.5, 16, (Ri + eMax / 2) * Math.cos(t), (Ri + eMax / 2) * Math.sin(t)); });
    if (conBoca) { const c = litoCuello(p, h, Ri, Ro); sol = K.subtract(K.union([sol, ...c.sol]), c.hueco, ...pins);}
    else sol = K.subtract(sol, ...pins);
    return litoLuz(K.solidMesh(sol), (x, y, z) => Math.hypot(x, y, z) - Ri, eMin);
  };
  out.push(LM('Mitad de arriba', mitad(false, arriba), C.translucido), LM('Mitad de abajo', mitad(true, !arriba), C.translucido));
  const base = p.baseEsf ? litoBaseGlobo(p, h, litoCuello(p, h, Ri, Ro), D) : null; if (base) out.push(LM('Base', K.solidMesh(base.s), C.negro));
  litoFila(out);
  const nombre = { bola: 'Bola de Navidad', mesa: 'Globo de mesa', techo325: 'Globo de techo (soporte de 3¼″)', techo225: 'Globo de techo (soporte de 2¼″)', colgante: 'Globo colgante', plano125: 'Globo de fondo plano', plano145: 'Globo de base ancha', plano105: 'Globo de fondo plano pequeño' }[p.esfera] || 'Globo';
  const c = litoCuello(p, h, Ri, Ro);
  return { layers: out, placas: [{ nombre: 'Mitad de arriba', partes: ['Mitad de arriba'], ajustes: LITO_SOP }, { nombre: 'Mitad de abajo', partes: ['Mitad de abajo'], ajustes: LITO_SOP }, ...(base ? [{ nombre: 'Base', partes: ['Base'] }] : [])], frente: Math.PI / N,
    note: `${nombre} de litofanía de ${D} mm, con la boca ${arriba ? 'arriba' : 'abajo'}: hueco de ${(2 * c.rb).toFixed(1)} mm y borde exterior del cuello de ${(2 * c.rx).toFixed(1)} mm${p.labio === 'reborde' ? ' (con reborde para los tornillos del soporte)' : ''}. Son dos mitades que se imprimen con el corte (ecuador) sobre la cama, en blanco, con relleno 100 %. Necesitan soportes por dentro, y el proyecto de Bambu ya los lleva activados. Únelas con 6 trocitos de filamento de 1,75 mm de unos 4 mm en los agujeros del corte y una gota de pegamento; la unión se ve como una franja oscura de 6 mm. Mide tu LED o tu soporte antes de imprimir (puedes sacar solo la prueba de encaje). Usa solo un LED de poco calor.${base ? (base.cabe ? ` El globo se apoya por la boca en la base, que lleva el hueco para ${p.luz === 'vela' ? 'la vela LED' : 'el kit MH001'}.` : ' El globo se apoya por la boca en la base; por esta boca no cabe la luz elegida, así que la base lleva un agujero para un LED pequeño con cable.') : ''}${!base && !arriba && Math.abs(2 * c.rb - PUCK.d) < 3 ? ' La boca está pensada para que el globo se apoye sobre el disco MH001.' : ''}` };
}
/* ---------- formas nuevas de la lámpara: jarrón, campana, calabaza, moderna, poligonal, helicoidal, ondas, media esfera y paneles ----------
   Medidas de partida de cada tipo. d0, dm, d1 = Ø de abajo, del medio y de arriba; alto = alto de la foto. */
const LITO_FORMAS = {
  J: { cuello: ['Cuello alto', { diamAbajo: 130, diamMedio: 150, diamArriba: 75, alto: 190 }], reloj: ['Reloj de arena', { diamAbajo: 160, diamMedio: 95, diamArriba: 85, alto: 165 }], ancha: ['Boca ancha', { diamAbajo: 95, diamMedio: 120, diamArriba: 165, alto: 170 }] },
  K: { clasica: ['Clásica', { diamArriba: 50, diamAbajo: 180, alto: 165 }], baja: ['Ancha y baja', { diamArriba: 60, diamAbajo: 200, alto: 100 }], alta: ['Alta', { diamArriba: 50, diamAbajo: 170, alto: 230 }] },
  L: { diez: ['10 gajos', { diamAbajo: 134, alto: 115, lobulos: 10, fondo: 6 }], seis: ['6 gajos', { diamAbajo: 145, alto: 125, lobulos: 6, fondo: 10 }], catorce: ['14 gajos finos', { diamAbajo: 138, alto: 118, lobulos: 14, fondo: 4 }] },
  M: { dos: ['Torre de dos curvas', { diamArriba: 115, diamAbajo: 150, alto: 220, ondas: 2, fondo: 14 }], una: ['Una cintura', { diamArriba: 95, diamAbajo: 160, alto: 185, ondas: 1, fondo: 24 }], cuatro: ['Varias ondas', { diamArriba: 105, diamAbajo: 145, alto: 240, ondas: 4, fondo: 10 }] },
  N: { seis: ['Hexagonal', { diamAbajo: 135, alto: 150, lados: 6 }], tres: ['Triangular', { diamAbajo: 160, alto: 160, lados: 3 }], ocho: ['Octogonal', { diamAbajo: 145, alto: 150, lados: 8 }] },
  O: { una: ['Una vuelta', { diamAbajo: 126, alto: 170, vueltas: 1, lobulos: 6, fondo: 3.8 }], tres: ['Tres vueltas', { diamAbajo: 126, alto: 170, vueltas: 3, lobulos: 6, fondo: 1.2 }], fina: ['Giro fino', { diamAbajo: 126, alto: 170, vueltas: 6, lobulos: 6, fondo: 0.6 }] },
  P: { cuatro: ['4 anillos', { diamAbajo: 125, alto: 150, ondas: 4, fondo: 5 }], ocho: ['8 anillos', { diamAbajo: 125, alto: 150, ondas: 8, fondo: 2.5 }], doce: ['12 anillos finos', { diamAbajo: 125, alto: 150, ondas: 12, fondo: 1.6 }] },
  H: { techo: ['Techo, abierta por detrás', { diam: 152.4, traseraD: 140, tornilloD: 0 }], tornillo: ['Techo, con agujero para tornillo', { diam: 152.4, traseraD: 82, tornilloD: 8 }], pared: ['Aplique de pared', { diam: 105, traseraD: 92, tornilloD: 0 }], toque: ['Luz de pulsar', { diam: 105, traseraD: 54, tornilloD: 0 }] },
  Q: { suave: ['Arco suave · 90°', { panelW: 180, alto: 130, curva: 90 }], medio: ['Media vuelta · 180°', { panelW: 220, alto: 135, curva: 180 }], casi: ['Envolvente · 270°', { panelW: 235, alto: 160, curva: 270 }], plano: ['Plano con pie', { panelW: 150, alto: 110, curva: 0 }] },
  R: { una: ['Una onda larga', { panelW: 220, alto: 115, ondas: 1, amplitud: 22 }], tres: ['Tres ondas', { panelW: 220, alto: 115, ondas: 3, amplitud: 12 }], siete: ['Ondas finas', { panelW: 220, alto: 115, ondas: 7, amplitud: 3.5 }] },
  S: { suave: ['Superficie suave', { panelW: 205, alto: 145, ondas: 1, amplitud: 20 }], dos: ['Dos pliegues', { panelW: 205, alto: 145, ondas: 2, amplitud: 16 }], cinco: ['Ondas delicadas', { panelW: 205, alto: 145, ondas: 5, amplitud: 5 }] } };
const LITO_TUBO = 'JKLMNOP', LITO_PANEL = 'QRS', LITO_NUEVA = LITO_TUBO + 'H' + LITO_PANEL;
/* valores que pone cada tipo al elegirlo */
const LITO_TIPO = { J: { cima: 'abierta', colgar: false }, K: { cima: 'tapa', colgar: true, montaje: 'cable', montajeD: 10.5 }, L: { cima: 'tapa', colgar: false }, M: { cima: 'tapa', colgar: false }, N: { cima: 'tapa', colgar: false }, O: { cima: 'tapa', colgar: false }, P: { cima: 'tapa', colgar: false } };
/* radio interior rIn(a, z) de las formas de tubo (z de 0 a H + 8; los 4 mm de abajo y de arriba son rectos para que encajen),
   factor radial/normal del grosor y colocación horizontal de la foto. Cache de la última forma: el editor la pide a menudo. */
function litoForma(p, eT) {
  const t = p.tipo, H = +p.alto || 150, hb = 4, h = +p.holgura || 0.2, r0 = (+p.diamAbajo || 130) / 2 - eT, r1 = (+p.diamArriba || 100) / 2 - eT, rm = (+p.diamMedio || 120) / 2 - eT;
  const n = Math.max(1, Math.round(+p.ondas || 1)), lb = Math.max(2, Math.round(+p.lobulos || 6)), vu = Math.max(0, +p.vueltas || 0), nl = Math.max(3, Math.min(8, Math.round(+p.lados || 6))); let f = Math.max(0, +p.fondo || 0); const avisos = [];
  /* fondo de los relieves limitado para que la pared no se incline más de 45° */
  const tope = (x, que) => { if (f > x) { f = x; avisos.push(`He dejado ${que} en ${x.toFixed(1)} mm para que se imprima sin soportes.`); } };
  let R;
  if (t === 'J') R = (a, u) => { const m = 0.45; return Math.max(15, r0 * (u - m) * (u - 1) / m + rm * u * (u - 1) / (m * (m - 1)) + r1 * u * (u - m) / (1 - m)); };
  else if (t === 'K') { const s = Math.abs(r0 - r1) / H, k = Math.max(0, Math.min(0.1, (0.95 / Math.max(s, 0.01) - 1) / (2 * Math.PI))); R = (a, u) => { const w = 1 - u; return r1 + (r0 - r1) * (w + k * Math.sin(2 * Math.PI * w)); }; }
  else if (t === 'L') R = (a, u) => { const b = 0.62 + 0.38 * Math.pow(Math.sin(Math.PI * (0.04 + 0.9 * u)), 0.9); return r0 * b - f * b * (1.03 - Math.sqrt(Math.cos(lb * a / 2) ** 2 + 0.06)); };
  else if (t === 'M') { tope(Math.max(0, 0.9 - Math.abs(r0 - r1) / H) * H / (Math.PI * n), 'el fondo de las curvas'); R = (a, u) => r0 + (r1 - r0) * u - f * (1 - Math.cos(2 * Math.PI * n * u)) / 2; }
  else if (t === 'N') { const s = 2 * Math.PI / nl, ap = (+p.diamAbajo || 130) / 2 * Math.cos(s / 2) - eT; R = a => { const q = ((a % s) + s) % s - s / 2; return ap / Math.cos(q); }; }
  else if (t === 'O') { tope(0.85 * H / (lb * 2 * Math.PI * Math.max(vu, 0.05)), 'el fondo de la hélice'); R = (a, u) => r0 - f + f * Math.cos(lb * a - 2 * Math.PI * vu * lb * u); }
  else { tope(0.85 * H / (2 * Math.PI * n), 'el fondo de los anillos'); R = (a, u) => r0 - f - f * Math.cos(2 * Math.PI * n * u); }
  /* que quepa la luz en la base: si no, se agranda la forma entera */
  const min = u => { let m = Infinity; for (let i = 0; i < 360; i++) m = Math.min(m, R(i * Math.PI / 180, u)); return m; };
  const falta = p.colgar ? 0 : p.luz === 'vela' ? (+p.velaD || 38) / 2 + h + 2 : p.luz === 'tira' ? 24 : PUCK.d / 2 + h + 2; let k = 1;
  if (min(0) < falta) { k = falta / min(0); avisos.push(`He agrandado la forma un ${Math.ceil((k - 1) * 100)} % de ancho para que quepa la luz en la base.`); }
  const rIn = (a, z) => k * R(a, Math.min(1, Math.max(0, (z - hb) / H)));
  const s = 2 * Math.PI / nl, d = 1e-3;
  const fac = t === 'N' ? a => 1 / Math.cos(((a % s) + s) % s - s / 2)
    : (a, z) => { const r = rIn(a, z), rz = (rIn(a, z + 0.05) - rIn(a, z - 0.05)) / 0.1, ra = (rIn(a + d, z) - rIn(a - d, z)) / (2 * d) / r; return Math.min(2, Math.sqrt(1 + rz * rz + ra * ra)); };
  const porLado = t === 'N' && p.porLado !== false, N = porLado ? nl : Math.max(1, Math.min(4, +p.partes || 1));
  /* en las caras planas la foto va recta sobre la cara, no por ángulo */
  const uImg = a => { a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (t !== 'N') return a / (2 * Math.PI); const c = Math.min(nl - 1, Math.floor(a / s)), q = a - c * s - s / 2; return (c + (Math.tan(q) / Math.tan(s / 2) + 1) / 2) / nl; };
  let sum = 0, incl = 0, rmin = Infinity; for (let j = 0; j <= 60; j++) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12 + 0.01, z = hb + H * j / 60; sum += rIn(a, z); rmin = Math.min(rmin, rIn(a, z)); incl = Math.max(incl, Math.abs(rIn(a, z + 0.5) - rIn(a, z - 0.5))); }
  const ap = t === 'N' ? k * R(s / 2, 0) + eT : 0, rMed = sum / (61 * 24) + eT / 2;
  if (incl > 1.1) avisos.push('Ojo: con estas medidas hay zonas inclinadas más de 45°; pon soportes o haz la forma más alta.');
  return { rIn, fac, uImg, N, nl: t === 'N' ? nl : 0, H, hb, rMed, rmin, w: (t === 'N' ? 2 * ap * Math.tan(s / 2) * nl : 2 * Math.PI * rMed) / N, avisos };
}
/* tubo de sección libre: radio exterior por malla y radio interior con menos filas (es liso) */
function litoTubo(Re, Rn, Ht, ns, nz) {
  const m = K.newMesh(), P = m.pos, I = m.idx, q = 4, filas = []; for (let j = 0; j < nz; j += q) filas.push(j); filas.push(nz); const ca = [], sa = []; for (let s = 0; s < ns; s++) { ca.push(Math.cos(2 * Math.PI * s / ns)); sa.push(Math.sin(2 * Math.PI * s / ns)); }
  for (let j = 0; j <= nz; j++) for (let s = 0; s < ns; s++) { const r = Re[j * ns + s]; P.push(r * ca[s], r * sa[s], Ht * j / nz); }
  const ib = P.length / 3; for (const j of filas) for (let s = 0; s < ns; s++) { const r = Rn[j * ns + s]; P.push(r * ca[s], r * sa[s], Ht * j / nz); }
  const O = (j, s) => j * ns + s % ns, N = (k, s) => ib + k * ns + s % ns, nk = filas.length - 1;
  for (let j = 0; j < nz; j++) for (let s = 0; s < ns; s++) I.push(O(j, s), O(j, s + 1), O(j + 1, s + 1), O(j, s), O(j + 1, s + 1), O(j + 1, s));
  for (let k = 0; k < nk; k++) for (let s = 0; s < ns; s++) I.push(N(k, s), N(k + 1, s + 1), N(k, s + 1), N(k, s), N(k + 1, s), N(k + 1, s + 1));
  for (let s = 0; s < ns; s++) I.push(O(0, s), N(0, s), N(0, s + 1), O(0, s), N(0, s + 1), O(0, s + 1), O(nz, s), O(nz, s + 1), N(nk, s + 1), O(nz, s), N(nk, s + 1), N(nk, s));
  K.fixOrientation(m); return m;
}
const mPrisma = (pts, z0, z1) => K.keep(K.keep(K.keep(new (K.mf().CrossSection)([pts], 'Positive')).extrude(z1 - z0)).translate([0, 0, z0]));
const litoContorno = (r, n = 360) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, q = r(a); return [q * Math.cos(a), q * Math.sin(a)]; });
/* como mucho unos 450.000 cuadros por pantalla: con más, el móvil y la tablet se quedan sin memoria */
const litoPaso = (paso, w, h) => Math.max(paso, Math.sqrt(w * h / 450000));
const LITO_NOMBRE = { J: 'Jarrón', K: 'Campana', L: 'Calabaza', M: 'Lámpara moderna', N: 'Columna poligonal', O: 'Columna helicoidal', P: 'Columna de anillos', H: 'Media esfera', Q: 'Panel curvo', R: 'Panel ondulado', S: 'Panel esculpido' };
function litoFormaTubo(p, h, eMin, eMax, paso0, out) {
  const F = litoForma(p, eMax), { rIn, fac, H, hb } = F, Ht = H + 2 * hb, paso = litoPaso(paso0, 2 * Math.PI * F.rMed, Ht), solid = s => K.solidMesh(s);
  let ns = Math.max(96, Math.round(2 * Math.PI * F.rMed / paso)); if (F.nl) ns = Math.ceil(ns / F.nl) * F.nl; const nz = Math.max(16, Math.round(Ht / paso)), ni = Math.max(2, Math.round(H / paso));
  const cv = K.canvas(ns, ni), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, ns, ni);
  for (let k = 0; k < F.N; k++) { const X0 = Math.round(ns * k / F.N), X1 = Math.round(ns * (k + 1) / F.N); x.save(); x.beginPath(); x.rect(X0, 0, X1 - X0, ni); x.clip(); litoPinta(x, p.capas, k, X0, 0, X1 - X0, ni, F.w, H, +p.muestreo || 3000); x.restore(); }
  const L = litoClaridad(cv, ns, ni, p), Re = new Float32Array((nz + 1) * ns), Rn = new Float32Array((nz + 1) * ns), T = new Float32Array((nz + 1) * ns), col = new Float32Array(nz + 1), fc = new Float32Array(nz + 1), fx = new Uint8Array(nz + 1);
  for (let j = 0; j <= nz; j++) { const z = Ht * j / nz; fx[j] = z < hb || z > H + hb ? 1 : 0; }
  for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns, i = Math.min(ns - 1, Math.floor(F.uImg(a + 1e-6) * ns));
    for (let j = 0; j <= nz; j++) { const z = Ht * j / nz; col[j] = fx[j] ? eMax : litoGrosor(p, L[Math.min(ni - 1, Math.max(0, Math.round((H + hb - z) / H * (ni - 1)))) * ns + i]); }
    /* el límite de 45° se aplica a la cara de fuera entera (forma + relieve), no solo al relieve */
    for (let j = 0; j <= nz; j++) { const z = Ht * j / nz, q = j * ns + s; Rn[q] = rIn(a, z); fc[j] = fac(a, z); col[j] = Rn[q] + col[j] * fc[j]; }
    litoSinVoladizo(col, fx, Ht / nz);
    for (let j = 0; j <= nz; j++) { const q = j * ns + s; T[q] = fx[j] ? eMax : Math.min(eMax, Math.max(eMin, (col[j] - Rn[q]) / fc[j])); Re[q] = Rn[q] + T[q] * fc[j]; } }
  let pant = litoTubo(Re, Rn, Ht, ns, nz); const n = pant.pos.length / 3, luz = new Float32Array(n).fill(1); for (let i = 0; i < T.length; i++) luz[i] = Math.min(1, Math.exp(-1.15 * Math.max(0, T[i] - eMin))); pant.luz = luz;
  const nota = []; let rh = 0;
  if (p.colgar) {
    /* para colgar: cono interior a 45° en la misma pieza, con el agujero del cable o del portalámparas arriba */
    let top = Infinity; for (let i = 0; i < 360; i++) top = Math.min(top, rIn(i * Math.PI / 180, Ht)); rh = Math.max(2, (+p.montajeD || 10.5) / 2) + h / 2;
    if (rh > top - 3) { rh = Math.max(2, top - 3); nota.push(`El agujero pedido no cabe arriba: lo he dejado en ${(2 * rh).toFixed(1)} mm.`); }
    const m = K.newMesh(), nc = F.nl ? F.nl * 30 : 180;
    for (let s = 0; s < nc; s++) { const a = 2 * Math.PI * s / nc, c = Math.cos(a), d = Math.sin(a); let zw = Ht; const tope = Ht - H * 0.6; for (let i = 0; i < 60; i++) zw = Math.max(tope, 0.5 * zw + 0.5 * (Ht - (rIn(a, zw) - rh)));
      const rA = rIn(a, zw - 3) + 0.4, rB = rIn(a, zw) + 0.4; for (const [r, z] of [[rA, zw - 3], [rB, zw], [rh, Ht], [rh, Ht - 3]]) m.pos.push(r * c, r * d, z); }
    for (let s = 0; s < nc; s++) for (let k = 0; k < 4; k++) { const A = s * 4 + k, B = s * 4 + (k + 1) % 4, C2 = ((s + 1) % nc) * 4 + (k + 1) % 4, D = ((s + 1) % nc) * 4 + k; m.idx.push(A, B, C2, A, C2, D); }
    K.fixOrientation(m); pant = K.solidMesh(K.union([K.meshSolid(pant), K.meshSolid(m)]));
    litoLuz(pant, (X, Y, z) => { const a = Math.atan2(Y, X); return (Math.hypot(X, Y) - rIn(a, z)) / fac(a, z); }, eMin);
  }
  out.push(LM('Pantalla', pant, C.translucido)); const placas = [{ nombre: 'Pantalla', partes: ['Pantalla'], ajustes: LITO_LAM }];
  /* contorno de la sección: desplazado d mm hacia fuera (d = 0: cara interior) */
  const cont = (z, d) => litoContorno(a => rIn(a, z) + d * fac(a, z), F.nl ? F.nl * 60 : 720);
  const ranura = (zs, z0, z1) => K.subtract(mPrisma(cont(zs, eMax + h), z0, z1), mPrisma(cont(zs, -h), z0 - 1, z1 + 1));
  let tira = null;
  if (!p.colgar) { const HB = 15; tira = p.luz === 'tira' ? litoTira(p, F.rmin, HB, HB + H - 1) : null; const cuerpo = mPrisma(cont(0, eMax + 3), 0, HB);
    const base = K.subtract(tira ? K.union([cuerpo, tira.torre]) : cuerpo, ranura(0, HB - 3, HB + 1), ...(tira ? tira.huecos : litoHuecoLed(HB, h, 'hueco', p)));
    out.push(LM('Base', solid(base), C.negro)); placas.push({ nombre: 'Base', partes: ['Base'] });
    if (p.cima !== 'abierta') { /* boca abajo: se refleja en y para que la sección coincida al darle la vuelta */
      const esp = pts => pts.map(([X, Y]) => [X, -Y]).reverse(), pr = (d, z0, z1) => mPrisma(esp(cont(Ht, d)), z0, z1);
      const tapa = K.subtract(pr(eMax + 3, 0, 5), K.subtract(pr(eMax + h, 2, 6), pr(-h, 1, 7))); out.push(LM('Tapa', solid(tapa), p.tipo === 'L' ? C.verde : C.negro)); placas.push({ nombre: 'Tapa', partes: ['Tapa'] });
      if (p.tipo === 'L' && p.rabito !== false) { const rb = K.newMesh(), sg = 60; K.lathe([[0, 0], [11, 0], [7.5, 4], [6, 10], [6.5, 16], [0, 16]], 0, 0, sg, rb); out.push(LM('Rabito', rb, C.verde)); placas.push({ nombre: 'Rabito', partes: ['Rabito'] }); } } }
  litoFila(out);
  const luzT = p.colgar ? ` para colgar: se imprime de una pieza, con el agujero de arriba de ${(2 * rh).toFixed(1)} mm. Usa solo una bombilla LED de poco calor, que no toque la pantalla, y deja la instalación eléctrica a alguien que sepa.` : p.luz === 'vela' ? ' para vela LED de té.' : tira ? ` para tira LED USB de 5 V (cilindro de ${Math.round(2 * tira.R)} mm; unos ${tira.largo} cm de tira).` : ' para el kit de luz MH001.';
  return { layers: out, placas, frente: Math.PI / F.N, note: `${LITO_NOMBRE[p.tipo]} de litofanía${luzT} Cada pieza sale en su placa de Bambu. Imprime la pantalla de pie, en blanco, con relleno 100 %.${!p.colgar && p.cima !== 'abierta' ? ' La tapa se imprime boca abajo.' : ''}${p.tipo === 'L' && !p.colgar && p.cima !== 'abierta' && p.rabito !== false ? ' El rabito se pega encima de la tapa.' : ''} ${[...F.avisos, ...nota].join(' ')}`.trim() };
}
/* media esfera de una pieza, con el borde sobre la cama; la foto se ve de frente, como en un cuadro redondo */
/* media esfera y globos: por arriba se cierran casi en horizontal, así que llevan soportes de árbol ya activados (quedan por dentro) */
const LITO_SOP = { ...LITO_LAM, enable_support: '1', support_type: 'tree(auto)', support_threshold_angle: '30' };
function litoCupula(p, h, eMin, eMax, paso0, out) {
  const D = Math.max(40, +p.diam || 150), Ri = D / 2 - eMax, paso = litoPaso(paso0, 2 * Math.PI * Ri * 0.8, Ri * 1.57), rt = Math.max(0, +p.tornilloD || 0) / 2, phi1 = rt ? Math.acos((rt + h / 2) / Ri) : Math.PI / 2 - Math.min(0.2, 1 / Ri);
  const ns = Math.max(96, Math.round(2 * Math.PI * Ri / paso)), nk = Math.max(12, Math.round(Ri * phi1 / paso)), n = Math.round(D / paso), cv = K.canvas(n, n), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); litoPinta(x, p.capas, 0, 0, 0, n, n, D, D, +p.muestreo || 3000);
  const L = litoClaridad(cv, n, n, p), G = new Float32Array((nk + 1) * ns), col = new Float32Array(nk + 1), fx = new Uint8Array(nk + 1), px = v => Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
  for (let s = 0; s < ns; s++) { const a = 2 * Math.PI * s / ns; for (let k = 0; k <= nk; k++) { const f = phi1 * k / nk, r = (Ri + eMax / 2) * Math.cos(f); fx[k] = f * Ri < 3 || (rt && Ri * (phi1 - f) < 4) ? 1 : 0;
      col[k] = fx[k] ? eMax : litoGrosor(p, L[px(0.5 - r * Math.sin(a) / D) * n + px(0.5 + r * Math.cos(a) / D)]); } litoSinVoladizo(col, fx, Ri * phi1 / nk); for (let k = 0; k <= nk; k++) G[k * ns + s] = col[k]; }
  let m = litoCasquete(Ri, (s, k) => G[k * ns + s], ns, nk, phi1, !rt); const tr = Math.min(+p.traseraD || 0, D - 2 * eMax);
  if (tr > 0 && tr / 2 < Ri - 0.5) m = K.solidMesh(K.union([K.meshSolid(m), mAro(2, tr / 2, Math.sqrt(Ri * Ri - 4) + 0.6, 0, 192)]));
  litoLuz(m, (X, Y, Z) => Math.hypot(X, Y, Z) - Ri, eMin); out.push(LM('Media esfera', m, C.translucido)); litoFila(out);
  return { layers: out, placas: [{ nombre: 'Media esfera', partes: ['Media esfera'], ajustes: LITO_SOP }], frente: 'arriba', note: `Media esfera de litofanía de ${D} mm${tr > 0 ? `, abierta ${tr} mm por detrás` : ''}${rt ? `, con agujero de ${2 * rt} mm en el centro para el tornillo` : ''}. La foto se ve de frente. Se imprime con el borde sobre la cama, en blanco, con relleno 100 %; necesita soportes por dentro, y el proyecto de Bambu ya los lleva activados. Mide tu lámpara antes de imprimir y usa solo LED de poco calor.` };
}
/* paneles de pie: curvo (o plano), ondulado y esculpido. curva(x, v) → [X, Y, nx, ny] de la cara de atrás; la foto va hacia -y (hacia fuera) */
function litoCurva(p, eMax) {
  const W = +p.panelW || 200, H = +p.alto || 120, n = Math.max(1, Math.round(+p.ondas || 1)), avisos = [];
  if (p.tipo === 'Q') { const b = Math.max(0, Math.min(300, +p.curva || 0)) * Math.PI / 180; if (b < 0.02) return { W, H, avisos, X: x => [x, 0, 0, -1], prof: 0 }; const R = W / b - eMax; return { W, H, avisos, R, b, X: x => { const a = x / W * b; return [R * Math.sin(a), -R * Math.cos(a), Math.sin(a), -Math.cos(a)]; }, prof: 2 * R }; }
  const k = 2 * Math.PI * n / W; let A = Math.max(0, +p.amplitud || 10); const mx = Math.min(1 / (k * k * (eMax + 1.5)), p.tipo === 'S' ? H / (0.6 * Math.PI) * 0.9 : Infinity); if (A > mx) { A = mx; avisos.push(`He dejado la amplitud en ${A.toFixed(1)} mm: con más, la onda se cierra sobre sí misma o hace falta soporte.`); }
  const amp = v => p.tipo === 'S' ? A * (0.4 + 0.6 * Math.sin(Math.PI * v)) : A;
  return { W, H, avisos, A, X: (x, v) => { const a = amp(v), y = a * Math.sin(k * x), d = a * k * Math.cos(k * x), l = Math.hypot(1, d); return [x, y, d / l, -1 / l]; }, prof: 2 * A };
}
function litoPanel(p, h, eMin, eMax, paso0, out) {
  const Cv = litoCurva(p, eMax), { W, H } = Cv, hb = 4, Hp = H + 2 * hb, paso = litoPaso(paso0, W, Hp), nx = Math.max(8, Math.round(W / paso)), nz = Math.max(8, Math.round(Hp / paso)), ni = Math.max(2, Math.round(H / paso));
  const cv = K.canvas(nx, ni), x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, nx, ni); litoPinta(x, p.capas, 0, 0, 0, nx, ni, W, H, +p.muestreo || 3000); const L = litoClaridad(cv, nx, ni, p);
  const T = new Float32Array((nx + 1) * (nz + 1)), col = new Float32Array(nz + 1), fx = new Uint8Array(nz + 1), v = z => Math.min(1, Math.max(0, (z - hb) / H));
  for (let i = 0; i <= nx; i++) { const db = Math.min(i, nx - i) * W / nx - 2.5, bx = db < 0; for (let j = 0; j <= nz; j++) { const z = Hp * j / nz; fx[j] = bx || z < hb || z > H + hb ? 1 : 0; col[j] = fx[j] ? eMax : litoRefuerzo(eMax, db, litoGrosor(p, L[Math.min(ni - 1, Math.max(0, Math.round((H + hb - z) / H * (ni - 1)))) * nx + Math.min(nx - 1, i)])); } litoSinVoladizo(col, fx, Hp / nz); for (let j = 0; j <= nz; j++) T[j * (nx + 1) + i] = col[j]; }
  const m = K.newMesh(), P = m.pos, I = m.idx, M1 = (nx + 1) * (nz + 1), lz = new Float32Array(2 * M1).fill(1), q = (j, i) => j * (nx + 1) + i;
  for (const cara of [1, 0]) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const z = Hp * j / nz, [X, Y, a, b] = Cv.X(W * i / nx - W / 2, v(z)), t = cara ? T[q(j, i)] : 0; if (cara) lz[q(j, i)] = Math.min(1, Math.exp(-1.15 * Math.max(0, t - eMin))); P.push(X + a * t, Y + b * t, z); }
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { quad(q(j, i), q(j, i + 1), q(j + 1, i + 1), q(j + 1, i)); quad(M1 + q(j, i), M1 + q(j + 1, i), M1 + q(j + 1, i + 1), M1 + q(j, i + 1)); }
  for (let i = 0; i < nx; i++) { quad(q(0, i), M1 + q(0, i), M1 + q(0, i + 1), q(0, i + 1)); quad(q(nz, i), q(nz, i + 1), M1 + q(nz, i + 1), M1 + q(nz, i)); }
  for (let j = 0; j < nz; j++) { quad(q(j, 0), q(j + 1, 0), M1 + q(j + 1, 0), M1 + q(j, 0)); quad(q(j, nx), M1 + q(j, nx), M1 + q(j + 1, nx), q(j + 1, nx)); }
  K.fixOrientation(m); m.luz = lz; out.push(LM('Panel', m, C.translucido)); const placas = [{ nombre: 'Panel', partes: ['Panel'], ajustes: LITO_LAM }];
  if (p.pie !== false) { out.push(LM('Pie', K.solidMesh(litoPiePanel(p, Cv, h, eMax)), C.negro)); placas.push({ nombre: 'Pie', partes: ['Pie'] }); }
  litoFila(out);
  return { layers: out, placas, frente: -Math.PI / 2, note: `${p.tipo === 'Q' && !Cv.b ? 'Panel plano' : LITO_NOMBRE[p.tipo]} de litofanía de ${W} × ${Hp} mm${Cv.b ? ' (ancho medido siguiendo la curva)' : ''}. Imprímelo de pie, en blanco, con relleno 100 % y brim.${p.pie !== false ? ' El borde de abajo entra en la ranura del pie.' : ''} La luz va por detrás: una tira LED USB o una lamparita LED de poco calor. ${Cv.avisos.join(' ')}`.trim() };
}
/* pie con ranura que sigue la curva del panel */
function litoPiePanel(p, Cv, h, eMax) {
  const { W } = Cv, N = 240, banda = (d0, d1, ex) => { const A = [], B = []; for (let i = 0; i <= N; i++) { const [X, Y, a, b] = Cv.X((W + 2 * ex) * (i / N - 0.5), 0); A.push([X + a * d1, Y + b * d1]); B.push([X + a * d0, Y + b * d0]); } return [...A, ...B.reverse()]; };
  const cuerpo = Cv.b ? mPrisma(banda(-Math.min(12, Cv.R - 2), eMax + 12, Math.min(5, (2 * Math.PI - Cv.b) / Cv.b * W / 2 - 2)), 0, 8) : (() => { const y = Cv.prof / 2; return mBox(-W / 2 - 5, -y - eMax - 14, 0, W / 2 + 5, y + 14, 8); })();
  return K.subtract(cuerpo, mPrisma(banda(-h, eMax + h, h), 5, 9));
}
/* prueba de encaje: solo la parte que encaja en la luz o en el soporte, para comprobarla antes de imprimir la lámpara entera */
function litoPrueba(p, h, eMax) {
  const tipo = p.tipo || 'A'; let sol, que;
  if (tipo === 'E') { const Ri = Math.max(40, +p.diam || 120) / 2 - eMax, c = litoCuello(p, h, Ri, Ri + eMax), z0 = Math.sqrt(Math.max(1, Ri * Ri - c.rb * c.rb)) + 2;
    sol = K.keep(K.subtract(K.union([...c.sol, mCyl(2, c.rb + c.wN + 5, c.rb + c.wN + 5, z0 - 2, 128)]), c.hueco, mBox(-500, -500, -50, 500, 500, z0 - 2)).translate([0, 0, -(z0 - 2)]));
    que = `el cuello de la boca (hueco de ${(2 * c.rb).toFixed(1)} mm, exterior ${(2 * c.rx).toFixed(1)} mm)`; }
  else if (tipo === 'H') { const D = Math.max(40, +p.diam || 150), tr = Math.min(+p.traseraD || 0, D - 2 * eMax); sol = mAro(3, (tr || D - 2 * eMax) / 2, D / 2, 0); que = `el borde de atrás (exterior ${D} mm, hueco ${(tr || D - 2 * eMax).toFixed(1)} mm)`; }
  else if (LITO_PANEL.includes(tipo)) { const q = { ...p, tipo: 'Q', curva: 0, panelW: 40, alto: 32 }, L = [LM('Prueba de encaje', K.solidMesh(litoPiePanel(q, litoCurva(q, eMax), h, eMax)), C.negro), LM('Prueba: panel', K.solidMesh(mBox(-20, 0, 0, 20, 40, eMax)), C.translucido)]; litoFila(L);
    return { layers: L, placas: [{ nombre: 'Prueba de encaje', partes: L.map(l => l.name) }], note: 'Prueba de encaje: un trozo de pie y un panel liso de 40 × 40 mm, para ver si el panel entra en la ranura. Quita la casilla «Solo la prueba de encaje» para sacar todas las piezas.' }; }
  else if (tipo === 'F' || (LITO_TUBO.includes(tipo) && p.colgar)) { const rH = Math.max(2, (+p.montajeD || 40.5) / 2); sol = K.subtract(mCyl(3, rH + 6, rH + 6, 0, 96), mCyl(5, rH + h / 2, rH + h / 2, -1, 96)); que = `el agujero del montaje (${(2 * rH).toFixed(1)} mm)`; }
  else if (p.luz === 'tira') { const t = litoTira(p, 100, 10, 24); sol = K.subtract(K.union([mCyl(10, t.R + 10, t.R + 10, 0, 96), t.torre]), ...t.huecos); que = 'el cilindro, la ranura de la tira y el canal del cable'; }
  else { const r = (p.luz === 'vela' ? (+p.velaD || 38) / 2 : PUCK.d / 2) + h + 4, z = p.luz === 'vela' ? 10 : PUCK.h + 0.4 + LITO_CABLE + 2; sol = K.subtract(mCyl(z, r, r, 0, 128), ...litoHuecoLed(z, h, 'prueba', p));
    que = p.luz === 'vela' ? 'el hueco de la vela' : 'el hueco del disco MH001 y la bajada del cable'; }
  return { layers: [LM('Prueba de encaje', K.solidMesh(sol), C.negro)], placas: [{ nombre: 'Prueba de encaje', partes: ['Prueba de encaje'] }], note: `Prueba de encaje: es solo ${que}, para ver que encaja antes de imprimir la lámpara entera. Quita la casilla «Solo la prueba de encaje» para sacar todas las piezas.` };
}
function gLitoLampara(p) {
  if (!K.hasCSG()) throw new Error('Este modelo necesita el cálculo de sólidos (Manifold), que no se ha podido cargar. Recarga la página.');
  let { eMin, eMax, paso } = litoAjustes(p); if (p.tipo === 'E') { const R = (+p.diam || 120) / 2; paso = litoPaso(paso, 2 * Math.PI * R, Math.PI * R); }
  if (p.tipo === 'F') paso = litoPaso(paso, Math.PI * ((+p.diamAbajo || 140) + (+p.diamArriba || 90)) / 2, +p.alto || 120); p = { ...p, _eMin: eMin, _eMax: eMax, _paso: paso };
  const h = +p.holgura || 0.2, tipo = p.tipo || 'A', H = +p.alto, hb = 4, Ht = H + 2 * hb, HB = tipo === 'C' && p.luz === 'tira' ? 10 : 15;
  const solid = s => K.solidMesh(s); const out = [];
  /* los huecos para poner una foto después no se imprimen */
  p.capas = (p.capas || []).filter(l => !l.hueco);
  if (p.prueba) return litoPrueba(p, h, eMax);
  if (LITO_TUBO.includes(tipo)) return litoFormaTubo(p, h, eMin, eMax, paso, out);
  if (tipo === 'H') return litoCupula(p, h, eMin, eMax, paso, out);
  if (LITO_PANEL.includes(tipo)) return litoPanel(p, h, eMin, eMax, paso, out);
  if (tipo === 'C') {
    const a = p.ancho / 2 - eMax, T = a - 1, mg = 2.4;
    /* imanes: la parte de fuera de cada columna se ensancha para que quepa el imán con 0,8 mm de pared */
    const conTira = p.luz === 'tira'; if (conTira) p = { ...p, imanes: false };
    const imD = +p.imanD || 8, imH = +p.imanH || 2, po = p.imanes ? Math.max(4, imD + 2 * h + 1.6) : conTira ? 7 : 4, Wq = 2 * (a + eMax + po + mg);
    /* 4 caras */
    const nI = Math.max(2, Math.round(2 * (a - 4) / paso)), nJ = Math.max(2, Math.round(H / paso));
    for (let c = 0; c < 4; c++) {
      const cv = K.canvas(nI, nJ); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, nI, nJ); litoPinta(x, p.capas, c, 0, 0, nI, nJ, 2 * (a - 4), H, +p.muestreo || 3000);
      const L = litoClaridad(cv, nI, nJ, p);
      const W = 2 * T, Hp = H + 6;
      const m = litoCara(W, Hp, (i, j, nx, ny) => { const t = -T + W * i / (nx - 1), z = Hp * (1 - j / (ny - 1)); if (Math.abs(t) > a - 4 || z < 3 || z > H + 3) return eMax;
        const ii = Math.min(nI - 1, Math.max(0, Math.round((t + a - 4) / (2 * (a - 4)) * (nI - 1)))), jj = Math.min(nJ - 1, Math.max(0, Math.round((H + 3 - z) / H * (nJ - 1)))); return litoRefuerzo(eMax, a - 4 - Math.abs(t), litoGrosor(p, L[jj * nI + ii])); }, paso,
        (i, j, nx, ny) => { const z = Hp * (1 - j / (ny - 1)); return z < 3 || z > H + 3; });
      litoLuz(m, (x, y) => -y, eMin); out.push(LM('Cara ' + (c + 1), m, C.translucido));
    }
    /* base con columnas y tapa */
    const k = K.keep, MF = K.mf(); const r = 4;
    const losa = (z0, z1) => { const w2 = Wq / 2; return K.union([mBox(-w2 + r, -w2, z0, w2 - r, w2, z1), mBox(-w2, -w2 + r, z0, w2, w2 - r, z1), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => mCyl(z1 - z0, r, r, z0, 32, sx * (w2 - r), sy * (w2 - r)))]); };
    const lados = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const ranura = (z0, z1, ext = 0) => K.union(lados.map(([ux, uy]) => { const t0 = -T - h - ext, t1 = T + h + ext, n0 = a - h - ext, n1 = a + eMax + h + ext;
      return ux ? mBox(Math.min(ux * n0, ux * n1), t0, z0, Math.max(ux * n0, ux * n1), t1, z1) : mBox(t0, Math.min(uy * n0, uy * n1), z0, t1, Math.max(uy * n0, uy * n1), z1); }));
    const col = (z0, z1, ext = 0) => K.union([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => { const q0 = a - 4 - ext, q1 = a + eMax + po + ext; return mBox(Math.min(sx * q0, sx * q1), Math.min(sy * q0, sy * q1), z0, Math.max(sx * q0, sx * q1), Math.max(sy * q0, sy * q1), z1); }));
    const zTop = HB + H + 4;
    if (conTira) {
      /* con tira LED, 2 piezas como en las fotos: base plana con el cilindro, y marco con las 4 columnas y la tapa en una pieza
         (se imprime boca abajo). Las columnas acaban en un tetón que entra a presión en la base; las caras van en las ranuras. */
      const tira = litoTira(p, a, HB, zTop - 7), Lh = 6, qc = a + eMax + (h + po) / 2, rT = 2.5;
      const esq = (r, z0, z1) => K.union([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => mCyl(z1 - z0, r, r, z0, 48, sx * qc, sy * qc)));
      const base = K.subtract(K.union([losa(0, HB), tira.torre]), ranura(HB - 3, HB + 1), esq(rT + h / 4, HB - 5, HB + 1), ...tira.huecos);
      let marco = K.union([col(HB, zTop), losa(zTop - 4, zTop - 4 + Lh), esq(rT, HB - 4.5, HB + 0.5)]);
      marco = K.subtract(marco, ranura(HB - 1, zTop - 1));
      marco = K.keep(K.keep(marco.rotate([180, 0, 0])).translate([0, 0, zTop - 4 + Lh]));
      out.unshift(LM('Base con cilindro', solid(base), C.negro), LM('Marco con columnas', solid(marco), C.negro));
      return { layers: litoCaras(out, p), placas: [...litoPlacasCaras(p), { nombre: 'Base con cilindro', partes: ['Base con cilindro'] }, { nombre: 'Marco con columnas', partes: ['Marco con columnas'] }],
        note: `Cubo de litofanía para tira LED USB de 5 V y ${+p.tiraAncho || 10} mm de ancho (cilindro de ${Math.round(2 * tira.R)} mm; para cubrirlo entero hacen falta unos ${tira.largo} cm de tira). Son 2 piezas negras (base con el cilindro y marco con las columnas, que se imprime boca abajo) y 4 caras. Cada pieza sale en su placa de Bambu. Imprime las caras de pie, en blanco, con relleno 100 %, borde de adherencia (brim) y velocidad baja (el proyecto de Bambu ya lo lleva).${p.orejas === false ? '' : ' Las orejas de las esquinas sujetan la cara a la cama: córtalas a ras con un cúter antes de montar. En la P2S, pon el ventilador auxiliar a 0 y la cama a 60 °C en los ajustes del filamento blanco: sopla por la derecha y levanta esa esquina.'} Monta: mete la tira desde abajo por la ranura que hay junto al cilindro, enróllala en espiral hacia arriba (con su adhesivo) y sujeta el final con una brida o una pinza; el cable va por el canal de debajo de la base y sale por un lado. Con el marco boca abajo, mete las 4 caras por las ranuras de las columnas con el relieve hacia fuera (si no, la foto se ve al revés) y cierra apretando la base: los tetones de las columnas entran a presión en sus agujeros.` };
    }
    /* la tapa apoya en las columnas con su hueco de 4 mm: el cilindro de la tira acaba 3 mm por debajo */
    let base = K.union([losa(0, HB), col(HB - 1, zTop)]);
    base = K.subtract(base, ranura(HB - 3, zTop + 1), ...litoHuecoLed(HB, h, 'hueco', p));
    const Lh = p.imanes ? Math.max(6, 5 + imH + 0.2) : 6, zf = Lh - 4;
    /* hueco del imán en el centro de la parte de fuera de cada columna (arriba de la columna y en el fondo del hueco de la tapa) */
    const qc = a + eMax + (h + po) / 2, rI = (imD + h) / 2, iman = (z0, z1) => K.union([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => mCyl(z1 - z0, rI, rI, z0, 48, sx * qc, sy * qc)));
    if (p.imanes) base = K.subtract(base, iman(zTop - imH - 0.2, zTop + 1));
    const tapa = K.subtract(losa(0, Lh), col(zf, Lh + 1, h), ranura(Lh - 3, Lh + 1), ...(p.imanes ? [iman(zf - imH - 0.2, zf + 0.5)] : []));
    out.unshift(LM('Base con columnas', solid(base), C.negro), LM('Tapa', solid(tapa), C.negro));
    return { layers: litoCaras(out, p), placas: [...litoPlacasCaras(p), { nombre: 'Base con columnas', partes: ['Base con columnas'] }, { nombre: 'Tapa', partes: ['Tapa'] }], note: 'Cubo de litofanía ' + (p.luz === 'vela' ? 'para vela LED de té. ' : 'para el kit de luz MH001. ') + 'Cada pieza sale en su placa de Bambu. ' + (p.imanes ? `Lleva 8 imanes de ${p.imanD || 6} × ${p.imanH || 2} mm (4 en las columnas y 4 en la tapa): pégalos con una gota de pegamento y fíjate en que se atraigan antes de que seque. ` : '') + 'Imprime las caras de pie, en blanco, con relleno 100 %, borde de adherencia (brim) y velocidad baja (el proyecto de Bambu ya lo lleva).' + (p.orejas === false ? '' : ' Las orejas de las esquinas sujetan la cara a la cama: córtalas a ras con un cúter antes de montar. En la P2S, pon el ventilador auxiliar a 0 y la cama a 60 °C en los ajustes del filamento blanco: sopla por la derecha y levanta esa esquina.') + ' Monta: disco LED en la base, cable por la ranura, caras deslizando por las columnas con el relieve hacia fuera (si no, la foto se ve al revés) y la tapa encima.' };
  }
  /* A, B, D: pantalla redonda o cónica */
  if (tipo === 'E') return litoEsfera(p, h, eMin, eMax, paso, out);
  const N = Math.max(1, Math.min(4, +p.partes || 1)); const Rb = (tipo === 'F' ? +p.diamAbajo || 140 : p.ancho) / 2 - eMax; const Rt = tipo === 'D' ? Rb * 0.72 : tipo === 'F' ? Math.min(Rb, (+p.diamArriba || 90) / 2 - eMax) : Rb;
  const rIn = z => Rb + (Rt - Rb) * z / Ht; const Rm = (Rb + Rt) / 2 + eMax / 2;
  const ns = Math.max(96, Math.round(2 * Math.PI * Rm / paso)), nz = Math.max(8, Math.round(Ht / paso)); const nzi = Math.max(2, Math.round(H / paso));
  const cv = K.canvas(ns, nzi); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, ns, nzi);
  const sg = litoSegs(p);
  for (let k = 0; k < N; k++) { const X0 = Math.round(ns * k / N), X1 = Math.round(ns * (k + 1) / N); x.save(); x.beginPath(); x.rect(X0, 0, X1 - X0, nzi); x.clip(); litoPinta(x, p.capas, k, X0, 0, X1 - X0, nzi, sg.w, H, +p.muestreo || 3000); x.restore(); }
  const L = litoClaridad(cv, ns, nzi, p);
  /* la imagen se ve desde fuera de izquierda a derecha al girar en sentido antihorario visto desde arriba */
  const Tg = new Float32Array((nz + 1) * ns), fx = new Uint8Array(nz + 1), col = new Float32Array(nz + 1);
  for (let j = 0; j <= nz; j++) { const z = Ht * j / nz; fx[j] = z < hb || z > H + hb ? 1 : 0; }
  for (let s = 0; s < ns; s++) { for (let j = 0; j <= nz; j++) { const z = Ht * j / nz; col[j] = fx[j] ? eMax : litoGrosor(p, L[Math.min(nzi - 1, Math.max(0, Math.round((H + hb - z) / H * (nzi - 1)))) * ns + s]); }
    litoSinVoladizo(col, fx, Ht / nz); for (let j = 0; j <= nz; j++) Tg[j * ns + s] = col[j]; }
  const pant = litoLuz(litoPantalla(rIn, (s, j) => Tg[j * ns + s], Ht, ns, nz), (x, y, z) => Math.hypot(x, y) - rIn(z), eMin);
  out.push(LM('Pantalla', pant, C.translucido));
  const ex = tipo === 'D' ? 0.2 : tipo === 'F' ? 0.2 + 4 * (Rb - Rt) / Ht : 0; const ranuraDe = (R, z0, z1) => mAro(z1 - z0, R - h - ex, R + eMax + h + ex, z0);
  const RoB = Rb + eMax + 3, RoT = Rt + eMax + 3;
  if (tipo === 'F') {
    /* tulipa: abierta abajo; arriba un aro con cruceta (3 brazos) que se monta en el arpa o en el portalámparas. Se imprime boca abajo:
       brazos sobre la cama y la ranura hacia arriba; el borde de arriba de la pantalla entra en la ranura (con pegamento) */
    const rH = Math.max(2, (+p.montajeD || 40.5) / 2), RoT2 = Rt + eMax + 3, hub = rH + 6, Lr = 9, e = 3, ri = Rt - h - ex - 2;
    const brazos = [0, 120, 240].map(a => K.keep(mBox(hub - 1, -4, 0, ri + 1, 4, e).rotate([0, 0, a])));
    let aro = K.union([mAro(Lr, ri, RoT2, 0), mCyl(e, hub, hub, 0, 96), ...brazos]);
    aro = K.subtract(aro, ranuraDe(Rt, Lr - 4, Lr + 1), mCyl(e + 2, rH + h / 2, rH + h / 2, -1, 96));
    out.push(LM('Aro de montaje', solid(aro), C.negro));
    litoFila(out);
    const mt = { arpa: 'arpa de lámpara', e27: 'portalámparas E27 (con su anillo)', e14: 'portalámparas E14 (con su anillo)', otro: 'montaje' }[p.montaje] || 'montaje';
    return { layers: out, placas: [{ nombre: 'Pantalla', partes: ['Pantalla'], ajustes: LITO_LAM }, { nombre: 'Aro de montaje', partes: ['Aro de montaje'] }], frente: Math.PI / N,
      note: `Tulipa de litofanía para ${mt}: agujero de ${(2 * rH).toFixed(1)} mm. Usa solo una bombilla LED de poco calor, nunca incandescente, y que la bombilla no toque la pantalla. Cada pieza sale en su placa de Bambu. La pantalla se imprime de pie, en blanco, con relleno 100 %; el aro se imprime con los brazos sobre la cama. Pega el borde de arriba de la pantalla dentro de la ranura del aro. Antes, si quieres, imprime solo la prueba de encaje para comprobar el agujero.` };
  }
  /* tira LED: el cilindro acaba 3 mm por debajo de la tapa (la tapa entra 3 mm sobre la pantalla) */
  const conTira = p.luz === 'tira', textoTira = t => ` para tira LED USB de 5 V y ${+p.tiraAncho || 10} mm de ancho (cilindro de ${Math.round(2 * t.R)} mm; para cubrirlo entero hacen falta unos ${t.largo} cm de tira).`;
  let tiraI = null;
  /* base / pie */
  if (tipo === 'D') {
    const Rf = Math.max(40, RoB * 0.75), rs = 15; const z1 = 8 + (Rf - 3 - rs), z2 = z1 + 8, z3 = z2 + 22, z4 = z3 + 6, z5 = z4 + (RoB - rs), z6 = z5 + HB;
    const prof = [[0, 0], [Rf, 0], [Rf, 5], [Rf - 3, 8], [rs, z1], [rs, z2], [rs + 7, z2 + 7], [rs + 7, z2 + 15], [rs, z3], [rs, z4], [RoB, z5], [RoB, z6], [0, z6]];
    let pie = K.meshSolid(K.lathe(prof, 0, 0, 160));
    const zp = z6 - PUCK.h - 0.4;
    if (conTira) {
      /* la tira sube por el agujero del pie hasta dentro del cilindro y sale por una ventana de abajo del cilindro */
      tiraI = litoTira(p, Rt, z6, z6 + H - 1); const tw = +p.tiraAncho || 10, R = tiraI.R;
      pie = K.subtract(K.union([pie, tiraI.torre]), ranuraDe(Rb, z6 - 3, z6 + 1), mCyl(z6 + 2, LITO_USB, LITO_USB, -1, 64), mCyl(4, R - LITO_TIRA.pared, R - LITO_TIRA.pared, z6 - 1.5, 96),
        mBox(-(tw + 1) / 2, 0, z6 + 1, (tw + 1) / 2, R + 1, z6 + 2 + Math.max(6, tw)), mBox(-5, -Rf - 2, -1, 5, 0, 6));
    } else pie = p.luz === 'vela' ? K.subtract(pie, ranuraDe(Rb, z6 - 3, z6 + 1), ...litoHuecoLed(z6, h, 'pie', p))
      : K.subtract(pie, ranuraDe(Rb, z6 - 3, z6 + 1), ...litoHuecoLed(z6, h, 'pie', p), mCyl(zp + 2, LITO_USB, LITO_USB, -1, 64), mBox(-5, -Rf - 2, -1, 5, 0, 6), mBox(-5, -PUCK.d / 2 - 1, zp - LITO_CABLE, 5, 0, zp + 0.5));
    out.push(LM('Pie', solid(pie), C.negro));
  } else {
    if (conTira) tiraI = litoTira(p, Rb, HB, HB + H - 1);
    const base = conTira ? K.subtract(K.union([mCyl(HB, RoB, RoB, 0, 160), tiraI.torre]), ranuraDe(Rb, HB - 3, HB + 1), ...tiraI.huecos)
      : K.subtract(mCyl(HB, RoB, RoB, 0, 160), ranuraDe(Rb, HB - 3, HB + 1), ...litoHuecoLed(HB, h, 'hueco', p));
    out.push(LM('Base', solid(base), C.negro));
  }
  /* tapa (boca abajo: la cara de fuera sobre la cama) */
  if (tipo === 'B') {
    const Rd = Rt - 2; const ring = K.subtract(mCyl(5, RoT, RoT, 0, 160), ranuraDe(Rt, 2, 6), mCyl(7, Rd, Rd, -1, Math.max(48, Math.round(2 * Math.PI * Rd / paso))));
    const n = Math.max(2, Math.round(2 * Rd / paso)); const cv2 = K.canvas(n, n); const x2 = cv2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, n, n); litoPinta(x2, p.capas, LITO_TAPA, 0, 0, n, n, 2 * Rd, 2 * Rd, +p.muestreo || 3000);
    const L2 = litoClaridad(cv2, n, n, p);
    /* boca abajo: se ve desde arriba en espejo → se invierte x */
    const disco = litoDisco(Rd, (xx, yy) => { if (Math.hypot(xx, yy) >= Rd) return eMax; const i = Math.round((xx + Rd) / (2 * Rd) * (n - 1)), j = Math.round((Rd - yy) / (2 * Rd) * (n - 1)); return litoGrosor(p, L2[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, n - 1 - i))]); }, paso).mesh; litoLuz(disco, (x, y, z) => z, eMin);
    /* aro y disco juntos: dos colores en la misma pieza */
    out.push(LM('Tapa', solid(ring), C.negro), LM('Tapa: foto', disco, C.translucido));
  } else out.push(LM('Tapa', solid(K.subtract(mCyl(5, RoT, RoT, 0, 160), ranuraDe(Rt, 2, 6))), C.negro));
  /* en fila; la tapa B y su foto se mueven juntas */
  const grupos = []; for (const L of out) { if (L.name === 'Tapa: foto') grupos[grupos.length - 1].push(L); else grupos.push([L]); }
  const caja = g => ({ mesh: K.mergeMeshes(g.map(L => L.mesh)) }); const tmp = grupos.map(caja); const before = tmp.map(t => t.mesh.pos.slice(0, 3));
  litoFila(tmp); grupos.forEach((g, i) => { const d = [0, 1, 2].map(c => tmp[i].mesh.pos[c] - before[i][c]); for (const L of g) K.translateMesh(L.mesh, d[0], d[1], d[2]); });
  const nombre = { A: 'Lámpara de litofanía (tapa lisa)', B: 'Lámpara de litofanía con foto en la tapa', D: 'Lámpara cónica de litofanía con pie' }[tipo];
  const placas = [{ nombre: 'Pantalla', partes: ['Pantalla'], ajustes: LITO_LAM }, { nombre: tipo === 'D' ? 'Pie' : 'Base', partes: [tipo === 'D' ? 'Pie' : 'Base'] }, tipo === 'B' ? { nombre: 'Tapa con foto', partes: ['Tapa', 'Tapa: foto'], ajustes: LITO_LAM } : { nombre: 'Tapa', partes: ['Tapa'] }];
  return { layers: out, placas, frente: Math.PI / N, note: nombre + (conTira ? textoTira(tiraI) : p.luz === 'vela' ? ' para vela LED de té.' : ' para el kit de luz MH001.') + ' Cada pieza sale en su placa de Bambu. Imprime la pantalla de pie, en blanco, con relleno 100 %. '
    + (conTira ? (tipo === 'D' ? 'El pie se imprime de pie. Mete la tira por el agujero de debajo del pie hasta dentro del cilindro, sácala por la ventana de abajo del cilindro y enróllala en espiral hacia arriba (con su adhesivo); sujeta el final con una brida o una pinza. El cable sale por la ranura de abajo del pie. '
      : 'Mete la tira desde abajo por la ranura que hay junto al cilindro, enróllala en espiral hacia arriba (con su adhesivo) y sujeta el final con una brida o una pinza; el cable va por el canal de debajo de la base y sale por un lado. ') + (tipo === 'B' ? 'La foto de la tapa recibe menos luz que con el disco LED, porque la tira alumbra hacia los lados. ' : '')
      : tipo === 'D' ? 'El pie se imprime de pie; el cable baja por dentro (agujero de 20 mm, cabe el enchufe USB) y sale por la ranura de abajo. ' : (p.luz === 'vela' ? 'La vela se saca empujando por el agujero de abajo. ' : 'El cable sale por la ranura de abajo de la base. ')) + 'La tapa se imprime boca abajo.' };
}
/* string art */
function gString(p, o = {}) {
  const forma = o.forma; const W = p.ancho, H = forma === 'corazon' ? W * 0.9 : p.alto; const tabW = Math.min(W * 0.4, 50);
  const F = frame(W + 8, H + (p.peana ? 34 : 8)); const cy = p.peana ? -13 : 0;
  const S = F.shape(forma, 0, cy, W, H); const inner = erode(F, S, p.marco);
  const f = font(p.fuente); const t = lines(p.texto, 'Aline'); const fit = forma === 'corazon' ? [0.62, 0.42] : [0.86, 0.6];
  const s = fitSize(t, f, W * fit[0], H * fit[1]); const T = and(F.text(t, f, s, 0, cy + (forma === 'corazon' ? -H * 0.06 : 0), { bold: 0.5 }), inner);
  const pt = forma === 'rect' ? 'radial' : 'verticales'; const hilos = F.draw(c => { c.lineWidth = p.hilo;
    if (pt === 'radial') { const n = Math.round(2 * (W + H) / p.sep); c.beginPath(); for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; c.moveTo(0, cy); c.lineTo(Math.cos(a) * W, cy + Math.sin(a) * W); } c.stroke(); }
    else { c.beginPath(); for (let x = -W / 2; x <= W / 2; x += p.sep) { c.moveTo(x, cy - H); c.lineTo(x, cy + H); } c.stroke(); } });
  const layers = [L('Marco', ring(F, S, p.marco), 0, p.grosor, C.rojo), L('Hilos', sub(and(hilos, inner), T), 0, 1.4, C.blanco), L('Texto', T, 0, p.grosor, C.blanco)];
  if (p.peana) { const yb = cy + H / 2; const tab = tabMask(F, 0, yb - 0.5, tabW); layers[0].mask = or(layers[0].mask, tab); layers.push(...standParts(F, tabW, p.grosor, 0, yb + 9)); }
  return { F, layers };
}
/* letra grande */
function gLetra(p, o = {}) {
  const fl = font(p.fuenteLetra); const ch = String(p.letra || 'M').trim().slice(0, 2) || 'M'; const m = measure([ch], fl); const s = p.alto / m.h; const Wl = m.w * s;
  const fn = font(p.fuente); const tn = lines(p.nombre, ''); const hasN = !!p.nombre && (o.v !== 'hundido' || !!p.unido);
  const dn = hasN ? tdim(tn, fn, Wl * 1.25) : null;
  const lamp = o.v === 'lampara';
  const extraW = (hasN ? dn.w + 10 : 0) + (lamp ? Wl + 8 : 0);
  const F = frame(Wl + extraW + 8, Math.max(p.alto, hasN ? dn.h + 6 : 0) + 8);
  const lx = -extraW / 2; const Lm = F.text([ch], fl, s, lx, 0); const g = p.grosor, pw = p.pared, su = p.suelo;
  const layers = [];
  const nx = lx + Wl / 2 + 5 + (hasN ? dn.w / 2 : 0) + (lamp ? Wl + 8 : 0);
  switch (o.v) {
    case 'maciza': layers.push(L('Letra', Lm, 0, g, C.verde)); break;
    case 'hundido': { if (p.unido) { layers.push(L('Letra', Lm, 0, g, C.verde)); break; }   /* nombre unido: no se incrusta, va por encima y unido */
      const nm = lines(p.nombre, 'rafael'); const s2 = p.vertical ? fitSize(nm, fn, p.alto * 0.85, Wl * 0.3) : fitSize(nm, fn, Wl * 0.9, p.alto * 0.25); const Tn = and(F.text(nm, fn, s2, lx, p.vertical ? 0 : p.alto * 0.12, { rot: p.vertical ? -Math.PI / 2 : 0 }), erode(F, Lm, 1.2)); layers.push(L('Letra', Lm, 0, g - 1.2, C.verde), L('Letra (cara)', sub(Lm, Tn), g - 1.2, g, C.verde), L('Nombre incrustado', Tn, g - 1.2, g, C.blanco)); break; }
    case 'textura': { const inn = erode(F, Lm, 1.6); const pt = and(F.pattern(p.patron, p.sep, p.grosorLinea), inn); layers.push(L('Letra', Lm, 0, g - 1, C.azul), L('Borde', ring(F, Lm, 1.6), g - 1, g, C.azul), L('Textura', pt, g - 1, g, C.celeste)); break; }
    case 'fondo': { const inn = erode(F, Lm, pw); const pt = and(F.pattern(p.patron, p.sep, p.grosorLinea), inn); layers.push(L('Suelo', Lm, 0, su, C.verde), L('Paredes', ring(F, Lm, pw), su, g, C.verde), L('Relieve del fondo', pt, su, su + 1.2, C.oro)); break; }
    case 'lampara': { const eb = extreme(F, erode(F, Lm, pw + 3.2), 'bottom'); layers.push(L('Trasera (agujero para cable)', sub(Lm, F.disk(eb[0], eb[1] - 0.5, 2.6)), 0, 1.6, C.rosa), L('Paredes', ring(F, Lm, pw), 1.6, g, C.rosa), L('Difusor (blanco)', shift(F, erode(F, Lm, 0), Wl + 8, 0), 0, 1.2, C.translucido)); break; }
    default: layers.push(L('Suelo', Lm, 0, su, C.oro), L('Paredes', ring(F, Lm, pw), su, g, C.marron));
  }
  if (hasN && p.unido) { const Tn = F.text(tn, fn, dn.s * 0.9, lx + Wl * 0.08, -(p.posNombre ?? -20) / 100 * p.alto);   /* positivo = más arriba */
    /* el contorno del nombre no sale desde la cama: empieza a mitad del grosor de la letra (ajustable) */
    const z0n = Math.max(0, Math.min(0.9, (p.zNombre ?? 50) / 100)) * g; layers.push(L('Nombre: contorno', close(F, dilate(F, Tn, 1.3), 1), z0n, g + 1.2, C.blanco), L('Nombre', Tn, g + 1.2, g + 2.6, C.rosa)); return { F, layers, note: 'El nombre va unido a la letra: se imprime tumbada, de una pieza.' + (z0n > 0 ? ' Las partes del nombre que sobresalen de la letra quedan en el aire: activa soportes (solo en la placa) al laminar.' : '') }; }
  if (hasN) { const Tn = F.text(tn, fn, dn.s, nx, 0); layers.push(L('Nombre: base', close(F, dilate(F, Tn, 1.4), 1), 0, 2, C.blanco), L('Nombre', Tn, 2, 3.4, C.rosa)); }
  return { F, layers, note: o.v === 'hundido' ? '' : (hasN ? 'El nombre se imprime aparte y se pega delante de la letra.' : '') };
}
/* placas QR */
function qrContent(p, v) {
  switch (v) {
    case 'wifi': { const e = s => String(s || '').replace(/([\\;,:"])/g, '\\$1'); return `WIFI:T:${p.cifrado};S:${e(p.ssid)};P:${e(p.clave)};;`; }
    case 'whatsapp': return `https://wa.me/${String(p.tel || '').replace(/\D/g, '')}${p.mensaje ? '?text=' + encodeURIComponent(p.mensaje) : ''}`;
    case 'redes': { const u = String(p.usuario || '').replace(/^@/, ''); return { instagram: `https://instagram.com/${u}`, tiktok: `https://www.tiktok.com/@${u}`, youtube: `https://youtube.com/@${u}`, facebook: `https://facebook.com/${u}`, x: `https://x.com/${u}` }[p.red]; }
    default: return p.url || 'https://';
  }
}
function gQR(p, o = {}) {
  const v = o.v || 'texto'; const W = p.ancho, m = W * 0.09, q = W - 2 * m; const f = font(p.fuente);
  const title = v === 'redes' ? '@' + String(p.usuario || '').replace(/^@/, '') : (p.titulo || ''); const tH = title ? W * 0.13 : 0;
  const logo = v === 'logo' || v === 'wifi' || v === 'resenas'; const lH = logo ? W * (v === 'resenas' ? 0.1 : 0.2) : 0; const sH = p.subtitulo ? W * 0.075 : 0;
  const top = p.forma === 'arco' ? W * 0.22 : m * 0.8;
  const H = top + (tH ? tH + m * 0.4 : 0) + (lH ? lH + m * 0.4 : 0) + q + (sH ? sH + m * 0.4 : 0) + m * 0.9;
  const tabW = Math.min(W * 0.5, 50); const F = frame(W + 8, H + (p.peana ? 34 : 8)); const y0 = -H / 2 - (p.peana ? 13 : 0);
  const S = F.shape(p.forma, 0, y0 + H / 2, W, H); let y = y0 + top; let D = F.blank();
  if (title) { const s = fitSize([title], f, q, tH); D = or(D, F.text([title], f, s, 0, y + tH / 2)); y += tH + m * 0.4; }
  if (lH) { if (v === 'wifi') D = or(D, K.wifiIcon(F, 0, y + lH * 0.05, lH, lH * 0.12)); else if (v === 'resenas') D = or(D, F.draw(c => { for (let k = -2; k <= 2; k++) { c.beginPath(); const pts = K.star(5, lH * 0.5, lH * 0.22, k * lH * 1.15, y + lH / 2); c.moveTo(...pts[0]); pts.forEach(pt => c.lineTo(...pt)); c.fill(); } }));
    else { const s = imgFit(p.img, q, lH); D = or(D, IM(F, p, 0, y + lH / 2, s.w, s.h)); } y += lH + m * 0.4; }
  D = or(D, F.qr(qrContent(p, v), 0, y + q / 2, q)); y += q + m * 0.4;
  if (sH) { const s = fitSize([p.subtitulo], font('montserrat'), q, sH); D = or(D, F.text([p.subtitulo], font('montserrat'), s, 0, y + sH / 2)); }
  const layers = [L('Placa', S, 0, 3, C.blanco), L('QR y textos', and(D, erode(F, S, 1)), 3, 4, C.negro)];
  if (p.peana) { const yb = y0 + H; const tab = tabMask(F, 0, yb, tabW); layers[0].mask = or(layers[0].mask, tab); layers.push(...standParts(F, tabW, 3, 0, yb + 9)); }
  return { F, layers, note: 'Prueba a escanear la vista previa del QR antes de imprimir. Imprime el relieve en color oscuro.' };
}
function gQRLista(p) {
  const items = String(p.lista || '').split('\n').map(l => l.split('|').map(s => s.trim())).filter(a => a[0]).slice(0, 4);
  if (!items.length) items.push(['Web', 'https://']);
  const n = items.length, q = p.tamQR, gap = 8, lab = q * 0.18; const hor = p.orientacion === 'horizontal';
  const f = font(p.fuente); const tH = p.titulo ? q * 0.3 : 0; const m = 8;
  const cw = q, ch = q + lab + 3;
  const W = hor ? n * cw + (n - 1) * gap + 2 * m : cw + 2 * m; const H = (hor ? ch : n * ch + (n - 1) * gap) + 2 * m + (tH ? tH + 4 : 0) + (p.forma === 'arco' ? W * 0.3 : 0);
  const tabW = Math.min(W * 0.5, 60); const F = frame(W + 2 * p.offset + 8, H + 2 * p.offset + (p.peana ? 34 : 8)); const y0 = -H / 2 - (p.peana ? 13 : 0);
  const S = F.shape(p.forma, 0, y0 + H / 2, W, H); let D = F.blank(); let y = y0 + m + (p.forma === 'arco' ? W * 0.3 : 0);
  if (tH) { const s = fitSize([p.titulo], f, W - 2 * m, tH); D = or(D, F.text([p.titulo], f, s, 0, y + tH / 2)); y += tH + 4; }
  items.forEach((it, i) => { const x = hor ? -W / 2 + m + cw / 2 + i * (cw + gap) : 0; const yy = hor ? y : y + i * (ch + gap);
    D = or(D, F.qr(it[1] || it[0], x, yy + q / 2, q)); const s = fitSize([it[0]], font('montserrat'), q, lab); D = or(D, F.text([it[0]], font('montserrat'), s, x, yy + q + 2 + lab / 2)); });
  const layers = [];
  if (p.offset > 0) layers.push(L('Fondo (capa 1)', dilate(F, S, p.offset), 0, 2, C.azul));
  const z = p.offset > 0 ? 2 : 0; layers.push(L('Placa', S, z, z + 2.6, C.blanco), L('QR y textos', and(D, erode(F, S, 1)), z + 2.6, z + 3.6, C.negro));
  if (p.peana) { const yb = y0 + H + p.offset; const tab = tabMask(F, 0, yb, tabW); layers[0].mask = or(layers[0].mask, tab); layers.push(...standParts(F, tabW, z + 2.6, 0, yb + 9)); }
  return { F, layers };
}
/* adorno portarretrato navideño */
function gPortarretrato(p) {
  const W = p.ancho; const F = frame(W + 18, W * 1.25 + 18); const S = F.shape(p.forma, 0, 0, W, W * (p.forma === 'bola' ? 1.12 : 1));
  const fit = FIT[p.forma] || [0, 0, 0, 0]; const cy = W * (fit[3] || 0) * 0.6; const r = p.dFoto / 2;
  const h = holeTab(F, S, 'arriba', 4); const cl = m => h.clear ? sub(m, h.clear) : m;
  let T = F.blank(); if (p.texto) { const f = font(p.fuente); const s = fitSize([p.texto], f, W * 0.52, W * 0.12); T = and(F.text([p.texto], f, s, 0, cy + r + W * 0.09), erode(F, S, 1.5)); }
  return { F, layers: [L('Fondo', h.base, 0, 1.6, C.rojo), L('Marco (foto dentro)', cl(sub(S, F.disk(0, cy, r))), 1.6, 3.2, C.rojo), L('Detalle', cl(sub(and(ring(F, F.disk(0, cy, r + 2.2), 1.2), S), T)), 3.2, 4, C.oro), L('Texto', cl(T), 3.2, 4.2, C.blanco)] };
}
function gCopo(p) {
  const R = p.diametro / 2; const F = frame(2 * R + 16, 2 * R + 16); const f = font(p.fuente);
  const rg = ring(F, F.disk(0, 0, R), 2.6); const sf = and(K.snowflake(F, 0, 0, R - 1.5, 1.8, p.semilla), F.disk(0, 0, R));
  const t = lines(p.texto, 'Aline'); const s = fitSize(t, f, 2 * R * 0.9, R * 0.5); const T = and(F.text(t, f, s, 0, 0, { bold: 0.4 }), F.disk(0, 0, R + 1));
  const h = holeTab(F, or(rg, sf, dilate(F, T, 1.4)), 'arriba', 4);
  return { F, layers: [L('Copo', h.base, 0, 2.6, C.blanco), L('Nombre', h.clear ? sub(T, h.clear) : T, 2.6, 3.6, C.rojo)] };
}
/* lámpara LED de texto (@social) */
function gLampTexto(p) {
  const f = font(p.fuente); const t = lines(p.texto, '@usuario'); const d = tdim(t, f, p.ancho); const barW = p.ancho * 0.92, barH = 8;
  const dep = p.fondoP, L0 = barW + 16; const F = frame(Math.max(p.ancho, L0) + 8, d.h + barH + dep + 20);
  const yT = -(d.h + barH + dep + 12) / 2 + d.h / 2; const T = F.text(t, f, d.s, 0, yT); const bar = F.rect(-barW / 2, yT + d.h / 2 - 2.5, barW / 2, yT + d.h / 2 + barH, 1);
  const panel = or(close(F, dilate(F, T, 0.8), 1), bar);
  const yb = yT + d.h / 2 + barH + 8 + dep / 2; const blk = F.rectC(0, yb, L0, dep, 3); const slot = F.rectC(0, yb, barW + 0.6, p.grosor + 0.4);
  const chan = F.rectC(0, yb, L0 - 4, Math.min(dep - 3, p.tira + 1.2), 0); const walls = sub(blk, chan, F.rect(L0 / 2 - 3, yb - 2.5, L0 / 2 + 1, yb + 2.5));
  return { F, layers: [L('Panel (translúcido)', panel, 0, p.grosor, C.translucido), L('Peana: tapa (boca abajo)', sub(blk, slot), 0, 4, C.negro), L('Peana: canal para tira LED', walls, 4, p.altoP, C.negro)], note: 'La peana se imprime boca abajo. La tira LED (COB de ' + p.tira + ' mm) se pega en el canal, justo bajo la ranura del panel; el cable sale por el lateral.' };
}
function gCortGrid(p) {
  const W = p.cols * p.celdaX, H = p.filas * p.celdaY; const F = frame(W + 2 * p.pestana + 8, H + 2 * p.pestana + 8);
  const box = F.rectC(0, 0, W, H, 1); const grid = F.draw(c => { c.lineWidth = p.pared; c.beginPath(); for (let i = 1; i < p.cols; i++) { const x = -W / 2 + i * p.celdaX; c.moveTo(x, -H / 2); c.lineTo(x, H / 2); } for (let j = 1; j < p.filas; j++) { const y = -H / 2 + j * p.celdaY; c.moveTo(-W / 2, y); c.lineTo(W / 2, y); } c.stroke(); });
  const blades = or(outline(F, box, p.pared), and(grid, box)); const ribs = or(outline(F, box, p.pared + p.pestana), and(dilate(F, grid, 1.2), box));
  return { F, layers: [L('Refuerzo', ribs, 0, 2, C.rosa), L('Cuchillas', blades, 2, p.alto, C.rosa)] };
}
/* sellos */
function gSello(p, o = {}) {
  const f = font(p.fuente);
  if (o.letras) {
    const chars = [...String(p.texto || 'ABC').replace(/\s/g, '')].slice(0, 30); const sz = p.tam, gap = 4; const cols = Math.min(chars.length, 6), rows = Math.ceil(chars.length / cols);
    const F = frame(cols * (sz + gap), rows * (sz + gap)); let base = F.blank(), rel = F.blank();
    chars.forEach((ch, i) => { const x = -cols * (sz + gap) / 2 + (i % cols + 0.5) * (sz + gap), y = -rows * (sz + gap) / 2 + ((i / cols | 0) + 0.5) * (sz + gap);
      const b = F.rectC(x, y, sz, sz, 2); base = or(base, b); const s = fitSize([ch], f, sz * 0.75, sz * 0.75); rel = or(rel, and(F.text([ch], f, s, x, y, { mirror: true }), erode(F, b, 1))); });
    return { F, layers: [L('Bases', base, 0, 3, C.rosa), L('Letras (espejo)', rel, 3, 3 + p.relieve, C.rosa)], note: 'Las letras salen en espejo para que el sello imprima al derecho.' };
  }
  const D = p.diametro; const F = frame(D + 10, D + 10); const forma = p.forma || 'circulo';
  const S = F.shape(forma, 0, 0, D, forma === 'rect' ? (p.alto || D * 0.6) : D); let R;
  if (p.modo === 'texto') { const t = lines(p.texto, 'Hecho con amor'); const fit = FIT[forma] || [.7, .55]; const s = fitSize(t, f, D * fit[0], (forma === 'rect' ? (p.alto || D * 0.6) : D) * fit[1]); R = F.text(t, f, s, 0, 0, { mirror: true }); }
  else { const s = imgFit(p.img, D * 0.82, D * 0.82); R = F.image(p.img, 0, 0, s.w, s.h, { thr: p.umbral, mirror: true }); }
  if (p.bordeSello) R = or(R, ring(F, erode(F, S, 1.2), 1));
  let zh = 0; const layers = [];
  if (p.mango) { const hh = forma === 'rect' ? Math.min(D, p.alto || D * 0.6) : D; const rp = Math.max(7, hh / 2 - 1.5), rs = Math.min(6, rp - 1), rk = Math.min(rp, 13); zh = (rp - rs) + 24;
    const m = K.newMesh(); K.lathe([[0, 0], [rk, 0], [rk, 2.5], [rs, 2.5 + (rk - rs)], [rs, zh - (rp - rs)], [rp, zh], [0, zh]], 0, 0, 64, m); layers.push(LM('Mango', m, C.gris)); }
  layers.push(L('Base', S, zh, zh + 3, C.lila), L('Relieve (espejo)', and(R, erode(F, S, 1)), zh + 3, zh + 3 + p.relieve, C.lila));
  return { F, layers, note: p.mango ? 'Se imprime en una pieza, con el mango apoyado en la cama y el relieve hacia arriba.' : '' };
}
/* letreros */
function gLetrero(p, o = {}) {
  const f = font(p.fuente); const t = lines(p.texto, 'NOAH'); const d = tdim(t, f, p.ancho);
  const F = frame(p.ancho + 2 * (p.contorno + (p.contorno2 || 0)) + 8, d.h + 2 * (p.contorno + (p.contorno2 || 0)) + 14);
  const T = F.text(t, f, d.s, 0, 0); let c1 = close(F, dilate(F, T, p.contorno), 1.5); let c2 = o.tres ? close(F, dilate(F, T, p.contorno + p.contorno2), 2) : null;
  const flat = (m) => { if (!p.pie) return m; const bb = bbox(F, m); return or(m, F.rect(bb.x0 + 2, bb.y1 - 5, bb.x1 - 2, bb.y1, 1)); };
  if (o.offset) { const base = flat(c1); return { F, layers: [L('Contorno', sub(base, T), 0, p.alto * 0.55, C.azul), L('Letras', T, 0, p.alto, C.blanco)] }; }
  if (o.tres) { c2 = flat(c2); return { F, layers: [L('Base', c2, 0, 3, C.negro), L('Contorno', c1, 3, 4.5, C.celeste), L('Letras', T, 4.5, 4.5 + p.alto, C.blanco)] }; }
  c1 = flat(c1); return { F, layers: [L('Base', c1, 0, 3, C.negro), L('Letras', T, 3, 3 + p.alto, C.blanco)] };
}
function gSeparadas(p, o = {}) {
  const f = font(p.fuente); const chars = [...String(p.texto || 'ELISA').replace(/\s/g, '')].slice(0, 16); const m = measure(['M'], f); const s = p.altura / m.h;
  const b = p.contorno + (o.tres ? p.contorno2 : 0); const ws = chars.map(ch => measure([ch], f).w * s + 2 * b); const gap = 4; const W = ws.reduce((a, c) => a + c, 0) + gap * (chars.length - 1);
  const F = frame(W + 6, p.altura + 2 * b + (o.plantilla ? p.altura + 2 * b + 14 : 6)); let x = -W / 2; let T = F.blank(), c1 = F.blank(), c2 = F.blank(); const ly = o.plantilla ? -(p.altura + 2 * b + 8) / 2 : 0;
  chars.forEach((ch, i) => { const cx = x + ws[i] / 2; const t = F.text([ch], f, s, cx, ly); T = or(T, t); c1 = or(c1, dilate(F, t, p.contorno)); if (o.tres) c2 = or(c2, dilate(F, t, b)); x += ws[i] + gap; });
  if (o.plantilla) { const yp = ly + p.altura / 2 + b + 8 + (p.altura + 2 * b) / 2; const pl = F.rectC(0, yp, W + 4, p.altura + 2 * b + 4, 3); const holes = shift(F, dilate(F, T, 0.4), 0, yp - ly);
    return { F, layers: [L('Letras: base', c1, 0, 3, C.azul), L('Letras', T, 3, 3 + p.alto, C.blanco), L('Plantilla de colocación', sub(pl, holes), 0, 1.6, C.gris)], note: 'Pega la plantilla en la pared, encaja las letras y retírala.' }; }
  if (o.tres) return { F, layers: [L('Base', c2, 0, 3, C.negro), L('Contorno', c1, 3, 4.5, C.celeste), L('Letras', T, 4.5, 4.5 + p.alto, C.blanco)] };
  return { F, layers: [L('Base', c1, 0, 3, C.negro), L('Letras', T, 3, 3 + p.alto, C.blanco)] };
}
function gDosLineas(p, o = {}) {
  const f = font(p.fuente), f2 = font(p.fuente2); const t1 = lines(p.texto, 'Feliz'), t2 = lines(p.texto2, 'PASCUA');
  const d1 = tdim(t1, f, p.ancho * 0.7), d2 = tdim(t2, f2, p.ancho); const iconH = o.icono ? (d1.h + d2.h) * 0.75 : 0; const H = d1.h + d2.h * 0.92;
  const b = p.contorno + (o.tres ? p.contorno2 : 0); const F = frame(p.ancho + iconH + 2 * b + 8, H + 2 * b + 8);
  const xo = -iconH / 2; let T = or(F.text(t1, f, d1.s, xo - p.ancho * 0.12, -H / 2 + d1.h / 2), F.text(t2, f2, d2.s, xo, H / 2 - d2.h / 2));
  if (o.corazon) T = or(T, F.shape('corazon', xo + p.ancho / 2 + d1.h * 0.1, -H / 2 + d1.h * 0.55, d1.h * 0.8, d1.h * 0.72));
  if (o.icono) { const s = imgFit(p.img, iconH, iconH); T = or(T, IM(F, p, xo + p.ancho / 2 + iconH / 2 + 2, 0, s.w, s.h)); }
  const c1 = close(F, dilate(F, T, p.contorno), 2);
  if (o.tres) return { F, layers: [L('Base', close(F, dilate(F, T, b), 2.5), 0, 3, C.oro), L('Contorno', c1, 3, 4.5, C.lila), L('Texto', T, 4.5, 4.5 + p.alto, C.blanco)] };
  return { F, layers: [L('Base', c1, 0, 3, C.lila), L('Texto', T, 3, 3 + p.alto, C.blanco)] };
}
function gSocial(p, o = {}) {
  const f = font(p.fuente); const u = '@' + String(p.usuario || 'usuario').replace(/^@/, ''); const d = tdim([u], f, p.ancho);
  const qrS = o.qr ? d.h * 1.9 : 0; const W = p.ancho + (qrS ? qrS + 8 : 0); const F = frame(W + 2 * (p.contorno + 6), Math.max(d.h, qrS) + 2 * (p.contorno + 6) + 6);
  const T = F.text([u], f, d.s, -(qrS ? qrS + 8 : 0) / 2, 0);
  let Q = F.blank(); if (o.qr) Q = F.qr(qrContent({ red: p.red, usuario: p.usuario }, 'redes'), W / 2 - qrS / 2, 0, qrS);
  const layers = [];
  if (o.rect) { const R = F.rectC(0, 0, W + 2 * p.contorno + 6, Math.max(d.h, qrS) + 2 * p.contorno + 6, 4);
    if (o.tres) layers.push(L('Fondo', dilate(F, R, 2.5), 0, 2, C.negro), L('Placa', R, 2, 4, C.blanco), L('Texto', or(T, Q), 4, 4 + p.alto, C.negro));
    else layers.push(L('Placa', R, 0, 3, C.blanco), L('Texto', or(T, Q), 3, 3 + p.alto, C.negro));
  } else { const qpad = o.qr ? F.rectC(W / 2 - qrS / 2, 0, qrS + 4, qrS + 4, 1.5) : F.blank(); const all = or(T, qpad); const c1 = or(close(F, dilate(F, all, p.contorno), 2));
    if (o.tres) layers.push(L('Base', close(F, dilate(F, all, p.contorno + 2.5), 2.5), 0, 3, C.verde), L('Contorno', c1, 3, 4.5, C.blanco), L('Texto', or(T, Q), 4.5, 4.5 + p.alto, C.verde));
    else layers.push(L('Base', c1, 0, 3, C.verde), L('Texto', or(T, Q), 3, 3 + p.alto, C.blanco)); }
  if (o.qr) { const qz = layers[layers.length - 1]; qz.mask = or(T, Q); }
  return { F, layers };
}
function gProfesional(p) {
  const f = font(p.fuente), f2 = font('montserrat'); const t1 = lines(p.texto, 'LUANA RUIZ'), t2 = lines(p.texto2, 'ABOGADA');
  const d1 = tdim(t1, f, p.ancho), d2 = tdim(t2, f2, p.ancho * 0.45); const lH = p.logo ? d1.h * 1.6 : 0; const H = d1.h + d2.h + 4;
  const W = p.ancho + (lH ? lH + 6 : 0); const F = frame(W + 10, H + 26); const xo = (lH ? lH + 6 : 0) / 2;
  let T = or(F.text(t1, f, d1.s, xo, -H / 2 + d1.h / 2 - 6), F.text(t2, f2, d2.s, xo, H / 2 - d2.h / 2 - 6));
  if (p.logo) { const s = imgFit(p.img, lH, lH); T = or(T, IM(F, p, -W / 2 + lH / 2, -6, s.w, s.h)); }
  const yb = H / 2 - 6 + 2; const bar = F.rect(-W / 2 - 3, yb, W / 2 + 3, yb + 6, 1.5);
  const conn = and(close(F, dilate(F, T, 1.2), 3), F.rect(-W, -H, W, yb + 1)); const piece = or(conn, bar);
  return { F, layers: [L('Base', piece, 0, 3, C.marron), L('Texto', T, 3, 3 + p.alto, C.crema)], note: 'Se imprime tumbada; la barra inferior permite dejarla de pie.' };
}
/* ---------- nombres de mesa: placa con soporte y nombre en bloque ----------
   Cada pieza es un objeto: capas (mallas en sus coordenadas), tamaño en la cama y cómo se coloca al montarla (solo para la vista). */
const MESA_MAX = 30, MESA_RANURA = 8, MESA_SUELO = 3;
/* un nombre por línea o separados por comas; «Nombre | Cargo» cambia también el cargo */
function mesaLista(p) {
  const v = String(p.varios || '').split(/[,\n]/).map(t => t.split('|').map(q => q.trim())).filter(a => a[0]);
  const base = v.length ? v.map(a => ({ n: a[0], c: a[1] ?? p.texto2 })) : [{ n: lines(p.texto, 'Aurora').join(' '), c: p.texto2 }], out = [];
  for (const b of base) for (let i = 0; i < Math.max(1, Math.round(+p.copias || 1)); i++) out.push(b);
  return { lista: out.slice(0, MESA_MAX), sobran: Math.max(0, out.length - MESA_MAX) };
}
/* coloca los objetos en camas de 256 mm por filas. Con varios colores se deja libre el fondo de la cama para la torre de purga */
function mesaCamas(objs, colores) {
  const X = 240, y0 = colores ? 30 : 10, y1 = colores ? 200 : 246, gap = 6, camas = []; let cama = null, x = 0, y = 0, fila = 0;
  const abre = () => { cama = { objs: [] }; camas.push(cama); x = 0; y = 0; fila = 0; };
  for (const o of objs) { if (!cama) abre();
    if (x > 0 && x + o.w > X) { x = 0; y += fila + gap; fila = 0; }
    if (cama.objs.length && y + o.h > y1 - y0) abre();
    cama.objs.push({ o, x: x + o.w / 2, y: y + o.h / 2 }); x += o.w + gap; fila = Math.max(fila, o.h); }
  for (const c of camas) { const w = Math.max(...c.objs.map(q => q.x + q.o.w / 2)), h = Math.max(...c.objs.map(q => q.y + q.o.h / 2)); c.w = w; c.h = h;
    const cy = h > y1 - y0 ? 128 : Math.max(y0 + h / 2, Math.min(y1 - h / 2, 128)); for (const q of c.objs) { q.x -= w / 2; q.y = h / 2 - q.y; q.cy = cy - 128; } }
  return camas;
}
/* grupos: [{ nombre, colores, objs }] → capas, placas de Bambu y colocación montada */
function mesaSalida(grupos, note) {
  const camas = grupos.flatMap(g => { const cs = mesaCamas(g.objs, g.colores); cs.forEach((c, i) => { c.nombre = g.nombre + (cs.length > 1 ? ' ' + (i + 1) : ''); }); return cs; });
  const layers = [], placas = [], cols = Math.max(1, Math.round(Math.sqrt(camas.length / 2))); let y = 0;
  for (let f = 0; f < camas.length; f += cols) { const fila = camas.slice(f, f + cols), tw = fila.reduce((s, c) => s + c.w, 0) + 20 * (fila.length - 1), hf = Math.max(...fila.map(c => c.h)); let x = -tw / 2;
    for (const c of fila) { const ox = x + c.w / 2, oy = y - hf / 2; x += c.w + 20;
      placas.push({ nombre: c.nombre, objetos: c.objs.map(q => ({ nombre: q.o.nombre, partes: q.o.capas.map(l => l.name), x: q.x, y: q.y + q.cy })) });
      for (const q of c.objs) { const d = [ox + q.x - q.o.cx, oy + q.y - q.o.cy];
        /* matriz por columnas: primero deshace la colocación en la cama y luego monta la pieza */
        const mt = ([R, t]) => [...R[0], 0, ...R[1], 0, ...R[2], 0, ...[0, 1, 2].map(k => t[k] - R[0][k] * d[0] - R[1][k] * d[1]), 1], m = mt(q.o.monta);   /* una capa puede llevar su propia colocación (tapas con bisagra) */
        for (const l of q.o.capas) { K.translateMesh(l.mesh, d[0], d[1]); const { monta, ...c2 } = l; layers.push({ ...c2, montaje: monta ? mt(monta) : m }); } } }
    y -= hf + 14; }
  return { layers, placas, note };
}
const mesaCopia = m => ({ pos: m.pos.slice(), idx: m.idx.slice() });
/* mesa imaginaria para la vista montada: varias piezas, en filas */
const mesaSitio = (i, n, w, d) => { const c = Math.max(1, Math.ceil(Math.sqrt(n / 3))), f = Math.floor(i / c), k = Math.min(c, n - f * c); return [((i % c) - (k - 1) / 2) * (w + 20), f * (d + 45)]; };
const mesaMalla = (F, mask, z0, z1) => K.meshFromMasksOk(F, { mask, z0, z1 });
const mesaCambio = (z, que) => ` Con una sola boquilla: cambia el filamento a los ${String(Math.round(z * 100) / 100).replace('.', ',')} mm (capa ${Math.floor(z / 0.2 + 1e-6) + 1} con capas de 0,2), donde empieza${que}.`;

/* perfil del soporte (Y, Z): ranura inclinada hacia atrás. Devuelve también dónde apoya la placa */
function mesaPerfil(H, e, ang, h) {
  const a = ang * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), T = e + 2 * h, Z = MESA_SUELO + MESA_RANURA * c;
  const atras = [MESA_RANURA * s, Z], fondoD = [-T * c, MESA_SUELO + T * s], k = (Z - fondoD[1]) / c, delante = [fondoD[0] + k * s, Z];
  const y0 = fondoD[0] - 8, y1 = Math.max(12, H / 2 * s + 8);
  const pts = [[y0, 0], [y1, 0], [y1, 1.5], [atras[0] + 5, Z], [atras[0] + 0.4, Z], [atras[0] - 0.6 * s, Z - 0.6 * c], [0, MESA_SUELO], fondoD, [delante[0] - 0.6 * s, Z - 0.6 * c], [delante[0] - 0.4, Z], [delante[0] - 5, Z], [y0, 1.5]];
  return { pts, y0, y1, R: [[1, 0, 0], [0, s, c], [0, -c, s]], t: [0, -h * c, MESA_SUELO + h * s] };
}
function mesaSoporte(pf, largo) {
  const m = K.newMesh(); K.extrude(m, pf.pts, [], -largo / 2, largo / 2, true); const P = m.pos;
  for (let i = 0; i < P.length; i += 3) { const [a, b, z] = [P[i], P[i + 1], P[i + 2]]; P[i] = z; P[i + 1] = a; P[i + 2] = b; }
  K.fixOrientation(m); return m;
}
function gMesaPlaca(p) {
  const { lista, sobran } = mesaLista(p), W = p.ancho, H = p.alto, e = p.grosor, z1 = e + p.relieve, una = p.impresion === 'una';
  const pf = mesaPerfil(H, e, +p.inclina, p.holgura), pies = p.soporte === 'pies', Ls = pies ? 22 : Math.round(W * 0.62), xs = pies ? [-(W / 2 - 6 - Ls / 2), W / 2 - 6 - Ls / 2] : [0];
  const F = frame(W, H), placa = F.rectC(0, 0, W, H, Math.min(p.esquinas, H / 2 - 1, W / 2 - 1)); const avisos = [];
  /* la línea se corta donde entra en el soporte: si no, no cabría en la ranura */
  const linea = p.linea > 0 ? sub(ring(F, erode(F, placa, 1.6), p.linea), ...xs.map(x => F.rect(x - Ls / 2 - 1.5, H / 2 - MESA_RANURA - 1.5, x + Ls / 2 + 1.5, H / 2 + 1))) : null;
  const ins = p.linea > 0 ? 1.6 + p.linea + 2.5 : 4.5, y0 = -H / 2 + ins, y1 = H / 2 - MESA_RANURA - 2.5, bh = y1 - y0, cy = (y0 + y1) / 2;
  let x0 = -W / 2 + ins + 1, x1 = W / 2 - ins - 1, logo = null, qr = null, capasLogo = null;
  if (p.logo && p.img) { const s = imgFit(p.img, W * 0.25, bh); logo = and(IMS(F, p, x0 + s.w / 2, cy, s.w, s.h), placa); const c = una ? null : IMK(F, p, x0 + s.w / 2, cy, s.w, s.h, false); if (c) capasLogo = c.capas; x0 += s.w + 4; }
  if (p.qr && String(p.qrTexto || '').trim()) { const q = Math.min(bh, W * 0.3); qr = F.qr(p.qrTexto.trim(), x1 - q / 2, cy, q); x1 -= q + 4;
    const mod = q / K.makeQR(p.qrTexto.trim()).getModuleCount(); if (mod < 0.8) avisos.push(`Los cuadritos del QR salen de ${mod.toFixed(1).replace('.', ',')} mm y puede no leerse: acorta el enlace o sube el alto de la placa.`); }
  const bw = x1 - x0, cx = (x0 + x1) / 2, f1 = font(p.fuente), f2 = font(p.fuente2);
  const textos = (n, c) => { const m1 = measure([n], f1), m2 = c ? measure([c], f2) : null, gap = m2 ? bh * 0.1 : 0;
    let s1 = fitSize([n], f1, bw, (m2 ? 0.56 : 0.78) * bh) * p.tamNombre / 100, s2 = m2 ? fitSize([c], f2, bw, 0.24 * bh) * p.tamCargo / 100 : 0;
    s1 = Math.min(s1, bw / m1.w); if (m2) s2 = Math.min(s2, bw / m2.w); const tot = m1.h * s1 + gap + (m2 ? m2.h * s2 : 0), k = Math.min(1, bh / tot); s1 *= k; s2 *= k;
    const h1 = m1.h * s1, h2 = m2 ? m2.h * s2 : 0, g = gap * k, yt = cy - (h1 + g + h2) / 2;
    return [F.text([n], f1, s1, cx, yt + h1 / 2), m2 ? F.text([c], f2, s2, cx, yt + h1 + g + h2 / 2) : null]; };
  const R0 = mesaMalla(F, placa, 0, e), cache = new Map(), n = lista.length, idn = i => n > 1 ? ' ' + (i + 1) : '';
  const placasO = [], sopO = [], prof = pf.y1 - pf.y0;
  lista.forEach((it, i) => { const key = it.n + '|' + (it.c || '');
    if (!cache.has(key)) { const [T1, T2] = textos(it.n, it.c);
      const cs = una ? [['Letras', or(T1, T2, linea, logo, qr), C.azul]] : [['Borde', linea, C.oro], ['Nombre', qr ? or(T1, qr) : T1, C.azul], ['Cargo', T2, C.oro], ...(capasLogo ? capasLogo.map((c, i) => ['Logo: color ' + (i + 1), and(c.m, logo), c.hex]) : [['Logo', logo, C.azul]])];
      cache.set(key, cs.filter(q => q[1] && K.count(q[1])).map(([nm, m, col]) => [nm, mesaMalla(F, m, e, z1), col])); }
    const [sx, sy] = mesaSitio(i, n, W, prof), t = pf.t;
    const capa = (nm, m, col) => ({ ...LM(nm + idn(i), mesaCopia(m), col), de: nm });
    placasO.push({ nombre: 'Placa' + (n > 1 ? ' ' + it.n + idn(i) : ''), capas: [capa('Placa', R0, C.blanco), ...cache.get(key).map(q => capa(...q))], w: W, h: H, cx: 0, cy: 0,
      monta: [pf.R, [sx, sy + t[1] + pf.R[1][1] * H / 2, t[2] + pf.R[1][2] * H / 2]] });
    xs.forEach((x, j) => { const nm = pies ? ['Pie izquierdo', 'Pie derecho'][j] : 'Soporte';
      sopO.push({ nombre: nm + idn(i), capas: [{ ...LM(nm + idn(i), mesaSoporte(pf, Ls), C.negro), de: pies ? 'Pies' : 'Soporte' }], w: Ls, h: prof, cx: 0, cy: (pf.y0 + pf.y1) / 2, monta: [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [sx + x, sy, 0]] }); }); });
  const note = `Placa de ${W} × ${H} mm; ${MESA_RANURA} mm entran en el soporte, sin pegamento. Todo se imprime tumbado y sin soportes de impresión.` + (una ? mesaCambio(e, 'n las letras') : '')
    + (sobran ? ` Máximo ${MESA_MAX} placas: sobran ${sobran}.` : '') + (avisos.length ? ' ' + avisos.join(' ') : '') + ' ¿Entra muy justa? Sube la holgura a 0,25–0,3. ¿Baila? Bájala a 0,1.';
  return mesaSalida([{ nombre: n > 1 ? 'Placas' : 'Placa', colores: true, objs: placasO }, { nombre: pies ? 'Pies' : n > 1 ? 'Soportes' : 'Soporte', colores: false, objs: sopO }], note);
}
/* nombre en bloque: contorno suave alrededor de las letras y la parte de abajo plana */
function gMesaBloque(p) {
  const { lista, sobran } = mesaLista(p), o = p.contorno, e = p.grosor, z1 = e + p.relieve, f = font(p.fuente), n = lista.length, cache = new Map(), objs = [], idn = i => n > 1 ? ' ' + (i + 1) : ''; let alto = 0, ancho = 0;
  lista.forEach((it, i) => {
    if (!cache.has(it.n)) {
      const m = measure([it.n], f), s = Math.min((p.ancho - 2 * o) / m.w, (p.altoMax - 1.6 * o) / m.h) * p.tamNombre / 100, w = m.w * s + 2 * o, h = m.h * s + 1.6 * o, F = frame(w + 2, h + 2 * o + 4);
      const T = F.text([it.n], f, s), b = bbox(F, T), yb = b.y1 + 0.6 * o, sil = fillHoles(F, close(F, dilate(F, T, o), 5)), a = bbox(F, sil), B = sil.slice(), jb = Math.round(yb * F.res + F.h / 2 - 0.5);
      /* cada columna baja hasta la base plana */
      for (let c = 0; c < F.w; c++) { let ult = -1; for (let j = 0; j < F.h; j++) if (sil[j * F.w + c]) ult = j; if (ult >= 0) for (let j = ult; j <= jb; j++) B[j * F.w + c] = 1; for (let j = jb + 1; j < F.h; j++) B[j * F.w + c] = 0; }
      const M = or(B, F.rect(a.x0 + 1, yb - Math.max(4, o * 0.8), a.x1 - 1, yb)), q = bbox(F, M);
      cache.set(it.n, { base: mesaMalla(F, M, 0, e), txt: mesaMalla(F, T, e, z1), w: q.bw, h: q.bh, cx: q.cx, cy: -q.cy, suelo: -q.y1 }); }
    const c = cache.get(it.n); alto = Math.max(alto, c.h); ancho = Math.max(ancho, c.w); const [sx, sy] = mesaSitio(i, n, p.ancho, z1);
    objs.push({ nombre: 'Bloque' + (n > 1 ? ' ' + it.n + idn(i) : ''), capas: [{ ...LM('Bloque' + idn(i), mesaCopia(c.base), C.blanco), de: 'Bloque' }, { ...LM('Nombre' + idn(i), mesaCopia(c.txt), C.azul), de: 'Nombre' }], w: c.w, h: c.h, cx: c.cx, cy: c.cy,
      monta: [[[1, 0, 0], [0, 0, 1], [0, -1, 0]], [sx - c.cx, sy, -c.suelo]] }); });
  const d = v => v.toFixed(0);
  const note = `${n > 1 ? 'Bloques de hasta' : 'Bloque de'} ${d(ancho)} mm de ancho, ${d(alto)} de alto y ${String(z1).replace('.', ',')} de fondo. Se imprime tumbado, con las letras hacia arriba y sin soportes, y luego se pone de pie.` + (alto > e * 4 ? ' Es alto para lo fino que es: sube el grosor para que no se vuelque.' : '')
    + (p.impresion === 'una' ? mesaCambio(e, ' el nombre') : '') + (sobran ? ` Máximo ${MESA_MAX} nombres: sobran ${sobran}.` : '');
  return mesaSalida([{ nombre: n > 1 ? 'Bloques' : 'Bloque', colores: true, objs }], note);
}
/* objeto de una pieza ya colocada en sus coordenadas (apoyada en z = 0) */
function mesaObj(nombre, capas, monta) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const l of capas) { const P = l.mesh.pos; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); } }
  return { nombre, capas, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, monta };
}
const MESA_PIE = [[1, 0, 0], [0, 0, 1], [0, -1, 0]], MESA_RECTO = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];   /* de tumbada a de pie, mirando hacia delante; y sin girar */
const mesaGira = s => K.keep(s.rotate([90, 0, 0]));   /* (x, y, z) → (x, −z, y): lo dibujado de frente pasa a estar de pie */
const mesaCSG = () => { if (!K.hasCSG()) throw new Error('Este modelo necesita el cálculo de sólidos (Manifold), que no se ha podido cargar. Recarga la página.'); };
/* prisma de planta redondeada centrado en el origen */
function mesaCaja(L, D, H, r = 4) { const q = [], n = 10; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; q.push([sx * (L / 2 - r) + r * Math.cos(a), sy * (D / 2 - r) + r * Math.sin(a)]); } return mPrisma(q, 0, H); }
/* corazón propio: dos círculos y las tangentes hasta la punta, a unos 39° de la vertical (se imprime de pie sin soportes). Punta en (0, 0), alto h */
function mesaCorazon(c, h) {
  const r = h / 3.7, a = 0.92 * r, d = 2.7 * r, L = Math.hypot(a, d), f = Math.atan2(a, d) + Math.asin(r / L), t = Math.sqrt(L * L - r * r), T = [t * Math.sin(f), -t * Math.cos(f)];
  for (const s of [1, -1]) { c.beginPath(); c.arc(s * a, -d, r, 0, Math.PI * 2); c.fill(); }
  c.beginPath(); c.moveTo(0, 0); c.lineTo(T[0], T[1]); c.lineTo(a, -d); c.lineTo(-a, -d); c.lineTo(-T[0], T[1]); c.closePath(); c.fill();
}
/* une con tiras finas los trozos sueltos (puntos de la i, tildes) a lo que ya está unido a 'base' */
function mesaUne(F, T, base, vale = () => true, g = 2.4) {
  let U = or(T, base); const D0 = m => K.edt(F, m);
  for (let v = 0; v < 24; v++) { const cs = components(F, U, 1); if (cs.length < 2) break;
    const unido = cs.map(c => K.count(and(c, base)) > 0), main = cs.filter((_, i) => unido[i]); if (!main.length) break; const M = or(...main); let mejor = null; const dM = D0(M);
    cs.forEach((c, i) => { if (unido[i] || !vale(bbox(F, c))) return; for (let k = 0; k < c.length; k++) if (c[k] && (!mejor || dM[k] < mejor.d)) mejor = { d: dM[k], k }; }); if (!mejor) break;
    const px = mejor.k % F.w, py = (mejor.k / F.w) | 0; let q = null; for (let k = 0; k < M.length; k++) if (M[k]) { const e = (k % F.w - px) ** 2 + (((k / F.w) | 0) - py) ** 2; if (!q || e < q.e) q = { e, k }; }
    const mm = k => [(k % F.w + 0.5 - F.w / 2) / F.res, (((k / F.w) | 0) + 0.5 - F.h / 2) / F.res], [a, b] = [mm(mejor.k), mm(q.k)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    U = or(U, F.draw(c => { c.lineWidth = g; c.lineCap = 'butt'; c.beginPath(); c.moveTo(a[0] - u[0] * 1.5, a[1] - u[1] * 1.5); c.lineTo(b[0] + u[0] * 1.5, b[1] + u[1] * 1.5); c.stroke(); })); }
  return U;
}
/* nombre de una pieza que se clava en la base: letras de grosor t y, por detrás, una tira fina que las une y entra en la ranura.
   La línea de apoyo es y = 0; si hay letras que bajan (g, j, p), la tira se ve un poco y las demás no quedan en el aire */
function mesaNombre(n, f, alto, anchoMax, t, lengua, tam = 1) {
  const m = measure([n], f), s = Math.min(alto / measure(['H'], f).h, anchoMax / m.w) * tam, hT = m.h * s, b = m.L[0].b, mid = (m.top + m.bot) / 2, cy0 = -(b - mid) * s, baja = cy0 + hT / 2 > 0.12 * measure(['H'], f).h * s ? cy0 + hT / 2 : 0;
  const F = frame(m.w * s + 2, 2 * (hT + lengua + 4)), cy = cy0 - baja, T = and(F.text([n], f, s, 0, cy), F.rect(-F.W, -F.H, F.W, 0)), tb = Math.max(2, Math.round(t * 4) / 10);
  const pisa = bbox(F, and(T, F.rect(-F.W, -baja - 2, F.W, -baja))) || bbox(F, T), bar = or(F.rect(pisa.x0, -baja - 1.2, pisa.x1, 0.2), F.rect(pisa.x0 + 1, 0, pisa.x1 - 1, lengua));
  const U = mesaUne(F, T, bar), bb = bbox(F, T), X = F.W, x0 = pisa.x0 + 1, x1 = pisa.x1 - 1;
  /* por debajo de la base solo queda la lengüeta: las letras apoyan planas (el píxel de la máscara podía bajar unas décimas) */
  const sol = K.subtract(K.union([K.maskSolid(F, U, 0, tb), K.maskSolid(F, T, 0, t)]), mBox(-X, -F.H, tb, X, 0, t + 1), mBox(-X, -F.H, -1, x0 - 0.1, 0, t + 1), mBox(x1 + 0.1, -F.H, -1, X, 0, t + 1));
  return { F, T, mesh: K.solidMesh(sol), tb, x0, x1, w: bb.bw, h: -bb.y0, baja };
}
/* silueta con contorno, rellena hasta abajo del todo (y = yb) y con las esquinas de los lados levantadas (mínimo 'lado' mm) */
function mesaSilueta(F, T, o, yb, lado = 0, ancho = 0) {
  const sil = close(F, dilate(F, T, o), 5), M = sil.slice(), b = bbox(F, sil), a = { x0: Math.min(b.x0, -ancho / 2), x1: Math.max(b.x1, ancho / 2) };
  for (let c = 0; c < F.w; c++) { let on = false; for (let j = 0; j < F.h; j++) { const k = j * F.w + c; if (sil[k]) on = true; M[k] = on ? 1 : 0; } }
  /* se redondea llegando hasta el final del marco y luego se corta: así la base queda plana */
  return and(K.open(F, close(F, or(M, F.rect(a.x0, yb - Math.max(4, lado), a.x1, F.H)), 4), Math.min(3, o)), F.rect(-F.W, -F.H, F.W, yb));
}
/* texto o letras en la cara de delante de una base de fondo D. modo: fuera (relieve), dentro (a ras, en su color), hueco (grabado), suelto (hueco + letras aparte) */
function mesaFrente(F, T, z, D, modo, prof, holg) {
  const sube = q => K.keep(mesaGira(q).translate([0, 0, z])); if (modo === 'fuera') return { pieza: sube(K.maskSolid(F, T, D / 2, D / 2 + prof)) };
  const corta = sube(K.maskSolid(F, modo === 'suelto' ? dilate(F, T, holg) : T, D / 2 - prof, D / 2 + 1));
  return { corta, pieza: modo === 'dentro' ? sube(K.maskSolid(F, T, D / 2 - prof, D / 2)) : null };
}
const mesaSim = { no: 'Ninguno', corazon: 'Corazón', estrella: 'Estrella', flor: 'Flor', luna: 'Luna', corona: 'Corona', mariposa: 'Mariposa', nube: 'Nube', huella: 'Huella', trebol: 'Trébol', copo: 'Copo de nieve' };
/* símbolo de lado t centrado en cx y apoyado en y = yb */
function mesaSimbolo(F, cual, cx, yb, t) {
  const h = t / 2, cy = yb - h, pinta = fn => F.draw(c => { c.translate(cx, cy); fn(c); }), elip = (c, x, y, a, b, g = 0) => { c.beginPath(); c.ellipse(x * h, y * h, a * h, b * h, g, 0, Math.PI * 2); c.fill(); }, pol = (c, q) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * h, y * h)); c.closePath(); c.fill(); };
  switch (cual) {
    case 'corazon': return F.draw(c => { c.translate(cx, yb); mesaCorazon(c, t); });
    case 'luna': return sub(F.disk(cx - 0.05 * h, cy, h), F.disk(cx + 0.42 * h, cy - 0.22 * h, h * 0.8));
    case 'corona': return pinta(c => { pol(c, [[-0.8, 0.55], [-0.95, -0.45], [-0.45, 0], [0, -0.75], [0.45, 0], [0.95, -0.45], [0.8, 0.55]]); pol(c, [[-0.8, 0.5], [0.8, 0.5], [0.8, 1], [-0.8, 1]]); elip(c, -0.9, -0.5, 0.16, 0.16); elip(c, 0, -0.8, 0.18, 0.18); elip(c, 0.9, -0.5, 0.16, 0.16); });
    case 'mariposa': return pinta(c => { for (const s of [-1, 1]) { elip(c, s * 0.52, -0.32, 0.56, 0.42, s * -0.6); elip(c, s * 0.42, 0.5, 0.4, 0.42, s * 0.5); c.lineWidth = Math.max(1.2, 0.12 * h); c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.5 * h); c.quadraticCurveTo(s * 0.08 * h, -0.85 * h, s * 0.26 * h, -0.93 * h); c.stroke(); } elip(c, 0, 0.1, 0.14, 0.78); });
    case 'trebol': return pinta(c => { for (let k = 0; k < 4; k++) { c.save(); c.translate(0, -0.15 * h); c.rotate(k * Math.PI / 2 + Math.PI / 4); mesaCorazon(c, 1.04 * h); c.restore(); } elip(c, 0, -0.15, 0.2, 0.2); c.lineWidth = Math.max(1.4, 0.2 * h); c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.1 * h); c.quadraticCurveTo(0.05 * h, 0.6 * h, 0.35 * h, 0.9 * h); c.stroke(); });
    case 'copo': return pinta(c => { c.lineWidth = Math.max(1.6, 0.18 * h); c.lineCap = 'round'; const q = h - c.lineWidth / 2; for (let k = 0; k < 6; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -q); for (const s of [-1, 1]) { c.moveTo(0, -q * 0.5); c.lineTo(s * q * 0.27, -q * 0.77); } c.stroke(); c.restore(); } });
    default: return F.shape(cual, cx, cy, t, t);
  }
}

/* letras gruesas de pie en una base, con o sin contorno detrás */
function gMesaLetras(p) {
  mesaCSG(); const { lista, sobran } = mesaLista(p), n = lista.length, idn = i => n > 1 ? ' ' + (i + 1) : '', f = font(p.fuente), t = p.grosorL, h = p.holgura, len = 4, HB = 14, eC = 4, o = p.contorno;
  const g = { b: [], n: [], c: [] }, cache = new Map(); let W = 0, A = 0; const D = 4 + t + (p.fondo ? eC : 0) + 6;
  lista.forEach((it, i) => {
    if (!cache.has(it.n)) { const q = mesaNombre(it.n, f, p.altoL, p.ancho - 10 - (p.fondo ? 2 * o : 0), t, len, p.tamNombre / 100), L = q.w + (p.fondo ? 2 * o : 0) + 10, yN = -D / 2 + 4 + t;   /* yN: espalda de las letras */
      let base = K.subtract(mesaCaja(L, D, HB, 3), mBox(q.x0 - h, yN - q.tb - h, HB - len - 0.4, q.x1 + h, yN + (p.fondo ? 0.01 : h), HB + 1)), cont = null, alto = q.h;
      if (p.fondo) { const F2 = frame(q.w + 2 * o + 2, 2 * (q.h + o + len + 3)), M = (() => { const S = F2.blank(), k = F2.res / q.F.res;   /* la misma máscara en un marco más ancho */
          for (let y = 0; y < F2.h; y++) for (let x = 0; x < F2.w; x++) { const X = Math.round((x + 0.5 - F2.w / 2) / k + q.F.w / 2 - 0.5), Y = Math.round((y + 0.5 - F2.h / 2) / k + q.F.h / 2 - 0.5); if (X >= 0 && Y >= 0 && X < q.F.w && Y < q.F.h) S[y * F2.w + x] = q.T[Y * q.F.w + X]; } return S; })();
        const S = mesaSilueta(F2, M, o, 0), bb = bbox(F2, S), Z = or(S, F2.rect(bb.x0 + 1.5, -0.5, bb.x1 - 1.5, len)); cont = K.solidMesh(K.subtract(K.maskSolid(F2, Z, 0, eC), mBox(-F2.W, -F2.H, -1, bb.x0 + 1.4, 0, eC + 1), mBox(bb.x1 - 1.4, -F2.H, -1, F2.W, 0, eC + 1))); alto = -bb.y0;
        base = K.subtract(base, mBox(bb.x0 + 1.5 - h, yN - 0.01, HB - len - 0.4, bb.x1 - 1.5 + h, yN + eC + h, HB + 1)); }
      cache.set(it.n, { q, L, base: K.solidMesh(base), cont, yN, alto }); }
    const c = cache.get(it.n), [sx, sy] = mesaSitio(i, n, p.ancho, D); W = Math.max(W, c.L); A = Math.max(A, HB + c.alto); const et = n > 1 ? ' ' + it.n + idn(i) : '';
    const capa = (nm, m, col) => [{ ...LM(nm + idn(i), mesaCopia(m), col), de: nm }];
    g.b.push(mesaObj('Base' + et, capa('Base', c.base, C.negro), [MESA_RECTO, [sx, sy, 0]]));
    g.n.push(mesaObj('Nombre' + et, capa('Nombre', c.q.mesh, C.azul), [MESA_PIE, [sx, sy + c.yN, HB]]));
    if (c.cont) g.c.push(mesaObj('Contorno' + et, capa('Contorno', c.cont, C.negro), [MESA_PIE, [sx, sy + c.yN + eC, HB]])); });
  return mesaSalida([{ nombre: n > 1 ? 'Bases' : 'Base', objs: g.b }, { nombre: n > 1 ? 'Nombres' : 'Nombre', objs: g.n }, { nombre: n > 1 ? 'Contornos' : 'Contorno', objs: g.c }],
    `Letrero de ${W.toFixed(0)} mm de ancho, ${A.toFixed(0)} de alto y ${D} de fondo. Cada pieza va de un solo color y se imprime tumbada, sin soportes. Por detrás de las letras hay una tira fina que las une y entra en la ranura de la base: van a presión o con una gota de pegamento.` + (sobran ? ` Máximo ${MESA_MAX}: sobran ${sobran}.` : ''));
}
/* corazón de contorno en una base, con el nombre de pie delante */
function gMesaCorazon(p) {
  mesaCSG(); const { lista, sobran } = mesaLista(p), n = lista.length, idn = i => n > 1 ? ' ' + (i + 1) : '', f = font(p.fuente), t = 8, eH = 8, h = p.holgura, HB = 18, D = 26, L = p.ancho, len = 4, lenH = 6, hunde = 6, una = p.impresion === 'una';
  const yN = -D / 2 + 3.5 + t, yH = yN + 2 + eH;   /* espalda del nombre y del corazón */
  const FH = frame(2.4 * p.altoC, 2 * (p.altoC * 1.1 + lenH)), HM = ring(FH, FH.draw(c => { c.translate(0, hunde); c.rotate(p.giro * Math.PI / 180); mesaCorazon(c, p.altoC); }), p.trazo);
  const arriba = and(HM, FH.rect(-FH.W, -FH.H, FH.W, 0)), cuello = bbox(FH, and(arriba, FH.rect(-FH.W, -1.2, FH.W, 0))), px0 = cuello.x0 - 5, px1 = cuello.x1 + 5, mCor = K.solidMesh(K.maskSolid(FH, or(arriba, FH.rect(px0, -0.2, px1, lenH)), 0, eH)), altoT = HB - bbox(FH, arriba).y0;
  const mx = L / 2 - 6, ox = Math.max(-mx - px0, Math.min(mx - px1, p.mueve)); let linea = null, corta = null, suelta = null;
  const tl = String(p.linea || '').trim(); if (tl) { const fl = font(p.fuenteL), FL = frame(L, HB), sl = fitSize([tl], fl, L - 16, HB * 0.42) , T = FL.text([tl], fl, sl);
    const r = mesaFrente(FL, T, HB / 2, D, una ? 'suelto' : 'dentro', una ? 1.6 : 1, 0.15); corta = r.corta; if (una) suelta = mesaMalla(FL, T, 0, 2.2); else linea = K.solidMesh(r.pieza); }
  const g = { b: [], n: [], c: [], l: [] }, cache = new Map(); let bajan = false;
  lista.forEach((it, i) => {
    if (!cache.has(it.n)) { const q = mesaNombre(it.n, f, p.altoL, L - 14, t, len, p.tamNombre / 100); bajan = bajan || q.baja > 0;
      const base = K.subtract(mesaCaja(L, D, HB, 5), mBox(q.x0 - h, yN - q.tb - h, HB - len - 0.4, q.x1 + h, yN + h, HB + 1), mBox(ox + px0 - h, yH - eH - h, HB - lenH - 0.4, ox + px1 + h, yH + h, HB + 1), corta); cache.set(it.n, { q, base: K.solidMesh(base) }); }
    const c = cache.get(it.n), [sx, sy] = mesaSitio(i, n, L, D), et = n > 1 ? ' ' + it.n + idn(i) : '', capa = (nm, m, col) => ({ ...LM(nm + idn(i), mesaCopia(m), col), de: nm });
    g.b.push(mesaObj('Base' + et, [capa('Base', c.base, C.negro), ...(linea ? [capa('Línea', linea, C.blanco)] : [])], [MESA_RECTO, [sx, sy, 0]]));
    g.n.push(mesaObj('Nombre' + et, [capa('Nombre', c.q.mesh, C.blanco)], [MESA_PIE, [sx, sy + yN, HB]]));
    g.c.push(mesaObj('Corazón' + idn(i), [capa('Corazón', mCor, C.rojo)], [MESA_PIE, [sx + ox, sy + yH, HB]]));
    if (suelta) g.l.push(mesaObj('Línea' + idn(i), [capa('Línea', suelta, C.blanco)], [MESA_PIE, [sx, sy - D / 2 + 1.6, HB / 2]])); });
  return mesaSalida([{ nombre: n > 1 ? 'Bases' : 'Base', colores: !!linea, objs: g.b }, { nombre: n > 1 ? 'Nombres' : 'Nombre', objs: g.n }, { nombre: n > 1 ? 'Corazones' : 'Corazón', objs: g.c }, { nombre: 'Línea', objs: g.l }],
    `Letrero de ${L} mm de ancho, ${altoT.toFixed(0)} de alto y ${D} de fondo. El corazón y el nombre se imprimen tumbados y entran en las ranuras de la base, a presión o con una gota de pegamento.` + (tl ? una ? ' La línea de delante son letras sueltas que se pegan en su hueco.' : ' La línea de delante va a ras en la base y necesita AMS; con una boquilla, elige «Una boquilla» y sale en letras sueltas.' : '') + (sobran ? ` Máximo ${MESA_MAX}: sobran ${sobran}.` : ''));
}
/* corazón macizo en una base pequeña con el nombre delante; se imprime de pie y de una vez */
function gMesaCorazonBase(p) {
  mesaCSG(); const { lista, sobran } = mesaLista(p), n = lista.length, idn = i => n > 1 ? ' ' + (i + 1) : '', f = font(p.fuente), HB = Math.max(12, p.altoL + 9), D = 22, L = p.ancho, eH = 12, hunde = Math.max(5, p.altoC * 0.09), una = p.impresion === 'una';
  const FH = frame(1.1 * p.altoC, 2 * p.altoC + 4), H0 = and(FH.draw(c => { c.translate(0, hunde); mesaCorazon(c, p.altoC); }), FH.rect(-FH.W, -FH.H, FH.W, 0)), mCor = K.solidMesh(K.keep(mesaGira(K.maskSolid(FH, H0, -eH / 2, eH / 2)).translate([0, 0, HB]))), objs = [], cache = new Map(), FL = frame(L, HB);
  lista.forEach((it, i) => {
    if (!cache.has(it.n)) { const m = measure([it.n], f), s = Math.min(p.altoL / measure(['H'], f).h, (L - 12) / m.w, (HB - 4) / m.h) * p.tamNombre / 100, T = FL.text([it.n], f, s), r = mesaFrente(FL, T, HB / 2, D, p.grabado ? 'hueco' : 'fuera', p.grabado ? 1 : p.relieve, 0), caja = mesaCaja(L, D, HB, 4);
      cache.set(it.n, { base: K.solidMesh(r.corta ? K.subtract(caja, r.corta) : caja), txt: r.pieza ? K.solidMesh(r.pieza) : null }); }
    const c = cache.get(it.n), [sx, sy] = mesaSitio(i, n, L, D), capa = (nm, m, col) => ({ ...LM(nm + idn(i), mesaCopia(m), col), de: nm });
    objs.push(mesaObj('Corazón' + (n > 1 ? ' ' + it.n + idn(i) : ' con base'), [capa('Base', c.base, C.blanco), ...(c.txt ? [capa('Nombre', c.txt, C.negro)] : []), capa('Corazón', mCor, C.rojo)], [MESA_RECTO, [sx, sy, 0]])); });
  return mesaSalida([{ nombre: n > 1 ? 'Corazones' : 'Corazón', colores: true, objs }],
    `Figura de ${L} mm de ancho, ${(HB + p.altoC - hunde).toFixed(0)} de alto y ${D} de fondo. Se imprime de pie, de una vez y sin soportes.` + (una ? ' Con una boquilla: imprímela de un solo color' + (p.grabado ? ', o cambia el filamento a los ' + String(HB).replace('.', ',') + ' mm, donde empieza el corazón.' : '. Con el nombre grabado puedes cambiar de color donde empieza el corazón.') : ' Los colores necesitan AMS.') + (sobran ? ` Máximo ${MESA_MAX}: sobran ${sobran}.` : ''));
}
/* organizador: el nombre es el frente de una caja con huecos para bolis */
function gMesaOrganizador(p) {
  mesaCSG(); const { lista, sobran } = mesaLista(p), n = lista.length, idn = i => n > 1 ? ' ' + (i + 1) : '', f = font(p.fuente), est = p.estilo, gr = est === 'grandes', caj = est === 'caja', enc = est === 'encajadas' || caj, o = gr ? 0 : p.contorno, D = p.fondo, w = p.pared, suelo = 2, una = p.impresion === 'una';
  const prof = 2, wf = enc ? w + prof : w, tL = 8, g = { o: [], l: [] }, cache = new Map(); let W = 0, A = 0, nh = 0;
  lista.forEach((it, i) => { const tx = gr ? it.n.toLocaleUpperCase('es') : it.n;
    if (!cache.has(tx)) {
      /* la caja se mide con el nombre al 100 %; con menos, encogen las letras y la caja se queda igual */
      const m = measure([tx], f), hH = measure(['H'], f).h, sim = p.simbolo !== 'no', kw = m.w + (sim ? hH * 1.25 : 0), s0 = Math.min((p.ancho - 2 * o) / kw, (p.alto - 2 * o) / m.h), s = s0 * p.tamNombre / 100;
      const W0 = kw * s0 + 2 * o, H0 = m.h * s0 + 2 * o, tw = kw * s, th = m.h * s, F = frame(W0 + 4, 2 * (H0 + 2 * o + 4)), cy = gr ? -th / 2 : -H0 / 2, cs = hH * s;
      const base = cy + (m.L[0].b - (m.top + m.bot) / 2) * s; let T = F.text([tx], f, s, -tw / 2 + m.w * s / 2, cy);
      if (sim) T = or(T, mesaSimbolo(F, p.simbolo, tw / 2 - cs / 2, base, cs * 0.96));
      const HB = gr ? Math.max(20, H0 * 0.7) : H0, alto = gr ? Math.max(th, HB) : H0, M = gr ? F.rect(-W0 / 2, -HB, W0 / 2, 0) : caj ? and(F.rect(-W0 / 2, -H0, W0 / 2, 12, 4), F.rect(-F.W, -F.H, F.W, 0)) : mesaSilueta(F, T, o, 0, H0 * 0.5, W0), b = bbox(F, M), x0 = b.x0 + w, x1 = b.x1 - w, z0 = D / 2 - wf, z1 = -D / 2 + w;   /* z: de atrás (−) a delante (+) */
      const huecos = [], IW = x1 - x0, nc = Math.round(p.huecos) || Math.max(1, Math.round((IW + 2 * w) / 45)), caja = (a, c, d, e) => huecos.push(mBox(a, suelo, d, c, 400, e)), zm = (z0 + z1) / 2;
      if (p.reparto === 'grande' || p.reparto === 'grande-d') { const xg = x0 + IW * 0.55, e = p.reparto === 'grande' ? caja : (a, c, d, f) => caja(x0 + x1 - c, x0 + x1 - a, d, f); e(x0, xg - w / 2, z1, z0); e(xg + w / 2, x1, z1, zm - w / 2); e(xg + w / 2, x1, zm + w / 2, z0); }
      else { const cw = (IW - (nc - 1) * w) / nc, filas = p.reparto === 'dos' ? [[z1, zm - w / 2], [zm + w / 2, z0]] : [[z1, z0]]; for (const [d, e] of filas) for (let k = 0; k < nc; k++) caja(x0 + k * (cw + w), x0 + k * (cw + w) + cw, d, e); }
      let sol = K.subtract(K.maskSolid(F, M, -D / 2, D / 2), ...huecos), txt = null, suelta = null;
      if (enc) { sol = K.subtract(sol, K.maskSolid(F, T, D / 2 - prof, D / 2 + 1)); suelta = mesaMalla(F, erode(F, T, p.holgura), 0, prof + p.relieve); }
      else if (gr) { const U = mesaUne(F, T, and(T, F.rect(-F.W, -th * 0.35, F.W, 1)), q => q.y1 < -th * 0.35); suelta = K.solidMesh(K.union([K.maskSolid(F, U, 0, 3), K.maskSolid(F, T, 0, tL)])); }
      else txt = K.solidMesh(mesaGira(K.maskSolid(F, T, D / 2, D / 2 + p.relieve)));
      cache.set(tx, { caja: K.solidMesh(mesaGira(sol)), txt, suelta, w: b.bw, h: gr ? alto : -b.y0, nh: huecos.length }); }
    const c = cache.get(tx), [sx, sy] = mesaSitio(i, n, p.ancho, D), et = n > 1 ? ' ' + it.n + idn(i) : '', capa = (nm, m, col) => ({ ...LM(nm + idn(i), mesaCopia(m), col), de: nm }); W = Math.max(W, c.w); A = Math.max(A, c.h); nh = Math.max(nh, c.nh);
    g.o.push(mesaObj('Organizador' + et, [capa('Organizador', c.caja, C.blanco), ...(c.txt ? [capa('Nombre', c.txt, C.azul)] : [])], [MESA_RECTO, [sx, sy, 0]]));
    if (c.suelta) g.l.push(mesaObj('Letras' + et, [capa('Letras', c.suelta, C.azul)], [MESA_PIE, [sx, sy - D / 2 + (enc ? prof : 0), 0]])); });
  const d = v => v.toFixed(0);
  return mesaSalida([{ nombre: n > 1 ? 'Organizadores' : 'Organizador', colores: est === 'contorno' && !una, objs: g.o }, { nombre: 'Letras', objs: g.l }],
    `Organizador de ${d(W)} mm de ancho, ${d(A)} de alto y ${d(D + (gr ? tL : p.relieve))} de fondo, con ${nh} ${nh === 1 ? 'hueco' : 'huecos'}. Se imprime de pie, sin soportes.` + (A < p.alto - 5 ? ' Con este nombre manda el ancho máximo y sale más bajo que el alto que has puesto.' : '')
    + (enc ? ' Las letras se imprimen aparte, tumbadas, y se encajan en el frente: vale cualquier impresora y color.' : gr ? ' Las letras se imprimen aparte, tumbadas, y se pegan delante de la caja.' : una ? ' Con una boquilla sale de un solo color; para las letras de otro color elige un estilo con letras encajadas.' : ' Con las letras en otro color cambia de filamento en cada capa, y eso gasta tiempo y purga: los estilos con letras encajadas lo evitan.') + (sobran ? ` Máximo ${MESA_MAX}: sobran ${sobran}.` : ''));
}
/* ---------- adornos con nombre: para lápiz, pajita, cordón o cable ----------
   Se imprimen tumbados. El agujero va tumbado y acaba en techo a 45°, así que no necesita soportes. */
const ADO_COL = { blanco: '#F4F1EA', negro: '#23262F', gris: '#9AA0A6', rosa: '#F2A0C4', fucsia: '#D93A86', rojo: '#D9372C', naranja: '#F28B30', amarillo: '#F5C52B', dorado: '#E0B13A', lima: '#B5CF2E', verde: '#2FA36B', menta: '#7FD1B9', turquesa: '#1FA5A8', celeste: '#7EC8E3', azul: '#2F6FD0', marino: '#1F3A7A', lila: '#B49AE0', morado: '#6B45B8', beige: '#E3C28A', marron: '#7A5238' };
/* colores por piezas: base, letras, acento, detalle, cuentas */
const ADO_PAL = { cielo: ['Azul y blanco', 'azul blanco amarillo negro amarillo'], chuche: ['Chuches', 'naranja blanco azul negro azul'], princesa: ['Princesa', 'fucsia blanco amarillo morado amarillo'], pastel: ['Pastel', 'celeste blanco rosa lila rosa'], menta: ['Menta', 'turquesa blanco amarillo negro amarillo'], selva: ['Selva', 'verde blanco naranja marron amarillo'],
  espacio: ['Espacio', 'marino amarillo rojo blanco rojo'], noche: ['Negro y oro', 'negro dorado blanco rojo dorado'], pixel: ['Píxel', 'lima negro blanco morado blanco'], mono: ['Blanco y negro', 'blanco negro rojo gris negro'], amor: ['Amor', 'blanco rojo rojo negro rojo'], navidad: ['Navidad', 'verde blanco rojo dorado rojo'], trueno: ['Trueno', 'negro amarillo rojo blanco amarillo'], uva: ['Uva', 'morado blanco amarillo negro amarillo'], macaron: ['Macarón', 'rosa blanco menta lila menta'] };
const ADO_ARCO = ['rojo', 'amarillo', 'verde', 'azul'], ADO_AUTO = ['azul', 'fucsia', 'verde', 'naranja', 'morado', 'turquesa', 'rojo', 'marino'], ADO_AUTOI = ['corazon', 'estrella', 'rayo', 'corona', 'huella', 'cohete', 'flor', 'balon'];
const ADO_ICO = { no: 'Ninguno', corazon: 'Corazón', estrella: 'Estrella', nube: 'Nube', rayo: 'Rayo', luna: 'Luna', flor: 'Flor', diamante: 'Diamante', trebol: 'Trébol', corona: 'Corona', lazo: 'Lazo', mariposa: 'Mariposa', destello: 'Destello', varita: 'Varita mágica', huella: 'Huella', dino: 'Dinosaurio', gato: 'Gato', conejo: 'Conejo', oso: 'Oso', cohete: 'Cohete', planeta: 'Planeta', mando: 'Mando', escudo: 'Escudo', espada: 'Espada (píxel)', pico: 'Pico (píxel)', corazonP: 'Corazón (píxel)', gemaP: 'Gema (píxel)', balon: 'Balón', trofeo: 'Trofeo', lapiz: 'Lápiz', nota: 'Nota musical', tarta: 'Tarta', globo: 'Globo', arbol: 'Árbol', copo: 'Copo de nieve', propio: 'Tu propia imagen' };
const ADO_PIX = {
  corazonP: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'], gemaP: ['.#####.', '#######', '#.###.#', '.#####.', '..###..', '...#...'],
  espada: ['......##', '.....###', '....###.', '#..###..', '#####...', '.###....', '#####...', '##..#...'], pico: ['.#####..', '...####.', '....####', '...##.##', '..##..##', '.##...##', '##.....#', '#.......'] };
/* icono de un color, centrado en (cx, cy), de lado t */
function adoIcono(F, k, cx, cy, t, im, umb) {
  const h = t / 2, D = fn => F.draw(c => { c.translate(cx, cy); fn(c); }), E = (c, x, y, a, b = a, g = 0) => { c.beginPath(); c.ellipse(x * h, y * h, a * h, b * h, g, 0, 7); c.fill(); }, P = (c, q, r = 0) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * h, y * h)); c.closePath(); c.fill(); if (r) { c.lineWidth = r * h; c.stroke(); } };
  const T = (c, q, l) => { c.lineWidth = Math.max(1, l * h); c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * h, y * h)); c.stroke(); }, B = (c, fn) => { c.globalCompositeOperation = 'destination-out'; fn(); c.globalCompositeOperation = 'source-over'; };
  if (ADO_PIX[k]) { const g = ADO_PIX[k], n = Math.max(g.length, g[0].length), s = 2 / n; return D(c => g.forEach((f, j) => [...f].forEach((q, i) => { if (q === '#') c.fillRect((i * s - f.length * s / 2) * h - 0.03, (j * s - g.length * s / 2) * h - 0.03, s * h + 0.06, s * h + 0.06); }))); }
  if (['corazon', 'luna', 'corona', 'mariposa', 'trebol', 'copo'].includes(k)) return mesaSimbolo(F, k, cx, cy + h, t);
  switch (k) {
    case 'propio': { if (!im) return F.blank(); const s = imgFit(im, t * 1.5, t); return F.image(im, cx, cy, s.w, s.h, { thr: umb }); }
    case 'rayo': return D(c => P(c, [[0.3, -1], [-0.62, 0.15], [-0.08, 0.15], [-0.3, 1], [0.62, -0.25], [0.08, -0.25]], 0.08));
    case 'diamante': return D(c => { P(c, [[-0.55, -0.7], [0.55, -0.7], [1, -0.15], [0, 0.95], [-1, -0.15]], 0.06); B(c, () => T(c, [[-0.95, -0.12], [0.95, -0.12]], 0.1)); });
    case 'destello': return D(c => { c.beginPath(); c.moveTo(0, -h); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) c.quadraticCurveTo(0.12 * h * Math.sign(x || 1), 0.12 * h * Math.sign(y || 1), x * h, y * h); c.fill(); E(c, 0, 0, 0.34); });
    case 'varita': return D(c => { T(c, [[-0.8, 0.85], [0.2, -0.2]], 0.24); c.translate(0.38 * h, -0.42 * h); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? 0.27 : 0.58) * h; c[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); } c.closePath(); c.fill(); });
    case 'dino': return D(c => { E(c, -0.1, 0.3, 0.6, 0.38); T(c, [[0.25, 0.2], [0.5, -0.4]], 0.34); E(c, 0.62, -0.58, 0.36, 0.25); P(c, [[-0.5, 0.1], [-1, -0.2], [-0.5, 0.55]], 0.06); c.fillRect(-0.5 * h, 0.4 * h, 0.28 * h, 0.55 * h); c.fillRect(0.05 * h, 0.4 * h, 0.28 * h, 0.55 * h); for (const x of [-0.5, -0.15, 0.18]) E(c, x, -0.08, 0.16, 0.2); });
    case 'gato': case 'oso': case 'conejo': return D(c => { if (k === 'gato') { P(c, [[-0.82, 0.1], [-0.78, -0.95], [-0.1, -0.5]], 0.06); P(c, [[0.82, 0.1], [0.78, -0.95], [0.1, -0.5]], 0.06); } else if (k === 'oso') { E(c, -0.62, -0.6, 0.34); E(c, 0.62, -0.6, 0.34); } else { E(c, -0.34, -0.5, 0.22, 0.52, -0.12); E(c, 0.34, -0.5, 0.22, 0.52, 0.12); }
      const y = k === 'conejo' ? 0.38 : 0.18, a = k === 'conejo' ? 0.66 : 0.86, b = k === 'conejo' ? 0.58 : 0.74; E(c, 0, y, a, b); B(c, () => { E(c, -0.32, y - 0.08, 0.12); E(c, 0.32, y - 0.08, 0.12); E(c, 0, y + 0.22, 0.13, 0.09); }); });
    case 'cohete': return D(c => { c.beginPath(); c.moveTo(0, -h); c.quadraticCurveTo(0.55 * h, -0.45 * h, 0.4 * h, 0.5 * h); c.lineTo(-0.4 * h, 0.5 * h); c.quadraticCurveTo(-0.55 * h, -0.45 * h, 0, -h); c.fill(); P(c, [[-0.38, 0.05], [-0.8, 0.7], [-0.3, 0.5]], 0.05); P(c, [[0.38, 0.05], [0.8, 0.7], [0.3, 0.5]], 0.05); P(c, [[-0.2, 0.5], [0.2, 0.5], [0, 1]], 0.05); B(c, () => E(c, 0, -0.22, 0.19)); });
    case 'planeta': return D(c => { E(c, 0, 0, 0.6); c.lineWidth = Math.max(1, 0.17 * h); B(c, () => { c.lineWidth = Math.max(2, 0.36 * h); c.beginPath(); c.ellipse(0, 0, h * 0.98, h * 0.3, -0.35, 0.35, Math.PI - 0.35); c.stroke(); }); c.lineWidth = Math.max(1, 0.16 * h); c.beginPath(); c.ellipse(0, 0, h * 0.92, h * 0.28, -0.35, 0, 7); c.stroke(); });
    case 'mando': return D(c => { E(c, -0.55, 0.12, 0.44, 0.52, 0.25); E(c, 0.55, 0.12, 0.44, 0.52, -0.25); c.fillRect(-0.6 * h, -0.38 * h, 1.2 * h, 0.7 * h); B(c, () => { T(c, [[-0.68, 0], [-0.32, 0]], 0.12); T(c, [[-0.5, -0.18], [-0.5, 0.18]], 0.12); E(c, 0.4, 0.06, 0.1); E(c, 0.64, -0.12, 0.1); }); });
    case 'balon': return D(c => { E(c, 0, 0, 0.95); B(c, () => { const q = i => [0.36 * Math.sin(i * 2 * Math.PI / 5), -0.36 * Math.cos(i * 2 * Math.PI / 5)]; P(c, [0, 1, 2, 3, 4].map(q)); for (let i = 0; i < 5; i++) { const [x, y] = q(i); T(c, [[x, y], [x * 1.9, y * 1.9]], 0.1); E(c, x * 2.4, y * 2.4, 0.2); } }); });
    case 'trofeo': return D(c => { P(c, [[-0.55, -0.9], [0.55, -0.9], [0.4, 0], [0.12, 0.25], [-0.12, 0.25], [-0.4, 0]], 0.06); c.lineWidth = Math.max(1, 0.15 * h); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.58 * h, -0.52 * h, 0.27 * h, 0.28 * h, 0, 0, 7); c.stroke(); } c.fillRect(-0.13 * h, 0.2 * h, 0.26 * h, 0.45 * h); c.fillRect(-0.5 * h, 0.62 * h, h, 0.32 * h); });
    case 'lapiz': return D(c => { c.rotate(0.75); c.fillRect(-0.25 * h, -0.62 * h, 0.5 * h, 1.02 * h); P(c, [[-0.25, 0.5], [0.25, 0.5], [0, 1.05]]); P(c, [[-0.25, -0.72], [0.25, -0.72], [0.25, -1], [-0.25, -1]]); });
    case 'nota': return D(c => { E(c, -0.5, 0.68, 0.34, 0.26, -0.3); E(c, 0.5, 0.5, 0.34, 0.26, -0.3); T(c, [[-0.24, 0.62], [-0.24, -0.62]], 0.17); T(c, [[0.76, 0.44], [0.76, -0.8]], 0.17); P(c, [[-0.32, -0.62], [0.84, -0.85], [0.84, -0.5], [-0.32, -0.27]]); });
    case 'tarta': return D(c => { c.fillRect(-0.9 * h, 0.35 * h, 1.8 * h, 0.6 * h); c.fillRect(-0.62 * h, -0.2 * h, 1.24 * h, 0.48 * h); c.fillRect(-0.09 * h, -0.7 * h, 0.18 * h, 0.55 * h); E(c, 0, -0.82, 0.14, 0.2); });
    case 'globo': return D(c => { E(c, 0, -0.28, 0.62, 0.7); P(c, [[-0.17, 0.55], [0.17, 0.55], [0, 0.35]], 0.05); T(c, [[0, 0.5], [0.12, 0.72], [-0.05, 0.98]], 0.13); });
    default: return F.shape(K.SHAPES[k] ? k : 'estrella', cx, cy, t, t);
  }
}
/* temas: b = barra del nombre {x0, x1}, u = media altura. Devuelve lo que se suma a la base y las marcas de color:
   a acento, d detalle, l del color de las letras (las de después tapan a las de antes) */
const ADO_TEMAS = {
  dino: { n: 'Dinosaurio', col: 'verde blanco amarillo negro amarillo' }, mariposa: { n: 'Mariposa', col: 'morado blanco rosa celeste rosa' }, coche: { n: 'Coche', col: 'rojo blanco amarillo negro amarillo' }, arcoiris: { n: 'Arcoíris', col: 'celeste blanco rojo amarillo amarillo' }, helado: { n: 'Helado', col: 'rosa blanco beige rojo beige' },
  camiseta: { n: 'Camiseta', col: 'marino blanco amarillo rojo amarillo' }, santa: { n: 'Gorro y bastón', col: 'verde blanco rojo dorado rojo' }, nieve: { n: 'Navidad nevada', col: 'marino blanco verde dorado verde' }, lazo: { n: 'Lazo', col: 'fucsia blanco rosa dorado rosa' } };
function adoTema(F, t, b, u) {
  const cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, D = fn => F.draw(c => fn(c)), E = (c, x, y, a, q = a, g = 0) => { c.beginPath(); c.ellipse(x, y, a, q, g, 0, 7); c.fill(); }, P = (c, q, r = 0) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); if (r) { c.lineWidth = r; c.stroke(); } }, R = (c, x, y, a, h, r) => { K.roundRect(c, x, y, a, h, r); c.fill(); };
  const S = (c, l, fn) => { c.lineWidth = l; c.beginPath(); fn(c); c.stroke(); }, marcas = []; let base = null; const m = (k, fn) => marcas.push([k, D(fn)]);
  if (t === 'dino') { const hx = b.x1 + 0.35 * u, hy = -2.05 * u, nP = Math.max(3, Math.round((w - 2.6 * u) / (1.15 * u))), px = i => b.x0 + 0.9 * u + (w - 2.7 * u) * (i + 0.5) / nP, pr = (w - 2.7 * u) / nP * 0.42;
    base = D(c => { S(c, 1.15 * u, q => { q.moveTo(b.x1 - 0.85 * u, -0.35 * u); q.quadraticCurveTo(b.x1 - 0.55 * u, -1.5 * u, hx - 0.2 * u, hy + 0.1 * u); }); E(c, hx, hy, 0.95 * u, 0.62 * u, 0.08);
      c.beginPath(); c.moveTo(b.x0 + 1.5 * u, -0.9 * u); c.quadraticCurveTo(b.x0 - 0.2 * u, -1.1 * u, b.x0 - 0.95 * u, -2.1 * u); c.quadraticCurveTo(b.x0 - 1.15 * u, -0.9 * u, b.x0 + 0.1 * u, 0.1 * u); c.lineTo(b.x0 + 1.5 * u, 0.2 * u); c.fill();
      for (const x of [b.x0 + 1.05 * u, b.x1 - 1.15 * u]) R(c, x - 0.52 * u, 0, 1.04 * u, 1.85 * u, 0.34 * u); for (let i = 0; i < nP; i++) E(c, px(i), -u, pr + 0.1 * u, 0.78 * u); });
    m('a', c => { for (let i = 0; i < nP; i++) { c.save(); c.beginPath(); c.rect(-999, -999, 1998, 999 - 1.06 * u); c.clip(); E(c, px(i), -u, pr - 0.06 * u, 0.6 * u); c.restore(); } for (const x of [b.x0 + 1.05 * u, b.x1 - 1.15 * u]) for (const q of [-0.26, 0, 0.26]) E(c, x + q * u, 1.6 * u, 0.1 * u, 0.13 * u); E(c, b.x0 - 0.2 * u, -0.85 * u, 0.17 * u); E(c, hx + 0.2 * u, hy + 0.2 * u, 0.17 * u, 0.12 * u); });
    m('d', c => { E(c, hx + 0.12 * u, hy - 0.2 * u, 0.16 * u, 0.19 * u); S(c, 0.13 * u, q => { q.moveTo(hx + 0.45 * u, hy + 0.25 * u); q.quadraticCurveTo(hx + 0.68 * u, hy + 0.28 * u, hx + 0.78 * u, hy + 0.05 * u); }); }); }
  else if (t === 'mariposa') { const k = Math.max(1, Math.min(1.9, w / (6.5 * u))); const alas = (c, z, o = 0) => { for (const s of [-1, 1]) { E(c, cx + s * 1.35 * u * k, -1.45 * u, 1.45 * u * k * z, 1.05 * u * z, s * -0.3); E(c, cx + s * 1.05 * u * k, 1.35 * u, 1.1 * u * k * z, 0.8 * u * z, s * 0.3); } };
    base = D(c => { alas(c, 1); for (const s of [-1, 1]) S(c, 0.42 * u, q => { q.moveTo(cx, -0.9 * u); q.quadraticCurveTo(cx + s * 0.1 * u, -2 * u, cx + s * 0.42 * u, -2.6 * u); }); E(c, cx - 0.42 * u, -2.6 * u, 0.3 * u); E(c, cx + 0.42 * u, -2.6 * u, 0.3 * u); });
    m('a', c => alas(c, 0.72)); m('d', c => { for (const s of [-1, 1]) { E(c, cx + s * 1.7 * u * k, -1.75 * u, 0.34 * u * k, 0.3 * u, s * -0.3); E(c, cx + s * 1.25 * u * k, 1.55 * u, 0.28 * u * k, 0.24 * u, s * 0.3); } }); m('l', c => { for (const s of [-1, 1]) E(c, cx + s * 0.95 * u * k, -1.65 * u, 0.2 * u); }); }
  else if (t === 'coche') { const c0 = b.x0 + w * 0.2, c1 = b.x1 - w * 0.24, r = 0.76 * u, ru = [b.x0 + Math.max(1.25 * u, w * 0.19), b.x1 - Math.max(1.25 * u, w * 0.19)], yr = 1.5 * u;
    base = D(c => { P(c, [[c0, -0.8 * u], [c0 + 0.75 * u, -2.05 * u], [c1 - 0.95 * u, -2.05 * u], [c1, -0.8 * u]], 0.5 * u); for (const x of ru) E(c, x, yr, r + 0.16 * u); R(c, b.x0, 0, w, 1.35 * u, 0.4 * u); });
    m('l', c => { const mid = (c0 + c1) / 2; P(c, [[c0 + 0.5 * u, -1.2 * u], [c0 + 0.95 * u, -1.95 * u], [mid - 0.2 * u, -1.95 * u], [mid - 0.2 * u, -1.2 * u]], 0.12 * u); P(c, [[c1 - 0.45 * u, -1.2 * u], [c1 - 1.05 * u, -1.95 * u], [mid + 0.2 * u, -1.95 * u], [mid + 0.2 * u, -1.2 * u]], 0.12 * u); });
    m('d', c => { for (const x of ru) E(c, x, yr, r); }); m('a', c => { for (const x of ru) E(c, x, yr, 0.42 * u); E(c, b.x1 - 0.36 * u, -0.48 * u, 0.2 * u, 0.28 * u); E(c, b.x0 + 0.3 * u, -0.48 * u, 0.15 * u, 0.26 * u); if (ru[1] - ru[0] > 2.8 * u) S(c, 0.2 * u, q => { q.moveTo(ru[0] + 1.25 * u, 1.22 * u); q.lineTo(ru[1] - 1.25 * u, 1.22 * u); }); }); m('d', c => { for (const x of ru) E(c, x, yr, 0.16 * u); }); }
  else if (t === 'arcoiris') { const r = Math.min(w * 0.36, 2.5 * u), y = -1.2 * u, n = [cx - r + 0.1 * u, cx + r - 0.1 * u]; const nube = (c, z) => { for (const x of n) { E(c, x - 0.6 * u, y, 0.52 * u * z, 0.46 * u * z); E(c, x, y - 0.3 * u, 0.62 * u * z, 0.55 * u * z); E(c, x + 0.6 * u, y, 0.52 * u * z, 0.46 * u * z); } };
    base = D(c => { c.beginPath(); c.arc(cx, y + 0.3 * u, r + 0.18 * u, Math.PI, 0); c.lineTo(cx + r, 0); c.lineTo(cx - r, 0); c.fill(); nube(c, 1.18); });
    const ar = (c, q) => { c.save(); c.beginPath(); c.rect(-999, -999, 1998, 999 + y); c.clip(); S(c, 0.36 * u, z => z.arc(cx, y + 0.3 * u, q, Math.PI, 0)); c.restore(); }; m('a', c => ar(c, r - 0.18 * u)); m('d', c => ar(c, r - 0.58 * u)); m('l', c => ar(c, r - 0.98 * u)); m('l', c => nube(c, 0.92)); }
  else if (t === 'helado') { const nB = Math.max(3, Math.round(w / (1.9 * u))), bx = i => b.x0 + w * (i + 0.5) / nB, br = w / nB * 0.56, nG = Math.max(4, Math.round(w / (1.05 * u))), gx = i => b.x0 + w * (i + 0.5) / nG;
    base = D(c => { for (let i = 0; i < nB; i++) E(c, bx(i), -0.95 * u, br, 0.95 * u); for (let i = 0; i < nG; i++) R(c, gx(i) - 0.36 * u, 0, 0.72 * u, u + [0.75, 0.3, 1.05, 0.45, 0.85][i % 5] * u, 0.36 * u); E(c, cx, -2.2 * u, 0.62 * u); });
    m('a', c => { c.save(); c.beginPath(); c.rect(-999, -999, 1998, 999 - 0.98 * u); c.clip(); for (let i = 0; i < nB; i++) E(c, bx(i), -0.95 * u, br - 0.14 * u, 0.8 * u); c.restore(); }); m('d', c => { for (let i = 0; i < nB; i++) if (Math.abs(bx(i) - cx) > 0.8 * u) S(c, 0.17 * u, q => { q.moveTo(bx(i) - 0.45 * u, -1.25 * u); q.lineTo(bx(i) - 0.18 * u, -1.42 * u); q.moveTo(bx(i) + 0.2 * u, -1.52 * u); q.lineTo(bx(i) + 0.45 * u, -1.36 * u); }); E(c, cx, -2.2 * u, 0.48 * u); }); m('l', c => { E(c, cx - 0.15 * u, -2.36 * u, 0.13 * u); for (let i = 0; i < nG; i++) if (i % 5 !== 1 && i % 5 !== 3) E(c, gx(i) - 0.12 * u, u + [0.75, 0.3, 1.05, 0.45, 0.85][i % 5] * u - 0.42 * u, 0.09 * u, 0.2 * u); }); }
  else if (t === 'camiseta') { const hm = Math.min(1.7 * u, w * 0.26);
    base = D(c => { for (const z of [-1, 1]) { const x = z < 0 ? b.x0 : b.x1; P(c, [[x - z * 0.4 * u, -1.6 * u], [x + z * 1.05 * u, -0.95 * u], [x + z * 1.25 * u, 0.85 * u], [x - z * 0.4 * u, 0.95 * u]], 0.35 * u); } R(c, b.x0, -1.75 * u, w, 4.1 * u, 0.5 * u); });
    m('l', c => { c.save(); c.beginPath(); c.rect(-999, -1.75 * u, 1998, 999); c.clip(); P(c, [[cx - hm * 0.8, -1.9 * u], [cx + hm * 0.8, -1.9 * u], [cx, -0.95 * u]], 0.1 * u); c.restore(); }); m('d', c => P(c, [[cx - hm * 0.42, -1.9 * u], [cx + hm * 0.42, -1.9 * u], [cx, -1.38 * u]], 0.05 * u));
    m('a', c => { for (const z of [-1, 1]) { const x = z < 0 ? b.x0 : b.x1; P(c, [[x + z * 0.8 * u, -1.12 * u], [x + z * 1.04 * u, -1.02 * u], [x + z * 1.22 * u, 0.8 * u], [x + z * 0.96 * u, 0.84 * u]]); P(c, K.star(5, 0.36 * u, 0.16 * u, x + z * 0.36 * u, -0.72 * u), 0.05 * u); } c.fillRect(b.x0 + 0.3 * u, 1.35 * u, w - 0.6 * u, 0.28 * u); }); m('l', c => c.fillRect(b.x0 + 0.3 * u, 1.78 * u, w - 0.6 * u, 0.2 * u)); }
  else if (t === 'santa') { const x = b.x0 + 0.1 * u; const gorro = (c, g) => { c.beginPath(); c.moveTo(x, -u); c.quadraticCurveTo(x + 0.25 * u, -2.75 * u, x + 1.6 * u, -2.85 * u); c.quadraticCurveTo(x + 2.7 * u, -2.75 * u, x + 3 * u, -1.95 * u); c.quadraticCurveTo(x + 2.35 * u, -2.1 * u, x + 2.35 * u, -u); c.closePath(); c.fill(); if (g) { c.lineWidth = g; c.stroke(); } };
    const bas = (c, l) => S(c, l, q => { q.moveTo(b.x1 - 0.55 * u, -0.95 * u); q.lineTo(b.x1 - 0.55 * u, -2.1 * u); q.arc(b.x1 - 1.1 * u, -2.1 * u, 0.55 * u, 0, Math.PI, true); });
    base = D(c => { gorro(c, 0.3 * u); E(c, x + 3 * u, -1.8 * u, 0.5 * u); R(c, x - 0.25 * u, -1.5 * u, 2.9 * u, 0.9 * u, 0.4 * u); bas(c, 0.85 * u); }); m('a', c => gorro(c, 0)); m('l', c => { R(c, x - 0.1 * u, -1.4 * u, 2.6 * u, 0.42 * u, 0.2 * u); E(c, x + 3 * u, -1.8 * u, 0.36 * u); bas(c, 0.55 * u); });
    m('a', c => { const p0 = b.x1 - 0.55 * u; for (const y of [-1.2, -1.75]) P(c, [[p0 - 0.3 * u, y * u], [p0 + 0.3 * u, (y - 0.22) * u], [p0 + 0.3 * u, (y - 0.45) * u], [p0 - 0.3 * u, (y - 0.23) * u]]); P(c, [[p0 - 0.75 * u, -2.95 * u], [p0 - 0.45 * u, -2.95 * u], [p0 - 0.4 * u, -2.3 * u], [p0 - 0.65 * u, -2.3 * u]]); }); }
  else if (t === 'nieve') { const n = Math.max(4, Math.round(w / (1.3 * u))), sx = i => b.x0 + w * (i + 0.5) / n, tr = [b.x0 + 1.1 * u, b.x1 - 1.1 * u]; const arb = (c, x, g) => { for (const [y, a, q] of [[-0.95, 0.95, 1.05], [-1.55, 0.75, 0.95], [-2.1, 0.55, 0.9]]) P(c, [[x - a * u, y * u], [x + a * u, y * u], [x, (y - q) * u]], g); };
    base = D(c => { for (const x of tr) arb(c, x, 0.36 * u); for (let i = 0; i < n; i++) E(c, sx(i), -0.95 * u, w / n * 0.62, 0.5 * u); }); m('a', c => { for (const x of tr) arb(c, x, 0.06 * u); }); m('d', c => { for (const x of tr) { E(c, x, -2.95 * u, 0.2 * u); E(c, x - 0.25 * u, -1.75 * u, 0.12 * u); E(c, x + 0.28 * u, -2.2 * u, 0.12 * u); } });
    m('l', c => { for (const x of tr) { E(c, x + 0.02 * u, -1.4 * u, 0.1 * u); E(c, x + 0.34 * u, -1.5 * u, 0.09 * u); } c.save(); c.beginPath(); c.rect(-999, -999, 1998, 999 - 0.9 * u); c.clip(); for (let i = 0; i < n; i++) E(c, sx(i), -0.92 * u, w / n * 0.56, 0.4 * u); c.restore(); }); }
  else if (t === 'lazo') { const k = Math.max(1, Math.min(1.7, w / (6.5 * u))), y = -1.75 * u; const lob = (c, z) => { for (const s of [-1, 1]) { c.save(); c.translate(cx + s * 0.35 * u, y); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 0.9 * u * k * z, -1.35 * u * z, s * 2.5 * u * k * z, -1.2 * u * z, s * 2.3 * u * k * z, 0.05 * u); c.bezierCurveTo(s * 2.4 * u * k * z, 1.05 * u * z, s * 0.9 * u * k * z, 0.9 * u * z, 0, 0); c.fill(); if (z === 1) { c.lineWidth = 0.35 * u; c.stroke(); } c.restore(); } };
    const col = (c, g) => { for (const s of [-1, 1]) P(c, [[cx + s * 0.35 * u, 0.6 * u], [cx + s * 1.35 * u * k, 0.6 * u], [cx + s * 1.9 * u * k, 2.05 * u], [cx + s * 1.35 * u * k, 1.8 * u], [cx + s * 0.95 * u * k, 2.2 * u]], g); };
    base = D(c => { lob(c, 1); E(c, cx, y, 0.75 * u, 0.8 * u); col(c, 0.35 * u); }); m('a', c => { lob(c, 0.78); }); m('l', c => { for (const s of [-1, 1]) for (const [q, z] of [[1.15, -0.32], [1.6, 0.18]]) E(c, cx + s * q * u * k, y + z * u, 0.14 * u); }); m('d', c => E(c, cx, y, 0.5 * u, 0.55 * u)); m('a', c => { c.save(); c.beginPath(); c.rect(-999, 1.05 * u, 1998, 999); c.clip(); col(c, 0); c.restore(); }); }
  return { base, marcas: marcas.filter(q => q[1]) };
}
/* agujero tumbado de diámetro d y largo l centrado: eje x o y, con el centro a altura zc. Techo a 45° cortado */
function adoTubo(d, l, zc, eje = 'x', ranura = 0) {
  const r = d / 2, n = 40, q = []; const top = r * 1.05, k = r * Math.SQRT2 - top; for (let i = 0; i <= n; i++) { const a = Math.PI * 3 / 4 + i / n * Math.PI * 1.5; q.push([r * Math.cos(a), zc + r * Math.sin(a)]); } q.push([k, zc + top], [-k, zc + top]);
  const g = s => eje === 'x' ? K.keep(K.keep(s.rotate([90, 0, 90])).translate([-l / 2, 0, 0])) : K.keep(K.keep(s.rotate([90, 0, 0])).translate([0, l / 2, 0]));
  const t = g(mPrisma(q, 0, l)); if (!ranura) return t; const a = ranura / 2; return K.union([t, g(mPrisma([[-a - 0.6, -1], [a + 0.6, -1], [a + 0.6, 0], [a, 0.8], [a, zc], [-a, zc], [-a, 0.8], [-a - 0.6, 0]], 0, l))]);
}
const ADO_AJ = { justo: 0.1, normal: 0.3, holgado: 0.5 }, ADO_CUENTAS = { redonda: 'Redonda', rayada: 'Rayada', tambor: 'Tambor', cuadrada: 'Cuadrada', corazon: 'Corazón', estrella: 'Estrella', flor: 'Flor', rayo: 'Rayo' };
/* cuenta separadora: sólidos centrados en (0, 0), con el agujero en x */
function adoCuenta(forma, d, pared, tam) {
  const rb = d / 2 + pared, T = 2 * rb, R = Math.max(rb * 1.4, d * 0.9) * tam + (tam < 1 ? rb * (1 - tam) : 0), out = []; let s, L;
  if (forma === 'redonda' || forma === 'rayada') { const h = Math.max(T, R * 1.42);   /* corte alto: la bola arranca a 45° y no pide soportes */ s = K.intersect(K.keep(K.keep(K.mf().Manifold.sphere(R, 72)).translate([0, 0, h / 2])), mBox(-R - 1, -R - 1, 0, R + 1, R + 1, h)); L = 2 * R; s = K.subtract(s, adoTubo(d, 4 * R, h / 2));
    if (forma === 'rayada') { const f = [mBox(-R * 0.62, -R - 1, -1, -R * 0.24, R + 1, h + 1), mBox(R * 0.24, -R - 1, -1, R * 0.62, R + 1, h + 1)], u = K.union(f); return { L, W: 2 * R, piezas: [['Cuentas', K.subtract(s, u)], ['Cuentas: rayas', K.intersect(s, u)]] }; } return { L, W: 2 * R, piezas: [['Cuentas', s]] }; }
  const F = frame(R * 3.2, R * 3.2, { res: Math.max(K.QUALITY.res, 6) }); let M; const t = 2 * R * 1.12;
  if (forma === 'tambor') M = F.rectC(0, 0, R * 1.5, 2 * R, R * 0.35); else if (forma === 'cuadrada') M = F.rectC(0, 0, 2 * R * 0.92, 2 * R * 0.92, R * 0.18); else M = or(adoIcono(F, forma, 0, 0, t * (forma === 'corazon' ? 1 : 1.1)), F.blank());
  const b = bbox(F, M), cy = forma === 'corazon' ? b.cy : 0; if (cy) M = K.shift(F, M, 0, -cy); const W = Math.min(b.bw * 0.42, 99); M = or(M, F.rectC(0, 0, 2 * W, 2 * rb, 0.8)); M = adoLimpia(F, M, -W, W, rb); const q = bbox(F, M);
  s = K.subtract(K.maskSolid(F, M, 0, T), adoTubo(d, 6 * R, T / 2)); out.push(['Cuentas', s]); return { L: q.bw, W: q.bh, piezas: out };
}
/* fuera del cuerpo, si una columna solo tapa parte del agujero se vacía esa franja: así no quedan paredes finas sueltas */
function adoLimpia(F, M, x0, x1, rb) {
  const o = M.slice(), j0 = Math.max(0, Math.round(-rb * F.res + F.h / 2)), j1 = Math.min(F.h - 1, Math.round(rb * F.res + F.h / 2));
  for (let i = 0; i < F.w; i++) { const x = (i + 0.5 - F.w / 2) / F.res; if (x > x0 && x < x1) continue; let n = 0; for (let j = j0; j < j1; j++) n += M[j * F.w + i]; if (n && n < j1 - j0) for (let j = j0; j < j1; j++) o[j * F.w + i] = 0; }
  const cs = components(F, o, 1); if (cs.length < 2) return o; let g = cs[0], k = 0; for (const c of cs) { const n = K.count(c); if (n > k) { k = n; g = c; } } return g;
}
/* letra a letra (respeta el kerning), con espaciado y zigzag. s = cuerpo de letra; el centro de las mayúsculas queda en y = 0 */
function adoLetras(F, n, f, s, esp, zig) {
  const cap = measure(['H'], f), y0 = cap.h * s / 2, a = K.avances(n, f), ch = [...n], tot = a[ch.length] * s + esp * (ch.length - 1); let v = 0;
  return ch.map((c, i) => { if (!c.trim()) return null; const x = -tot / 2 + a[i] * s + esp * i, y = y0 + (zig ? (v++ % 2 ? 1 : -1) * cap.h * s * 0.13 : 0); return F.draw(q => { q.font = K.fontStr(f, s); q.textBaseline = 'alphabetic'; q.textAlign = 'left'; q.fillText(c, x, y); }); }).filter(m => m && K.count(m));
}
/* una pieza: { capas: [[nombre, malla, color, de]], w, h, cx, cy, T, D, modo } */
function adoPieza(p, it) {
  const f = font(p.fuente), modo = p.soporte, d = p.diam + ADO_AJ[p.ajuste], pared = p.pared, rb = d / 2 + pared, une = p.acabado === 'relieve', T = 2 * rb + (une ? 0 : 0.8), zc = rb, rel = p.relieve, plan = p.impresion === 'una', tema = modo === 'cuentas' ? 'no' : p.tema;
  const cols = (p.tema !== 'no' && p.paleta === 'tema' ? ADO_TEMAS[p.tema].col : (ADO_PAL[p.paleta] || ADO_PAL.cielo)[1]).split(' '), hex = k => ADO_COL[k], cBase = it.color || cols[0], ico = it.icono || p.icono, capH = measure(['H'], f).h, prof = 0.8, arco = ADO_ARCO.filter(k => k !== cBase); if (arco.length < 4) arco.push('blanco');
  const zL = une ? T : T - prof, hL = une ? rel : prof, capas = []; const pon = (n, m, c, de) => { if (m && m.idx.length) capas.push([n, m, c, de || n]); };
  let s = p.altoL / capH; const an = K.avances(it.n, f), nch = [...it.n].length;
  const separa = p.separa, q0 = separa !== 'no' ? adoCuenta(p.formaC, d, pared, p.tamC / 100) : null; let bx = 0;
  /* añade una cuenta separadora con su centro en x */
  const cuentas = { Cuentas: [], 'Cuentas: rayas': [] }, ponCuenta = x => { for (const [n, sol] of q0.piezas) cuentas[n].push(K.keep(sol.translate([x, 0, 0]))); };
  const fin = () => { for (const n of Object.keys(cuentas)) if (cuentas[n].length) pon(n, K.solidMesh(K.union(cuentas[n])), hex(n === 'Cuentas' ? cols[4] : 'blanco')); let a = [Infinity, Infinity], b = [-Infinity, -Infinity]; for (const [, m] of capas) for (let i = 0; i < m.pos.length; i += 3) for (const k of [0, 1]) { a[k] = Math.min(a[k], m.pos[i + k]); b[k] = Math.max(b[k], m.pos[i + k]); } return { capas, w: b[0] - a[0], h: b[1] - a[1], cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, zc, d: p.diam, modo, corta: s < 5.5 / capH, zCambio: zL, anillo: p.anillo && une && modo !== 'cuentas' }; };

  if (modo === 'cuentas') {   /* una cuenta por letra */
    const ch = [...it.n].filter(c => c.trim()), gap = 2; const lado = Math.max(2 * rb, p.altoL + 3), anchos = ch.map(c => Math.max(lado * 0.82, measure([c], f).w * s + 3)), nI = ico !== 'no' ? 1 : 0, items = [];
    if (separa === 'extremos' || separa === 'ambos') items.push(['c', q0.L]); if (nI && p.posIco !== 'detras') items.push(['i', lado]); ch.forEach((c, i) => { if (i && (separa === 'entre' || separa === 'ambos')) items.push(['c', q0.L]); items.push(['l', anchos[i], c, i]); }); if (nI && p.posIco !== 'delante') items.push(['i', lado]); if (separa === 'extremos' || separa === 'ambos') items.push(['c', q0.L]);
    const tot = items.reduce((a, i) => a + i[1], 0) + gap * (items.length - 1); bx = -tot / 2; const F = frame(tot + 2, lado + 4), Bs = {}, Ls = {}; let k = 0;
    for (const [q, w, c, i] of items) { const x = bx + w / 2; bx += w + gap; if (q === 'c') { ponCuenta(x); continue; }
      const r = { redondo: lado * 0.3, cubo: 0.8, disco: 99 }[p.formaL], M = F.rectC(x, 0, w, lado, Math.min(r, w / 2 - 0.01, lado / 2 - 0.01)), cb = p.arcoiris ? ADO_ARCO[k % 4] : cBase, G = and(erode(F, M, 0.5), q === 'i' ? adoIcono(F, ico, x, 0, Math.min(w, lado) * 0.72, p.logo, p.umbral) : (() => { const m = measure([c], f); return F.text([c], f, s, x, 0); })()); if (q === 'l') k++;
      Bs[cb] = or(M, Bs[cb]); const cl = q === 'i' ? 'Icono' : 'Letras'; Ls[cl] = or(G, Ls[cl]); }
    const marca = or(...Object.values(Ls)); for (const [c, M] of Object.entries(Bs)) { let sol = K.subtract(K.maskSolid(F, M, 0, T), adoTubo(d, tot + 20, zc)); if (!une) sol = K.subtract(sol, K.maskSolid(F, and(marca, M), T - prof, T + 1)); const n = p.arcoiris ? 'Cuentas de letra: ' + c : 'Base'; pon(n, K.solidMesh(sol), hex(c), it.color ? 'Base ' + c : n); }
    if (p.acabado !== 'grabado') for (const [n, M] of Object.entries(Ls)) pon(plan ? 'Relieve' + (n === 'Icono' ? ': icono' : '') : n, mesaMalla(F, M, zL, zL + hL), hex(p.arcoiris && ADO_ARCO.includes(cols[1]) ? 'blanco' : plan || n === 'Letras' ? cols[1] : cols[2])); return fin(); }

  /* pieza unida */
  const mar = p.base === 'sin' ? 0.3 : p.margen, tI = ico !== 'no' ? p.altoL * 1.12 : 0, sepI = tI ? p.altoL * 0.22 : 0, nI = tI ? (p.posIco === 'ambos' ? 2 : 1) : 0;
  const anchoT = z => an[nch] * z + p.espacio * (nch - 1), extra = nI * (tI + sepI) + 2 * mar + (tema !== 'no' ? p.altoL * 0.5 : 0); if (p.largoMax > 0 && anchoT(s) + extra > p.largoMax) s = Math.max(2 / capH, (p.largoMax - extra - p.espacio * (nch - 1)) / an[nch]);
  const tw = anchoT(s), W = tw + nI * (tI + sepI), u = Math.max(p.altoL / 2 + p.margen, rb), deco = tema !== 'no' ? 3.2 * u : 0, cuello = modo === 'vertical' ? p.altoL + 14 : 0, F = frame(W + 2 * mar + 2 * deco + 4, 2 * Math.max(u + mar + 3, deco, p.altoL + cuello) + 4, K.QUALITY.res < 4 ? {} : { res: 7, maxPx: 1300 });
  const xT = nI === 1 ? (p.posIco === 'delante' ? 1 : -1) * (tI + sepI) / 2 : 0, letras = adoLetras(F, it.n, f, s, p.espacio, p.linea === 'zigzag').map(m => { let q = xT ? K.shift(F, m, xT, 0) : m; return p.engrosar ? dilate(F, q, 0.175) : q; }), LT = letras.length ? or(...letras) : F.blank();
  let IC = null; if (tI) { IC = F.blank(); if (p.posIco !== 'detras') IC = or(IC, adoIcono(F, ico, -W / 2 + tI / 2, 0, tI, p.logo, p.umbral)); if (p.posIco !== 'delante') IC = or(IC, adoIcono(F, ico, W / 2 - tI / 2, 0, tI, p.logo, p.umbral)); }
  const G = or(LT, IC), g = K.count(G) ? bbox(F, G) : { x0: -5, x1: 5, y0: -5, y1: 5 }; let x0 = g.x0 - mar, x1 = g.x1 + mar; const min = modo === 'pasante' || modo === 'cable' ? 14 : 2 * rb + 4; if (x1 - x0 < min) { const e = (min - x1 + x0) / 2; x0 -= e; x1 += e; }
  const barra = F.rect(p.base === 'sin' ? g.x0 : x0, -rb, p.base === 'sin' ? g.x1 : x1, rb, p.base === 'sin' ? 0.6 : Math.min(2.5, rb * 0.5)); let M, marcas = [];
  if (tema !== 'no') { const b = { x0: x0 - p.altoL * 0.25, x1: x1 + p.altoL * 0.25 }; const wm = ({ santa: 6.6, coche: 5.6, camiseta: 4.6 }[tema] || 5) * u; if (b.x1 - b.x0 < wm) { const e = (wm - b.x1 + b.x0) / 2; b.x0 -= e; b.x1 += e; } x0 = b.x0; x1 = b.x1; const t = adoTema(F, tema, b, u); marcas = t.marcas; M = or(F.rect(b.x0, -u, b.x1, u, u * 0.45), dilate(F, G, p.margen), t.base); M = close(F, M, 0.8); }
  else if (p.base === 'sin') M = or(barra, dilate(F, G, 0.3)); else if (p.base === 'rect') M = F.rect(x0, Math.min(g.y0 - mar, -rb), x1, Math.max(g.y1 + mar, rb), 2.4); else M = or(barra, close(F, dilate(F, G, mar), 3));
  if (p.base === 'pixel' && tema === 'no') { const c = Math.max(1.6, p.altoL / 7), o = F.blank(); const n = Math.ceil(F.W / c / 2) + 1, v = Math.ceil(F.H / c / 2) + 1, lee = (x, y) => { const i = Math.round(x * F.res + F.w / 2 - 0.5), j = Math.round(y * F.res + F.h / 2 - 0.5); return i >= 0 && j >= 0 && i < F.w && j < F.h && M[j * F.w + i]; }; const P = F.draw(q => { for (let i = -n; i <= n; i++) for (let j = -v; j <= v; j++) if (lee(i * c, j * c)) q.fillRect((i - 0.5) * c - 0.05, (j - 0.5) * c - 0.05, c + 0.1, c + 0.1); }); M = or(o, P, F.rect(x0, -rb, x1, rb)); }
  M = fillHoles(F, M); let eje = 'x', tubo; const bb0 = bbox(F, M);
  if (modo === 'vertical') { const y1 = bb0.y1 + 9, hondo = 15, yT = y1 - hondo; M = or(M, F.rect(-rb, 0, rb, y1, 1.4)); eje = 'y'; tubo = K.keep(adoTubo(d, hondo + 5, zc, 'y').translate([0, -(yT + (hondo + 5) / 2), 0])); }
  else if (modo === 'cruzado') { M = or(M, F.rect(-rb, bb0.y0 + 0.3, rb, bb0.y1 - 0.3, 1)); eje = 'y'; tubo = adoTubo(d, F.H + 20, zc, 'y'); }
  else { M = adoLimpia(F, M, x0 + 1, x1 - 1, rb); tubo = adoTubo(d, F.W + 20, zc, 'x', modo === 'cable' ? p.diam * 0.78 : 0); }
  /* marcas: las de después tapan a las de antes; nada debajo de las letras */
  const dentro = erode(F, M, 0.35), aire = K.count(G) ? dilate(F, G, 0.7) : null, slot = {}; marcas.forEach(([k, m]) => { for (const q of Object.keys(slot)) slot[q] = sub(slot[q], m); slot[k] = or(m, slot[k]); }); for (const k of Object.keys(slot)) slot[k] = K.open(F, sub(and(slot[k], dentro), aire), 0.22);
  const LB = and(LT, dentro), IB = IC ? and(IC, dentro) : null, anillo = p.anillo && une && K.count(G) ? and(dilate(F, G, Math.min(1.3, Math.max(0.6, mar * 0.5))), dentro) : null, zA = anillo ? 0.8 : 0; if (anillo) for (const k of Object.keys(slot)) slot[k] = sub(slot[k], anillo);
  const todo = or(LB, IB, ...Object.values(slot)); let sol = K.subtract(K.maskSolid(F, M, 0, T), tubo); if (!une && K.count(todo)) sol = K.subtract(sol, K.maskSolid(F, todo, T - prof, T + 1));
  pon('Base', K.solidMesh(sol), hex(cBase), it.color ? 'Base ' + cBase : 'Base'); if (anillo) pon('Anillo', mesaMalla(F, anillo, T, T + zA), hex(cols[2]));
  if (p.acabado !== 'grabado') { const m3 = (m, z = 0) => m && K.count(m) ? mesaMalla(F, m, zL + z, zL + z + hL) : null;
    if (plan) { pon('Relieve', m3(or(LB, IB, ...Object.values(slot)), zA), hex(cols[1])); }
    else { if (p.arcoiris) { const gr = {}; letras.forEach((m, i) => { const c = arco[i % 4]; gr[c] = or(m, gr[c]); }); for (const [c, m] of Object.entries(gr)) pon('Letras: ' + c, m3(and(m, dentro), zA), hex(c)); if (slot.l) pon('Letras', m3(slot.l), hex(cols[1])); }
      else { if (zA && slot.l) { pon('Letras', m3(LB, zA), hex(cols[1])); pon('Detalle claro', m3(slot.l), hex(cols[1])); } else pon('Letras', m3(or(LB, slot.l), zA), hex(cols[1])); }
      pon('Icono', m3(IB, zA), hex(cols[2])); if (slot.a) pon('Acento', m3(slot.a), hex(cols[2])); if (slot.d) pon('Detalle', m3(slot.d), hex(cols[3])); } }
  if (q0 && modo !== 'vertical' && modo !== 'cruzado' && modo !== 'cable') { const q = bbox(F, M); ponCuenta(q.x0 - 2 - q0.L / 2); ponCuenta(q.x1 + 2 + q0.L / 2); }
  return fin();
}
/* miniaturas de los adornos: en plano, sin sólidos */
function adoMini(que, k) {
  const pinta = (F, capas) => { const c = K.canvas(F.w, F.h), x = c.getContext('2d'), id = new ImageData(F.w, F.h); for (const [m, h] of capas) { const q = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); for (let i = 0; i < m.length; i++) if (m[i]) { id.data.set(q, i * 4); id.data[i * 4 + 3] = 255; } } x.putImageData(id, 0, 0); return c; }, H = c => ADO_COL[c];
  if (que === 'adoPaleta') { const c = K.canvas(120, 40), x = c.getContext('2d'); (k === 'tema' ? ['#C9CCD6', '#FFFFFF', '#9AA0A6'] : [...new Set(ADO_PAL[k][1].split(' '))].map(H)).forEach((h, i, a) => { x.beginPath(); x.arc(60 + (i - (a.length - 1) / 2) * 22, 20, 14, 0, 7); x.fillStyle = h; x.fill(); x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke(); }); return c; }
  if (que === 'adoIcono') { const F = frame(20, 20, { margin: 0, maxPx: 80, res: 4 }); return pinta(F, [[adoIcono(F, k, 0, 0, 16), '#4A4A5E']]); }
  if (que === 'adoSoporte') { const c = K.canvas(110, 76), x = c.getContext('2d'), rr = (h, a, b, w, t, q = 4) => { x.fillStyle = h; x.beginPath(); K.roundRect(x, a, b, w, t, q); x.fill(); }, azul = '#2F6FD0', palo = '#F2B53A', gris = '#C9CCD6', let3 = (a, b) => { x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) x.fillRect(a + i * 13, b, 8, 13); };
    if (k === 'pasante') { rr(palo, 4, 33, 102, 11, 2); rr(azul, 26, 24, 58, 28, 8); let3(38, 32); } else if (k === 'vertical') { rr(palo, 49, 36, 12, 38, 2); rr(azul, 45, 30, 20, 26, 3); rr(azul, 24, 8, 62, 28, 8); let3(38, 15); } else if (k === 'cruzado') { rr('#8FD3EE', 49, 2, 12, 72, 2); rr(azul, 22, 24, 66, 28, 8); let3(38, 32); }
    else if (k === 'cuentas') { rr(gris, 4, 35, 102, 6, 3); for (let i = 0; i < 4; i++) { rr([azul, '#F5C52B', '#D93A86', '#2FA36B'][i], 11 + i * 23, 27, 20, 22, 6); x.fillStyle = '#fff'; x.fillRect(18 + i * 23, 32, 6, 12); } } else { rr(azul, 24, 14, 62, 32, 7); let3(38, 20); x.fillStyle = gris; x.beginPath(); x.arc(55, 47, 9, 0, 7); x.fill(); } return c; }
  if (que === 'adoAcabado') { const F = frame(40, 24, { margin: 1, maxPx: 130, res: 3.2 }), M = F.rectC(0, 0, 38, 22, 6), L = F.text(['Aa'], font('fredoka'), 17, 0, 0), S = K.shift(F, L, 1.1, 1.3); return pinta(F, k === 'grabado' ? [[M, H('azul')], [L, '#1D4A94'], [and(L, S), '#2559AE']] : k === 'ras' ? [[M, H('azul')], [L, H('blanco')]] : [[M, H('azul')], [and(M, S), '#1D4A94'], [L, H('blanco')]]); }
  const cu = !!ADO_PLAC[k] && que === 'adoPlantilla', q = { ...ADO_BASE, ...(que === 'adoBase' ? { base: k } : (ADO_PLA[k] || ADO_PLAC[k])[1]) }, cs = ADO_PAL[q.paleta][1].split(' '), f = font(q.fuente);
  if (cu) { const F = frame(76, 20, { margin: 1, maxPx: 220, res: 3 }), sep = q.separa === 'extremos' ? [-1, 4] : q.separa === 'no' ? [] : q.separa === 'entre' ? [0, 1, 2] : [-1, 0, 1, 2, 3], cap = []; const xs = [], a = sep.length ? 8.4 : 0; let x = -30; [...'LOVE'].forEach((c, i) => { if (!i && sep.includes(-1)) { xs.push(['c', x]); x += a; } xs.push(['l', x, c, i]); x += 12; if (sep.includes(i) || (i === 3 && sep.includes(4))) { xs.push(['c', x - 1.6]); x += a; } }); const l = xs[xs.length - 1][1], d = (xs[0][1] + l) / 2, z = Math.min(1, 66 / (l - xs[0][1] + 10));
    for (const [t, x0, c, i] of xs) { const X = (x0 - d) * z; if (t === 'c') { cap.push([['corazon', 'estrella', 'flor'].includes(q.formaC) ? adoIcono(F, q.formaC, X, 0, 8.5 * z) : F.disk(X, 0, 3.8 * z), H(cs[4])]); continue; } cap.push([F.rectC(X, 0, 10.6 * z, 11.5 * z, { redondo: 3, cubo: 0.6, disco: 5.2 }[q.formaL] * z), H(q.arcoiris ? ADO_ARCO[i % 4] : cs[0])], [F.text([c], font('fredoka'), 9.5 * z, X, 0), H(q.arcoiris ? 'blanco' : cs[1])]); } return pinta(F, cap); }
  const F = frame(60, 24, { margin: 1, maxPx: 190, res: 3 }), t = que === 'adoBase' ? 'Aa' : 'Leo', s = 11 / measure(['H'], f).h, w = measure([t], f).w * s, nI = q.icono === 'no' ? 0 : q.posIco === 'ambos' ? 2 : 1, tI = 12, g = 2.6, z = Math.min(1, 50 / (w + nI * (tI + g))), x0 = nI === 1 ? (q.posIco === 'delante' ? 1 : -1) * (tI + g) / 2 * z : 0;
  const Ls = adoLetras(F, t, f, s * z, 0.2, q.linea === 'zigzag').map(m => x0 ? K.shift(F, m, x0, 0) : m), L = or(...Ls), I = nI ? or(F.blank(), ...(nI === 2 ? [-1, 1] : [q.posIco === 'delante' ? -1 : 1]).map(d => adoIcono(F, q.icono, d * (w + nI * (tI + g) - tI) / 2 * z, 0, tI * z))) : F.blank(), G = or(L, I), b = bbox(F, G); let M;
  if (q.base === 'sin') M = or(dilate(F, G, 0.35), F.rect(b.x0, 1, b.x1, 4)); else if (q.base === 'rect') M = F.rect(b.x0 - 2.6, b.y0 - 2.4, b.x1 + 2.6, b.y1 + 2.4, 2); else M = fillHoles(F, close(F, dilate(F, G, 2.5), 2)); if (q.base === 'pixel') { const o = M.slice(), c = Math.round(1.8 * F.res); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) M[j * F.w + i] = o[Math.min(F.h - 1, (((j / c) | 0) + 0.5) * c | 0) * F.w + Math.min(F.w - 1, (((i / c) | 0) + 0.5) * c | 0)]; }
  const cap = [[M, H(cs[0])]]; if (q.anillo) cap.push([and(dilate(F, G, 1.2), M), H(cs[2])]); if (q.arcoiris) Ls.forEach((m, i) => cap.push([m, H(ADO_ARCO.filter(c => c !== cs[0])[i % 4])])); else cap.push([L, H(cs[1])]); if (nI) cap.push([I, H(cs[2])]); return pinta(F, cap);
}
/* objeto de referencia para la vista (no se descarga) */
function adoRef(pz, que, sx, sy, ext = 34) {
  const r = pz.d / 2, zc = pz.zc, y = pz.modo === 'vertical' || pz.modo === 'cruzado', out = [], G = (s, c) => { let q = s; q = K.keep(q.rotate(y ? [90, 0, 0] : [0, 90, 0])); out.push({ mesh: K.solidMesh(K.keep(q.translate([sx, sy, zc]))), color: c }); }, C = (z0, z1, a, b = a, n = 48) => K.keep(K.keep(K.mf().Manifold.cylinder(z1 - z0, a, b, n)).translate([0, 0, z0]));
  const L0 = y ? -(pz.cy + pz.h / 2) : -pz.w / 2 + pz.cx, L1 = y ? -(pz.cy - pz.h / 2) : pz.w / 2 + pz.cx;   /* a lo largo del eje; en y, el eje local va hacia −y */
  const a = L0 - ext, b = L1 + ext, fin = ext < 34 ? 6 : 50;
  if (que === 'lapiz') { if (pz.modo === 'vertical') { const s = L1 - 15 + 0.5; G(C(s, L1 + fin, r * 0.97, r * 0.97, 6), '#F2B53A'); } else if (ext < 34) G(C(a, b, r * 0.97, r * 0.97, 6), '#F2B53A'); else { G(C(a, b - 16, r * 0.97, r * 0.97, 6), '#F2B53A'); G(C(b - 16, b - 7, r), '#B9BDC4'); G(C(b - 7, b, r * 0.94), '#E58A98'); G(C(a - 9, a, r * 0.3, r * 0.95), '#E8CFA4'); G(C(a - 13, a - 9, 0.2, r * 0.3), '#33363D'); } }
  else { const c = { pajita: '#8FD3EE', cordon: '#D9CFBE', cable: '#ECEFF3' }[que]; if (pz.modo === 'vertical') G(C(L1 - 14.5, L1 + fin, r * 0.97), c); else G(C(a, b, r * 0.95), c); }
  return out;
}
const ADO_PIEZAS = 60;
/* lista: un nombre por línea; «Emma 2» o Nombre⇥2 (Excel) = dos copias; «Emma | rosa | corona» cambia color de la base e icono; entre comillas se deja tal cual */
function adoLista(p) {
  const nk = t => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), col = t => Object.keys(ADO_COL).find(k => k === nk(t)), ico = t => Object.keys(ADO_ICO).find(k => k === nk(t) || nk(ADO_ICO[k]) === nk(t)), out = [], raros = [];
  const v = String(p.varios || '').split(/\n/).map(t => t.trim()).filter(Boolean), base = v.length ? v : null;
  if (!base) for (let i = 0; i < Math.max(1, p.copias || 1); i++) out.push({ n: lines(p.texto, 'Leo').join(' ') });
  else base.forEach((l, i) => { const a = l.split('|').map(t => t.trim()); let n = a[0], c = 1; const cm = /^["«](.*)["»]\s*(\d*)$/.exec(n), q = /^(.*\S)[\s\t]+(\d{1,2})$/.exec(n); if (cm) { n = cm[1]; c = +cm[2] || 1; } else if (q) { n = q[1]; c = +q[2]; } const it = { n: n || 'Leo' };
    for (const t of a.slice(1)) if (t) { if (col(t)) it.color = col(t); else if (ico(t)) it.icono = ico(t); else raros.push(t); } if (p.autoColor && !it.color) it.color = ADO_AUTO[i % 8]; if (p.autoIcono && !it.icono) it.icono = ADO_AUTOI[i % 8]; for (let k = 0; k < Math.min(30, Math.max(1, c)) * Math.max(1, p.copias || 1); k++) out.push(it); });
  return { lista: out, raros };
}
/* encargo: [{ it, p, que, nombre }] → piezas colocadas, placas y nota */
function adoMonta(encargo, p, nota, raros = []) {
  const sobran = Math.max(0, encargo.length - ADO_PIEZAS), lista = encargo.slice(0, ADO_PIEZAS), cache = new Map(), objs = [], ref = [], n = lista.length; let cortos = new Set(), ancho = 0, alto = 0, z0 = null;
  const pzs = lista.map(e => { const k = JSON.stringify([e.it, e.p.soporte, e.p.diam, e.p.separa]); if (!cache.has(k)) cache.set(k, adoPieza(e.p, e.it)); return cache.get(k); }), mw = Math.max(...pzs.map(q => q.w)) + 12, mh = Math.max(...pzs.map(q => q.h)) + (p.verRef && n === 1 ? 0 : 10), nc = Math.max(1, Math.round(Math.sqrt(n * mh / mw)));
  lista.forEach((e, i) => { const q = pzs[i], id = n > 1 ? ' ' + (i + 1) : '', f = Math.floor(i / nc), c = i % nc, sx = n > 1 ? (c - (Math.min(nc, n) - 1) / 2) * mw - q.cx : 0, sy = n > 1 ? -f * mh - q.cy : 0; if (q.corta) cortos.add(e.it.n); ancho = Math.max(ancho, q.w); alto = Math.max(alto, q.h); z0 = q.zCambio;
    objs.push({ clave: (e.it.color || 'base') + '', nombre: (e.nombre ? e.nombre + ': ' : '') + e.it.n + id, capas: q.capas.map(([nm, m, col, de]) => ({ ...LM(nm + id, mesaCopia(m), col), de })), w: q.w, h: q.h, cx: q.cx, cy: q.cy, monta: [MESA_RECTO, [sx, sy, 0]] });
    if (p.verRef && n <= 12) for (const r of adoRef(q, e.que, sx, sy, n === 1 ? 34 : q.modo === 'vertical' || q.modo === 'cruzado' ? 5 : nc === 1 ? 20 : 4)) ref.push(r); });
  const cuenta = os => new Set(os.flatMap(o => o.capas.map(l => l.color))).size; let nCol = cuenta(objs), grupos = [{ nombre: n > 1 ? 'Adornos' : 'Adorno', colores: nCol > 1, objs }]; if (p.porColor) { const m = new Map(); for (const o of objs) { if (!m.has(o.clave)) m.set(o.clave, []); m.get(o.clave).push(o); } grupos = [...m].map(([k, o]) => ({ nombre: 'Adornos ' + (k === 'base' ? '' : k), colores: cuenta(o) > 1, objs: o })); nCol = Math.max(...grupos.map(g => cuenta(g.objs))); }
  const txt = nota + (n > 1 ? ` ${n} piezas; la mayor mide ` : ' Mide ') + `${ancho.toFixed(0)} × ${alto.toFixed(0)} mm. Se imprime tumbado, tal como se ve, y sin soportes.` + (p.impresion === 'una' ? (pzs[0].anillo ? ' Con una sola boquilla son dos cambios:' + mesaCambio(z0, ' el borde').replace(' Con una sola boquilla: cambia', ' cambia') + ` Y otra vez a los ${String(Math.round((z0 + 0.8) * 100) / 100).replace('.', ',')} mm, donde empiezan las letras.` : mesaCambio(z0, p.acabado === 'grabado' ? ' el grabado' : 'n las letras')) : nCol > 4 ? ` Lleva ${nCol} colores: con un AMS de 4 tendrás que quitar alguno.` : '') + (cortos.size ? ` Letra muy pequeña en: ${[...cortos].slice(0, 6).join(', ')}. Sube el largo máximo.` : '') + (raros.length ? ` No reconozco: ${[...new Set(raros)].slice(0, 5).join(', ')}.` : '') + (sobran ? ` Máximo ${ADO_PIEZAS} piezas por descarga: sobran ${sobran}.` : '') + ' Antes de hacer muchos, imprime la «Prueba de agujero».';
  return { ...mesaSalida(grupos, txt), ref, tumbado: true };
}
function gAdorno(p) { mesaCSG(); const { lista, raros } = adoLista(p); return adoMonta(lista.map(it => ({ it, p, que: p.objeto })), p, p.soporte === 'cable' ? 'Se encaja por debajo en el cable; mejor en PETG, que es más flexible.' : p.soporte === 'cuentas' ? 'Cada letra es una cuenta suelta: pásalas por el cordón en orden.' : '', raros); }
function gAdornoKit(p) {
  mesaCSG(); const { lista, raros } = adoLista(p), tipos = [['lapiz', 'Lápiz', p.nLapiz, p.dLapiz, p.mLapiz], ['pajita', 'Pajita', p.nPajita, p.dPajita, p.mPajita], ['cordon', 'Pulsera', p.nCordon, p.dCordon, p.mCordon], ['cable', 'Cable', p.nCable, p.dCable, 'cable']].filter(t => t[2] > 0), enc = [];
  const de = (it, t) => { for (let i = 0; i < t[2]; i++) enc.push({ it, que: t[0], nombre: t[1], p: { ...p, soporte: t[4], diam: t[3], separa: t[4] === 'cuentas' ? p.separa : 'no' } }); }; if (!tipos.length) throw new Error('Pon al menos una pieza en el kit.');
  if (p.agrupa) for (const it of lista) for (const t of tipos) de(it, t); else for (const t of tipos) for (const it of lista) de(it, t);
  return adoMonta(enc, p, `Kit de ${tipos.map(t => t[2] + ' ' + t[1].toLowerCase()).join(', ')} por persona.`, raros);
}
/* solo cuentas separadoras: hasta 4 tipos con su cantidad y color */
function gAdornoCuentas(p) {
  mesaCSG(); const d = p.diam + ADO_AJ[p.ajuste], objs = []; let n = 0; const tipos = [1, 2, 3, 4].filter(i => p['n' + i] > 0); if (!tipos.length) throw new Error('Pon al menos una cuenta.');
  for (const i of tipos) { const q = adoCuenta(p['f' + i], d, p.pared, p.tamC / 100), ms = q.piezas.map(([nm, s]) => [nm, K.solidMesh(s)]); for (let k = 0; k < p['n' + i]; k++) { n++; const c = (n - 1) % 8, f = Math.floor((n - 1) / 8); objs.push({ nombre: 'Cuenta ' + n, capas: ms.map(([nm, m]) => ({ ...LM(nm + ' ' + n, mesaCopia(m), ADO_COL[nm === 'Cuentas' ? p['c' + i] : 'blanco']), de: `${nm} ${i}` })), w: q.L, h: q.W, cx: 0, cy: 0, monta: [MESA_RECTO, [(c - 3.5) * (q.L + 3), -f * (q.W + 3), 0]] }); } }
  return { ...mesaSalida([{ nombre: 'Cuentas', colores: true, objs }], `${n} cuentas con agujero de ${String(p.diam).replace('.', ',')} mm. Sin soportes.`), tumbado: true };
}
/* tira con los tres ajustes, con el agujero en la misma postura que en los adornos */
function gAdornoPrueba(p) {
  mesaCSG(); const f = font('montserrat'), pared = p.pared, dM = p.diam + 0.5, paso = dM + 2 * pared + 5, T = dM + 2 * pared, L = 16, F = frame(3 * paso, L), M = F.rectC(0, 0, 3 * paso - 1, L, 2), k = Object.keys(ADO_AJ), sl = p.cable ? p.diam * 0.78 : 0;
  const sol = K.subtract(K.maskSolid(F, M, 0, T), ...k.map((q, i) => K.keep(adoTubo(p.diam + ADO_AJ[q], L + 10, T / 2, 'y', sl).translate([(i - 1) * paso, 0, 0])))), let3 = or(...['J', 'E', 'H'].map((t, i) => F.text([t], f, fitSize([t], f, 99, 6), (i - 1) * paso, 0)));
  const o = { nombre: 'Prueba', capas: [{ ...LM('Tira', K.solidMesh(sol), ADO_COL.azul), de: 'Tira' }, { ...LM('Letras', mesaMalla(F, let3, T, T + 0.8), ADO_COL.blanco), de: 'Letras' }], w: 3 * paso - 1, h: L, cx: 0, cy: 0, monta: [MESA_RECTO, [0, 0, 0]] };
  return { ...mesaSalida([{ nombre: 'Prueba', colores: true, objs: [o] }], `Prueba con tu ${p.cable ? 'cable' : 'lápiz, pajita o cordón'}: J = justo, E = estándar, H = holgado. Elige en «Ajuste» el que entre bien.`), tumbado: true };
}
/* colorear */
function silueta(F, I) { return fillHoles(F, close(F, dilate(F, I, 0.5), 2)); }
function gColorear(p, o = {}) {
  const v = o.v; const s = imgFit(p.img, p.ancho, p.ancho); const pad = (p.offset || 0) + 10;
  const F = frame((v === '2partes' ? 2 : 1) * (s.w + 2 * pad) + 6, s.h + 2 * pad); const cx = v === '2partes' ? -(s.w / 2 + pad) : 0;
  const I = F.image(p.img, cx, 0, s.w, s.h, { thr: p.umbral }); const O = silueta(F, I); const lw = dilate(F, I, Math.max(0, p.grosorLinea / 2 - 0.3));
  switch (v) {
    case 'hundida-forma': { const S = F.shape(p.forma, 0, 0, s.w + 2 * p.offset, s.h + 2 * p.offset); const cut = and(lw, erode(F, S, 1.5)); return { F, layers: [L('Placa', S, 0, 2, C.crema), L('Placa (superficie)', sub(S, cut), 2, 3.4, C.crema)] }; }
    case 'hundida-offset': { const S = close(F, dilate(F, O, p.offset), 3); const cut = and(lw, erode(F, S, 1.5)); return { F, layers: [L('Placa', S, 0, 2, C.rosa), L('Placa (superficie)', sub(S, cut), 2, 3.4, C.rosa)] }; }
    case '2partes': { const outerR = F.rectC(cx, 0, s.w + 2 * pad - 4, s.h + 2 * pad - 4, 4); const hole = dilate(F, O, 0.3);
      const insL = shift(F, and(lw, O), -2 * cx, 0); const insB = shift(F, O, -2 * cx, 0);
      return { F, layers: [L('Marco: trasera', outerR, 0, 1.4, C.verde), L('Marco', sub(outerR, hole), 1.4, 4, C.verde), L('Pieza: base', insB, 0, 2.2, C.blanco), L('Pieza: líneas', and(insL, insB), 2.2, 3.4, C.negro)] }; }
    default: { const B = dilate(F, O, 1); return { F, layers: [L('Base', B, 0, 2, C.blanco), L('Líneas en relieve', or(and(lw, B), ring(F, B, 1.2)), 2, 3.6, C.blanco)] }; }
  }
}
function gPuzzle(p) {
  const W = p.ancho, H = p.alto; const cw = W / p.cols, ch = H / p.filas; const F = frame((p.bandeja ? 2 : 1) * (W + 10) + 4, H + 10); const cx = p.bandeja ? -(W / 2 + 5) : 0;
  const R = K.rng(p.semilla); const plate = F.rectC(cx, 0, W, H, 3);
  const edge = (c, x0, y0, x1, y1, s) => { const len = Math.hypot(x1 - x0, y1 - y0); c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.scale(len, len);
    c.moveTo(0, 0); c.lineTo(0.4, 0); c.lineTo(0.42, 0.08 * s); const aL = Math.atan2(-0.12 * s, -0.08), aR = Math.atan2(-0.12 * s, 0.08); c.arc(0.5, 0.2 * s, 0.13, aL, aR, s > 0); c.lineTo(0.58, 0); c.lineTo(1, 0); c.restore(); };
  const cuts = F.draw(c => { c.lineWidth = p.corte; c.beginPath();
    for (let i = 1; i < p.cols; i++) for (let j = 0; j < p.filas; j++) { const x = cx - W / 2 + i * cw; edge(c, x, -H / 2 + j * ch, x, -H / 2 + (j + 1) * ch, R() < 0.5 ? 1 : -1); }
    for (let j = 1; j < p.filas; j++) for (let i = 0; i < p.cols; i++) { const y = -H / 2 + j * ch; edge(c, cx - W / 2 + i * cw, y, cx - W / 2 + (i + 1) * cw, y, R() < 0.5 ? 1 : -1); }
    c.lineWidth = p.corte; c.stroke(); });
  const pieces = sub(plate, cuts); const layers = [L('Piezas', pieces, 0, 3, C.azul)];
  if (p.dibujo) { const s = imgFit(p.img, W * 0.9, H * 0.9); layers.push(L('Dibujo', and(IM(F, p, cx, 0, s.w, s.h), erode(F, pieces, 0.6)), 3, 3.8, C.blanco)); }
  if (p.bandeja) { const tr = F.rectC(-cx, 0, W + 0.8 + 6, H + 0.8 + 6, 4); layers.push(L('Bandeja: fondo', tr, 0, 1.4, C.gris), L('Bandeja: borde', sub(tr, F.rectC(-cx, 0, W + 0.8, H + 0.8, 3)), 1.4, 4.4, C.gris)); }
  return { F, layers };
}
function gMultipartes(p) {
  const s = imgFit(p.img, p.ancho, p.ancho); const F = frame(2 * (s.w + 12) + 4, s.h + 12); const cx = -(s.w / 2 + 6);
  const I = dilate(F, F.image(p.img, cx, 0, s.w, s.h, { thr: p.umbral }), 0.4); const O = silueta(F, I); const cells = sub(O, I);
  const pcs = shift(F, erode(F, cells, 0.2), -2 * cx, 0);
  return { F, layers: [L('Bandeja', dilate(F, O, 1), 0, 1.4, C.negro), L('Líneas', or(and(I, O), ring(F, dilate(F, O, 1), 1.2)), 1.4, 4, C.negro), L('Piezas sueltas', pcs, 0, 2.4, C.rosa)], note: 'Cada pieza encaja en su hueco; imprímelas en los colores que quieras.' };
}
/* oficina */
function gPortalapices(p) {
  const W = p.ancho, D = p.fondo; const f = font(p.fuente); const t = lines(p.texto, 'LAURA'); const d = tdim(t, f, W * 0.95);
  const F = frame(W + 8, D + d.h + 22); const yB = -(d.h + 12) / 2; const box = F.shape(p.forma, 0, yB, W, D);
  const yN = yB + D / 2 + 8 + d.h / 2; const T = F.text(t, f, d.s, 0, yN); let dec = F.blank();
  if (p.corazones) { const n = Math.max(2, Math.round(W / 22)); for (let i = 0; i < n; i++) dec = or(dec, F.shape('corazon', -W / 2 + (i + 0.5) * W / n, yN - d.h / 2 - 3, 7, 6.3)); }
  const nb = close(F, dilate(F, or(T, dec), 2), 2);
  return { F, layers: [L('Bote: suelo', box, 0, 2, C.rosa), L('Bote: paredes', ring(F, box, p.pared), 2, p.alto, C.rosa), L('Nombre: base', nb, 0, 3, C.rosa), L('Nombre', or(T, dec), 3, 4.2, C.blanco)], note: 'El nombre se imprime aparte y se pega delante del bote.' };
}
function gMarcapaginas(p, o = {}) {
  const W = p.ancho, H = p.largo; const F = frame(W + 8, H + 8); const S = F.shape('marcapaginas', 0, 0, W, H); const hole = F.disk(0, -H / 2 + 6, 1.8);
  const inner = erode(F, S, 2); const f = font(p.fuente); const t = lines(p.texto, 'Lucía');
  const s = fitSize(t, f, H * 0.62, W * 0.62); const T = and(F.text(t, f, s, 0, H * 0.05, { rot: -Math.PI / 2 }), inner);
  let dec;
  if (o.estilo === 'silueta') { const ss = imgFit(p.img, W * 1.1, H * 0.32); const sil = IMS(F, p, 0, -H / 2 + ss.h / 2, ss.w, ss.h); const body = F.rect(-W / 2, -H / 2 + ss.h * 0.85, W / 2, H / 2, 3);
    const S2 = or(sil, body); const T2 = and(F.text(t, f, fitSize(t, f, H * 0.55, W * 0.62), 0, H * 0.12, { rot: -Math.PI / 2 }), erode(F, body, 2));
    return { F, layers: [L('Base', S2, 0, 1.4, C.negro), L('Relieve', or(ring(F, S2, 1.2), ring(F, erode(F, body, 2.6), 0.8)), 1.4, 2.2, C.oro), L('Nombre', T2, 1.4, 2.4, C.oro)] }; }
  if (o.estilo === 'imagen') { const ss = imgFit(p.img, W * 0.8, H * 0.3); dec = IM(F, p, 0, -H / 2 + 12 + ss.h / 2, ss.w, ss.h); }
  else if (o.estilo === 'elegante') dec = ring(F, erode(F, S, 3), 0.8);
  else dec = F.pattern(o.estilo === 'geometrico' ? 'rombos' : 'floral', p.sep, 0.8, p.semilla || 3);
  dec = sub(and(dec, inner), dilate(F, T, 2), dilate(F, hole, 2));
  return { F, layers: [L('Base', sub(S, hole), 0, 1.4, C.lila), L('Relieve', or(dec, sub(ring(F, S, 1.2), dilate(F, hole, 1))), 1.4, 2.2, C.blanco), L('Nombre', T, 1.4, 2.4, C.blanco)] };
}
function gTarjeta(p) {
  const W = 85, H = 55; const F = frame(W + 6, H + 6); const S = F.rectC(0, 0, W, H, 3); const f = font(p.fuente), f2 = font('montserrat');
  const q = p.qr ? 30 : 0; const tw = W - 10 - (q ? q + 4 : 0); const xl = -W / 2 + 5 + tw / 2;
  const s1 = fitSize(lines(p.nombre, 'Nombre'), f, tw, 11); let T = F.text(lines(p.nombre, 'Nombre'), f, s1, xl, -H / 2 + 12, { align: 'left' });
  if (p.cargo) T = or(T, F.text([p.cargo], f2, Math.min(4, fitSize([p.cargo], f2, tw, 4.5)), xl, -H / 2 + 21, { align: 'left' }));
  const info = lines(p.datos, ''); if (p.datos) T = or(T, F.text(info, f2, Math.min(3.4, fitSize(info, f2, tw, 20, 1.5)), xl, H / 2 - 13, { align: 'left', lh: 1.5 }));
  if (q) T = or(T, F.qr(p.url || 'https://', W / 2 - 5 - q / 2, 0, q));
  const layers = [L('Tarjeta', S, 0, 1.2, C.lila), L('Texto', and(T, erode(F, S, 1)), 1.2, 1.8, C.blanco)];
  if (p.textura && p.textura !== 'no') layers.splice(1, 0, L('Textura', sub(and(F.pattern(p.textura, 1.6, 0.5, 2), erode(F, S, 1.4)), dilate(F, T, 1.2)), 1.2, 1.5, C.lila));
  return { F, layers };
}
function gSoporteTarjetas(p) {
  const W = 95, D = 32; const F = frame(W + 6, D + 6); const B = F.rectC(0, 0, W, D, 3); const f = font(p.fuente);
  const back = F.rect(-W / 2, -D / 2, W / 2, -D / 2 + 3.2, 1), lip = F.rect(-W / 2, D / 2 - 9, W / 2, D / 2, 1);
  const s = fitSize(lines(p.texto, '@marca'), f, W - 10, 6); const T = and(F.text(lines(p.texto, '@marca'), f, s, 0, D / 2 - 4.5), erode(F, lip, 0.8));
  return { F, layers: [L('Base', B, 0, 3, C.lila), L('Respaldo', back, 3, 26, C.lila), L('Frente', lip, 3, 9, C.lila), L('Texto', T, 9, 10, C.blanco)] };
}
function gOrganizador(p) {
  let outer, cells;
  if (p.tipo === 'hex') { const r = p.celda / Math.sqrt(3); const rows = p.filas, cols = p.cols; const W = cols * p.celda + p.celda / 2 + 6, H = rows * 1.5 * r + r + 6; const F = frame(W, H);
    const cs = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cs.push([-W / 2 + 3 + p.celda / 2 + i * p.celda + (j % 2 ? p.celda / 2 : 0), -H / 2 + 3 + r + j * 1.5 * r]);
    outer = F.draw(c => { for (const [x, y] of cs) { c.beginPath(); const pts = K.regPoly(6, (p.celda + p.pared) / Math.sqrt(3) + 0.05, Math.PI / 6, x, y); c.moveTo(...pts[0]); pts.forEach(q => c.lineTo(...q)); c.closePath(); c.fill(); } });
    cells = F.draw(c => { for (const [x, y] of cs) { c.beginPath(); const pts = K.regPoly(6, (p.celda - p.pared) / Math.sqrt(3), Math.PI / 6, x, y); c.moveTo(...pts[0]); pts.forEach(q => c.lineTo(...q)); c.closePath(); c.fill(); } });
    return { F, layers: [L('Suelo', outer, 0, p.suelo, C.verde), L('Paredes', sub(outer, cells), p.suelo, p.alto, C.verde)] }; }
  const W = p.cols * p.celda + p.pared, H = p.filas * p.celda + p.pared; const F = frame(W, H); outer = F.rectC(0, 0, W, H, 3); cells = F.blank();
  for (let j = 0; j < p.filas; j++) for (let i = 0; i < p.cols; i++) cells = or(cells, F.rectC(-W / 2 + p.pared / 2 + (i + 0.5) * p.celda, -H / 2 + p.pared / 2 + (j + 0.5) * p.celda, p.celda - p.pared, p.celda - p.pared, 1.5));
  return { F, layers: [L('Suelo', outer, 0, p.suelo, C.marron), L('Paredes', sub(outer, cells), p.suelo, p.alto, C.marron)] };
}


/* cierre de rosca para la bolsita de malla (Manifold): boquilla partida en dos mitades, tapón con aro para colgar y pinza en U.
   La boquilla va con su eje en +y desde y=0; mitad delantera en z>=0 y trasera girada 180° (se imprime y se le da la vuelta). */
const ROSCA = { R: 6.5, e: 0.7, rb: 3.3, L: 9, paso: 3 };
function cierreRosca(eMalla, holg) {
  const MF = K.mf(), k = K.keep, { R, e, rb, L, paso } = ROSCA, segs = 48;
  /* rosca: círculo descentrado extruido con giro → hélice de un filete (sin voladizos de más de 45°) */
  const helice = (r, h) => k(k(k(k(MF.CrossSection.circle(r, segs)).translate([e, 0])).extrude(h, Math.ceil(h / 0.12), 360 * h / paso)));
  const cuello = k(helice(R - e, L).subtract(k(MF.Manifold.cylinder(L + 2, rb, rb, segs)).translate([0, 0, -1])));
  const ejeY = k(cuello.rotate([-90, 0, 0]));
  const caja = (z0) => k(k(MF.Manifold.cube([60, 60, 30])).translate([-30, -30, z0]));
  const delantera = k(ejeY.intersect(caja(0))), trasera = k(k(ejeY.intersect(caja(-30))).rotate([0, 180, 0]));
  /* tapón: se imprime boca abajo; rosca interior con holgura; aro arriba para la cinta */
  const Rc = R + holg + 1.8, top = 1.6, Hc = L - 1.5 + top;
  let tapon = k(k(MF.Manifold.cylinder(Hc, Rc, Rc, segs)).subtract(k(helice(R - e + holg, Hc - top)).translate([0, 0, -0.01])));
  const aro = k(k(k(MF.Manifold.cylinder(2.4, 3.6, 3.6, 40)).subtract(k(MF.Manifold.cylinder(3, 1.7, 1.7, 32)).translate([0, 0, -0.3]))).rotate([90, 0, 0]));
  tapon = k(tapon.add(k(k(aro.translate([0, 1.2, 0])).translate([0, 0, Hc + 2.4]))));
  /* pinza en U: sujeta los dos bordes juntos (hueco = 2 grosores de malla + 0,15) */
  const g = 2 * eMalla + 0.15, w = 1.6, la = 7, an = 5;
  const pinza = k(k(MF.Manifold.cube([la + w, g + 2 * w, an])).subtract(k(MF.Manifold.cube([la + 1, g, an + 2])).translate([w, w, -1])));
  return { delantera, trasera, tapon, pinza, R, L, rb };
}

/* remache a presión para cerrar la bolsita: pin con cabeza + tapita en cúpula con agujero ciego (ajuste a presión) */
const REM = { rc: 3.2, rs: 1.2, hc: 1.2 };
function remache(eMalla, holg) {
  /* perfiles de revolución (r, z): una sola pieza limpia cada uno */
  const MF = K.mf(), k = K.keep, { rc, rs, hc } = REM; const Lp = 2 * eMalla + 2.2, hd = rc * 0.6, hh = rs + holg;
  const rev = pts => k(k(new MF.CrossSection([pts])).revolve(48));
  const pin = rev([[0, 0], [rc, 0], [rc, hc], [rs, hc], [rs, hc + Lp - 0.5], [rs * 0.7, hc + Lp], [0, hc + Lp]]);
  const domo = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; domo.push([rc * Math.cos(a), hc + hd * Math.sin(a)]); }
  domo[domo.length - 1][0] = 0;
  const tapa = rev([[hh, 0], [rc, 0], ...domo, [0, 2.4], [hh, 2.4]]);
  return { pin, tapa };
}

/* clip de cierre tipo pinza de pelo: el puente va metido en las ranuras de las dos mallas, las patas bajan una por cada cara
   hasta pasar el borde y allí la pata de delante engancha la de detrás. Se cierra apretando con el alicate (el gancho salta y hace clic)
   y se abre empujando el gancho hacia fuera. Se imprime ya cerrado, tumbado (alto = ancho de la pinza), con 0,3 mm de holgura en el gancho. */
function clipCierre(eMalla, L = 9) {
  const MF = K.mf(), k = K.keep; const w = 1.0, g = 2 * eMalla + 0.2, an = 5;
  const r = (x0, y0, x1, y1) => k(k(MF.CrossSection.square([x1 - x0, y1 - y0])).translate([x0, y0]));
  const hb = -w - 0.9;
  const una = k(new MF.CrossSection([[[L + 0.41, -w - 0.3], [L - 0.4, -w - 0.3], [L + 0.41, hb]]]));
  const cs = k(MF.CrossSection.union([r(-1.2, -w, 0.01, g + w), r(0, -w, L, 0), r(0, g, L + 1.2, g + w), r(L + 0.4, hb, L + 1.2, g + 0.01), una]));
  return k(cs.extrude(an));
}

/* imagen en color → capas por color (k-medias). Fondo = transparente, o el color que domina el borde de la imagen.
   Devuelve { all, capas: [{ m, hex }] } ordenadas de la más clara a la más oscura. */
function capasColor(F, img, cx, cy, iw, ih, nCol, fusion = false) {
  const d = F.rgba(img, cx, cy, iw, ih), { w, h } = F, n = w * h;
  /* rectángulo de la imagen, 2 píxeles hacia dentro para no leer el borde suavizado */
  const x0 = Math.max(1, Math.ceil((cx - iw / 2) * F.res + w / 2) + 2), x1 = Math.min(w - 2, Math.floor((cx + iw / 2) * F.res + w / 2) - 2), y0 = Math.max(1, Math.ceil((cy - ih / 2) * F.res + h / 2) + 2), y1 = Math.min(h - 2, Math.floor((cy + ih / 2) * F.res + h / 2) - 2);
  const dentro = new Uint8Array(n); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = j * w + i; if (d[q * 4 + 3] >= 100) dentro[q] = 1; }
  /* fondo opaco: el color más repetido en el contorno del rectángulo de la imagen */
  const cnt = new Map(); const borde = (i, j) => { const q = (j * w + i) * 4; if (d[q + 3] < 100) return; const key = (d[q] >> 4) << 8 | (d[q + 1] >> 4) << 4 | d[q + 2] >> 4; cnt.set(key, (cnt.get(key) || 0) + 1); };
  for (let i = x0; i <= x1; i++) { borde(i, y0); borde(i, y1); } for (let j = y0; j <= y1; j++) { borde(x0, j); borde(x1, j); }
  let bg = null, best = 0, fondo = null; for (const [k2, v] of cnt) if (v > best) { best = v; bg = k2; }
  const per = 2 * (x1 - x0 + y1 - y0); if (bg !== null && best > per * 0.35) { const br = ((bg >> 8) << 4) + 8, bgG = (((bg >> 4) & 15) << 4) + 8, bb = ((bg & 15) << 4) + 8; fondo = [br, bgG, bb];
    for (let q = 0; q < n; q++) if (dentro[q]) { const k3 = q * 4; if (Math.abs(d[k3] - br) + Math.abs(d[k3 + 1] - bgG) + Math.abs(d[k3 + 2] - bb) < 60) dentro[q] = 0; } }
  /* k-medias en RGB sobre una muestra */
  const idx = []; for (let q = 0; q < n; q++) if (dentro[q]) idx.push(q); if (!idx.length) return { all: F.blank(), capas: [] };
  const paso = Math.max(1, Math.floor(idx.length / 15000)), mu = []; const px = q => [d[q * 4], d[q * 4 + 1], d[q * 4 + 2]];
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  mu.push(px(idx[Math.floor(idx.length / 2)]));
  while (mu.length < nCol) { let far = null, fd = -1; for (let t = 0; t < idx.length; t += paso) { const c = px(idx[t]); let m = Infinity; for (const u of mu) m = Math.min(m, dist(c, u)); if (m > fd) { fd = m; far = c; } } if (fd < 900) break; mu.push(far); }
  for (let it = 0; it < 12; it++) { const sum = mu.map(() => [0, 0, 0, 0]);
    for (let t = 0; t < idx.length; t += paso) { const c = px(idx[t]); let b = 0, bd = Infinity; mu.forEach((u, k4) => { const dd = dist(c, u); if (dd < bd) { bd = dd; b = k4; } }); const s2 = sum[b]; s2[0] += c[0]; s2[1] += c[1]; s2[2] += c[2]; s2[3]++; }
    sum.forEach((s2, k4) => { if (s2[3]) mu[k4] = [s2[0] / s2[3], s2[1] / s2[3], s2[2] / s2[3]]; });
    /* "todos los colores": nCol es un máximo; se quitan los colores casi iguales a otro y los residuales (bordes suavizados, < 1,5 % de la imagen) */
    /* "todos los colores": nCol es un máximo. Se quitan los colores casi iguales a otro, los minúsculos (< 0,2 %) y las mezclas
       de borde suavizado (un color poco presente que cae entre otros dos, o entre uno y el fondo); el negro de los detalles se queda */
    if (fusion && (it === 5 || it === 9)) { const tot = sum.reduce((a, s2) => a + s2[3], 0) || 1; const sh = sum.map(s2 => s2[3] / tot); const vivo = sh.map(v => v >= 0.002);
      for (let a = 0; a < mu.length; a++) for (let b = a + 1; b < mu.length; b++) if (vivo[a] && vivo[b] && dist(mu[a], mu[b]) < 1600) vivo[sh[a] >= sh[b] ? b : a] = false;
      const ext = mu.map((u, k4) => vivo[k4] ? u : null); if (fondo) ext.push(fondo);
      const entre = (c, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2; if (l2 < 1) return false; const t = ((c[0] - a[0]) * ab[0] + (c[1] - a[1]) * ab[1] + (c[2] - a[2]) * ab[2]) / l2; if (t < 0.15 || t > 0.85) return false; return dist(c, [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]]) < 900; };
      mu.forEach((u, k4) => { if (!vivo[k4] || sh[k4] >= 0.04) return; for (let a = 0; a < ext.length; a++) for (let b = a + 1; b < ext.length; b++) if (a !== k4 && b !== k4 && ext[a] && ext[b] && (a >= mu.length || sh[a] > sh[k4]) && (b >= mu.length || sh[b] > sh[k4]) && entre(u, ext[a], ext[b])) vivo[k4] = false; });
      if (vivo.some(v => v)) { const m2 = mu.filter((_, k4) => vivo[k4]); mu.length = 0; mu.push(...m2); } } }
  const ms = mu.map(() => new Uint8Array(n));
  for (const q of idx) { const c = px(q); let b = 0, bd = Infinity; mu.forEach((u, k4) => { const dd = dist(c, u); if (dd < bd) { bd = dd; b = k4; } }); ms[b][q] = 1; }
  const hex = u => '#' + u.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const capas = ms.map((m, k4) => { for (let i = 0; i < w; i++) { m[i] = 0; m[(h - 1) * w + i] = 0; } for (let j = 0; j < h; j++) { m[j * w] = 0; m[j * w + w - 1] = 0; } return { m, hex: hex(mu[k4]), lum: 0.299 * mu[k4][0] + 0.587 * mu[k4][1] + 0.114 * mu[k4][2] }; }).filter(c => K.count(c.m)).sort((a, b) => b.lum - a.lum);
  const all = F.blank(); for (const c of capas) for (let q = 0; q < n; q++) if (c.m[q]) all[q] = 1;
  return { all, capas };
}

/* ---- imágenes en color en cualquier modelo ----
   IM() sustituye a F.image(): si la imagen tiene colores, devuelve toda la figura (sin el fondo) y apunta sus colores;
   al terminar el modelo, la capa de arriba que lleva la imagen se reparte en una pieza por color (colorear()).
   Si la imagen es en blanco y negro o grises, todo sigue como antes (umbral). */
const IMGC = { on: false, n: 8, regs: [], cache: new Map() };
function IMK(F, p, cx, cy, w, h, reg = true) {
  if (!IMGC.on || !p.img) return null; const key = [F.w, F.h, cx, cy, w, h].map(v => Math.round(v * 100)).join(',');
  let c = IMGC.cache.get(key);
  if (c === undefined) { c = capasColor(F, p.img, cx, cy, w, h, IMGC.n, true);
    const crom = c.capas.some(q => { const v = [1, 3, 5].map(i => parseInt(q.hex.substr(i, 2), 16)); return Math.max(...v) - Math.min(...v) > 45; });
    if (!crom || !c.capas.length) c = null; IMGC.cache.set(key, c); }
  if (c && reg && !IMGC.regs.includes(c)) { c.F = F; IMGC.regs.push(c); }
  return c;
}
const IM = (F, p, cx, cy, w, h) => { const c = IMK(F, p, cx, cy, w, h); return c ? c.all : F.image(p.img, cx, cy, w, h, { thr: p.umbral }); };
const IMS = (F, p, cx, cy, w, h) => { const c = IMK(F, p, cx, cy, w, h, false); return c ? c.all : F.image(p.img, cx, cy, w, h, { thr: p.umbral }); };   /* solo silueta */
function colorear(r) {
  for (const c of IMGC.regs) { if (!r || !r.layers || r.F !== c.F) continue; const F = c.F, nAll = K.count(c.all); if (!nAll) continue;
    let best = -1, bz = -1, bi = 0;
    r.layers.forEach((Lr, i) => { if (!Lr.mask || Lr.mesh || !(Lr.z0 > 0)) return; const inter = K.count(and(Lr.mask, c.all)); if (inter < nAll * 0.3) return;
      if (Lr.z1 > bz + 1e-6 || (Math.abs(Lr.z1 - bz) < 1e-6 && inter > bi)) { best = i; bz = Lr.z1; bi = inter; } });
    if (best < 0) continue; const Lr = r.layers[best];
    /* cada color dentro de la capa; los trocitos sueltos (< 1 mm²) pasan al color vecino */
    const lim = Math.max(4, Math.round(F.res * F.res)); const ms = c.capas.map(q => { const m = and(q.m, Lr.mask); let k = F.blank(); for (const cc of K.components(F, m, lim)) k = or(k, cc); return k; });
    let resto = and(Lr.mask, c.all); for (const m of ms) resto = sub(resto, m);
    for (let t = 0; t < 8 && K.count(resto); t++) ms.forEach((m, i) => { const g = and(dilate(F, m, 1.01 / F.res), resto); if (K.count(g)) { ms[i] = or(m, g); resto = sub(resto, g); } });
    const nuevas = []; const fuera = sub(Lr.mask, sub(c.all, resto)); if (K.count(fuera)) nuevas.push({ ...Lr, mask: fuera });
    ms.forEach((m, i) => { if (K.count(m)) nuevas.push({ ...Lr, name: Lr.name + ': color ' + (i + 1), mask: m, color: c.capas[i].hex }); });
    r.layers.splice(best, 1, ...nuevas);
  }
  return r;
}
const SOLO_SILUETA = new Set(['rec-silueta-propia', 'pet-forma', 'mp-silueta', 'cuenco']);
const SIN_COLOR = /gResina|gCort|gSello|gColorear|gMultipartes|gRodillo|gEyector|gLito/;

/* termoformado: molde macho (cúpula + diseño) y hembra en espejo con holgura para la lámina */
function gTermo(p) {
  /* con diseño de imagen, la forma puede ser la silueta de la propia imagen (más un margen) */
  const sigue = p.diseno === 'imagen' && p.formaImg !== false && p.imgD, mg = p.margenImg ?? 3;
  /* con la forma de la silueta, el tamaño del dibujo agranda la imagen y la figura con ella */
  const si = sigue ? imgFit(p.imgD, p.tam * (p.tamDiseno ?? 100) / 100, p.tam * (p.tamDiseno ?? 100) / 100) : null;
  const W = sigue ? si.w + 2 * mg : p.tam, Hs = sigue ? si.h + 2 * mg : (p.forma === 'cuadrado' || p.forma === 'circulo' || p.forma === 'flor') ? W : W * (p.forma === 'ovalo' ? 0.7 : 1);
  const enColor = p.diseno === 'imagen' && p.colorImg === 'color' && p.imgD;
  const imgM = (G, cx, cy, iw, ih) => enColor ? capasColor(G, p.imgD, cx, cy, iw, ih, p.nColores || 4).all : G.image(p.imgD, cx, cy, iw, ih, { thr: p.umbral });
  const silueta = (G) => { const im = imgM(G, 0, 0, si.w, si.h); return { im, S: dilate(G, K.fillHoles(G, close(G, im, 1.5)), mg) }; };
  const t = p.eva, H = p.alto, R = Math.max(1, p.redondeo), E = (p.estilo || 'liso') === 'liso' ? 0 : p.relieveD, sign = p.estilo === 'hundido' ? -1 : 1;
  /* molde "plano" (como el vídeo): hembra = bandeja con escalón para el borde de la malla; macho = placa con la silueta */
  const plano = (p.molde || 'plano') === 'plano', cierre = p.cierre || 'rosca';
  const remaches = p.malla && p.trasera !== 'no' && cierre === 'remaches';
  /* los remaches y la ranura del clip tienen que caer en la pestaña plana (no en la curva): pestaña más ancha */
  const conClip = p.malla && p.trasera !== 'no' && cierre === 'rosca';
  const pestana = remaches ? Math.max(p.pestana ?? 2, 7) : (p.pestana ?? 2);   /* la ranura del clip va en una orejita propia, no ensancha todo el borde */
  const escalon = pestana + 1, paredH = 4, padP = plano ? escalon + paredH : 0, guias = p.guias && !plano;
  const F = frame(W + 2 * t + 4 + 2 * padP, Hs + 2 * t + 4 + 2 * padP, { margin: guias ? 13 : 5, maxPx: Math.min(340, K.QUALITY.maxPx), res: Math.min(4, K.QUALITY.res) });
  let S;
  if (sigue) S = silueta(F).S;
  else S = F.shape(p.forma, 0, 0, W, Hs);
  /* tamaño del dibujo: escala el hueco que ocupa dentro de la forma (100 % = como antes); lo que se salga se recorta por el borde */
  const kD = (p.tamDiseno ?? 100) / 100, escF = f => [f[0] * kD, f[1] * kD, f[2], f[3]];
  const fit = escF(FIT[p.forma] || [.6, .45]); let D = F.blank();
  if (sigue) D = silueta(F).im;
  else if (p.diseno === 'texto') { const f = font(p.fuente); const tx = lines(p.texto, 'Feliz Navidad'); const s = fitSize(tx, f, W * fit[0], Hs * fit[1] * 1.3, 1.05); D = F.text(tx, f, s, W * (fit[2] || 0), Hs * (fit[3] || 0), { lh: 1.05 }); }
  else if (p.diseno === 'imagen') { const s = imgFit(p.imgD, W * fit[0], Hs * fit[1] * 1.4); D = imgM(F, W * (fit[2] || 0), Hs * (fit[3] || 0), s.w, s.h); }
  else if (p.diseno === 'copo') D = K.snowflake(F, W * (fit[2] || 0), Hs * (fit[3] || 0), Math.min(W * fit[0], Hs * fit[1] * 1.4) * 0.5, 1.8, p.semilla);
  else if (p.diseno === 'patron') D = F.pattern(p.patron, p.sep * kD, 1.4 * Math.sqrt(kD), p.semilla);
  D = and(D, erode(F, S, R * 0.6 + 1));
  const n = F.n, res = F.res, w = F.w, h = F.h;
  const tray = p.perfil === 'bandeja'; const run = H / Math.tan((p.angulo || 70) * Math.PI / 180);
  const dome = (Sx, Rr, extra = 0) => { const Dd = K.edt(F, K.inv(F, Sx)); const o = new Float32Array(n); for (let i = 0; i < n; i++) if (Sx[i]) { const dd = Math.sqrt(Dd[i]) / res;
    if (tray) { const r0 = Math.min(1.5, run * 0.5); const x = dd - extra; let hh; if (x <= 0) hh = 0; else if (x < run) hh = H * x / run; else hh = H; if (x > run - r0 && x < run + r0) { const q = (x - (run - r0)) / (2 * r0); hh = H * ((run - r0) / run) + (H * r0 / run) * (2 * q - q * q); } o[i] = Math.min(H, hh); }
    else { const u = Math.min(1, dd / Rr); o[i] = H * Math.sqrt(1 - (1 - u) * (1 - u)); } } return o; };
  const emb = (M) => { const Dd = K.edt(F, K.inv(F, M)); const o = new Float32Array(n); for (let i = 0; i < n; i++) if (M[i]) o[i] = E * Math.min(1, Math.sqrt(Dd[i]) / res / 0.45); return o; };
  const base = p.base; const hm = dome(S, R), em = emb(D);
  /* tela que sobra al cubrir el borde: lo que mide la curva (o la pared) menos lo que ocupa en plano, más una pestaña plana */
  const ang = (p.angulo || 70) * Math.PI / 180, ea = Math.max(1, Math.min(R, Math.min(W, Hs) / 2));
  const curva = tray ? H / Math.sin(ang) - H / Math.tan(ang) : Math.PI / 4 * (3 * (ea + H) - Math.sqrt((3 * ea + H) * (ea + 3 * H))) - ea;
  const extra = Math.max(1, curva) + pestana;
  /* boquilla de rosca: en lo alto de la figura, en el borde de la malla */
  const rosca = p.malla && p.trasera !== 'no' && cierre === 'rosca' && K.hasCSG();
  const bS = bbox(F, S), cuelloXY = rosca ? [bS.cx, extreme(F, dilate(F, S, extra), 'top', bS.cx - 1, bS.cx + 1)[1]] : [0, 0];
  const male = new Float32Array(n); for (let i = 0; i < n; i++) male[i] = base + Math.max(0, hm[i] + sign * em[i]);
  let pins = null; const pinH = t + 3;
  if (guias) { pins = F.blank(); const px = F.W / 2 - 6.5, py = F.H / 2 - 6.5; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pins = or(pins, F.disk(sx * px, sy * py, 3)); for (let i = 0; i < n; i++) if (pins[i]) male[i] = base + pinH; }
  const parts = []; const step = 1 / res; const off = F.W / 2 + 4;
  const mesh = (arr, dx) => { const m = K.heightMesh(arr, w, h, step); for (let k = 0; k < m.pos.length; k += 3) m.pos[k] += dx; K.fixOrientation(m); return m; };
  const two = p.piezas === 'ambas';
  const off2 = plano ? F.W / 2 + 2 : off;
  parts.push(LM('Molde macho', plano ? K.translateMesh(K.maskHeightMesh(F, S, k => male[k] - base + Math.max(1, p.grosorMacho ?? 2), 0) /* placa del macho con su propio grosor (ajustable) */, two ? -off2 : 0, 0) : mesh(male, two ? -off : 0), C.azul));
  if (two) {
    const St = dilate(F, S, t); const ht = tray ? dome(St, R + t, t * 0.4) : dome(St, R + t); const Dt = sign > 0 ? dilate(F, D, t * 0.5) : erode(F, D, Math.min(t * 0.5, 0.4)); const et = emb(Dt);
    const Hb = Math.max(base + H + E + 3, pinH + 4); const fem = new Float32Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const src = j * w + (w - 1 - i); const depth = St[src] ? Math.max(0, ht[src] + sign * et[src]) : 0; fem[j * w + i] = Math.max(1.2, Hb - depth); }
    if (pins) { const ph = dilate(F, pins, 0.35); for (let i = 0; i < n; i++) if (ph[i]) fem[i] = Math.max(1.2, Hb - pinH - 0.6); }
    /* canal en la hembra para que no aplaste la boquilla al prensar la malla (en espejo, como la hembra) */
    if (rosca) { /* más ancho que la base maciza de la boquilla (R + 1,5 por lado) con holgura, y más hondo, para que entre sin forzar */
      const hc = ROSCA.R + 1.5 + (p.holgCanal ?? 1.5); const c = F.rect(-cuelloXY[0] - hc, cuelloXY[1] - ROSCA.L - 30, -cuelloXY[0] + hc, cuelloXY[1] + 6, 1.5);
      for (let i = 0; i < n; i++) if (c[i]) fem[i] = Math.max(1.2, Math.min(fem[i], Hb - ROSCA.R - 2)); }
    if (plano) { /* escalón del grosor de la malla donde apoya su borde plano, y pared alrededor siguiendo la forma */
      const esc = K.mirrorTo(F, sub(dilate(F, St, escalon), St), 0, 0), fuera = K.mirrorTo(F, dilate(F, St, escalon + paredH), 0, 0);
      for (let i = 0; i < n; i++) if (esc[i]) fem[i] = Math.max(1.2, Math.min(fem[i], Hb - (p.malla ? p.eMalla : t)));
      parts.push(LM('Molde hembra (en espejo)', K.translateMesh(K.maskHeightMesh(F, fuera, k => fem[k], 0), off2, 0), C.rosa)); }
    else parts.push(LM('Molde hembra (en espejo)', mesh(fem, off), C.rosa));
  }
  if (p.malla) {
    const G = frame(W + 2 * extra + 6, Hs + 2 * extra + 6 + (conClip ? 16 : 0), { margin: 4, maxPx: Math.min(900, K.QUALITY.maxPx), res: Math.min(4, K.QUALITY.res) });
    const sg = sigue ? silueta(G) : null;
    let S2 = sigue ? sg.S : G.shape(p.forma, 0, 0, W, Hs); let flat = K.close(G, dilate(G, S2, extra), Math.min(3, extra));
    let D2 = G.blank(); const ff = escF(FIT[p.forma] || [.6, .45]);
    let capas = null;
    if (sigue && enColor) { const cc = capasColor(G, p.imgD, 0, 0, si.w, si.h, p.nColores || 4); capas = cc.capas; D2 = cc.all; }
    else if (sigue) D2 = dilate(G, sg.im, 0.3);
    else if (p.diseno === 'texto') { const f = font(p.fuente); const tx = lines(p.texto, 'Feliz Navidad'); const sz = fitSize(tx, f, W * ff[0], Hs * ff[1] * 1.3, 1.05); D2 = G.text(tx, f, sz, W * (ff[2] || 0), Hs * (ff[3] || 0), { lh: 1.05, bold: 0.5 }); }
    else if (p.diseno === 'imagen') { const sz = imgFit(p.imgD, W * ff[0], Hs * ff[1] * 1.4); if (enColor) { const cc = capasColor(G, p.imgD, W * (ff[2] || 0), Hs * (ff[3] || 0), sz.w, sz.h, p.nColores || 4); capas = cc.capas; D2 = cc.all; } else D2 = dilate(G, G.image(p.imgD, W * (ff[2] || 0), Hs * (ff[3] || 0), sz.w, sz.h, { thr: p.umbral }), 0.3); }
    else if (p.diseno === 'copo') D2 = K.snowflake(G, W * (ff[2] || 0), Hs * (ff[3] || 0), Math.min(W * ff[0], Hs * ff[1] * 1.4) * 0.5, 2.2, p.semilla);
    D2 = and(D2, erode(G, flat, p.bordeMalla + 1));
    /* dibujo más robusto: engorda solo las líneas finas hasta el grosor mínimo y quita trocitos sueltos (se rompían al despegarlo de la cama) */
    if (capas) { /* en color: cada zona se queda con su color; los trocitos sueltos de cada color se quitan (vuelven a ser malla) */
      const lim = Math.round(3 * G.res * G.res), ok = erode(G, flat, p.bordeMalla + 1); D2 = G.blank();
      capas = capas.map(c => { let m = and(c.m, ok), keep = G.blank(); for (const cc of K.components(G, m, lim)) keep = or(keep, cc); D2 = or(D2, keep); return { m: keep, hex: c.hex }; }).filter(c => K.count(c.m)); }
    else if (K.count(D2)) { const rr = (p.minDiseno ?? 1.4) / 2; const fino = sub(D2, K.open(G, D2, rr)); D2 = and(or(D2, dilate(G, fino, rr * 0.8)), erode(G, flat, p.bordeMalla + 1));
      let lim = G.blank(); for (const c of K.components(G, D2, Math.round(4 * G.res * G.res))) lim = or(lim, c); D2 = lim; }
    const lat = G.pattern(p.rejilla, p.paso, p.hilo, 1); const rim = ring(G, flat, p.bordeMalla);
    let solid = rim;
    let pegC = null;
    if (p.anilla) { const fb = bbox(G, flat); const km = Math.max(-1, Math.min(1, (+p.movColgar || 0) / 100)) * 0.85;   /* mover la pestaña por el borde de arriba */
      const e = km ? extreme(G, flat, 'top', fb.cx + km * fb.bw / 2 - 1, fb.cx + km * fb.bw / 2 + 1) : extreme(G, flat, 'top', fb.cx + fb.bw * 0.12, fb.cx + fb.bw * 0.32); const peg = G.rectC(e[0], e[1] - 2, 5, 9, 1.5); pegC = e; const pegHole = G.disk(e[0], e[1] - 4, 1.3); solid = or(solid, sub(peg, pegHole)); flat = or(flat, sub(peg, pegHole)); }
    /* remaches: pastillas macizas con agujero repartidas por la pestaña plana (no arriba, donde va el colgador) */
    let agujeros = G.blank(); const ptsR = [];
    if (remaches) { const mid = erode(G, flat, pestana / 2); const fb = bbox(G, mid);
      const dentro = (x, y) => { const i = Math.floor(x * G.res + G.w / 2), j = Math.floor(y * G.res + G.h / 2); return i >= 0 && j >= 0 && i < G.w && j < G.h && mid[j * G.w + i]; };
      let per = 0; const rg = ring(G, mid, 1); for (let i = 0; i < G.n; i++) per += rg[i]; per /= G.res * G.res;
      const nR = Math.max(4, Math.min(12, Math.round(per / 40))); const Rmax = Math.hypot(fb.bw, fb.bh);
      for (let k2 = 0; k2 < nR; k2++) { const a = -Math.PI / 2 + (k2 + 0.5) * 2 * Math.PI / nR; let last = null;
        for (let r = 0; r < Rmax; r += 0.25) { const x = fb.cx + r * Math.cos(a), y = fb.cy + r * Math.sin(a); if (dentro(x, y)) last = [x, y]; }
        if (last && !(pegC && Math.hypot(last[0] - pegC[0], last[1] - pegC[1]) < 9)) ptsR.push(last); }
      for (const q of ptsR) { solid = or(solid, G.disk(q[0], q[1], REM.rc + 0.2)); agujeros = or(agujeros, G.disk(q[0], q[1], REM.rs + 0.25)); }
      solid = and(sub(solid, agujeros), flat); }
    const dsg = p.disenoMalla === 'macizo' ? D2 : or(and(lat, D2), ring(G, D2, 0.6));
    const body = sub(or(and(lat, flat), solid), D2, agujeros); const two2 = p.trasera !== 'no'; const dy = -(F.H / 2 + G.H / 2 + 2), dxF = two2 ? -(G.W / 2 + 2) : 0, dxB = G.W / 2 + 2;
    let pins = G.blank();
    if (two2 && cierre === 'pivotes') { const mid = erode(G, flat, p.bordeMalla / 2); const fb = bbox(G, mid); const pts = [extreme(G, mid, 'left'), extreme(G, mid, 'right'), extreme(G, mid, 'bottom'), extreme(G, mid, 'top', fb.x0, fb.cx - fb.bw * 0.1)];
      for (const q of pts) pins = or(pins, G.disk(q[0], q[1], 0.85)); }
    /* boca de la boquilla: paso abierto en el borde para meter las chuches */
    let boca = G.blank(); const nx = cuelloXY[0], ny = extreme(G, flat, 'top', cuelloXY[0] - 1, cuelloXY[0] + 1)[1];
    /* base maciza alrededor del pie de la boquilla (la boquilla se mete 3 mm en ella) y paso abierto para las chuches */
    let base = G.blank(); const fondoBase = Math.max(5.5, p.bordeMalla + 3);
    if (rosca) { base = G.rect(nx - ROSCA.R - 1.5, ny - 0.5, nx + ROSCA.R + 1.5, ny + fondoBase, 1.5); boca = G.rect(nx - ROSCA.rb, ny - 2, nx + ROSCA.rb, ny + fondoBase + 1, 0.5); }
    /* boquilla de rosca: cada mitad se funde con su malla para que salgan en una sola pieza (no se separan al imprimir ni al mover) */
    let bq = null;
    if (rosca) {
      const cr = cierreRosca(p.eMalla, p.holgRosca ?? 0.35); const y0 = -ny - 3;   /* coordenadas de malla: y hacia arriba; 3 mm metida en la base */
      const yc = dy - G.H / 2 - 14;
      bq = { del: K.solidMesh(K.keep(cr.delantera.translate([nx + dxF, y0 + dy, 0]))), tras: K.solidMesh(K.keep(cr.trasera.translate([-nx + dxB, y0 + dy, 0]))),
        tapon: K.solidMesh(K.keep(cr.tapon.translate([-12, yc, 0]))), pinzas: K.solidMesh(K.keep(cr.pinza.translate([4, yc - 5, 0]))) };
    }
    const conBoquilla = (nombre, malla, b) => { const u = b && K.unionMeshes([malla, b]); if (u) return [LM(nombre + ' (con boquilla)', u, p.colorMalla || C.rojo)];
      return b ? [LM(nombre, malla, p.colorMalla || C.rojo), LM('Boquilla de ' + nombre.toLowerCase(), b, p.colorMalla || C.rojo)] : [LM(nombre, malla, p.colorMalla || C.rojo)]; };
    /* el dibujo se apoya en una capa fina del color de la malla (la primera capa) que lo une a ella por toda su superficie;
       antes solo tocaba la malla por los lados y se soltaba al despegarlo de la cama. Se ve por arriba, donde el texto se lee al derecho */
    /* cierre de abajo (con la rosca): en las dos mallas, una zona maciza en el borde con una ranura en el mismo sitio;
       el clip atraviesa las dos ranuras y se engancha (como en el vídeo) */
    let oreja = G.blank(), agOreja = G.blank(), clip = false, dClip = 5;
    if (rosca && two2) { const fb = bbox(G, flat); const [xb, yb] = extreme(G, flat, 'bottom', fb.cx - 1.5, fb.cx + 1.5);
      /* orejita redonda que sale del borde de abajo con la ranura dentro: así el resto de la malla no necesita pestaña ancha */
      const yo = yb + 1.5; dClip = 0; agOreja = G.rect(xb - 3.1, yo - 1, xb + 3.1, yo + 1, 0.3);
      oreja = or(G.disk(xb, yo, 5.5), and(G.rect(xb - 5.5, yb - 5, xb + 5.5, yo, 1.5), dilate(G, flat, 0.3))); clip = true; }
    /* el dibujo no se mete en la base de la boquilla, su paso ni la orejita del clip (con dibujos grandes se pisaban y la malla salía abierta) */
    const zona = dilate(G, or(base, boca, oreja), 0.8), bodyX = K.count(and(D2, zona)) ? sub(or(and(lat, flat), solid), sub(D2, zona), agujeros) : body;
    const dMask = sub(dsg, solid, zona), ancla = K.count(D2) && !p.dbg ? Math.min(0.24, p.eMalla / 3) : 0;
    /* red de seguridad: si una malla sale con aristas sueltas (pasa con algunas alineaciones de píxeles), se repasa la máscara y se rehace */
    const mmOk = (mask, z0, z1, dx, dyy) => { let m = mask, me = null;
      for (let t = 0; t < 3; t++) { me = mm(G, m, z0, z1, dx, dyy); if (!K.hasCSG() || K.checkMesh(me).ok) return me; m = t === 0 ? close(G, m, 0.25) : K.open(G, m, 0.25); }
      return me; };
    let mallaF = mmOk(sub(or(bodyX, K.count(and(D2, zona)) ? and(zona, flat) : G.blank(), base, oreja), boca, agOreja), 0, p.eMalla, dxF, dy);
    if (ancla) { const capa = mm(G, dMask, 0, ancla, dxF, dy); const u = K.unionMeshes([mallaF, capa]); mallaF = u || K.mergeMeshes([mallaF, capa]); }
    parts.push(...conBoquilla('Malla delantera', mallaF, bq && bq.del));
    if (capas) capas.forEach((c, i) => { const m = and(c.m, dMask); if (K.count(m)) parts.push(LM('Malla delantera: color ' + (i + 1), mm(G, m, ancla, p.eMalla, dxF, dy), c.hex)); });
    else if (K.count(D2)) parts.push(LM('Malla delantera: diseño', mm(G, dMask, ancla, p.eMalla, dxF, dy), C.blanco));
    if (two2) { if (K.count(pins)) parts.push(LM('Pivotes de cierre', mm(G, pins, p.eMalla, p.eMalla + 2, dxF, dy), p.colorMalla || C.rojo));
      /* la trasera es la misma figura en espejo: se voltea la malla 3D (exacto), no la máscara (el volteo de píxeles dejaba aristas sueltas) */
      const backU = sub(or(and(lat, flat), solid, base, oreja), boca, agujeros, agOreja, dilate(G, pins, 0.2));
      const mB = mmOk(backU, 0, p.eMalla, 0, 0); for (let q = 0; q < mB.pos.length; q += 3) mB.pos[q] = -mB.pos[q]; K.fixOrientation(mB);
      const back = K.translateMesh(mB, dxB, dy);
      parts.push(...conBoquilla('Malla trasera (en espejo)', back, bq && bq.tras)); }
    if (clip) { const yc = dy - G.H / 2 - 14; parts.push(LM('Pinza de cierre', K.solidMesh(K.keep(clipCierre(p.eMalla, 9).translate([6, yc, 0]))), C.rosa)); }
    if (remaches && ptsR.length && K.hasCSG()) { const rm = remache(p.eMalla, p.holgRem ?? 0.1); const yc = dy - G.H / 2 - 6, sep = 2 * REM.rc + 3, x0 = -(ptsR.length - 1) * sep / 2;
      const fila = (s3, y) => K.union(ptsR.map((_, i) => K.keep(s3.translate([x0 + i * sep, y, 0]))));
      parts.push(LM('Remaches: pines', K.solidMesh(fila(rm.pin, yc)), C.negro), LM('Remaches: tapitas', K.solidMesh(fila(rm.tapa, yc - sep)), C.negro)); }
    if (bq) {
      parts.push(LM('Tapón de rosca', bq.tapon, C.blanco));
    }
  }
  return { layers: parts, note: (p.malla ? 'Imprime las mallas en plano. Calienta cada una (pistola de calor o agua muy caliente) y presiónala entre el macho y la hembra; la trasera sale en espejo, así que se pone en el molde dada la vuelta. ' + (remaches ? 'Junta las dos mallas por la pestaña haciendo coincidir los agujeros, mete las chuches, pasa un pin por cada agujero y presiona su tapita hasta que quede firme (si entra floja o no entra, cambia el ajuste del remache). Imprime los remaches a 0,12–0,16 mm. ' : rosca ? 'Junta las dos mallas por el borde: las medias boquillas forman una boquilla con rosca; mete las chuches por ella, enrosca el tapón arriba (su aro sirve para colgarlo con una cinta) y abajo mete el puente de la pinza por las dos ranuras, con una pata por cada cara, y apriétala con un alicate hasta que el gancho haga clic por debajo del borde; para abrirla, empuja el gancho hacia fuera. Imprime tapón y pinza a 0,16 mm. ' : p.malla && p.trasera !== 'no' && p.cierre !== 'no' ? 'Después une las dos por el borde encajando los pivotes. ' : '') : '') + 'Calienta la lámina (EVA o goma) y présala entre el macho y la hembra dada la vuelta. El grosor de lámina ajusta la holgura.' + (guias ? ' Recorta la lámina para que no tape los cuatro pivotes de las esquinas.' : '') };
}


/* ===================== modelos con geometría curva ===================== */
function sampler(F, m, blur = true) {
  const { w, h, res } = F; const f = new Float32Array(w * h);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; f[k] = blur ? (4 * m[k] + 2 * (m[k - 1] + m[k + 1] + m[k - w] + m[k + w]) + m[k - w - 1] + m[k - w + 1] + m[k + w - 1] + m[k + w + 1]) / 16 : m[k]; }
  return (x, y) => { const fx = x * res + w / 2 - 0.5, fy = y * res + h / 2 - 0.5; const i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0; const a = fx - i, b = fy - j; const k = j * w + i; return f[k] * (1 - a) * (1 - b) + f[k + 1] * a * (1 - b) + f[k + w] * (1 - a) * b + f[k + w + 1] * a * b; };
}
/* rodillo de textura */
function gRodillo(p) {
  const R = p.diametro / 2, Lr = p.largo, C0 = 2 * Math.PI * R, band = 6;
  const F = frame(C0, Lr, { margin: 1, maxPx: 1000, res: 4 });
  let D;
  if (p.diseno === 'texto') { const f = font(p.fuente); const t = lines(p.texto, 'Hecho a mano'); const s = fitSize(t, f, C0 * 0.85, (Lr - 2 * band) * 0.8); D = F.text(t, f, s, 0, 0, { mirror: true }); }
  else if (p.diseno === 'dibujo' || p.diseno === 'imagen' && p.cubrir === 'repetir' && (p.desfase || p.alterna || +p.giroT || +p.sepT)) {
    const Hz = Lr - 2 * band, q = p.diseno === 'dibujo' ? { modo: 'dibujo', dib: p.dib, linea: p.grosorLinea, tam: p.tamImg } : { modo: 'imagen', img: p.img, umbral: p.umbral, tam: p.tamImg }, P = cortPerfil(q, { extra: 1, suelto: true }), A = P.F, m = p.diseno === 'imagen' ? (() => { const s = imgFit(p.img, p.tamImg, p.tamImg); return A.image(p.img, 0, 0, s.w, s.h, { thr: p.umbral }); })() : p.relleno ? sub(P.S, dilate(A, P.D, 0.1)) : or(P.D, ring(A, P.S, +p.grosorLinea || 1.2)), b = { cx: 0, cy: 0, bw: bbox(A, P.S).bw, bh: bbox(A, P.S).bh }, g = (+p.giroT || 0) * Math.PI / 180, bw = Math.abs(b.bw * Math.cos(g)) + Math.abs(b.bh * Math.sin(g)), bh = Math.abs(b.bw * Math.sin(g)) + Math.abs(b.bh * Math.cos(g)), sp = +p.sepT || 0;
    let n = Math.max(1, Math.floor(C0 / (bw + sp))); if (p.alterna && n % 2) n = Math.max(2, n - 1); const tw = C0 / n, nf = Math.max(1, Math.floor((Hz + sp) / (bh + sp))), th = Hz / nf; D = F.blank();
    for (let j = 0; j < nf; j++) for (let i = 0; i < n; i++) { const x = -C0 / 2 + tw * (i + 0.5) + (p.desfase && j % 2 ? tw / 2 : 0), y = -Hz / 2 + th * (j + 0.5), e = !(p.alterna && (i + j) % 2); for (const d of [0, -C0, C0]) if (Math.abs(x + d) < C0 / 2 + bw) D = or(D, cortPega(F, A, m, x + d, y, e ? -g : g, b, e)); }
  } else if (p.diseno === 'imagen') {
    const Hz = Lr - 2 * band, ar = (p.img.height || 1) / (p.img.width || 1);
    if (p.cubrir === 'repetir') {
      /* número entero de copias en la vuelta para que no quede costura; en vertical, las filas que quepan */
      const n = Math.max(1, Math.round(C0 / p.tamImg)), tw = C0 / n, th = tw * ar; const tiles = [];
      const rows = Math.ceil(Hz / th / 2) + 1; for (let j = -rows; j <= rows; j++) for (let i = 0; i < n; i++) tiles.push([-C0 / 2 + tw * (i + 0.5), j * th, tw, th]);
      D = F.image(p.img, 0, 0, 0, 0, { thr: p.umbral, mirror: true, tiles });
    } else if (p.cubrir === 'estirar') D = F.image(p.img, 0, 0, C0, Hz, { thr: p.umbral, mirror: true });
    else { const ss = imgFit(p.img, C0 * 0.85, Hz * 0.85); D = F.image(p.img, 0, 0, ss.w, ss.h, { thr: p.umbral, mirror: true }); }
  }
  else D = F.pattern(p.patron, p.sep, p.grosorLinea, p.semilla);
  D = and(D, F.rect(-C0, -Lr / 2 + band, C0, Lr / 2 - band));
  const smp = sampler(F, D); const sign = p.estilo === 'hundido' ? -1 : 1; const Rb = sign > 0 ? R : R + p.relieve;
  const z0 = 0; const segs = Math.min(900, Math.round(C0 * 4)), nz = Math.min(800, Math.round(Lr * 4));
  const m = K.tube((a, z) => Rb + sign * p.relieve * smp(a / (2 * Math.PI) * C0 - C0 / 2, z - Lr / 2), () => p.eje / 2 + 0.15, z0, Lr, segs, nz, 0, 0);
  const layers = [LM('Rodillo', m, C.lila)];
  if (p.guias) { for (const [i, x] of [[0, Rb + p.masa + 8], [1, -(Rb + p.masa + 8)]]) { const g = K.newMesh(); K.lathe([[Rb + 0.25, 0], [Rb + 0.25 + p.masa + 1.6, 0], [Rb + 0.25 + p.masa + 1.6, band - 1], [Rb + 0.25, band - 1]], x * 1.2 + (i ? -R : R), 0, 128, g); layers.push(LM('Guía de grosor ' + (i + 1), g, C.gris)); } }
  return { layers, note: 'Imprime el rodillo de pie. Pasa una varilla o un lápiz de ' + p.eje + ' mm por el centro como eje.' + (p.guias ? ' Las guías se meten en los extremos lisos y fijan el grosor de la masa en ' + p.masa + ' mm.' : '') };
}
/* cortador con eyector (émbolo) */
function gEyector(p) {
  const S0 = p.tam, wl = p.pared, H = p.alto, off = S0 + 2 * wl + 10;
  const F = frame(2 * off + S0 + 30, S0 + 2 * wl + 6, { maxPx: 1100 });
  const shape = (cx) => { let S = F.shape(p.forma, cx, 0, S0, p.forma === 'ovalo' ? S0 * 0.72 : S0); if (p.redondeo > 0) S = K.open(F, S, p.redondeo); return S; };
  const S = shape(-off), outer = dilate(F, S, wl);
  const layers = [L('Cortador: tapa', sub(outer, F.disk(-off, 0, 3.3)), 0, 2, C.rosa), L('Cortador: pared', sub(outer, S), 2, H, C.rosa)];
  const Pl = erode(F, shape(0), p.holgura); const hole = F.disk(0, 0, 2.95);
  let Dm = F.blank(); const fit = FIT[p.forma] || [.6, .5];
  if (p.diseno === 'texto') { const f = font(p.fuente); const t = lines(p.texto, 'M'); const s = fitSize(t, f, S0 * fit[0], S0 * fit[1] * 1.2); Dm = F.text(t, f, s, 0, 0, { mirror: true }); }
  else if (p.diseno === 'imagen') { const ss = imgFit(p.img, S0 * 0.62, S0 * 0.62); Dm = F.image(p.img, 0, 0, ss.w, ss.h, { thr: p.umbral, mirror: true }); }
  Dm = and(Dm, erode(F, Pl, 1.5));
  layers.push(L('Émbolo: base', sub(Pl, hole), 0, 1.6, C.lila));
  if (p.cara === 'cupula') {
    const sd = K.signedDist(F, Pl); const bb = bbox(F, Pl); const Rr = Math.min(bb.bw, bb.bh) / 2; const T0 = 1.6 + 1.2 + p.hondo;
    const mesh = K.maskHeightMesh(F, Pl, k => { const din = Math.max(0, -sd[k]); const u = Math.min(1, din / (Rr * 0.85)); return T0 - p.hondo * Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u))) + (Dm[k] ? p.relieve : 0); }, 1.6);
    layers.push(LM('Émbolo: cara cóncava', mesh, C.lila));
  } else layers.push(L('Émbolo', Pl, 1.6, 3, C.lila), L('Émbolo: relieve (espejo)', Dm, 3, 3 + p.relieve, C.lila));
  const len = H + 4; const rod = K.newMesh(); K.lathe([[0, 0], [2.8, 0], [2.8, len], [7, len], [7, len + 5], [0, len + 5]], off, 0, 48, rod); layers.push(LM('Varilla (pegar al émbolo)', rod, C.gris));
  return { F, layers, note: 'Mete la varilla por el agujero de la tapa del cortador y pégala al émbolo. Corta, empuja la varilla y la pieza sale con el dibujo marcado.' };
}
/* rosa 3D */
function gRosa3D(p) {
  const D = p.diametro, H = p.alto, n = p.capas, m0 = p.petalos, t = p.grosorP; const petals = K.newMesh();
  for (let k = 0; k < n; k++) { const fr = n > 1 ? k / (n - 1) : 0; const cnt = m0 + k; const hk = H * (1 - 0.3 * fr); const lean = (4 + p.apertura * fr) * Math.PI / 180; const rb = Math.max(D * 0.05, (D * 0.46 - hk * Math.sin(lean) - 0.06 * hk) * fr + D * 0.05 * (1 - fr)); const span = 2 * Math.PI / cnt * 1.35; const rot = k * 0.93;
    for (let j = 0; j < cnt; j++) { const tc = rot + j * 2 * Math.PI / cnt;
      const S = (u, v) => { const th = tc + u * span / 2 * (0.72 + 0.28 * v); const z = 1.6 + v * hk * Math.cos(lean) * (1 - 0.2 * u * u * v); const rho = rb + v * hk * Math.sin(lean) + 0.06 * hk * Math.pow(v, 3) * fr + 0.05 * hk * (1 - u * u) * Math.sin(Math.PI * v); return [rho * Math.cos(th), rho * Math.sin(th), z]; };
      const N = (u, v) => { const th = tc + u * span / 2 * (0.72 + 0.28 * v); return [Math.cos(th), Math.sin(th), 0]; };
      K.shell(S, N, t, 10, 12, petals); } }
  const bud = K.newMesh(); const r0 = D * 0.07; K.lathe([[0, 0.5], [r0, 0.5], [r0 * 1.15, H * 0.4], [r0 * 0.7, H * 0.72], [0, H * 0.8]], 0, 0, 48, bud);
  const F = frame(D + 6, D + 6, { margin: 4 }); const Rb = D * 0.4; let base = F.disk(0, 0, Rb); const layers = [];
  if (p.base === 'coletero') base = sub(base, F.rectC(-Rb * 0.55, 0, 3, Rb * 0.9, 1), F.rectC(Rb * 0.55, 0, 3, Rb * 0.9, 1));
  layers.push(L('Base', base, 0, 2, C.verde));
  return { F, layers: [...layers, LM('Pétalos', petals, C.rosa), LM('Botón central', bud, C.rosa)], note: p.base === 'coletero' ? 'Pasa la goma del coletero por las dos ranuras de la base.' : '' };
}
/* mini micrófono */
function gMicro(p) {
  const Rh = p.dCabeza / 2, Rt = p.dMango / 2, Rb = Rt * 0.78, L0 = p.largo, rs = 4, dep = 8; const arc = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; arc.push([Rh * Math.cos(a), Rh * Math.sin(a)]); }
  const top = K.newMesh(); K.lathe([[0, 0], ...arc.slice(0, -1), [0, Rh]], -2 * Rh - 6, 0, 96, top);
  const bot = K.newMesh(); K.lathe([[rs, 0], ...arc.slice(0, -1), [0, Rh], [0, dep], [rs, dep]], 0, 0, 96, bot);
  const handle = K.newMesh(); K.lathe([[0, 0], [Rb, 0], [Rb, 2], [Rt, L0], [rs - 0.15, L0], [rs - 0.15, L0 + dep - 0.6], [0, L0 + dep - 0.6]], 2 * Rh + 6, 0, 96, handle);
  const layers = [LM('Cabeza (mitad superior)', top, C.gris), LM('Cabeza (mitad inferior)', bot, C.gris), LM('Mango', handle, C.negro)];
  let F = null;
  if (p.nombre) { const Rc = Rt + 9; F = frame(2 * Rc + 4, 2 * Rc + 4, { margin: 3 }); const ringM = sub(F.disk(0, 0, Rc), F.disk(0, 0, Rt - 0.4)); const f = font(p.fuente);
    const T = and(F.arcText(p.nombre, f, 5.5, 0, 0, Rt + 3.2, false), ringM); layers.push(LM('Collarín', mm(F, ringM, 0, 3, 0, -2 * Rh - 10), C.rosa), LM('Nombre', mm(F, T, 3, 3.8, 0, -2 * Rh - 10), C.blanco)); }
  return { layers, note: 'La cabeza son dos medias esferas (imprímelas con la cara plana abajo y pégalas). El mango encaja en la mitad inferior; el collarín con el nombre sube por el mango hasta que ajusta.' };
}
/* contador de rascar */
function gRascar(p) {
  let vals = p.modo === 'numeros' ? [...Array(p.cantidad)].map((_, i) => String(i + 1)) : String(p.valores || '').split(/[\n,;]+/).map(v => v.trim()).filter(Boolean);
  if (!vals.length) vals = ['1']; const cols = Math.min(p.cols, vals.length), rows = Math.ceil(vals.length / cols), c = p.celda, m = 6;
  const f = font(p.fuente); const tH = p.titulo ? c * 1.6 : 0; const W = cols * c + 2 * m, H = rows * c + 2 * m + (tH ? tH + 4 : 0) + 6;
  const F = frame(W, H); const plate = F.rectC(0, 0, W, H, 4); const y0 = -H / 2 + m + 6 + (tH ? tH + 4 : 0); const x0 = -cols * c / 2;
  const holes = or(F.disk(-W / 2 + 6, -H / 2 + 6, 2), F.disk(W / 2 - 6, -H / 2 + 6, 2));
  const grid = F.draw(cx => { cx.lineWidth = 0.9; cx.strokeRect(x0, y0, cols * c, rows * c); cx.beginPath(); for (let i = 1; i < cols; i++) { cx.moveTo(x0 + i * c, y0); cx.lineTo(x0 + i * c, y0 + rows * c); } for (let j = 1; j < rows; j++) { cx.moveTo(x0, y0 + j * c); cx.lineTo(x0 + cols * c, y0 + j * c); } cx.stroke(); });
  const nums = F.draw(cx => { cx.textAlign = 'center'; cx.textBaseline = 'middle'; vals.forEach((v, i) => { const col = i % cols, row = i / cols | 0; let sz = c * 0.5; cx.font = `700 ${sz}px "Montserrat", sans-serif`; const wv = cx.measureText(v).width; if (wv > c * 0.8) { sz *= c * 0.8 / wv; cx.font = `700 ${sz}px "Montserrat", sans-serif`; } cx.fillText(v, x0 + (col + 0.5) * c, y0 + (row + 0.5) * c + sz * 0.05); }); });
  const layers = [L('Placa', sub(plate, holes), 0, 2, C.blanco), L('Cuadrícula', sub(or(grid, ring(F, plate, 1.4)), holes), 2, 2.8, C.marron), L('Valores', nums, 2, 2.5, C.marron)];
  if (tH) { const s = fitSize(lines(p.titulo, ''), f, W - 2 * m - 10, tH); layers.push(L('Título', F.text(lines(p.titulo, ''), f, s, 0, -H / 2 + m + 6 + tH / 2), 2, 3, C.marron)); }
  return { F, layers, note: 'Tapa cada casilla con pegatina o pintura de rascar; cuando ahorres esa cantidad, rasca.' };
}
/* trofeo */
function gTrofeo(p) {
  const W = p.ancho, Hf = p.alto; const f = font(p.fuente); const t = lines(p.texto, '100K'); const dt = tdim(t, f, W * 0.8); const ih = Hf - dt.h - 4; const ss = imgFit(p.img, W, ih);
  const baseW = W + 30, baseD = 34; const F = frame(baseW + 4, Hf + baseD + 30); const yTop = -(Hf + baseD + 22) / 2;
  const det = IM(F, p, 0, yTop + ss.h / 2, ss.w, ss.h); const sil = fillHoles(F, close(F, det, 2));
  const T = F.text(t, f, dt.s, 0, yTop + ih + 4 + dt.h / 2); const sb = bbox(F, sil); const bridge = sb ? F.rect(-Math.min(6, ss.w / 4), sb.y1 - Math.min(8, ss.h / 3), Math.min(6, ss.w / 4), yTop + ih + 4 + dt.h * 0.5, 1) : F.blank(); const bodyM = close(F, dilate(F, or(sil, T, bridge), 1.6), 3); const yb = yTop + Hf + 2; const tabW = Math.min(W * 0.5, 50);
  const fig = or(bodyM, F.rect(-tabW / 2, extreme(F, bodyM, 'bottom', -2, 2)[1] - 3, tabW / 2, yb + 7, 0.5));
  const y1 = yb + 12; const big = F.rectC(0, y1 + baseD / 2, baseW, baseD, 3), small = F.rectC(0, y1 + baseD / 2 - 3, baseW - 14, baseD - 12, 2); const slot = F.rectC(0, y1 + baseD / 2 - 7, tabW + 0.6, 4.4);
  const layers = [L('Figura', fig, 0, 4, C.oro), L('Figura: detalles', or(and(sub(det, ring(F, sil, 0.1)), erode(F, sil, 0.8)), T), 4, 5, C.negro), L('Peana', big, 0, 6, C.negro), L('Peana: escalón', sub(small, slot), 6, 14, C.negro)];
  if (p.subtitulo) { const s2 = fitSize([p.subtitulo], font('montserrat'), baseW - 24, 5); layers.push(L('Texto de la peana', and(F.text([p.subtitulo], font('montserrat'), s2, 0, y1 + baseD / 2 + 3), small), 14, 14.8, C.oro)); }
  return { F, layers, note: 'La figura se imprime tumbada y se encaja de pie en la ranura de la peana.' };
}
/* cuenco a partir de forma o imagen */
function gCuenco(p) {
  const S0 = p.tam, A = p.abertura; const F = frame(S0 + 2 * A + 6, S0 + 2 * A + 6, { maxPx: 520, res: 4 });
  let S; if (p.modo === 'imagen') { const ss = imgFit(p.img, S0, S0); S = fillHoles(F, close(F, IMS(F, p, 0, 0, ss.w, ss.h), 3)); S = K.open(F, S, 1); } else S = F.shape(p.forma, 0, 0, S0, S0);
  const sd = K.signedDist(F, S); const slabs = []; const dz = 0.8;
  slabs.push(mm(F, K.level(sd, -1e9, 0), 0, p.suelo));
  for (let z = p.suelo; z < p.alto - 1e-6; z += dz) { const z1 = Math.min(p.alto, z + dz); const r = A * Math.pow((z1) / p.alto, 1.5); const rg = K.level(sd, r - p.pared, r); if (K.count(rg)) slabs.push(mm(F, rg, z, z1)); }
  const rim = K.level(sd, A - p.pared - 1, A + 0.6); slabs.push(mm(F, rim, p.alto, p.alto + 1.2));
  return { layers: [LM('Cuenco', K.mergeMeshes(slabs), C.celeste)], note: 'Imprime sin soportes; las paredes se abren poco a poco.' };
}
/* exhibidor de uñas */
function handPath(c, W, H, cy) {
  const pw = W * 0.62, ph = H * 0.42; const pb = cy + H / 2; c.beginPath(); K.roundRect(c, -pw / 2, pb - ph, pw, ph, pw * 0.22); c.fill();
  const fing = [[-0.36, 0.78, 0.17], [-0.12, 0.92, 0.18], [0.12, 0.88, 0.18], [0.34, 0.72, 0.16]]; const tips = [];
  for (const [fx, fl, fw] of fing) { const x = fx * W, L0 = fl * H * 0.62, w = fw * W; const yb = pb - ph + w * 0.6; c.beginPath(); K.roundRect(c, x - w / 2, yb - L0, w, L0 + 2, w / 2); c.fill(); tips.push([x, yb - L0 + w * 0.75, w]); }
  c.save(); c.translate(-pw / 2 + 2, pb - ph * 0.45); c.rotate(-0.85); const tw = 0.18 * W, tl = H * 0.36; c.beginPath(); K.roundRect(c, -tw / 2, -tl, tw, tl, tw / 2); c.fill(); c.restore();
  { const a = -0.85, ox = -pw / 2 + 2, oy = pb - ph * 0.45, L1 = tl - tw * 0.75; tips.push([ox + L1 * Math.sin(a), oy - L1 * Math.cos(a), tw]); }
  return tips;
}
function gExhibidor(p) {
  const W = p.ancho, H = p.alto; const tabW = Math.min(W * 0.4, 50); const F = frame(W + 10, H + (p.peana ? 34 : 8)); const cy = p.peana ? -13 : 0;
  let plate, pads = F.blank(); let textZone;
  if (p.forma === 'mano') { let tips = []; plate = F.draw(c => { tips = handPath(c, W, H, cy); }); tips.forEach(([x, y, w]) => { pads = or(pads, F.draw(c => { c.beginPath(); c.ellipse(x, y, w * 0.34, w * 0.5, 0, 0, Math.PI * 2); c.fill(); })); }); textZone = [0, cy + H / 2 - H * 0.2, W * 0.5, H * 0.18]; }
  else { plate = F.rectC(0, cy, W, H, 5); const n = p.cols, r = p.filas; const tH = H * 0.16; const cw = (W - 12) / n, ch = (H - 12 - tH) / r;
    for (let j = 0; j < r; j++) for (let i = 0; i < n; i++) { const x = -W / 2 + 6 + (i + 0.5) * cw, y = cy - H / 2 + 6 + tH + (j + 0.5) * ch; pads = or(pads, F.draw(c => { c.beginPath(); c.ellipse(x, y, Math.min(cw, ch * 0.7) * 0.32, Math.min(ch, cw * 1.4) * 0.38, 0, 0, Math.PI * 2); c.fill(); })); }
    textZone = [0, cy - H / 2 + 6 + tH / 2, W - 16, tH]; }
  let T = F.blank(); if (p.texto) { const f = font(p.fuente); const s = fitSize(lines(p.texto, ''), f, textZone[2], textZone[3]); T = and(F.text(lines(p.texto, ''), f, s, textZone[0], textZone[1]), erode(F, plate, 1.5)); }
  const layers = [L('Placa', plate, 0, 3, C.rosa), L('Apoyos para uñas', and(pads, erode(F, plate, 0.8)), 3, 4.2, C.blanco), L('Texto', T, 3, 4, C.blanco)];
  if (p.peana) { const yb = extreme(F, plate, 'bottom')[1]; const tab = tabMask(F, 0, yb - 1, tabW); layers[0].mask = or(layers[0].mask, tab); layers.push(...standParts(F, tabW, 3, 0, yb + 8)); }
  return { F, layers, note: 'Pega las uñas de muestra en los apoyos con masilla adhesiva.' };
}
/* caja de pañuelos estriada (para rollo de papel) */
function gPanuelos(p) {
  const Ri = p.dInt / 2, R = Ri + p.pared, dep = p.estria, n = p.estrias, tol = p.holgura; const Rl = R + dep;
  const body = K.newMesh(); K.tube((a, z) => R + dep * (0.5 + 0.5 * Math.cos(n * a)), () => Ri, 0, p.alto, n * 8, 2, -Rl - 5, 0, body); K.lathe([[0, 0], [Ri + 0.2, 0], [Ri + 0.2, 2], [0, 2]], -Rl - 5, 0, 128, body);
  const layers = [LM('Cuerpo estriado', body, C.lila)]; const rh = p.dHueco / 2;
  const F = frame(2 * Rl + 2, 2 * Rl + 2, { margin: 3 }); const D = sub(F.disk(0, 0, Rl), F.disk(0, 0, rh)); const cx = Rl + 5;
  if (p.nombre) { const f = font(p.fuente); const T0 = and(F.arcText(p.nombre, f, Math.min(9, (Rl - rh) * 0.35), 0, 0, rh + (Rl - rh) * 0.45, false), D); const T = mirrorTo(F, T0, 0, 0);
    layers.push(LM('Tapa: cara superior', mm(F, sub(D, T), 0, 0.6, cx), C.lila), LM('Nombre incrustado', mm(F, T, 0, 0.6, cx), C.blanco), LM('Tapa', mm(F, D, 0.6, 2.4, cx), C.lila)); }
  else layers.push(LM('Tapa', mm(F, D, 0, 2.4, cx), C.lila));
  const lip = K.newMesh(); K.lathe([[Ri - tol - 1.6, 2.4], [Ri - tol, 2.4], [Ri - tol, 10], [Ri - tol - 1.6, 10]], cx, 0, 128, lip); layers.push(LM('Tapa: encaje', lip, C.lila));
  return { layers, note: 'El rollo va dentro y el papel sale por el agujero de la tapa (quítale el cartón del centro).' };
}
/* carrete de filamento mini con NFC */
function gCarrete(p) {
  const R = p.diametro / 2, wd = p.ancho; const F = frame(2 * R + 16, 2 * R + 16); const Dk = F.disk(0, 0, R);
  const h = holeTab(F, Dk, 'arriba', 4.5); const fl = h.base; const pocket = F.disk(0, 0, p.dNfc / 2 + 0.3);
  const spokes = F.draw(c => { for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3 + Math.PI / 6; c.beginPath(); c.ellipse(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78, R * 0.1, R * 0.1, 0, 0, Math.PI * 2); c.fill(); } });
  const fl2 = p.dNfc / 2 + 0.3 < R * 0.62 ? sub(fl, spokes) : fl; const z1 = 2, z2 = z1 + wd;
  const fil = F.disk(0, 0, R - 2.2); const grooves = F.draw(c => { c.lineWidth = 0.35; for (let r = R * 0.45; r < R - 2.2; r += 1.0) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); } });
  const layers = [L('Brida inferior', fl2, 0, z1, C.negro), L('Filamento', fil, z1, z2, p.colorFil || C.rojo), L('Brida superior', fl2, z2, z2 + 0.8, C.negro), L('Brida (hueco NFC: pausa)', sub(fl2, pocket), z2 + 0.8, z2 + 0.8 + p.eNfc, C.negro), L('Brida (tapa)', fl2, z2 + 0.8 + p.eNfc, z2 + 2.2 + p.eNfc, C.negro)];
  if (p.nombre) { const f = font(p.fuente); const T = and(F.arcText(p.nombre, f, R * 0.22, 0, 0, R * 0.68, true), erode(F, fl2, 1)); layers.push(L('Nombre', T, z2 + 2.2 + p.eNfc, z2 + 2.8 + p.eNfc, C.blanco)); }
  return { F, layers, note: 'Pausa al empezar la capa "Brida (tapa)" para meter la etiqueta NFC.' };
}


/* ===================== ampliación: abrelatas, rattan, llavero de imagen, rosa con nombre… ===================== */
/* cabeza decorativa reutilizable: devuelve { base, capas:[{name,mask,dz,color}] } centrada en (0,cy) */
function cabeza(F, p, cy, size) {
  const f = font(p.fuente); const capas = []; let sil, agujero = null;
  switch (p.cabeza) {
    case 'imagen': { const s = imgFit(p.img, size, size); const cI = IMK(F, p, 0, cy, s.w, s.h); const I = cI ? cI.all : F.image(p.img, 0, cy, s.w, s.h, { thr: p.umbral }); sil = fillHoles(F, close(F, I, 1.5));
      if (cI) { capas.push({ name: 'Imagen', mask: sil, dz: 1, color: p.color2 || C.rosa }, { name: 'Imagen', mask: and(I, erode(F, sil, 0.3)), dz: 1.6, color: C.negro }); break; }
      const Lu = F.lum(p.img, 0, cy, s.w, s.h); const dark = new Uint8Array(F.n); for (let i = 0; i < F.n; i++) if (sil[i] && Lu[i] >= 0 && Lu[i] < 0.35) dark[i] = 1;
      capas.push({ name: 'Imagen', mask: sil, dz: 1, color: p.color2 || C.rosa }); if (K.count(and(dark, erode(F, sil, 0.6)))) capas.push({ name: 'Detalles', mask: and(dilate(F, dark, 0.2), erode(F, sil, 0.6)), dz: 1.6, color: C.negro }); break; }
    case 'texto': { const t = lines(p.texto, '@tumarca'); const s = fitSize(t, f, size * 0.86, size * 0.42); const T = F.text(t, f, s, 0, cy); const bb = bbox(F, T);
      sil = F.rectC(0, cy, (bb ? bb.bw : size) + 8, Math.max(size * 0.42, (bb ? bb.bh : 10) + 7), 4); capas.push({ name: 'Figura', mask: sil, dz: 0.6, color: p.color2 || C.blanco }, { name: 'Texto', mask: T, dz: 1.2, color: p.color3 || C.rosa }); break; }
    case 'flor': { sil = F.shape('flor', 0, cy, size, size); capas.push({ name: 'Pétalos', mask: sub(sil, F.disk(0, cy, size * 0.2)), dz: 0.6, color: p.color2 || C.lila }, { name: 'Centro', mask: F.disk(0, cy, size * 0.18), dz: 1.2, color: C.oro });
      const pet = F.draw(c => { c.lineWidth = 0.7; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; c.beginPath(); c.moveTo(Math.cos(a) * size * 0.22, cy + Math.sin(a) * size * 0.22); c.lineTo(Math.cos(a) * size * 0.46, cy + Math.sin(a) * size * 0.46); c.stroke(); } });
      capas[0].mask = sub(capas[0].mask, pet); break; }
    case 'lazo_rosa': { const z = cinta(F, cy, size); sil = z.sil; agujero = z.agujero; capas.push({ name: 'Lazo', mask: z.lazo, dz: 0.8, color: p.color2 || C.rosa }); break; }
    case 'esmalte': { sil = F.shape('esmalte', 0, cy, size * 0.62, size); const ic = p.texto ? p.texto : '♥'; const s = fitSize([ic], f, size * 0.42, size * 0.32); capas.push({ name: 'Bote', mask: sub(sil, F.rect(-size, cy - size, size, cy - size * 0.08)), dz: 0.6, color: p.color2 || C.rosa }, { name: 'Tapón', mask: and(sil, F.rect(-size, cy - size, size, cy - size * 0.1)), dz: 0.6, color: C.negro }, { name: 'Icono', mask: and(F.text([ic], f, s, 0, cy + size * 0.2), erode(F, sil, 1.6)), dz: 1.2, color: C.blanco }); break; }
    default: { sil = F.shape(p.cabeza, 0, cy, size, size); capas.push({ name: 'Figura', mask: sil, dz: 0.8, color: p.color2 || C.rosa }); if (p.texto) { const t = lines(p.texto, ''); const fit = FIT[p.cabeza] || [.6, .45]; const s = fitSize(t, f, size * fit[0], size * fit[1]); capas.push({ name: 'Texto', mask: and(F.text(t, f, s, 0, cy + size * (fit[3] || 0)), erode(F, sil, 1.2)), dz: 1.4, color: C.blanco }); } }
  }
  return { sil, capas, agujero };
}
/* lazo solidario como cinta: bucle abierto, dos tiras cruzadas (la que baja hacia la derecha va por encima) y colas en uve.
   Centrado en (0,cy); size = alto total. Devuelve la silueta y el lazo con la línea de separación en el cruce. */
function cinta(F, cy, size) {
  const k = size / 116, bw = 21;   /* unidades de diseño: 116 de alto, cinta de 21 de ancho */
  const P = (x, y) => [x * k, cy + y * k];
  const tiraA = c => { c.moveTo(...P(-33, 54)); c.lineTo(...P(11, -4)); c.bezierCurveTo(...P(37, -30), ...P(31, -56), ...P(0, -56)); };
  const tiraB = c => { c.moveTo(...P(0, -56)); c.bezierCurveTo(...P(-31, -56), ...P(-37, -30), ...P(-11, -4)); c.lineTo(...P(33, 54)); };
  const trazo = (fn) => F.draw(c => { c.lineWidth = bw * k; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); fn(c); c.stroke(); });
  /* colas en uve: muesca triangular en cada extremo */
  const uve = F.draw(c => { for (const [ex, ey, fx, fy] of [[-33, 54, 11, -4], [33, 54, -11, -4]]) {
    const L = Math.hypot(ex - fx, ey - fy), dx = (ex - fx) / L, dy = (ey - fy) / L, nx = -dy, ny = dx, h = bw * 0.62;
    c.beginPath(); c.moveTo(...P(ex + nx * h + dx * 2, ey + ny * h + dy * 2)); c.lineTo(...P(ex - dx * 9, ey - dy * 9)); c.lineTo(...P(ex - nx * h + dx * 2, ey - ny * h + dy * 2)); c.closePath(); c.fill(); } });
  const A = sub(trazo(tiraA), uve), B = sub(trazo(tiraB), uve);
  /* la separación solo en el cruce: el tramo recto de la tira de encima */
  const recto = sub(trazo(c => { c.moveTo(...P(-11, -4)); c.lineTo(...P(33, 54)); }), uve);
  const lazo = or(sub(A, dilate(F, recto, 0.6)), B);
  /* sitio para la anilla: en mitad de la tira izquierda del bucle */
  return { sil: or(A, B), lazo, agujero: P(-26, -38) };
}
const anillaFuera = (F, base, bb, lado, mov) => holeTab(F, base, lado, 4, undefined, undefined, mov);
function gAbrelatas2(p) {
  const size = p.tam, aR = p.anchoR || 16, Wb = aR + 4.4, fondo = p.fondoR || 16, Lb = fondo + 6, ext = Math.max(6, fondo * 0.45);
  const F = frame(Math.max(size + 2 * p.borde, Wb) + 2 * ext + 20, size + Lb + 2 * p.borde + 20);
  /* rectángulo [x0,x1]×[y0,y1] en cualquier orden */
  const caja = (x0, y0, x1, y1, r) => F.draw(c => { c.beginPath(); K.roundRect(c, Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), r); c.fill(); });
  /* boca de la ranura M (en el borde) y dirección u hacia dentro.
     arriba / izquierda / derecha: escondida, entrando desde el borde de la figura (si cabe);
     abajo, o de lado cuando no cabe: en una lengüeta corta que sobresale ext mm */
  const plan = (pos) => {
    const cy = pos === 'abajo' ? -Lb / 2 - 2 : 0; const hd = cabeza(F, p, cy, size); const outline = K.fillHoles(F, close(F, dilate(F, hd.sil, p.borde), 2));
    if (pos === 'abajo') {
      const yB = extreme(F, outline, 'bottom')[1] + ext; const yT = Math.min(cy, yB - fondo - 3);
      return { pos, cy, hd, outline, M: [0, yB], u: [0, -1], base: close(F, or(outline, caja(-Wb / 2, yT, Wb / 2, yB, 2.5)), 1.5) };
    }
    const lado = pos === 'izq' ? -1 : 1;
    const M = pos === 'arriba' ? [0, extreme(F, outline, 'top')[1]] : [extreme(F, outline, pos === 'izq' ? 'left' : 'right', cy - Wb / 2, cy + Wb / 2)[0], cy];
    const u = pos === 'arriba' ? [0, 1] : [-lado, 0];
    /* paredes a los dos lados de la ranura (sin contar los 3 primeros mm de la boca): tienen que caer dentro de la figura */
    const d0 = 3, paredes = pos === 'arriba'
      ? sub(caja(-Wb / 2, M[1] + d0, Wb / 2, M[1] + fondo, 0), caja(-aR / 2, M[1], aR / 2, M[1] + fondo + 1, 0))
      : sub(caja(M[0] - lado * d0, cy - Wb / 2, M[0] - lado * fondo, cy + Wb / 2, 0), caja(M[0], cy - aR / 2, M[0] - lado * (fondo + 1), cy + aR / 2, 0));
    const fuera = K.count(sub(paredes, outline)) / Math.max(1, K.count(paredes));
    if (fuera <= 0.1) return { pos, cy, hd, outline, M, u, base: outline, escondida: true };
    if (pos === 'arriba') return null;
    const Mx = M[0] + lado * ext, xT = lado < 0 ? Math.max(0, Mx + fondo + 3) : Math.min(0, Mx - fondo - 3);
    return { pos, cy, hd, outline, M: [Mx, cy], u, base: close(F, or(outline, caja(xT, cy - Wb / 2, Mx, cy + Wb / 2, 2.5)), 1.5) };
  };
  let aviso = ''; let pl = plan(p.posR || 'abajo');
  if (!pl) { pl = plan('abajo'); aviso = ' Esta figura es estrecha por arriba y la ranura no cabe escondida detrás: se ha puesto abajo.'; }
  const { cy, hd, outline, M, u } = pl; let base = pl.base;
  const bb0 = bbox(F, outline);
  /* anilla: automática (arriba, o a la izquierda si la ranura va arriba; en el lazo, dentro de la cinta) o donde se elija */
  const lado = !p.anilla || p.anilla === 'auto' ? (pl.pos === 'arriba' ? 'izq' : 'arriba') : p.anilla;
  const h = lado === 'no' ? { base, clear: null }
    : (!p.anilla || p.anilla === 'auto') && pl.pos === 'arriba' && hd.agujero ? { base: sub(base, F.disk(hd.agujero[0], hd.agujero[1], 2)), clear: F.disk(hd.agujero[0], hd.agujero[1], 2.3) }
    : anillaFuera(F, base, bb0, lado, p.movAn || 0);
  base = h.base; const cl = m => h.clear ? sub(m, h.clear) : m;
  if (p.circR) base = sub(base, F.disk(M[0], M[1], aR * 0.28));
  /* ranura: desde 3 mm fuera de la boca hasta la profundidad pedida, hacia dentro */
  const A = [M[0] - u[0] * 3, M[1] - u[1] * 3], B = [M[0] + u[0] * fondo, M[1] + u[1] * fondo];
  const pocket = u[0] ? F.rect(A[0], M[1] - aR / 2, B[0], M[1] + aR / 2, 0.8) : F.rect(M[0] - aR / 2, A[1], M[0] + aR / 2, B[1], 0.8);
  const ab = abreCapas(F, base, pocket, p, p.color1 || C.blanco, p.nfc ? F.disk(0, cy, p.dNfc / 2 + 0.3) : null); const g = ab.T; const layers = ab.layers;
  const first = new Set(['Imagen', 'Pétalos', 'Bote', 'Figura', 'Tapón', 'Lazo']); const top = Math.max(...hd.capas.filter(cp => first.has(cp.name)).map(cp => cp.dz), 0);
  for (const cp of hd.capas) { const m = cl(and(cp.mask, erode(F, outline, 0.4))); if (!K.count(m)) continue; if (first.has(cp.name)) layers.push(L(cp.name, m, g, g + cp.dz, cp.color)); else layers.push(L(cp.name, m, g + top, g + top + cp.dz * 0.6, cp.color)); }
  return { F, layers, note: NOTA_ABRE + ab.nota + aviso };
}
/* rattan */
function rattanPiece(F, M, p) { const fr = ring(F, M, p.marco); const inner = erode(F, M, p.marco - 0.6); const rt = and(F.pattern('rattan', p.paso, 1, 1), inner); return { fr, rt }; }
function gRattan(p, o = {}) {
  const fl = font(p.fuente); const layers = [];
  if (o.v === 'panel') { const F = frame(p.ancho + 4, p.alto + 4); const M = F.rectC(0, 0, p.ancho, p.alto, 3); const r = rattanPiece(F, M, p); return { F, layers: [L('Marco', r.fr, 0, p.grosor, C.blanco), L('Rattan', r.rt, 0, p.grosorRattan, C.crema)] }; }
  if (o.v === 'letras') {
    const chars = [...String(p.texto || 'ELISA').replace(/\s/g, '')].slice(0, 12); const s = p.altura / measure(['M'], fl).h; const ws = chars.map(ch => measure([ch], fl).w * s + 4); const gap = 6; const W = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    const F = frame(W, p.altura + 6); let x = -W / 2, fr = F.blank(), rt = F.blank(), holes = F.blank();
    chars.forEach((ch, i) => { const M = F.text([ch], fl, s, x + ws[i] / 2, 0); const r = rattanPiece(F, M, p); fr = or(fr, r.fr); rt = or(rt, r.rt); x += ws[i] + gap; });
    return { F, layers: [L('Marcos', fr, 0, p.grosor, C.rosa), L('Rattan', rt, 0, p.grosorRattan, C.crema)], note: 'Cada letra es una pieza. Para colgarlas usa cinta adhesiva de doble cara o masilla.' };
  }
  const ch = String(p.letra || 'E').trim().slice(0, 1) || 'E'; const s = p.altura / measure([ch], fl).h; const Wl = measure([ch], fl).w * s;
  const fn = font(p.fuenteNombre); const tn = lines(p.nombre, ''); const dn = p.nombre ? tdim(tn, fn, Wl * 1.3) : null;
  const F = frame(Math.max(Wl, dn ? dn.w : 0) + 14, p.altura + (o.v === 'base' ? 40 : 14)); const cy = o.v === 'base' ? -14 : 0;
  const M = F.text([ch], fl, s, 0, cy); const r = rattanPiece(F, M, p); let fr = r.fr;
  if (dn) { const Tn = F.text(tn, fn, dn.s, 0, cy + p.altura * 0.18, { bold: 0.4 }); const outl = close(F, dilate(F, Tn, 1.3), 1); layers.push(L('Nombre: contorno', outl, 0, p.grosor + 1, C.blanco), L('Nombre', Tn, p.grosor + 1, p.grosor + 2.2, C.rosa)); }
  if (o.v === 'pared') { for (const sx of [-1, 1]) { const e = extreme(F, M, 'top', sx * Wl * 0.3 - 3, sx * Wl * 0.3 + 3); const tab = sub(F.disk(e[0], e[1] + p.marco / 2, 3.2), F.disk(e[0], e[1] + p.marco / 2, 1.3)); fr = or(fr, tab); } }
  layers.unshift(L('Marco', fr, 0, p.grosor, C.verde), L('Rattan', r.rt, 0, p.grosorRattan, C.crema));
  if (o.v === 'base') { const yb = extreme(F, M, 'bottom')[1]; const tabW = Math.min(Wl * 0.6, 50); layers[0].mask = or(layers[0].mask, and(tabMask(F, 0, yb - 0.5, tabW), sub(F.rect(-Wl, yb - 1, Wl, yb + 7), F.blank()))); layers.push(...standParts(F, tabW, p.grosor, 0, yb + 9)); }
  return { F, layers, note: o.v === 'pared' ? 'Pasa un cordón por las dos anillas de arriba para colgarla.' : '' };
}
/* llavero a partir de una imagen */
function gLlaveroImagen(p) {
  const s = imgFit(p.img, p.tam, p.tam); const tH = p.texto ? p.tam * 0.28 : 0; const F = frame(p.tam + 2 * p.borde + 14, p.tam + tH + 2 * p.borde + 18);
  const cy = -tH / 2; const Lu = F.lum(p.img, 0, cy, s.w, s.h); const n = F.n; const sil = new Uint8Array(n), mid = new Uint8Array(n), dark = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const v = Lu[i]; if (v < 0) continue; if (v < 0.94) sil[i] = 1; if (v < 0.62) mid[i] = 1; if (v < 0.3) dark[i] = 1; }
  const cI = IMK(F, p, 0, cy, s.w, s.h); if (cI) sil.set(cI.all);
  let S = fillHoles(F, close(F, sil, 1.2)); if (!cI && imgHasAlphaSafe(p.img)) S = fillHoles(F, close(F, F.image(p.img, 0, cy, s.w, s.h, { mode: 'alpha' }), 1.2));
  let T = F.blank(); if (p.texto) { const f = font(p.fuente); const t = lines(p.texto, ''); const sz = fitSize(t, f, p.tam * 1.1, tH); T = F.text(t, f, sz, 0, cy + s.h / 2 + tH / 2 + 1); }
  let base = close(F, dilate(F, or(S, T), p.borde), 2); const h = holeTab(F, base, p.agujero, p.dAg, undefined, undefined, p.movAg); base = h.base; const cl = m => h.clear ? sub(m, h.clear) : m;
  const layers = [];
  if (p.nfc) { const pocket = F.disk(0, cy, p.dNfc / 2 + 0.3); layers.push(L('Base', base, 0, 0.8, C.blanco), L('Base (hueco NFC: pausa)', sub(base, pocket), 0.8, 0.8 + p.eNfc, C.blanco), L('Base (cierre)', base, 0.8 + p.eNfc, 2.2 + p.eNfc, C.blanco)); }
  else layers.push(L('Base', base, 0, 2.4, C.blanco));
  const z = layers[layers.length - 1].z1;
  if (cI) layers.push(L('Imagen', cl(and(cI.all, S)), z, z + 1.2, p.c1 || C.rosa));
  else layers.push(L('Color 1', cl(sub(S, mid)), z, z + 0.8, p.c1 || C.rosa), L('Color 2', cl(and(sub(mid, dark), S)), z, z + 1.2, p.c2 || C.rojo), L('Color 3 (oscuro)', cl(and(dark, S)), z, z + 1.6, C.negro));
  if (p.texto) layers.push(L('Texto', cl(T), z, z + 1, C.negro));
  return { F, layers: layers.filter(Lr => K.count(Lr.mask)), note: (p.nfc ? 'Pausa al empezar "Base (cierre)" para meter la etiqueta NFC. ' : '') + 'Los colores salen de los tonos de la imagen (claros, medios y oscuros).' };
}
function imgHasAlphaSafe(img) { try { const c = K.canvas(48, 48); const x = c.getContext('2d'); x.drawImage(img, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let t = 0; for (let k = 3; k < d.length; k += 4) if (d[k] < 200) t++; return t > 48 * 48 * 0.02; } catch (e) { return false; } }
/* rosa de línea con nombre */
function rosaLinea(F, cx, cy, R, lw) {
  return F.draw(c => { c.lineWidth = lw; c.beginPath(); for (let a = 0; a < 4.6 * Math.PI; a += 0.08) { const r = R * 0.05 * a; c.lineTo(cx + Math.cos(a) * r * 0.95, cy - R * 0.12 + Math.sin(a) * r * 0.75); } c.stroke();
    c.beginPath(); c.arc(cx, cy - R * 0.05, R * 0.78, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); c.beginPath(); c.arc(cx - R * 0.25, cy - R * 0.2, R * 0.6, Math.PI * 0.9, Math.PI * 1.6); c.stroke(); c.beginPath(); c.arc(cx + R * 0.25, cy - R * 0.2, R * 0.6, Math.PI * 1.4, Math.PI * 2.1); c.stroke();
    c.beginPath(); c.arc(cx, cy, R, Math.PI * 0.05, Math.PI * 0.95); c.stroke(); c.beginPath(); c.arc(cx, cy - R * 0.15, R * 0.98, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.beginPath(); c.moveTo(cx - R, cy - R * 0.1); c.quadraticCurveTo(cx - R * 1.05, cy + R * 0.6, cx - R * 0.4, cy + R * 0.85); c.stroke(); c.beginPath(); c.moveTo(cx + R, cy - R * 0.1); c.quadraticCurveTo(cx + R * 1.05, cy + R * 0.6, cx + R * 0.4, cy + R * 0.85); c.stroke(); });
}
function gRosaNombre(p) {
  const f = font(p.fuente); const t = lines(p.texto, 'mamá'); const d = tdim(t, f, p.ancho); const R = Math.max(d.h * 0.85, 6); const F = frame(p.ancho + 2 * R + 30, Math.max(d.h, 2 * R) + 18);
  const x0 = -(p.ancho + 2 * R + 4) / 2 + R; const rose = rosaLinea(F, x0, 0, R, Math.max(1, R * 0.12)); const T = F.text(t, f, d.s, x0 + R + 3 + p.ancho / 2, 0, { bold: 0.2 });
  const tb = bbox(F, T); const tail = F.draw(c => { c.lineWidth = 1.3; c.beginPath(); c.moveTo(tb.x1 - 1.5, tb.y1 - d.h * 0.25); c.quadraticCurveTo(tb.x1 + 5, tb.y1 - d.h * 0.1, tb.x1 + 10, tb.y1 - d.h * 0.45); c.stroke(); });
  const all = or(rose, T, tail); let base = close(F, dilate(F, all, p.borde), 1.5); const h = holeTab(F, base, p.agujero, p.dAg, undefined, undefined, p.movAg); base = h.base;
  return { F, layers: [L('Base', base, 0, 2.4, C.blanco), L('Rosa y nombre', h.clear ? sub(all, h.clear) : all, 2.4, 3.4, C.rosa)] };
}
/* varios llaveros de una vez (uno por nombre) */
function gVarios(p, genOne) {
  const names = lines(p.nombres, 'Leo').slice(0, 9); const cols = Math.min(3, names.length); const layers = []; let gx = 0, gy = 0, rowH = 0, x = 0; const sp = 4; const pieces = [];
  for (const nm of names) { const r = genOne({ ...p, texto: nm }); pieces.push(r); }
  const W = pieces.map(r => r.F.W - 10); const H = pieces.map(r => r.F.H - 10); const colW = Math.max(...W) + sp, rowHh = Math.max(...H) + sp; const rows = Math.ceil(names.length / cols);
  pieces.forEach((r, i) => { const cx = ((i % cols) - (cols - 1) / 2) * colW, cy = -(((i / cols) | 0) - (rows - 1) / 2) * rowHh;
    for (const Lr of r.layers) { const m = K.meshFromMasksOk(r.F, Lr); K.translateMesh(m, cx, cy); const ex = layers.find(q => q.name === Lr.name); if (ex) ex.mesh = K.mergeMeshes([ex.mesh, m]); else layers.push(LM(Lr.name, m, Lr.color)); } });
  return { layers };
}


/* sellos de plastilina con su caja */
function gSellosPlastilina(p) {
  const icons = String(p.iconos || '⭐').split(/[,\s]+/).filter(Boolean).slice(0, 12); const D = p.diametro, n = icons.length, cols = Math.min(4, n), rows = Math.ceil(n / cols), sp = D + 4;
  const showBox = p.caja; const boxW = cols * (D + 3) + 6, boxH = rows * (D + 3) + 6; const W = cols * sp + (showBox ? boxW + 10 : 0), H = Math.max(rows * sp, showBox ? boxH : 0);
  const F = frame(W, H); const x0 = -W / 2; let base = F.blank(), rel = F.blank(), rim = F.blank(); const fe = font('emoji'), ft = font(p.fuente);
  icons.forEach((ic, i) => { const x = x0 + (i % cols + 0.5) * sp, y = -rows * sp / 2 + ((i / cols | 0) + 0.5) * sp; const d = F.disk(x, y, D / 2); base = or(base, d); rim = or(rim, ring(F, d, 1.4));
    const isEmoji = /\p{Extended_Pictographic}/u.test(ic); const f = isEmoji ? fe : ft; const s = fitSize([ic], f, D * 0.62, D * 0.62); rel = or(rel, and(F.text([ic], f, s, x, y, { mirror: true }), erode(F, d, 2.4))); });
  const layers = [L('Sellos', base, 0, 3, C.blanco), L('Dibujo (espejo)', rel, 3, 3 + p.relieve, C.lila), L('Borde', rim, 3, 3 + p.relieve, C.lila)];
  if (showBox) { const bx = x0 + cols * sp + 10 + boxW / 2; const box = F.rectC(bx, 0, boxW, boxH, 4); let wells = F.blank(); for (let i = 0; i < cols * rows; i++) wells = or(wells, F.disk(bx - boxW / 2 + 3 + (i % cols + 0.5) * (D + 3), -boxH / 2 + 3 + ((i / cols | 0) + 0.5) * (D + 3), D / 2 + 0.5));
    layers.push(L('Caja: fondo', box, 0, 1.6, C.verde), L('Caja: huecos', sub(box, wells), 1.6, 1.6 + 3 + p.relieve + 1, C.verde)); }
  return { F, layers, note: 'Presiona cada sello sobre la plastilina; los dibujos salen al derecho. La caja guarda los sellos con el dibujo hacia arriba.' };
}
/* archivos de prueba */
function gTestTolerancia(p) {
  const cs = [0.1, 0.2, 0.3, 0.4, 0.5]; const d = p.diametro, sp = d + 8; const F = frame(cs.length * sp + 8, 2 * sp + 22); const f = font('montserrat');
  const plate = F.rectC(0, -sp / 2 - 4, cs.length * sp + 4, sp + 12, 3); let holes = F.blank(), labels = F.blank(), pins = F.blank();
  cs.forEach((c, i) => { const x = (i - (cs.length - 1) / 2) * sp; holes = or(holes, F.disk(x, -sp / 2 - 6, (d + c) / 2)); labels = or(labels, F.text([c.toFixed(1)], f, 3.6, x, -sp / 2 + 5));
    pins = or(pins, F.disk(x, sp / 2 + 4, d / 2)); });
  return { F, layers: [L('Placa con agujeros', sub(plate, holes, labels), 0, 5, C.gris), L('Placa: números', labels, 0, 4.4, C.gris), L('Pivotes', pins, 0, 12, C.naranja)], note: 'Mete el pivote en cada agujero: el primero en el que entra sin forzar es la holgura que debes usar (0,1 a 0,5 mm).' };
}
function gTestCubo(p) {
  const a = p.lado; const F = frame(a + 4, a + 4); const sq = F.rectC(0, 0, a, a, 0.4); const f = font('montserrat');
  const T = or(F.text(['XY'], f, a * 0.28, 0, 0), F.draw(c => { c.lineWidth = 1; c.beginPath(); c.moveTo(-a * 0.35, a * 0.35); c.lineTo(a * 0.35, a * 0.35); c.lineTo(a * 0.27, a * 0.29); c.moveTo(a * 0.35, a * 0.35); c.lineTo(a * 0.27, a * 0.41); c.moveTo(-a * 0.35, a * 0.35); c.lineTo(-a * 0.35, -a * 0.35); c.lineTo(-a * 0.41, -a * 0.27); c.moveTo(-a * 0.35, -a * 0.35); c.lineTo(-a * 0.29, -a * 0.27); c.stroke(); }));
  return { F, layers: [L('Cubo', sq, 0, a - 0.6, C.gris), L('Cara superior', sub(sq, T), a - 0.6, a, C.gris)], note: 'Mide el cubo con un calibre: debe dar ' + a + ' mm en X, Y y Z. Si no, ajusta los pasos (e-steps) o la escala.' };
}
function gTestPuentes(p) {
  const spans = [10, 20, 30, 40, 50]; const F = frame(spans.reduce((s, x) => s + x + 8, 0) + 8, 20); let x = -(spans.reduce((s, v) => s + v + 8, 0)) / 2; let pil = F.blank(), br = F.blank();
  for (const s of spans) { pil = or(pil, F.rectC(x + 3, 0, 6, 10), F.rectC(x + s + 5, 0, 6, 10)); br = or(br, F.rect(x, -5, x + s + 8, 5)); x += s + 8 + 4; }
  return { F, layers: [L('Base', br, 0, 1, C.gris), L('Pilares', pil, 1, 10, C.gris), L('Puentes', br, 10, 11.4, C.naranja)], note: 'Prueba de puentes de 10 a 50 mm: mira a partir de qué largo cuelga el filamento.' };
}
function gTestRosca(p) {
  const cs = [0.2, 0.3, 0.4]; const R = p.diametro / 2, d = 0.9, P = 2.5, L0 = 14, layers = []; const bolt = K.newMesh(), nut = K.newMesh(); const sp = 2 * R + 14;
  cs.forEach((c, i) => { const x = (i - 1) * sp; const fade = z => Math.max(0, Math.min(1, z / 1.2, (L0 + 4 - z) / 1.2));
    K.lathe([[0, 0], [R + 3, 0], [R + 3, 4], [0, 4]], x, -sp / 2, 64, bolt); K.tube((a, z) => R - d + d * K.threadProfile(a, z, P, d) * fade(z - 4), null, 4, 4 + L0, 96, Math.ceil(L0 / 0.12), x, -sp / 2, bolt);
    const Rh = R + 5; K.tube(a => { const k = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return Rh / Math.cos(k); }, (a, z) => R - d + c + d * K.threadProfile(a, z, P, d), 0, 8, 96, Math.ceil(8 / 0.12), x, sp / 2, nut); });
  layers.push(LM('Tornillos', bolt, C.gris), LM('Tuercas (holgura 0,2 · 0,3 · 0,4)', nut, C.naranja));
  return { layers, note: 'Tuercas de izquierda a derecha con holgura 0,2, 0,3 y 0,4 mm. Usa en botes y estuches la que enrosque suave.' };
}

/* ---------- San Valentín y parejas ----------
   Dos nombres, un estilo y 16 regalos. Los colores van por papeles, no por piezas:
   p placa, n nombres, a acento, s segundo acento, c claro, e extra. En los dibujos, 'p' deja ver la placa. */
const AMO_NOM = { p: 'Placa', n: 'Nombres', a: 'Acento', s: 'Segundo acento', c: 'Claro', e: 'Extra' };
const AMO_PAL = {
  rojo: ['Rojo', 'C92A3C FFFFFF F7B6C2 E6798C FFF4EC 7E1626'], rosa: ['Rosa suave', 'F9DCE1 A8324A D94A64 EFA3B1 FFFFFF 7FA07B'], blanco: ['Blanco y rojo', 'FBFAF7 8E1B34 D7354F F0A0B0 F4DDE1 6F9A6D'], crema: ['Crema', 'FFF2DE 6A4028 D7354F C99A6B FFFFFF 86A37F'],
  negro: ['Negro y oro', '1D1E23 D9B04A D9B04A F3E2B0 FFFFFF 8C6C1F'], noche: ['Negro y rojo', '1D1E23 FFFFFF E02F49 F29AAA FFFFFF 8A8F99'], vino: ['Vino', '5E1426 F6D9C8 D98A94 B84A5E FFF4EC C79A54'], oro: ['Blanco y oro', 'FBF8F0 3A3A3F D4A53A B9BDC6 F1E7CC 8FB5D6'],
  salvia: ['Salvia', 'EEF1E6 3F5B47 D07F8B B9CBAA FFFFFF 6F9A6D'], cielo: ['Cielo', 'CFE4F2 27496D D7354F 5E9CC7 FFFFFF F0B64B'], azul: ['Azul noche', '1E2A55 FFFFFF F3C34B 8FA6E0 FFFFFF E86A86'], lila: ['Lila', 'E6DCF5 5B3E91 9A6CCB C7A7E6 FFFFFF 7FA77C'],
  malva: ['Blanco y malva', 'F7F5F4 A3506F A3506F E3A9B8 FFFFFF 8FA68E'], sol: ['Girasol', 'FFF0C9 6A4028 F2B01E 7A4B24 FFFFFF 6F9A4E'], retro: ['Retro', 'F08A4B FFF6E5 C92A3C FFD27A FFFFFF 7A2E2E'], mar: ['Mar', 'FFF1DA 1F4E79 D7354F 5FB3CE FFFFFF 2D86AE'], vivo: ['Vivo', 'FFFFFF 1F3FB0 E3263E F6B81C DDE6FF 35B5C4'] };
const amoCol = p => { const v = (AMO_PAL[p.paleta] ? AMO_PAL[p.paleta][1] : (AMO_EST[p.estilo] || AMO_EST.clasico)[3]).split(' ').map(h => '#' + h); return { p: v[0], n: v[1], a: v[2], s: v[3], c: v[4], e: v[5] }; };
const amoLum = h => { const v = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; };

/* formas de la placa, a cualquier ancho y alto */
const AMO_FORMAS = { redondo: 'Redondeada', feston: 'Festón', arco: 'Arco', entrada: 'Entrada', placa: 'Placa antigua', cortada: 'Esquinas cortadas', ovalo: 'Óvalo', circulo: 'Círculo', capsula: 'Cápsula', corazon: 'Corazón', nube: 'Nube', hexagono: 'Hexágono', hoja: 'Hoja', cinta: 'Cinta', piedra: 'Piedra', contorno: 'Sigue las letras' };
function amoForma(F, k, W, H, cy = 0, borde = 0) {
  const tope = { cortada: (2 * borde - 1.4) / 0.17, entrada: (1.41 * borde - 0.7) / 0.15, placa: (2.05 * borde - 1) / 0.13, redondo: 3 * borde / 0.12 }[k];   /* borde: con esto alrededor de lo que hay que tapar, las esquinas no pueden comerse más */
  const a = W / 2, b = H / 2, m = Math.min(W, H, borde && tope || Infinity), pol = (c, q) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); }, rr = (c, w, h, r) => { c.beginPath(); K.roundRect(c, -w / 2, -h / 2, w, h, r); c.fill(); }, el = (c, x, y, u, v = u) => { c.beginPath(); c.ellipse(x, y, u, v, 0, 0, 7); c.fill(); };
  if (k === 'corazon') return F.shape('corazon', 0, cy, W, H);
  return F.draw(c => { c.translate(0, cy); switch (k) {
    case 'feston': { const r0 = Math.max(1.6, Math.min(9, m * 0.085)), nx = Math.max(3, Math.round((W - 2 * r0) / (1.8 * r0))), ny = Math.max(3, Math.round((H - 2 * r0) / (1.8 * r0))), px = (W - 2 * r0) / nx, py = (H - 2 * r0) / ny; c.fillRect(-a + r0, -b + r0, W - 2 * r0, H - 2 * r0); for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) el(c, -a + r0 + i * px, s * (b - r0), r0); for (let i = 0; i <= ny; i++) for (const s of [-1, 1]) el(c, s * (a - r0), -b + r0 + i * py, r0); break; }
    case 'arco': { const h = Math.min(a, H * 0.55); c.beginPath(); c.moveTo(-a, b); c.lineTo(-a, -b + h); c.ellipse(0, -b + h, a, h, 0, Math.PI, 2 * Math.PI); c.lineTo(a, b); c.closePath(); c.fill(); break; }
    case 'entrada': rr(c, W, H, 0.5); c.globalCompositeOperation = 'destination-out'; for (const x of [-1, 1]) for (const y of [-1, 1]) el(c, x * a, y * b, m * 0.15); break;
    case 'placa': { const q = m * 0.13; c.fillRect(-a + q, -b, W - 2 * q, H); c.fillRect(-a, -b + q, W, H - 2 * q); for (const x of [-1, 1]) for (const y of [-1, 1]) el(c, x * (a - q), y * (b - q), q * 0.74); break; }
    case 'cortada': { const q = m * 0.17; pol(c, [[-a + q, -b], [a - q, -b], [a, -b + q], [a, b - q], [a - q, b], [-a + q, b], [-a, b - q], [-a, -b + q]]); break; }
    case 'ovalo': el(c, 0, 0, a, b); break; case 'circulo': el(c, 0, 0, m / 2); break; case 'capsula': rr(c, W, H, m / 2); break;
    case 'nube': for (const [x, y, u, v] of [[-0.27, 0.02, 0.23, 0.36], [0.02, -0.12, 0.28, 0.38], [0.28, 0.03, 0.22, 0.34], [-0.12, 0.2, 0.28, 0.3], [0.14, 0.2, 0.28, 0.3]]) el(c, x * W, y * H, u * W, v * H); break;
    case 'hexagono': { const q = Math.min(H * 0.32, W * 0.2); pol(c, [[-a, 0], [-a + q, -b], [a - q, -b], [a, 0], [a - q, b], [-a + q, b]]); break; }
    /* festón de ondas grandes para los marcos: el valle no llega a destapar la bandeja */
    case 'ondas': { const sag = 4.7; let r = Math.min(10, m / 3), px, py; const paso = l => l / Math.max(1, Math.round(l / 22.5)), hondo = q => q / 2 >= r ? 99 : r - Math.sqrt(r * r - q * q / 4); for (; r < m / 2; r += 0.25) { px = paso(W - 2 * r); py = paso(H - 2 * r); if (hondo(px) <= sag && hondo(py) <= sag) break; } px = paso(W - 2 * r); py = paso(H - 2 * r); c.fillRect(-a + sag, -b + sag, W - 2 * sag, H - 2 * sag); for (let x = -a + r; x < a - r + 0.1; x += px) for (const s of [-1, 1]) el(c, x, s * (b - r), r); for (let y = -b + r; y < b - r + 0.1; y += py) for (const s of [-1, 1]) el(c, s * (a - r), y, r); break; }
    case 'cinta': { const q = Math.min(m * 0.24, W * 0.14); pol(c, [[-a, -b], [a, -b], [a - q, 0], [a, b], [-a, b], [-a + q, 0]]); break; }
    case 'piedra': { c.beginPath(); for (let i = 0; i < 180; i++) { const t = i * Math.PI / 90, C = Math.cos(t), Q = Math.sin(t), g = 2 / (C * Q > 0 ? 2.5 : 3.6); c.lineTo(a * Math.sign(C) * Math.abs(C) ** g, b * Math.sign(Q) * Math.abs(Q) ** g); } c.closePath(); c.fill(); break; }
    case 'hoja': { const R = m * 0.46, r = m * 0.05; c.beginPath(); c.moveTo(-a + R, -b); c.lineTo(a - r, -b); c.arcTo(a, -b, a, -b + r, r); c.lineTo(a, b - R); c.arcTo(a, b, a - R, b, R); c.lineTo(-a + r, b); c.arcTo(-a, b, -a, b - r, r); c.lineTo(-a, -b + R); c.arcTo(-a, -b, -a + R, -b, R); c.closePath(); c.fill(); break; }
    default: rr(c, W, H, m * 0.12); } });
}
/* dibujos propios por capas. Coordenadas: 1 = media altura; r = ancho / alto. cl: claro, o segundo acento si la placa también es clara */
const amoQ = (c, m) => { const q = { c, E: (x, y, a, b = a, g = 0) => { c.beginPath(); c.ellipse(x, y, a, b, g, 0, 7); c.fill(); }, P: (p, r = 0) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); if (r) { c.lineWidth = r; c.stroke(); } },
  T: (p, l) => { c.lineWidth = Math.max(l, m); c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); }, S: (l, fn) => { c.lineWidth = Math.max(l, m); c.beginPath(); fn(c); c.stroke(); }, C: fn => { c.beginPath(); fn(c); c.closePath(); c.fill(); },
  H: (x, y, t, g = 0) => { c.save(); c.translate(x, y); c.rotate(g); c.translate(0, t / 2); mesaCorazon(c, t); c.restore(); }, V: (n, fn) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i * 2 * Math.PI / n); fn(i); c.restore(); } }, M: fn => { for (const s of [1, -1]) { c.save(); c.scale(s, 1); fn(s); c.restore(); } },
  en: (x, y, k, fn, g = 0) => { c.save(); c.translate(x, y); c.rotate(g); c.scale(k, k); fn(); c.restore(); } }; return q; };
const amoFlor5 = (q, r, d) => q.V(5, () => q.E(0, -d, r, r * 1.08));
const AMO_DIB = {
  corazon: ['Corazón', 1.04, [['a', q => q.H(0, 0, 1.96)]]],
  corazones: ['Dos corazones', 1.3, [['s', q => q.H(0.55, 0.3, 1.3, 0.22)], ['p', q => q.H(-0.3, -0.12, 1.86, -0.16)], ['a', q => q.H(-0.3, -0.12, 1.66, -0.16)]]],
  flecha: ['Corazón con flecha', 1.7, [['n', q => { q.T([[-1.45, 0.52], [1.4, -0.5]], 0.13); q.P([[1.66, -0.6], [1.22, -0.72], [1.36, -0.2]]); for (const d of [0, 0.2]) { q.T([[-1.42 + d, 0.5 - d * 0.36], [-1.64 + d, 0.28 - d * 0.36]], 0.11); q.T([[-1.42 + d, 0.5 - d * 0.36], [-1.5 + d, 0.8 - d * 0.36]], 0.11); } }], ['a', q => q.H(0, 0.06, 1.7)]]],
  margarita: ['Margarita', 1, [['cl', q => q.V(9, () => q.E(0, -0.64, 0.19, 0.35))], ['s', q => q.E(0, 0, 0.3)]]],
  infinito: ['Infinito', 2.1, [['n', q => q.S(0.26, c => { for (let i = 0; i <= 80; i++) { const t = i / 80 * 2 * Math.PI, k = 1 + Math.sin(t) ** 2; c.lineTo(1.9 * Math.cos(t) / k, 2.05 * Math.sin(t) * Math.cos(t) / k); } })], ['p', q => q.H(0, 0.04, 0.98)], ['a', q => q.H(0, 0.04, 0.8)]]],
  carta: ['Carta', 1.42, [['cl', q => q.C(c => K.roundRect(c, -1.4, -0.92, 2.8, 1.84, 0.12))], ['n', q => q.T([[-1.28, -0.76], [0, 0.22], [1.28, -0.76]], 0.09)], ['a', q => q.H(0, 0.2, 0.86)]]],
  beso: ['Beso', 1.75, [['a', q => { q.C(c => { c.moveTo(-1.7, 0); c.bezierCurveTo(-1.1, -0.35, -0.75, -0.88, -0.4, -0.88); c.quadraticCurveTo(-0.14, -0.88, 0, -0.6); c.quadraticCurveTo(0.14, -0.88, 0.4, -0.88); c.bezierCurveTo(0.75, -0.88, 1.1, -0.35, 1.7, 0); c.bezierCurveTo(0.9, -0.1, 0.4, 0.06, 0, 0.06); c.bezierCurveTo(-0.4, 0.06, -0.9, -0.1, -1.7, 0); }); q.C(c => { c.moveTo(-1.5, 0.14); c.bezierCurveTo(-0.8, 0.14, -0.4, 0.28, 0, 0.28); c.bezierCurveTo(0.4, 0.28, 0.8, 0.14, 1.5, 0.14); c.bezierCurveTo(1, 0.76, 0.5, 0.94, 0, 0.94); c.bezierCurveTo(-0.5, 0.94, -1, 0.76, -1.5, 0.14); }); }], ['s', q => q.E(0.42, 0.56, 0.34, 0.09, -0.16)]]],
  osito: ['Osito con corazón', 1, [['s', q => { q.M(() => q.E(0.6, -0.68, 0.3)); q.E(0, -0.2, 0.84, 0.7); }], ['c', q => { q.M(() => q.E(0.6, -0.68, 0.15)); q.E(0, 0.08, 0.36, 0.26); }], ['n', q => { q.M(() => q.E(0.34, -0.26, 0.09, 0.11)); q.E(0, -0.02, 0.13, 0.09); q.T([[0, 0.05], [0, 0.18]], 0.05); }], ['a', q => { q.M(() => q.E(0.56, 0, 0.12, 0.09)); q.H(0, 0.62, 0.74); }]]],
  pajaros: ['Pajaritos', 1.7, [['s', q => q.en(-0.85, 0.35, 1, () => { q.E(0, 0, 0.55, 0.4, 0.2); q.E(0.36, -0.36, 0.29); q.P([[-0.4, -0.1], [-0.82, -0.34], [-0.74, 0.16]], 0.05); })], ['a', q => { q.en(0.85, 0.35, 1, () => { q.E(0, 0, 0.55, 0.4, -0.2); q.E(-0.36, -0.36, 0.29); q.P([[0.4, -0.1], [0.82, -0.34], [0.74, 0.16]], 0.05); }); q.H(0, -0.62, 0.66); }], ['n', q => q.M(() => q.E(0.46, -0.06, 0.06))], ['cl', q => q.M(() => q.E(0.98, 0.34, 0.26, 0.17, 0.35))], ['e', q => q.M(() => q.P([[0.25, -0.08], [0.06, 0.02], [0.27, 0.12]]))]]],
  pinguinos: ['Pingüinos', 1.35, [['n', q => q.M(() => { q.E(0.66, 0.2, 0.5, 0.76); q.E(1.12, 0.28, 0.13, 0.42, -0.3); })], ['c', q => q.M(() => { q.E(0.66, 0.42, 0.33, 0.48); q.E(0.54, -0.2, 0.17, 0.2); q.E(0.8, -0.2, 0.17, 0.2); })], ['n', q => q.M(() => { q.E(0.55, -0.2, 0.06); q.E(0.79, -0.2, 0.06); })], ['a', q => { q.M(() => q.P([[0.58, -0.06], [0.76, -0.06], [0.67, 0.08]])); q.H(0, -0.68, 0.6); }]]],
  llave: ['Llave', 2, [['s', q => { q.H(-1.08, 0.02, 1.8); q.T([[-0.5, -0.12], [1.85, -0.12]], 0.26); q.c.fillRect(1.06, -0.12, 0.24, 0.66); q.c.fillRect(1.58, -0.12, 0.27, 0.66); }], ['p', q => q.H(-1.08, -0.02, 0.86)]]],
  globo: ['Globo de corazón', 0.8, [['n', q => q.S(0.07, c => { c.moveTo(0, 0.45); c.bezierCurveTo(0.22, 0.62, -0.22, 0.78, 0.04, 0.98); })], ['a', q => { q.H(0, -0.27, 1.42); q.P([[0, 0.36], [-0.14, 0.56], [0.14, 0.56]], 0.04); }], ['c', q => q.E(-0.36, -0.52, 0.1, 0.2, 0.6)]]],
  ramo: ['Ramo de flores', 0.86, [['e', q => { for (const [x, y, g] of [[-0.66, -0.2, -0.9], [0.66, -0.2, 0.9], [-0.3, -0.82, -0.3], [0.34, -0.8, 0.4]]) q.E(x, y, 0.13, 0.28, g); }], ['s', q => q.P([[-0.56, 0.02], [0.56, 0.02], [0.17, 0.98], [-0.17, 0.98]], 0.05)], ['a', q => { for (const [x, y, k] of [[0, -0.66, 0.31], [-0.46, -0.36, 0.28], [0.46, -0.36, 0.28], [-0.24, -0.02, 0.26], [0.26, -0.02, 0.26]]) q.en(x, y, k, () => amoFlor5(q, 0.48, 0.55)); }], ['c', q => { for (const [x, y] of [[0, -0.66], [-0.46, -0.36], [0.46, -0.36], [-0.24, -0.02], [0.26, -0.02]]) q.E(x, y, 0.09); }], ['n', q => q.T([[-0.36, 0.42], [0.36, 0.42]], 0.11)]]],
  latido: ['Latido', 2.7, [['a', q => { q.T([[-2.6, 0.1], [-1.85, 0.1], [-1.56, -0.78], [-1.2, 0.88], [-0.92, -0.32], [-0.74, 0.1], [0.3, 0.1]], 0.19); q.T([[1.2, 0.1], [2.6, 0.1]], 0.19); q.H(0.78, 0.05, 1.5); }]]],
  rosa: ['Rosa', 1, [['e', q => q.M(() => { q.E(0.72, 0.6, 0.18, 0.38, 2.2); })], ['a', q => { q.V(6, () => q.E(0, -0.42, 0.42, 0.4)); q.E(0, 0, 0.6); }], ['s', q => { q.S(0.1, c => { for (let t = 0.4; t < 7.4; t += 0.12) c.lineTo(Math.cos(t) * 0.052 * t, Math.sin(t) * 0.052 * t); }); q.V(3, () => q.S(0.09, c => c.arc(0, 0, 0.56, -1.95, -0.5))); }]]],
  tulipan: ['Tulipán', 0.72, [['e', q => { q.T([[0, 0.1], [0, 0.96]], 0.11); q.E(-0.3, 0.62, 0.13, 0.4, -0.6); q.E(0.3, 0.68, 0.12, 0.34, 0.6); }], ['a', q => q.C(c => { c.moveTo(-0.5, -0.86); c.quadraticCurveTo(-0.28, -0.72, -0.22, -0.55); c.lineTo(0, -0.98); c.lineTo(0.22, -0.55); c.quadraticCurveTo(0.28, -0.72, 0.5, -0.86); c.bezierCurveTo(0.68, -0.2, 0.42, 0.2, 0, 0.2); c.bezierCurveTo(-0.42, 0.2, -0.68, -0.2, -0.5, -0.86); })], ['s', q => q.C(c => { c.moveTo(0, -0.7); c.quadraticCurveTo(0.3, -0.2, 0, 0.08); c.quadraticCurveTo(-0.3, -0.2, 0, -0.7); })]]],
  girasol: ['Girasol', 1, [['a', q => q.V(14, () => q.E(0, -0.68, 0.15, 0.31))], ['s', q => q.E(0, 0, 0.5)], ['n', q => q.E(0, 0, 0.41)]]],
  flor: ['Flor', 1, [['a', q => amoFlor5(q, 0.42, 0.55)], ['s', q => q.E(0, 0, 0.26)], ['cl', q => q.V(5, () => q.E(0, -0.62, 0.07, 0.17))]]],
  rama: ['Rama', 0.72, [['e', q => { q.S(0.07, c => { c.moveTo(-0.1, 0.96); c.quadraticCurveTo(0.12, 0, 0, -0.8); }); for (let i = 0; i < 4; i++) { const y = 0.6 - i * 0.4, k = 1 - i * 0.13; q.E(0.32 * k + 0.02, y - 0.08, 0.14 * k, 0.3 * k, 1); q.E(-0.3 * k + 0.02, y - 0.22, 0.14 * k, 0.3 * k, -1); } q.E(0, -0.82, 0.11, 0.18); }], ['a', q => { q.E(0.3, 0.72, 0.08); q.E(-0.32, 0.02, 0.07); }]]],
  eucalipto: ['Eucalipto', 0.72, [['e', q => { q.S(0.06, c => { c.moveTo(0.08, 0.96); c.quadraticCurveTo(-0.14, 0.1, 0.02, -0.7); }); for (const [x, y, k] of [[0.34, 0.5, 0.23], [-0.34, 0.24, 0.22], [0.28, 0, 0.2], [-0.28, -0.3, 0.17], [0.24, -0.48, 0.15]]) { q.E(x, y, k, k * 0.92); q.T([[x, y], [x > 0 ? 0 : -0.04, y + 0.12]], 0.05); } }], ['s', q => { for (const [x, y, k] of [[-0.3, 0.7, 0.18], [0.02, -0.82, 0.15]]) q.E(x, y, k); }]]],
  anillos: ['Anillos', 1.55, [['a', q => q.S(0.19, c => c.arc(-0.56, 0.16, 0.72, 0, 7))], ['s', q => q.S(0.19, c => c.arc(0.56, 0.16, 0.72, 0, 7))], ['a', q => q.S(0.19, c => c.arc(-0.56, 0.16, 0.72, -1.05, -0.25))], ['e', q => q.P([[-0.82, -0.8], [-0.7, -0.96], [-0.42, -0.96], [-0.3, -0.8], [-0.56, -0.5]])]]],
  copas: ['Brindis', 1.3, [['s', q => q.M(() => q.en(0.6, 0.02, 1, () => { q.C(c => { c.moveTo(-0.3, -0.72); c.lineTo(0.3, -0.72); c.quadraticCurveTo(0.34, 0.12, 0, 0.16); c.quadraticCurveTo(-0.34, 0.12, -0.3, -0.72); }); q.T([[0, 0.1], [0, 0.84]], 0.09); q.T([[-0.24, 0.86], [0.24, 0.86]], 0.1); }, -0.24))], ['a', q => q.M(() => q.en(0.6, 0.02, 1, () => q.C(c => { c.moveTo(-0.22, -0.42); c.lineTo(0.22, -0.42); c.quadraticCurveTo(0.22, 0.04, 0, 0.08); c.quadraticCurveTo(-0.22, 0.04, -0.22, -0.42); }), -0.24))], ['e', q => { q.E(0, -0.9, 0.08); q.M(() => { q.E(0.2, -0.78, 0.06); q.E(1, -0.86, 0.07); }); }]]],
  paloma: ['Paloma', 1.35, [['cl', q => { q.E(0.05, 0.18, 0.72, 0.4, -0.2); q.E(0.78, -0.2, 0.28); q.P([[-0.5, 0.2], [-1.28, 0.1], [-1.16, 0.62], [-0.4, 0.5]], 0.06); q.C(c => { c.moveTo(0.35, 0.1); c.bezierCurveTo(0.35, -0.6, -0.1, -0.95, -0.62, -0.96); c.bezierCurveTo(-0.5, -0.5, -0.55, -0.1, -0.3, 0.3); }); }], ['n', q => q.E(0.86, -0.25, 0.06)], ['a', q => { q.P([[1.02, -0.26], [1.3, -0.14], [1.02, -0.06]]); q.H(1.1, 0.36, 0.5); }]]],
  mariposa: ['Mariposa', 1.15, [['a', q => q.M(() => { q.E(0.58, -0.36, 0.52, 0.42, -0.55); q.E(0.46, 0.44, 0.38, 0.42, 0.4); })], ['s', q => q.M(() => { q.E(0.62, -0.38, 0.26, 0.19, -0.55); q.E(0.48, 0.44, 0.17, 0.2, 0.4); })], ['n', q => { q.E(0, 0.06, 0.1, 0.7); q.M(() => q.S(0.06, c => { c.moveTo(0, -0.55); c.quadraticCurveTo(0.08, -0.85, 0.26, -0.94); })); }]]],
  oso: ['Oso', 1.05, [['s', q => { q.M(() => q.E(0.66, -0.62, 0.33)); q.E(0, 0.1, 0.92, 0.82); }], ['c', q => { q.M(() => q.E(0.66, -0.62, 0.17)); q.E(0, 0.42, 0.42, 0.32); }], ['n', q => { q.M(() => q.E(0.38, 0.02, 0.1, 0.12)); q.E(0, 0.28, 0.15, 0.1); q.M(() => q.S(0.06, c => c.arc(0.1, 0.44, 0.1, 0.1, Math.PI))); }], ['a', q => q.M(() => q.E(0.64, 0.3, 0.13, 0.1))]]],
  conejo: ['Conejo', 0.8, [['cl', q => { q.M(() => q.E(0.32, -0.5, 0.2, 0.48, 0.14)); q.E(0, 0.36, 0.72, 0.6); }], ['a', q => { q.M(() => { q.E(0.32, -0.5, 0.09, 0.3, 0.14); q.E(0.46, 0.5, 0.11, 0.08); }); q.P([[-0.1, 0.36], [0.1, 0.36], [0, 0.48]], 0.05); }], ['n', q => { q.M(() => q.E(0.28, 0.24, 0.08, 0.1)); q.T([[0, 0.5], [0, 0.62]], 0.05); }]]],
  gato: ['Gato', 1.05, [['s', q => { q.M(() => q.P([[0.86, 0.1], [0.8, -0.86], [0.14, -0.5]], 0.08)); q.E(0, 0.18, 0.92, 0.76); }], ['c', q => q.M(() => q.E(0.15, 0.46, 0.2, 0.16))], ['n', q => q.M(() => { q.E(0.4, 0.1, 0.1, 0.13); q.T([[0.56, 0.4], [0.88, 0.34]], 0.045); q.T([[0.56, 0.5], [0.86, 0.54]], 0.045); })], ['a', q => { q.P([[-0.1, 0.26], [0.1, 0.26], [0, 0.38]], 0.05); q.M(() => q.P([[0.7, -0.34], [0.68, -0.64], [0.44, -0.46]])); }]]],
  zorro: ['Zorro', 1.1, [['s', q => { q.M(() => q.P([[0.94, 0.05], [0.88, -0.92], [0.18, -0.42]], 0.06)); q.C(c => { c.moveTo(-0.96, -0.16); c.quadraticCurveTo(0, -0.7, 0.96, -0.16); c.quadraticCurveTo(0.7, 0.6, 0, 0.94); c.quadraticCurveTo(-0.7, 0.6, -0.96, -0.16); }); }], ['c', q => q.M(() => q.C(c => { c.moveTo(0.04, 0.84); c.quadraticCurveTo(0.68, 0.56, 0.86, -0.04); c.quadraticCurveTo(0.34, 0, 0.04, 0.5); }))], ['n', q => { q.M(() => q.E(0.36, -0.04, 0.09, 0.11)); q.E(0, 0.8, 0.14, 0.11); }]]],
  estrella: ['Estrella', 1.05, [['a', q => q.P(K.star(5, 0.92, 0.42, 0, 0.08), 0.12)]]],
  luna: ['Luna y estrella', 1.1, [['a', q => q.E(-0.1, 0, 0.92)], ['p', q => q.E(0.32, -0.2, 0.74)], ['s', q => q.P(K.star(5, 0.36, 0.16, 0.5, -0.18), 0.05)]]],
  lazo: ['Lazo', 1.3, [['a', q => { q.M(() => { q.C(c => { c.moveTo(0.05, -0.2); c.bezierCurveTo(0.6, -1.15, 1.4, -0.95, 1.22, -0.2); c.bezierCurveTo(1.36, 0.5, 0.6, 0.5, 0.05, -0.2); }); q.P([[0.06, 0], [0.4, 0], [0.78, 0.9], [0.48, 0.8], [0.26, 0.94]], 0.05); }); }], ['s', q => { q.E(0, -0.2, 0.24, 0.27); q.M(() => q.E(0.78, -0.24, 0.13, 0.22, -0.2)); }]]],
  regalo: ['Regalo', 0.98, [['a', q => { q.c.fillRect(-0.78, -0.12, 1.56, 1.06); q.C(c => K.roundRect(c, -0.92, -0.42, 1.84, 0.38, 0.05)); }], ['s', q => { q.c.fillRect(-0.15, -0.42, 0.3, 1.36); q.M(() => q.S(0.15, c => { c.moveTo(0, -0.48); c.bezierCurveTo(0.2, -1, 0.74, -1, 0.6, -0.66); c.bezierCurveTo(0.5, -0.5, 0.2, -0.48, 0, -0.48); })); }]]],
  magdalena: ['Magdalena', 0.9, [['s', q => q.P([[-0.6, 0.12], [0.6, 0.12], [0.42, 0.94], [-0.42, 0.94]], 0.06)], ['a', q => { q.E(0, -0.02, 0.8, 0.3); q.E(0, -0.32, 0.58, 0.27); q.E(0, -0.58, 0.32, 0.2); }], ['cl', q => { for (const [x, y, g] of [[-0.4, 0, 0.5], [0.1, 0.05, -0.4], [0.5, -0.06, 0.8], [-0.2, -0.32, -0.6], [0.26, -0.36, 0.4]]) q.E(x, y, 0.045, 0.12, g); }], ['e', q => q.E(0, -0.82, 0.15)]]],
  camara: ['Cámara', 1.3, [['n', q => { q.C(c => K.roundRect(c, -1.22, -0.58, 2.44, 1.5, 0.2)); q.C(c => K.roundRect(c, -0.44, -0.9, 0.88, 0.5, 0.12)); }], ['c', q => { q.E(0, 0.2, 0.54); q.E(0.9, -0.26, 0.11); }], ['a', q => q.H(0, 0.22, 0.66)]]],
  ancla: ['Ancla', 0.86, [['n', q => { q.S(0.14, c => c.arc(0, -0.72, 0.17, 0, 7)); q.T([[0, -0.52], [0, 0.82]], 0.17); q.T([[-0.42, -0.34], [0.42, -0.34]], 0.16); q.S(0.17, c => { c.moveTo(-0.72, 0.24); c.quadraticCurveTo(-0.6, 0.84, 0, 0.86); c.quadraticCurveTo(0.6, 0.84, 0.72, 0.24); }); q.M(() => q.P([[0.72, 0.06], [0.5, 0.36], [0.84, 0.4]], 0.04)); }], ['a', q => q.H(0, 0.16, 0.5)]]],
  copo: ['Copo de nieve', 1, [['s', q => q.V(6, () => { q.T([[0, 0], [0, -0.88]], 0.13); q.T([[-0.24, -0.74], [0, -0.5], [0.24, -0.74]], 0.12); })], ['a', q => q.H(0, 0.02, 0.5)]]],
  encaje: ['Encaje', 1, [['s', q => { const R = (l, d) => q.S(l, c => c.arc(-0.96, -0.96, d, 0, Math.PI / 2)); q.C(c => { c.moveTo(-0.96, -0.96); c.arc(-0.96, -0.96, 0.42, 0, Math.PI / 2); }); R(0.09, 0.78); R(0.09, 1.36); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI / 2; q.S(0.08, c => c.arc(-0.96 + 1.6 * Math.cos(a), -0.96 + 1.6 * Math.sin(a), 0.19, a - 1.5, a + 1.5)); } }], ['a', q => { for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI / 2; q.H(-0.96 + 1.07 * Math.cos(a), -0.96 + 1.07 * Math.sin(a), 0.34, a + Math.PI / 2); } }]]],
  casa: ['Nuestra casa', 1, [['s', q => q.c.fillRect(-0.68, -0.2, 1.36, 1.12)], ['a', q => { q.P([[-0.94, -0.12], [0, -0.92], [0.94, -0.12]], 0.08); }], ['c', q => { q.C(c => K.roundRect(c, -0.2, 0.34, 0.4, 0.58, 0.05)); q.H(0, 0.04, 0.4); }]]] };
/* pinta una lista de dibujos iguales de una vez (una pasada por capa) */
function amoPinta(F, Lz, k, sitios, col, como = {}) { const d = AMO_DIB[k] || BEB_DIB[k]; if (!d || !sitios.length) return; const cl = Math.abs(amoLum(col.c) - amoLum(col.p)) < 0.13 ? 's' : 'c';
  for (const [rol, fn] of d[2]) Lz.pon(como[rol] || (rol === 'cl' ? cl : rol), F.draw(c => { for (const s of sitios) { const h = s.t / 2; c.save(); c.translate(s.x, s.y); if (s.g) c.rotate(s.g); c.scale(s.esp ? -h : h, h); fn(amoQ(c, 0.5 / h)); c.restore(); } })); }
/* máscaras por papel; lo último que se pinta tapa lo anterior */
function amoLienzo(F) { const M = {}, X = {}; return { M, X, pon(rol, m, extra) { for (const k of Object.keys(M)) { const q = M[k]; if (k !== rol) for (let i = 0; i < q.length; i++) if (m[i]) q[i] = 0; } if (rol === 'p') return; if (extra) X[rol] = extra; M[rol] = M[rol] ? or(M[rol], m) : m; }, todo: () => or(F.blank(), ...Object.values(M)), corta(m) { for (const k of Object.keys(M)) M[k] = and(M[k], m); } }; }
/* tabla de sumas: dice al momento si un rectángulo cae entero dentro de la máscara */
function amoTabla(F, A) { const w = F.w, h = F.h, T = new Int32Array((w + 1) * (h + 1)); for (let j = 0; j < h; j++) { let s = 0; for (let i = 0; i < w; i++) { s += A[j * w + i] ? 0 : 1; T[(j + 1) * (w + 1) + i + 1] = T[j * (w + 1) + i + 1] + s; } }
  return (x0, y0, x1, y1) => { const a = Math.floor(x0 * F.res + w / 2), b = Math.floor(y0 * F.res + h / 2), c = Math.ceil(x1 * F.res + w / 2), d = Math.ceil(y1 * F.res + h / 2); if (a < 0 || b < 0 || c > w || d > h) return false; return T[d * (w + 1) + c] - T[b * (w + 1) + c] - T[d * (w + 1) + a] + T[b * (w + 1) + a] === 0; }; }

/* ---- texto ---- una fila = trozos seguidos (texto o corazón) sobre la misma línea. Medidas por 1 mm de letra */
function amoFila(segs, k = 1, o = {}) { let x = 0, top = Infinity, bot = -Infinity; const q = segs.map((s, i) => { let r; if (s.cor) { const h = measure(['H'], s.f).h; r = { ...s, w: h * 1.04, top: -h, bot: 0 }; } else if (s.ic) { const h = measure(['H'], s.f).h * 1.12; r = { ...s, w: h * (BEB_ICW[s.ic] || 1), top: -h * 0.95, bot: h * 0.05, lado: h }; } else { const m = measure([s.t], s.f); r = { ...s, w: m.w, top: m.top, bot: m.bot }; } if (i) x += s.sep ?? 0.26; r.x = x + r.w / 2; x += r.w; top = Math.min(top, r.top); bot = Math.max(bot, r.bot); return r; }); return { q, k, w: x * k, h: (bot - top) * k, top, bot, ...o }; }
const AMO_UNE = { amp: '&', mas: '+', cor: '♥', y: 'y', no: '' };
/* las maneras de colocar los nombres: en una línea o uno debajo de otro */
function amoNombres(p) {
  const f = font(p.fuente), f2 = font(p.fuente2), may = t => p.mayus ? t.toUpperCase() : t, a = may(String(p.nombre1 || '').trim()), b = may(String(p.nombre2 || '').trim()), u = AMO_UNE[p.union] ?? '&', out = [];
  const l2 = String(p.linea2 || '').trim() ? [amoFila([{ t: String(p.linea2).trim(), f: f2, rol: 'n' }], 0.46 * (p.tamLinea2 || 100) / 100, { sep: 1.25 })] : [];
  if (!a && !b) return l2.length ? [[{ ...l2[0], k: 1, w: l2[0].w / l2[0].k, h: l2[0].h / l2[0].k }]] : [];
  if (!a || !b) return [[amoFila([{ t: a || b, f, rol: 'n' }]), ...l2]];
  if (p.filas !== 'tres') out.push([amoFila(u === '♥' ? [{ t: a, f, rol: 'n' }, { cor: 1, f, rol: 'a' }, { t: b, f, rol: 'n' }] : [{ t: [a, u, b].filter(Boolean).join(' '), f, rol: 'n' }]), ...l2]);
  if (p.filas !== 'una') out.push([amoFila([{ t: a, f, rol: 'n' }]), ...(u ? [amoFila([u === '♥' ? { cor: 1, f, rol: 'a' } : { t: u, f, rol: 'a' }], 0.66)] : []), amoFila([{ t: b, f, rol: 'n' }]), ...l2]); if (out.length > 1) out[1].tres = true;
  return out;
}
/* reparte una frase en 1, 2, 3 o 4 líneas parecidas */
function amoParrafo(t, f, antes = [], max = 4) { const w = String(t).trim().split(/\s+/).filter(Boolean), out = []; if (!w.length) return antes.length ? [antes] : [];
  for (let n = 1; n <= Math.min(max, w.length); n++) { let L = Math.max(...w.map(x => x.length)), ls; for (; ; L++) { ls = ['']; for (const x of w) { const q = ls[ls.length - 1]; if (q && q.length + 1 + x.length > L) ls.push(x); else ls[ls.length - 1] = q ? q + ' ' + x : x; } if (ls.length <= n) break; } if (ls.length < n) continue; out.push([...antes, ...ls.map(x => amoFila([{ t: x, f, rol: 'n' }]))]); } return out; }
/* busca la letra más grande con la que caben las filas (y el dibujo) dentro de la zona A */
function amoEncaja(F, A, opciones, dib, o = {}) {
  const bb = bbox(F, A); if (!bb || !opciones.length) return null; const cabe = amoTabla(F, A); let mejor = null;
  const plan = (fs, s, cx, cy) => { let y = 0, W = 0; const ys = fs.map((f, i) => { if (i) y += 0.24 * s * Math.max(0.55, Math.min(f.k, fs[i - 1].k)) * (f.sep || 1); const y0 = y; y += f.h * s; W = Math.max(W, f.w * s); return y0; }); let Hc = y, dy = 0, dx = 0; const ds = [];
    if (dib) { const lado = dib.pos === 'izq' || dib.pos === 'ambos', k = dib.tam / 100; let dh = lado ? Hc * (dib.pos === 'ambos' ? 0.34 : 0.92) * k : 1.35 * s * k, dw = dh * dib.r; const lim = lado ? W * 0.72 * k : Math.max(W, 2 * s) * 1.15 * Math.max(1, k); if (dw > lim) { dw = lim; dh = dw / dib.r; }
      if (lado) { const g = 0.36 * s, n = dib.pos === 'ambos' ? 2 : 1; dx = n === 1 ? (dw + g) / 2 : 0; const Ht = Math.max(Hc, dh); dy = (Ht - Hc) / 2; ds.push({ x: cx + dx - W / 2 - g - dw / 2, y: cy, w: dw, h: dh }); if (n === 2) ds.push({ x: cx + W / 2 + g + dw / 2, y: cy, w: dw, h: dh, esp: true }); Hc = Ht; }
      else { const g = 0.3 * s, ar = dib.pos === 'arriba'; const Ht = Hc + g + dh; ds.push({ x: cx, y: cy - Ht / 2 + (ar ? dh / 2 : Hc + g + dh / 2), w: dw, h: dh }); dy = ar ? dh + g : 0; Hc = Ht; } }
    const y0 = cy - Hc / 2 + dy; return { s, fs, filas: fs.map((f, i) => ({ f, x: cx + dx, y: y0 + ys[i], w: f.w * s, h: f.h * s })), ds }; };
  const vale = r => r.filas.every(q => cabe(q.x - q.w / 2, q.y, q.x + q.w / 2, q.y + q.h)) && r.ds.every(q => cabe(q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2));
  const xs = [0, -0.08, 0.08, -0.16, 0.16].map(t => bb.cx + t * bb.bw), ys = [0, -0.05, 0.05, -0.1, 0.1, -0.16, 0.16, -0.22, 0.22, -0.28, 0.28].map(t => bb.cy + t * bb.bh);
  /* en «auto», los nombres van uno debajo de otro; en una línea, si el dibujo va encima o si así salen mucho más grandes */
  const elige = opciones.some(f => f.tres), linea = o.linea || !!dib && dib.pos === 'arriba';
  for (const fs of opciones) for (const cx of o.centrado ? [0] : xs) for (const cy of ys) { let lo = 0, hi = o.max || bb.bh * 0.62; const pen = (elige && !!fs.tres === linea ? 0.5 : 1) * (fs.peso || 1) * (1 - 0.12 * Math.abs(cx - bb.cx) / bb.bw - 0.12 * Math.abs(cy - bb.cy) / bb.bh); if (mejor && !vale(plan(fs, mejor.nota / pen, cx, cy))) continue;
    for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (vale(plan(fs, m, cx, cy))) lo = m; else hi = m; } if (lo * pen > (mejor ? mejor.nota : 0)) mejor = { nota: lo * pen, s: lo, fs, cx, cy }; }
  if (!mejor || !(mejor.s > 0.3)) return null; return plan(mejor.fs, mejor.s * (o.tam || 100) / 100, mejor.cx, mejor.cy);
}
/* amoEncaja mide cada fila como una caja. Aquí se agranda hasta donde cabe la letra de verdad, que puede meterse entre los adornos de las esquinas o en la curva del corazón */
function amoCrece(F, A, r) {
  const cajas = [...r.filas.map(q => [q.x - q.w / 2, q.y, q.x + q.w / 2, q.y + q.h]), ...r.ds.map(q => [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2])], x0 = Math.min(...cajas.map(q => q[0])), y0 = Math.min(...cajas.map(q => q[1])), x1 = Math.max(...cajas.map(q => q[2])), y1 = Math.max(...cajas.map(q => q[3])), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, G = frame(x1 - x0 + 2, y1 - y0 + 2, { margin: 0, res: 4, maxPx: 700 }), bb = bbox(F, A), pts = [];
  const L = amoLienzo(G), mv = q => ({ ...q, x: q.x - cx, y: q.y - cy }); amoEscribe(G, L, { ...r, filas: r.filas.map(mv) }); const T = or(G.blank(), L.todo(), ...r.ds.map(q => G.rectC(q.x - cx, q.y - cy, q.w, q.h, q.h * 0.2)));
  for (let j = 0; j < G.h; j += 2) for (let i = 0; i < G.w; i += 2) if (T[j * G.w + i]) pts.push((i + 0.5 - G.w / 2) / G.res, (j + 0.5 - G.h / 2) / G.res);
  const entra = (g, a, b) => { for (let k = 0; k < pts.length; k += 2) { const i = Math.round((pts[k] * g + a) * F.res + F.w / 2), j = Math.round((pts[k + 1] * g + b) * F.res + F.h / 2); if (i < 0 || j < 0 || i >= F.w || j >= F.h || !A[j * F.w + i]) return false; } return true; };
  const as = [0, 0.03, -0.03, 0.06, -0.06, 0.1, -0.1].map(t => t * bb.bw), bs = [0, 0.03, -0.03, 0.06, -0.06, 0.1, -0.1, 0.14, -0.14].map(t => t * bb.bh);
  for (let g = 1.9; g > 1.02; g -= 0.04) for (const b of bs) for (const a of as) { const X = a + (bb.cx + cx) / 2, Y = b + (bb.cy + cy) / 2; if (!entra(g, X, Y)) continue; const e = q => ({ ...q, x: (q.x - cx) * g + X, y: (q.y - cy) * g + Y, w: q.w * g, h: q.h * g }); return { ...r, s: r.s * g, filas: r.filas.map(e), ds: r.ds.map(e) }; }
  return r;
}
/* texto que se puede imprimir: si hay trazos más finos de lo que saca la boquilla (letras finas y pequeñas), se engorda toda la palabra lo justo, sin cegar los huecos */
function amoTexto(F, t, f, k, x, y) {
  const con = b => F.text([t], f, k, x, y, b ? { bold: b } : {}), pocos = M => K.count(sub(M, K.open(F, M, 0.22))) < K.count(M) * 0.05, a = con(0.2); if (pocos(a) && K.count(sub(a, K.open(F, a, 0.3))) < K.count(a) * 0.05) return con(0);
  const tope = Math.max(0.2, Math.min(0.5, measure(['H'], f).h * k * 0.1)); for (const b of [0.28, 0.36, 0.44]) if (b >= tope) break; else { const M = con(b); if (pocos(M)) return M; } return con(tope);
}
const AMO_ROL = ['p', 'n', 'a', 's', 'c', 'e'], AMO_S = { n: 0 };
/* deja que los nombres de esta rejilla se puedan colocar a mano */
const amoSit = (F, p, k = 1) => { if (p.sitio) recSitios(F, p, k, 'a' + AMO_S.n++ + '_'); };
/* texto curvado: c es lo que sube (o baja, si es negativo) el centro, en mm */
const amoCurva = (F, t, f, z, x, y, c) => { const m = measure([t], f), n = m.w * z * 1.04, R = n * n / (8 * Math.abs(c)) + Math.abs(c) / 2, d = -(m.top + m.bot) / 2 * z, A = F.arcText(t, f, z, x, y + d + (c > 0 ? R : -R), R, c > 0 ? false : 'base'), pocos = M => K.count(sub(M, K.open(F, M, 0.22))) < K.count(M) * 0.05; for (const b of [0, 0.1, 0.14, 0.18]) { const M = b ? dilate(F, A, b) : A; if (pocos(M)) return M; } return dilate(F, A, 0.22); };
/* tu imagen girada: se reparte en colores recta, en su hoja, y luego cada color se pasa a la pieza con su giro */
function amoImg(F, p, x, y, h, g, esp) {
  const w = h * Math.max(0.25, Math.min(4, p.img.width / p.img.height || 1)), A = frame(w + 4, h + 4, { margin: 1, res: F.res * 1.2 }), c = IMK(A, p, 0, 0, w, h, false), C = Math.cos(g), N = Math.sin(g), R = Math.hypot(w, h) / 2 + 1, lim = (v, n) => Math.max(1, Math.min(n - 1, Math.round(v))), x0 = lim((x - R) * F.res + F.w / 2, F.w), x1 = lim((x + R) * F.res + F.w / 2, F.w), y0 = lim((y - R) * F.res + F.h / 2, F.h), y1 = lim((y + R) * F.res + F.h / 2, F.h);
  const pasa = m => { const M = F.blank(); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const a = (i + 0.5 - F.w / 2) / F.res - x, b = (j + 0.5 - F.h / 2) / F.res - y, u = (a * C + b * N) * (esp ? -1 : 1), v = b * C - a * N, q = Math.floor(u * A.res + A.w / 2), t = Math.floor(v * A.res + A.h / 2); if (q >= 0 && t >= 0 && q < A.w && t < A.h && m[t * A.w + q]) M[j * F.w + i] = 1; } return M; };
  return c ? c.capas.map(q => ({ m: pasa(q.m), hex: q.hex })) : [{ m: pasa(A.image ? A.image(p.img, 0, 0, w, h, { thr: p.umbral ?? 55 }) : A.blank()), hex: null }];
}
/* modo libre: lo que se añade a mano (textos, corazones, dibujos y líneas), delante o detrás de los nombres */
function amoMas(F, Lz, p, col, k, tras) {
  const L = (p.sitio && p.sitio.mas) || []; if (!L.length || !F.els) return; L.forEach((l, i) => { if (!!l.tras !== tras) return; const g = (+l.g || 0) * Math.PI / 180, x = l.x * k, y = l.y * k, rol = l.c ? AMO_ROL[l.c - 1] : null; let M = null, el = { mas: i, tipo: l.t, q: l, x, y, g, c: +l.c || 0, c0: 9 };
    const pon = (m, r) => { Lz.pon(r, m); M = m; el.c0 = AMO_ROL.indexOf(l.t === 'txt' ? 'n' : 'a') + 1; el.c = +l.c || el.c0; };
    if (l.t === 'lin') { const mx = (l.x + l.x2) / 2, my = (l.y + l.y2) / 2, d = Math.hypot(l.x2 - l.x, l.y2 - l.y) || 1, nx = (l.y2 - l.y) / d, ny = -(l.x2 - l.x) / d, cv = +l.cv || 0; pon(F.draw(c => { c.lineWidth = Math.max(0.8, (+l.gr || 1.6) * k); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((mx + nx * 2 * cv) * k, (my + ny * 2 * cv) * k, l.x2 * k, l.y2 * k); c.stroke(); }), rol || 'a'); Object.assign(el, { et: 'Línea', x2: l.x2 * k, y2: l.y2 * k, xm: (mx + nx * cv) * k, ym: (my + ny * cv) * k }); }
    else if (l.t === 'cor') { const h = l.h * k, C = recCorEn(F, x, y, h, g), b = Math.max(0.8, h * 0.12); pon(l.r && l.r !== 'lleno' ? ring(F, C, b) : C, rol || 'a'); el.et = 'Corazón'; }
    else if (l.t === 'dib' && l.k === 'propio') { if (!p.img) return; const c = amoImg(F, p, x, y, l.h * k, g, l.esp); M = or(...c.map(q => q.m)); el.et = 'Tu imagen'; if (rol || !c[0].hex) { Lz.pon(rol || 'a', M); if (!rol) el.c = el.c0 = AMO_ROL.indexOf('a') + 1; } else c.forEach((q, j) => Lz.pon('x' + (100 * (i + 1) + j), q.m, { hex: q.hex, nom: 'Tu imagen: color ' + (j + 1) })); }
    else if (l.t === 'dib') { const d = AMO_DIB[l.k] || BEB_DIB[l.k]; if (!d) return; const L2 = amoLienzo(F); amoPinta(F, L2, l.k, [{ x, y, t: l.h * k, g, esp: l.esp }], col); M = L2.todo(); if (rol) Lz.pon(rol, M); else { Lz.pon('p', dilate(F, M, 0.5)); for (const [r, m] of Object.entries(L2.M)) Lz.pon(r, m); } el.et = d[0]; }
    else { const t = String(l.texto || '').trim(); if (!t) { M = F.blank(); el.et = ''; } else { const f = font(/^[\p{Extended_Pictographic}\u200d\ufe0f\s]+$/u.test(t) ? 'emoji' : l.f || p.fuente), m = measure([t], f), z = l.h * k / (m.bot - m.top), cv = (+l.cv || 0) * k; pon(F.con(recMat(x, y, g, 1, 0, 0), () => cv ? amoCurva(F, t, f, z, x, y, cv) : amoTexto(F, t, f, z, x, y)), rol || 'n'); el.et = t; } el.curva = true; }
    if (l.al && K.count(M)) (Lz.alto = Lz.alto || []).push([M, +l.al]); if (l.t !== 'lin') { if (K.count(M)) { const b = recMide(F, M, g); Object.assign(el, { x: b.x, y: b.y, w: b.w, h: b.h }); } else Object.assign(el, { w: 14 * k, h: l.h * k }); } el.M = M; F.els.push(el); });
}
function amoEscribe(F, Lz, r) { const por = {}; for (const q of r.filas) for (const s of q.f.q) { const k = r.s * q.f.k, x = q.x - q.w / 2 + s.x * k, base = q.y - q.f.top * k, cy = base + (s.top + s.bot) / 2 * k; let ro = s.rol; const pinta = q => { if (s.t && +q.cv) return amoCurva(F, s.t, q.f ? font(q.f) : s.f, k, x, cy, +q.cv); if (!s.t || !q.f) return dib(); const f = font(q.f), a = measure([s.t], s.f), b = measure([s.t], f); return amoTexto(F, s.t, f, k * Math.min(a.w / b.w, (a.bot - a.top) / (b.bot - b.top)), x, cy); }, dib = () => s.cor ? F.draw(c => { c.translate(x, base); mesaCorazon(c, -s.top * k); }) : s.ic ? F.draw(c => { c.translate(x, base + (s.top + s.bot) / 2 * k); c.scale(s.lado * k, s.lado * k); bebIcono[s.ic](c); }) : amoTexto(F, s.t, s.f, k, x, cy); let m; if (F.el && !s.ic) { m = F.el(s.t || 'Corazón', pinta, { tipo: s.t ? 'txt' : 'cor', curva: !!s.t }); const e = F.els[F.els.length - 1]; if (e && !e.no) { if (+e.q.al) (Lz.alto = Lz.alto || []).push([e.M, +e.q.al]); e.c0 = AMO_ROL.indexOf(s.rol) + 1; e.c = +e.q.c || e.c0; if (e.c > 1) ro = AMO_ROL[e.c - 1]; } } else m = dib(); por[ro] = or(m, por[ro]); } for (const [k, m] of Object.entries(por)) Lz.pon(k, m); }

/* ---- fondos ---- los de esquina, la guirnalda y las olas se ponen antes que el texto (que los esquiva); los sueltos, después, en los huecos */
const AMO_FONDO = { no: 'Ninguno', corazones: 'Corazoncitos', lunares: 'Lunares', estrellas: 'Estrellas', petalos: 'Pétalos', guirnalda: 'Guirnalda de corazones', olas: 'Olas', circulos: 'Dos círculos', puntilla: 'Puntilla en el borde', 'esq-corazones': 'Corazones en dos esquinas', 'esq-rosas': 'Rosas en dos esquinas', 'esq-ramas': 'Ramas en dos esquinas', 'esq-eucalipto': 'Eucalipto en dos esquinas', 'esq-flores': 'Flores en dos esquinas', 'esq-encaje': 'Encaje en dos esquinas' };
/* sobre: las esquinas se ponen a caballo del borde y la placa crece a su alrededor */
function amoFondoFijo(F, Lz, A0, k, W, H, col, corazon, o = {}) {
  if (k === 'circulos') { let cx = 0; if (o.pozo) { const b = bbox(F, A0); cx = b.cx; W = b.bw; } const h = Math.min(H, W * 0.8); Lz.pon('s', and(A0, F.disk(cx - W * 0.14, -h * 0.05, h * 0.36))); const n = amoLum(col.n), dos = Math.abs(amoLum(col.c) - n) > Math.abs(amoLum(col.e) - n) ? 'c' : 'e'; Lz.pon(dos, and(A0, F.disk(cx + W * 0.16, h * 0.08, h * 0.28))); return; }
  if (k === 'olas') { const h = Math.min(H * 0.26, 16), b = bbox(F, A0), y = b.y1 - h; for (const [rol, dy, f, g] of [['s', 0, 0, 0.32], ['e', h * 0.48, 1.6, 0.26]]) Lz.pon(rol, and(A0, F.draw(c => { const l = Math.max(12, W / 6); c.beginPath(); c.moveTo(-W, H); for (let x = -W / 2 - 1; x <= W / 2 + 1; x += 0.6) c.lineTo(x, y + dy + g * h * 0.55 * Math.sin(x / l * 2 * Math.PI + f)); c.lineTo(W, H); c.closePath(); c.fill(); }))); return; }
  if (k === 'guirnalda') { const b = bbox(F, A0), x0 = b.x0 + b.bw * 0.05, x1 = b.x1 - b.bw * 0.05, cae = Math.min(b.bh * 0.17, 12), D = K.extreme(F, A0, 'top', x0 - 1, x0 + 1)[1], D2 = K.extreme(F, A0, 'top', x1 - 1, x1 + 1)[1], y0 = Math.max(D, D2) + 0.6, n = Math.max(3, Math.round(b.bw / 15)), t = Math.min(6, b.bw / n * 0.5), y = u => y0 + cae * 4 * u * (1 - u) * 0.6; Lz.pon('n', and(A0, F.draw(c => { c.lineWidth = 0.7; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(x0 + (x1 - x0) * i / 40, y(i / 40)); c.stroke(); }))); for (const s of [0, 1]) amoPinta(F, Lz, 'corazon', [...Array(n)].map((_, i) => ({ i, u: (i + 0.5) / n })).filter(q => q.i % 2 === s).map(q => ({ x: x0 + (x1 - x0) * q.u, y: y(q.u) + t * 0.55, t })), s ? { ...col } : col); return; }
  if (k === 'puntilla') { const M = F.draw(c => { for (const l of K.traceLoops(F, erode(F, A0, 0.4), 0.05)) { let r = 0; for (let i = 0; i < l.length; i++) { const [x0, y0] = l[i], [x1, y1] = l[(i + 1) % l.length], d = Math.hypot(x1 - x0, y1 - y0); while (r < d) { c.beginPath(); c.arc(x0 + (x1 - x0) * r / d, -(y0 + (y1 - y0) * r / d), 0.75, 0, 7); c.fill(); r += 3; } r -= d; } } }); Lz.pon('s', M); return; }
  /* esquinas: el primer punto de la diagonal donde cabe el adorno */
  const t0 = Math.min(W, H) * (o.esc || (o.sobre ? 0.27 : 0.34)) * (o.tam || 100) / 100, D = K.edt(F, K.inv(F, A0)), dist = (x, y) => { const i = Math.round(x * F.res + F.w / 2), j = Math.round(y * F.res + F.h / 2); return i >= 0 && j >= 0 && i < F.w && j < F.h ? Math.sqrt(D[j * F.w + i]) / F.res : 0; }, sit = [];
  for (const [sx, sy] of corazon && !o.sobre ? [[-1, -1], [1, -1]] : [[-1, -1], [1, 1]]) if (o.sobre) { for (let u = 0; u < 0.9; u += 0.01) { const x = sx * W / 2 * (1 - u), y = sy * H / 2 * (1 - u); if (dist(x, y) > 0.2) { sit.push({ x: x + sx * t0 * (o.fuera ?? 0.08), y: y + sy * t0 * (o.fuera ?? 0.08), sx, sy, t: t0 }); break; } } } else busca: for (const f of [1, 0.8, 0.62]) for (let u = 0; u < 0.4; u += 0.02) { const x = sx * W / 2 * (1 - u), y = sy * H / 2 * (1 - u); if (dist(x, y) >= t0 * f * 0.4) { sit.push({ x, y, sx, sy, t: t0 * f }); break busca; } }
  /* la esquina que taparía el agujero no se pone */
  if (o.evita) { const [hx, hy, hr] = o.evita; for (let i = sit.length; i--;) { const { x, y, sx, sy, t } = sit[i], u = (hx - x) * -sx, v = (hy - y) * -sy, d = Math.min(Math.hypot(u - Math.max(0, Math.min(0.9 * t, u)), v), Math.hypot(u, v - Math.max(0, Math.min(0.9 * t, v)))); if (d < 0.28 * t + hr + 1.5) sit.splice(i, 1); } }
  const pon = (d, dx, dy, tt, g = 0) => amoPinta(F, Lz, d, sit.map(s => ({ x: s.x - s.sx * dx * s.t, y: s.y - s.sy * dy * s.t, t: tt * s.t, g: g * s.sx * s.sy, esp: s.sx < 0 })), col);
  const ec = (dx, dy, tt, a, como) => amoPinta(F, Lz, 'corazon', sit.map(s => ({ x: s.x - s.sx * dx * s.t, y: s.y - s.sy * dy * s.t, t: tt * s.t, g: a * s.sx * s.sy })), col, como);
  if (k === 'esq-corazones') { ec(0.6, -0.1, 0.36, -0.35, { a: 's' }); ec(-0.12, 0.62, 0.36, 0.45, { a: 's' }); ec(0, 0, 0.72, 0.3); ec(0.98, -0.02, 0.22, 0.25); ec(0.02, 0.98, 0.22, -0.3); if (!o.sobre || o.esc) ec(0.52, 0.42, 0.2, 0.1); }
  else if (k === 'esq-rosas') { pon('rama', 0.46, -0.12, 0.62, 1.45); pon('rama', -0.1, 0.5, 0.56, 3); pon('rosa', 0, 0, 0.74); }
  else if (k === 'esq-ramas') { pon('rama', 0.4, -0.12, 0.92, 1.35); pon('rama', -0.12, 0.42, 0.92, 3.1); }
  else if (k === 'esq-eucalipto') { pon('eucalipto', 0.4, -0.12, 0.98, 1.4); pon('eucalipto', -0.12, 0.42, 0.98, 3.05); }
  else if (k === 'esq-encaje') amoPinta(F, Lz, 'encaje', sit.map(s => ({ x: s.x - s.sx * 0.2 * s.t, y: s.y - s.sy * 0.2 * s.t, t: s.t * 1.15, g: s.sy > 0 ? Math.PI : 0, esp: s.sx * s.sy < 0 })), col);
  else { pon('rama', 0.44, -0.1, 0.5, 1.4); pon('flor', 0, 0, 0.62); pon('margarita', -0.1, 0.54, 0.38); }
  if (!o.sobre) Lz.corta(A0);
}
/* de varios tamaños y girados, repartidos por donde haya sitio sin pisar nada (siempre igual para las mismas medidas) */
function amoFondoSuelto(F, Lz, libre, k, W, H, col) {
  const m = Math.min(W, H), t0 = Math.max(3.4, Math.min(5.5, m * 0.075)), t1 = Math.max(t0 + 1, Math.min(10, m * 0.14)), D = K.edt(F, K.inv(F, libre)), rnd = K.rng(7), l = [], g = [[], [], []], sep = Math.max(1.4, Math.min(2.6, m * 0.035)), que = [1, 0.35, 0.7, 0.15, 0.5, 0];
  const hueco = (x, y) => { const i = Math.round(x * F.res + F.w / 2), q = Math.round(y * F.res + F.h / 2); return i >= 0 && q >= 0 && i < F.w && q < F.h ? Math.sqrt(D[q * F.w + i]) / F.res : 0; };
  /* cada tamaño prueba un buen rato antes de pasar al siguiente: así también entran los grandes en las franjas estrechas */
  for (let z = 0, falla = 0; falla < 9 && l.length < 90; z++) { const t = t0 + (t1 - t0) * (falla > 5 ? 0 : que[z % que.length]); let ok = false; for (let n = 0; n < 420 && !ok; n++) { const x = (rnd() - 0.5) * (F.W - 2), y = (rnd() - 0.5) * (F.H - 2); if (hueco(x, y) < t * 0.54 || l.some(q => Math.hypot(q.x - x, q.y - y) < 0.54 * (q.t + t) + sep)) continue; l.push({ x, y, t, g: (rnd() - 0.5) * 1.1 }); ok = true; } falla = ok ? 0 : falla + 1; }
  l.sort((a, b) => a.y - b.y || a.x - b.x).forEach((q, n) => g[[0, 1, 2, 1, 0, 2][n % 6]].push(q));
  const R = (rol, l, fn) => l.length && Lz.pon(rol, F.draw(c => { for (const s of l) { c.save(); c.translate(s.x, s.y); c.rotate(s.g); const h = s.t / 2; c.scale(h, h); fn(amoQ(c, 0.5 / h)); c.restore(); } }));
  if (k === 'corazones') { R('a', [...g[0], ...g[2].filter((q, i) => i % 2)], q => q.H(0, 0, 1.9)); R('s', [...g[1], ...g[2].filter((q, i) => !(i % 2))], q => q.H(0, 0, 1.9)); }
  else if (k === 'lunares') { R('a', g[0], q => q.E(0, 0, 0.66)); R('s', g[1], q => q.E(0, 0, 0.66)); R('e', g[2], q => q.E(0, 0, 0.66)); }
  else if (k === 'estrellas') { R('s', g[0], q => q.P(K.star(5, 0.95, 0.42), 0.08)); R('c', g[1].filter((q, i) => i % 2), q => q.P(K.star(5, 0.95, 0.42), 0.08)); R('c', g[1].filter((q, i) => !(i % 2)), q => q.E(0, 0, 0.36)); R('s', g[2], q => q.P(K.star(4, 1, 0.34), 0.08)); }
  else { R('a', g[0], q => q.E(0, 0, 0.44, 0.9)); R('s', [...g[1], ...g[2]], q => q.E(0, 0, 0.44, 0.9)); }
}
const AMO_SUELTO = new Set(['corazones', 'lunares', 'estrellas', 'petalos']);

/* o.crece: los nombres, tan grandes como deje la letra de verdad. o.franja: ancho de la franja de los fondos repartidos */
/* o.pozo: lo que se quita es un hueco sin salida (portavelas): ni línea alrededor ni fondo que lo rodee. Es la zona que queda para el diseño */
/* placa con su diseño. o.bloques: zonas de texto ([x0, y0, x1, y1]); o.pinta: lo propio de cada regalo (devuelve lo que el texto debe esquivar); o.quita: ventanas y agujeros */
/* en piezas pequeñas, el doble de detalle: las letras finas salen con el borde limpio */
const amoFino = (k = 2) => ({ res: K.QUALITY.res * k });
function amoPlaca(p, W, H, o = {}) {
  const sobre = !!(o.sobre && /^esq-/.test(p.fondo || '')) && (o.forma || p.forma) !== 'contorno', ex = sobre ? Math.min(W, H) * (o.esq || 0.27) * (p.tamDib || 100) / 100 * 0.75 + 4 : 0, pad = (o.pad || 0) + ex, F = o.F || frame(W + 2 + 2 * ex + 2 * (o.padX || 0), H + 2 + 2 * pad, amoFino(o.fino)), col = amoCol(p), Lz = amoLienzo(F), avisos = [], forma = o.forma || p.forma || 'redondo', cont = forma === 'contorno', S0 = o.S || (cont ? F.rectC(0, 0, W, H) : amoForma(F, forma, W, H));
  if (!o.fijo) amoSit(F, p); const mf = Math.max(0.5, Math.min(1.9, Math.min(W, H) / 70)), bd = cont ? 'no' : p.borde || 'no', dob = [1.1 * mf, Math.max(0.8, 1.2 * mf), Math.max(0.8, 0.7 * mf), Math.max(0.6, 0.65 * mf)], ocupa = { no: 0, fina: 1.5 * mf + Math.max(0.7, 0.9 * mf), ancha: mf + Math.max(1.2, 2 * mf), doble: dob[0] + dob[1] + dob[2] + dob[3] }[bd], mar = Math.max(ocupa + (bd === 'no' ? 0 : 0.7 + 0.3 * mf), o.mar ?? { no: 2.6, fina: 4.2, ancha: 4.8, doble: 0 }[bd] * Math.min(mf, 1.3)), quita = o.quita ? o.quita(F, S0) : null; let S = quita ? sub(S0, quita) : S0;
  const linea = T => { const an = (i, w) => ring(F, erode(F, T, i), w); if (bd === 'fina') Lz.pon('n', an(1.5 * mf, Math.max(0.7, 0.9 * mf))); else if (bd === 'ancha') Lz.pon('n', an(mf, Math.max(1.2, 2 * mf))); else if (bd === 'doble') { Lz.pon('n', an(dob[0], dob[1])); Lz.pon('n', an(dob[0] + dob[1] + dob[2], dob[3])); } };
  if (o.rodea && quita) { linea(S); if (Lz.M.n) Lz.M.n = and(close(F, Lz.M.n, 0.3), S); } else linea(S0); if (quita && bd !== 'no' && !o.rodea && !o.pozo) Lz.pon('n', and(sub(dilate(F, quita, 1.2 + 0.6 * mf), dilate(F, quita, 0.6)), erode(F, S0, 1)));
  let A = erode(F, o.rodea ? S : S0, mar); if (quita) A = sub(A, dilate(F, quita, 2.6)); const A0 = A;
  const suelto = !cont && !o.sinFondo && !o.pinta && AMO_SUELTO.has(p.fondo), banda = suelto ? o.banda || (o.franja || Math.max(4.6, Math.min(12, Math.min(W, H) * (forma === 'corazon' ? 0.07 : 0.15)))) : 0; if (suelto) A = and(A, o.banda ? F.rect(-W / 2 + banda, -F.H, W / 2 - banda, F.H) : erode(F, o.pozo ? S0 : S, banda + 0.8));
  if (o.pinta) { const q = o.pinta(F, Lz, A, col); if (q) A = sub(A, q); }
  const fondo = cont || o.sinFondo ? 'no' : p.fondo || 'no'; if (fondo !== 'no' && !AMO_SUELTO.has(fondo)) { const L2 = amoLienzo(F); const esq = /^esq-/.test(fondo); const mar0 = fondo === 'olas' && bd === 'no' ? (quita ? sub(S0, dilate(F, quita, 2.6)) : S0) : null; amoFondoFijo(F, L2, sobre ? S0 : mar0 ? mar0 : o.entero && /^(guirnalda|olas|circulos)$/.test(fondo) ? o.entero : o.pozo && /^(guirnalda|circulos)$/.test(fondo) ? and(A, F.rect(...o.pozo)) : A, fondo, W, H, col, forma === 'corazon', { sobre, pozo: o.pozo, tam: esq ? p.tamDib : 100, esc: o.esq, fuera: o.fuera, evita: o.evita && o.evita() }); const T = L2.todo();
    if (sobre) { for (const h of [2, 4, 7, 11, 18]) { S = fillHoles(F, close(F, or(S0, dilate(F, T, 1.2 + 0.8 * mf)), h)); if (components(F, S, 1).length < 2) break; } if (quita) S = sub(S, quita); Lz.pon('p', dilate(F, T, 0.7)); }
    for (const [k, m] of Object.entries(L2.M)) Lz.pon(k, sobre ? m : and(m, mar0 || A)); if (fondo !== 'circulos') A = sub(A, dilate(F, T, 1.3)); }
  const propio = p.dibujo === 'propio' && p.img, dk = propio ? { r: Math.max(0.3, Math.min(3, p.img.width / p.img.height || 1)) } : AMO_DIB[p.dibujo] ? { r: AMO_DIB[p.dibujo][1] } : null;
  if (!o.fijo) amoMas(F, Lz, p, col, 1, true);
  for (const b of o.bloques || [{ opciones: amoNombres(p), dib: true }]) { if (!b.opciones.length) continue; let Z = A; if (b.zona) Z = and(A, F.rect(...b.zona)); let pos = b.pos || p.posDib || 'izq'; if (forma === 'corazon' && !b.pos && (pos === 'izq' || pos === 'ambos')) pos = 'abajo';
    const pon = ops => { const r = amoEncaja(F, Z, ops, b.dib && dk ? { r: dk.r, tam: (p.tamDib || 100) * (b.kDib || 1), pos } : null, { tam: b.tam || p.tamNombre || 100, centrado: b.centrado !== undefined ? b.centrado : sobre, max: b.max, linea: fondo === 'olas' || fondo === 'guirnalda' }); return r && (o.crece || sobre || forma === 'corazon') && b.dib && !o.pinta && (p.tamNombre || 100) >= 100 ? amoCrece(F, Z, r) : r; }, xmin = r => Math.min(...r.filas.map(q => measure(['x'], q.f.q[0].f).h * r.s * q.f.k)); let r = null;
    /* en la punta del corazón cabe poco: la segunda línea se encoge para que los nombres salgan grandes, mientras se pueda imprimir */
    if (forma === 'corazon' && !o.bloques && String(p.linea2 || '').trim()) for (const t of [0.55, 0.7, 0.85]) { r = pon(amoNombres({ ...p, tamLinea2: (p.tamLinea2 || 100) * t })); if (r && xmin(r) >= 1.5) break; r = null; }
    r = r || pon(b.opciones); if (!r) { avisos.push('Algún texto no cabe: acórtalo o sube la medida.'); continue; }
    amoEscribe(F, Lz, r); if (r.ds.length) { if (propio) for (const d of r.ds) { const c = IMK(F, p, d.x, d.y, d.w, d.h, false); if (c) c.capas.forEach((q, i) => Lz.pon('x' + i, q.m, { hex: q.hex, nom: 'Tu dibujo: color ' + (i + 1) })); else Lz.pon('a', F.image(p.img, d.x, d.y, d.w, d.h, { thr: p.umbral })); } else amoPinta(F, Lz, p.dibujo, r.ds.map(d => ({ x: d.x, y: d.y, t: d.h, esp: d.esp })), col); }
    if (xmin(r) < 1.5) avisos.push('Hay letras muy pequeñas: quizá no salgan limpias con boquilla de 0,4.'); }
  if (!o.fijo) amoMas(F, Lz, p, col, 1, false);
  if (cont) S = amoSilueta(F, Lz.todo(), 3 * mf + 0.6); else if (AMO_SUELTO.has(fondo)) { let L = sub(suelto && bd === 'no' ? erode(F, S, 0.9) : suelto ? erode(F, S, ocupa + 0.6) : A0, dilate(F, or(Lz.todo(), quita || F.blank()), 1.3)); if (o.huecos) L = and(L, o.huecos(F, banda)); else if (suelto) L = sub(L, erode(F, o.pozo ? S0 : S, Math.max(o.crece ? 12 : 0, banda * 1.75)));   /* alrededor: el centro queda limpio */ amoFondoSuelto(F, Lz, L, fondo, W, H, col); }
  if (quita && !cont) for (const k of Object.keys(Lz.M)) Lz.M[k] = sub(Lz.M[k], dilate(F, quita, 0.4)); const bb = bbox(F, S); return { F, S, Lz, col, bb, yb: bb.y1, avisos: [...new Set(avisos)] };
}
/* contorno de una sola pieza alrededor de un dibujo */
function amoSilueta(F, T, o) { for (const r of [4, 7, 11, 16, 24, 34]) { const S = fillHoles(F, close(F, dilate(F, T, o), r)); if (components(F, S, 1).length < 2) return S; } const S = fillHoles(F, close(F, dilate(F, T, o), 6)); return mesaUne(F, S, components(F, S, 1)[0] || S, () => true, 5); }
/* deja un hueco entre colores que se tocan (se lo quita al más grande): para imprimir en un solo color o en piezas sueltas */
function amoSepara(F, M, h) { const ks = Object.keys(M).filter(k => K.count(M[k])).sort((a, b) => K.count(M[b]) - K.count(M[a])), out = {}; ks.forEach((k, i) => { const r = ks.slice(i + 1).map(q => M[q]); if (!r.length) { out[k] = M[k]; return; }
    /* las astillas solo se quitan junto al corte: así no se rompen las letras finas */
    const o = or(...r), m = sub(M[k], dilate(F, o, h)); out[k] = or(K.open(F, m, 0.2), sub(m, dilate(F, o, h + 0.8))); }); return out; }

/* ---- piezas ---- saco: grupos de objetos, uno por placa de Bambu */
const amoSaco = () => ({ g: [], pon(nombre, colores, obj) { let q = this.g.find(x => x.nombre === nombre); if (!q) this.g.push(q = { nombre, colores, objs: [] }); q.objs.push(obj); } });
function amoPieza(sc, p, pl, e, o) {
  if (REC_V.px) { for (const e of pl.F.els || []) e.pintado = true; if (pl.F.els && pl.F.els.length) REC_V.caras.push({ F: pl.F, S: pl.S, c: Math.max(1, AMO_ROL.findIndex(k => pl.col[k] === o.colBase) + 1), nombre: o.nombre + (o.id || ''), k: pl.k || 1, els: pl.F.els.filter(e => e.mas == null || !REC_V.caras.length), deco: Object.entries(pl.Lz.M).map(([k, m]) => [m, p.impresion === 'uno' ? 0 : p.impresion === 'una' ? 2 : AMO_ROL.indexOf(k) + 1 || (pl.Lz.X[k] ? 7 + (REC_V.ext.includes(pl.Lz.X[k].hex) ? REC_V.ext.indexOf(pl.Lz.X[k].hex) : REC_V.ext.push(pl.Lz.X[k].hex) - 1) : 0)]) }); return; }
  const { F, S, Lz, col } = pl, rel = p.relieve, id = o.id || '', modo = o.modo || p.impresion || 'ams', [R, t] = o.monta, nom = k => Lz.X[k] ? Lz.X[k].nom : AMO_NOM[k], hex = k => Lz.X[k] ? Lz.X[k].hex : o.col && o.col[k] || col[k], capa = (n, m, c, de = n) => ({ ...LM(n + id, m, c), de });
  const M = Object.fromEntries(Object.entries(Lz.M).map(([k, m]) => [k, and(m, S)]).filter(([, m]) => K.count(m))), base = o.nombreBase || 'Placa', capas = [];
  let sol = null; const suelta = modo === 'sueltas', prof = Math.max(0.4, Math.min(p.prof || 0.8, e - 0.8, o.prof || 9)), sep = suelta ? amoSepara(F, M, 2 * p.holgura) : null;
  if (o.solido || suelta) { sol = K.maskSolid(F, S, 0, e); if (o.solido) sol = o.solido(sol); if (suelta) for (const m of Object.values(sep)) if (K.count(m)) sol = K.subtract(sol, K.maskSolid(F, dilate(F, m, p.holgura), e - prof, e + 1)); }
  const colB = o.colBase || col.p; capas.push(capa(base, sol ? K.solidMesh(sol) : mesaMalla(F, S, 0, e), colB, o.deBase || base));
  if (modo === 'ams') for (const [k, m] of Object.entries(M)) capas.push(capa(nom(k), mesaMalla(F, m, e, e + rel), hex(k)));
  else if (modo === 'uno') { const m = or(F.blank(), ...Object.values(amoSepara(F, M, 0.6))); if (K.count(m))   /* un hueco entre color y color, para que se distingan */
    capas.push(capa('Diseño', mesaMalla(F, m, e, e + rel), colB, o.deBase || base)); }
  else if (modo === 'una') { const s = Object.values(amoSepara(F, M, 0.5)).filter(m => K.count(m)); if (s.length) capas.push(capa('Diseño', mesaMalla(F, or(...s), e, e + rel), o.col && o.col.n || col.n)); }
  if (Lz.alto && !suelta) Lz.alto.forEach(([m0, al], i) => { const resto = and(m0, S); for (const [k, m] of Object.entries(M)) { const q = and(resto, m); if (K.count(q) / F.res ** 2 > 0.4) capas.push(capa(`Más alto ${i + 1}: ${nom(k)}`, mesaMalla(F, modo === 'una' ? and(q, or(...Object.values(amoSepara(F, M, 0.5)))) : q, e + rel, e + rel + al), modo === 'uno' ? colB : modo === 'una' ? (o.col && o.col.n) || col.n : hex(k), modo === 'uno' ? o.deBase || base : modo === 'una' ? 'Diseño' : nom(k))); } });
  sc.pon(o.grupo || 'Piezas', modo === 'ams' || modo === 'una', mesaObj((o.nombre || base) + id, capas.filter(q => q.mesh.idx.length), o.monta));
  if (suelta) for (const m of Object.values(sep)) for (const q of components(F, m, 1)) { sc.n = (sc.n || 0) + 1; if (K.count(q) / F.res ** 2 < 5) sc.mini = (sc.mini || 0) + 1; }
  if (suelta) for (const [k, m] of Object.entries(sep)) if (K.count(m)) { const mm = mesaMalla(F, m, 0, prof + rel); if (mm.idx.length) sc.pon('Color: ' + nom(k), false, mesaObj(nom(k) + id, [capa(nom(k), mm, hex(k))], [R, t.map((v, i) => v + R[2][i] * (e - prof))])); }
}
/* repite todo y lo reparte en placas. sitio: [ancho, fondo] que ocupa un regalo montado */
function amoFin(sc, p, sitio, note, avisos = [], o = {}) {
  if (REC_V.px) { const c = o.col || amoCol(p); const c0 = REC_V.caras[0], v = recHoja({ ...p, sinBase: true, uno: p.impresion !== 'ams' }, REC_V.caras, null, [...AMO_ROL.map(k => c[k] || c.n), ...REC_V.ext]); if (c0) { const b = bbox(c0.F, c0.S); v.amo = { alto: p.impresion !== 'sueltas', w: b.bw / c0.k, h: b.bh / c0.k, dibs: [...Object.entries({ ...AMO_DIB, ...BEB_DIB }).map(([k, d]) => [k, d[0]]), ['propio', '⬆ Tu logo o imagen']] }; v.soloMover = false; } throw { vista: v }; }
  if (sc.mini) avisos = [...avisos, `${sc.mini} de las ${sc.n} piezas de color ${sc.mini > 1 ? 'son diminutas' : 'es diminuta'}: es más fácil con «Un cambio de filamento».`];
  const n = Math.max(1, Math.round(+p.copias || 1)); if (n > 1) for (const g of sc.g) { const o0 = g.objs.slice(); for (let i = 1; i < n; i++) for (const q of o0) { const S = o.tumbado ? (k => { const cc = Math.ceil(Math.sqrt(n * sitio[1] / sitio[0])) || 1; return [(k % cc) * (sitio[0] + 8), -Math.floor(k / cc) * (sitio[1] + 8)]; }) : k => mesaSitio(k, n, ...sitio), [a, b] = S(i), [c, d] = S(0), id = ' · ' + (i + 1); g.objs.push({ ...q, nombre: q.nombre + id, capas: q.capas.map(l => ({ ...l, name: l.name + id, de: l.de || l.name, mesh: mesaCopia(l.mesh) })), monta: [q.monta[0], [q.monta[1][0] + a - c, q.monta[1][1] + b - d, q.monta[1][2]]] }); } }
  const suel = /^Color: /, junta = l => l.length ? [{ nombre: l.map(g => g.nombre).join(' y '), colores: l[0].colores, objs: l.flatMap(g => g.objs) }] : [], placas = [...junta(sc.g.filter(g => g.colores)), ...junta(sc.g.filter(g => !g.colores && !suel.test(g.nombre))), ...sc.g.filter(g => suel.test(g.nombre))];
  return { ...mesaSalida(placas, note + (avisos.length ? ' ' + avisos.join(' ') : '')), ...o };
}
const amoMm = v => String(Math.round(v * 10) / 10).replace('.', ',');
const amoComo = (p, e) => p.impresion === 'uno' ? ' Va todo de un solo color: el diseño se lee por el relieve.' : p.impresion === 'una' ? mesaCambio(e, ' el diseño') : p.impresion === 'sueltas' ? ` En piezas sueltas: cada color va en su placa y se mete a presión en su hueco (${String(Math.round(p.holgura * 100) / 100).replace('.', ',')} mm de holgura por lado). Con letras pequeñas cuesta: mejor nombres grandes y sin segunda línea.` : '';
const amoCabe = (W, H, foto) => { if (W > 244 || H > 244) throw new Error(`Con estas medidas sale de ${W.toFixed(0)} × ${H.toFixed(0)} mm y no cabe en la cama de 256 mm. ${foto ? 'Baja el tamaño o elige una foto más pequeña.' : 'Baja el tamaño o las medidas.'}`); };
const amoCil = (x, y, z0, z1, r, lados = 40) => K.keep(K.keep(K.mf().Manifold.cylinder(z1 - z0, r, r, lados)).translate([x, y, z0]));

/* base con ranura para dejar una placa de pie. Añade la lengüeta a la placa y devuelve cómo se monta */
const amoPieW = (forma, w) => Math.max(18, Math.min(150, w * (['ovalo', 'circulo', 'capsula', 'nube', 'corazon', 'hexagono', 'hoja', 'piedra'].includes(forma) ? 0.42 : 0.6)));
const AMO_HB = 12, AMO_LEN = 8;
function amoDePie(sc, p, pl, e, o = {}) {
  const { F, S, bb } = pl, yb = pl.yb, tw = o.tw || amoPieW(p.forma, bb.bw), alto = bb.bh, D = o.D || Math.max(26, Math.min(62, alto * 0.36)), L = o.L || tw + 14, h = p.holgura; let y = yb; const fila = v => { const j = Math.round(v * F.res + F.h / 2 - 0.5), a = Math.round((-tw / 2) * F.res + F.w / 2), b = Math.round(tw / 2 * F.res + F.w / 2); for (let i = a; i < b; i++) if (!S[j * F.w + i]) return false; return true; };
  if (!o.recta) for (y -= 0.3; y > yb - alto * 0.45 && !fila(y);) y -= 0.4; pl.S = or(S, F.rect(-tw / 2, y - 0.6, tw / 2, yb + AMO_LEN)); const yS = o.yS || 0;
  let sol = K.subtract(mesaCaja(L, D, o.HB || AMO_HB, o.r || 4), mBox(-tw / 2 - h - 0.1, yS - e / 2 - h, (o.HB || AMO_HB) - AMO_LEN - 0.4, tw / 2 + h + 0.1, yS + e / 2 + h, 99)); if (o.base) sol = o.base(sol);
  sc.pon(o.grupo || 'Base', false, mesaObj('Base', [{ ...LM('Base', K.solidMesh(sol), pl.col.p), de: 'Base' }], [MESA_RECTO, [0, 0, 0]]));
  return { monta: [MESA_PIE, [0, yS + e / 2, (o.HB || AMO_HB) + yb]], D, L, alto: alto + (o.HB || AMO_HB) };
}
const amoTumbada = [MESA_RECTO, [0, 0, 0]];

/* esquinas que sobresalen: en las placas son grandes y van casi dentro; en el corazón, más pequeñas y a caballo del borde */
const amoEsq = (p, forma = p.forma) => ({ sobre: p.sobresale, ...(forma === 'corazon' ? {} : { esq: 0.38, fuera: -0.2 }) });
/* un corazón no se estira a lo ancho */
const amoMed = p => { if (p.forma !== 'corazon') return [p.ancho, p.alto]; const w = Math.min(p.ancho, p.alto * 1.2); return [w, w * 0.92]; };
/* 1. corazón (o placa) con los nombres */
function gAmorCorazon(p) {
  mesaCSG(); const W = p.ancho, H = p.formaC === 'corazon' ? W * 0.92 : p.alto, e = p.grosor, sc = amoSaco(), pl = amoPlaca(p, W, H, { forma: p.formaC, pad: p.cinta ? 12 : 0, ...amoEsq(p, p.formaC) });
  if (p.cinta) { const h = holeTab(pl.F, pl.S, 'arriba', p.dCinta, undefined, undefined, Math.abs(pl.bb.cx) > 0.6 ? -pl.bb.cx / (pl.bb.bw / 2) / 0.85 * 100 : 0); pl.S = h.base; if (h.clear) pl.Lz.corta(sub(K.inv(pl.F, pl.F.blank()), h.clear)); }
  amoCabe(pl.bb.bw, pl.bb.bh); amoPieza(sc, p, pl, e, { nombre: 'Regalo', monta: amoTumbada }); return amoFin(sc, p, [W, H], `Mide ${amoMm(pl.bb.bw)} × ${amoMm(pl.bb.bh)} mm. Se imprime tumbado y sin soportes.` + amoComo(p, e), pl.avisos, { tumbado: true });
}
/* 2. llavero: el agujero va dentro de la placa */
function gAmorLlavero(p) {
  mesaCSG(); const [W, H] = amoMed(p), e = p.grosor, sc = amoSaco(), r = p.dAg / 2, k = p.forma === 'contorno'; let c = null;
  /* el agujero, lo más al borde que deja una pared de 3 mm */
  const agujero = (F, S) => { const D = K.edt(F, K.inv(F, S)), lim = ((r + 3) * F.res) ** 2, arr = p.agujero === 'arriba'; let q = Infinity;
    for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (D[j * F.w + i] >= lim) { const x = (i + 0.5 - F.w / 2) / F.res, y = (j + 0.5 - F.h / 2) / F.res, v = arr ? y + 3 * Math.abs(x) : (p.agujero === 'der' ? -x : x) + 0.4 * Math.abs(y); if (v < q) { q = v; c = [x, y]; } }
    return c ? F.disk(c[0], c[1], r) : null; };
  const pl = amoPlaca(p, W, H, k ? { pad: 12, padX: 14 } : { quita: agujero, rodea: true, evita: () => c && [c[0], c[1], r], ...amoEsq(p), mar: { no: 2.2, fina: 3.4, ancha: 3.2, doble: 4.2 }[p.borde] });
  if (k) { const h = holeTab(pl.F, pl.S, p.agujero, p.dAg); pl.S = h.base; if (h.clear) pl.Lz.corta(sub(K.inv(pl.F, pl.F.blank()), h.clear)); }
  amoPieza(sc, p, pl, e, { nombre: 'Llavero', monta: amoTumbada }); return amoFin(sc, p, [pl.bb.bw, pl.bb.bh], `Llavero de ${amoMm(pl.bb.bw)} × ${amoMm(pl.bb.bh)} mm. Se imprime tumbado y sin soportes.` + amoComo(p, e), pl.avisos, { tumbado: true });
}
/* 3. corazón partido en dos llaveros que encajan */
function gAmorPartido(p) {
  /* el corte baja recto desde el hueco de arriba, hace un zigzag de dos dientes y sale a un lado de la punta: la punta se queda en la mitad izquierda */
  if (/^esq-/.test(p.fondo || '')) p = { ...p, fondo: 'no', dibujo: p.dibujo === 'no' ? 'corazon' : p.dibujo };   /* en media pieza no caben dos esquinas: un corazón debajo de cada nombre */
  mesaCSG(); const W = p.ancho, H = W * 0.92, e = p.grosor, sc = amoSaco(), F = frame(W + 2, H + 2, amoFino()), T = F.shape('corazon', 0, 0, W, H), r = p.dAg / 2, pts = [[0, -0.62], [0, -0.13], [0.06, -0.02], [-0.06, 0.08], [0.06, 0.18], [-0.06, 0.28], [0.12, 0.45], [0.3, 0.63]].map(([x, y]) => [x * W, y * H]);
  const lado = s => F.draw(c => { c.beginPath(); c.moveTo(s * 2 * W, -2 * H); c.lineTo(0, -2 * H); pts.forEach(q => c.lineTo(...q)); c.lineTo(0.3 * W, 2 * H); c.lineTo(s * 2 * W, 2 * H); c.closePath(); c.fill(); }), corte = F.draw(c => { c.lineWidth = 2 * p.holgura; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.stroke(); }), av = [], col = amoCol(p), mar = { no: 2, fina: 3.4, ancha: 3.4, doble: 4.8 }[p.borde]; let caja = null;
  for (const [s, n, id] of [[-1, p.nombre1, ''], [1, p.nombre2, ' 2']]) { const S = and(T, sub(lado(s), corte)), y = -H / 2 + r + 2.6 + W * 0.02, pl = amoPlaca(p, W, H, { F, S, franja: 3, crece: true, entero: erode(F, T, mar), quita: G => G.disk(s * W * 0.25, y, r), rodea: true, mar, bloques: [{ opciones: amoNombres({ ...p, nombre1: n, nombre2: '' }), dib: true, pos: 'abajo' }] });
    av.push(...pl.avisos); const q = pl.bb; caja = caja ? [Math.min(caja[0], q.x0), Math.min(caja[1], q.y0), Math.max(caja[2], q.x1), Math.max(caja[3], q.y1)] : [q.x0, q.y0, q.x1, q.y1]; amoPieza(sc, p, pl, e, { nombre: 'Mitad de ' + (String(n).trim() || (s < 0 ? 'la izquierda' : 'la derecha')), nombreBase: s < 0 ? 'Mitad izquierda' : 'Mitad derecha', id: s < 0 ? '' : ' (2)', colBase: s > 0 && p.dosColores ? col.s : col.p, monta: amoTumbada }); }
  const w = caja[2] - caja[0], h = caja[3] - caja[1]; return amoFin(sc, p, [w, h], `Entero mide ${amoMm(w)} × ${amoMm(h)} mm. Las dos mitades son llaveros y encajan entre sí. Se imprimen tumbadas y sin soportes.` + amoComo(p, e), [...new Set(av)], { tumbado: true });
}
/* 4. cartel de pie */
function gAmorCartel(p) {
  mesaCSG(); const [W, H] = amoMed(p), e = p.grosor, sc = amoSaco(), pl = amoPlaca(p, W, H, { pad: 10, ...amoEsq(p) }), cor = p.forma === 'corazon'; if (cor) { /* la punta se corta y se mete en la base */ const { F } = pl, y = H / 2 - H * 0.13; pl.S = and(pl.S, F.rect(-F.W, -F.H, F.W, y)); pl.Lz.corta(F.rect(-F.W, -F.H, F.W, y - 0.3)); pl.yb = y; pl.bb = bbox(F, pl.S); }
  const b = amoDePie(sc, p, pl, e, cor ? { r: 9, tw: W * 0.26, L: W * 0.7 } : { r: 9 }); amoCabe(pl.bb.bw, pl.bb.bh + AMO_LEN); amoPieza(sc, p, pl, e, { nombre: 'Cartel', grupo: 'Cartel', monta: b.monta });
  return amoFin(sc, p, [W, b.D], `De pie mide ${amoMm(pl.bb.bw)} mm de ancho y ${amoMm(b.alto)} de alto. La placa entra ${AMO_LEN} mm en la ranura de la base.` + amoComo(p, e), pl.avisos);
}
/* 5. palabra grande con los nombres debajo. ♥ dentro de la palabra es un corazón */
function gAmorLove(p) {
  mesaCSG(); const W = p.ancho, e = p.grosor, f = font(p.otraFuente ? p.fuenteP : p.fuente), col = amoCol(p), pal = [...(String(p.palabra || '').trim() || 'L♥VE')], cap = measure(['H'], f).h, o = p.contorno, av = [];
  /* cada letra se arrima a la anterior hasta dejar un hueco parejo entre los trazos (no entre las cajas), así entran más grandes */
  const hc = 0.88, Q = 40, res = 3, h0 = Q * 2.4, medio = h0 * 0.62, q = pal.map(ch => { if (!ch.trim()) return { ch, w: 0.3 * Q }; const m = ch === '♥' ? null : measure([ch], f), w = ch === '♥' ? Q * hc * 1.06 : m.w * Q / cap, G = frame(w + 4, h0, { margin: 0, res, maxPx: 900 }), M = ch === '♥' ? G.draw(k => { k.translate(0, medio - h0 / 2 - 0.04 * Q); mesaCorazon(k, Q * hc); }) : G.text([ch], f, Q / cap, 0, medio - h0 / 2 + (m.top + m.bot) / 2 * Q / cap), iz = [], de = [];
    for (let r = 0; r < G.h; r++) { let a = Infinity, b = -Infinity; for (let i = 0; i < G.w; i++) if (M[r * G.w + i]) { if (a === Infinity) a = i; b = i; } iz.push((a + 0.5 - G.w / 2) / G.res); de.push((b + 0.5 - G.w / 2) / G.res); } return { ch, m, w, iz, de, R: G.res }; });
  let x = 0, ant = null; for (const k of q) { if (!k.iz) { x += k.w; ant = null; continue; } if (!ant) k.x = x + k.w / 2; else { let d = -Infinity; const v = Math.round(0.07 * Q * k.R); for (let r = 0; r < k.iz.length; r++) if (isFinite(k.iz[r])) for (let t = Math.max(0, r - v); t <= Math.min(ant.de.length - 1, r + v); t += 2) if (isFinite(ant.de[t])) d = Math.max(d, ant.de[t] - k.iz[r]); k.x = Math.max(ant.x + d + 0.06 * Q, ant.x + ant.w / 2 + k.w / 2 - 0.3 * Math.min(ant.w, k.w)); } x = k.x + k.w / 2; ant = k; }
  const con = q.filter(k => k.iz), x0 = Math.min(...con.map(k => k.x - k.w / 2)), x1 = Math.max(...con.map(k => k.x + k.w / 2)), s = Math.min((W - 2 * o) / (x1 - x0), p.altoMax / Q), hP = Q * s, an = (x1 - x0) * s;
  const zN = Math.max(16, hP * 0.95), F = frame(W + 4, 2 * (hP / 2 + zN + 3 * o + 12)), Lz = amoLienzo(F), base = hP / 2 - zN * 0.3; let T = F.blank(), H = F.blank();
  for (const k of con) { const cx = (k.x - (x0 + x1) / 2) * s; if (k.ch === '♥') H = or(H, F.draw(c => { c.translate(cx, base - 0.04 * hP); mesaCorazon(c, hP * hc); })); else T = or(T, F.text([k.ch], f, hP / cap, cx, base + (k.m.top + k.m.bot) / 2 * hP / cap)); }
  T = close(F, T, 0.5); Lz.pon('a', T); Lz.pon(p.corOtro ? 's' : 'a', H); if (!p.corOtro) Lz.M.a = close(F, Lz.M.a, 0.5); const y1 = bbox(F, Lz.todo()).y1 + o, an2 = Math.max(Math.min(W * 0.86, an * 0.88), 30), nn = amoNombres({ ...p, filas: 'una' });
  /* los nombres suben hasta quedar a un contorno y pico de la palabra, medido entre los trazos; la segunda línea queda ya en la lengüeta que baja a la base */
  const r = amoEncaja(F, F.rect(-an2 / 2, y1, an2 / 2, y1 + zN), nn, null, { tam: p.tamNombre }); if (r) { const L2 = amoLienzo(F); r.filas.forEach((k, i, l) => { if (i) k.y -= l[0].y - y1; }); r.filas[0].y = y1; amoEscribe(F, L2, r); const A = or(T, H), B = L2.todo(), v = Math.round(o * 0.6 * F.res), pie = [], alto = []; let hueco = Infinity;
    for (let i = 0; i < F.w; i++) { let q = -1, w = -1; for (let k = F.h - 1; k >= 0; k--) if (A[k * F.w + i]) { q = k; break; } for (let k = 0; k < F.h; k++) if (B[k * F.w + i]) { w = k; break; } pie.push(q); alto.push(w); }
    for (let i = 0; i < F.w; i++) if (alto[i] >= 0) for (let k = Math.max(0, i - v); k <= Math.min(F.w - 1, i + v); k++) if (pie[k] >= 0) hueco = Math.min(hueco, alto[i] - pie[k]);
    if (isFinite(hueco)) { const sube = hueco / F.res - 1.15 * o; r.filas.forEach(k => { k.y -= sube; }); } amoSit(F, p); amoMas(F, Lz, p, col, 1, true); amoEscribe(F, Lz, r); amoMas(F, Lz, p, col, 1, false); } else if (nn.length) av.push('Los nombres no caben: acórtalos o sube el ancho.');
  const todo = Lz.todo(), b0 = bbox(F, todo), yb = b0.y1 + o, tw = Math.max(30, Math.min(W * 0.62, an2 * 0.76)), yT = r ? r.filas[0].y + r.filas[0].h * 0.6 : y1, pieS = F.rect(-tw / 2, yT, tw / 2, yb), D = dilate(F, todo, o), abajo = F.rect(-F.W, -F.H, F.W, yb);
  /* contorno pegado a cada letra, como una pegatina: solo se cierran las rendijas */
  let S = null; for (const q of [1, 2, 3.5, 6]) { S = and(or(close(F, D, q), pieS), abajo); if (components(F, S, 1).length < 2) break; }
  /* si la palabra se agarra a los nombres por muy poco sitio, se rellena el centro para que no se parta */
  const f0 = Math.round((base - 0.06 * hP) * F.res + F.h / 2), f1 = Math.round(yT * F.res + F.h / 2); let agarre = Infinity; for (let k = f0; k <= f1; k++) { let n = 0; for (let i = 0; i < F.w; i++) if (S[k * F.w + i]) n++; agarre = Math.min(agarre, n / F.res); }
  if (agarre < W * 0.24 || components(F, S, 1).length > 1) S = fillHoles(F, or(and(close(F, or(D, F.rect(-tw / 2, base - hP * 0.12, tw / 2, yT)), 2.5), abajo), pieS));
  /* fuera los agujeritos: solo quedan los huecos que se ven */
  for (const h of components(F, sub(fillHoles(F, S), S), 1)) if (K.count(h) / F.res ** 2 < 25) S = or(S, h);
  const pl = { F, S, Lz, col, bb: bbox(F, S), yb, avisos: av }, sc = amoSaco(), b = amoDePie(sc, p, pl, e, { tw: tw - 3, L: tw + 23, r: 9 }); amoCabe(pl.bb.bw, pl.bb.bh + AMO_LEN); amoPieza(sc, p, pl, e, { nombre: 'Letrero', grupo: 'Letrero', monta: b.monta });
  return amoFin(sc, p, [W, b.D], `De pie mide ${amoMm(pl.bb.bw)} mm de ancho y ${amoMm(b.alto)} de alto. Todo va en una pieza que entra en la ranura de la base.` + amoComo(p, e), av);
}
/* 6 a 9. marcos de foto: la foto va en una bandeja aparte, con patas que entran por detrás de la ventana */
const AMO_FOTO = { insta: ['Instantánea 54 × 86 mm', 54, 86], f6: ['6 × 9 cm', 60, 90], f9: ['9 × 13 cm', 90, 130], f10: ['10 × 15 cm', 100, 150], propia: ['Otro tamaño', 0, 0] }, AMO_VENTANA = { corazon: 'Corazón', recta: 'Recta', arco: 'Arco', ovalo: 'Óvalo' };
/* lo mínimo que mide el marco: la foto con su bandeja y, si hay nombres, sitio debajo */
const AMO_BAN = { cl: 0.4, rb: 4.4, g: 6.4, bor: 5.2 };
function amoMarcoMin(p, [cs, fs], hay = amoNombres({ union: 'amp', filas: 'auto', ...AMO_EST0, ...p }).length > 0) {
  const fo = AMO_FOTO[p.foto] || AMO_FOTO.insta; let fw = fo[1] || +p.fotoW, fh = fo[2] || +p.fotoH; if (p.tumbada) [fw, fh] = [fh, fw]; const { cl, rb, g, bor } = AMO_BAN, TW = fw + 2 * (cl + rb), TH = fh + 2 * (cl + rb), W = Math.ceil(cs * TW + (cs - 1) * g + 2 * bor), h = fs * TH + (fs - 1) * g + 2 * bor;
  return { fw, fh, W, H: Math.ceil(h + (hay ? Math.max(16, Math.min(Math.max(21, Math.min(40, 21 + (fh - 86) * 0.15)), 235 - h)) : 0)) };
}
function gAmorFoto(p, o) {
  const sinOlas = p.fondo === 'olas' && amoNombres(p).length > 0; if (sinOlas) p = { ...p, fondo: 'no' };
  if (p.filas === 'auto' && (p.dibujo === 'no' || p.posDib === 'arriba' || p.posDib === 'abajo')) p = { ...p, filas: 'una' };
  mesaCSG(); const mn = amoMarcoMin(p, o.rej), hay = amoNombres(p).length > 0, { fw, fh } = mn, [cs, fs] = o.rej, e = p.impresion === 'sueltas' ? Math.max(3.6, p.grosor) : p.grosor, { cl, rb, g: G, bor } = AMO_BAN, TW = fw + 2 * (cl + rb), TH = fh + 2 * (cl + rb), PZ = 1.2, RE = 0.8, PA = 2, sc = amoSaco();
  /* sin nombres, el marco de serie se queda en lo justo para la foto */
  const altoP = !hay && p.marcoH === amoMarcoMin(p, o.rej, true).H ? mn.H : p.marcoH || 0, vw = p.ventana === 'corazon' ? Math.min(fw - 6, (fh - 6) / 0.92) : fw - 6, vh = p.ventana === 'corazon' ? Math.min(fh - 6, vw * 1.17) : fh - 6, ga = cs * TW + (cs - 1) * G, gh = fs * TH + (fs - 1) * G, W = Math.max(mn.W, p.marcoW || 0), pieN = mn.H - gh - 2 * bor; let arr = bor + Math.max(0, altoP - mn.H) / 2, H = 0, F = null, S = null; const forma = p.formaM, sobre = !!p.sobresale && /^esq-/.test(p.fondo || '');
  const esq = L => Math.min(0.34, 26 / L);
  /* baja las fotos hasta que las bandejas queden tapadas por la forma elegida */
  for (let it = 0; it < 60; it++) { const fin = arr + gh + bor; H = Math.max(altoP, fin + Math.min(pieN, Math.max(hay ? 16 : 0, 235 - fin))); if (H > 250) break; const L = Math.min(W, H), ex = sobre ? L * esq(L) * (p.tamDib || 100) / 100 * 0.75 + 4 : 0; F = frame(W + 2 + 2 * ex, H + 2 + 2 * ex + (o.pie ? 20 : 24), { ...amoFino(), maxPx: Math.min(K.QUALITY.maxPx, 1100) }); S = amoForma(F, forma === 'feston' ? 'ondas' : forma, W, H, 0, Math.min((W - ga) / 2, arr)); const cabe = amoTabla(F, erode(F, S, 0.4)); if (cabe(-ga / 2, -H / 2 + arr, ga / 2, -H / 2 + arr + gh)) break; arr += 2; }
  amoCabe(W, H + (o.pie ? AMO_LEN : 8), true); const cen = []; for (let j = 0; j < fs; j++) for (let i = 0; i < cs; i++) cen.push([-ga / 2 + TW / 2 + i * (TW + G), -H / 2 + arr + TH / 2 + j * (TH + G)]);
  const quita = Q => { let m = Q.blank(); for (const [x, y] of cen) m = or(m, p.ventana === 'corazon' ? Q.shape('corazon', x, y, vw, vh) : p.ventana === 'ovalo' ? Q.shape('ovalo', x, y, vw, vh) : p.ventana === 'arco' ? shift(Q, amoForma(Q, 'arco', vw, vh), x, y) : Q.rectC(x, y, vw, vh, 3)); return m; }, yv = cen[cen.length - 1][1] + vh / 2;
  const pl = amoPlaca(p, W, H, { F, S, forma, quita, rodea: true, sobre, esq: esq(Math.min(W, H)), fuera: -0.2, banda: 11.5, huecos: (Q, b) => sub(Q.rect(-W, -H, W, H), Q.rect(-W / 2 + b + 0.8, -H, W / 2 - b - 0.8, H)), bloques: hay ? [{ opciones: amoNombres(p), dib: true, centrado: false, zona: [-W / 2, cen[cen.length - 1][1] + (fh - 6) / 2 + 2, W / 2, H / 2] }] : [] }); if (sobre && Math.max(pl.bb.bw, pl.bb.bh + 8) > 244) return gAmorFoto({ ...p, sobresale: false }, o);   /* si por las esquinas no cabe en la cama, se quedan dentro */
  const patas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * (fw / 2 + cl + rb / 2), b * (fh / 2 - 4)]), agu = s => { for (const [x, y] of cen) for (const [a, b] of patas) s = K.subtract(s, amoCil(x + a, -y + b, -1, PA + 0.3, 1.9 + p.holgura)); return s; };
  let monta, D = 10, alto = H; if (o.pie) { const b = amoDePie(sc, p, pl, e, { D: Math.max(34, Math.min(74, H * 0.36)), yS: 0, r: 9 }); monta = b.monta; D = b.D; alto = b.alto; } else { if (o.anilla) { /* la anilla va a medias dentro del marco: no puede partirse */ const r = p.dAg / 2, y = K.extreme(F, pl.S, 'top', -1, 1)[1], h = F.disk(0, y, r); pl.S = sub(or(pl.S, F.disk(0, y, r + 3)), h); pl.Lz.corta(sub(K.inv(F, F.blank()), F.disk(0, y, r + 0.8))); pl.bb = bbox(F, pl.S); } monta = [MESA_PIE, [0, 0, H / 2]]; }
  amoPieza(sc, p, pl, e, { nombre: 'Marco', grupo: 'Marco', nombreBase: 'Marco', solido: agu, prof: e - 2.6, monta });
  cen.forEach(([x, y], i) => { let b = K.subtract(mesaCaja(TW, TH, PZ + RE, 2.5), mBox(-fw / 2 - cl, -fh / 2 - cl, PZ, fw / 2 + cl, fh / 2 + cl, 9)); b = K.union([b, ...patas.map(([u, v]) => amoCil(u, v, PZ, PZ + RE + PA, 1.9))]); const id = cen.length > 1 ? ' ' + (i + 1) : ''; sc.pon(cen.length > 1 ? 'Bandejas' : 'Bandeja', false, mesaObj('Bandeja' + id, [{ ...LM('Bandeja' + id, K.solidMesh(b), pl.col.p), de: 'Bandeja' }], [MESA_PIE, [monta[1][0] + x, monta[1][1] + PZ + RE, monta[1][2] - y]])); });
  const ref = cen.map(([x, y]) => { const m = K.solidMesh(mBox(x - fw / 2, 0.05, monta[1][2] - y - fh / 2, x + fw / 2, 0.3, monta[1][2] - y + fh / 2)); K.translateMesh(m, 0, monta[1][1]); return { name: 'Foto', color: '#A9C4D6', mesh: m }; });
  return amoFin(sc, p, [W, D], `Marco de ${amoMm(W)} × ${amoMm(H)} mm${o.pie ? ` (${amoMm(alto)} de alto con la base)` : ''} para ${cen.length > 1 ? cen.length + ' fotos' : 'una foto'} de ${amoMm(fw)} × ${amoMm(fh)} mm. Pon la foto en la bandeja y mete sus cuatro patas en los agujeros de detrás del marco. Imprime el marco con el dibujo hacia arriba y la bandeja con las patas hacia arriba, sin soportes. La foto que se ve es de muestra.` + amoComo(p, e), [...pl.avisos, ...(sinOlas ? ['Las olas no se ponen aquí: con los nombres no queda sitio.'] : [])], p.copias > 1 ? {} : { ref });
}
/* 10. portavelas LED: un bloque tumbado con el hueco de la vela a la izquierda y el dibujo y los nombres a la derecha */
function gAmorVela(p) {
  mesaCSG(); const n = Math.max(1, Math.min(3, Math.round(p.velas || 1))), dv = p.dVela + 2, paso = dv + 5, H = Math.max(p.alto, dv + 10), W = Math.max(p.ancho, H + 30) + (n - 1) * paso, e = p.grosor + p.hVela, sc = amoSaco(), r = dv / 2, x0 = -W / 2 + Math.min(H / 2, r + 14), xs = [...Array(n)].map((_, i) => x0 + i * paso), xt = xs[n - 1] + r + 3.6; amoCabe(W, H);
  const pozos = (F, k = 0) => or(...xs.map(x => F.disk(x, 0, r + k))), pl = amoPlaca(p, W, H, { forma: p.formaV, ...amoEsq(p, p.formaV), esq: 0.5, quita: F => pozos(F), pozo: [xt, -H, W, H], evita: () => [x0, 0, r + 6], bloques: [{ opciones: amoNombres(p), dib: true, centrado: false, zona: [xt, -H, W, H] }] });
  if (H > p.alto) pl.avisos.push(`Con esa vela hacen falta ${amoMm(H)} mm de fondo: se ha hecho más grande.`);
  pl.S = or(pl.S, pozos(pl.F, 0.5)); amoCabe(pl.bb.bw, pl.bb.bh);
  amoPieza(sc, p, pl, e, { nombre: 'Portavelas', monta: amoTumbada, solido: s => { for (const x of xs) s = K.subtract(s, amoCil(x, 0, p.grosor, e + 1, r, 96)); return s; } });
  return amoFin(sc, p, [pl.bb.bw, pl.bb.bh], `Mide ${amoMm(pl.bb.bw)} × ${amoMm(pl.bb.bh)} mm y ${amoMm(e)} mm de alto. Para ${n > 1 ? n + ' velas' : 'una vela'} de té LED de ${amoMm(p.dVela)} mm: el hueco es de ${amoMm(dv)} mm para que entre y salga bien. Solo LED: una llama de verdad derrite el plástico. Se imprime tumbado y sin soportes.` + amoComo(p, e), pl.avisos, { tumbado: true });
}
/* 11. calendario con un corazón en vuestro día */
const AMO_MES = { es: ['Español', 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre', 'L M X J V S D'], eu: ['Euskera', 'urtarrila otsaila martxoa apirila maiatza ekaina uztaila abuztua iraila urria azaroa abendua', 'A A A O O L I'], ca: ['Catalán', 'gener febrer març abril maig juny juliol agost setembre octubre novembre desembre', 'Dl Dt Dc Dj Dv Ds Dg'], gl: ['Gallego', 'xaneiro febreiro marzo abril maio xuño xullo agosto setembro outubro novembro decembro', 'L M M X V S D'],
  en: ['Inglés', 'January February March April May June July August September October November December', 'M T W T F S S'], fr: ['Francés', 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre', 'L M M J V S D'], de: ['Alemán', 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember', 'M D M D F S S'], it: ['Italiano', 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre', 'L M M G V S D'],
  pt: ['Portugués', 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro', 'S T Q Q S S D'], nl: ['Neerlandés', 'januari februari maart april mei juni juli augustus september oktober november december', 'M D W D V Z Z'], pl: ['Polaco', 'styczeń luty marzec kwiecień maj czerwiec lipiec sierpień wrzesień październik listopad grudzień', 'P W Ś C P S N'] };
function gAmorFecha(p) {
  mesaCSG(); const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(p.fecha || '').trim()); if (!m) throw new Error('Elige una fecha completa: día, mes y año.'); const A = +m[1], Me = +m[2], Di = +m[3], dias = new Date(Date.UTC(A, Me, 0)).getUTCDate(); if (Me < 1 || Me > 12 || Di < 1 || Di > dias) throw new Error('Esa fecha no existe.');
  const id = AMO_MES[p.idioma] || AMO_MES.es, mes = id[1].split(' ')[Me - 1], lun = !!p.lunes, sem = id[2].split(' '), dow = lun ? sem : [sem[6], ...sem.slice(0, 6)], d1 = new Date(Date.UTC(A, Me - 1, 1)).getUTCDay(), off = lun ? (d1 + 6) % 7 : d1, nf = Math.ceil((off + dias) / 7), W = p.ancho, H = W * 126 / 106, e = p.grosor, sc = amoSaco(), f2 = font(p.fuente2), fn = font('montserrat');
  /* de arriba abajo: dibujo, nombres, mes, días de la semana y semanas, todo centrado; los meses de 5 o 6 semanas se aprietan un poco */
  const arco = p.formaM === 'arco', hay = amoNombres(p).length > 0, dib = hay && p.dibujo !== 'no', alN = (dib ? 0.135 : 0) + (hay ? 0.135 : 0), tot = alN + 0.09 + 0.085 + 0.095 * nf, k = H * Math.min(1, (arco ? 0.84 : p.borde === 'doble' ? 0.84 : 0.88) / tot), y0 = -tot * k / 2 + (arco ? H * 0.03 : 0), yM = y0 + k * (alN + 0.045), yS = yM + k * 0.0875, y = j => yS + k * (0.09 + 0.095 * j), yF = y(nf - 1) + k * 0.05, c = W * 0.118, x = i => (i - 3) * c, tit = mes[0].toUpperCase() + mes.slice(1) + ' ' + A; amoCabe(W, H + AMO_LEN);
  const pinta = (F, Lz) => K.separa(0, () => { const cap = measure(['0'], fn).h, s = c * 0.35 / cap, num = (vals, tam, rol) => Lz.pon(rol, or(F.blank(), ...vals.map(([t, a, b]) => F.text([t], fn, tam * s, a, b)))), todos = [], suyo = []; for (let d = 1; d <= dias; d++) { const q = off + d - 1; (d === Di ? suyo : todos).push([String(d), x(q % 7), y(Math.floor(q / 7))]); }
    Lz.pon('a', F.text([tit], f2, Math.min(fitSize([tit], f2, W * 0.6, k * 0.06), k), 0, yM)); num(dow.map((t, i) => [t, x(i), yS]), dow[0].length > 1 ? 0.76 : 0.84, 'a'); num(todos, 1, 'n');
    const [t, a, b] = suyo[0], hc = Math.min(c, k * 0.1); Lz.pon('a', F.draw(q => { q.translate(a, b + hc * 0.52); mesaCorazon(q, hc * 1.04); })); Lz.pon('c', F.text([t], fn, s * 0.84, a, b - hc * 0.03)); return F.rect(-W, yM - k * 0.045, W, yF); });
  const pl = amoPlaca(p, W, H, { pad: 10, forma: p.formaM, ...amoEsq(p, p.formaM), esq: 0.24, fuera: -0.1, pinta, huecos: Q => sub(Q.rect(-W, -H, W, H), Q.rect(-3.7 * c, y0, 3.7 * c, yF)), bloques: hay ? [{ opciones: amoNombres({ ...p, linea2: '', filas: 'una' }), dib: true, kDib: 0.7, pos: 'arriba', centrado: true, zona: [-W * 0.41, y0 - k * 0.02, W * 0.41, y0 + k * alN] }] : [] }), b = amoDePie(sc, p, pl, e, { r: 9 }); amoCabe(pl.bb.bw, pl.bb.bh + AMO_LEN); amoPieza(sc, p, pl, e, { nombre: 'Calendario', grupo: 'Calendario', monta: b.monta });
  return amoFin(sc, p, [W, b.D], `${tit}, con un corazón en el día ${Di}. La placa mide ${amoMm(pl.bb.bw)} × ${amoMm(pl.bb.y1 - pl.bb.y0)} mm, y ${amoMm(b.alto)} de alto con la base.` + amoComo(p, e), pl.avisos);
}
/* 12. flor que no se marchita, con una cinta para los nombres */
function gAmorRosa(p) {
  mesaCSG(); const propio = p.dibujo === 'propio' && p.img, flor = AMO_DIB[p.dibujo] ? p.dibujo : 'rosa', rel = propio ? Math.max(0.3, Math.min(3, p.img.width / p.img.height || 1)) : AMO_DIB[flor][1], H = p.alto, W = p.ancho, e = p.grosor, col = amoCol(p), o = 3, F = frame(W + 4, H + 24), Lz = amoLienzo(F), t = Math.min(H * 0.33, W * 0.8, W * 0.94 / rel) * Math.min(1.25, (p.tamDib || 100) / 100), y0 = -H / 2 + o, yF = y0 + t / 2, yb = H / 2, yC = -H / 2 + H * 0.62, hC = Math.min(H * 0.2, W * 0.4), sc = amoSaco(), tul = flor === 'tulipan';
  const tallo = F.draw(c => { c.lineWidth = Math.max(3.2, H * 0.024); c.beginPath(); c.moveTo(0, yF); c.lineTo(0, yb); c.stroke(); }), hoja = (c, s, y, k) => { c.save(); c.translate(0, y); c.scale(s * k, k); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(0.25, -0.75, 0.8, -1, 1.25, -1.05); c.bezierCurveTo(1.2, -0.45, 0.8, 0.02, 0, 0); c.fill(); c.restore(); }, kh = H * 0.135, yh = [[1, yC - hC / 2 - 1.5], [-1, yC - hC / 2 - H * 0.025], [-1, yb - H * 0.075], [1, yb - H * 0.05]];
  Lz.pon('e', or(tallo, F.draw(c => yh.forEach(([s, y]) => hoja(c, s, y, kh * (tul ? 1.15 : 1)))))); Lz.pon('p', F.draw(c => { for (const [s, y] of yh) { c.lineWidth = 0.8; c.beginPath(); c.moveTo(s * kh * 0.18, y - kh * 0.16); c.quadraticCurveTo(s * kh * 0.6, y - kh * 0.45, s * kh * 0.95, y - kh * 0.8); c.stroke(); } }));
  if (propio) { const q = IMK(F, p, 0, yF, t * rel, t, false); if (q) q.capas.forEach((l, i) => Lz.pon('x' + i, l.m, { hex: l.hex, nom: 'Tu dibujo: color ' + (i + 1) })); else Lz.pon('a', F.image(p.img, 0, yF, t * rel, t, { thr: p.umbral })); } else amoPinta(F, Lz, flor, [{ x: 0, y: yF, t }], col); const a = W / 2 - 1, k = hC * 0.24, cinta = F.draw(c => { c.beginPath(); [[-a, yC - hC / 2 + 1.5], [a, yC - hC / 2 + 1.5], [a - k, yC + 1.5], [a, yC + hC / 2 + 1.5], [-a, yC + hC / 2 + 1.5], [-a + k, yC + 1.5]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); }); Lz.pon('p', dilate(F, cinta, 0.4));
  const av = []; if (p.borde !== 'no') Lz.pon('n', ring(F, erode(F, cinta, 0.6), p.borde === 'ancha' ? 1.6 : 0.9)); const nn = amoNombres({ ...p, filas: 'una' }); if (nn.length) { const r = amoEncaja(F, and(erode(F, cinta, p.borde === 'no' ? 1.8 : 3), F.rect(-a + k + 1.4, -H, a - k - 1.4, H)), nn, null, { tam: p.tamNombre }); amoSit(F, p); amoMas(F, Lz, p, col, 1, true); if (r) amoEscribe(F, Lz, r); else av.push('Los nombres no caben en la cinta: acórtalos o sube el ancho.'); amoMas(F, Lz, p, col, 1, false); }
  Lz.corta(F.rect(-F.W, -F.H, F.W, yb - 0.3)); const pie = F.rect(-13, yb - 5, 13, yb, 1.5), S = and(or(amoSilueta(F, or(Lz.todo(), cinta), o * 0.8), pie), F.rect(-F.W, -F.H, F.W, yb)), pl = { F, S, Lz, col, bb: bbox(F, S), yb, avisos: av }, b = amoDePie(sc, p, pl, e, { recta: true, tw: W * 0.64, L: W * 0.64 + 14, D: Math.max(44, H * 0.375), r: 9 }); amoPieza(sc, p, pl, e, { nombre: 'Flor', grupo: 'Flor', monta: b.monta });
  return amoFin(sc, p, [W, b.D], `De pie mide ${amoMm(b.alto)} mm de alto. La flor es de una pieza y entra en la ranura de la base.` + amoComo(p, e), av);
}
/* 13. candado */
function gAmorCandado(p) {
  mesaCSG(); const W = p.ancho, e = p.grosor, corz = p.cuerpo === 'corazon', hB = corz ? W * 0.92 : p.alto, hA = W * 0.52, es = { ...amoEsq(p, p.cuerpo), ...(corz ? {} : { esq: 0.33 }) }, ex = es.sobre && /^esq-/.test(p.fondo || '') ? Math.min(W, hB) * (es.esq || 0.27) * (p.tamDib || 100) / 100 * 0.75 + 4 : 0, F = frame(W + 4 + 2 * ex, hB + 2 * hA + 4 + 2 * ex, amoFino()), g = W * 0.115, sc = amoSaco(), rx = W * 0.27, y0 = -hB / 2 + (corz ? W * 0.3 : 6), yA = -hB / 2 - hA + (corz ? W * 0.2 : 0) + rx + g / 2;
  const cuerpo = amoForma(F, p.cuerpo, W, hB), arco = l => F.draw(c => { c.lineWidth = l; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-rx, y0); c.lineTo(-rx, yA); c.arc(0, yA, rx, Math.PI, 0); c.lineTo(rx, y0); c.stroke(); });
  const pl = amoPlaca(p, W, hB, { F, S: cuerpo, forma: p.cuerpo, ...es, bloques: [{ opciones: amoNombres(p), dib: true, kDib: 0.85, pos: corz ? 'abajo' : 'arriba' }] }); pl.Lz.pon('s', sub(arco(g - 2.2), dilate(F, or(cuerpo, pl.Lz.todo()), 0.8))); pl.S = or(pl.S, arco(g)); pl.bb = bbox(F, pl.S); amoCabe(pl.bb.bw, pl.bb.bh); amoPieza(sc, p, pl, e, { nombre: 'Candado', monta: amoTumbada });
  return amoFin(sc, p, [pl.bb.bw, pl.bb.bh], `Mide ${amoMm(pl.bb.bw)} × ${amoMm(pl.bb.bh)} mm con el arco. Es de adorno (no se abre): cuélgalo de una cinta o de una anilla por el arco. Se imprime tumbado y sin soportes.` + amoComo(p, e), pl.avisos, { tumbado: true });
}
/* 14. caja con tapa corredera y notas */
const AMO_RAZ = { pareja: ['20 ideas para tu pareja', ['Me haces reír hasta cuando no quiero', 'Contigo cualquier plan es bueno', 'Me guardas siempre el último trozo', 'Tus abrazos lo arreglan todo', 'Cantas en el coche sin vergüenza', 'Me escuchas de verdad', 'Crees en mí cuando yo no', 'Haces el mejor café', 'Me mandas fotos de perros', 'Hueles a casa', 'Eres valiente', 'Bailas conmigo en la cocina', 'Te acuerdas de los detalles', 'Me tapas cuando me duermo', 'Cuidas de los míos', 'Me das paz', 'Tu risa', 'Siempre vuelves con pan', 'Aprendo contigo cada día', 'Porque sí']], familia: ['12 ideas para mamá o papá', ['Siempre estás', 'Tu comida sabe a casa', 'Me enseñaste a no rendirme', 'Tus consejos (aunque proteste)', 'Me llamas para ver si he comido', 'Cuentas las mejores historias', 'Lo arreglas todo', 'Me abrazas fuerte', 'Te ríes con todo el cuerpo', 'Me dejaste equivocarme', 'Eres mi ejemplo', 'Te quiero']], amistad: ['12 ideas para una amistad', ['Contestas a cualquier hora', 'Nuestros audios de diez minutos', 'Te ríes de mis chistes malos', 'Guardas mis secretos', 'Siempre te apuntas', 'Me dices la verdad', 'Compartes las patatas', 'Me sacas de casa', 'Celebras lo mío como tuyo', 'Conoces todas mis caras', 'Sin ti no sería lo mismo', 'Por muchos años más']] };
const amoLineas = (t, max) => { const v = String(t || '').split('\n').map(q => q.trim()).filter(Boolean); return { v: v.slice(0, max), sobran: Math.max(0, v.length - max) }; };
function gAmorCaja(p) {
  /* las notas van de pie, una detrás de otra: la caja mide lo mismo hasta unas 25 y luego crece hacia el fondo */
  mesaCSG(); const { v, sobran } = amoLineas(p.razones, 60), n = Math.max(1, v.length), nw = p.notaW, nh = p.notaH, eN = 1.2, rN = 0.6, paso = eN + rN + 0.4, sc = amoSaco(), col = amoCol(p), hz = p.holgura, w = 3.2, t = 2.4, sue = 2, Li = nw + 2.4, Di = Math.max(nw, n * paso + 3), zL = sue + nh + 1.5, HB = zL + t + hz, b = Di / 2 + 1.2, L = Li + 2 * w, D = Di + 2 * w, enX = (q, x0, x1) => K.keep(K.keep(mPrisma(q, 0, x1 - x0).rotate([90, 0, 90])).translate([x0, 0, 0])); amoCabe(L, D);
  const caja = K.subtract(mesaCaja(L, D, HB, 4), mBox(-Li / 2, -Di / 2, sue, Li / 2, Di / 2, zL + 0.3), enX([[-b - hz, zL], [b + hz, zL], [b - t - 1, HB + 1], [-b + t + 1, HB + 1]], -Li / 2, L));
  sc.pon('Caja', false, mesaObj('Caja', [{ ...LM('Caja', K.solidMesh(caja), col.p), de: 'Caja' }], [MESA_RECTO, [0, 0, 0]]));
  /* la tapa es un trapecio: ancha por abajo, corre por la ranura desde la derecha */
  const x0 = -Li / 2 + hz, x1 = L / 2, TL = x1 - x0, TW = 2 * (b - t), F = frame(TL + 2, 2 * b + 2, amoFino()), pl = amoPlaca({ ...p, sobresale: false }, TL - 7, TW, { F, S: F.rect(-TL / 2 + 0.4, -TW / 2 + 0.4, TL / 2 - 6.6, TW / 2 - 0.4), forma: 'redondo', esq: 0.22, crece: /^esq-/.test(p.fondo || '') }); pl.S = F.rectC(0, 0, TL, 2 * b);
  const perfil = enX([[-b, 0], [b, 0], [b - t, t], [-b + t, t]], -TL / 2, TL / 2), tir = mBox(TL / 2 - 5, -Math.min(11, TW / 3), t - 0.5, TL / 2 - 2, Math.min(11, TW / 3), t + 1.6);
  amoPieza(sc, p, pl, t, { nombre: 'Tapa', grupo: 'Tapa', nombreBase: 'Tapa', prof: 1.2, solido: () => K.union([perfil, tir]), monta: [MESA_RECTO, [(x0 + x1) / 2, 0, zL]] });
  /* montada: tres notas al lado, para leerlas, y las demás en su sitio */
  const av = [...pl.avisos], f = font(p.fuente2), un = p.impresion === 'una' || p.impresion === 'uno' ? p.impresion : 'ams'; v.forEach((q, i) => { const id = ' ' + (i + 1), r = amoPlaca({ ...p, borde: 'no', dibujo: 'no', fondo: 'no', tamNombre: 100 }, nw, nh, { fino: 1.2, fijo: true, forma: 'redondo', mar: 2.4, bloques: [{ opciones: amoParrafo(q, f), max: 6.5 }] }); av.push(...r.avisos); amoPieza(sc, { ...p, relieve: rN }, r, eN, { id, modo: un, nombre: 'Nota', nombreBase: 'Nota', grupo: 'Notas', monta: [MESA_PIE, i < 3 ? [L / 2 + 10 + nw / 2 + i * (nw + 8), 0, nh / 2] : [0, -Di / 2 + 1.5 + (i - 2) * paso, sue + nh / 2 + 0.1]] }); });
  return amoFin(sc, { ...p, copias: 1 }, [L, D], `Caja de ${amoMm(L)} × ${amoMm(D)} × ${amoMm(HB)} mm para ${n} ${n > 1 ? 'notas' : 'nota'} de ${amoMm(nw)} × ${amoMm(nh)}, que van dentro de pie: si escribes muchas, crece. Mete las notas y desliza la tapa desde la derecha.` + (sobran ? ` Máximo 60: sobran ${sobran}.` : '') + amoComo(p, t) + (p.impresion === 'una' ? ` En las notas, el cambio va a los ${amoMm(eN)} mm.` : p.impresion === 'sueltas' ? ' Las notas salen en dos colores: son muy pequeñas para ir en piezas.' : ''), [...new Set(av)]);
}
/* 15. vales */
const AMO_VALE = { pareja: ['Vales para tu pareja', ['Desayuno en la cama', 'Un abrazo largo', 'Noche de cine: eliges tú', 'Un masaje', 'Cena donde quieras', 'Friego yo toda la semana', 'Un día sin móvil juntos', 'Una escapada sorpresa']], peques: ['Vales para peques', ['Elegir la cena', 'Media hora más despierto', 'Tarde de parque', 'Un helado', 'Dormir en la cabaña', 'Una peli con palomitas']], casa: ['Vales para casa', ['Hoy cocino yo', 'Hago la compra', 'Paseo al perro', 'Plancho lo tuyo', 'Siesta sin que nadie moleste', 'Ordeno el armario']] };
function gAmorVales(p) {
  /* siempre con forma de entrada y sin fondos: con esquinas, un corazón a la izquierda */
  p = { ...p, forma: 'entrada', fondo: 'no', dibujo: p.dibujo === 'no' && /^esq-/.test(p.fondo || '') ? 'corazon' : p.dibujo }; mesaCSG(); const { v, sobran } = amoLineas(p.vales, 60), W = p.ancho, H = p.alto, e = p.grosor, sc = amoSaco(), av = [], f = font(p.fuente2), tit = String(p.titulo || '').trim(), cab = tit ? [amoFila([{ t: tit, f: font(p.fuente), rol: 'a' }], 1.15)] : [], c = Math.max(1, Math.ceil(Math.sqrt(v.length / 2)));
  v.forEach((q, i) => { const pl = amoPlaca(p, W, H, { fino: 1.3, fijo: v.length > 12, bloques: [{ opciones: amoParrafo(q, f, cab, 3).map(o => o.map((r, j) => j === cab.length && cab.length ? { ...r, sep: 1.6 } : r)), dib: true, kDib: 0.72, max: H * 0.2 }] }); av.push(...pl.avisos); amoPieza(sc, p, pl, e, { id: ' ' + (i + 1), nombre: 'Vale', grupo: 'Vales', monta: [MESA_RECTO, [(i % c - (c - 1) / 2) * (W + 6), -Math.floor(i / c) * (H + 6), 0]] }); });
  if (!v.length) throw new Error('Escribe al menos un vale (uno por línea).'); return amoFin(sc, { ...p, copias: 1 }, [W, H], `${v.length} ${v.length > 1 ? 'vales' : 'vale'} de ${amoMm(W)} × ${amoMm(H)} mm.` + (sobran ? ` Máximo 60: sobran ${sobran}.` : '') + amoComo(p, e), [...new Set(av)], { tumbado: true });
}
/* 16. cartel con QR para vuestra canción, vídeo o álbum */
function gAmorQR(p) {
  mesaCSG(); const W = p.ancho, e = p.grosor, sc = amoSaco(), url = String(p.url || '').trim() || 'https://', nq = K.makeQR(url).getModuleCount(), pq = W * 0.7, mod = pq / (nq + 6), q = mod * nq, arr = W * (p.formaM === 'arco' ? 0.44 : 0.36), H = W * 146 / 110, yq = -H / 2 + arr + pq / 2; amoCabe(W, H + AMO_LEN);
  const pinta = (F, Lz, A, col) => { const M = F.qr(url, 0, yq, q), pan = F.rectC(0, yq, pq, pq, 3); if (amoLum(col.p) < 0.36) { Lz.pon('c', pan); Lz.pon('p', M); } else Lz.pon('qr', M, { hex: amoLum(col.n) < 0.42 ? col.n : '#23262F', nom: 'Código QR' }); return pan; }, f = font(p.fuente), f2 = font(p.fuente2), fila = (t, g) => String(t || '').trim() ? [[amoFila([{ t: String(t).trim(), f: g, rol: 'n' }])]] : [];
  const pl = amoPlaca(p, W, H, { pad: 10, forma: p.formaM, ...amoEsq(p, p.formaM), esq: 0.24, fuera: -0.1, pinta, huecos: Q => sub(Q.rect(-W, -H, W, H), Q.rect(-W / 2 + 12, -H / 2 + 14, W / 2 - 12, H / 2 - 14)), bloques: [{ opciones: fila(p.arriba, f), dib: true, pos: 'arriba', max: W * 0.12, zona: [-W / 2, -H / 2, W / 2, yq - pq / 2 - 1], centrado: true }, { opciones: fila(p.abajo, f2), zona: [-W * 0.4, yq + pq / 2 + 1, W * 0.4, yq + pq / 2 + W * 0.17], centrado: true }] }), b = amoDePie(sc, p, pl, e, { r: 9 }); amoCabe(pl.bb.bw, pl.bb.bh + AMO_LEN);
  if (mod < 0.9) pl.avisos.push(`Los cuadritos del QR salen de ${amoMm(mod)} mm y puede no leerse: acorta el enlace o sube el ancho.`); amoPieza(sc, p, pl, e, { nombre: 'Cartel', grupo: 'Cartel', monta: b.monta });
  return amoFin(sc, p, [W, b.D], `La placa mide ${amoMm(W)} × ${amoMm(H)} mm, y ${amoMm(b.alto)} de alto con la base. Escanea el QR en la pantalla con el móvil antes de imprimir.` + amoComo(p, e), pl.avisos);
}

/* ---------- Carteles de bebé ----------
   Nacimiento, cumpleaños, habitación, mes a mes y bautizo, con 28 estilos. Usa los papeles de color, los dibujos y las piezas de «San Valentín».
   Cada estilo se dibuja en un lienzo de 160 unidades (el lado más largo) y se escala a la medida pedida. */
const bebOjos = (q, x, y, r) => q.M(() => q.E(x, y, r, r * 1.15)), bebHoja = (q, x, y, l, g) => q.en(x, y, l, () => q.C(c => { c.moveTo(0, 0); c.quadraticCurveTo(0.42, -0.5, 0, -1); c.quadraticCurveTo(-0.42, -0.5, 0, 0); }), g);
const bebNube = q => { q.E(-0.95, 0.3, 0.62, 0.6); q.E(-0.3, -0.25, 0.72, 0.72); q.E(0.55, -0.02, 0.66, 0.62); q.E(1.12, 0.42, 0.5, 0.48); q.C(c => K.roundRect(c, -1.5, 0.2, 3.05, 0.7, 0.34)); };
const BEB_DIB = {
  nube: ['Nube', 1.62, [['c', bebNube]]],
  arcoiris: ['Arcoíris', 1.9, [['a', q => q.S(0.3, c => c.arc(0, 0.72, 1.45, Math.PI, 0))], ['s', q => q.S(0.3, c => c.arc(0, 0.72, 1.11, Math.PI, 0))], ['e', q => q.S(0.3, c => c.arc(0, 0.72, 0.77, Math.PI, 0))], ['c', q => q.M(() => { q.E(1.1, 0.72, 0.34, 0.26); q.E(1.46, 0.62, 0.36, 0.32); q.E(0.8, 0.8, 0.26, 0.18); q.E(1.72, 0.8, 0.22, 0.18); })]]],
  sol: ['Sol', 1, [['s', q => { q.E(0, 0, 0.52); q.V(10, () => q.T([[0, -0.72], [0, -0.92]], 0.15)); }]]],
  cohete: ['Cohete', 0.66, [['s', q => q.C(c => { c.moveTo(-0.24, 0.5); c.quadraticCurveTo(-0.26, 0.78, 0, 0.99); c.quadraticCurveTo(0.26, 0.78, 0.24, 0.5); c.closePath(); })], ['a', q => q.M(() => q.C(c => { c.moveTo(0.24, 0.02); c.quadraticCurveTo(0.66, 0.22, 0.62, 0.66); c.quadraticCurveTo(0.42, 0.48, 0.2, 0.52); }))], ['c', q => q.C(c => { c.moveTo(0, -0.98); c.bezierCurveTo(0.5, -0.5, 0.46, 0.2, 0.26, 0.56); c.lineTo(-0.26, 0.56); c.bezierCurveTo(-0.46, 0.2, -0.5, -0.5, 0, -0.98); })], ['a', q => q.C(c => { c.moveTo(0, -0.98); c.quadraticCurveTo(0.24, -0.74, 0.32, -0.5); c.quadraticCurveTo(0, -0.38, -0.32, -0.5); c.quadraticCurveTo(-0.24, -0.74, 0, -0.98); })], ['e', q => q.E(0, -0.08, 0.17)]]],
  planeta: ['Planeta', 1.6, [['e', q => q.E(0, 0, 0.68)], ['s', q => q.S(0.17, c => c.ellipse(0, 0, 1.42, 0.34, -0.3, -0.42, Math.PI + 0.42))]]],
  ballena: ['Ballena', 1.5, [['e', q => { q.S(0.12, c => { c.moveTo(-0.42, -0.42); c.quadraticCurveTo(-0.42, -0.84, -0.76, -0.8); }); q.S(0.12, c => { c.moveTo(-0.42, -0.42); c.quadraticCurveTo(-0.42, -0.84, -0.08, -0.8); }); }], ['a', q => { q.C(c => { c.moveTo(-1.38, 0.24); c.bezierCurveTo(-1.38, -0.5, -0.5, -0.56, 0, -0.34); c.bezierCurveTo(0.45, -0.12, 0.8, 0.12, 1.02, -0.26); c.lineTo(1.24, -0.2); c.bezierCurveTo(1.3, 0.5, 0.8, 0.94, -0.2, 0.94); c.bezierCurveTo(-0.9, 0.94, -1.38, 0.76, -1.38, 0.24); }); q.en(1.12, -0.2, 1, () => { bebHoja(q, 0, 0.06, 0.62, -0.75); bebHoja(q, 0, 0.06, 0.6, 0.6); }); }], ['c', q => q.C(c => { c.moveTo(-1.34, 0.42); c.quadraticCurveTo(-0.5, 0.62, 0.3, 0.46); c.quadraticCurveTo(0.1, 0.92, -0.3, 0.92); c.bezierCurveTo(-0.9, 0.92, -1.26, 0.74, -1.34, 0.42); })], ['n', q => q.E(-0.86, 0.12, 0.1, 0.12)]]],
  pez: ['Pez', 1.5, [['a', q => { q.P([[0.6, 0], [1.4, -0.68], [1.24, 0], [1.4, 0.68]], 0.08); q.P([[-0.3, -0.5], [0.2, -0.94], [0.42, -0.4]], 0.06); }], ['s', q => q.E(-0.28, 0, 1.08, 0.7)], ['c', q => q.C(c => { c.moveTo(-0.24, -0.7); c.quadraticCurveTo(0.12, 0, -0.24, 0.7); c.lineTo(0.12, 0.66); c.quadraticCurveTo(0.46, 0, 0.12, -0.66); })], ['n', q => q.E(-0.84, -0.12, 0.13)]]],
  olas: ['Olas', 6, [['a', q => q.S(0.5, c => { c.moveTo(-5.7, 0.3); for (let i = 0; i < 6; i++) { const x = -5.7 + i * 1.9; c.quadraticCurveTo(x + 0.475, -0.95, x + 0.95, 0.1); c.quadraticCurveTo(x + 1.425, 0.95, x + 1.9, 0.3); } })]]],
  pino: ['Pino', 0.74, [['n', q => q.c.fillRect(-0.11, 0.6, 0.22, 0.38)], ['e', q => { q.P([[0, -0.94], [0.36, -0.3], [-0.36, -0.3]], 0.08); q.P([[0, -0.6], [0.5, 0.18], [-0.5, 0.18]], 0.08); q.P([[0, -0.2], [0.64, 0.66], [-0.64, 0.66]], 0.08); }]]],
  seta: ['Seta', 1, [['c', q => q.C(c => { c.moveTo(-0.24, 0.02); c.lineTo(0.24, 0.02); c.quadraticCurveTo(0.2, 0.5, 0.36, 0.94); c.lineTo(-0.36, 0.94); c.quadraticCurveTo(-0.2, 0.5, -0.24, 0.02); })], ['a', q => q.C(c => { c.moveTo(-0.96, 0.1); c.bezierCurveTo(-0.9, -1.22, 0.9, -1.22, 0.96, 0.1); c.quadraticCurveTo(0, 0.34, -0.96, 0.1); })], ['c', q => { q.E(-0.4, -0.3, 0.17); q.E(0.16, -0.56, 0.15); q.E(0.5, -0.12, 0.16); }]]],
  corona: ['Corona', 1.5, [['s', q => { q.P([[-1.2, 0.52], [-1.32, -0.42], [-0.62, 0.06], [0, -0.7], [0.62, 0.06], [1.32, -0.42], [1.2, 0.52]], 0.1); q.E(0, -0.76, 0.2); q.M(() => q.E(1.32, -0.48, 0.17)); q.C(c => K.roundRect(c, -1.26, 0.56, 2.52, 0.4, 0.12)); }], ['a', q => { q.H(0, 0.16, 0.42); q.M(() => q.E(0.72, 0.3, 0.12)); }]]],
  laurel: ['Laurel', 1.9, [['e', q => q.M(() => { q.S(0.1, c => { c.moveTo(0.4, 0.7); c.quadraticCurveTo(1.3, 0.5, 1.6, -0.6); }); for (const [x, y, g] of [[0.72, 0.62, 1.2], [1.1, 0.4, 0.8], [1.38, 0.04, 0.35], [0.76, 0.6, 0.05], [1.14, 0.34, -0.35], [1.42, -0.06, -0.7], [1.58, -0.48, 0]]) bebHoja(q, x, y, 0.5, g); })]]],
  tren: ['Tren', 3.6, [['n', q => { q.T([[-1.2, 0.5], [3.3, 0.5]], 0.12); }], ['a', q => { q.C(c => K.roundRect(c, -3.3, -0.24, 2, 0.8, 0.14)); q.C(c => K.roundRect(c, -1.98, -0.9, 0.98, 1.46, 0.12)); }], ['s', q => { q.C(c => K.roundRect(c, -2.98, -0.78, 0.4, 0.6, 0.08)); q.C(c => K.roundRect(c, -2.12, -0.98, 1.26, 0.2, 0.08)); q.C(c => K.roundRect(c, -0.62, -0.1, 1.7, 0.66, 0.12)); q.E(-2.78, -0.86, 0.32, 0.12); }], ['e', q => q.C(c => K.roundRect(c, 1.5, -0.1, 1.7, 0.66, 0.12))], ['c', q => q.C(c => K.roundRect(c, -1.76, -0.62, 0.54, 0.44, 0.08))], ['a', q => q.H(0.23, -0.46, 0.76)], ['s', q => q.P(K.star(5, 0.4, 0.19, 2.35, -0.5), 0.07)], ['n', q => { for (const [x, r] of [[-2.9, 0.27], [-2.22, 0.27], [-1.46, 0.36], [-0.2, 0.25], [0.68, 0.25], [1.92, 0.25], [2.8, 0.25]]) q.E(x, 0.95 - r, r); }], ['c', q => { for (const [x, r] of [[-2.9, 0.27], [-2.22, 0.27], [-1.46, 0.36], [-0.2, 0.25], [0.68, 0.25], [1.92, 0.25], [2.8, 0.25]]) q.E(x, 0.95 - r, r * 0.4); }]]],
  leon: ['León', 1, [['a', q => { q.V(12, () => q.E(0, -0.68, 0.27, 0.29)); q.E(0, 0, 0.76); }], ['s', q => { q.M(() => q.E(0.46, -0.44, 0.17)); q.E(0, 0.04, 0.6, 0.56); }], ['c', q => q.M(() => q.E(0.14, 0.27, 0.18, 0.15))], ['n', q => { bebOjos(q, 0.27, -0.02, 0.075); q.P([[-0.09, 0.12], [0.09, 0.12], [0, 0.22]], 0.05); q.M(() => q.S(0.05, c => c.arc(0.1, 0.28, 0.1, 0.2, Math.PI))); }]]],
  elefante: ['Elefante', 1.42, [['e', q => q.M(() => q.E(0.92, -0.2, 0.48, 0.62, -0.12))], ['a', q => q.M(() => q.E(0.92, -0.16, 0.26, 0.4, -0.12))], ['s', q => { q.E(0, -0.24, 0.68, 0.7); q.S(0.36, c => { c.moveTo(0, 0.1); c.bezierCurveTo(0.02, 0.72, 0.1, 0.8, 0.44, 0.68); }); }], ['n', q => { bebOjos(q, 0.32, -0.26, 0.085); q.M(() => q.S(0.05, c => { c.moveTo(0.22, -0.5); c.quadraticCurveTo(0.34, -0.56, 0.44, -0.48); })); }], ['a', q => q.M(() => q.E(0.46, 0, 0.11, 0.08))]]],
  panda: ['Panda', 1.1, [['n', q => q.M(() => q.E(0.72, -0.62, 0.32))], ['c', q => q.E(0, 0.1, 0.98, 0.86)], ['n', q => { q.M(() => q.E(0.4, 0.02, 0.22, 0.27, 0.45)); q.E(0, 0.34, 0.13, 0.09); q.M(() => q.S(0.055, c => c.arc(0.11, 0.48, 0.11, 0.1, Math.PI))); }], ['c', q => bebOjos(q, 0.36, -0.02, 0.075)], ['a', q => q.M(() => q.E(0.68, 0.42, 0.14, 0.1))]]],
  bambu: ['Bambú', 0.62, [['e', q => { for (const [a, b] of [[0.96, 0.4], [0.32, -0.24], [-0.32, -0.88]]) q.T([[0, a], [0, b]], 0.18); bebHoja(q, 0.04, 0.32, 0.62, 1.05); bebHoja(q, -0.04, -0.28, 0.6, -1.05); bebHoja(q, 0.04, -0.34, 0.52, 0.7); }]]],
  dino: ['Dinosaurio', 0.92, [['s', q => { for (const [x, y, g] of [[0.36, -0.72, 0.5], [0.44, -0.36, 0.95], [0.5, 0.02, 1.05], [0.66, 0.36, 0.8]]) q.en(x, y, 1, () => q.P([[-0.17, 0.08], [0.17, 0.08], [0, -0.26]], 0.05), g); }], ['a', q => { q.C(c => K.roundRect(c, -0.86, -0.94, 1.18, 0.66, 0.3)); q.C(c => { c.moveTo(-0.26, -0.5); c.lineTo(0.34, -0.6); c.bezierCurveTo(0.42, 0, 0.62, 0.42, 0.9, 0.72); c.quadraticCurveTo(0.62, 0.84, 0.44, 0.74); c.lineTo(0.44, 0.94); c.lineTo(0.1, 0.94); c.lineTo(0.06, 0.78); c.lineTo(-0.14, 0.78); c.lineTo(-0.16, 0.94); c.lineTo(-0.5, 0.94); c.bezierCurveTo(-0.62, 0.4, -0.34, 0.1, -0.26, -0.5); }); q.T([[-0.3, 0.12], [-0.58, 0.2]], 0.16); }], ['c', q => q.E(-0.18, 0.44, 0.2, 0.28, 0.1)], ['n', q => { q.E(-0.2, -0.7, 0.08, 0.1); q.S(0.06, c => { c.moveTo(-0.72, -0.46); c.quadraticCurveTo(-0.5, -0.38, -0.32, -0.46); }); }]]],
  globito: ['Globo aerostático', 0.72, [['n', q => q.M(() => q.T([[0.3, 0.34], [0.17, 0.66]], 0.05))], ['a', q => q.C(c => { c.moveTo(-0.2, 0.42); c.bezierCurveTo(-0.9, -0.1, -0.74, -0.97, 0, -0.97); c.bezierCurveTo(0.74, -0.97, 0.9, -0.1, 0.2, 0.42); })], ['c', q => q.C(c => { c.moveTo(-0.09, 0.42); c.bezierCurveTo(-0.38, -0.1, -0.32, -0.8, 0, -0.97); c.bezierCurveTo(0.32, -0.8, 0.38, -0.1, 0.09, 0.42); })], ['s', q => q.C(c => K.roundRect(c, -0.22, 0.62, 0.44, 0.34, 0.08))]]],
  cesta: ['Cesta', 1.3, [['s', q => q.C(c => { c.moveTo(-1.16, -0.72); c.lineTo(1.16, -0.72); c.quadraticCurveTo(1.16, 0.9, 0.7, 0.94); c.lineTo(-0.7, 0.94); c.quadraticCurveTo(-1.16, 0.9, -1.16, -0.72); })], ['n', q => { q.C(c => K.roundRect(c, -1.26, -0.92, 2.52, 0.34, 0.16)); q.T([[-1, 0.1], [1, 0.1]], 0.1); }]]],
  hoja: ['Hoja', 0.5, [['e', q => bebHoja(q, 0, 0.98, 1.96, 0)]]],
  ramita: ['Ramita', 0.62, [['e', q => { q.S(0.08, c => { c.moveTo(0, 0.96); c.quadraticCurveTo(0.08, 0, 0, -0.6); }); for (let i = 0; i < 4; i++) { const y = 0.66 - i * 0.38, l = 0.6 - i * 0.06; bebHoja(q, 0.03, y, l, 0.95); bebHoja(q, 0.03, y - 0.12, l, -0.95); } bebHoja(q, 0, -0.5, 0.48, 0); }]]],
  conejito: ['Conejo', 0.72, [['c', q => { q.M(() => q.E(0.3, -0.52, 0.18, 0.46, 0.1)); q.E(0, 0.36, 0.7, 0.6); }], ['a', q => { q.M(() => { q.E(0.3, -0.5, 0.085, 0.3, 0.1); q.E(0.46, 0.5, 0.11, 0.08); }); q.P([[-0.08, 0.38], [0.08, 0.38], [0, 0.47]], 0.05); }], ['n', q => { q.M(() => q.S(0.07, c => c.arc(0.28, 0.24, 0.1, 0.15, Math.PI - 0.15))); q.M(() => q.S(0.05, c => c.arc(0.09, 0.52, 0.09, 0.1, Math.PI))); }]]] };
/* iconos de los datos: caben en un cuadrado de lado 1, sobre la línea de la letra */
const bebIcono = { fecha: c => { c.beginPath(); K.roundRect(c, -0.48, -0.42, 0.96, 0.92, 0.12); c.fill(); for (const x of [-0.24, 0.24]) c.fillRect(x - 0.07, -0.54, 0.14, 0.2); c.globalCompositeOperation = 'destination-out'; c.fillRect(-0.36, -0.14, 0.72, 0.52); c.globalCompositeOperation = 'source-over'; c.translate(0, 0.32); mesaCorazon(c, 0.4); },
  hora: c => { c.beginPath(); c.arc(0, 0, 0.5, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 0.13; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.3); c.lineTo(0, 0.02); c.lineTo(0.22, 0.14); c.stroke(); },
  peso: c => { c.lineWidth = 0.13; c.beginPath(); c.arc(0, -0.32, 0.14, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-0.28, -0.2); c.lineTo(0.28, -0.2); c.lineTo(0.5, 0.5); c.lineTo(-0.5, 0.5); c.closePath(); c.fill(); },
  talla: c => { c.fillRect(-0.62, -0.26, 1.24, 0.52); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4; i++) c.fillRect(-0.44 + i * 0.26, -0.3, 0.1, i % 2 ? 0.22 : 0.34); },
  iglesia: c => { c.fillRect(-0.055, -0.62, 0.11, 0.3); c.fillRect(-0.14, -0.54, 0.28, 0.1); c.beginPath(); c.moveTo(0, -0.4); c.lineTo(0.46, 0); c.lineTo(0.46, 0.5); c.lineTo(-0.46, 0.5); c.lineTo(-0.46, 0); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillRect(-0.1, 0.18, 0.2, 0.34); },
  padrinos: c => { c.save(); c.translate(-0.24, 0.4); mesaCorazon(c, 0.66); c.restore(); c.save(); c.translate(0.32, 0.14); mesaCorazon(c, 0.52); c.restore(); } };
const BEB_ICW = { talla: 1.24, padrinos: 1.2 };

/* qué cartel es se sabe por los datos que lleva */
const bebUso = p => p.peso !== undefined ? 'nacer' : p.edad !== undefined ? 'cumple' : p.numero !== undefined ? 'mes' : p.iglesia !== undefined ? 'bautizo' : 'cuarto';
function bebDatos(p) {
  const t = k => String(p[k] ?? '').trim(), u = bebUso(p), ic = p.iconos !== false, d = (k, i) => t(k) ? { t: t(k), ic: ic && i } : null;
  const info = { nacer: () => [d('fecha', 'fecha'), d('hora', 'hora'), d('peso', 'peso'), d('talla', 'talla')], bautizo: () => [d('fecha', 'fecha'), d('iglesia', 'iglesia'), d('padrinos', 'padrinos'), d('linea1')], cumple: () => [d('linea1'), d('linea2')], mes: () => [d('linea1'), d('linea2')], cuarto: () => [d('linea1'), d('linea2')] }[u]().filter(Boolean);
  return { frase: t('frase'), nombre: t(u === 'mes' ? 'palabra' : 'nombre'), num: t(u === 'cumple' ? 'edad' : 'numero'), info };
}
const bebSegs = (l, f, rol = 'n', ri = 'a') => l.flatMap((q, i) => [...(i ? [q.ic ? null : { t: '·', f, rol, sep: 0.3 }] : []), ...(q.ic ? [{ ic: q.ic, f, rol: ri, sep: i ? 0.75 : 0 }] : []), { t: q.t, f, rol, sep: q.ic ? 0.24 : 0.3 }].filter(Boolean));
const bebK = (f, k) => ({ ...f, k, w: f.w / f.k * k, h: f.h / f.k * k });
/* todas las maneras de colocar los textos: frase en una o dos líneas, nombre entero o partido, datos de dos en dos o de uno en uno, y la letra pequeña a varios tamaños respecto al nombre */
function bebOpciones(p, T, o = {}) {
  const f = font(p.fuente), f2 = font(p.fuente2), out = [], n = T.nombre, pal = n.split(/\s+/), frs = T.frase && !o.sinFrase ? amoParrafo(T.frase, f2, [], T.frase.length > 16 ? 2 : 1) : [[]];
  const noms = !n ? [[]] : [[amoFila([{ t: n, f, rol: 'n' }])], ...(pal.length > 1 && n.length > 7 ? amoParrafo(n, f, [], 2).filter(q => q.length === 2) : [])], I = o.sinInfo ? [] : T.info, uno = () => I.map(q => amoFila(bebSegs([q], f2))), largo = I.some(q => q.t.length > 16), parte = () => I.flatMap(q => (q.t.length > 16 ? amoParrafo(q.t, f2, [], 2).pop().map(l => l.q[0].t) : [q.t]).map((t, i) => amoFila(bebSegs([{ t, ic: i ? 0 : q.ic }], f2))));
  const pares = () => { const r = []; for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i + 1]; if (b && a.t.length + b.t.length < 26) { r.push(amoFila(bebSegs([a, b], f2))); i++; } else r.push(amoFila(bebSegs([a], f2))); } return r; }, inf = !I.length ? [[]] : [...(I.length > 1 ? [pares()] : []), uno(), ...(largo ? [parte()] : [])];
  const num = T.num && !o.sinNum ? [amoFila([{ t: T.num, f, rol: 'a' }], n ? 1.35 : 1)] : [], pm = T.num && !o.sinNum ? 0.9 : 1, solo = !n && !num.length;
  for (const a of frs) for (const b of noms) for (const c of inf) for (const t of a.length || c.length ? o.rapido ? [0.8, 1.25, 2] : [0.6, 0.8, 1, 1.25, 1.6, 2, 2.5] : [1]) { const l = [...a.map(q => bebK(q, solo ? 1 : 0.36 * t)), ...num, ...b.map(q => bebK(q, pm)), ...c.map(q => bebK(q, solo ? 0.8 : 0.285 * t))]; if (!l.length) continue; /* la frase no puede mandar más que el nombre */ if (a.length && b.length && t > 0.6) { const w = q => Math.max(...q.map(z => z.w)), A = a.map(q => bebK(q, 0.36 * t)), B = b.map(q => bebK(q, pm)); if (w(A) > w(B) * 1.02 && A[0].h > 0.42 * B[0].h) continue; } l.peso = t ** 0.5; out.push(l); }
  return out;
}
/* lienzo de un estilo: todo en unidades de 160 */
function bebLienzo(p, L, o = {}) {
  const k = L / 160, F = o.F || frame(o.fw || 176 * k, o.fh || 176 * k, o.fina === false ? { res: 2.2 } : amoFino()), col = bebCol(p), Lz = amoLienzo(F), d = { p, k, F, col, Lz, T: bebDatos(p), S: null, ob: F.blank(), sale: F.blank(), avisos: [], rapido: o.rapido };
  d.dib = fn => F.draw(c => { c.scale(k, k); fn(c); }); d.elip = (x, y, a, b = a) => F.draw(c => { c.beginPath(); c.ellipse(x * k, y * k, a * k, b * k, 0, 0, 7); c.fill(); }); d.caja = (x, y, w, h, r = 0) => F.rectC(x * k, y * k, w * k, h * k, r * k); d.forma = (f, w, h, y = 0) => amoForma(F, f, w * k, h * k, y * k);
  d.linea = (rol, dentro, w) => Lz.pon(rol, ring(F, erode(F, d.S, dentro * k), Math.max(0.8, w * k)));
  /* un dibujo con t de alto. sale: asoma de la placa, que lo rodea con un borde */
  d.pon = (que, x, y, t, q = {}) => { const L2 = amoLienzo(F); amoPinta(F, L2, que, [{ x: x * k, y: y * k, t: t * k, g: q.g || 0, esp: q.esp }], col, { cl: 'c', ...q.como }); const m = L2.todo(); if (q.sale) { const h = fillHoles(F, dilate(F, m, (q.margen || 2.2) * k)); d.sale = or(d.sale, h); Lz.pon('p', dilate(F, m, 0.9 * k)); } for (const [r, a] of Object.entries(L2.M)) Lz.pon(r, a); d.ob = or(d.ob, dilate(F, m, (q.aire ?? 2) * k)); };
  d.varios = (que, l, q) => l.forEach(([x, y, t, g]) => d.pon(que, x, y, t, { ...q, g }));
  /* los textos, en la zona [x0, y0, x1, y1] y sin pisar los dibujos */
  d.textos = (z, q = {}) => { const ops = bebOpciones(p, d.T, { rapido: o.rapido, ...q }); if (!ops.length) return; const A = and(sub(q.en || erode(F, d.S, (q.mar ?? 5) * k), d.ob), F.rect(...z.map(v => v * k))), r = amoEncaja(F, A, ops, null, { centrado: q.centrado !== false, max: q.max && q.max * k }); if (!r) { d.avisos.push('Algún texto no cabe: acórtalo o agranda el cartel.'); return; } d.escribe(r); };
  d.escribe = r => { amoEscribe(F, Lz, r); if (Math.min(...r.filas.map(q => { const s = q.f.q.find(s => s.t && s.t !== '·'); return s ? measure(['x'], s.f).h * r.s * q.f.k : 9; })) < 1.5) d.avisos.push('Hay letras muy pequeñas: quizá no salgan limpias con boquilla de 0,4.'); };
  /* una fila de texto a la medida (ancho y alto máximos), centrada en x, y */
  d.fila = (segs, x, y, w, h) => { const f = amoFila(segs), s = Math.min(w * k / f.w, h * k / f.h); return { s, fs: [f], ds: [], filas: [{ f, x: x * k, y: y * k - f.h * s / 2, w: f.w * s, h: f.h * s }] }; };
  return d;
}
/* datos en pastillas, una debajo de otra */
function bebPastillas(d, filas, y, w, h, rol) { const { F, k, Lz } = d; for (const l of filas) { const r = d.fila(l, 0, y, w - 9, h * 0.6), q = r.filas[0], m = F.rectC(0, y * k, q.w + 9 * k, h * k, h * k / 2); d.sale = or(d.sale, dilate(F, m, 1.8 * k)); Lz.pon('p', dilate(F, m, 0.8 * k)); Lz.pon(rol, m); d.escribe(r); y += h + 1.6; } return y; }
const bebFilasPastilla = (d, num = true) => { const { T, p } = d, f2 = font(p.fuente2), pre = [T.frase, num ? T.num : ''].filter(Boolean).join(' '), l = pre ? [bebSegs([{ t: pre }], f2)] : [], s = T.info.map(q => ({ t: q.t })); for (let i = 0; i < s.length; i++) { const b = s[i + 1]; if (b && s[i].t.length + b.t.length < 26) { l.push(bebSegs([s[i], b], f2)); i++; } else l.push(bebSegs([s[i]], f2)); } return l; };
/* inicial grande (o el número, si es de cumpleaños o de mes) con el nombre cruzado y los datos en nubes o en pastillas */
function bebLetra(d, que) {
  const { F, k, T, p, Lz } = d, ini = T.num || [...(T.nombre || 'A')][0].toUpperCase(), fl = font(p.fuenteL || 'dmserif'), nubes = !!que, f = font(p.fuente), f2 = font(p.fuente2);
  /* siempre de arriba abajo; las anchas (M, W, 12) se estrechan */
  const G = dilate(F, d.dib(c => { c.font = K.fontStr(fl, 100); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const m = c.measureText(ini), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, e = 147 / h; c.translate(0, -5); c.scale(Math.min(e, 128 / w), e); c.fillText(ini, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2); }), 1.2 * k); const bg = bbox(F, G); d.S = or(G, F.rectC(0, 74 * k, Math.max(78 * k, bg.bw * 0.72), 12 * k, 4 * k));
  if (nubes) { que(d); const hw = bg.bw / k / 2, cx = Math.max(39, Math.min(48, hw - 6)), sit = [[-cx, -56], [cx, -45], [-cx, -17], [cx, -6]], l = [...(T.frase ? [{ t: T.frase, ic: 0 }] : []), ...T.info]; const datos = T.info.length > 3 || !T.frase ? T.info : l; datos.slice(0, 4).forEach((q, i) => { const [x, y] = sit[i], N = F.draw(c => { c.translate(x * k, y * k); c.scale((i % 2 ? -16.5 : 16.5) * k, 14.5 * k); bebNube(amoQ(c, 0)); }); d.sale = or(d.sale, dilate(F, N, 2 * k)); Lz.pon('p', dilate(F, N, 0.9 * k)); Lz.pon('c', N); d.escribe(d.fila(bebSegs([q], f2), x, y + 4.5, 40, q.ic ? 8.6 : 8)); }); }
  if (T.nombre) { const y = nubes ? 35 : 6, r = d.fila([{ t: T.nombre, f, rol: 'n' }], 0, y, 148, nubes ? 44 : 50), q = r.filas[0], N = amoTexto(F, T.nombre, f, r.s, 0, y * k), H = close(F, dilate(F, N, 3.2 * k), 1.5 * k); d.sale = or(d.sale, dilate(F, H, 1.8 * k)); Lz.pon('p', dilate(F, H, 0.9 * k)); Lz.pon('c', H); Lz.pon('n', N); const y1 = (q.y + q.h) / k + 8;
    if (!nubes) bebPastillas(d, bebFilasPastilla(d, false), y1 + 2, 104, 13, 'c'); else if (T.frase && T.info.length > 3) bebPastillas(d, [bebSegs([{ t: T.frase }], f2)], Math.min(71, y1 + 2), 74, 11, 'c'); }
  d.tw = 58;
}
const bebCabeza = (d, que, y, t, q) => d.pon(que, 0, y, t, { sale: true, margen: 2.6, ...q });
/* [grupo, nombre, letras, colores (p n a s c e), dibujo] */
const BEB_EST = {
  sencillo: ['Carteles', 'Sencillo', ['pacifico', 'lilita'], 'FFFFFF 3F4A5A E8A0A8 C9B08B FFFFFF A8C3D6', d => { d.S = d.elip(0, 0, 80); d.linea('a', 3, 1.7); d.varios('corazon', [[0, -58, 15], [-19, -53, 8.5, -0.25], [19, -53, 8.5, 0.25], [0, 63, 9]]); d.textos([-72, -48, 72, 56], { mar: 8 }); }],
  nubes: ['Carteles', 'Entre nubes', ['bagel', 'lilita'], 'A9C9DE 2F435B F6C453 F6C453 FFFFFF E8A0A8', d => { d.S = d.caja(0, 0, 116, 158, 12); d.pon('sol', 24, -58, 34, { sale: true }); d.pon('nube', 42, -46, 30, { sale: true }); d.pon('nube', -42, -64, 26, { sale: true, esp: true }); d.varios('estrella', [[-10, -58, 9, 0.2], [-46, -34, 7, -0.3], [-4, 66, 7, 0.3]]); d.pon('nube', -40, 64, 27, { sale: true }); d.pon('nube', 45, 58, 22, { sale: true, esp: true }); d.textos([-54, -34, 54, 48], { mar: 5 }); }],
  arcoiris: ['Carteles', 'Arcoíris', ['bagel', 'lilita'], 'F7F2EB 5B4A42 D98B79 EBC27B FFFFFF 9DB5A0', d => { d.S = d.forma('arco', 125, 160); d.pon('arcoiris', 0, -44, 50); d.varios('corazon', [[-47, -14, 8], [47, -14, 8]]); d.varios('estrella', [[-40, 68, 7, 0.2], [40, 68, 7, -0.2]]); d.textos([-58, -14, 58, 74], { mar: 5 }); }],
  nombre: ['Carteles', 'Solo el nombre', ['pacifico', 'lilita'], 'FFFFFF 8F3F52 D97788 F2C7CE FFFFFF A8C3D6', d => { const { F, k, T, p, Lz } = d, f = font(p.fuente), n = T.nombre || T.frase || '♥', r = d.fila([{ t: n, f, rol: 'a' }], 0, -18, 150, 56), q = r.filas[0], N = amoTexto(F, n, f, r.s, 0, -18 * k), bb = bbox(F, N); d.S = close(F, dilate(F, N, 4 * k), 2 * k); Lz.pon('a', N); { const x = bb.x1 - 9 * k, i = Math.round(x * F.res + F.w / 2); let j = 0; while (j < F.h - 1 && !N[j * F.w + i]) j++; d.pon('corazon', x / k + 5, (j + 0.5 - F.h / 2) / F.res / k - 9, 15, { sale: true, g: 0.3 }); } const l = bebFilasPastilla(d); if (T.nombre && l.length) bebPastillas(d, l, bb.y1 / k + 9, 118, 13, 's'); d.tw = l.length ? 56 : Math.min(90, bb.bw / k * 0.6); }],
  flores: ['Carteles', 'Flores', ['vibes', 'dmserif'], 'F7F2EB 5B4A42 D99AA5 8CA58F FFFFFF EFC27B', d => { d.S = d.elip(0, 0, 77); const R = (x, y, g) => d.pon('ramita', x, y, 32, { sale: true, g, como: { e: 's' } }), C = { como: { s: 'e' }, sale: true }; for (const s of [1, -1]) { const m = s > 0 ? 0 : Math.PI; R(s * 26, -s * 76, -1.3 + m); R(s * 78, -s * 22, 2.75 + m); d.pon('flor', s * 59, -s * 57, 37, { ...C, g: 0.2 }); d.pon('margarita', s * 38, -s * 71, 20, C); d.pon('margarita', s * 74, -s * 37, 18, C); } d.textos([-72, -56, 72, 56], { mar: 5 }); }],
  espacio: ['Carteles', 'Espacio', ['bagel', 'lilita'], '26345C FFFFFF F2785C F6C453 FFFFFF 8FB7DE', d => { d.S = d.elip(0, 0, 78); d.pon('cohete', -50, -50, 58, { g: -0.72, sale: true }); d.pon('planeta', 50, -46, 34, { sale: true }); d.pon('luna', 46, 57, 32, { sale: true, como: { a: 's' } }); d.varios('estrella', [[0, -66, 9, 0.2], [-68, 4, 8, 0.3], [-40, 57, 9, -0.2], [70, 8, 7, 0.2], [4, 69, 7, 0]], { como: { a: 's' } }); d.textos([-72, -46, 72, 50], { mar: 5 }); }],
  mar: ['Carteles', 'Bajo el mar', ['bagel', 'lilita'], 'DDEFF3 23566B 4FA3B8 F2A65A FFFFFF 3F86A0', d => { d.S = d.dib(c => { c.beginPath(); c.arc(0, 0, 72, 0, 7); c.fill(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; c.beginPath(); c.arc(66.5 * Math.cos(a), 66.5 * Math.sin(a), 13.5, 0, 7); c.fill(); } }); d.pon('ballena', 2, -52, 40); d.Lz.pon('a', and(erode(d.F, d.S, 3 * d.k), d.dib(c => { c.beginPath(); c.moveTo(-90, 62); for (let i = 0; i < 9; i++) { const x = -90 + i * 20; c.quadraticCurveTo(x + 5, 53, x + 10, 60); c.quadraticCurveTo(x + 15, 66, x + 20, 62); } c.lineTo(90, 90); c.lineTo(-90, 90); c.closePath(); c.fill(); }))); d.ob = or(d.ob, d.caja(0, 72, 180, 34)); d.pon('pez', -42, 45, 16); d.pon('pez', 43, 43, 14, { esp: true }); for (const [x, y, r] of [[-50, -36, 3.4], [-57, -26, 2.2], [52, -38, 3], [58, -27, 2]]) d.Lz.pon('e', ring(d.F, d.elip(x, y, r), Math.max(0.8, 1.2 * d.k))); d.textos([-70, -30, 70, 52], { mar: 6 }); }],
  bosque: ['Carteles', 'Bosque', ['courgette', 'lilita'], 'F3EEE1 4A3A32 D0704A 6E9470 FFFFFF C9A06B', d => { d.S = d.forma('ovalo', 131, 160); d.linea('a', 3, 1.9); d.pon('pino', -40, 46, 50, { sale: true, como: { e: 's' } }); d.pon('pino', 43, 50, 40, { sale: true, como: { e: 's' } }); d.pon('zorro', 0, 53, 30, { como: { s: 'a' } }); d.pon('seta', 0, -61, 17); d.pon('hoja', -16, -58, 21, { g: -1.15, como: { e: 's' } }); d.pon('hoja', 16, -58, 21, { g: 1.15, como: { e: 's' } }); d.textos([-62, -48, 62, 36], { mar: 7 }); }],
  corona: ['Carteles', 'Pequeña realeza', ['dmserif', 'lilita'], 'F7E6E8 6E3F52 C98292 D9A94A FFFFFF 8CA58F', d => { d.S = d.dib(c => { c.beginPath(); c.moveTo(0, -56); c.quadraticCurveTo(30, -56, 60, -50); c.bezierCurveTo(66, 12, 50, 58, 0, 80); c.bezierCurveTo(-50, 58, -66, 12, -60, -50); c.quadraticCurveTo(-30, -56, 0, -56); c.fill(); }); d.linea('a', 3, 1.9); d.pon('corona', 0, -58, 38, { sale: true }); d.pon('laurel', 0, 49, 21, { como: { e: 's' } }); d.pon('corazon', 0, 48, 13); d.textos([-60, -36, 60, 40], { mar: 7 }); }],
  tren: ['Carteles', 'Trenecito', ['bagel', 'lilita'], 'F8F1DF 33475B D9624C 4F8FA8 FFFFFF EBC27B', d => { d.S = d.caja(0, 4, 160, 110, 10); d.pon('nube', 58, -48, 24, { sale: true }); d.pon('nube', -60, -44, 19, { sale: true, esp: true }); d.pon('tren', 0, 38, 32); d.textos([-76, -46, 76, 21], { mar: 5 }); }],
  osito: ['Animales', 'Osito', ['bagel', 'lilita'], 'F3E6D3 5B4030 E3A29A C49A6C FFF8EC 9DB5A0', d => { d.S = d.elip(0, 16, 71, 64); bebCabeza(d, 'oso', -50, 54); d.varios('corazon', [[-50, -14, 9, -0.2], [50, -14, 9, 0.2], [0, 70, 9]]); d.textos([-66, -20, 66, 66], { mar: 6 }); }],
  conejo: ['Animales', 'Conejo', ['courgette', 'lilita'], 'E9DDE8 5B4A66 E8A0B4 8CA58F FFFFFF EFC27B', d => { d.S = d.dib(c => { c.beginPath(); c.moveTo(0, -44); c.bezierCurveTo(40, -44, 58, 10, 56, 38); c.bezierCurveTo(54, 68, 28, 80, 0, 80); c.bezierCurveTo(-28, 80, -54, 68, -56, 38); c.bezierCurveTo(-58, 10, -40, -44, 0, -44); c.fill(); }); bebCabeza(d, 'conejito', -46, 66); const C = { como: { s: 'e' } }; d.pon('flor', -14, 66, 13, C); d.pon('flor', 14, 66, 13, C); d.pon('margarita', 0, 69, 13, C); d.pon('hoja', -28, 66, 13, { g: -1.3, como: { e: 's' } }); d.pon('hoja', 28, 66, 13, { g: 1.3, como: { e: 's' } }); d.textos([-52, -14, 52, 58], { mar: 5 }); }],
  leon: ['Animales', 'León', ['bagel', 'lilita'], 'E6EBDF 4E3524 CC8038 F0C47A FFF8EC 7E9F72', d => { d.S = d.elip(0, 15, 72, 65); for (const s of [1, -1]) { d.pon('ramita', s * 37, -46, 36, { g: s * 1, sale: true }); d.pon('hoja', s * 13, 66, 21, { g: s * 1.2 }); } bebCabeza(d, 'leon', -50, 58); d.textos([-68, -18, 68, 60], { mar: 6 }); }],
  elefante: ['Animales', 'Elefante', ['bagel', 'lilita'], 'DCE6EF 34495E E8A7B4 8FA9BF FFFFFF F6C453', d => { d.S = d.dib(c => { for (const [x, y, u, v] of [[-52, 22, 28, 25], [-22, 6, 36, 32], [24, 8, 38, 32], [54, 24, 26, 23], [0, 34, 60, 26]]) { c.beginPath(); c.ellipse(x, y, u, v, 0, 0, 7); c.fill(); } }); bebCabeza(d, 'elefante', -32, 56, { como: { e: 's' } }); d.pon('estrella', 57, -16, 17, { sale: true, como: { a: 'e' }, g: 0.2 }); d.pon('estrella', 45, -34, 10, { sale: true, como: { a: 'e' }, g: -0.2 }); d.pon('corazon', -58, -12, 12, { sale: true, g: -0.3 }); d.textos([-76, -4, 76, 58], { mar: 4 }); }],
  zorro: ['Animales', 'Zorro', ['courgette', 'lilita'], 'F6EFE0 4A3A32 D9793F 7E9F72 FFFFFF EFC27B', d => { d.S = d.forma('hexagono', 154, 118, 21); for (const s of [1, -1]) { d.pon('ramita', s * 42, -42, 38, { g: s * 0.75, sale: true, como: { e: 's' } }); d.pon('hoja', s * 11, 69, 19, { g: s * 1.15, como: { e: 's' } }); } bebCabeza(d, 'zorro', -48, 58, { como: { s: 'a' } }); d.textos([-72, -14, 72, 62], { mar: 6 }); }],
  panda: ['Animales', 'Panda', ['bagel', 'lilita'], 'CFE0CF 2F3437 F0A7B4 6E9A6C FFFFFF EFC27B', d => { d.S = d.caja(0, 17, 141, 126, 12); for (const s of [1, -1]) d.pon('bambu', s * 53, -16, 46, { esp: s < 0, como: { e: 's' } }); bebCabeza(d, 'panda', -50, 58); d.varios('corazon', [[0, 70, 8]]); d.textos([-66, -16, 66, 66], { mar: 6 }); }],
  dino: ['Animales', 'Dinosaurio', ['bagel', 'lilita'], 'F4EEDC 304A40 7FA86B F2A65A FFFFFF 4F8FA8', d => { d.S = d.caja(8, 0, 144, 92, 10); d.pon('dino', -48, 1, 96, { sale: true, esp: true }); d.varios('estrella', [[65, -36, 11, 0.2], [7, -37, 8, -0.2]], { como: { a: 's' } }); d.pon('pino', 68, 34, 26, { sale: true, como: { e: 'a' } }); d.textos([-14, -42, 76, 42], { mar: 5, centrado: false }); }],
  letra: ['Inicial grande', 'Inicial y nombre', ['pacifico', 'lilita'], 'A9C3D8 2F435B F6C453 F6C453 FFFFFF E8A0A8', d => bebLetra(d)],
  'letra-oso': ['Inicial grande', 'Inicial con osito', ['pacifico', 'lilita'], 'E4D3C8 5B4030 E3A29A C49A6C FFF8EC 9DB5A0', d => bebLetra(d, q => q.pon('oso', 0, -13, 43, { sale: true }))],
  'letra-globos': ['Inicial grande', 'Inicial con globos', ['vibes', 'lilita'], 'F2DCDC 7A3F55 D98292 C9A86B FFFFFF A8C3D6', d => bebLetra(d, q => { q.pon('globito', -7, -22, 52, { sale: true, aire: 0 }); q.pon('globito', 14, -8, 31, { sale: true, como: { a: 'e' } }); })],
  'letra-conejo': ['Inicial grande', 'Inicial con conejo', ['pacifico', 'lilita'], 'DCD3E6 5B4A66 E8A0B4 8CA58F FFFFFF EFC27B', d => bebLetra(d, q => { q.pon('hoja', -19, 0, 19, { g: -0.9, sale: true, como: { e: 's' } }); q.pon('hoja', 19, 0, 19, { g: 0.9, sale: true, como: { e: 's' } }); q.pon('conejito', 0, -18, 52, { sale: true }); q.pon('flor', -17, 5, 14, { sale: true, como: { s: 'e' } }); })],
  'letra-cohete': ['Inicial grande', 'Inicial con cohete', ['bagel', 'lilita'], '26345C 26345C F2785C F6C453 EEF2FA 8FB7DE', d => bebLetra(d, q => { q.pon('planeta', -13, -30, 18, { sale: true }); q.pon('cohete', 5, -12, 54, { sale: true, g: 0.45 }); q.varios('estrella', [[-15, -6, 10, 0.2], [17, -36, 8, -0.2]], { sale: true, como: { a: 's' } }); })],
  luna: ['Con forma', 'Luna y conejo', ['pacifico', 'lilita'], '33457A FFFFFF F6C453 F6C453 DDE6F5 E8A0B4', d => { bebLuna(d); d.pon('conejito', -30, -13, 62, { sale: true, como: { a: 'e', n: 'p' } }); d.textos([-70, 12, 70, 76], { mar: 5 }); }],
  'luna-oso': ['Con forma', 'Luna y osito', ['bagel', 'lilita'], 'EFE3D0 5B4030 E3A29A C49A6C FFFFFF E0BC5C', d => { bebLuna(d); d.pon('oso', -32, -4, 47, { sale: true }); d.textos([-70, 12, 70, 76], { mar: 5 }); }],
  globo: ['Con forma', 'Globo aerostático', ['bagel', 'lilita'], 'E7A6A1 5A3F48 A84C5C D9AA69 FFFFFF F9DDDB', d => { const { F } = d; d.S = or(d.dib(c => { c.beginPath(); c.moveTo(-20, 48); c.bezierCurveTo(-28, 30, -62, 12, -62, -20); c.bezierCurveTo(-62, -58, -34, -80, 0, -80); c.bezierCurveTo(34, -80, 62, -58, 62, -20); c.bezierCurveTo(62, 12, 28, 30, 20, 48); c.closePath(); c.fill(); }), d.caja(0, 52, 34, 14, 2)); const S0 = erode(F, d.S, 2.6 * d.k); d.Lz.pon('e', and(S0, d.dib(c => { for (const x of [-46, 0, 46]) { c.beginPath(); c.ellipse(x, -84, 15, 27, 0, 0, 7); c.fill(); } }))); d.Lz.pon('e', and(S0, d.dib(c => { c.beginPath(); c.ellipse(0, 41, 9, 14, 0, 0, 7); c.fill(); }))); d.ob = or(d.ob, dilate(F, d.Lz.todo(), 2 * d.k)); d.pon('corazon', 0, -68, 11); d.pon('cesta', 0, 65, 27, { sale: true, margen: 1.6 }); d.pon('nube', -50, 38, 25, { sale: true }); d.pon('nube', 51, 30, 21, { sale: true, esp: true }); d.textos([-60, -56, 60, 26], { mar: 5 }); d.tw = 30; d.Lb = 74; }],
  corazon: ['Con forma', 'Corazón con lazo', ['vibes', 'dmserif'], 'FBE6E8 6E3F52 D97788 D9A94A FFFFFF 8CA58F', d => { d.S = d.forma('corazon', 160, 147); d.linea('a', 3, 1.9); d.pon('lazo', 0, -50, 36, { sale: true, margen: 1.8 }); d.varios('corazon', [[-44, -44, 10, -0.2], [44, -44, 10, 0.2], [0, 50, 10]]); d.textos([-72, -34, 72, 46], { mar: 7 }); d.punta = 0.12; }],
  body: ['Con forma', 'Body de bebé', ['bagel', 'lilita'], 'CFE0D4 3F564B F0AE8C EFC27B FFFFFF A8C3D6', d => { d.S = d.dib(c => { c.beginPath(); c.moveTo(-26, -76); c.quadraticCurveTo(0, -52, 26, -76); c.bezierCurveTo(52, -72, 68, -56, 80, -34); c.quadraticCurveTo(68, -16, 52, -12); c.quadraticCurveTo(47, -20, 44, -26); c.bezierCurveTo(46, 10, 44, 30, 46, 44); c.bezierCurveTo(28, 50, 24, 60, 22, 79); c.lineTo(-22, 79); c.bezierCurveTo(-24, 60, -28, 50, -46, 44); c.bezierCurveTo(-44, 30, -46, 10, -44, -26); c.quadraticCurveTo(-47, -20, -52, -12); c.quadraticCurveTo(-68, -16, -80, -34); c.bezierCurveTo(-68, -56, -52, -72, -26, -76); c.fill(); }); const { F, k } = d; d.Lz.pon('a', and(erode(F, d.S, 1.6 * k), d.dib(c => { c.lineWidth = 5; c.beginPath(); c.moveTo(-30, -78); c.quadraticCurveTo(0, -47, 30, -78); c.stroke(); for (const s of [1, -1]) { c.beginPath(); c.moveTo(s * 48, -9); c.quadraticCurveTo(s * 66, -14, s * 83, -34); c.stroke(); } }))); d.ob = dilate(F, d.Lz.M.a, 1.5 * k); d.varios('estrella', [[-58, -40, 11, 0.2], [58, -40, 11, -0.2]], { como: { a: 's' } }); d.pon('oso', 0, 47, 27, { como: { s: 's' } }); for (const x of [-11, 0, 11]) d.Lz.pon('c', d.elip(x, 71, 2.6)); d.textos([-44, -52, 44, 33], { mar: 4 }); d.tw = 36; d.Lb = 72; }],
  foto: ['Con forma', 'Marco de foto', ['vibes', 'dmserif'], 'F7F2EB 5B4A42 D99AA5 C9B08B FFFFFF 8CA58F', d => { const { F, k } = d; d.S = d.forma('arco', 125, 160); const v = d.caja(0, -27, 52, 68, 2), m = d.caja(0, -27, 61, 77, 4); d.Lz.pon('s', sub(m, v)); d.ob = or(d.ob, dilate(F, m, 2.4 * k)); d.quita = v; d.ventana = [52 * k, 68 * k]; for (const s of [1, -1]) { d.pon('ramita', s * 45, -24, 38, { g: s * 0.12 }); d.pon('corazon', s * 46, 4, 9); } d.textos([-58, 14, 58, 76], { mar: 5 }); }] };
/* media luna con una nube delante, donde van los textos */
function bebLuna(d) { d.S = or(d.dib(c => { c.beginPath(); c.arc(-4, -5, 75, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(-28, -20, 66, 0, 7); c.fill(); c.fillRect(-90, -76, 84, 160); }), d.dib(c => { for (const [x, y, u, v] of [[-50, 52, 26, 24], [-20, 40, 34, 28], [22, 42, 34, 28], [52, 54, 24, 22], [0, 60, 56, 20]]) { c.beginPath(); c.ellipse(x, y, u, v, 0, 0, 7); c.fill(); } })); d.varios('estrella', [[46, -40, 13, 0.2], [57, -14, 10, -0.3], [28, -60, 9, 0.4], [54, 10, 9, 0]], { como: { a: d.p.estilo === 'luna' ? 's' : 'e' } }); }
const BEB_PAL = { rosa: ['Rosa', 'FBE4E8 7A3F55 D97788 F2B8C2 FFFFFF 8CA58F'], cielo: ['Cielo', 'CFE4F2 27496D 5E9CC7 F0B64B FFFFFF E8A0A8'], salvia: ['Salvia', 'E3EBDD 3F5B47 7E9F72 C9A06B FFFFFF E3A29A'], crema: ['Crema', 'F7EBD8 5B4030 D98B79 C49A6C FFFFFF 9DB5A0'], noche: ['Noche', '26345C FFFFFF F2A65A F6C453 E6ECF8 8FB7DE'], lila: ['Lila', 'E4DAF0 54407A A98AD0 D9B26A FFFFFF 8CA58F'], blanco: ['Blanco', 'FFFFFF 3F4A5A 8FA9BF C9B08B EEF1F5 A8C3D6'], alegre: ['Alegre', 'FFFFFF 1F3F8F E8433F F6B81C DDE9FF 35A5C4'] };
const bebEst = p => BEB_EST[p.estilo] || BEB_EST.sencillo, bebCol = p => { const v = (BEB_PAL[p.paleta] ? BEB_PAL[p.paleta][1] : bebEst(p)[3]).split(' ').map(h => '#' + h); return { p: v[0], n: v[1], a: v[2], s: v[3], c: v[4], e: v[5] }; };
function bebPlaca(p, L, o = {}) {
  const d = bebLienzo(p, L, o), { F, Lz } = d; if (!o.rapido) amoSit(F, p, d.k); bebEst(p)[4](d); if (!o.rapido) { amoMas(F, Lz, p, d.col, d.k, true); amoMas(F, Lz, p, d.col, d.k, false); } let S = or(d.S, d.sale); { const cs = components(F, S, 1); if (cs.length > 1) S = or(...cs.filter(m => K.count(m) / F.res ** 2 > 12 * d.k ** 2)); }   /* fuera las migas */
  for (const h of [1, 2.5, 5, 9, 15]) { if (components(F, S, 1).length < 2) break; S = close(F, S, h * d.k); } if (components(F, S, 1).length > 1) S = mesaUne(F, S, components(F, S, 1).sort((a, b) => K.count(b) - K.count(a))[0], () => true, 6 * d.k);
  /* se tapan los huecos; en las iniciales solo los pequeños, para no cegar la A o la O */
  const lleno = fillHoles(F, S); S = /^letra/.test(p.estilo) ? or(S, ...components(F, sub(lleno, S), 1).filter(m => K.count(m) / F.res ** 2 < 70 * d.k ** 2)) : lleno; if (d.quita) { S = sub(S, d.quita); Lz.corta(sub(K.inv(F, F.blank()), dilate(F, d.quita, 0.4))); }
  const bb = bbox(F, S); return { F, S, Lz, col: d.col, bb, yb: bb.y1, avisos: [...new Set(d.avisos)], tw: d.tw && d.tw * d.k, Lb: d.Lb && d.Lb * d.k, punta: d.punta, ventana: d.ventana, k: d.k };
}

/* argollas para la cuerda: dos, a los lados, apoyadas en el borde de arriba */
function bebArgollas(pl, dAg) { const { F, S, bb } = pl, r = dAg / 2, R = r + 2.6; let U = S, H = F.blank(); for (const s of [-1, 1]) { let x = bb.cx + s * bb.bw * 0.27; const i = Math.round(x * F.res + F.w / 2); let j = 0; while (j < F.h && !S[j * F.w + i]) j++; const y = (j + 0.5 - F.h / 2) / F.res - r - 0.7; U = or(U, F.disk(x, y, R), F.rect(x - R * 0.8, y, x + R * 0.8, y + R + 1)); H = or(H, F.disk(x, y, r)); }
  pl.S = sub(U, H); pl.Lz.corta(sub(K.inv(F, F.blank()), dilate(F, H, 1.2))); }
function gBebe(p) {
  mesaCSG(); const e = p.grosor, sc = amoSaco(), pie = p.donde === 'pie', cuerda = p.donde === 'cuerda', extra = cuerda ? 2 * (p.dAg + 6) : pie ? 2 * AMO_LEN + 4 : 0;
  /* primero en pequeño, para saber cuánto ocupa con estos textos; luego a la medida justa */
  const a = bebPlaca(p, p.lado, { fina: false, rapido: true, fw: p.lado * 1.4, fh: p.lado * 1.3 }), L = p.lado * Math.max(0.6, Math.min(1.7, p.lado / Math.max(a.bb.bw, a.bb.bh))), q = L / p.lado, lim = v => 2 * Math.max(Math.abs(v[0]), Math.abs(v[1])) * q + 14;
  const pl = bebPlaca(p, L, { fw: lim([a.bb.x0, a.bb.x1]), fh: lim([a.bb.y0, a.bb.y1]) + extra }), W = pl.bb.bw, H = pl.bb.bh, av = pl.avisos; if (cuerda) bebArgollas(pl, p.dAg);
  let b = null; if (pie) { if (pl.punta) { const { F } = pl, y = pl.bb.y1 - H * pl.punta; pl.S = and(pl.S, F.rect(-F.W, -F.H, F.W, y)); pl.Lz.corta(F.rect(-F.W, -F.H, F.W, y - 0.3)); pl.yb = y; pl.bb = bbox(F, pl.S); }
    const tw = pl.tw || (['redondo', 'recto'].includes(p.pieAncho) ? 0 : W * (/^(nubes|arcoiris|tren|dino|panda|luna|elefante|foto)/.test(p.estilo) ? 0.56 : 0.4)); b = amoDePie(sc, p, pl, e, { r: 9, tw, L: pl.Lb || tw + 16, D: Math.max(30, Math.min(60, H * 0.32)) }); }
  amoCabe(pl.bb.bw, pl.bb.bh + (pie ? AMO_LEN : 0)); amoPieza(sc, p, pl, e, { nombre: 'Cartel', grupo: 'Cartel', monta: pie ? b.monta : amoTumbada });
  const usa = new Set([pl.col.p, ...Object.entries(pl.Lz.M).filter(([, m]) => K.count(m)).map(([r]) => pl.col[r])]).size; if (p.impresion === 'ams' && usa > 4) av.push(`Son ${usa} colores: con un solo AMS caben 4, así que pon el mismo color en dos sitios.`);
  const como = pie ? `De pie mide ${amoMm(W)} mm de ancho y ${amoMm(b.alto)} de alto con la base.` : `Mide ${amoMm(W)} × ${amoMm(H)} mm.` + (cuerda ? ' Lleva dos argollas arriba para la cuerda.' : ' Para la pared, con cinta de doble cara por detrás.');
  return amoFin(sc, p, [pie ? W : pl.bb.bw, pie ? b.D : pl.bb.bh], como + (pl.ventana ? ` La ventana es de ${amoMm(pl.ventana[0])} × ${amoMm(pl.ventana[1])} mm: la foto, un poco más grande, se pega por detrás.` : '') + ' Se imprime tumbado y sin soportes.' + amoComo(p, e), av, { ...(pie ? {} : { tumbado: true }), ...(REC_V.px ? { col: pl.col } : {}) });
}
/* miniaturas de los estilos, con los textos de verdad */
function bebMini(k, v) { const f = bebEst({ estilo: k })[2], F = frame(176, 172, { margin: 0, maxPx: 190, res: 1.1 }), pl = bebPlaca({ ...v, estilo: k, fuente: f[0], fuente2: f[1], paleta: 'estilo', fuenteL: 'dmserif' }, 158, { F, rapido: true }); return [F, pl]; }

/* ---------- Regalos de amor ----------
   Llaveros, juegos, cajas y tarjetas. Cada pieza lleva dos colores como mucho (una base y lo que sobresale), así que basta un cambio de filamento por placa.
   Los colores se llaman Color 1, 2 y 3: lo que comparte color cambia a la vez. */
const REG_PAL = { rojo: ['Rojo y blanco', 'D3243B FFFFFF F6B9C4'], rosa: ['Rosa y rojo', 'F6B9C4 C81E3A FFFFFF'], fucsia: ['Negro y fucsia', '1F2024 F0368C FFFFFF'], azul: ['Azules', 'A9D3EC 2463C9 FFFFFF'], lila: ['Lilas', 'CDB8E8 7A3BA8 FFFFFF'], crema: ['Crema y rojo', 'FFF4E4 B3283C E8A9A0'], menta: ['Menta', 'BFE5D5 1F6F5C FFFFFF'], negro: ['Blanco y negro', 'FFFFFF 1F2024 D3243B'], oro: ['Negro y oro', '1F2024 D9B04A FFFFFF'], sol: ['Amarillo y negro', 'F5C52B 1F2024 FFFFFF'], caramelo: ['Rojo y rosa', 'C81E3A F6B9C4 FFFFFF'], rosado: ['Rojo y rosa claro', 'D3243B F9CDD5 FFFFFF'] };
const regCol = p => (REG_PAL[p.paleta] || REG_PAL.rojo)[1].split(' ').map((h, i, a) => '#' + (p.uno ? a[0] : h));
const regMarco = (w, h) => frame(w, h, { margin: 2, res: 9, maxPx: 1300 });
/* el texto más grande que cabe en la zona A, midiendo la letra de verdad y en 1, 2 o 3 líneas. Devuelve la máscara, o null */
let REG_P = null;
/* el dibujito de los regalos: un corazón, o el símbolo que se elija. x: centro, yb: abajo, h: alto */
function regSim(F, x, yb, h, p = REG_P) {
  const k = (p && p.simbolo) || 'corazon', e = ((p && +p.tamSim) || 100) / 100, g = ((p && +p.giroSim) || 0) * Math.PI / 180, y = yb - h / 2; if (k === 'corazon' && e === 1 && !g) return F.draw(c => { c.translate(x, yb); mesaCorazon(c, h); });
  if (k === 'corazon') return recCorEn(F, x, y, h * e, g); return F.con(recMat(x, y, g, 1, 0, 0), () => adoIcono(F, k, x, y, h * e));
}
/* un símbolo debajo del texto de una tapa: devuelve el dibujo y la zona que queda para el texto. Sin texto va en medio y más grande */
function regSimTapa(F, S, p, m, t) {
  if (!p.corazoncito) return {}; const Z = erode(F, S, m), b = bbox(F, Z), solo = !String(t || '').trim(), h = b.bh * (solo ? 0.5 : 0.24), y = b.y0 + b.bh * (solo ? 0.46 : 0.74);
  return { dibujo: and(regSim(F, b.cx, y + h / 2, h, p), Z), zonaTapa: solo ? null : and(Z, F.rect(-F.W, -F.H, F.W, y - h / 2 - 0.8)) };
}
/* el símbolo como pieza suelta: silueta gordita, sin huecos ni trozos sueltos, que cabe en w × h */
function regSimPieza(F, w, h, p, gordo = 1.4) {
  let t = h - 2 * gordo, C = null; const e = Math.min(1, (+p.tamSim || 100) / 100); for (let i = 0; i < 3; i++) { const M = regSim(F, 0, t / 2, t, { ...p, tamSim: 100 }), T = fillHoles(F, close(F, dilate(F, M, gordo), 2)); C = components(F, T, 4).sort((a, b) => K.count(b) - K.count(a))[0] || T; const b = bbox(F, C), k = Math.min(w / b.bw, h / b.bh) * e; if (Math.abs(k - 1) < 0.03 || i === 2) break; t *= k; }
  const b = bbox(F, C); return shift(F, C, -b.cx, -b.cy);
}
let REG_S = null;   /* { p, n: rejillas vistas, F: las que llevan texto, den: dentro de un texto } mientras se hace un regalo */
function regTexto(F, A, t, fuente, o = {}) {
  const R = REG_S; if (!R || R.den || o.espejo || !A) return regTexto0(F, A, t, fuente, o); if (F.deR !== R) { F.deR = R; recSitios(F, R.p, 1, 'f' + R.n++ + '_'); R.F.push(F); } if (!String(t || '').trim() || !K.count(A)) { F.el(''); return null; }
  let nul = false; const M = F.el(String(t).replace(/\s*\n\s*/g, ' '), q => { R.den = true; try { const m = regTexto0(F, A, t, q.f || fuente, o); nul = !m; return m || F.blank(); } finally { R.den = false; } }, { g: (o.giro || 0) * Math.PI / 180 }); if (nul) return null;
  const e = F.els[F.els.length - 1]; if (e) e.A = A; if (e && e.mu) { const x = M.x, m = and(M, dilate(F, A, 0.8)); m.x = x; e.M = m; return m; } return M;
}
function regTexto0(F, A, t, fuente, o = {}) {
  t = String(t || '').trim(); if (!t || !K.count(A)) return null; const f = font(fuente), bb = bbox(F, A), rot = (o.giro || 0) * Math.PI / 180, lh = o.lh || 1.06, S = 12, pen = z => 1 - 0.5 * z; let mejor = null;
  const ops = t.includes('\n') ? [t.split('\n').map(q => q.trim()).filter(Boolean)] : amoParrafo(t, f, [], o.lineas || 3).map(l => l.map(q => q.q[0].t));
  for (const ls of ops) { const m = measure(ls, f, lh), d = Math.hypot(m.w, m.h) * S, G = frame(d, d, { margin: 1, res: 3.2, maxPx: 900, pleno: true }), M = G.text(ls, f, S, 0, 0, { rot, lh }), B = sub(M, erode(G, M, 0.45)), pts = []; let n = 0; for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) if (B[j * G.w + i] && n++ % 3 === 0) pts.push((i + 0.5 - G.w / 2) / G.res / S, (j + 0.5 - G.h / 2) / G.res / S);
    const entra = (s, x, y) => { for (let k = 0; k < pts.length; k += 2) { const i = Math.round((pts[k] * s + x) * F.res + F.w / 2 - 0.5), j = Math.round((pts[k + 1] * s + y) * F.res + F.h / 2 - 0.5); if (i < 0 || j < 0 || i >= F.w || j >= F.h || !A[j * F.w + i]) return false; } return true; };
    for (const a of o.fijo ? [0] : [0, 0.06, -0.06, 0.13, -0.13, 0.2, -0.2]) for (const b of o.fijo ? [0] : [0, 0.06, -0.06, 0.13, -0.13, 0.2, -0.2, 0.27, -0.27]) { const x = bb.cx + a * bb.bw, y = bb.cy + b * bb.bh, q = pen(Math.abs(a)) * pen(Math.abs(b)) * (1 - 0.04 * (ls.length - 1)); if (mejor && !entra(mejor.nota / q, x, y)) continue; let lo = 0, hi = o.max || 60; for (let i = 0; i < 12; i++) { const s = (lo + hi) / 2; if (entra(s, x, y)) lo = s; else hi = s; } if (!mejor || lo * q > mejor.nota) mejor = { nota: lo * q, s: lo, x, y, ls }; } }
  if (!mejor || mejor.s < 1) return null; const s = mejor.s * (o.tam || 100) / 100, con = b => F.text(mejor.ls, f, s, mejor.x, mejor.y, { rot: o.espejo ? -rot : rot, lh, ...(b ? { bold: b } : {}) }); let M = con(0); if (K.count(sub(M, K.open(F, M, 0.2))) > K.count(M) * 0.06) M = con(Math.min(0.4, s * 0.05));
  M.x = measure(['x'], f).h * s; if (o.espejo) { const E = F.blank(); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) E[j * F.w + i] = M[j * F.w + F.w - 1 - i]; E.x = M.x; return E; } return M;
}
/* agujero para la anilla en el borde, mirando desde el centro c hacia ang (0 = arriba, + = derecha). 'fuera': lengüeta; 'dentro': en la propia pieza */
function regAnilla(F, S, p, ang, c = [0, 0], evita) {
  if (p.anilla === 'no') return { S, libre: F.blank() }; const g = (ang + (+p.mueve || 0)) * Math.PI / 180, u = [Math.sin(g), -Math.cos(g)], r = p.dAg / 2, esta = t => { const i = Math.round((c[0] + u[0] * t) * F.res + F.w / 2 - 0.5), j = Math.round((c[1] + u[1] * t) * F.res + F.h / 2 - 0.5); return i >= 0 && j >= 0 && i < F.w && j < F.h && S[j * F.w + i]; };
  let t = Math.hypot(F.W, F.H) / 2; while (t > 0 && !esta(t)) t -= 0.1; const q = p.anilla === 'dentro' ? t - r - 2.4 : t + r + 0.4, x = c[0] + u[0] * q, y = c[1] + u[1] * q, H = F.disk(x, y, r); let U = S;
  if (p.anilla !== 'dentro') { const a = t - 2; let L = or(F.disk(x, y, r + 2.4), F.draw(k => { k.lineWidth = 2 * r + 3.6; k.lineCap = 'butt'; k.beginPath(); k.moveTo(c[0] + u[0] * a, c[1] + u[1] * a); k.lineTo(x, y); k.stroke(); })); if (evita) L = sub(L, evita); U = or(S, L); }
  return { S: sub(U, H), libre: F.disk(x, y, r + (p.anilla === 'dentro' ? 1.6 : 2.4)), c: [x, y] };
}
/* cuerpo con el canto de arriba redondeado, a escalones de una capa */
function regCuerpo(F, S, e, r = 0) { if (REG_S && REC_V.px) (F.cu = F.cu || []).push(S); r = Math.min(r, e * 0.6); if (r < 0.2) return K.maskSolid(F, S, 0, e); const l = [K.maskSolid(F, S, 0, e - r)], n = Math.max(1, Math.round(r / 0.2)), d = r / n; for (let i = 0; i < n; i++) { const h = (i + 1) * d, m = erode(F, S, r - Math.sqrt(Math.max(0, r * r - h * h)) || 0.01); if (K.count(m)) l.push(K.maskSolid(F, m, e - r + i * d - 0.01, e - r + h)); } return K.union(l.filter(Boolean)); }
/* una pieza: base de un color (cb) y relieve de otro (cr). o.atras: letras grabadas por detrás */
function regPieza(sc, p, o) {
  const { F, S, e, cb, cr, nombre } = o, C = regCol(p), r = o.canto ?? p.canto ?? 0; let sol = regCuerpo(F, S, e, r); const id = o.id || '';
  if (String(p.detras || '').trim() && !o.sinDetras) { const A = sub(erode(F, S, 3), o.libre ? dilate(F, o.libre, 1) : F.blank()), E = F.blank(); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) E[j * F.w + i] = A[j * F.w + F.w - 1 - i]; const D = regTexto(F, E, p.detras, p.fuenteD || p.fuente, { espejo: true, max: 9 }); if (D) { if (D.x < 1.3) sc.av.push('Lo de detrás sale muy pequeño: acórtalo.'); sol = K.subtract(sol, K.maskSolid(F, D, -1, 0.6)); } else sc.av.push('Lo de detrás no cabe: acórtalo.'); }
  if (o.solido) sol = o.solido(sol); const capas = [{ ...LM(nombre + id, K.solidMesh(sol), C[cb - 1]), de: 'Color ' + cb }], lisa = erode(F, S, Math.max(0.3, r)); let M = o.relieve && and(o.relieve, lisa);
  if (REG_S && F.els) { const rp = [], suy = []; for (const x of F.els) if (!x.pz && (x.no || o.relieve && K.count(and(x.M, o.relieve)) > K.count(x.M) * 0.6 && K.count(and(x.M, S)) > K.count(x.M) * 0.3)) { x.pz = 1; rp.push(x); if (x.no) continue; x.c0 = cr; x.c = +x.q.c || cr; if (x.c !== cr) { M = sub(M, x.M); suy.push([and(x.M, lisa), x.c, x.et.slice(0, 20)]); sc.varios = true; } }
    if (REC_V.px) { if (rp.length) REC_V.caras.push({ F, S, c: cb, nombre: nombre + id, k: 1, els: rp, deco: M ? [[M, cr]] : [] }); return; } for (const [m, c, n] of suy) if (K.count(m)) capas.push({ ...LM(nombre + ': ' + n + id, mesaMalla(F, m, e, e + p.relieve), C[c - 1]), de: 'Color ' + c }); }
  if (M && K.count(M)) capas.push({ ...LM(nombre + ': relieve' + id, mesaMalla(F, M, e, e + p.relieve), C[cr - 1]), de: 'Color ' + cr }); sc.pon(o.grupo || nombre, true, mesaObj(nombre + id, capas, o.monta || amoTumbada));
}
/* varios nombres de una vez: se hace la pieza con cada uno y van todas al mismo proyecto */
let REG_LIS = null; const recLista = (p, k, g) => { const v = recLs(p.lista).slice(0, 30); if (!v.length || REC_V.px) return g(p); REG_LIS = { n: v.length, i: 0, sc: null }; try { let q; for (const t of v) { REG_LIS.ya = REG_LIS.sc ? new Map(REG_LIS.sc.g.map(a => [a.nombre, a.objs.length])) : new Map(); q = g({ ...p, [k]: t, copias: 1 }); REG_LIS.i++; } return q; } finally { REG_LIS = null; } };
const recLisP = area('lista', 'Varios de una vez: un nombre por línea (vacío = solo el de arriba)', '');
const regSaco = () => { if (REG_LIS && REG_LIS.sc) return REG_LIS.sc; const s = amoSaco(); s.av = []; if (REG_LIS) REG_LIS.sc = s; return s; };
function regFin(sc, p, W, H, note, o = {}) {
  if (REC_V.px) { if (REG_S) for (const F of REG_S.F) for (const e of F.els) { if (e.pz || !e.no && !K.count(e.M)) continue; if (e.no) { if (REC_V.caras.length) REC_V.caras[0].els.push(e); else REC_V.caras.push({ F, S: F.blank(), c: 1, nombre: '', k: 1, els: [e], deco: [] }); continue; }
    /* los de cajas y tapas: cada texto en su cara, o en la zona donde cabe */
    const n = K.count(e.A), d = (F.de || []).find(([m]) => m.length === e.M.length && K.count(and(e.M, m)) > K.count(e.M) * 0.6), cu = (F.cu || []).filter(m => m.length === e.A.length && K.count(and(m, e.A)) > n * 0.97).sort((a, b) => K.count(a) - K.count(b))[0]; e.c = d ? d[1] : 0; REC_V.caras.push({ F, S: cu || dilate(F, e.A, 1.5), c: e.c === 1 ? 2 : 1, nombre: e.et.slice(0, 22), k: 1, els: [e], deco: [] }); }
    throw { vista: recHoja(p, REC_V.caras) }; }
  if (REG_LIS) { const q = REG_LIS, i = q.i; if (!i) { q.W = W; q.H = H; q.cc = Math.ceil(Math.sqrt(q.n * H / W)) || 1; } if (i) for (const g of sc.g) for (const a of g.objs.slice(q.ya.get(g.nombre) || 0)) { const id = ' · ' + (i + 1); a.nombre += id; a.capas = a.capas.map(l => ({ ...l, name: l.name + id })); a.monta = [a.monta[0], [a.monta[1][0] + (i % q.cc) * (q.W + 8), a.monta[1][1] - Math.floor(i / q.cc) * (q.H + 8), a.monta[1][2]]]; } if (i < q.n - 1) return null; note = `Son ${q.n}, uno por nombre. ` + note; }
  if (sc.varios && !p.uno) o = { como: ' Se imprime sin soportes. Hay textos de otro color a la misma altura: hace falta AMS.' };
  if (p.uno) { for (const g of sc.g) { g.colores = false; for (const q of g.objs) for (const c of q.capas) if (/^Color \d$/.test(c.de)) c.de = 'Color 1'; } o = { como: (o.como || ' Se imprime tumbado y sin soportes.').replace(/ ?[^.]*\b(AMS|filamento|colores?)\b[^.]*\./g, '') + ' Va todo de un solo color: los textos y los dibujos se leen por el relieve.' }; }
  const n = Math.max(1, Math.round(+p.copias || 1)); if (n > 1) for (const g of sc.g) { const o0 = g.objs.slice(), cc = Math.ceil(Math.sqrt(n * H / W)) || 1; for (let i = 1; i < n; i++) for (const q of o0) { const id = ' · ' + (i + 1); g.objs.push({ ...q, nombre: q.nombre + id, capas: q.capas.map(l => ({ ...l, name: l.name + id, mesh: mesaCopia(l.mesh) })), monta: [q.monta[0], [q.monta[1][0] + (i % cc) * (W + 8), q.monta[1][1] - Math.floor(i / cc) * (H + 8), q.monta[1][2]]] }); } }
  const sal = mesaSalida(sc.g, note + (o.como || ' Se imprime tumbado y sin soportes.') + (o.capa ? ` Sin AMS: cambia el filamento a los ${amoMm(o.capa)} mm, una sola vez en cada placa.` : '') + (sc.av.length ? ' ' + [...new Set(sc.av)].join(' ') : ''));
  /* lo que queda bajito se enseña desde más arriba, para que se lea */
  const mi = [1e9, 1e9, 1e9], ma = [-1e9, -1e9, -1e9]; for (const l of sal.layers) { const P = l.mesh.pos, m = l.montaje; for (let i = 0; i < P.length; i += 30) for (let k = 0; k < 3; k++) { const v = m[k] * P[i] + m[4 + k] * P[i + 1] + m[8 + k] * P[i + 2] + m[12 + k]; if (v < mi[k]) mi[k] = v; if (v > ma[k]) ma[k] = v; } } sal.tumbado = ma[2] - mi[2] < 0.36 * Math.max(ma[0] - mi[0], ma[1] - mi[1]); return sal;
}
const regChica = (sc, M) => { if (!M) sc.av.push('Algún texto no cabe: acórtalo o sube la medida.'); else if (M.x < 1.3) sc.av.push('Hay letras muy pequeñas: quizá no salgan limpias con boquilla de 0,4.'); return M; };
/* dos llaveros que encajan. T: las dos juntas; L: lo que es de la izquierda (con su saliente) */
function regPareja(p, F, T, L, W, H, o = {}) {
  const sc = regSaco(), gap = 2 * p.holgura, mayor = m => components(F, m, 1).sort((a, b) => K.count(b) - K.count(a))[0] || m, A = mayor(and(T, L)), B = mayor(sub(T, dilate(F, A, Math.max(0.05, gap)))), e = p.grosor, caja = [];
  for (const s of [-1, 1]) { const S0 = s < 0 ? A : B, otra = dilate(F, s < 0 ? B : A, Math.max(0.05, gap)), n = String(s < 0 ? p.nombre1 : p.nombre2).trim(), an = regAnilla(F, S0, p, s * (o.ang ?? 45), o.centro || [0, 0], otra), S = o.corta ? sub(an.S, o.corta) : an.S; let M = o.marca ? and(o.marca(s), S) : F.blank();
    let Z = sub(erode(F, S, (p.canto || 0) + 1.6), or(an.libre, dilate(F, M, 1.2))); if (o.corta) Z = sub(Z, dilate(F, o.corta, 1.4)); if (o.zona) Z = and(Z, o.zona(s)); if (n) { const t = regChica(sc, regTexto(F, Z, p.mayus ? n.toUpperCase() : n, p.fuente, { tam: p.tamTexto, giro: (o.giro || 0) + (+p.giro || 0), lineas: 2 })); if (t) M = or(M, t); }
    caja.push(bbox(F, S)); regPieza(sc, p, { F, S, e, cb: s < 0 ? 1 : 2, cr: s < 0 ? 2 : 1, relieve: M, libre: an.libre, nombre: s < 0 ? 'Mitad izquierda' : 'Mitad derecha' }); }
  const w = Math.max(...caja.map(q => q.x1)) - Math.min(...caja.map(q => q.x0)), h = Math.max(...caja.map(q => q.y1)) - Math.min(...caja.map(q => q.y0));
  return regFin(sc, p, w, h, `Juntas miden ${amoMm(w)} × ${amoMm(h)} mm. Cada mitad es un llavero y encajan entre sí.`, { capa: e });
}
const regCaja = (w, h) => regMarco(w + 26, h + 26);
/* corazón que encaja como un puzle */
function gRegCorazonPuzle(p) { mesaCSG(); const W = p.ancho, H = W * 0.89, F = regCaja(W, H), k = W / 68, y = 5 * k; return regPareja(p, F, F.shape('corazon', 0, 0, W, H), or(F.rect(-W, -W, 0, W), F.rect(-1, y - 3.1 * k, 4 * k, y + 3.1 * k), F.disk(6.6 * k, y, 5.4 * k)), W, H, { ang: 47, centro: [0, -H * 0.04] }); }
/* dos piezas de puzle unidas por un corazón */
function gRegPiezas(p) {
  mesaCSG(); const W = p.ancho, k = W / 76, H = 43 * k, F = regCaja(W + 10, H + 6), nudo = (x, y, gx, gy) => or(F.disk(x + gx * 4.6 * k, y + gy * 4.6 * k, 4.4 * k), F.draw(c => { c.lineWidth = 5 * k; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x - gx * 1.5 * k, y - gy * 1.5 * k); c.lineTo(x + gx * 4 * k, y + gy * 4 * k); c.stroke(); })), a = W / 2 - 4.5 * k, b = H / 2;
  let T = F.rect(-a - 4.5 * k, -b, a - 4.5 * k, b, 2.6 * k); const dx = -4.5 * k, x0 = -a + dx, x1 = a + dx, cx = dx; T = or(T, nudo(x1, 0, 1, 0)); T = sub(T, or(nudo(x0, 0, 1, 0), nudo(cx - a / 2, b, 0, -1), nudo(cx + a / 2, b, 0, -1)));
  const cor = F.draw(c => { c.translate(cx - 4.4 * k, 3 * k); c.rotate(Math.PI / 2); mesaCorazon(c, 14.5 * k); }), ang = Math.atan2(a / 2, b) * 180 / Math.PI;
  return regPareja(p, F, T, or(F.rect(-W, -W, cx, W), cor), W, H, { ang, centro: [cx, 0], zona: s => s < 0 ? F.rect(-W, -b, cx + 2 * k, b) : F.rect(cx, -b, W, b) });
}
/* dos chapas que juntas forman un corazón, en color o calado */
function gRegChapas(p) {
  mesaCSG(); const W = p.ancho, H = W * 1.45, k = W / 40, F = regCaja(W, H), T = F.rect(-W / 2, -H / 2, W / 2, H / 2, p.esquinas === 'rectas' ? 0.6 : 7 * k), cor = F.shape('corazon', 0, H * 0.2, W * 0.66, W * 0.6), cal = p.corazon === 'calado', r = p.dAg / 2;
  return regPareja({ ...p, anilla: p.anilla === 'no' ? 'no' : 'dentro' }, F, T, F.rect(-W, -H, 0, H), W, H, { ang: Math.atan2(W / 4, H / 2) * 180 / Math.PI, giro: -90, marca: cal ? null : () => cor, corta: cal ? cor : null, zona: () => F.rect(-W, -H / 2, W, H * 0.2 - W * 0.27) });
}
/* mejores amigos: un círculo (o un corazón) partido con una onda, con una cara entre los dos */
function gRegAmigos(p) {
  mesaCSG(); const W = p.ancho, c0 = p.formaA === 'corazon', H = c0 ? W * 0.9 : W, k = W / 72, F = regCaja(W, H), T = c0 ? F.shape('corazon', 0, 0, W, H) : F.disk(0, 0, W / 2), L = F.draw(c => { c.beginPath(); c.moveTo(-W, -W); for (let y = -W; y <= W; y += 0.5) c.lineTo(-7 * k * Math.sin(y / W * 2 * Math.PI), y); c.lineTo(-W, W); c.closePath(); c.fill(); }), y0 = c0 ? -4 * k : 0;
  const cara = p.cara === 'no' ? null : F.draw(c => { c.lineWidth = 3.4 * k; c.beginPath(); c.ellipse(-13 * k, y0 - 15 * k, 3.1 * k, 4.6 * k, 0, 0, 7); c.fill(); c.beginPath(); if (p.cara === 'guino') { c.arc(14 * k, y0 - 12 * k, 5 * k, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); } else { c.ellipse(13 * k, y0 - 15 * k, 3.1 * k, 4.6 * k, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(0, y0 + 2 * k, (c0 ? 15 : 20) * k, 0.45, Math.PI - 0.45); c.stroke(); });
  return regPareja(p, F, T, L, W, H, { ang: c0 ? 40 : 30, centro: [0, c0 ? -H * 0.05 : 0], marca: cara ? () => cara : null, zona: cara ? () => F.rect(-W, y0 - 9 * k, W, y0 + 10 * k) : null });
}
/* corazones de píxeles, uno por jugador */
const REG_PX = ['0011100011100', '0111110111110', '1111111111111', '1111111111111', '1111111111111', '1111111111111', '0111111111110', '0011111111100', '0001111111000', '0000111110000', '0000011100000', '0000001000000'];
function gRegPixel(p) {
  mesaCSG(); const W = p.ancho, c = W / 13, H = 12 * c, e = p.grosor, sc = regSaco(), F = regMarco(W + 8, H + 8), en = (i, j) => REG_PX[j] && REG_PX[j][i] === '1', cel = q => F.draw(k => { for (let j = 0; j < 12; j++) for (let i = 0; i < 13; i++) if (en(i, j) && q(i, j)) k.fillRect(-W / 2 + i * c - 0.03, -H / 2 + j * c - 0.03, c + 0.06, c + 0.06); }), T = cel(() => true), R = cel((i, j) => en(i - 1, j) && en(i + 1, j) && en(i, j - 1) && en(i, j + 1) && en(i - 1, j - 1) && en(i + 1, j - 1) && !((i === 2 && (j === 2 || j === 3)) || (i === 3 && j === 2)));
  /* las letras, en cuadraditos */
  const pix = (M, q) => { const n = Math.max(1, Math.round(q * F.res)), O = F.blank(); for (let y = 0; y < F.h; y += n) for (let x = 0; x < F.w; x += n) { let s = 0, t = 0; for (let b = y; b < Math.min(F.h, y + n); b++) for (let a = x; a < Math.min(F.w, x + n); a++) { s += M[b * F.w + a]; t++; } if (s > t * 0.5) for (let b = y; b < Math.min(F.h, y + n); b++) for (let a = x; a < Math.min(F.w, x + n); a++) O[b * F.w + a] = 1; } return O; };
  [p.nombre1, p.nombre2].forEach((n, i) => { n = String(n).trim(); if (!n && i) return; const an = regAnilla(F, T, { ...p, anilla: p.anilla === 'fuera' ? 'fuera' : p.anilla }, 34, [0, 0]); let M = sub(R, dilate(F, an.libre, 0)); const y = p.jugador ? H * 0.02 : H * 0.12;
    if (n) { const t = regChica(sc, regTexto(F, and(sub(erode(F, R, 0.9), dilate(F, an.libre, 0.6)), F.rect(-W, -H * 0.24, W, y + H * 0.04)), n, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lineas: 1 })); if (t) M = sub(M, pix(t, Math.max(0.5, t.x / 9))); }
    if (p.jugador) { const t = regTexto(F, and(erode(F, R, 0.9), F.rect(-W, y + H * 0.08, W, H * 0.27)), (p.letraJ || 'P') + (i + 1), p.fuente, { lineas: 1 }); if (t) M = sub(M, pix(t, Math.max(0.45, t.x / 9))); }
    regPieza(sc, p, { F, S: an.S, e, cb: 2, cr: 1, relieve: M, libre: an.libre, canto: 0, nombre: 'Corazón de ' + (n || 'uno'), id: i ? ' (2)' : '', grupo: 'Corazones', monta: [MESA_RECTO, [(i ? 1 : -1) * (W / 2 + 3), 0, 0]] }); });
  return regFin(sc, p, 2 * W + 6, H, `Cada corazón mide ${amoMm(W)} × ${amoMm(H)} mm.`, { capa: e });
}
/* corazón gordito de w × h, centrado y con la punta y el hueco redondeados */
function regCor(F, w, h, q = 2) { const T = close(F, dilate(F, F.shape('corazon', 0, 0, w - 2 * q, h - 2 * q), q), q * 1.3), b = bbox(F, T); return shift(F, T, -b.cx, -b.cy); }
/* corazones de caramelo: uno por línea */
const REG_DULCE = { dulces: ['Dulces', ['Eres mi sol', 'Abrazo', 'Tú y yo', 'Te quiero', 'Mi vida', 'Bombón']], pican: ['Con gracia', ['Guapo', 'Llámame', 'Hoy friegas tú', 'Ni en broma', 'Vale, sí', 'Ay madre']], euskera: ['En euskera', ['Maite zaitut', 'Nire bihotza', 'Laztana', 'Muxu', 'Zu eta ni', 'Polita']] };
function gRegCaramelo(p) {
  mesaCSG(); const { v, sobran } = amoLineas(p.frases, 30), W = p.ancho, H = W * 0.97, e = p.grosor, sc = regSaco(), F = regMarco(W + 14, H + 14); if (!v.length) throw new Error('Escribe al menos una palabra, una por línea.'); if (sobran) sc.av.push(`Van los 30 primeros; sobran ${sobran}.`);
  const T = regCor(F, W, H, 2.4), bb = bbox(F, T), an = regAnilla(F, T, p, 0), borde = erode(F, T, p.canto + 0.7), pun = p.puntadas ? and(ring(F, borde, 0.9), F.draw(c => { for (let a = 0; a < 36; a++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 2 * W, a * Math.PI / 18, a * Math.PI / 18 + Math.PI / 30); c.closePath(); c.fill(); } })) : F.blank(), Z = sub(erode(F, borde, p.puntadas ? 1.9 : 0.6), dilate(F, an.libre, 0.6)), cc = Math.ceil(Math.sqrt(v.length));
  v.forEach((t, i) => { const L = regChica(sc, regTexto(F, Z, p.mayus ? t.toUpperCase() : t, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lh: 0.98 })); regPieza(sc, p, { F, S: an.S, e, cb: 1, cr: 2, relieve: or(sub(pun, dilate(F, an.libre, 0.4)), L || F.blank()), libre: an.libre, sinDetras: true, nombre: 'Corazón', id: ' ' + (i + 1), grupo: 'Corazones', monta: [MESA_RECTO, [(i % cc - (cc - 1) / 2) * (W + 5), -Math.floor(i / cc) * (H + 5), 0]] }); });
  return regFin(sc, p, cc * (W + 5), Math.ceil(v.length / cc) * (H + 5), `${v.length} ${v.length > 1 ? 'corazones' : 'corazón'} de ${amoMm(W)} × ${amoMm(bb.bh)} mm.`, { capa: e });
}
/* el mes con vuestro día, en llavero */
function gRegFecha(p) {
  mesaCSG(); const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(p.fecha || '').trim()); if (!m) throw new Error('Elige una fecha completa: día, mes y año.'); const A = +m[1], Me = +m[2], Di = +m[3], dias = new Date(Date.UTC(A, Me, 0)).getUTCDate(); if (Me < 1 || Me > 12 || Di < 1 || Di > dias) throw new Error('Esa fecha no existe.');
  const mes = (AMO_MES[p.idioma] || AMO_MES.es)[1].split(' ')[Me - 1], d1 = new Date(Date.UTC(A, Me - 1, 1)).getUTCDay(), off = p.lunes ? (d1 + 6) % 7 : d1, nf = Math.ceil((off + dias) / 7), W = p.ancho, H = W * 78 / 64, k = W / 64, e = p.grosor, sc = regSaco(), F = regCaja(W, H), T = F.rect(-W / 2, -H / 2, W / 2, H / 2, 5 * k), an = regAnilla(F, T, p, 0), yc = -H / 2 + 22 * k, den = erode(F, T, 0.9 + (p.canto || 0) * 0.5);
  let R = and(den, F.rect(-W, -H, W, yc)); R = sub(R, an.libre); const t = regChica(sc, regTexto(F, sub(and(erode(F, den, 1.6), F.rect(-W, -H / 2 + 8.5 * k, W, yc - 1.6 * k)), dilate(F, an.libre, 0.5)), p.frase, p.fuente, { tam: p.tamTexto, lineas: 2 })); if (t) R = sub(R, t);
  const fn = font(p.fuenteN || 'nunito'), y1 = yc + 6 * k, c = (W - 9 * k) / 7, paso = (H / 2 - 4.5 * k - y1 - 4 * k) / nf, y = j => y1 + 4.5 * k + paso * (j + 0.5), x = i => (i - 3) * c, cap = measure(['0'], fn).h, s = Math.min(3.9 * k, paso * 0.62) / cap; R = or(R, F.text([(mes[0].toUpperCase() + mes.slice(1) + ' ' + A)], fn, Math.min(fitSize([mes + ' ' + A], fn, W * 0.8, 5 * k), 7 * k), 0, y1));
  for (let d = 1; d <= dias; d++) { const q = off + d - 1, a = x(q % 7), b = y(Math.floor(q / 7)), T1 = F.text([String(d)], fn, s * (d === Di ? 0.86 : 1), a, b); if (d === Di) { const hc = Math.min(c * 1.18, paso * 1.28), cor = F.draw(g => { g.translate(a, b + hc * 0.54); mesaCorazon(g, hc * 1.06); }); R = or(sub(R, dilate(F, cor, 0.5)), sub(cor, T1)); } else R = or(R, T1); }
  regPieza(sc, p, { F, S: an.S, e, cb: 2, cr: 1, relieve: R, libre: an.libre, nombre: 'Calendario' }); return regFin(sc, p, W, H, `${mes[0].toUpperCase() + mes.slice(1)} de ${A}, con un corazón en el día ${Di}. Mide ${amoMm(W)} × ${amoMm(H)} mm.`, { capa: e });
}
/* vuestra canción: un QR con el reproductor debajo o al lado */
function gRegCancion(p) {
  mesaCSG(); const url = String(p.url || '').trim() || 'https://', al = p.formaS !== 'ancho', k = p.ancho / 44, W = al ? 44 * k : 84 * k, H = al ? 80 * k : 44 * k, e = p.grosor, sc = regSaco(), F = regCaja(W, H), T = F.rect(-W / 2, -H / 2, W / 2, H / 2, 5 * k), an = regAnilla(F, T, p, al ? 0 : -90), q = 35 * k, qx = al ? 0 : -W / 2 + 4.5 * k + q / 2 + (p.anilla === 'dentro' ? 7 * k : 0), qy = al ? -H / 2 + 4.5 * k + q / 2 + (p.anilla === 'dentro' ? 5 * k : 0) : 0, n = K.makeQR(url).getModuleCount(), mod = q / n;
  let R = F.qr(url, qx, qy, q); const x0 = al ? -W / 2 + 4 * k : qx + q / 2 + 3 * k, x1 = W / 2 - 4 * k, cx = (x0 + x1) / 2, w = x1 - x0, y0 = al ? qy + q / 2 + 2 * k : -H / 2 + 5 * k, y1 = H / 2 - 4 * k, hT = y1 - y0, yB = y0 + hT * 0.56, yP = y0 + hT * 0.81, Z = (a, b) => F.rect(x0, y0 + hT * a, x1, y0 + hT * b);
  const t1 = String(p.cancion || '').trim() && regChica(sc, regTexto(F, Z(0, 0.28), p.cancion, p.fuente, { tam: p.tamTexto, lineas: 1 })), t2 = String(p.artista || '').trim() && regChica(sc, regTexto(F, Z(0.3, 0.47), p.artista, p.fuente, { tam: p.tamTexto, lineas: 1 })); for (const t of [t1, t2]) if (t) R = or(R, t);
  const mu = 1.1 * k, tri = (c, x, s, d) => { c.beginPath(); c.moveTo(x + s * d, yP); c.lineTo(x - s * d, yP - 2.6 * k); c.lineTo(x - s * d, yP + 2.6 * k); c.closePath(); c.fill(); }; R = or(R, sub(F.draw(c => { c.lineWidth = mu; c.beginPath(); c.moveTo(x0 + 2 * k, yB); c.lineTo(x1 - 2 * k, yB); c.stroke(); }), F.disk(cx + w * 0.12, yB, 3 * k)), F.draw(c => { c.translate(cx + w * 0.12, yB + 2.5 * k); mesaCorazon(c, 4.7 * k); }));
  R = or(R, F.draw(c => { c.beginPath(); c.arc(cx, yP, 4.5 * k, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; tri(c, cx + 0.4 * k, 1, 1.9 * k); c.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) { tri(c, cx + s * 10.2 * k, s, 1.9 * k); c.fillRect(cx + s * 12.9 * k - 0.55 * k, yP - 2.6 * k, 1.1 * k, 5.2 * k); } }));
  if (mod < 0.9) sc.av.push(`Los cuadritos del QR salen de ${amoMm(mod)} mm y puede no leerse: acorta el enlace o sube el ancho.`); const C = regCol(p), osc = amoLum(C[0]) < amoLum(C[1]) ? 1 : 2; if (Math.abs(amoLum(C[0]) - amoLum(C[1])) < 0.35) sc.av.push('Con colores tan parecidos el móvil puede no leer el QR.');
  regPieza(sc, p, { F, S: an.S, e, cb: 3 - osc, cr: osc, relieve: R, libre: an.libre, canto: Math.min(p.canto, 0.6), nombre: 'Llavero' }); return regFin(sc, p, W, H, `Mide ${amoMm(W)} × ${amoMm(H)} mm. Escanea el QR en la pantalla con el móvil antes de imprimir.`, { capa: e });
}
/* corazón facetado, como una gema: cada lóbulo es la envolvente de unos pocos puntos, así las caras salen planas y grandes */
function gRegGema(p) {
  mesaCSG(); const W = p.ancho, H = W * 0.91, A = p.alto, sc = regSaco(), F = regMarco(W + 22, H + 22), S0 = F.shape('corazon', 0, 0, W, H), cy = -H * 0.02, n = { grandes: 7, medianas: 10, chicas: 15 }[p.facetas] || 10, capas = { grandes: [[0.68, 0.74]], medianas: [[0.74, 0.7], [0.36, 0.96]], chicas: [[0.84, 0.58], [0.6, 0.84], [0.3, 0.97]] }[p.facetas];
  let sem = (+p.semilla || 1) * 7919 % 233280; const az = () => (sem = (sem * 9301 + 49297) % 233280) / 233280 - 0.5, esta = (x, y) => { const i = Math.round(x * F.res + F.w / 2 - 0.5), j = Math.round(y * F.res + F.h / 2 - 0.5); return i >= 0 && j >= 0 && i < F.w && j < F.h && S0[j * F.w + i]; };
  let yn = -H / 2, yt = H / 2; while (yn < 0 && !esta(0, yn)) yn += 0.05; while (yt > 0 && !esta(0, yt)) yt -= 0.05; const med = [0.22, 0.5, 0.78].map(t => [yn + (yt - yn) * (t + az() * 0.08), A * (0.62 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.15)))]), lob = [];
  for (const s of [-1, 1]) { const c = [s * W * 0.24, -H * 0.14], q = [], radio = g => { let t = W; for (; t > 0; t -= 0.05) { const x = c[0] + Math.sin(g) * t; if (x * s >= 0 && esta(x, c[1] - Math.cos(g) * t)) break; } return t; }, pon = (g, f, z) => { const r = radio(g) * f; q.push([c[0] + Math.sin(g) * r, -(c[1] - Math.cos(g) * r), z]); };
    for (let i = 0; i < n; i++) { const g = (i + az() * 0.5) * 2 * Math.PI / n; pon(g, 0.93, 0); pon(g, 1, A * 0.24); } for (const [f, z] of capas) { const m = Math.max(4, Math.round(n * (f > 0.6 ? 0.8 : 0.5))); for (let i = 0; i < m; i++) pon((i + 0.5 + az() * 0.7) * 2 * Math.PI / m, f * (1 + az() * 0.08), A * z * (1 + az() * 0.06)); } if (p.facetas === 'grandes') for (const g of [0.6, 2.7, 4.6]) pon(g, 0.24, A * 0.98); else q.push([c[0] + az() * 2, -c[1] + az() * 2, A]);
    for (const [y, z] of [[yn + 0.6, 0], [yn, A * 0.24], [yt - 0.9, 0], [yt, A * 0.24]]) q.push([0, -y, z]); for (const [y, z] of med) q.push([0, -y, Math.min(z, A)]); lob.push(K.keep(K.mf().Manifold.hull(q))); }
  let sol = K.union(lob); const a = regAnilla(F, S0, p, 0, [0, cy]);
  if (p.anilla !== 'no') { const h = Math.min(4, A * 0.4); if (p.anilla === 'fuera') sol = K.union([sol, K.maskSolid(F, or(F.disk(...a.c, p.dAg / 2 + 2.4), F.rect(-p.dAg / 2 - 1.6, a.c[1], p.dAg / 2 + 1.6, a.c[1] + p.dAg / 2 + 3.4)), 0, h)]); sol = K.subtract(sol, K.maskSolid(F, F.disk(...a.c, p.dAg / 2), -1, A + 2)); }
  if (String(p.detras || '').trim()) { const Z = sub(erode(F, S0, 5), dilate(F, a.libre, 1)), t = regTexto(F, Z, p.detras, p.fuente, { espejo: true, max: 9 }); if (t) sol = K.subtract(sol, K.maskSolid(F, t, -1, 0.6)); else sc.av.push('Lo de detrás no cabe: acórtalo.'); } sc.pon('Corazón', false, mesaObj('Corazón', [{ ...LM('Corazón', K.solidMesh(sol), regCol(p)[0]), de: 'Color 1' }], amoTumbada));
  return regFin(sc, p, W, H, `Mide ${amoMm(W)} × ${amoMm(H)} × ${amoMm(A)} mm, de un solo color.`);
}
/* ---- clicadores ---- llevan dentro interruptores MX de teclado. Medidas del interruptor: encaje de 14 × 14 en una chapa de 1,5; 8,3 por debajo de la chapa, 6,6 por encima y 3,6 de cruz; baja 4 mm.
   La tecla se apoya en la cruz y toda ella arranca a la misma altura que su casquillo: así se imprime de pie, con el techo en puente y sin soportes. */
const REG_MX = { suelo: 1.6, chapa: 10.1, tecla: 16.8, hueco: 4.4 }, REG_MXA = { holgado: [0.2, 4.25, 1.45], normal: [0.1, 4.15, 1.35], apretado: [0, 4.1, 1.28] }, REG_TECLA = { suave: [6, 2], baja: [5.6, 0.8], alta: [8.4, 2.4], facetada: [6.6, 2.6, true] };
const regCaja3 = (x, y, z0, z1, w, h) => mBox(x - w / 2, -y - h / 2, z0, x + w / 2, -y + h / 2, z1);
/* ts: [{ M: máscara, x, y: centro del interruptor, cb, cr, relieve, nombre }] */
function regClic(p, F, ts, o = {}) {
  const sc = regSaco(), C = regCol(p), [g, cx, cw] = REG_MXA[p.ajuste] || REG_MXA.normal, X = REG_MX, [hc, rc, faz] = REG_TECLA[p.tecla] || REG_TECLA.suave, hr = X.tecla + (p.borde === 'bajo' ? 0.8 : Math.min(3, hc - 2.6)), aire = 0.5 + g / 2, U = or(...ts.map(t => t.M)), pozo = close(F, dilate(F, U, aire), 1.2), fuera = fillHoles(F, close(F, dilate(F, pozo, p.pared), o.cierra || 3));
  const an = regAnilla(F, fuera, { ...p, anilla: p.anilla === 'no' ? 'no' : 'fuera' }, o.ang || 0, o.centro || [0, 0]); let base = regCuerpo(F, fuera, hr, Math.min(1, p.pared * 0.5)); if (p.anilla !== 'no') base = K.subtract(K.union([base, K.maskSolid(F, or(an.S, erode(F, fuera, 1)), 0, 4.4)]), K.maskSolid(F, F.disk(...an.c, p.dAg / 2), -1, hr + 1));
  base = K.subtract(base, K.maskSolid(F, pozo, X.chapa, hr + 1)); const n = 14 + 2 * g; for (const t of ts) base = K.subtract(base, K.union([regCaja3(t.x, t.y, X.suelo, X.chapa + 1, n, n), ...[0, 1, 2].map(q => regCaja3(t.x, t.y, X.suelo, X.chapa - 2.4 + q * 0.3, 5.4, n + 1.8 - q * 0.6))]));   /* el hueco de las pestañas acaba a 45° */
  sc.pon('Base', false, mesaObj('Base', [{ ...LM('Base', K.solidMesh(base), C[(o.base || 1) - 1]), de: 'Color ' + (o.base || 1) }], amoTumbada));
  ts.forEach((t, i) => { let s; if (faz) { const l = [K.maskSolid(F, t.M, 0, hc - rc)]; for (let k = 0; k < 13; k++) l.push(K.maskSolid(F, erode(F, t.M, (k + 1) * rc / 13 * 0.9), hc - rc + k * rc / 13 - 0.01, hc - rc + (k + 1) * rc / 13)); s = K.union(l.filter(Boolean)); } else s = regCuerpo(F, t.M, hc, rc);
    const H = q => and(F.rectC(t.x, t.y, q, q, 1.2), erode(F, t.M, 1)), caja = [K.maskSolid(F, H(15.8), -1, 1.8)]; for (let q = 1; q <= 13; q++) caja.push(K.maskSolid(F, H(15.8 - q * 0.24), 1.7, 1.8 + q * 0.2)); s = K.subtract(s, K.subtract(K.union(caja), amoCil(t.x, -t.y, -2, 9, 2.85, 48))); s = K.subtract(s, K.union([regCaja3(t.x, t.y, -1, 3.8, cx, cw), regCaja3(t.x, t.y, -1, 3.8, cw, cx)]));
    const id = ts.length > 1 ? ' ' + (i + 1) : '', capas = [{ ...LM('Tecla' + id, K.solidMesh(s), C[t.cb - 1]), de: 'Color ' + t.cb }], R = t.relieve && and(t.relieve, erode(F, t.M, rc * 0.95 + 0.2)); if (R && K.count(R)) capas.push({ ...LM('Tecla' + id + ': relieve', mesaMalla(F, R, hc, hc + p.relieve), C[t.cr - 1]), de: 'Color ' + t.cr });
    sc.pon('Teclas de color ' + t.cb, true, mesaObj('Tecla' + id, capas, [MESA_RECTO, [0, 0, X.tecla]])); });
  const b = bbox(F, an.S); return regFin(sc, p, b.bw, b.bh, `Montado mide ${amoMm(b.bw)} × ${amoMm(b.bh)} × ${amoMm(X.tecla + hc + p.relieve)} mm. Necesita ${ts.length} interruptor${ts.length > 1 ? 'es' : ''} MX de teclado: entra${ts.length > 1 ? 'n' : ''} a presión en la base, con la cruz hacia arriba, y la tecla se clava encima. Si el laminador pone soportes por su cuenta, quítalos: por dentro son puentes de pocos milímetros.`, { capa: hc });
}
const regZonaTecla = (F, M, p) => erode(F, M, (REG_TECLA[p.tecla] || REG_TECLA.suave)[1] * 0.95 + 0.6), regLado = 18;
/* corazón que hace clic, con el nombre y un corazoncito */
function gRegClicCorazon(p) {
  mesaCSG(); const W = p.ancho - 2 * (p.pared + 0.55), H = W * 0.93, F = regMarco(p.ancho + 26, p.ancho + 26), M = regCor(F, W, H, 1.8), y = -H * 0.1, sc = { av: [] }; let Z = regZonaTecla(F, M, p), R = F.blank();
  if (p.corazoncito) { const t = W * 0.17, yc = H * 0.24; R = regSim(F, 0, yc + t / 2, t); Z = and(Z, F.rect(-W, -H, W, yc - t / 2 - 0.8)); } const L = String(p.nombre || '').trim() ? regTexto(F, Z, p.mayus ? p.nombre.toUpperCase() : p.nombre, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lineas: 3 }) : null; if (L) R = or(R, L);
  if (!components(F, sub(F.rectC(0, y, 15.8, 15.8), erode(F, M, 0.9)), 1).every(m => K.count(m) / F.res ** 2 < 14)) throw new Error('Tan pequeño no cabe el interruptor: sube el ancho.'); const r = regClic(p, F, [{ M, x: 0, y, cb: 2, cr: 1, relieve: R }], { centro: [0, -H * 0.05] }); if (L && L.x < 1.3 || !L && p.nombre) r.note += ' El texto sale muy pequeño: acórtalo.'; return r;
}
/* una tecla por letra */
function gRegClicNombre(p) {
  mesaCSG(); const ls = [...String(p.nombre || '').trim()].filter(c => c.trim()).slice(0, 11); if (!ls.length) throw new Error('Escribe un nombre.'); const n = ls.length + (p.corazoncito ? 1 : 0), paso = 19.05, tot = n * paso; if (tot > 236) throw new Error('Con tantas letras no cabe en la cama: usa 11 teclas como mucho, contando el corazón.');
  const F = frame(tot + 34, 46, { margin: 2, res: 9, maxPx: 1700 }), f = font(p.fuente), s = Math.min(...ls.map(c => { const m = measure([p.mayus ? c.toUpperCase() : c], f); return Math.min(11 / m.w, 11 / m.h); })) * p.tamTexto / 100;
  const ts = Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * paso, M = F.rectC(x, 0, regLado, regLado, 3.4), c = i >= ls.length; return { M, x, y: 0, cb: c ? 2 : 1, cr: c ? 1 : 2, relieve: c ? regSim(F, x, 5, 9.6) : F.text([p.mayus ? ls[i].toUpperCase() : ls[i]], f, s, x, 0) }; }); return regClic(p, F, ts, { base: 2, ang: -90, cierra: 9 });
}
/* tres teclas: un texto, un corazón y otro texto */
function gRegClicAmor(p) {
  mesaCSG(); const W = 29, H = 27, F = regMarco(110, 62), C = shift(F, regCor(F, W, H, 1.8), 0, 1.5), b = bbox(F, C), d = b.bw / 2 + 1.05 + regLado / 2, tx = (t, x) => { const M = F.rectC(x, 0, regLado, regLado, 3.4); return { M, x, y: 0, cb: 2, cr: 1, relieve: String(t).trim() ? regTexto(F, regZonaTecla(F, M, p), t, p.fuente, { tam: p.tamTexto, lineas: 2 }) : null }; };
  return regClic(p, F, [tx(p.boton1, -d), { M: C, x: 0, y: -0.6, cb: 2, cr: 1, relieve: regSim(F, 0, 7.6, 12) }, tx(p.boton2, d)], { ang: -90 });
}
/* ---- corazones dentro de corazones que se estiran ---- se imprime todo junto. Las paredes van inclinadas: cada corazón es más ancho por abajo y se queda enganchado en el de fuera */
function gRegAntiestres(p) {
  mesaCSG(); const W = p.ancho, H = W * 0.93, A = p.alto, g = p.holgura, D = g + 0.85, sc = regSaco(), C = regCol(p), F = regMarco(W + 24, H + 24), T = regCor(F, W, H, 2.4), b = bbox(F, T), E = K.edt(F, K.inv(F, T)), en = a => { const l = (Math.max(0, a) * F.res) ** 2, m = F.blank(); for (let i = 0; i < m.length; i++) m[i] = T[i] && E[i] > l ? 1 : 0; return m; };
  let max = 0; for (let i = 0; i < E.length; i++) if (E[i] > max) max = E[i]; max = Math.sqrt(max) / F.res; const n = { muchos: 7, algunos: 5, pocos: 3 }[p.cuantos] || 5, paso = (max - D - max * 0.32) / (n - 1); if (paso - g < 1.2) throw new Error('Con esa medida las paredes salen de menos de 1,2 mm: sube el ancho o pon menos corazones.');
  const hT = p.cantos ? 0.8 : 0, dz = 0.6, an = regAnilla(F, T, { ...p, anilla: p.anilla === 'no' ? 'no' : 'fuera' }, 0, [0, -H * 0.05]), cap1 = [], cap2 = []; let let1 = null;
  for (let i = 0; i < n; i++) { const a = i * paso, fin = i === n - 1, zs = []; for (let z = 0; z < A - hT - 1e-6; z += dz) zs.push([z, Math.min(A - hT, z + dz)]); const corte = z => { const d = D * z / A, o = en(a + d); return fin ? o : sub(o, en(a + paso - g + d)); };
    let s = K.union(zs.map(([z0, z1]) => K.maskSolid(F, corte((z0 + z1) / 2), z0 - (z0 ? 0.01 : 0), z1))); if (!i && p.anilla !== 'no') s = K.subtract(K.union([s, K.maskSolid(F, sub(or(an.S, F.disk(...an.c, p.dAg / 2)), en(paso - g - 0.4)), 0, 4)]), K.maskSolid(F, F.disk(...an.c, p.dAg / 2), -1, A + 1));
    cap1.push({ ...LM('Corazón ' + (i + 1), K.solidMesh(s), C[0]), de: 'Color 1' }); let tapa = corte(A - hT / 2); if (!i && p.anilla !== 'no') tapa = sub(tapa, F.disk(...an.c, p.dAg / 2 + 0.3)); if (fin && String(p.letra || '').trim()) { let1 = regTexto(F, erode(F, tapa, 1.1), p.letra, p.fuente, { tam: p.tamTexto, lineas: 1 }); if (let1) { if (hT) tapa = sub(tapa, let1); else cap2.push({ ...LM('Letra', mesaMalla(F, let1, A, A + 0.8), C[1]), de: 'Color 2' }); } }
    if (hT) cap2.push({ ...LM('Tapa ' + (i + 1), mesaMalla(F, tapa, A - hT, A), C[1]), de: 'Color 2' }); }
  sc.pon('Corazón', true, mesaObj('Corazón', [...cap1, ...cap2], amoTumbada)); if (String(p.letra || '').trim() && !let1) sc.av.push('La letra no cabe: pon menos corazones o sube el ancho.');
  return regFin(sc, p, W, H, `Mide ${amoMm(W)} × ${amoMm(b.bh)} × ${amoMm(A)} mm. Se imprime todo junto; al terminar, empuja el corazón del centro con cuidado para soltar los demás.`, { capa: A - hT });
}
/* ---- tres en raya ---- corazones contra besos. El tablero hace de tapa de su caja */
function gRegTresRaya(p) {
  mesaCSG(); const W = p.ancho, H = W * 120 / 95, k = W / 95, caja = p.caja !== 'no', h = p.holgura, e = 4, sc = regSaco(), C = regCol(p), F = regMarco(W, H), T = F.rect(-W / 2, -H / 2, W / 2, H / 2, 7 * k), w = 2.4, P = caja ? erode(F, T, w + h) : T, c = 27 * k, y0 = -H / 2 + 6.5 * k + 1.5 * c, cel = 22.5 * k, tf = 18.5 * k, zM = [y0 + 1.5 * c + 2 * k, H / 2 - 5.5 * k];
  let R = F.draw(q => { q.lineWidth = 1.7 * k; for (const s of [-0.5, 0.5]) { q.beginPath(); q.moveTo(s * c, y0 - 1.45 * c); q.lineTo(s * c, y0 + 1.45 * c); q.stroke(); q.beginPath(); q.moveTo(-1.45 * c, y0 + s * c); q.lineTo(1.45 * c, y0 + s * c); q.stroke(); } }), Hu = F.blank(); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) Hu = or(Hu, F.rectC(i * c, y0 + j * c, cel, cel, 3 * k));
  const ym = (zM[0] + zM[1]) / 2, tc = 12 * k; R = or(R, regSim(F, 0, ym + tc / 2, tc)); for (const [s, n] of [[-1, p.nombre1], [1, p.nombre2]]) if (String(n).trim()) { const t = regChica(sc, regTexto(F, F.rect(s < 0 ? -W / 2 + 6 * k : tc * 0.6 + 2 * k, zM[0], s < 0 ? -tc * 0.6 - 2 * k : W / 2 - 6 * k, zM[1]), n, p.fuente, { tam: p.tamTexto, max: 13 * k, lineas: 1 })); if (t) R = or(R, t); }
  const zT = caja ? 12 : 0; regPieza(sc, p, { F, S: P, e, cb: 2, cr: 1, relieve: R, canto: 0.6, sinDetras: true, nombre: 'Tablero', monta: [MESA_RECTO, [0, 0, zT]], solido: s => K.subtract(s, K.maskSolid(F, Hu, e - 1.4, e + 1)) });
  if (caja) { let s = regCuerpo(F, T, zT + e, 0.8); s = K.subtract(s, K.maskSolid(F, erode(F, T, w), zT, 99), K.maskSolid(F, erode(F, T, w + 2.2), 1.6, 99), K.maskSolid(F, F.rect(-9, H / 2 - w - 3, 9, H / 2 + 5, 1), zT - 1.5, 99)); sc.pon('Caja y corazones', false, mesaObj('Caja', [{ ...LM('Caja', K.solidMesh(s), C[0]), de: 'Color 1' }], amoTumbada)); }
  const G = regMarco(tf + 4, tf + 4), cor0 = G.draw(q => { q.translate(0, tf / 2 - 1); mesaCorazon(q, tf - 2); }), cor = dilate(G, cor0, 1), eq = G.draw(q => { q.lineWidth = tf * 0.36; for (const s of [1, -1]) { q.beginPath(); q.moveTo(-tf * 0.31, -s * tf * 0.31); q.lineTo(tf * 0.31, s * tf * 0.31); q.stroke(); } }), fila = (i, s) => caja ? (n => [((n % 4) - 1.5) * (tf + 1.5), (1 - Math.floor(n / 4)) * (tf + 3) - 4, 1.8])(s > 0 ? i : i + 5) : [s * (W / 2 + tf * 0.8), (i - 2) * (tf + 3), 0];
  for (let i = 0; i < 5; i++) { sc.pon('Caja y corazones', false, mesaObj('Corazón ' + (i + 1), [{ ...LM('Corazón ' + (i + 1), K.solidMesh(regCuerpo(G, cor, 5, 1.4)), C[0]), de: 'Color 1' }], [MESA_RECTO, fila(i, 1)])); const m = erode(G, eq, 1.5); sc.pon('Besos', true, mesaObj('Beso ' + (i + 1), [{ ...LM('Beso ' + (i + 1), K.solidMesh(regCuerpo(G, eq, 4.2, 0.8)), C[1]), de: 'Color 2' }, { ...LM('Beso ' + (i + 1) + ': relieve', mesaMalla(G, m, 4.2, 5), C[0]), de: 'Color 1' }], [MESA_RECTO, fila(i, -1)])); }
  return regFin(sc, p, W, H, `El tablero mide ${amoMm(W)} × ${amoMm(H)} mm` + (caja ? ` y es la tapa de su caja, de ${amoMm(zT + e)} mm de alto: las fichas se guardan dentro y se abre por la muesca.` : '.') + ' Son 5 corazones y 5 besos.', { capa: e });
}

/* ---- cajas ---- las que llevan bisagra se imprimen abiertas y de una pieza: los nudillos de un lado tienen conos que giran dentro de los huecos del otro, sin eje ni montaje */
const regVoltea = (F, M) => { const O = F.blank(); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) O[j * F.w + i] = M[(F.h - 1 - j) * F.w + i]; return O; };
const regHull = q => K.keep(K.mf().Manifold.hull(q)), regBoca = (F, S, a) => (a > 0 ? dilate(F, S, a) : a < 0 ? erode(F, S, -a) : S);
/* de z0 a z1, el contorno pasa de crecer «a» a crecer «b» (paredes inclinadas, a capas de 0,2) */
function regCono(F, S, z0, z1, a, b) { const n = Math.max(1, Math.round((z1 - z0) / 0.2)), l = []; for (let i = 0; i < n; i++) l.push(K.maskSolid(F, regBoca(F, S, a + (b - a) * (i + 0.5) / n), z0 + (z1 - z0) * i / n - (i ? 0.01 : 0), z0 + (z1 - z0) * (i + 1) / n)); return K.union(l.filter(Boolean)); }
/* cuerpo macizo con el canto de abajo a 45° */
const regBloque = (F, S, h, ch = 0) => K.union([ch ? regCono(F, S, 0, ch, -ch * 0.75, 0) : null, K.maskSolid(F, S, ch, h)].filter(Boolean));
/* bisagra a lo largo de X, con el eje en (ya, za). a: lo que se une al lado de −Y; b: al de +Y. El borde de cada lado queda a «d» del eje */
const regD = r => 1.1 * r + 0.4;
function regBisagra(x0, x1, n, ya, za, o = {}) {
  const r = o.r || 2.6, g = 0.4, d = regD(r), pr = o.prof ?? 4, w = (x1 - x0 - g * (n - 1)) / n, R0 = r * 0.7, hc = r * 0.55, sol = { a: [], b: [] }, hue = { a: [], b: [] }, pie = u => Math.max(-za, -(u + 1.414 * r));
  for (let i = 0; i < n; i++) { const a = x0 + i * (w + g), b = a + w, L = i % 2 ? 'b' : 'a', s = i % 2 ? 1 : -1, ex = q => q.flatMap(([u, z]) => [[a, ya + s * u, za + z], [b, ya + s * u, za + z]]), circ = Array.from({ length: 24 }, (_, k) => [r * Math.cos((k + 0.5) * Math.PI / 12), Math.max(-za, r * Math.sin((k + 0.5) * Math.PI / 12))]);
    const base = za < r * 1.3 ? [[-r * 0.415, -za], [r * 0.415, -za]] : []; sol[L].push(regHull(ex([...circ, ...base, [d, -0.05], [d, pie(d)]])), regHull(ex([[d - 0.05, -0.05], [d + pr, -0.05], [d - 0.05, pie(d)], [d + pr, pie(d + pr)]])));
    /* los conos salen de los nudillos «a» */
    const cono = (x, dir, ex2) => regHull(Array.from({ length: 24 }, (_, k) => k * Math.PI / 12).flatMap(t => [[x - dir * 0.3, ya + (R0 + ex2) * Math.cos(t), za + (R0 + ex2) * Math.sin(t)], [x, ya + (R0 + ex2) * Math.cos(t), za + (R0 + ex2) * Math.sin(t)], [x + dir * hc, ya + (0.35 + ex2) * Math.cos(t), za + (0.35 + ex2) * Math.sin(t)]]));
    if (L === 'a') { if (i < n - 1) { sol.a.push(cono(b, 1, 0)); hue.b.push(cono(b + g, 1, 0.08)); } if (i) { sol.a.push(cono(a, -1, 0)); hue.b.push(cono(a - g, -1, 0.08)); } } }
  return { a: K.union(sol.a), b: K.subtract(K.union(sol.b), K.union(hue.b)), d, ya, za, bmin: ya - r - 0.3, bmax: ya + r + 0.3 };
}
/* gira alrededor del eje de la bisagra lo que está tumbado (solo para verlo montado) */
const regGira = (ya, za, g, m) => { const a = g * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), R = [[1, 0, 0], [0, c, s], [0, -s, c]]; return [R, [0, ya - c * ya + s * za, za - s * ya - c * za]]; };
const REG_VER = { abierta: 110, entre: 35, cerrada: 0 };
/* caja de dos mitades iguales con bisagra detrás. S: contorno; h: alto de cada mitad; grupos: [[x0, x1, nudillos]]. Devuelve la capa del fondo libre por dentro */
function regCofre(sc, p, F, S, o) {
  const { h, w, s, grupos } = o, C = regCol(p), hol = p.holgura ?? 0.2, bb = bbox(F, S), r = o.r || 2.6, yh = -bb.y0, ya = yh + regD(r), za = h, ch = Math.min(1.2, s * 0.7), SL = regVoltea(F, S), dentro = m => erode(F, m, w), alto = o.pest ?? 2.4, S2 = K.keep;
  const bis = grupos.map(([a, b, n]) => regBisagra(a, b, n, ya, za, { r, prof: o.prof })), up = (sol, dy) => S2(sol.translate([0, dy, 0]));
  let base = K.union([regBloque(F, S, h, ch), ...bis.map(b => b.a), ...(o.mas || [])]), tapa = K.union([up(regBloque(F, SL, h, ch), 2 * ya), ...bis.map(b => b.b)]);
  base = K.subtract(base, K.maskSolid(F, o.hueco || dentro(S), o.fondo ?? s, h + 9)); tapa = K.subtract(tapa, up(K.maskSolid(F, dentro(SL), s, h + 9), 2 * ya)); if (o.pon) base = K.union([base, ...o.pon]); if (o.quita) base = K.subtract(base, K.union(o.quita));
  /* pestaña de cierre: una tira en la tapa, por delante, que entra en la base con un pequeño clic */
  if (p.cierre !== false) { const yf = bb.y0 + bb.bh * (o.desde ?? 0.72), zona = F.rect(-F.W, yf, F.W, F.H), tira = and(sub(erode(F, S, w + hol), erode(F, S, w + hol + 1.4)), o.tira ? and(zona, o.tira) : zona), pie = and(sub(erode(F, S, w - 0.3), erode(F, S, w + hol + 1.4)), dilate(F, tira, 1)), T = m => regVoltea(F, m), zb = h + alto * 0.55, bul = and(and(sub(erode(F, S, w + hol - 0.4), erode(F, S, w + hol + 0.6)), dilate(F, tira, 0.6)), and(F.rect(-F.W, yf + 1, F.W, F.H), o.tira ? erode(F, o.tira, 1) : zona)), corto = h - 3 < s;
    const l = [K.maskSolid(F, T(tira), h - 0.5, h + alto), K.maskSolid(F, T(pie), corto ? s - 0.1 : h - 1.2, h - 0.02)]; for (let i = 1; i <= 9 && !corto; i++) l.push(K.maskSolid(F, T(and(pie, sub(erode(F, S, w - 0.3), erode(F, S, w + hol + 1.4 - i * 0.19)))), h - 1.2 - i * 0.2, h - 1.19 - (i - 1) * 0.2)); for (const [d, e] of [[-0.5, 0.2], [-0.3, 0], [0.3, 0.2]]) l.push(K.maskSolid(F, T(and(bul, erode(F, S, w + hol - 0.4 + e))), zb + d, zb + d + (d === -0.3 ? 0.6 : 0.21)));
    tapa = K.union([tapa, up(K.union(l.filter(Boolean)), 2 * ya)]); const zc = h - (zb - h); base = K.subtract(base, K.maskSolid(F, dilate(F, tira, hol), h - alto - 0.4, h + 1), K.maskSolid(F, dilate(F, and(sub(erode(F, S, w - 0.45), erode(F, S, w + 1)), dilate(F, tira, 0.3)), 0.2), zc - 0.6, zc + 0.6)); }
  const capas = [], col = (n, s3, c) => ({ ...LM(n, K.solidMesh(s3), C[c - 1]), de: 'Color ' + c }), Lb = [], Lt = [], sube = (n, M, z0, z1, dy, c) => { const m = mesaMalla(F, M, z0, z1); if (dy) K.translateMesh(m, 0, dy); return { ...LM(n, m, C[c - 1]), de: 'Color ' + c }; }, color = p.letras !== 'grabadas';
  /* por fuera de la tapa: a ras, porque esa cara va contra la cama */
  let Z = o.zonaTapa || erode(F, S, ch + 2.2), M = o.dibujo ? and(o.dibujo, erode(F, S, ch + 0.6)) : null; if (M) Z = sub(Z, dilate(F, M, 1)); if (String(p.tapa || '').trim()) { const t = regChica(sc, regTexto(F, Z, p.tapa, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lineas: 2 })); if (t) M = M ? or(M, t) : t; }
  if (M && K.count(M)) { const V = regVoltea(F, M), e = color ? 0.8 : 0.6; tapa = K.subtract(tapa, up(K.maskSolid(F, V, -1, e), 2 * ya)); if (color) Lt.push(sube('Letras de la tapa', V, 0, e, 2 * ya, 2)); }
  const poner = (Mk, dy, z, n, L, sol) => { if (!Mk || !K.count(Mk)) return sol; if (color) { L.push(sube(n, Mk, z, z + p.relieve, dy, 2)); return sol; } return K.subtract(sol, up(K.maskSolid(F, Mk, z - Math.min(0.6, z * 0.5), z + 1), dy)); };
  if (o.panel) { /* fondo claro en las dos mitades, con las letras encima del color del marco */
    const e = 0.6, PB = erode(F, S, w + hol + 1.8), PT = regVoltea(F, PB); Lb.push(sube('Fondo de abajo', PB, s, s + e, 0, 2)); Lt.push(sube('Fondo de arriba', PT, s, s + e, 2 * ya, 2)); const L = (t, P, dy, n, ls, cor) => { let Z = erode(F, P, 2), M = null; if (cor) { const b = bbox(F, P), c = b.bh * 0.3; M = regSim(F, b.x0 + b.bw - c * 0.75 - 2, b.y0 + b.bh - 2.6, c, p); Z = sub(Z, dilate(F, M, 1)); } const q = String(t || '').trim() ? regChica(sc, regTexto(F, Z, t, p.fuente, { tam: p.tamTexto, lineas: 3 })) : null; if (q) M = M ? or(M, q) : q; if (M) ls.push(sube(n, M, s + e, s + e + 0.6, dy, 1)); };
    L(p.dentro, PT, 2 * ya, 'Letras de arriba', Lt); L(p.abajo, PB, 0, 'Letras de abajo', Lb, p.corazoncito); }
  const ZL = erode(F, SL, w + hol + 3.2); let Ml = o.dibujoDentro || null; if (String(p.dentro || '').trim() && !Ml && !o.panel) Ml = regChica(sc, regTexto(F, ZL, p.dentro, p.fuente, { tam: p.tamTexto, lineas: 3 })); tapa = poner(Ml, 2 * ya, s, 'Letras de dentro', Lt, tapa); base = poner(o.dibujoBase, 0, o.fondo ?? s, 'Dibujo de dentro', Lb, base);
  const ab = REG_VER[p.ver] ?? 110, mt = regGira(ya, za, 180 - ab); capas.push(col('Base', base, 1), { ...col('Tapa', tapa, 1), monta: mt }, ...Lb, ...Lt.map(l => ({ ...l, monta: mt })));
  sc.pon('Caja', capas.length > 2, mesaObj('Caja', capas, amoTumbada)); return { ya, bb };
}
/* cojín con ranuras para 1 o 2 anillos */
function regCojin(sc, p, F, M, h, z) { const C = regCol(p), y = -bbox(F, M).cy + (p.formaC === 'corazon' ? h * 0 + 2 : 0), n = p.anillos === '2' ? [-4.5, 4.5] : [0], l = Math.min(26, bbox(F, M).bw * 0.55); let s = regCuerpo(F, M, h, 2); s = K.subtract(s, K.union(n.map(q => mBox(-l / 2, y + q - 1.4, 2, l / 2, y + q + 1.4, h + 1)))); sc.pon('Cojín', false, mesaObj('Cojín', [{ ...LM('Cojín', K.solidMesh(s), C[1]), de: 'Color 2' }], [MESA_RECTO, [0, 0, z]])); }
const regPicos = (F, S) => [-1, 1].map(s => { const m = and(S, s < 0 ? F.rect(-F.W, -F.H, 0, F.H) : F.rect(0, -F.H, F.W, F.H)), y0 = bbox(F, m).y0, b = bbox(F, and(m, F.rect(-F.W, -F.H, F.W, y0 + 0.5))); return b.cx; });
const regForma = (F, f, W, H) => f === 'redonda' ? F.disk(0, 0, W / 2) : f === 'cuadrada' ? F.rectC(0, 0, W, W * 0.92, W * 0.12) : regCor(F, W, H, 2.6);
/* caja para anillos */
function gRegAnillo(p) {
  mesaCSG(); const W = p.ancho, h = p.alto / 2, w = 2.4, sc = regSaco(), F = regMarco(W + 12, W + 12), S = regForma(F, p.formaC, W, W * 0.89), bb = bbox(F, S), g = p.formaC === 'corazon' ? regPicos(F, S).map(x => [x - 6.5, x + 6.5, 3]) : p.formaC === 'redonda' ? [[-9, 9, 3]] : [[-W * 0.36, W * 0.36, 7]];
  regCofre(sc, p, F, S, { h, w, s: 1.8, grupos: g, prof: p.formaC === 'redonda' ? 5 : 4, ...regSimTapa(F, S, p, 4, p.tapa) }); if (p.anillos !== '0') regCojin(sc, p, F, erode(F, S, w + 0.35), Math.min(h - 4.5, 13), 1.8);
  if (p.anillos !== '0' && p.alto < 38) sc.av.push('Con menos de 38 mm de alto, un anillo con piedra puede rozar la tapa.'); return regFin(sc, p, W, bb.bh, `Cerrada mide ${amoMm(W)} × ${amoMm(bb.bh + 2 * regD(2.6) - 0.5)} × ${amoMm(p.alto)} mm. La caja sale de una pieza, abierta y con la bisagra ya puesta: al sacarla, muévela despacio la primera vez.` + (p.anillos !== '0' ? ' El cojín va suelto dentro.' : ''));
}
/* cajita para llevar un anillo en las llaves */
function gRegCajaLlavero(p) {
  mesaCSG(); const W = p.ancho, h = p.alto / 2, w = 1.8, sc = regSaco(), F = regMarco(W + 14, W + 14), S = regCor(F, W, W * 0.89, 2.6), bb = bbox(F, S), r = p.dAg / 2, D = dentro => dentro, I = erode(F, S, w); let yv = bb.y0; { const i = Math.round(F.w / 2), j0 = Math.round((bb.y0) * F.res + F.h / 2); let j = j0; while (j < F.h && !S[j * F.w + i]) j++; yv = (j + 0.5 - F.h / 2) / F.res; }
  const cy = Math.max(yv - r - 0.6, bb.y0 + 0.4 - regD(2.6) + r + 2.4), oreja = or(F.disk(0, cy, r + 2.2), F.rect(-r - 1.6, cy, r + 1.6, yv + 1.5)), cen = (() => { const E = K.edt(F, K.inv(F, I)); let m = 0, q = 0; for (let i = 0; i < E.length; i++) if (E[i] > m) { m = E[i]; q = i; } return [0, (Math.floor(q / F.w) + 0.5 - F.h / 2) / F.res, Math.sqrt(m) / F.res]; })(), R = p.dAnillo / 2, cabe = cen[2] >= R + 0.4;
  if (p.guarda === 'anillo' && !cabe) sc.av.push('Un anillo de esa medida no cabe tumbado: sube el ancho.'); const zP = Math.max(1.4, h - 3.6), canal = sub(F.disk(cen[0], cen[1], R + 0.6), F.disk(cen[0], cen[1], Math.max(2, R - 4.4)));
  regCofre(sc, p, F, S, { h, w, s: 1.4, r: Math.min(2.6, h * 0.36), grupos: regPicos(F, S).map(x => [x - 6, x + 6, 3]), mas: [K.maskSolid(F, oreja, 0, Math.min(4, h - 0.6))], quita: [K.maskSolid(F, F.disk(0, cy, r), -1, 99)], pon: p.guarda === 'anillo' && cabe ? [K.maskSolid(F, sub(erode(F, S, w - 0.1), canal), 1.3, zP)] : [], pest: Math.min(2.2, h - 4.2), ...regSimTapa(F, S, p, 3.6, p.tapa) });
  return regFin(sc, p, W, bb.bh, `Cerrada mide ${amoMm(W)} × ${amoMm(p.alto)} mm de alto. Sale de una pieza, con la bisagra ya puesta: al sacarla, muévela despacio la primera vez.` + (p.guarda === 'anillo' ? ` Guarda un anillo de hasta ${amoMm(p.dAnillo)} mm por fuera, tumbado en su canal.` : ''));
}
/* sobre de plástico para una tarjeta regalo o un billete doblado */
function gRegTarjetero(p) {
  mesaCSG(); const W = p.ancho, H = Math.round(W * 0.7), h = 3, w = 2, sc = regSaco(), F = regMarco(W + 8, H + 12), S = F.rectC(0, 0, W, H, 5), [cw, chh] = p.para === 'billete' ? [71, 41] : [87, 56], y1 = H / 2 - 4.4, rec = F.rect(-cw / 2, y1 - chh, cw / 2, y1, 1.5); if (cw > W - 5 || chh > H - 9) throw new Error('No cabe: sube el ancho.');
  const L = 15, esq = or(...[-1, 1].map(s => F.draw(c => { c.beginPath(); c.moveTo(s * (cw / 2 + 0.5), y1 + 0.5); c.lineTo(s * (cw / 2 - L), y1 + 0.5); c.lineTo(s * (cw / 2 + 0.5), y1 - L); c.closePath(); c.fill(); }))), una = and(F.disk(0, y1 - chh, 9), erode(F, S, w + 0.6));
  const cor = (x, y, t) => regSim(F, x, y + t / 2, t, p), hueco = !p.simbolo || p.simbolo === 'corazon' ? (() => { const e = (+p.tamSim || 100) / 100; return regSim(F, 0, -H * 0.1 + 1 + 17 / 2, 17, { ...p, tamSim: 100 * (13 * e + 4) / 17 }); })() : dilate(F, cor(0, -H * 0.1 + 1, 13), 1.8), solapa = p.sobre ? or(sub(ring(F, or(F.draw(c => { c.beginPath(); c.moveTo(-W, -H); c.lineTo(W, -H); c.lineTo(W / 2, -H / 2 + 3); c.quadraticCurveTo(0, H * 0.22, -W / 2, -H / 2 + 3); c.closePath(); c.fill(); })), 1.2), hueco), cor(0, -H * 0.1 + 1, 13)) : null, SL = regVoltea(F, S);
  const adorno = String(p.dentro || '').trim() ? null : cor(0, 0, H * 0.42);
  regCofre(sc, p, F, S, { h, w, s: 1.2, r: 2.4, grupos: [[-W * 0.42, W * 0.42, 9]], prof: 2.4, hueco: or(rec, una), fondo: 1.2, pon: [K.maskSolid(F, esq, 2.2, 3)], pest: 1.3, desde: 0.9, tira: or(F.rect(-W * 0.2, -H, W * 0.2, H)), dibujo: solapa, zonaTapa: p.sobre ? and(erode(F, S, 5), F.rect(-W, H * 0.06 + 3, W, H)) : null, dibujoDentro: adorno && and(adorno, SL) });
  return regFin(sc, p, W, H, `Cerrado mide ${amoMm(W)} × ${amoMm(H)} × 6 mm. ${p.para === 'billete' ? 'El billete, doblado en cuatro,' : 'La tarjeta (85,6 × 54 mm)'} se sujeta metiendo sus dos esquinas de abajo bajo los triángulos. Sale de una pieza, con la bisagra ya puesta.`);
}

/* ---- cajas de varias piezas ---- */
const regCap = (p, n, s, c) => ({ ...LM(n, K.solidMesh(s), regCol(p)[c === 9 ? 0 : c - 1]), de: c === 9 && !p.uno ? 'Color de la peana' : 'Color ' + (p.uno ? 1 : c) }), regRel = (p, n, F, M, z0, z1, c) => (REG_S && REC_V.px && (F.de = F.de || []).push([M, c]), { ...LM(n, mesaMalla(F, M, z0, z1), regCol(p)[c - 1]), de: 'Color ' + (p.uno ? 1 : c) });
/* borde de ondas: bolitas repartidas por el contorno */
function regOndas(F, S, r, paso) { const L = K.traceLoops(F, S).sort((a, b) => b.length - a.length)[0].map(q => [q[0], -q[1]]), n0 = L.length; let tot = 0; const d = L.map((q, i) => { const w = L[(i + 1) % n0], v = Math.hypot(w[0] - q[0], w[1] - q[1]); tot += v; return v; }), n = Math.max(6, Math.round(tot / paso)), P = []; let i = 0, ac = 0; for (let k = 0; k < n; k++) { const t = k * tot / n; while (ac + d[i] < t) ac += d[i++]; const f = (t - ac) / d[i], a = L[i], b = L[(i + 1) % n0]; P.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } return P; }
const regFeston = (F, S, r, paso) => { const P = regOndas(F, S, r, paso); return or(S, F.draw(c => { for (const [x, y] of P) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } })); };
/* corazón con tapa: la tapa apoya en un asiento a 45°, así se centra sola y sale sin soportes */
function gRegCajaCor(p, o = {}) {
  mesaCSG(); const W = p.ancho, vu = o.bombon ? 1.6 : 2.6, w = 2.4, WB = W - 2 * (p.borde === 'ondas' ? vu : 1.2), sc = regSaco(), F = frame(W + 6, W + 6, { margin: 2, res: W > 110 ? 5.5 : 8, maxPx: 1300 }), S = regCor(F, WB, WB * 0.92, W * 0.03), hol = p.holgura, eT = w + (p.borde === 'ondas' ? vu + 0.1 : 0.9), kk = 0.85, nS = Math.ceil((eT + hol) / kk / 0.2), zT = 2 + nS * 0.2 - 0.02 + 2.4, asiento = (w - 0.8) / kk, hB = p.alto - 1 - (zT - 2 - asiento - hol / kk); if (hB < 12) throw new Error('Tan baja no cabe nada: sube el alto.');
  const O = p.borde === 'ondas' ? regFeston(F, S, vu, vu * 2.3) : dilate(F, S, 0.8), I = erode(F, S, w); let cuerpo = p.costados === 'rayas' ? K.union([regBloque(F, S, hB, 1.2), K.maskSolid(F, regFeston(F, S, 0.9, 2.6), 3, hB - asiento - 1.4), regCono(F, regFeston(F, S, 0.9, 2.6), 2, 3.01, -0.7, 0), regCono(F, regFeston(F, S, 0.9, 2.6), hB - asiento - 1.41, hB - asiento - 0.6, 0, -0.7)]) : regBloque(F, S, hB, 1.2);
  cuerpo = K.subtract(cuerpo, K.maskSolid(F, I, 1.8, hB + 1), regCono(F, I, hB - asiento, hB + 0.01, 0.05, w - 0.75)); const cb = [regCap(p, 'Caja', cuerpo, 1)]; if (p.costados === 'lunares' || p.costados === 'corazones') { const t0 = Math.min(6, Math.max(4, hB / 5)), P = regOndas(F, S, 1, t0 * 2), n = P.length, z1 = hB - asiento - 2.4, fi = Math.max(1, Math.floor((z1 - 3) / (t0 * 1.6))), l = [], fo = p.costados === 'lunares' ? null : recCorCS(t0, 0.2).cs; for (let f = 0; f < fi; f++) { const z = 3 + (z1 - 3) * (f + 0.5) / fi; P.forEach((_, i) => { if ((i + f) % 2) return; const [x, y] = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n], nx = b[1] - a[1], ny = -(b[0] - a[0]), g = Math.hypot(nx, ny) || 1; let u = nx / g, v = ny / g; const pi = Math.round((x + u * 2) * F.res + F.w / 2), pj = Math.round((y + v * 2) * F.res + F.h / 2); if (S[pj * F.w + pi]) { u = -u; v = -v; } const an = Math.atan2(-v, u) * 180 / Math.PI + 90; let q = fo ? K.keep(fo.extrude(1.4)) : mCyl(1.4, t0 * 0.36, t0 * 0.36, 0, 24); q = K.keep(K.keep(K.keep(q.translate([0, 0, -0.6])).rotate([90, 0, an])).translate([x, -y, z])); l.push(q); }); } if (l.length) cb.push(regCap(p, 'Dibujos de los costados', K.subtract(K.union(l), cuerpo), 2)); }
  const t = String(p.dentro || '').trim() ? regChica(sc, regTexto(F, erode(F, I, o.bombon ? 8 : 4), p.dentro, p.fuente, { tam: p.tamTexto, lineas: 3 })) : null; if (t && p.letras !== 'grabadas') cb.push(regRel(p, 'Texto de dentro', F, t, 1.8, 2.6, 2)); else if (t) cb[0] = regCap(p, 'Caja', K.subtract(cuerpo, K.maskSolid(F, t, 1.2, 3)), 1); sc.pon('Caja', cb.length > 1, mesaObj('Caja', cb, amoTumbada));
  /* tapa: tapón, falda a 45° y canto */
  const tap = erode(F, I, hol), sube = nS * 0.2; let tapa = K.union([K.maskSolid(F, tap, 0, 2), ...Array.from({ length: Math.round(sube / 0.2) }, (_, i, a) => K.maskSolid(F, and(dilate(F, tap, (i + 0.5) * 0.2 * kk), O), 2 + i * 0.2 - 0.01, 2 + (i + 1) * 0.2)), K.keep(regCuerpo(F, O, 2.4, 1).translate([0, 0, 2 + nS * 0.2 - 0.02]))]);
  const Z0 = erode(F, S, 0.6); let R = F.blank(), Z = erode(F, S, 3); if (p.filo) { R = sub(erode(F, S, 2.2), erode(F, S, 3.6)); Z = erode(F, S, 5.4); }
  if (p.lazo) { const g = W * 0.2, lx = -W * 0.24, ly = -W * 0.21, B = F.draw(c => { c.translate(lx, ly); c.rotate(-0.55); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(g * 0.3, -g * 0.55, g * 0.85, -g * 0.5, g * 0.8, 0); c.bezierCurveTo(g * 0.85, g * 0.42, g * 0.3, g * 0.45, 0, 0); c.fill(); c.beginPath(); c.moveTo(0, 0); c.lineTo(g * 0.62, g * 0.95); c.lineTo(g * 0.36, g * 0.86); c.lineTo(g * 0.22, g * 1.05); c.closePath(); c.fill(); c.restore(); } }), hue = F.draw(c => { c.translate(lx, ly); c.rotate(-0.55); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.ellipse(g * 0.5, -g * 0.05, g * 0.17, g * 0.11, 0, 0, 7); c.fill(); c.restore(); } }), nudo = F.draw(c => { c.translate(lx, ly); c.rotate(-0.55); c.beginPath(); c.ellipse(0, 0, g * 0.17, g * 0.2, 0, 0, 7); c.fill(); }), lz = or(sub(sub(B, hue), dilate(F, nudo, 0.7)), nudo), cinta = and(Z0, F.draw(c => { c.translate(lx, ly); c.rotate(-0.55); c.fillRect(-W, -W * 0.028, 2 * W, W * 0.056); }));
    const lb = dilate(F, or(B, nudo), 0.8); R = or(sub(R, dilate(F, or(cinta, lb), 1)), or(and(lz, Z0), sub(cinta, lb))); Z = sub(Z, dilate(F, or(cinta, lb), 1.2)); }
  if (String(p.tapa || '').trim()) { const q = regChica(sc, regTexto(F, p.lazo ? components(F, Z, 5).sort((a, b) => K.count(b) - K.count(a))[0] || Z : Z, p.tapa, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lineas: 2 })); if (q) R = or(sub(R, dilate(F, q, 0.8)), q); } if (p.dibTapa && p.dibTapa !== 'no') { const t0 = Math.max(3.4, W * 0.05), Zp = sub(p.filo ? erode(F, S, 5) : Z0, dilate(F, sub(R, p.filo ? sub(erode(F, S, 2.1), erode(F, S, 3.7)) : F.blank()), 1.4)); let D = p.dibTapa === 'rayas' ? F.draw(c => { c.rotate(0.7); for (let x = -W; x < W; x += t0 * 1.7) c.fillRect(x, -W, t0 * 0.6, 2 * W); }) : F.blank(); if (p.dibTapa !== 'rayas') for (let j = -14; j < 15; j++) for (let i2 = -14; i2 < 15; i2++) { const x = (i2 + (j % 2 ? 0.5 : 0)) * t0 * 2, y = j * t0 * 1.75; if (Math.abs(x) < W / 2 && Math.abs(y) < W / 2) D = or(D, p.dibTapa === 'lunares' ? F.disk(x, y, t0 * 0.36) : regSim(F, x, y + t0 * 0.5, t0)); } if (p.dibTapa !== 'rayas') D = and(D, or(F.blank(), ...components(F, D, 0.1).filter(q => K.count(and(q, Zp)) === K.count(q)))); else D = K.open(F, and(D, Zp), 0.35); R = or(R, D); }
  const ct = [regCap(p, 'Tapa', tapa, 2)]; R = and(R, erode(F, O, 1.4)); if (K.count(R)) ct.push(regRel(p, 'Adornos de la tapa', F, R, zT, zT + 1, 1));
  const zM = hB - asiento - 2 - hol / kk + 0.18, mt = p.ver === 'cerrada' ? [MESA_RECTO, [0, 0, zM]] : [MESA_RECTO, [W + 6, 0, 0]]; sc.pon('Tapa', true, mesaObj('Tapa', ct, mt)); let nota = '';
  if (o.bombon && p.bandeja !== false) { const r = p.dB / 2, G = erode(F, S, w + 0.4), dentro = erode(F, G, r + 1.2), paso = 2 * r + 1.2; let mejor = []; const esta = (x, y) => { const i = Math.round(x * F.res + F.w / 2 - 0.5), j = Math.round(y * F.res + F.h / 2 - 0.5); return i >= 0 && j >= 0 && i < F.w && j < F.h && dentro[j * F.w + i]; };
    for (let oy = 0; oy < 1; oy += 0.04) { const q = []; for (let j = -8; j < 8; j++) { const y = (j + oy) * paso * 0.866; let bu = []; for (const ox of [0, 0.5]) { const f = []; for (let i = -12; i < 12; i++) if (esta((i + ox) * paso, y)) f.push([(i + ox) * paso, y]); if (f.length > bu.length && (!q.length || q.filter(a => Math.abs(a[1] - y) < paso - 0.1).every(a => f.every(b => Math.hypot(a[0] - b[0], a[1] - b[1]) > paso - 0.1)))) bu = f; } q.push(...bu); } if (q.length > mejor.length) mejor = q; }
    for (let oy = 0; oy < 1; oy += 0.04) for (const o1 of [0, 0.5]) { const q = []; for (let i = -8; i <= 8; i++) for (let j = -12; j < 12; j++) { const x = i * paso * 0.866, y = (j + oy + (i % 2 ? o1 : 0)) * paso; if ((o1 || !(i % 2)) && esta(x, y)) q.push([x, y]); } if (q.length > mejor.length) mejor = q; }
    /* y otra forma, a mano: se van metiendo de arriba abajo, siempre por parejas simétricas */
    for (let x0 = 0; x0 < paso; x0 += paso / 40) { const q = []; const pon = (x, y) => q.every(a => Math.hypot(a[0] - x, a[1] - y) >= paso - 0.01); for (let y = -F.H / 2; y < F.H / 2; y += 0.5) for (let x = x0 < 0.01 ? 0 : x0; x < F.W / 2; x += 0.5) { if (!esta(x, y)) continue; if (x < 0.01) { if (pon(0, y)) q.push([0, y]); } else if (x >= paso / 2 && pon(x, y) && pon(-x, y)) q.push([x, y], [-x, y]); } for (let y = -F.H / 2; y < F.H / 2; y += 0.5) if (esta(0, y) && pon(0, y)) q.push([0, y]); if (q.length > mejor.length) mejor = q; }
    if (!mejor.length) throw new Error('No cabe ningún bombón: sube el ancho o baja el diámetro.'); const hue = or(...mejor.map(([x, y]) => F.disk(x, y, r))), zz = Math.min(p.hB, hB - 6), par = sub(or(sub(G, erode(F, G, 1.2)), or(...mejor.map(([x, y]) => F.disk(x, y, r + 1.2)))), hue), T1 = K.union([K.maskSolid(F, G, 0, 0.8), K.maskSolid(F, par, 0.7, zz)]); sc.pon('Bandeja', false, mesaObj('Bandeja', [regCap(p, 'Bandeja', T1, 3)], [MESA_RECTO, [0, 0, t ? 2.8 : 2]]));
    nota = ` La bandeja tiene ${mejor.length} huecos de ${amoMm(p.dB)} mm. Pon los bombones con su papel o en cápsulas: el plástico impreso no es apto para tocar comida.`; } else nota = ' Pon los dulces con su envoltorio: el plástico impreso no es apto para tocar comida.';
  const b = bbox(F, O); return regFin(sc, p, W, b.bh, `Cerrada mide ${amoMm(b.bw)} × ${amoMm(b.bh)} × ${amoMm(p.alto)} mm.` + nota);
}
/* caja de cerillas: funda, cajón y una etiqueta que se desliza en su carril */
function gRegCerillas(p) {
  mesaCSG(); const L = p.largo, A = p.ancho, H = p.alto, w = 1.6, h = p.holgura, sc = regSaco(), C = regCol(p), cw = A + 2 * w, chh = H + w, X = cw + 2 * h + 2 * w, Y = chh + 2 * h + 2 * w, LL = L + 2 * w;
  const apa = ([R, t]) => [R.map(v => [v[1], -v[0], v[2]]), [t[1], -t[0], t[2]]];   /* para verla apaisada */
  /* cajón */
  const F = regMarco(cw + 4, LL + 4), S = F.rectC(0, 0, cw, LL, 1.6), ho = F.disk(0, LL / 2 + 3, 9); let d = K.subtract(regBloque(F, S, chh, 0.6), K.maskSolid(F, F.rectC(0, 0, A, L, 1), w, 99)); d = K.subtract(d, regHull(Array.from({ length: 20 }, (_, k) => k * Math.PI / 10).flatMap(a => [[9 * Math.cos(a), -LL / 2 - 1, chh + 2.5 + 9 * Math.sin(a)], [9 * Math.cos(a), -LL / 2 + w + 0.6, chh + 2.5 + 9 * Math.sin(a)]])));
  const cap = [], t = String(p.dentro || '').trim() ? regChica(sc, regTexto(F, F.rectC(0, 0, A - 5, L - 6), p.dentro, p.fuente, { tam: p.tamTexto, lineas: 4, giro: -90 })) : null; if (t && p.letras === 'grabadas') d = K.subtract(d, K.maskSolid(F, t, w - 0.6, 9)); cap.push(regCap(p, 'Cajón', d, 2)); if (t && p.letras !== 'grabadas') cap.push(regRel(p, 'Texto del cajón', F, t, w, w + 0.8, 1));
  sc.pon('Cajón', cap.length > 1, mesaObj('Cajón', cap, apa([MESA_RECTO, [0, p.ver === 'cerrada' ? 0 : -L * 0.86, w + h]])));
  /* funda: de pie, con carriles en la cara de arriba para la etiqueta. Sección: x = ancho, y (máscara, hacia abajo) = alto */
  const eT = 1.2, vT = 0.2, lb = X - 7, alto = Y + eT + vT + 1.2, G = regMarco(X + 4, alto * 2), y0 = -Y / 2; let P = sub(G.rect(-X / 2, y0, X / 2, Y / 2, 1.6), G.rect(-X / 2 + w, y0 + w, X / 2 - w, Y / 2 - w, 0.4)); const zc = y0, top = zc - eT - vT; let car = or(...[-1, 1].map(s => G.draw(c => { const x1 = s * X / 2 - s * 0.6, x2 = s * (lb / 2 + vT), x3 = s * (lb / 2 - 1.3); c.beginPath(); c.moveTo(x1, zc + 1.7); c.lineTo(x2, zc + 0.3); c.lineTo(x2, top); c.lineTo(x3, top); c.lineTo(x3 + s * 0.4, top - 1.2); c.lineTo(x1 - s * 0.6, top - 1.2); c.lineTo(x1, top - 0.6); c.closePath(); c.fill(); })));
  const rayas = or(...[-1, 1].map(s => G.draw(c => { for (let y = y0 + 3; y < Y / 2 - 2.4; y += 1.6) { c.beginPath(); c.moveTo(s * (X / 2 + 0.05), y - 0.45); c.lineTo(s * (X / 2 - 0.5), y); c.lineTo(s * (X / 2 + 0.05), y + 0.45); c.closePath(); c.fill(); } }))); let f = K.maskSolid(G, sub(or(P, car), rayas), 0, LL); f = K.union([f, K.maskSolid(G, or(G.rect(-lb / 2 - 0.5, top - 1.2, lb / 2 + 0.5, zc + 0.3), car), 0, 1.2)]);
  sc.pon('Funda', false, mesaObj('Funda', [regCap(p, 'Funda', f, 1)], apa([[[1, 0, 0], [0, 0, 1], [0, -1, 0]], [0, LL / 2, Y / 2]])));
  /* etiqueta: x a lo ancho, y a lo largo de la funda */
  const EL = LL - 1.6, E = regMarco(EL + 4, lb + 4), Q = E.rectC(0, 0, EL, lb, 0.6), vis = E.rectC(0, 0, EL - 3, lb - 6.4, 2.4), m1 = sub(vis, erode(E, vis, 0.9)); let R = m1, Z = erode(E, vis, 2.4); if (p.adorno) { const s = lb * 0.26, hx = -EL / 2 + 6 + s * 0.6, palo = E.draw(c => { c.translate(hx, 0); c.rotate(-0.5); c.fillRect(-0.9, 0, 1.8, lb * 0.36); c.translate(0, s * 0.35); mesaCorazon(c, s); }); R = or(R, and(palo, erode(E, vis, 1.6))); Z = and(Z, E.rect(hx + s * 0.75, -E.H, E.W, E.H)); }
  if (String(p.tapa || '').trim()) { const q = regChica(sc, regTexto(E, Z, p.tapa, p.fuente, { tam: p.tamTexto, lineas: 3 })); if (q) R = or(R, q); } const ee = K.maskSolid(E, Q, 0, eT); sc.pon('Etiqueta', true, mesaObj('Etiqueta', [regCap(p, 'Etiqueta', ee, 2), regRel(p, 'Letras de la etiqueta', E, R, eT, eT + 0.8, 1)], [MESA_RECTO, [-0.8, 0, Y + 0.1]]));
  return regFin(sc, p, X, LL, `Por dentro mide ${amoMm(L)} × ${amoMm(A)} × ${amoMm(H)} mm y cerrada ${amoMm(LL)} × ${amoMm(X)} × ${amoMm(alto)}. La funda se imprime de pie; la etiqueta entra deslizando por el lado abierto de los carriles.`, { como: ' El cajón y la etiqueta, tumbados. Sin soportes.' });
}

/* librito: tapa, lomo y contratapa salen planos y unidos por dos bisagras; las hojas son la caja */
function gRegLibro(p) {
  mesaCSG(); const W = p.ancho, D = p.fondo, H = p.alto, t = 2.4, r = 2.4, za = r, d = regD(r), Ls = H - 2 * za, sc = regSaco(), F = regMarco(W + 4, D + 4), n = W > 80 ? 9 : 7, b1 = regBisagra(-W / 2 + 2, W / 2 - 2, n, 0, za, { r, prof: 2.4 }), b2 = regBisagra(-W / 2 + 2, W / 2 - 2, n, Ls, za, { r, prof: 2.4 }), HB = H - 2 * t - 0.4 - p.relieve, y0 = za - D, y1 = -d - 3, yB = y0 + 2.6; if (HB < 14) throw new Error('Tan fino no cabe nada: sube el grueso.');
  const placa = (a, b, rc) => K.keep(K.maskSolid(F, rc ? or(F.rectC(0, 0, W, b - a, 3), F.rect(-W / 2, rc > 0 ? 0 : -(b - a) / 2, W / 2, rc > 0 ? (b - a) / 2 : 0)) : F.rectC(0, 0, W, b - a), 0, t).translate([0, (a + b) / 2, 0]));
  let contra = K.union([placa(y0, -d, -1), b1.a]), lomo = K.union([b1.b, placa(d, Ls - d, 0), b2.a]), yT = Ls + D - za, tapa = K.union([placa(Ls + d, yT, 1), b2.b]);
  /* hojas: el bloque con las rayitas de las páginas y el hueco en forma de corazón */
  const bw = W - 5.2, bd = y1 - yB, cy = (yB + y1) / 2, B = F.rectC(0, 0, bw, bd, 1), hj = [K.maskSolid(F, B, t, t + HB)], cw = Math.min(bw - 8, (bd - 7) / 0.9), cor = regCor(F, cw, cw * 0.9, 2); let hojas = hj[0]; const ray = []; for (let z = t + 2; z < t + HB - 1.4; z += 1.6) ray.push(K.maskSolid(F, sub(dilate(F, B, 1), erode(F, B, 0.32)), z, z + 0.4), K.maskSolid(F, sub(dilate(F, B, 1), erode(F, B, 0.16)), z + 0.39, z + 0.6)); hojas = K.subtract(hojas, K.union(ray));
  const an = p.anillos === '1', hondo = an ? Math.min(HB - 11, 21) : HB - 1.6; hojas = K.subtract(hojas, K.maskSolid(F, cor, t + HB - hondo, 99)); if (an) hojas = K.subtract(hojas, mBox(-13, -0.4, t + HB - hondo - 9, 13, 2.4, t + HB)); hojas = K.keep(hojas.translate([0, cy, 0]));
  /* cierre: un labio en el borde de la tapa que hace clic en una ranura de las hojas */
  const lw = Math.min(26, W * 0.4), prisma = (q, a) => regHull(q.flatMap(([y, z]) => [[-a, y, z], [a, y, z]])), yi = yT - (2.6 - p.holgura); tapa = K.union([tapa, mBox(-lw / 2, yi, t - 0.1, lw / 2, yT - 0.3, t + 4.6), prisma([[yi + 0.1, t + 2.2], [yi + 0.1, t + 3.8], [yi - 0.55, t + 3]], lw / 2 - 1)]); hojas = K.subtract(hojas, prisma([[yB - 0.1, H - t - 1.9], [yB - 0.1, H - t - 4.1], [yB + 0.6, H - t - 3]], lw / 2 - 0.4)); if (an && hondo < 19) sc.av.push('Con tan poco grueso, un anillo con piedra puede rozar la tapa.');
  const cap = [], color = p.letras !== 'grabadas', e = color ? 0.8 : 0.6, ext = (M, yc) => { const G = regVoltea(F, M); return { G, yc }; }, cv = (Ls + d + yT) / 2, lT = yT - Ls - d;
  const Cn = regCap(p, 'Contratapa', contra, 1), Bl = regCap(p, 'Hojas', hojas, 2); let marco = p.filo ? sub(F.rectC(0, 0, W - 5, lT - 5, 2), F.rectC(0, 0, W - 7, lT - 7, 1.4)) : F.blank(), T = marco; const sy = lT / 2 - 5.5, sh = String(p.tapa || '').trim() ? (lT - 11) * 0.26 : (lT - 11) * 0.5, sb = String(p.tapa || '').trim() ? sy : sh / 2; if (p.corazoncito) T = or(T, regSim(F, 0, sb, sh, p)); const q = String(p.tapa || '').trim() ? regChica(sc, regTexto(F, p.corazoncito ? F.rect(-W / 2 + 5.5, -sy, W / 2 - 5.5, sy - sh - 1.2) : F.rectC(0, 0, W - 11, lT - 11), p.tapa, p.fuente, { tam: p.tamTexto, lineas: 3 })) : null; if (q) T = or(T, q);
  const lz = Ls - 2 * d, L = String(p.lomo || '').trim() ? regTexto(F, F.rectC(0, 0, W - 8, lz - 4), p.lomo, p.fuente, { tam: p.tamTexto, lineas: 1, max: 14 }) : null, girado = m => regVoltea(F, m);   /* se imprimen con la cara de fuera contra la cama: se ven en espejo de arriba abajo */
  const g = { abierta: [90, 4], entre: [90, 50], cerrada: [90, 90] }[p.ver] || [90, 4], m1 = regGira(0, za, g[0]), m2 = regGira(Ls, za, g[1]), mul = ([A, a], [B1, b]) => { const f = v => [0, 1, 2].map(k => A[0][k] * v[0] + A[1][k] * v[1] + A[2][k] * v[2]); return [B1.map(f), f(b).map((v, k) => v + a[k])]; }, mT = mul(m1, m2), Lt = [], Ll = [];
  const inc = (M, yc, sol, nom, ls) => { if (!M || !K.count(M)) return sol; const G = girado(M); if (color) { const c = regRel(p, nom, F, G, 0, e, 2); K.translateMesh(c.mesh, 0, yc); ls.push(c); } return K.subtract(sol, K.keep(K.maskSolid(F, G, -1, e).translate([0, yc, 0]))); };
  tapa = inc(T, cv, tapa, 'Título', Lt); lomo = inc(L, Ls / 2, lomo, 'Título del lomo', Ll); if (String(p.dentro || '').trim()) { const z = regChica(sc, regTexto(F, F.rectC(0, 2, W - 10, lT - 14), p.dentro, p.fuente, { tam: p.tamTexto, lineas: 4 })); if (z) { const c = regRel(p, 'Dedicatoria', F, z, t, t + p.relieve, 2); K.translateMesh(c.mesh, 0, cv); Lt.push(c); } }
  cap.push(Cn, Bl, { ...regCap(p, 'Lomo', lomo, 1), monta: m1 }, ...Ll.map(l => ({ ...l, monta: m1 })), { ...regCap(p, 'Tapa', tapa, 1), monta: mT }, ...Lt.map(l => ({ ...l, monta: mT }))); sc.pon('Libro', true, mesaObj('Libro', cap, amoTumbada));
  return regFin(sc, p, W, D, `Cerrado mide ${amoMm(W)} × ${amoMm(D)} × ${amoMm(H)} mm. Sale de una pieza, abierto y plano, con las dos bisagras ya puestas: al sacarlo, muévelas despacio la primera vez.` + (color ? '' : ` Sin AMS: cambia el filamento a los ${amoMm(t)} mm, una sola vez, y las hojas salen de otro color.`));
}
/* corazón cuyas dos mitades giran hacia los lados; un corazoncito las deja cerradas */
function gRegCorAbre(p) {
  mesaCSG(); const W = p.ancho, w = 2.4, eL = 4, hB = p.alto - eL - 0.8, sc = regSaco(), F = regMarco(W + 6, W + 6), S = regCor(F, W, W * 0.92, W * 0.03), I = erode(F, S, w), bb = bbox(F, S), col = p.letras !== 'grabadas', C2 = K.edt(F, K.inv(F, S)); if (hB < 12) throw new Error('Tan bajo no cabe nada: sube el alto.');
  /* eje de cada mitad: lo más arriba posible, a 8 mm del borde */
  let px = 0, py = 1e9; for (let j = 0; j < F.h; j++) for (let i = F.w >> 1; i < F.w; i++) if (C2[j * F.w + i] >= (8 * F.res) ** 2) { const y = (j + 0.5 - F.h / 2) / F.res; if (y < py - 0.05) { py = y; px = (i + 0.5 - F.w / 2) / F.res; } } const eje = [[-px, py], [px, py]], rp = 3, rh = rp + 0.3;
  let base = K.subtract(regBloque(F, S, hB, 1.2), K.maskSolid(F, I, 1.8, hB + 1)); for (const [x, y] of eje) { const z1 = hB + eL, cil = (a, b, r0, r1) => K.keep(K.keep(K.mf().Manifold.cylinder(b - a, r0, r1, 48)).translate([x, -y, a])); base = K.union([base, cil(1.7, 10, rp + 3.4, rp), cil(9.9, z1, rp, rp), cil(hB + eL - 1.35, hB + eL - 1, rp, rp + 0.4), cil(hB + eL - 1.01, hB + eL - 0.6, rp + 0.4, rp + 0.4), cil(hB + eL - 0.61, z1, rp + 0.4, rp - 0.2)]); base = K.subtract(base, mBox(x - 5, y - 0.7, z1 - 15, x + 5, y + 0.7, z1 + 1)); }
  const cb = [regCap(p, 'Caja', base, 1)], lib = or(...eje.map(([x, y]) => F.disk(x, y, rp + 4.4))), t = String(p.dentro || '').trim() ? regChica(sc, regTexto(F, sub(erode(F, I, 4), lib), p.dentro, p.fuente, { tam: p.tamTexto, lineas: 3 })) : null; if (t && col) cb.push(regRel(p, 'Texto de dentro', F, t, 1.8, 2.6, 2)); else if (t) cb[0] = regCap(p, 'Caja', K.subtract(base, K.maskSolid(F, t, 1.2, 3)), 1); sc.pon('Caja', cb.length > 1, mesaObj('Caja', cb, amoTumbada));
  const tc = W * 0.24, yc = bb.y0 + bb.bh * 0.68, cor = F.draw(c => { c.translate(0, yc + tc / 2); mesaCorazon(c, tc); }), hue = dilate(F, cor, p.holgura), ab = p.ver === 'cerrada' ? 0 : p.ver === 'entre' ? 30 : 118;
  for (const s of [-1, 1]) { const [x, y] = eje[s < 0 ? 0 : 1], A = and(S, s < 0 ? F.rect(-F.W, -F.H, -0.15, F.H) : F.rect(0.15, -F.H, F.W, F.H)), n = s < 0 ? 'Mitad izquierda' : 'Mitad derecha'; let m = regCuerpo(F, A, eL, 0.8); m = K.subtract(m, K.maskSolid(F, hue, 1.4, 9), amoCil(x, -y, -1, 9, rh, 48), amoCil(x, -y, eL - 1.7, 9, rp + 1.1, 48)); const cp = [regCap(p, n, m, s < 0 ? 1 : 2)], tx = String(s < 0 ? p.nombre1 : p.nombre2).trim(); if (tx) { const q = regChica(sc, regTexto(F, sub(erode(F, A, 3), or(dilate(F, hue, 1.4), F.disk(x, y, rp + 2.6))), tx, p.fuente, { tam: p.tamTexto, giro: +p.giro || 0, lineas: 2 })); if (q) cp.push(regRel(p, n + ': relieve', F, q, eL, eL + 0.8, s < 0 ? 2 : 1)); }
    const a = s * ab * Math.PI / 180, c = Math.cos(a), se = Math.sin(a), X = x, Y = -y; sc.pon(n, true, mesaObj(n, cp, [[[c, se, 0], [-se, c, 0], [0, 0, 1]], [X - c * X + se * Y, Y - se * X - c * Y, hB + 0.1]])); }
  sc.pon('Corazoncito', false, mesaObj('Corazoncito', [regCap(p, 'Corazoncito', regCuerpo(F, cor, 6, 1.6), 3)], [MESA_RECTO, ab ? [0, -W * 0.68, 0] : [0, 0, hB + 1.5]]));
  return regFin(sc, p, W, bb.bh, `Mide ${amoMm(W)} × ${amoMm(bb.bh)} × ${amoMm(p.alto)} mm. Cada mitad se encaja a presión en su eje y gira hacia fuera; el corazoncito entra en el hueco del centro y no deja que se abran.`);
}
/* caja de regalo: cintas que entran en carriles y un lazo que lo sujeta todo sin pegamento */
function gRegCajaLazo(p) {
  mesaCSG(); const A = p.ancho, w = 2.8, B = A + 2 * w, hB = p.alto + 1.8, h = p.holgura, sc = regSaco(), F = regMarco(B + 6, B + 6), Q = F.rectC(0, 0, B, B, 1.6), ci = 10, tapaL = B + 1.2, zc = 1.2;
  /* carril en cola de milano: más ancho por dentro */
  const carril = (a, d) => or(...[0, 1, 2, 3].map(k => F.draw(c => { c.rotate(k * Math.PI / 2); c.beginPath(); c.moveTo(-ci / 2 - a, B / 2 + 0.1); c.lineTo(ci / 2 + a, B / 2 + 0.1); c.lineTo(ci / 2 + 1.3 + a, B / 2 - d); c.lineTo(-ci / 2 - 1.3 - a, B / 2 - d); c.closePath(); c.fill(); }))); const caja = K.subtract(regBloque(F, Q, hB, 0.8), K.maskSolid(F, F.rectC(0, 0, A, A, 1), 1.8, 99), K.maskSolid(F, carril(0.15, 1.5), zc, 99)); sc.pon('Caja y tapa', false, mesaObj('Caja', [regCap(p, 'Caja', caja, 1)], amoTumbada));
  /* tapa, boca abajo: por fuera lleva la cruz hundida; por dentro, un aro que entra en la caja */
  const T = F.rectC(0, 0, tapaL, tapaL, 1.8), cruz = or(F.rectC(0, 0, F.W, ci + 0.3), F.rectC(0, 0, ci + 0.3, F.H)), ag = F.rectC(0, 0, 7.4, ci + 0.4), eT = 3, aro = sub(F.rectC(0, 0, A - 2 * h, A - 2 * h, 1), F.rectC(0, 0, A - 2 * h - 3, A - 2 * h - 3, 0.6)); let tapa = K.union([K.maskSolid(F, T, 0, eT), K.maskSolid(F, aro, eT - 0.1, eT + 4)]); tapa = K.subtract(tapa, K.maskSolid(F, and(cruz, dilate(F, T, 1)), -1, 1.4), K.maskSolid(F, ag, -1, 9)); const zT = hB + eT, ab = p.ver !== 'cerrada', off = ab ? [B * 1.2, 0, eT + 4] : [0, 0, zT], VUELTA = [[1, 0, 0], [0, -1, 0], [0, 0, -1]], sobre = z => [off[0], off[1], off[2] + z];
  sc.pon('Caja y tapa', false, mesaObj('Tapa', [regCap(p, 'Tapa', tapa, 1)], [VUELTA, off]));
  /* cintas de los costados, tumbadas con la cara ancha abajo */
  const lc = hB - zc - 0.2, dc = 1.9; for (let k = 0; k < 4; k++) { const s = regHull([-lc / 2, lc / 2].flatMap(y => [[-ci / 2 - 1.15, y, 0], [ci / 2 + 1.15, y, 0], [-ci / 2 + 0.5, y, dc], [ci / 2 - 0.5, y, dc]])), a = k * Math.PI / 2, c = Math.round(Math.cos(a)), e = Math.round(Math.sin(a)), z0 = zc + 0.1 + lc / 2, fu = -(B / 2 - 1.4); /* x → tangente, y → arriba, z → hacia fuera */ sc.pon('Cintas y lazo', false, mesaObj('Cinta ' + (k + 1), [regCap(p, 'Cinta ' + (k + 1), s, 2)], [[[c, e, 0], [0, 0, 1], [e, -c, 0]], [-e * fu, c * fu, z0].map((v, i) => i === 2 ? v : v)])); }
  const cr = K.subtract(K.maskSolid(F, and(or(F.rectC(0, 0, tapaL, ci), F.rectC(0, 0, ci, tapaL)), T), 0, 1.9), K.maskSolid(F, ag, -1, 9)); sc.pon('Cintas y lazo', false, mesaObj('Cruz', [regCap(p, 'Cruz', cr, 2)], [MESA_RECTO, sobre(-1.4)]));
  /* lazo: dos perfiles que se cruzan a media altura; uno lleva la espiga que atraviesa la etiqueta, la cruz y la tapa */
  const g = p.lazo / 2, et = String(p.etiqueta || '').trim() ? 1.6 : 0, bajo = et + 0.6 + eT, G = regMarco(p.lazo + 8, 2 * (g * 1.15 + 12)), Y = v => -v, perfil = sup => { const kn = G.rect(-7.2, Y(11), 7.2, Y(0), 1), lz = G.draw(c => { c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 5.8, Y(4.4)); c.bezierCurveTo(s * g * 0.7, Y(2.4), s * g * 1.25, Y(g * 0.45), s * g * 0.86, Y(g * 0.86)); c.bezierCurveTo(s * g * 0.6, Y(g * 1.1), s * g * 0.3, Y(g * 0.75), s * 5.8, Y(9)); c.stroke(); c.beginPath(); c.moveTo(s * 5.8, Y(2.6)); c.quadraticCurveTo(s * g * 0.5, Y(1.9), s * (g * 0.8), Y(2.3)); c.stroke(); } }); let m = and(or(kn, lz), G.rect(-G.W, -G.H, G.W, Y(0))); m = sub(m, sup ? G.rect(-ci / 2 - 0.15, Y(5.65), ci / 2 + 0.15, G.H) : G.rect(-ci / 2 - 0.15, -G.H, ci / 2 + 0.15, Y(5.4)));
    if (!sup) { const y = -(bajo + 0.15); m = or(m, G.draw(c => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 1.6, Y(0.5)); c.lineTo(s * 3.5, Y(0.5)); c.lineTo(s * 3.5, Y(y)); c.lineTo(s * 4, Y(y - 0.4)); c.lineTo(s * 4, Y(y - 0.9)); c.lineTo(s * 3, Y(y - 2.8)); c.lineTo(s * 1.6, Y(y - 2.8)); c.closePath(); c.fill(); } })); } return m; };
  const zL = 0.6 + et; [0, 1].forEach(k => { const s = K.maskSolid(G, perfil(k), 0, ci), b = [MESA_PIE[0], MESA_PIE[1], MESA_PIE[2]], R = k ? b.map(([x, y, z]) => [-y, x, z]) : b, t = k ? [-ci / 2, 0, 0] : [0, ci / 2, 0]; sc.pon('Cintas y lazo', false, mesaObj('Lazo ' + (k + 1), [regCap(p, 'Lazo ' + (k + 1), s, 2)], [R, [off[0] + t[0], off[1] + t[1], off[2] + zL]])); });
  if (et) { const E = regMarco(40, B + 34), lw = 34, lh = 17, ye = B / 2 - lh / 2 + 5, M = sub(or(E.rectC(0, 0, 14.6, 17, 2), E.rect(-5, 0, 5, ye), E.rectC(0, ye, lw, lh, 3)), E.rectC(0, 0, 7.4, ci + 0.4)), ls = [regCap(p, 'Etiqueta', K.maskSolid(E, M, 0, et), 3)], q = regChica(sc, regTexto(E, E.rectC(0, ye, lw - 4, lh - 3.4), p.etiqueta, p.fuente, { tam: p.tamTexto, lineas: 2 })); if (q) ls.push(regRel(p, 'Letras de la etiqueta', E, q, et, et + 0.8, 1)); sc.pon('Etiqueta', true, mesaObj('Etiqueta', ls, [MESA_RECTO, sobre(0.5)])); }
  if (p.anillos !== '0') regCojin(sc, { ...p, formaC: '' }, F, F.rectC(0, 0, A - 0.7, A - 0.7, 1), Math.min(16, p.alto - 22), 1.8); if (p.anillos !== '0' && p.alto < 36) sc.av.push('Con menos de 36 mm de alto, un anillo con piedra puede rozar la tapa.');
  return regFin(sc, p, B, B, `Por dentro mide ${amoMm(A)} × ${amoMm(A)} × ${amoMm(p.alto)} mm. Se monta sin pegamento: las cuatro cintas entran por arriba en sus carriles, y la espiga del lazo atraviesa ${et ? 'la etiqueta, ' : ''}la cruz y la tapa y hace clic por debajo.`);
}

/* ---- tarjetas, cartelito y platito ---- */
/* tarjeta que se despliega */
function gRegMas(p) { mesaCSG(); const W = p.ancho, H = Math.round(W * 0.63), h = 3, sc = regSaco(), F = regMarco(W + 6, H + 6), S = F.rectC(0, 0, W, H, 4); regCofre(sc, { letras: 'color', ...p }, F, S, { h, w: 1.8, s: 1.2, r: 2.4, grupos: [[-W * 0.42, W * 0.42, 9]], prof: 2.2, pest: 1.3, desde: 0.9, tira: F.rect(-W * 0.2, -H, W * 0.2, H), panel: true }); return regFin(sc, p, W, H, `Cerrada mide ${amoMm(W)} × ${amoMm(H)} × 6 mm. Sale de una pieza, abierta y con la bisagra ya puesta. Lleva dos colores en las mismas capas: hace falta AMS.`); }
/* billete: borde, matriz con corazón y textos */
function regBillete(F, W, H, p, sc) {
  const m = W * 0.76 - W / 2, mu = r => or(...[-1, 1].map(s => F.disk(m, s * H / 2, r))), S = sub(F.rectC(0, 0, W, H, 1.6), mu(2.6)); let R = F.blank(), Z1 = F.rect(-W / 2 + 4.4, -H / 2 + 4.4, m - 3, H / 2 - 4.4); const D = erode(F, S, 1.2);
  if (p.filo) R = sub(ring(F, D, 0.9), F.rect(m - 1.4, -H, m + 1.4, H)); R = or(R, and(D, F.draw(c => { for (let y = -H / 2 + 4.6; y < H / 2 - 4; y += 3) c.fillRect(m - 0.45, y, 0.9, 1.7); })));
  const cx = (m + W / 2 - 1.2) / 2, t = Math.min((W / 2 - m) * 0.62, H * 0.42), rot = F.draw(c => { c.translate(cx, t / 2); mesaCorazon(c, t); }); R = or(R, rot); const pone = (q, x0, y0, x1, y1, f, li) => { if (!String(q || '').trim()) return; const k = regChica(sc, regTexto(F, F.rect(x0, y0, x1, y1), q, f, { tam: p.tamTexto, lineas: li })); if (k) R = or(R, k); };
  const x0 = -W / 2 + 4.2, x1 = m - 2.6, hay = [p.para2, p.de].some(q => String(q || '').trim()), a = -H / 2 + 4.2, b = H / 2 - 4.2, h = b - a, y2 = String(p.pequeno || '').trim() ? b - h * 0.2 : b, y1 = hay ? y2 - h * 0.17 : y2; pone(p.titulo, x0, a, x1, y1 - 1.2, p.fuente, 2); if (hay) pone([p.para2 && 'Para ' + String(p.para2).trim(), p.de && 'De ' + String(p.de).trim()].filter(Boolean).join('  ·  '), x0, y1, x1, y2 - 1, 'montserrat', 1); pone(p.pequeno && '♥ '.repeat(0) + String(p.pequeno).toUpperCase(), x0, y2, x1, b, 'montserrat', 1);
  return { S, R };
}
/* pase dentro de un estuche con bisagra */
function gRegPase(p) {
  mesaCSG(); const W = p.ancho, H = Math.round(W * 0.63), sc = regSaco(), F = regMarco(W + 6, H + 6), BW = W - 9, BH = H - 9.6, e = 1.2, y = p.estuche ? 0.4 : 0; if (p.estuche) { const S = F.rectC(0, 0, W, H, 4), h = 3, bol = or(F.rectC(0, 0.4, BW + 0.8, BH + 0.8, 1), and(F.disk(0, -BH / 2, 8), erode(F, S, 2.4))); regCofre(sc, { ...p, dentro: p.dentroE }, F, S, { h, w: 2, s: 1.2, r: 2.4, grupos: [[-W * 0.42, W * 0.42, 9]], prof: 2.4, hueco: bol, pest: 1.3, desde: 0.9, tira: F.rect(-W * 0.2, -H, W * 0.2, H), dibujoDentro: String(p.dentroE || '').trim() ? null : regSim(F, 0, H * 0.21, H * 0.42) }); }
  const { S, R } = regBillete(F, BW, BH, p, sc), C = regCol(p); sc.pon('Pase', true, mesaObj('Pase', [regCap(p, 'Pase', K.maskSolid(F, S, 0, e), 2), regRel(p, 'Pase: relieve', F, and(R, S), e, e + 0.6, 1)], [MESA_RECTO, [0, -y, p.estuche ? 1.25 : 0]]));
  return regFin(sc, p, W, H, (p.estuche ? `El estuche cerrado mide ${amoMm(W)} × ${amoMm(H)} × 6 mm y sale de una pieza, con la bisagra ya puesta. ` : '') + `El pase mide ${amoMm(BW)} × ${amoMm(BH)} mm.`);
}
/* una tarjeta por nombre, con un corazón que se saca */
function gRegClase(p) {
  mesaCSG(); const { v, sobran } = amoLineas(p.nombres, 40), W = p.ancho, H = W * 1.5, e = p.grosor, sc = regSaco(); if (!v.length) throw new Error('Escribe al menos un nombre, uno por línea.'); if (sobran) sc.av.push(`Van los 40 primeros; sobran ${sobran}.`);
  const F = regMarco(W + 6, H + 6), rm = 1.1, S = p.sello ? sub(F.rectC(0, 0, W, H, 0.4), F.draw(c => { const pu = (n, f) => { for (let i = 0; i < n; i++) { const [x, y] = f((i + 0.5) / n); c.beginPath(); c.arc(x, y, rm, 0, 7); c.fill(); } }, nx = Math.round(W / 3.6), ny = Math.round(H / 3.6); for (const s of [-1, 1]) { pu(nx, t => [-W / 2 + t * W, s * H / 2]); pu(ny, t => [s * W / 2, -H / 2 + t * H]); } })) : F.rectC(0, 0, W, H, 4);
  const cw = W * 0.6, otro = !!p.simbolo && p.simbolo !== 'corazon' || (+p.tamSim || 100) !== 100 || !!+p.giroSim, yc = otro ? -Math.round(H * 0.07 * F.res) / F.res : -H * 0.07, fig0 = otro ? regSimPieza(F, cw, cw * 0.92, p) : null, fig = A => fig0 || regCor(A, cw, cw * 0.92, 1.6), nomP = otro && p.simbolo !== 'corazon' ? 'Símbolo' : 'Corazón', C = shift(F, fig(F), 0, yc), b = bbox(F, C), hue = dilate(F, C, p.holgura), filo = p.filo ? ring(F, F.rectC(0, 0, W - 5.4, H - 5.4, 1.4), 0.9) : F.blank(), m = 4.6, cc = Math.max(1, Math.round(Math.sqrt(v.length * 1.2))), G = otro ? regMarco(W + 6, H + 6) : regMarco(cw + 6, cw + 6), CG = fig(G), bg = bbox(G, CG), sitioAg = () => { const E = K.edt(G, K.inv(G, CG)), x0 = -cw * 0.27, y0 = bg.y0 + cw * 0.22; let m = 1e9, q = null; for (let i = 0; i < E.length; i++) if (Math.sqrt(E[i]) / G.res >= 3.6) { const x = (i % G.w + 0.5 - G.w / 2) / G.res, y = (Math.floor(i / G.w) + 0.5 - G.h / 2) / G.res, d = Math.hypot(x - x0, (y - y0) * 1.5) + Math.max(0, y) * 2; if (d < m) { m = d; q = [x, y]; } } return q; }, pa = otro ? sitioAg() : [-cw * 0.27, bg.y0 + cw * 0.22], ag = p.anilla && pa ? G.disk(pa[0], pa[1], 2) : G.blank();
  const pon = (R, q, y0, y1, f, li) => { if (!String(q || '').trim()) return R; const k = regChica(sc, regTexto(F, F.rect(-W / 2 + m, y0, W / 2 - m, y1), q, f, { tam: p.tamTexto, lineas: li, max: 14 })); return k ? or(R, k) : R; }, yb = b.y0 + b.bh, bajo = H / 2 - m, hd = String(p.de || '').trim() ? 4.6 : 0;
  v.forEach((n, i) => { const id = ' ' + (i + 1), pos = [(i % cc - (cc - 1) / 2) * (W + 6), -Math.floor(i / cc) * (H + 6), 0]; let R = pon(filo, n, -H / 2 + m, b.y0 - 1.2, p.fuente, 1); R = pon(R, p.mensaje, yb + (p.saca ? -b.bh * 0.12 : 1), bajo - hd - 0.8, p.fuente, 2); if (hd) R = pon(R, ('De ' + String(p.de).trim()).toUpperCase(), bajo - hd, bajo, 'montserrat', 1); if (!p.saca) R = or(R, C); const Sx = p.saca ? sub(S, hue) : S; let L = null; if (p.letra) { const l0 = [...n][0].toUpperCase(); L = regTexto(p.saca ? G : F, sub(erode(p.saca ? G : F, p.saca ? CG : C, 3), p.saca ? dilate(G, ag, 1) : F.blank()), l0, p.fuente, { lineas: 1, max: cw * 0.5 }); if (!p.saca && L) R = sub(R, L); } if (otro && p.saca && !L) { const b0 = bbox(G, CG), t = Math.min(b0.bw, b0.bh) - 5, z = and(sub(regSim(G, 0, t / 2, t, { ...p, tamSim: 100 }), dilate(G, ag, 1)), erode(G, CG, 1)); if (K.count(z)) L = z; }
    if (p.saca) R = sub(R, dilate(F, hue, 0.8)); sc.pon('Tarjetas', true, mesaObj('Tarjeta' + id, [regCap(p, 'Tarjeta' + id, K.maskSolid(F, Sx, 0, e), 1), regRel(p, 'Tarjeta' + id + ': relieve', F, and(R, erode(F, Sx, 0.3)), e, e + 0.6, 2)], [MESA_RECTO, pos]));
    if (p.saca) { const cp = [regCap(p, nomP + id, regCuerpo(G, sub(CG, ag), e + 1, 0.4), 2)]; if (L) cp.push(regRel(p, nomP + id + ': letra', G, L, e + 1, e + 1.6, 1)); sc.pon(nomP === 'Símbolo' ? 'Símbolos' : 'Corazones', !!L, mesaObj(nomP + id, cp, [MESA_RECTO, [pos[0], pos[1] - yc, 0]])); } });
  return regFin(sc, p, cc * (W + 6), Math.ceil(v.length / cc) * (H + 6), `${v.length} tarjeta${v.length > 1 ? 's' : ''} de ${amoMm(W)} × ${amoMm(H)} mm.` + (p.saca ? ` Cada ${nomP.toLowerCase()} entra a presión en su tarjeta y se saca para quedárselo.` : ''));
}
/* abrazo de bolsillo: un corazón gordito en su tarjeta */
function gRegAbrazo(p) {
  mesaCSG(); const cw = p.ancho, sc = regSaco(), al = p.alto, G = regMarco(cw + 8, cw + 8), M = p.formaH === 'circulo' ? G.disk(0, 0, cw * 0.46) : p.formaH === 'nube' ? (() => { const n = G.shape('nube', 0, 0, cw, cw * 0.72), b = bbox(G, n); return shift(G, n, -b.cx, -b.cy); })() : regCor(G, cw, cw * 0.92, 3), b = bbox(G, M), rr = Math.min(4, al * 0.45), W = cw * 1.5, H = cw * 2.05, e = 3, yh = -H * 0.09, C = regCol(p);
  let cu = regCuerpo(G, M, al, rr); if (String(p.detras || '').trim()) { const E = erode(G, M, 4), Ev = G.blank(); for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) Ev[j * G.w + i] = E[j * G.w + G.w - 1 - i]; const t = regTexto(G, Ev, p.detras, p.fuente, { espejo: true, max: 9 }); if (t) cu = K.subtract(cu, K.maskSolid(G, t, -1, 0.6)); else sc.av.push('Lo de detrás no cabe: acórtalo.'); }
  const cap = [regCap(p, 'Abrazo', cu, 1)], t = String(p.nombre || '').trim() ? regChica(sc, regTexto(G, erode(G, M, rr + 0.8), p.nombre, p.fuente, { tam: p.tamTexto, lineas: 2 })) : null; if (t) cap.push(regRel(p, 'Abrazo: relieve', G, t, al, al + 0.8, 2)); sc.pon('Abrazo', !!t, mesaObj('Abrazo', cap, [MESA_RECTO, p.tarjeta ? [0, -yh, 0] : [0, 0, 0]]));
  if (p.tarjeta) { const F = regMarco(W + 4, H + 4), S = F.rectC(0, 0, W, H, 5), MF = p.formaH === 'circulo' ? F.disk(0, yh, cw * 0.46) : p.formaH === 'nube' ? (() => { const n = F.shape('nube', 0, 0, cw, cw * 0.72), q = bbox(F, n); return shift(F, n, -q.cx, yh - q.cy); })() : shift(F, regCor(F, cw, cw * 0.92, 3), 0, yh), hue = dilate(F, MF, p.holgura), q = bbox(F, MF), m = 5.4; let R = p.filo ? ring(F, F.rectC(0, 0, W - 5, H - 5, 3), 1) : F.blank();
    R = or(R, F.draw(c => { c.lineWidth = 1.1; c.lineCap = 'round'; for (const s of [-1, 1]) for (const [d, a] of [[2.6, 0.32], [5, 0.24]]) { c.beginPath(); const rx = q.bw / 2 + d; for (let k = -10; k <= 10; k++) { const g = k / 10 * a * 1.4, x = s * rx * Math.cos(g), y = yh - q.bh * 0.12 + rx * Math.sin(g); k > -10 ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } })); R = sub(R, F.draw(c => { }));
    const pon = (x, y0, y1, li) => { if (!String(x || '').trim()) return; const k = regChica(sc, regTexto(F, F.rect(-W / 2 + m, y0, W / 2 - m, y1), x, p.fuente, { tam: p.tamTexto, lineas: li })); if (k) R = or(R, k); }; pon(p.titulo, -H / 2 + m, q.y0 - 1.6, 2); pon(p.mensaje, q.y0 + q.bh + 1.6, H / 2 - m, 3); const Sx = sub(S, hue); R = and(sub(R, dilate(F, hue, 0.6)), S); sc.pon('Tarjeta', true, mesaObj('Tarjeta', [regCap(p, 'Tarjeta', regCuerpo(F, Sx, e, 0.4), 2), regRel(p, 'Tarjeta: relieve', F, and(R, erode(F, Sx, 0.5)), e, e + 0.8, 1)], amoTumbada)); }
  return regFin(sc, p, W, H, (p.tarjeta ? `La tarjeta mide ${amoMm(W)} × ${amoMm(H)} mm y el abrazo entra a presión.` : `Mide ${amoMm(b.bw)} × ${amoMm(b.bh)} × ${amoMm(al)} mm.`) + ' Si lo quieres blandito, imprime el abrazo en TPU con poco relleno.');
}
/* cartelito plegable, como los de «suelo mojado» */
function gRegCartel(p) {
  mesaCSG(); const W = p.ancho, H = p.alto, t = 2.4, r = 2.2, za = r, d = regD(r), L = H - 1, sc = regSaco(), F = regMarco(W + 4, L + 4), b = regBisagra(-W / 2 + 1, W / 2 - 1, W > 60 ? 7 : 5, 0, za, { r, prof: 3 }), lp = L - d, a = 17, pat = W * 0.2, hp = Math.max(6, H * 0.12), top = -lp / 2, bot = lp / 2;
  const S = sub(F.draw(c => { const s = W * 0.06; c.beginPath(); c.moveTo(-W / 2 + s, top); c.lineTo(W / 2 - s, top); c.lineTo(W / 2, bot); c.lineTo(-W / 2, bot); c.closePath(); c.fill(); }), or(F.draw(c => { c.beginPath(); c.moveTo(-W / 2 + pat, bot + 1); c.lineTo(-W / 2 + pat + 2, bot - hp); c.lineTo(W / 2 - pat - 2, bot - hp); c.lineTo(W / 2 - pat, bot + 1); c.closePath(); c.fill(); }), F.rectC(0, top + 5.2, W * 0.42, 4, 2)));
  const y0 = top + 9, D = erode(F, S, 1.4), dib = txt => { let R = p.filo ? and(ring(F, and(D, F.rect(-W, y0 - 0.2, W, F.H)), 1), S) : F.blank(); const ls = String(txt || '').split('\n').map(q => q.trim()).filter(Boolean); let y = y0 + 1.8; const den = erode(F, S, 3.6), caja = (u, v) => and(den, F.rect(-W, u, W, v)); if (p.estilo === 'cabecera' && ls.length) { const h = lp * 0.17, banda = and(D, F.rect(-W, y0, W, y0 + h)), q = regChica(sc, regTexto(F, and(erode(F, S, 3), F.rect(-W, y0 + 1, W, y0 + h - 1)), ls.shift(), p.fuente, { tam: p.tamTexto, lineas: 1 })); R = or(R, q ? sub(banda, q) : banda); y = y0 + h + 1.6; } if (p.estilo === 'rayas') { const h = lp * 0.12, z = F.draw(c => { for (let x = -W; x < W; x += 6) { c.beginPath(); c.moveTo(x, y0 + h); c.lineTo(x + 3, y0 + h); c.lineTo(x + 3 + h, y0); c.lineTo(x + h, y0); c.closePath(); c.fill(); } }); R = or(R, and(and(D, F.rect(-W, y0, W, y0 + h)), z), and(D, F.rect(-W, y0 + h - 0.1, W, y0 + h + 0.8))); y = y0 + h + 2; }
    if (p.corazoncito) { const c0 = W * 0.17; R = or(R, regSim(F, 0, y + c0 + 0.6, c0)); y += c0 + 2.2; } if (ls.length) { const q = regChica(sc, regTexto(F, caja(y, bot - hp - 1.8), ls.join('\n'), p.fuente, { tam: p.tamTexto, lineas: 3 })); if (q) R = or(R, q); } return and(R, erode(F, S, 0.4)); };
  /* las letras van contra la cama y se dobla hacia arriba: así las dos hojas cierran sin tropezar. Delante es la hoja de +Y */
  const yc = d + lp / 2, vuelta = regVoltea, lado = m => { const O = F.blank(); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) O[j * F.w + i] = m[j * F.w + F.w - 1 - i]; return O; }, mv = (s, dy) => K.keep(s.translate([0, dy, 0])), color = p.letras !== 'grabadas', eL = color ? 0.8 : 0.6;
  const hoja = (S1, R1, y, bis, n) => { let s = K.union([mv(K.maskSolid(F, S1, 0, t), y), bis]), l = null; if (K.count(R1)) { s = K.subtract(s, mv(K.maskSolid(F, R1, -1, eL), y)); if (color) { l = regRel(p, 'Letras de ' + n.toLowerCase(), F, R1, 0, eL, 2); K.translateMesh(l.mesh, 0, y); } } return [regCap(p, n, s, 1), l].filter(Boolean); };
  const an = a * Math.PI / 180, sn = Math.sin(an), cs = Math.cos(an), sub0 = L * cs + (t - za) * sn - za, al = ([R, q]) => [R, [q[0], q[1], q[2] + sub0]], pon = (ls, g) => ls.map(l => ({ ...l, monta: al(regGira(0, za, g)) }));
  sc.pon('Cartel', color, mesaObj('Cartel', [...pon(hoja(vuelta(F, S), vuelta(F, dib(p.texto)), yc, b.b, 'Delante'), -(90 + a)), ...pon(hoja(S, lado(dib(String(p.detras || '').trim() ? p.detras : p.texto)), -yc, b.a, 'Detrás'), 90 + a)], amoTumbada));
  /* tope: una barrita que se encaja por debajo en el arco de las dos patas y no deja que se abra */
  const punto = (u, z) => [u * sn - (z - za) * cs, sub0 + za - u * cs - (z - za) * sn], uA = L - hp, P = [punto(uA + 0.1, t + 0.1), punto(uA + 0.1, -0.1), punto(uA - 14, -0.1), punto(uA - 14, t + 0.1)], zA = Math.min(P[0][1], P[1][1]), yi = P[0][0], yo = P[1][0], T = regMarco(2 * yo + 16, 30), Y = z => -(z - zA);
  const perfil = T.draw(k => { k.fillRect(-yo - 2.4, Y(zA), 2 * yo + 4.8, 3); for (const s of [-1, 1]) { k.beginPath(); k.moveTo(s * (yi - 2.6), Y(zA) + 0.5); k.lineTo(s * (yo + 2.4), Y(zA) + 0.5); k.lineTo(s * (yo + 1.4), Y(zA + 4.6)); k.lineTo(s * (yi - 3), Y(zA + 4.6)); k.closePath(); k.fill(); } }), patas = T.draw(k => { for (const s of [-1, 1]) { k.beginPath(); P.forEach(([y, z], j) => k[j ? 'lineTo' : 'moveTo'](s * y, Y(z))); k.closePath(); k.fill(); } });
  sc.pon('Tope', false, mesaObj('Tope', [regCap(p, 'Tope', K.maskSolid(T, sub(perfil, patas), 0, 6), 1)], [[[0, 1, 0], [0, 0, 1], [1, 0, 0]], [-3, 0, zA]]));
  return regFin(sc, p, W, H, `De pie mide ${amoMm(W)} de ancho y ${amoMm(sub0 + za + r)} mm de alto. Sale plano y de una pieza, con la bisagra puesta: dóblalo dejando las letras por fuera y encaja el tope por debajo, en el arco de las patas, para que no se abra.`);
}
/* platito para los anillos */
function gRegPlatito(p) {
  mesaCSG(); const W = p.ancho, sc = regSaco(), F = regMarco(W + 4, W + 4), ro = 3.4 * W / 100, w = 2.4, S0 = regForma(F, p.formaC, W - 2 * ro, (W - 2 * ro) * 0.9), O = p.borde === 'ondas' ? regFeston(F, S0, ro, ro * 1.95) : p.borde === 'canal' ? regFeston(F, S0, Math.min(1.5, ro * 0.6), Math.min(1.5, ro * 0.6) * 2.5) : S0, I = p.borde === 'ondas' ? regFeston(F, erode(F, S0, w), ro, ro * 1.95) : erode(F, S0, w), In = and(I, erode(F, O, w)), A = p.alto, zc = p.filo ? A - 2 : A, s = 2;
  const pared = sub(O, In), cap = []; let base = K.union([regBloque(F, O, zc, 0.6)]); base = K.subtract(base, K.maskSolid(F, In, s, A + 1)); cap.push(regCap(p, 'Plato', base, 2)); if (p.filo) cap.push(regRel(p, 'Borde', F, pared, zc, A, 1));
  const Z = erode(F, In, 3), b = bbox(F, Z), h = b.bh, f = String(p.frase || '').trim(), a = [p.nombre1, p.nombre2].map(q => String(q || '').trim()); let R = F.blank(), yT = b.y0 + h * 0.06; const yB = b.y0 + h * (f ? 0.52 : 0.62), t = W * 0.12, cy = (yT + yB) / 2 + h * 0.04;
  if (a[0] && a[1]) { R = regSim(F, 0, cy + t / 2, t); a.forEach((q, i) => { const x = i ? [t * 0.8, W] : [-W, -t * 0.8], k = regChica(sc, regTexto(F, and(Z, F.rect(x[0], yT, x[1], yB)), q, p.fuente, { tam: p.tamTexto, lineas: 1 })); if (k) R = or(R, k); }); } else if (a[0] || a[1]) { const k = regChica(sc, regTexto(F, and(Z, F.rect(-W, yT, W, yB)), a[0] || a[1], p.fuente, { tam: p.tamTexto, lineas: 2 })); if (k) R = k; }
  if (f) { const k = regChica(sc, regTexto(F, and(Z, F.rect(-W, yB + 1.5, W, yB + h * 0.24)), f, 'montserrat', { lineas: 1 })); if (k) R = or(R, k); } if (K.count(R)) cap.push(regRel(p, 'Letras', F, R, s, s + 0.8, 1));
  sc.pon('Platito', true, mesaObj('Platito', cap, amoTumbada)); const o = bbox(F, O); return regFin(sc, p, o.bw, o.bh, `Mide ${amoMm(o.bw)} × ${amoMm(o.bh)} × ${amoMm(A)} mm. Lleva dos colores en las mismas capas: hace falta AMS.`);
}

/* ---------- Recuerdos de pareja ----------
   Piezas de pie: un dibujo plano que se imprime tumbado y entra con una pestaña en la ranura de su peana. Cada diseño se dibuja en una rejilla de «alto» unidades
   (y hacia abajo, centro en 0) y devuelve: S el contorno, A lo que va del Color 2 y B lo que va del Color 3. Los dibujos son nuestros. */
Object.assign(REG_PAL, { oroRojo: ['Rojo, crema y oro', 'B3283C FFF4E4 D9A441'], noche: ['Noche y oro', '24305C D9B04A FFFFFF'], madera: ['Madera', '7A4B2E EBD3AE C81E3A'], piedra: ['Piedra y rojo', 'ECE8E1 C81E3A 2A2B30'], neon: ['Negro y neón', '1F2024 F0368C F9CDD5'], salvia: ['Salvia y rojo', '9DB39A C81E3A FFF4E4'], carrete: ['Negro, crema y rojo', '2A2427 F1E9DC C81E3A'], casita: ['Blanco, rojo y salvia', 'F1ECE4 C81E3A 9DB39A'], tele: ['Rojo, crema y madera', 'C81E3A F1E9DC 7A4B2E'], crema2: ['Rojo y crema', 'B3283C F4EADB 2A2427'], rosal: ['Crema, rojo y hoja', 'FFF4E4 B3283C 9DB39A'], carta: ['Crema, lacre y tinta', 'F4EADB B3283C 2A2427'], tallado: ['Rosa, rojo y negro', 'F9D9DA C81E3A 2A2427'], hogar: ['Crema, rojo y azul', 'F4EADB C81E3A 2B3558'], diario: ['Día y noche', '8FB3CC 2B3558 F4EADB D9A441 C81E3A'], alba: ['Rosa y morado', 'F3B6A6 4A3563 FFF4E4 F5C52B 7A2B4E'], escul: ['Rojo, crema y negro', 'B3283C F4EADB 2A2427 EFC4C4 D4717F'], esculA: ['Azules', '2B3558 F4F1EA 2A2427 A9D3EC 5B86B8'], esculV: ['Verdes y madera', '2F6B57 F4EADB 5B3A24 BFE0CF 6FA58D'], esculO: ['Oro y negro', 'D9B04A FFFFFF 1F2024 F3E0A8 E5C878'], arbol: ['Árbol en verano', '8E9F7C F4EADB 6B452C C81E3A B9C6A6'], otono: ['Árbol en otoño', 'D98A3D F4EADB 5B3A24 B3283C EBC07E'] });
/* une los trozos sueltos con un puente por donde están más cerca */
function recUne(F, M, g = 1.8) {
  for (let v = 0; v < 30; v++) { const cs = components(F, M, 0.4).sort((a, b) => K.count(a) - K.count(b)); if (cs.length < 2) return cs[0] || M; const a = cs[0], R = or(...cs.slice(1)), E = K.edt(F, R); let mi = Infinity, q = 0; for (let i = 0; i < a.length; i++) if (a[i] && E[i] < mi) { mi = E[i]; q = i; } const x = q % F.w, y = Math.floor(q / F.w), r = Math.ceil(Math.sqrt(mi)) + 1; let bd = Infinity, bx = x, by = y; for (let j = Math.max(0, y - r); j <= Math.min(F.h - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(F.w - 1, x + r); i++) if (R[j * F.w + i]) { const d = (i - x) ** 2 + (j - y) ** 2; if (d < bd) { bd = d; bx = i; by = j; } }
    const X = i => (i + 0.5 - F.w / 2) / F.res, Y = j => (j + 0.5 - F.h / 2) / F.res, ux = bx - x, uy = by - y, n = Math.hypot(ux, uy) || 1, e = g * F.res * 0.6; M = or(...cs, F.draw(c => { c.lineWidth = g; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(x - ux / n * e), Y(y - uy / n * e)); c.lineTo(X(bx + ux / n * e), Y(by + uy / n * e)); c.stroke(); })); } return M;
}
const recFecha = s => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '').trim()); if (!m) throw new Error('Elige una fecha completa: día, mes y año.'); return { a: +m[1], m: +m[2], d: +m[3], t: `${m[3].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[1]}` }; };
/* la fecha escrita como se pida */
const REC_FEC = { punto: '14.02.2027', barra: '14/02/2027', larga: '14 de febrero de 2027', euskera: '2027ko otsailaren 14a', ingles: 'February 14, 2027', iso: '2027-02-14', romana: 'XIV · II · MMXXVII' };
const recFt = p => { const f = recFecha(p.fecha), d2 = n => String(n).padStart(2, '0'), mes = k => AMO_MES[k][1].split(' ')[f.m - 1]; if (f.m < 1 || f.m > 12) throw new Error('Esa fecha no existe.'); const q = { barra: () => `${d2(f.d)}/${d2(f.m)}/${f.a}`, larga: () => `${f.d} de ${mes('es')} de ${f.a}`, euskera: () => { const y = f.a % 100; return `${f.a}${y !== 11 && (y % 10 === 1 || y % 10 === 5) || y % 20 === 10 || f.a % 1000 === 100 ? 'eko' : 'ko'} ${mes('eu')}ren ${f.d}${f.d === 11 ? '' : 'a'}`; }, ingles: () => { const m = mes('en'); return `${m[0].toUpperCase() + m.slice(1)} ${f.d}, ${f.a}`; }, iso: () => `${f.a}-${d2(f.m)}-${d2(f.d)}`, romana: () => [f.d, f.m, f.a].map(recRoma).join(' · ') }[p.fechaF]; return q ? q() : f.t; };
const recRoma = n => { let s = ''; for (const [v, t] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += t; n -= v; } return s; };
/* ---- peanas ---- la pieza entra siempre en una ranura a 2 mm del suelo, sea cual sea la forma */
const REC_PEA = { auto: 'Automática', redondeada: 'Redondeada', bloque: 'Bloque recto', zocalo: 'Dos escalones', oval: 'Ovalada', redonda: 'Redonda', corazon: 'Corazón', escalon: 'Corazón de dos escalones', pies: 'Dos pies' };
/* medio ancho del corazón, seguido desde el centro, a cada altura (de −0,5 a 0,5 del alto) */
let recCorMed = null; const recCorAncho = y => { if (!recCorMed) { const F = frame(130, 104, { margin: 0, res: 3, maxPx: 400, pleno: true }), M = recCorEn(F, 0, 0, 100), c = Math.round(F.w / 2); recCorMed = Array.from({ length: 101 }, (_, i) => { const j = Math.round((i - 50) * F.res + F.h / 2); let n = 0; while (c + n < F.w && M[j * F.w + c + n]) n++; return n / F.res / 100; }); } return recCorMed[Math.max(0, Math.min(100, Math.round((y + 0.5) * 100)))]; };
/* o: { f, pw: ancho de la ranura, e: grosor, H: alto de la pieza, w: su ancho, ma: dónde cae el peso, foto, wf: ancho de cada pie, pc: color } */
function recPeana(p, sc, o) {
  const { pw, e, H, ma, pc, f } = o, h2 = p.holgura, hb = 8, pies = f === 'pies', cora = f === 'corazon' || f === 'escalon', esc = f === 'zocalo' || f === 'escalon' ? 4.5 : 0, an = p.peanaA === 'ancha', ts = pies ? [] : [p.frase, p.frase2].map((t, i) => [String(t || '').trim(), 'pea' + (i + 1)]), n = ts.filter(q => q[0]).length, lar = Math.max(0, ...ts.map(q => q[0].length));
  const atr = (o.foto ? Math.max(10.5, H * 0.1) : 10.5) + (an ? 3 : 0), del = Math.max([10, 15, 23][n], o.foto ? H * 0.11 : 0) + (an ? 4 : 0), l0 = Math.max(pw + 16, Math.min(o.w, pw * 1.5), n ? (lar > 12 ? 74 : 46) : 0);
  let lw = Math.max(l0, 2 * Math.abs(ma) + 34), ld = e + del + atr + 0.5, y0 = -ld / 2 + atr + e / 2; if (an) lw = Math.max(lw, Math.min(240, lw * 1.2 + 16));   /* la peana llega siempre bajo el centro de peso */
  if (pies) lw = o.wf; else if (f === 'oval' || f === 'redonda') { if (f === 'redonda') { ld = Math.max(ld, Math.min(lw, 110)); y0 = -ld * 0.1; } const yy = Math.max(Math.abs(y0 - e / 2 - h2 - 3), Math.abs(y0 + e / 2 + h2 + 3)) * 2 / ld; lw = Math.max(lw, 2 * Math.max(pw / 2 + h2 + 3.5, Math.abs(ma) + 14) / Math.sqrt(1 - Math.min(0.9, yy) ** 2)); if (f === 'redonda') lw = Math.max(lw, ld); }
  else if (cora) { const xs = Math.max(pw / 2 + h2 + 4, Math.abs(ma) + 12), sale = h => [-0.12, -0.16, -0.08, -0.2, -0.04].find(q => [-e / 2 - h2 - 3, 0, e / 2 + h2 + 3].every(d => recCorAncho(q + d / h) * h >= xs)); let h = n ? 62 : 44; while (h < 236 && sale(h) == null) h += 1; if (an) h = Math.min(236, h * 1.18); ld = h; y0 = (sale(h) ?? -0.12) * h; lw = 2 * h * Math.max(...recCorMed); }
  if (lw + 2 * esc > 245 || ld + 2 * esc > 245) throw new Error(`Con esta forma la peana sale de ${amoMm(Math.max(lw, ld) + 2 * esc)} mm y no cabe en la cama: elige otra o baja el tamaño.`);
  const G = regMarco(lw + 2 * esc + 4, ld + 2 * esc + 4), Q = f === 'oval' || f === 'redonda' || f === 'elipse' ? G.draw(c => { c.beginPath(); c.ellipse(0, 0, lw / 2, ld / 2, 0, 0, 7); c.fill(); }) : cora ? dilate(G, erode(G, recCorEn(G, 0, 0, ld), 2), 2) : G.rectC(0, 0, lw, ld, f === 'bloque' ? 0.6 : f === 'zocalo' ? 2 : pies ? 3 : 5);
  if (n) { recCara(p, G, Q, pc, 'La peana, desde arriba', { lim: () => sub(erode(G, Q, 1.6), G.rect(-pw, y0 - e / 2 - 1.2, pw, y0 + e / 2 + 1.2)) }); }
  const Z = n && and(erode(G, Q, 3.2), G.rect(-G.W, y0 + e / 2 + 2.4, G.W, G.H)), zb = n && bbox(G, Z), zc = n > 1 && zb.y0 + zb.bh * (cora ? 0.4 : 0.56), ct = pc === 1 || pc === 9 ? 2 : 1, T = n ? ts.map(([t, id], i) => recTx(p, sc, G, id, ct, t, n < 2 ? Z : and(Z, i ? G.rect(-G.W, zc + 0.5, G.W, G.H) : G.rect(-G.W, -G.H, G.W, zc - 0.5)))).filter(Boolean) : [];
  return { G, Q, y0, lw, ld, frente: esc ? [[lw / 2 + esc, 4, 8], [lw / 2, 0, 4]] : [[lw / 2, 0, 8]], piezas(px) {
    const cu = r => regCuerpo(G, Q, hb, r), s = esc ? K.union([regCuerpo(G, dilate(G, Q, esc), 4, 0.8), cu(0.8)]) : cu(f === 'bloque' ? 0.4 : 1.4), ra = (a, b) => K.maskSolid(G, G.rect(a, y0 - e / 2 - h2, b, y0 + e / 2 + h2), 2, 99);
    if (pies) return ['Pie izquierdo', 'Pie derecho'].map((n, i) => [n, [regCap(p, n, K.subtract(s, ra(-lw / 2 + 3.5 - h2, lw / 2 - 3.5 + h2)), pc)], px + (i ? 1 : -1) * (pw - lw) / 2]);
    return [['Peana', [regCap(p, 'Peana', K.subtract(s, p.encaje === 'pasante' ? ra(-G.W, G.W) : ra(-pw / 2 - h2, pw / 2 + h2)), pc), ...T.map((t, i) => regRel(p, i ? 'Letras de la peana, 2.ª línea' : 'Letras de la peana', G, t, hb, hb + p.relieve, t.c))], px]]; } };
}
/* textos en caras que no dibuja gRec (peanas, tapas, cartelitos…): recCara apunta la cara y recTx pone cada texto, con lo cambiado a mano.
   Los que se mueven se recortan a lim para que no se salgan de la pieza. */
function recCara(p, F, S, c, nombre, o = {}) { const ca = { F, S, c, nombre, k: o.k || 1, els: recSitios(F, p, o.k || 1), deco: o.deco || [] }; F.lim = o.lim || (() => erode(F, S, 0.8)); if (REC_V.px) REC_V.caras.push(ca); return ca; }
function recTx(p, sc, F, id, c, s, Z, o = {}) { return recTxM(F, id, c, s, q => K.count(Z) ? regChica(sc, regTexto(F, Z, s, q.f || p.fuente, { tam: p.tamTexto, lineas: 1, ...o })) : null, (o.giro || 0) * Math.PI / 180); }
function recTxM(F, id, c, s, fn, g = 0) { let M = F.el(s, q => fn(q) || F.blank(), { id, g }); if (!K.count(M)) return null; const e = F.els[F.els.length - 1]; if (e.mu) { M = and(M, F.lim()); M.x = e.M.x; e.M = M; if (!K.count(M)) return null; } e.c0 = c; M.c = e.c = +e.q.c || c; return M; }
/* reparte los textos entre las capas [máscara, color, nombre] de su pieza: el que se ha movido va por encima y el que ha cambiado de color va aparte */
function recReparte(els, capas, c, S, huecos) {
  const out = capas.filter(q => q && q[0]).map(q => q.slice()), mios = []; for (const e of els) { if (e.pz) continue; if (e.no) { e.pz = 1; mios.push(e); continue; } if (!K.count(e.M)) continue; const n = K.count(e.M) * 0.3, i = out.findIndex(q => K.count(and(e.M, q[0])) > n); if (S ? i < 0 && !huecos || K.count(and(e.M, S)) <= n : false) continue;   /* huecos: también valen los textos calados en un dibujo */ e.pz = 1; mios.push(e); e.c0 = i < 0 ? c : out[i][1]; e.c = +e.q.c || e.c0; if (i < 0 ? e.c !== c : e.c !== e.c0 || e.mu) { for (const q of out) q[0] = sub(q[0], e.M); out.unshift([e.M, e.c, 'texto ' + e.et.slice(0, 20)]); } } return { capas: out, els: mios };
}
/* junta las caras (y la vista de una pieza de gRec, si la hay) en una sola hoja, todo a la misma escala, para el editor */
function recHoja(p, caras, base, col = regCol(p)) {
  const it = caras.map(q => { const b = bbox(q.F, q.S); return { ...q, x0: b.x0 - 1.5, y0: b.y0 - 1.5, w: b.bw + 3, h: b.bh + 3 }; }); if (!it.length && !base) throw new Error('Aquí no hay ningún texto que colocar.'); if (base && !it.length) return { ...base, F0: base.F, uno: !!p.uno };
  if (base) it.unshift({ ...base, x0: -base.F.W / 2, y0: -base.F.H / 2, w: base.F.W, h: base.F.H, principal: true });
  const gap = Math.max(...it.map(q => Math.max(q.w, q.h))) * 0.05, rot = gap * 1.5, monta = n => { let y = 0, W = 0; const L = []; for (let i = 0; i < it.length; i += n) { const f = it.slice(i, i + n), w = f.reduce((s, q) => s + q.w, 0) + gap * (f.length - 1), h = Math.max(...f.map(q => q.h)); let x = -w / 2; for (const q of f) { L.push([x, y + (h - q.h) / 2]); x += q.w + gap; } W = Math.max(W, w); y += h + rot + gap * 0.4; } return { W: W + 2 * gap, H: y + gap, L }; };
  const g = base ? monta(1) : (it.length > 8 ? [2, 3, 4, 5] : [1, 2, 3]).filter(n => n <= it.length).map(monta).sort((a, b) => Math.abs(Math.log(a.W / a.H / 1.35)) - Math.abs(Math.log(b.W / b.H / 1.35)))[0], res = REC_V.px / Math.max(g.W, g.H), F = { w: Math.ceil(g.W * res), h: Math.ceil(g.H * res), res }; F.W = F.w / res; F.H = F.h / res; const v = { F, F0: base ? base.F : F, k: base ? base.k : 1, w: base ? base.w : g.W, h: base ? base.h : g.H, S: new Uint8Array(F.w * F.h), cuer: [], pinta: [], els: [], fotos: [], pies: [], rotulos: [], col, lin: base && base.lin, soloMover: !base, uno: !!p.uno, sinBase: !!p.sinBase };
  it.forEach((q, i) => { const [X, Y] = g.L[i], ox = X - q.x0, oy = Y + gap - g.H / 2 - q.y0, A = q.F, pega = M => { const R = new Uint8Array(F.w * F.h), a = Math.max(0, Math.floor((X + F.W / 2) * res)), b = Math.min(F.w, Math.ceil((X + q.w + F.W / 2) * res)), c = Math.max(0, Math.floor((oy + q.y0 + F.H / 2) * res)), d = Math.min(F.h, Math.ceil((oy + q.y0 + q.h + F.H / 2) * res)); for (let j = c; j < d; j++) { const t = Math.floor((((j + 0.5) / res - F.H / 2) - oy + A.H / 2) * A.res); if (t < 0 || t >= A.h) continue; for (let l = a; l < b; l++) { const s = Math.floor((((l + 0.5) / res - F.W / 2) - ox + A.W / 2) * A.res); if (s >= 0 && s < A.w && M[t * A.w + s]) R[j * F.w + l] = 1; } } return R; };
    const S = pega(q.S); v.S = or(v.S, S); const lim = [ox + q.x0, ox + q.x0 + q.w, oy + q.y0, oy + q.y0 + q.h]; if (q.principal) { for (const c of q.cuer) v.cuer.push({ ...c, m: pega(c.m) }); for (const c of q.pinta) v.pinta.push({ ...c, m: pega(c.m) }); v.fotos.push(...q.fotos.map(pega)); for (const [a, b, y, h, c] of q.pies) v.pies.push([a + ox, b + ox, y + oy, h, c]); } else { v.cuer.push({ c: q.c === 9 ? 1 : q.c, m: S }); for (const [m, c] of q.deco) if (m) v.pinta.push({ c, m: pega(m) }); for (const e of q.els) if (!e.no && !e.pintado && K.count(e.M)) v.pinta.push({ c: e.c, m: pega(and(e.M, q.S)) }); v.rotulos.push([ox + q.x0 + q.w / 2, oy + q.y0 + q.h + rot * 0.62, q.nombre]); }
    for (const e of q.els) v.els.push(e.no ? { ...e } : { ...e, k: q.k, lim, x: e.x + ox, y: e.y + oy, ...(e.tipo === 'lin' ? { x2: e.x2 + ox, y2: e.y2 + oy, xm: e.xm + ox, ym: e.ym + oy } : {}), M: e.tipo === 'raya' ? pega(e.M) : null }); });
  v.rot = rot * 0.5; return v;
}
function gRec(p, dis) {
  if (p.uno && p.acabado === 'ras') p = { ...p, acabado: 'grabado' }; const V = REC_V.px; if (!V) mesaCSG(); const lin = p.linea ? p.linea : 0, [w, h] = typeof dis.tam === 'function' ? dis.tam(p) : dis.tam, k = dis.mm ? 1 : p.alto / h, sc = regSaco(), pata = p.donde === 'pata', toca = V || +p.puntas > 0 || Object.values(p.sitio || {}).some(q => Array.isArray(q) ? q.length : 1), ex = lin && toca ? 26 * k : 0, F = frame(w * k + 8 + 2 * ex, h * k + 24 + 2 * ex * 0.6, V ? { margin: 2, res: 99, maxPx: V } : { margin: 2, res: Math.min(9, 1150 / Math.max(w * k, h * k)), maxPx: 1300 }), H = h * k, e = pata ? Math.max(4.2, p.grosor) : p.grosor, C = regCol(p);
  const u = { F, k, w, h, p, nada: F.blank(), r: (a, b, c, d, r = 0) => F.rect(a * k, b * k, c * k, d * k, r * k), rc: (x, y, a, b, r = 0) => F.rectC(x * k, y * k, a * k, b * k, r * k), d: (x, y, r) => F.disk(x * k, y * k, r * k), dr: f => F.draw(c => { c.scale(k, k); f(c); }), gordo: (m, a) => dilate(F, m, a * k), flaco: (m, a) => erode(F, m, a * k), aro: (m, a, g) => ring(F, a ? erode(F, m, a * k) : m, g * k), cor: (x, y, t) => F.draw(c => { c.translate(x * k, (y + t / 2) * k); mesaCorazon(c, t * k); }),
    t: (Z, s, o = {}) => F.el(o.fijo ? '' : s, q => K.count(Z) ? regChica(sc, regTexto(F, Z, s, q.f || o.f || p.fuente, { tam: p.tamTexto, lineas: o.l || 1, lh: o.lh, giro: o.giro, max: o.max && o.max * k })) || F.blank() : F.blank(), { g: (o.giro || 0) * Math.PI / 180, id: o.id }),
    filas: (Z, ls, o = {}) => { const b = bbox(F, Z), n = ls.length || 1, a = b.bh / n; return or(F.blank(), ...ls.map((s, i) => u.t(and(Z, F.rect(-F.W, b.y0 + a * i + (o.sep || 0.6) * k, F.W, b.y0 + a * (i + 1) - (o.sep || 0.6) * k)), s, o))); }, av: s => sc.av.push(s) };
  const els = recSitios(F, p, k), q = dis.dib(p, u); recMas(F, p, k, lin / k); let S = q.S, A = q.A, B = q.B;
  /* lo cambiado o añadido a mano lleva su color y su acabado; lo demás va como en el dibujo */
  const fin0 = p.acabado === 'ras' || p.acabado === 'grabado' ? p.acabado : 'relieve', suyos = []; for (const e of els) { if (e.no || !K.count(e.M)) continue; const n = K.count(e.M) * 0.3, enB = B && K.count(and(e.M, B)) > n, enA = !enB && A && K.count(and(e.M, A)) > n, m = e.mas != null; e.rel = !lin && (m || enA || enB); e.c0 = e.rel ? (enB ? 3 : enA ? 2 : e.tipo === 'txt' && B ? 3 : 2) : 1; e.c = p.uno ? e.c0 : Math.min(regCol(p).length, +e.q.c || e.c0); e.fin = e.rel ? e.q.fin || fin0 : null; if (p.uno && e.fin === 'ras') e.fin = 'grabado'; if (!e.rel) S = or(S, e.M); if (m && e.rel || e.c !== e.c0 || e.fin && e.fin !== fin0) { suyos.push(e); if (A) A = sub(A, e.M); if (B) B = sub(B, e.M); } }
  const pea = !dis.sinPeana && p.donde !== 'pared' && !pata, hp = 6, pw0 = Math.max(16, (q.pie || w * 0.5) * k), px = (q.px || 0) * k, aj = dis.mm ? 0.15 : 0; const pf = pea && REC_PEA[p.peanaF] ? p.peanaF : 'auto';
  const pw = pf === 'corazon' || pf === 'escalon' ? Math.min(pw0, 92) : pf === 'redonda' ? Math.min(pw0, 120) : pf === 'pies' ? Math.max(pw0, 48) : pw0,   /* con dos pies, un dibujo estrecho alarga su línea de apoyo */
     wf = Math.min(32, Math.max(15, pw * 0.26)), base0 = F => F.rect(px - pw / 2, H / 2 - (pw > pw0 ? Math.max(3, (q.sube || 3) * k) : (q.sube || 3) * k), px + pw / 2, H / 2 + (pf === 'pies' ? 0 : hp) - aj); if (pea) S = or(and(S, F.rect(-F.W, -F.H, F.W, H / 2 - aj)), base0(F), ...(pf === 'pies' ? [-1, 1].map(s => F.rectC(px + s * (pw - wf) / 2, H / 2 + (hp - 1) / 2 - aj, wf - 7, hp + 1)) : [])); S = recUne(F, S, 2.4); const fo = q.fotos || [], pc = +p.peanaC || 1; if (p.linea) amoCabe(w * k, h * k + hp); if (fo.length) { amoCabe(w - (q.vuela || 0), h + hp, true); S = sub(S, or(...fo.map(f => f.ven))); }
  const cuer = suyos.filter(e => !e.rel).map(e => ({ c: e.c, m: and(e.M, S) })), pinta = [];
  if (ex) { const c = bbox(F, S); amoCabe(c.bw, H / 2 - c.y0 + hp); }
  const E = erode(F, S, Math.max(0.35, p.canto)), corte = pea ? F.rect(-F.W, -F.H, F.W, H / 2 - 0.2) : null, li = m => m && and(corte ? and(m, corte) : m, E), AB = [[A && li(B ? sub(A, B) : A), 2, 'Dibujo'], [li(B), 3, 'Detalles']]; for (const [m, c, n] of AB) if (m && K.count(m)) pinta.push({ m, c, n, fin: fin0 });
  for (const e of suyos) if (e.rel) { const m = li(e.M); if (!K.count(m)) continue; for (const x of pinta) x.m = sub(x.m, m); pinta.push({ m, c: e.c, n: e.et.slice(0, 24) || 'Texto', fin: e.fin }); }
  const pn = pea && recPeana(p, sc, { f: pf !== 'auto' ? pf : q.redonda ? 'elipse' : 'redondeada', pw, wf, e, H, w: w * k, pc, foto: !!fo.length, ma: (() => { let a = 0, n = 0; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (S[j * F.w + i]) { a += i; n++; } return ((a / n) + 0.5 - F.w / 2) / F.res - px; })() });
  if (V) { const de = pf === 'pies' ? [-1, 1].map(s => s * (pw - wf) / 2) : [0]; throw { vista: recHoja(p, REC_V.caras, { F, k, w, h, S, cuer, pinta, els, col: regCol(p), pies: pn ? de.flatMap(d => pn.frente.map(([a, z0, z1]) => [px + d - a, px + d + a, H / 2 + z0, z1 - z0, pc === 9 ? 1 : pc])) : [], fotos: (q.fotos || []).map(f => f.ven), lin: !!lin }) }; }
  /* las letras de otro color en una silueta lo son en todo su grueso */
  let S1 = S; for (const x of cuer) S1 = sub(S1, x.m); const zr = e - p.relieve, hun = pinta.filter(x => x.fin !== 'relieve' && K.count(x.m)); let base = recPatas(regCuerpo(F, S1, e, p.canto), fo, p.holgura, p.donde === 'pared' && q.cuelga); if (hun.length) base = K.subtract(base, K.maskSolid(F, or(...hun.map(x => x.m)), zr, e + 1)); if (pata) base = recPata.hueco(base, H, p.holgura);
  const cap = [regCap(p, 'Pieza', base, 1)]; cuer.forEach((x, i) => { let m = x.m; for (const y of cuer.slice(i + 1)) m = sub(m, y.m); if (K.count(m)) cap.push(regCap(p, 'De color ' + x.c + (i ? ' · ' + (i + 1) : ''), K.maskSolid(F, m, 0, e), x.c)); });
  for (const x of pinta) if (x.fin !== 'grabado' && K.count(x.m)) { const z = x.fin === 'ras' ? zr : e; cap.push(regRel(p, x.n, F, x.m, z, z + p.relieve, x.c)); }
  const ams = cuer.length || pinta.some(x => x.fin === 'ras') || new Set(pinta.filter(x => x.fin === 'relieve' && K.count(x.m)).map(x => x.c)).size > 1, soloGr = !ams && !pinta.some(x => x.fin === 'relieve');
  const hb = 8, bb = bbox(F, S); let mon = [0, e / 2, H / 2 + 2 + hp + 0.05]; sc.pon('Pieza', true, mesaObj('Pieza', cap, pata ? recPata.monta(H) : pea ? [MESA_PIE, mon] : fo.length ? [MESA_PIE, mon = [0, e / 2, H / 2]] : amoTumbada));
  if (pea) for (const [n, cb, x] of pn.piezas(px)) sc.pon('Peana', cb.length > 1, mesaObj(n, cb, [MESA_RECTO, [x, pn.y0, 0]]));
  if (pata) sc.pon('Pata', false, recPata.pieza(p, H));
  const ref = recBandejas(sc, p, fo, mon);
  const sal = regFin(sc, p, bb.bw, bb.bh, `Mide ${amoMm(bb.bw)} de ancho y ${amoMm(pea ? (fo.length ? H / 2 - bb.y0 : H) + hb : bb.bh)} mm de alto.` + (pea ? p.encaje === 'pasante' && pf !== 'pies' ? ' La ranura de la peana está abierta por los lados: la pieza entra deslizándola, y así se cambia fácil.' : ` La pieza entra a presión en la ranura de ${pf === 'pies' ? 'cada pie' : 'la peana'}, sin pegamento.` : pata ? recPata.nota : '') + (!pea && fo.length ? ' Lleva detrás un agujero de 5 mm para un clavo o una alcayata.' : '') + (q.nota ? ' ' + q.nota : ''), ams ? { como: ' Se imprime tumbado y sin soportes. ' + (cuer.length ? 'Hay letras de otro color en la misma pieza: hace falta AMS.' : 'El dibujo lleva dos colores a la misma altura: hace falta AMS.') } : soloGr ? (pea && pf !== 'pies' && (String(p.frase || '').trim() || String(p.frase2 || '').trim()) ? { como: ' Se imprime tumbado y sin soportes. Sin AMS: en la placa de la peana, cambia el filamento a los 8 mm.' } : {}) : { capa: e }); if (!sal) return null; sal.tumbado = !pea && !pata; if (ref.length) { sal.ref = ref; sal.tumbado = false; } return sal;
}
/* pata de quitar y poner para las tarjetas: una aleta que entra desde abajo en un carril del dorso y las deja echadas hacia atrás.
   El carril se estrecha hacia fuera por un lado, así que no se sale; su techo es un puente de 6 mm y no pide soportes. */
const recPata = {
  g: 12 * Math.PI / 180, alto: H => Math.min(70, H * 0.55), nota: ' La pata entra por abajo en el carril de detrás, sin pegamento, y se quita igual.',
  hueco(b, H, h) { const y0 = -H / 2 - 1, y1 = -H / 2 + this.alto(H) * 0.8, L = q => regHull(q.flatMap(([x, z]) => [[x, y0, z], [x, y1, z]])); return K.subtract(b, L([[-2 - h, -1], [2 + h, -1], [2 + h, 0.42], [-2 - h, 0.42]]), L([[-2 - h, 0.4], [2 + h, 0.4], [3.8 + h, 2.2], [-2 - h, 2.2]])); },
  monta(H) { const c = Math.cos(this.g), s = Math.sin(this.g); return [[[1, 0, 0], [0, s, c], [0, -c, s]], [0, H / 2 * s, H / 2 * c]]; },
  pieza(p, H) { const hf = this.alto(H), hr = hf * 0.8 - 0.6, d = Math.max(28, Math.min(70, H * 0.46)), c = Math.cos(this.g), s = Math.sin(this.g), n = 'Pata', L = q => regHull(q.flatMap(([x, z]) => [[x, 0, z], [x, hr, z]]));
    const ale = regHull([[0, 0], [d * c, d * s], [d * c - 1, d * s + 4], [5, hf], [0, hf]].flatMap(([x, y]) => [[x, y, 0], [x, y, 4]])), b = K.union([ale, L([[-2.05, 0], [0.5, 0], [0.5, 4], [-2.05, 4]]), L([[-0.4, 3.5], [-0.4, 4], [-2.05, 5.65], [-2.05, 3.5]])]); return mesaObj(n, [regCap(p, n, b, 1)], [[[0, c, -s], [0, s, c], [1, 0, 0]], [-2, 0, 0]]); } };
/* ---- colocar a mano ----
   Cada texto (o corazón) de un dibujo se apunta con su sitio, y lo que se cambia en el editor (p.sitio) se aplica al dibujarlo:
   p.sitio = { id: { dx, dy, g, s, f, c, fin, cv, raya, no }, mas: [ { t: 'txt' | 'cor' | 'lin', … } ] }. Distancias en las unidades del dibujo; giros en grados. */
const REC_V = { px: 0, caras: [] };
const recMat = (x, y, g, e, dx, dy) => { const c = Math.cos(g) * e, n = Math.sin(g) * e; return [c, n, -n, c, x + dx - (c * x - n * y), y + dy - (n * x + c * y)]; };
/* caja de una máscara, girada g */
function recMide(F, M, g) { const C = Math.cos(g), N = Math.sin(g); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (M[j * F.w + i]) { const x = (i + 0.5 - F.w / 2) / F.res, y = (j + 0.5 - F.h / 2) / F.res, u = x * C + y * N, v = y * C - x * N; if (u < a) a = u; if (u > b) b = u; if (v < c) c = v; if (v > d) d = v; } const u = (a + b) / 2, v = (c + d) / 2; return { x: u * C - v * N, y: u * N + v * C, w: b - a, h: d - c }; }
function recSitios(F, p, k, pre = 't') {
  const el = F.els = []; let n = 0; const st = p.sitio || {};
  F.el = (et, fn0, o = {}) => { const id = o.id || pre + n++, q = st[id] || {}, sep = f => K.separa((+(q.sp ?? p.espacio) || 0) / 100, f), fn = q => sep(() => fn0(q)); et = String(et ?? '').trim(); if (!et) return F.blank(); const tipo = o.tipo || 'txt'; if (q.no) { el.push({ id, et, tipo, no: true }); return F.blank(); }
    let M = fn(q); if (!K.count(M)) return M; const g0 = o.g || 0, b = recMide(F, M, g0), e = (+q.s || 100) / 100, g = (+q.g || 0) * Math.PI / 180, dx = (+q.dx || 0) * k, dy = (+q.dy || 0) * k, mu = !!(dx || dy || g || e !== 1), T = mu ? recMat(b.x, b.y, g, e, dx, dy) : null;
    if (mu) { const x = M.x; M = F.con(T, () => fn(q)); if (x) M.x = x * e; }
    const ra = !!o.raya && (q.raya ?? (mu || !!+q.cv)); if (ra) M = or(M, F.con(T, () => sep(() => o.raya(e, q))));
    el.push({ id, et, tipo, q, M, mu, k, x: b.x + dx, y: b.y + dy, w: b.w * e, h: b.h * e, g: g0 + g, raya: o.raya ? ra : null, curva: !!o.curva }); return M; };
  return el;
}
const recPon = (F, et, fn, o) => F.el ? F.el(et, fn, o) : String(et ?? '').trim() ? fn({}) : F.blank();
/* lo que se añade a mano: textos, corazones y líneas */
function recMas(F, p, k, lin) {
  const L = (p.sitio && p.sitio.mas) || [], el = F.els; L.forEach((l, i) => { const g = (+l.g || 0) * Math.PI / 180, x = l.x * k, y = l.y * k; let M = null;
    if (l.t === 'lin') { const mx = (l.x + l.x2) / 2, my = (l.y + l.y2) / 2, d = Math.hypot(l.x2 - l.x, l.y2 - l.y) || 1, nx = (l.y2 - l.y) / d, ny = -(l.x2 - l.x) / d, cv = +l.cv || 0; M = F.draw(c => { c.lineWidth = Math.max(1, +l.gr || 2.4); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((mx + nx * 2 * cv) * k, (my + ny * 2 * cv) * k, l.x2 * k, l.y2 * k); c.stroke(); }); el.push({ mas: i, tipo: 'lin', et: 'Línea', q: l, M, x, y, x2: l.x2 * k, y2: l.y2 * k, xm: (mx + nx * cv) * k, ym: (my + ny * cv) * k }); return; }
    if (l.t === 'cor') { const h = l.h * k, C = recCorEn(F, x, y, h, g), b = Math.max(1, h * 0.12), ro = l.r || 'lleno'; M = ro === 'lleno' ? C : or(ring(F, C, b), ro === 'hueco' ? F.blank() : and(C, F.draw(c => { c.translate(x, y); c.rotate(g); c.lineWidth = Math.max(0.8, h * 0.05); const s = Math.max(1.9, h * 0.13); for (const v of ro === 'cruz' ? [-1, 1] : [1]) for (let t = -h * 1.6; t < h * 1.6; t += s) { c.beginPath(); c.moveTo(t - v * h * 0.35, -h * 0.7); c.lineTo(t + v * h * 0.35, h * 0.7); c.stroke(); } }))); }
    else { const s = String(l.texto || '').trim(); if (!s) { el.push({ mas: i, tipo: 'txt', et: '', q: l, M: F.blank(), x, y, w: 14 * k, h: l.h * k, g }); return; } const f = font(l.f || p.fuente), m = measure([s], f), z = l.h * k / (m.bot - m.top); M = F.text([s], f, z, x, y, { rot: g, bold: Math.min(0.5, z * 0.04) }); if (l.raya ?? lin) { const w = m.w * z / 2 + 2 * k, v = -(m.top + m.bot) / 2 * z; M = or(M, F.draw(c => { c.translate(x, y); c.rotate(g); c.fillRect(-w, v - 0.25 * lin * k, 2 * w, Math.max(1, lin * k)); })); } }
    if (!K.count(M)) return; const b = recMide(F, M, g); el.push({ mas: i, tipo: l.t, et: l.t === 'cor' ? 'Corazón' : l.texto, q: l, M, x: b.x, y: b.y, w: b.w, h: b.h, g, raya: l.t === 'txt' && lin ? l.raya ?? true : null }); });
}
/* marcos: cada foto va en su bandeja, con cuatro patas que entran en los agujeros de detrás. Una foto es { x, y, w, h, ven } (o { x, y, d, ven } si es redonda) */
const REC_BAN = 4.8, recTa = v => v + 2 * REC_BAN;   /* lo que ocupa la bandeja: 0,4 de holgura y 4,4 de borde por lado */
const recPies = f => f.d ? [45, 135, 225, 315].map(g => [Math.cos(g * Math.PI / 180) * (f.d / 2 + 2.6), Math.sin(g * Math.PI / 180) * (f.d / 2 + 2.6)]) : [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => f.arco && b > 0 ? [a * 0.8 * (f.w / 2 + 2.6), (f.h - f.w) / 2 + 0.6 * (f.w / 2 + 2.6)] : [a * (f.w / 2 + 2.6), b * (f.h / 2 - 4)]);
/* foto recortada en arco: medio círculo arriba y recta abajo */
const recArcoS = (w, h, z0, z1) => K.union([amoCil(0, (h - w) / 2, z0, z1, w / 2, 144), mBox(-w / 2, -h / 2, z0, w / 2, (h - w) / 2, z1)]);
const recPatas = (s, fo, hol, clavo) => { if (clavo) s = K.subtract(s, amoCil(clavo[0], -clavo[1], -1, 3, 2.5)); for (const f of fo) for (const [a, b] of recPies(f)) s = K.subtract(s, amoCil(f.x + a, -f.y + b, -1, 2.3, 1.9 + hol)); return s; };
function recBandejas(sc, p, fo, mon) {
  const z = 1.2 + (p.gFoto || 0.8); return fo.map((f, i) => { const id = fo.length > 1 ? ' ' + (i + 1) : '', w = recTa(f.d || f.w), h = recTa(f.d || f.h), b0 = f.arco ? K.subtract(recArcoS(w, h, 0, z), recArcoS(f.w + 0.8, f.h + 0.8, 1.2, 9)) : f.d ? K.subtract(amoCil(0, 0, 0, z, w / 2, 96), amoCil(0, 0, 1.2, 9, f.d / 2 + 0.4, 96)) : K.subtract(mesaCaja(w, h, z, 2.5), mBox(-f.w / 2 - 0.4, -f.h / 2 - 0.4, 1.2, f.w / 2 + 0.4, f.h / 2 + 0.4, 9)), b = K.union([b0, ...recPies(f).map(([x, y]) => amoCil(x, y, 1.2, z + 2, 1.9))]);
    sc.pon('Bandejas', false, mesaObj('Bandeja' + id, [regCap(p, 'Bandeja' + id, b, 1)], [MESA_PIE, [mon[0] + f.x, mon[1] + z, mon[2] - f.y]]));
    if (f.arco) sc.pon('Plantilla', false, mesaObj('Plantilla para recortar la foto', [regCap(p, 'Plantilla para recortar la foto', K.subtract(recArcoS(f.w, f.h, 0, 0.8), recArcoS(f.w - 14, f.h - 14, -1, 2)), 1)], [MESA_RECTO, [mon[0], mon[1] + f.h / 2 + 70, 0]]));
    const m = f.arco ? K.solidMesh(mesaGira(recArcoS(f.w, f.h, -0.3, -0.05))) : f.d ? K.solidMesh(mesaGira(amoCil(0, 0, -0.3, -0.05, f.d / 2, 72))) : K.solidMesh(mBox(-f.w / 2, 0.05, -f.h / 2, f.w / 2, 0.3, f.h / 2)); K.translateMesh(m, mon[0] + f.x, mon[1], mon[2] - f.y); return { name: 'Foto', color: '#A9C4D6', mesh: m }; });
}
const REC_FOTO = { ...AMO_FOTO, f13: ['13 × 18 cm', 130, 180], c4: ['4 × 4 cm', 40, 40], c5: ['5 × 5 cm', 50, 50], c7: ['7 × 7 cm', 70, 70], c10: ['10 × 10 cm', 100, 100] }, recAlto = p => p.donde === 'pared' ? 5 : 0;   /* colgado: sitio arriba para el agujero del clavo */
const recFoto = p => { const q = REC_FOTO[p.foto] || REC_FOTO.propia, a = q[1] || +p.fotoW, b = q[2] || +p.fotoH; return p.tumbada ? [b, a] : [a, b]; };
const recMeter = n => n > 1 ? 'Pon cada foto en su bandeja y mete las cuatro patas en los agujeros de detrás. La foto que se ve es de muestra.' : 'Pon la foto en la bandeja y mete las cuatro patas en los agujeros de detrás. La foto que se ve es de muestra.', recNota = (w, h, n) => `Para ${n > 1 ? n + ' fotos' : 'una foto'} de ${amoMm(w)} × ${amoMm(h)} mm. ` + recMeter(n);
const recMarN = p => Math.max(1, Math.min(4, Math.round(+p.fotos || 3)));
/* medidas de cada marco, en mm, a partir de la foto */
const REC_MAR = {
  corazon: p => { const [fw, fh] = recFoto(p), a = recTa(fw) / 2 + 2, b = recTa(fh); let h = Math.max(fw, fh) * 1.2, y = null; for (; h < 260 && y == null; h += 2) for (let q = -0.2; q < 0.16; q += 0.01) { let ok = true; for (let i = 0; i <= 12 && ok; i++) { const v = q * h + (i / 12 - 0.5) * b; const w = recCorAncho(v / h) * h; if (w < a) ok = false; } if (ok) { y = q * h; break; } } if (y == null) throw new Error('Con esa foto el corazón no cabe en la cama: elige una más pequeña.'); h -= 2; const W = 2 * Math.max(...recCorMed) * h, hv = Math.min((fw - 5) / (2 * Math.max(...recCorMed)), fh - 5); return { fw, fh, W, H: h, y, hv }; },
  duo: p => { const [fw, fh] = recFoto(p), a = recTa(fw), g = 10, W = 2 * a + g + 14, t = 8 + recAlto(p), H = t + recTa(fh) + 27; return { fw, fh, W, H, x: a / 2 + g / 2, y: -H / 2 + t + recTa(fh) / 2 }; },
  flores: p => { const [fw, fh] = recFoto(p), W = recTa(fw) + 20.4, R = W / 2, q = recTa(fw) / 2, rec = (p.recorta || p.foto === 'f13') && fh > fw * 0.75, ar = rec ? R - q : R - Math.sqrt((R - 1) ** 2 - q * q), pie = String(p.fecha2 || '').trim() ? 24 : 19, H = ar + recTa(fh) + pie; return { fw, fh, W, H, R, rec, y: -H / 2 + ar + recTa(fh) / 2 }; },
  insta: p => { const [fw, fh] = recFoto(p), W = recTa(fw) + 8, a = 4 + recAlto(p), H = a + recTa(fh) + Math.max(20, W * 0.24); return { fw, fh, W, H, y: -H / 2 + a + recTa(fh) / 2 }; },
  sinfin: p => { const d = +p.fotoD, R = recTa(d) / 2 + 4, x = R + 4, c = R * 0.32, yc = Math.sqrt((R + c) ** 2 - x * x), c2 = R * 5, y2 = Math.sqrt((R + c2) ** 2 - x * x); return { d, R, x, c, yc, c2, y2, W: 2 * (x + R), H: 2 * R }; },
  carrete: p => { const [fw, fh] = recFoto(p), a = 5 + recAlto(p), n = Math.max(1, Math.min(recMarN(p), Math.floor((227 - a) / (recTa(fh) + 2)))), W = recTa(fw) + 17, H = a + n * recTa(fh) + (n - 1) * 2 + 13; return { fw, fh, n, W, H, y: i => -H / 2 + a + recTa(fh) / 2 + i * (recTa(fh) + 2) }; },
  casa: p => { const [fw, fh] = recFoto(p), a = recTa(fw), b = recTa(fh), W = 2 * a + 11, tej = Math.min(48, W * 0.36), H = tej + 3 + 2 * b + 2 + 16; return { fw, fh, a, b, W, H, tej, fs: [-1, 1].flatMap(j => [-1, 1].map(i => [i * (a / 2 + 1), -H / 2 + tej + 3 + b + 1 + j * (b / 2 + 1)])) }; },
  camara: p => { const d = +p.fotoD, L = recTa(d) + 7, bh = L + 9, W = Math.max(L * 1.62, L + 44), H = bh + 13; return { d, L, bh, W, H, x: W * 0.08, y: H / 2 - bh / 2 }; },
  tele: p => { const [fw, fh] = recFoto(p), a = 6 + recAlto(p), bh = recTa(fh) + 20 + a, W = recTa(fw) + 32, ant = Math.min(34, bh * 0.38), H = bh + ant; return { fw, fh, W, H, bh, ant, x: -W / 2 + 7 + recTa(fw) / 2, y: H / 2 - bh + a + recTa(fh) / 2 }; },
};
const recLs = s => String(s || '').split('\n').map(q => q.trim()).filter(Boolean), recMay = (p, s) => p.mayus ? String(s).toUpperCase() : String(s);
/* fase de la luna (0 = nueva, 0,5 = llena), contando lunaciones desde la nueva del 6-1-2000 */
const recLuna = f => { const d = (Date.UTC(f.a, f.m - 1, f.d, 21) - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853; return d - Math.floor(d); };
const recDosN = (p, u, y, w, h) => { const n = [p.nombre1, p.nombre2].map(q => String(q || '').trim()).filter(Boolean), c = h * 0.72; if (n.length < 2) return u.t(u.r(-w, y - h / 2, w, y + h / 2), n[0]); const s = p.junto === 'no' ? u.nada : regSim(u.F, 0, (y + c / 2) * u.k, c * u.k, p), m = p.junto === 'no' ? 1.6 : c * 0.62 + 1; return or(s, u.t(u.r(-w, y - h / 2, -m, y + h / 2), n[0]), u.t(u.r(m, y - h / 2, w, y + h / 2), n[1])); };
const recAroN = (p, u, y) => { const C = u.cor(0, y, 88), b = u.r(-58, y - 13, 58, y + 13, 13); return { S: or(sub(C, u.flaco(C, 7.4)), b), T: recDosN(p, u, y, 53, 19) }; };
const REC = {
  nombres: { tam: p => p.forma === 'solo' ? [120, 44] : [120, 92], dib: (p, u) => { if (p.forma === 'solo') { const T = recDosN(p, u, -4, 56, 32); return { S: recUne(u.F, or(close(u.F, u.gordo(T, 2.6), 3 * u.k), u.r(-40, 6, 40, 20, 3)), 6), A: T, pie: 74, sube: 6 }; } const q = recAroN(p, u, -2); return { S: q.S, A: q.T, pie: 34, sube: 14 }; } },
  topper: { sinPeana: true, tam: p => [p.forma === 'solo' ? 120 : 120, (p.forma === 'solo' ? 38 : 90) + 74], dib: (p, u) => { const h = p.forma === 'solo' ? 38 : 90, H = h + 74, y = -H / 2 + h / 2, T = p.forma === 'solo' ? recDosN(p, u, y, 56, 30) : null, q = T ? { S: recUne(u.F, close(u.F, u.gordo(T, 2.6), 3 * u.k), 6), T } : recAroN(p, u, y), px = p.palos === '2' ? [-26, 26] : [0], st = u.dr(c => { for (const x of px) { const y0 = p.forma === 'solo' ? y : y + (px.length > 1 ? 8 : h / 2 - 12); c.beginPath(); c.moveTo(x - 2.2, y0); c.lineTo(x + 2.2, y0); c.lineTo(x + 2.2, H / 2 - 7); c.lineTo(x, H / 2); c.lineTo(x - 2.2, H / 2 - 7); c.closePath(); c.fill(); } }); return { S: recUne(u.F, or(q.S, st), 5), A: q.T, nota: ' Lava la pieza antes de usarla y no la dejes tocar la parte que se come: el plástico impreso no es apto para alimentos.' }; } },
  marca: { sinPeana: true, tam: [40, 134], dib: (p, u) => { const C = u.cor(0, -48, 36), ti = u.dr(c => { c.beginPath(); c.moveTo(-12, -44); c.lineTo(12, -44); if (p.punta === 'redonda') { c.lineTo(12, 55); c.arc(0, 55, 12, 0, Math.PI); } else { c.lineTo(12, 54); c.lineTo(0, 67); c.lineTo(-12, 54); } c.closePath(); c.fill(); }), Ci = u.flaco(C, 3), S0 = or(C, ti), ch = [[34, 9], [44.6, 7.8], [54, 6.4]].map(([y, h]) => regSim(u.F, 0, (y + h / 2) * u.k, h * u.k, p)); return { S: p.arriba === 'hueco' ? sub(S0, sub(u.flaco(C, 4), u.r(-60, -35, 60, 99))) : S0, A: or(p.arriba === 'hueco' ? u.nada : Ci, u.t(u.r(-9.4, -24, 9.4, 27), p.nombre1, { giro: -90 }), ...ch) }; } },
  bocadillo: { tam: [100, 84], dib: (p, u) => { const S = or(u.dr(c => { c.beginPath(); c.ellipse(0, -8, 48, 33, 0, 0, 7); c.fill(); }), u.dr(c => { c.beginPath(); c.moveTo(-26, 14); c.quadraticCurveTo(-24, 30, -34, 41); c.quadraticCurveTo(-8, 36, 0, 20); c.closePath(); c.fill(); })), i = u.flaco(S, 2.4); return { S, A: or(u.aro(S, 1.2, 1.6), u.t(and(u.flaco(i, 4), u.r(-60, -40, 60, 20)), p.texto, { l: 4 })), pie: 40, px: 10, sube: 20 }; } },
  trazo: { tam: [120, 62], dib: (p, u) => { const ls = recLs(p.texto).slice(0, 2), a = u.filas(u.r(-56, -30, 56, 24), ls, { sep: ls.length > 1 ? -2.6 : 1 }), raya = u.dr(c => { c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-58, 21); c.quadraticCurveTo(-20, 27, 0, 25); c.quadraticCurveTo(30, 22, 58, 27); c.stroke(); }); return { S: recUne(u.F, or(u.gordo(a, 0.5), raya), 2.4), pie: 46, sube: 6 }; } },
  torre: { tam: [84, 100], dib: (p, u) => { const S = u.r(-42, -50, 42, 50, 5), ls = recLs(p.texto).slice(0, 6).map(s => recMay(p, s)), Z = u.r(-37, -45, 37, 45), f = font(p.fuente), al = ls.map(s => { const m = measure([s], f); return Math.min(40, 74 * m.h / m.w); }), tot = al.reduce((a, b) => a + b, 0), q = Math.min(1, (90 - 4 * (ls.length - 1)) / tot), alt = tot * q + 4 * (ls.length - 1); let y = -alt / 2; return { S, A: or(u.nada, ...ls.map((s, i) => { const h = al[i] * q, z = and(Z, u.r(-42, y - 0.4, 42, y + h + 0.4)); y += h + 4; return u.t(z, s); })) }; } },
  neon: { tam: [130, 58], dib: (p, u) => { const t = u.t(u.r(-56, -22, 46, 20), p.texto, { l: 2 }), c = p.corazoncito ? u.cor(54, -20, 13) : u.nada, tub = or(t, c), h = or(u.gordo(t, 1.7), c), S = fillHoles(u.F, close(u.F, u.gordo(or(h, c), 4), 5 * u.k)); return { S: recUne(u.F, S, 6), A: or(sub(u.gordo(t, 1.7), t), sub(c, u.cor(54, -20.4, 7.5))), B: t, pie: 50, sube: 12 }; } },
  flechas: { tam: [90, 130], dib: (p, u) => { const ls = recLs(p.texto).slice(0, 6), n = Math.max(1, ls.length), a = Math.min(20, 94 / n - 3), y = i => -44 + i * (a + 4) + a / 2, fl = i => { const s = i % 2 ? -1 : 1; return u.dr(c => { c.beginPath(); c.moveTo(-s * 36, y(i) - a / 2); c.lineTo(s * 34, y(i) - a / 2); c.lineTo(s * 44, y(i)); c.lineTo(s * 34, y(i) + a / 2); c.lineTo(-s * 36, y(i) + a / 2); c.lineTo(-s * 31, y(i)); c.closePath(); c.fill(); }); }, F1 = ls.map((_, i) => fl(i)), S = or(u.r(-3.6, -52, 3.6, 65, 1), u.cor(0, -56, 17), ...F1.map(m => u.gordo(m, 1.4))), T = or(u.nada, ...ls.map((s, i) => u.t(and(u.flaco(F1[i], 2.2), u.r(-29 - (i % 2 ? 5 : 0), y(i) - a, 29 + (i % 2 ? 0 : 5), y(i) + a)), s))); return { S, A: or(sub(or(...F1), T), u.cor(0, -56, 12)), pie: 22, redonda: true }; } },
  lleno: { tam: [100, 92], dib: (p, u) => { const S = u.dr(c => { c.translate(0, 45); mesaCorazon(c, 98); }), Z = u.flaco(S, 6), ls = recLs(p.texto).slice(0, 8), b = bbox(u.F, Z), y0 = b.y0 / u.k + 9, y1 = (b.y0 + b.bh) / u.k - 15, a = (y1 - y0) / Math.max(1, ls.length); return { S, A: or(u.nada, ...ls.map((s, i) => u.t(and(Z, u.r(-50, y0 + a * i + 0.7, 50, y0 + a * (i + 1) - 0.7)), s, { max: 15 }))), pie: 30, sube: 14, redonda: true }; } },
  cine: { tam: [120, 80], dib: (p, u) => { const S = u.r(-60, -40, 60, 40, 3), I = u.r(-55, -35, 55, 35, 1), ls = recLs(p.texto).slice(0, 5).map(s => recMay(p, s)), n = Math.max(1, ls.length), a = 70 / n, T = u.filas(u.r(-51, -35, 51, 35), ls, { sep: Math.min(4, a * 0.14) }), ray = or(u.nada, ...Array.from({ length: n - 1 }, (_, i) => u.r(-60, -35 + a * (i + 1) - 0.6, 60, -35 + a * (i + 1) + 0.6))); return { S, A: sub(sub(I, ray), T), nota: '' }; } },
  definicion: { tam: [110, 80], dib: (p, u) => { const S = u.r(-55, -40, 55, 40, 3), ls = recLs(p.texto).slice(0, 4), f2 = 'nunito'; return { S, A: or(u.t(u.r(-49, -35, 49, -11), p.nombre, { max: 24 }), u.r(-49, -1.6, 49, -0.4)), B: or(u.t(u.r(-49, -9.6, 49, -3), p.clase, { f: f2 }), u.filas(u.r(-49, 2, 49, 36), ls.map((s, i) => `${i + 1}. ${s}`), { f: f2, sep: 1.4, max: 7 })) }; } },
  chat: { tam: [56, 104], dib: (p, u) => { const S = u.r(-28, -52, 28, 52, 7), ls = recLs(p.texto).slice(0, 5), n = Math.max(1, ls.length), P = u.r(-24.5, -46, 24.5, 46, 3), cab = u.r(-24.5, -46, 24.5, -34), a = Math.min(18, 74 / n), y = i => -30 + i * a, bu = ls.map((s, i) => { const d = i % 2, l = s.length, w = Math.min(38, 14 + l * 2.1), x0 = d ? 22 - w : -22, h = a - 3; return { d, m: or(u.r(x0, y(i), x0 + w, y(i) + h, 3), u.r(d ? 19 : -22, y(i) + h - 3.4, d ? 22 : -19, y(i) + h)), z: u.r(x0 + 2, y(i) + 1.4, x0 + w - 2, y(i) + h - 1.4), s }; }), cT = u.t(u.r(-18, -44, 18, -36), p.nombre), h = String(p.hora || '').trim(), hT = h ? u.t(u.r(0, 41, 23, 45.4), h, { f: 'nunito' }) : u.nada, d2 = q => or(u.nada, ...bu.filter(b => b.d === q).map(b => sub(b.m, u.t(b.z, b.s, { f: 'nunito', l: 2 })))); return { S, A: or(sub(cab, cT), d2(1)), B: or(d2(0), hT), pie: 34 }; } },
  cruzadas: { tam: p => { const c = recCruz(p); return [c.w * 20 + 2, c.h * 20 + 2]; }, dib: (p, u) => { const c = recCruz(p), x = i => (i - (c.w - 1) / 2) * 20, y = j => (j - (c.h - 1) / 2) * 20, cel = c.l.map(q => u.dr(k => { K.roundRect(k, x(q.x) - 9.4, y(q.y) - 9.4, 18.8, 18.8, 2.4); k.fill(); })), S = close(u.F, u.gordo(or(...cel), 1), 0.4 * u.k), bajo = c.l.filter(q => q.y === c.h - 1).map(q => x(q.x)), pc = (Math.min(...bajo) + Math.max(...bajo)) / 2; return { S, A: or(u.nada, ...c.l.map((q, i) => q.t === '♥' ? u.cor(x(q.x), y(q.y), 13) : u.t(u.flaco(cel[i], 3.4), q.t, { max: 13 }))), pie: Math.max(...bajo) - Math.min(...bajo) + 17, px: pc, nota: c.nota }; } },
  capitulo: { tam: [130, 84], dib: (p, u) => { const pag = s => u.dr(c => { c.beginPath(); c.moveTo(0, -34); c.bezierCurveTo(s * 14, -43, s * 40, -42, s * 60, -38); c.lineTo(s * 60, 34); c.bezierCurveTo(s * 40, 30, s * 14, 29, 0, 38); c.closePath(); c.fill(); }), S = close(u.F, u.gordo(or(pag(-1), pag(1)), 4), 3 * u.k), l = or(...[-1, 1].map(s => sub(pag(s), u.r(-0.9, -50, 0.9, 50)))), z = s => and(u.flaco(pag(s), 5), s < 0 ? u.r(-60, -34, -6, 26) : u.r(6, -34, 60, 26)), T = or(u.t(z(-1), p.texto, { l: 5 }), u.t(z(1), p.texto2, { l: 5 })), n = or(u.t(u.r(-54, 25, -46, 29.5), '1', { f: 'nunito' }), u.t(u.r(46, 25, 54, 29.5), '2', { f: 'nunito' })); return { S, A: sub(l, or(T, n)), pie: 60, sube: 8 }; } },
  sello: { tam: [76, 96], dib: (p, u) => { const pu = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) pu.push([-38 + (i + 0.5) * 76 / 9, s * 48]); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) pu.push([s * 38, -48 + (i + 0.5) * 96 / 11]); const S = sub(u.r(-38, -48, 38, 48), u.dr(c => { for (const [x, y] of pu) { c.beginPath(); c.arc(x, y, 2.3, 0, 7); c.fill(); } })), M = u.r(-31, -41, 31, 41), cor = u.cor(0, -3, 44), v = u.t(u.r(12, -39, 29, -29), p.valor, { f: 'nunito' }), T = u.t(u.r(-28, 24, 28, 38), p.texto, { l: 2 }), nT = u.t(and(u.flaco(cor, 5), u.r(-40, -20, 40, 6)), p.nombre, {}); return { S, A: sub(M, or(cor, v, T)), B: sub(cor, nT), pie: 40 }; } },
  cinta: { tam: [124, 92], dib: (p, u) => { const cor = u.dr(c => { c.translate(0, 45); mesaCorazon(c, 96); }), arc = (y, h, w) => u.dr(c => { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y - 9, w, y); c.lineTo(w, y + h); c.quadraticCurveTo(0, y + h - 9, -w, y + h); c.closePath(); c.fill(); }), ban = arc(-8, 21, 50), col = u.dr(c => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 42, -1); c.lineTo(s * 62, 2); c.lineTo(s * 55, 12); c.lineTo(s * 62, 23); c.lineTo(s * 42, 20); c.closePath(); c.fill(); } }), T = u.t(and(u.flaco(ban, 3.4), u.r(-45, -20, 45, 20)), p.texto), S = or(cor, u.gordo(or(ban, col), 1.2)); return { S, A: or(sub(ban, T), sub(col, u.gordo(ban, 1.2))), pie: 34, sube: 16, redonda: true }; } },
  pomo: { tam: [80, 200], sinPeana: true, dib: (p, u) => { const S = sub(u.r(-40, -100, 40, 100, 10), or(u.d(0, -62, 27), u.dr(c => { c.beginPath(); c.moveTo(10, -62); c.lineTo(41, -88); c.lineTo(41, -74); c.lineTo(22, -52); c.closePath(); c.fill(); }))), I = u.aro(S, 3, 1.4), ls = recLs(p.texto); return { S, A: or(I, u.cor(0, -18, 20), ls.length > 3 ? u.filas(u.r(-33, -4, 33, 92), ls.slice(0, 8), { sep: 1.4 }) : u.t(u.r(-33, -4, 33, 92), p.texto, { l: 6 })), nota: 'Entra en pomos y manillas de hasta 5 cm.' }; } },
  cifras: { tam: p => { const f = font(p.fuente), l = recCifras(p), hs = l.map(s => { const m = measure([s], f); return 60 * m.h / m.w; }); return [62, hs.reduce((a, b) => a + b, 0) + 2 * (l.length - 1) - l.length]; }, dib: (p, u) => { const f = font(p.fuente), l = recCifras(p); let y = -u.h / 2, M = u.nada; for (const s of l) { const m = measure([s], f), h = 60 * m.h / m.w; M = or(M, u.F.text([s], f, 60 / m.w * u.k, 0, (y + h / 2) * u.k)); y += h + 1; } return { S: recUne(u.F, u.gordo(M, 0.7), 5), pie: 50, sube: 4 }; } },
  reloj: { tam: [100, 100], dib: (p, u) => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(p.hora || '').trim()); if (!m || +m[1] > 23 || +m[2] > 59) throw new Error('Escribe la hora así: 21:45.'); const S = u.d(0, 0, 50), es = u.d(0, 0, 45), g1 = ((+m[1] % 12) + m[2] / 60) * Math.PI / 6, g2 = m[2] * Math.PI / 30, man = (g, l, w) => u.dr(c => { c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-Math.sin(g) * 6, Math.cos(g) * 6); c.lineTo(Math.sin(g) * l, -Math.cos(g) * l); c.stroke(); }), mar = u.dr(c => { for (let i = 0; i < 60; i++) { const g = i * Math.PI / 30, a = i % 5 ? 41.4 : 37.5; c.lineWidth = i % 5 ? 0.8 : i % 15 ? 1.8 : 2.8; c.beginPath(); c.moveTo(Math.sin(g) * a, -Math.cos(g) * a); c.lineTo(Math.sin(g) * 43, -Math.cos(g) * 43); c.stroke(); } }), M = or(man(g1, 20, 2.8), man(g2, 32, 2), u.d(0, 0, 3)), li = u.gordo(M, 1.4), arr = [g1, g2].filter(g => Math.cos(g) > 0.4).length, ab = [g1, g2].filter(g => Math.cos(g) < -0.4).length, up = arr <= ab, z = up ? u.r(-24, -30, 24, -9) : u.r(-24, 9, 24, 30), z2 = up ? u.r(-18, 14, 18, 24) : u.r(-18, -24, 18, -14), T = or(u.t(sub(z, li), p.texto, { l: 2 }), u.t(sub(z2, li), recFt(p), { f: 'nunito', l: 2 })); return { S, A: or(sub(or(mar, T), li), sub(S, u.d(0, 0, 45.4))), B: M, pie: 40, sube: 8, redonda: true }; } },
  luna: { tam: [100, 100], dib: (p, u) => { const f = recFecha(p.fecha), q = recLuna(f), S = u.d(0, 0, 50), D = u.d(0, 0, 37), cr = Math.cos(2 * Math.PI * q), sur = p.hemis === 'sur', lado = (q < 0.5 ? 1 : -1) * (sur ? -1 : 1), el = u.dr(c => { c.beginPath(); c.ellipse(0, 0, Math.max(0.01, 37 * Math.abs(cr)), 37, 0, 0, 7); c.fill(); }), mit = and(D, lado > 0 ? u.r(0, -50, 50, 50) : u.r(-50, -50, 0, 50)), luz = cr > 0 ? sub(mit, el) : or(mit, el), crat = u.dr(c => { for (const [x, y, r] of [[-14, -16, 5], [8, -22, 3.4], [17, -4, 6], [-6, 4, 7], [-22, 8, 3.6], [6, 20, 4.6], [22, 14, 3], [-12, 24, 3.6], [2, -8, 2.6]]) { const v = sur ? -1 : 1; c.lineWidth = 1.1; c.beginPath(); c.arc(v * x, v * y, r, 0.2, 5.2); c.stroke(); } }), est = u.dr(c => { for (const [x, y, r] of [[-41, -15, 2.6], [-36, -27, 1.8], [35, -29, 2.6], [42, -13, 1.8], [42, 12, 2.4], [-42, 13, 2], [-28, -36, 1.7], [20, -41, 1.9]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? r * 0.36 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * l, y - Math.cos(a) * l); } c.closePath(); c.fill(); } }), nom = q < 0.03 || q > 0.97 ? 'luna nueva' : q < 0.22 ? 'luna creciente' : q < 0.28 ? 'cuarto creciente' : q < 0.47 ? 'gibosa creciente' : q < 0.53 ? 'luna llena' : q < 0.72 ? 'gibosa menguante' : q < 0.78 ? 'cuarto menguante' : 'luna menguante'; return { S, A: or(est, u.aro(S, 2, 1.2)), B: or(sub(luz, crat), sub(ring(u.F, D, 0.9), luz)), pie: 40, sube: 8, redonda: true, nota: `Esa noche había ${nom} (${Math.round((1 - cr) * 50)} % iluminada), vista desde el hemisferio ${sur ? 'sur' : 'norte'}.` }; } },
  mojon: { tam: [70, 96], dib: (p, u) => { const S = u.dr(c => { c.beginPath(); c.moveTo(-35, 48); c.lineTo(-35, -13); c.arc(0, -13, 35, Math.PI, 0); c.lineTo(35, 48); c.closePath(); c.fill(); }), I = u.flaco(S, 3), cap = and(I, u.r(-40, -50, 40, -13)), T = u.t(and(u.flaco(cap, 3.4), u.r(-40, -40, 40, -16)), recMay(p, p.titulo)); return { S, A: sub(cap, T), B: or(u.t(u.r(-29, -8, 29, 27), p.texto, { l: 3 }), u.t(u.r(-27, 31, 27, 40), recFt(p), { f: 'nunito' })), pie: 44 }; } },
  templo: { tam: [124, 84], dib: (p, u) => { const tri = u.dr(c => { c.beginPath(); c.moveTo(-60, -18); c.lineTo(0, -42); c.lineTo(60, -18); c.closePath(); c.fill(); }), S = or(tri, u.r(-60, -18.2, 60, -3, 0.6), ...[-45, -15, 15, 45].map(x => or(u.r(x - 6, -4, x + 6, 32), u.r(x - 8, -4, x + 8, 0), u.r(x - 8, 26, x + 8, 32))), u.r(-58, 30, 58, 36), u.r(-62, 35.5, 62, 42)), es = u.dr(c => { c.lineWidth = 1; for (const x of [-45, -15, 15, 45]) for (const d of [-2.6, 0, 2.6]) { c.beginPath(); c.moveTo(x + d, 2.4); c.lineTo(x + d, 24); c.stroke(); } }); return { S, A: or(u.cor(0, -26, 11), u.t(u.r(-56, -16, 56, -5), recFt({ fechaF: 'romana', ...p }), { f: 'tinos' }), u.aro(tri, 1.6, 1)), B: es, pie: 104, sube: 3 }; } },
  brujula: { tam: [100, 100], dib: (p, u) => { const S = u.d(0, 0, 50), ro = (n, a, b, g0) => u.dr(c => { for (let i = 0; i < n; i++) { const g = g0 + i * 2 * Math.PI / n; c.beginPath(); c.moveTo(Math.sin(g) * a, -Math.cos(g) * a); c.lineTo(Math.sin(g + Math.PI / 4) * b, -Math.cos(g + Math.PI / 4) * b); c.lineTo(0, 0); c.closePath(); c.fill(); } }), r2 = (n, a, b, g0) => u.dr(c => { for (let i = 0; i < n; i++) { const g = g0 + i * 2 * Math.PI / n; c.beginPath(); c.moveTo(Math.sin(g) * a, -Math.cos(g) * a); c.lineTo(Math.sin(g - Math.PI / 4) * b, -Math.cos(g - Math.PI / 4) * b); c.lineTo(0, 0); c.closePath(); c.fill(); } }), A1 = or(ro(4, 31, 7, 0), u.nada), dg = sub(or(ro(4, 19, 5.4, Math.PI / 4), r2(4, 19, 5.4, Math.PI / 4)), u.gordo(or(ro(4, 31, 7, 0), r2(4, 31, 7, 0)), 0.8)), B1 = r2(4, 31, 7, 0), L = or(...[['N', 0, -1], ['S', 0, 1], ['E', 1, 0], ['O', -1, 0]].map(([l, x, y]) => u.t(u.r(x * 38.4 - 4, y * 38.4 - 4, x * 38.4 + 4, y * 38.4 + 4), l))), t = u.dr(c => { for (let i = 0; i < 72; i++) if (i % 18 > 1 && i % 18 < 17) { const g = i * Math.PI / 36; c.lineWidth = i % 6 ? 0.7 : 1.5; c.beginPath(); c.moveTo(Math.sin(g) * (i % 6 ? 40.6 : 37), -Math.cos(g) * (i % 6 ? 40.6 : 37)); c.lineTo(Math.sin(g) * 43.6, -Math.cos(g) * 43.6); c.stroke(); } }); return { S, A: or(A1, dg, L, u.aro(S, 1.8, 1.6)), B: or(sub(B1, A1), t), pie: 40, sube: 8, redonda: true }; } },
  linea: { tam: p => [Math.max(110, recHitos(p).length * 38 + 8), 46], dib: (p, u) => { const v = recHitos(p), n = Math.max(1, v.length), W = u.w, S = u.r(-W / 2, -23, W / 2, 23, 5), a = (W - 10) / n, x = i => -W / 2 + 5 + a * (i + 0.5); return { S, A: or(u.r(-W / 2 + 6, -1, W / 2 - 6, 1), ...v.map((_, i) => i === n - 1 ? u.cor(x(i), 0, 9.6) : u.d(x(i), 0, 3.6))), B: or(u.nada, ...v.map((q, i) => or(u.t(u.r(x(i) - a / 2 + 1, -19, x(i) + a / 2 - 1, -7), q[0], { max: 10 }), u.t(u.r(x(i) - a / 2 + 1, 7, x(i) + a / 2 - 1, 19), q[1], { f: 'nunito', l: 2, max: 5.4 })))), pie: W * 0.7 }; } },
  anillos: { tam: [100, 100], dib: (p, u) => { const n = Math.max(1, Math.min(60, Math.round(+p.anos || 1))), on = (r, s) => u.dr(c => { c.beginPath(); for (let i = 0; i <= 120; i++) { const g = i * Math.PI / 60, q = r * (1 + 0.035 * Math.sin(3 * g + 0.6) + 0.02 * Math.sin(5 * g + s)); c[i ? 'lineTo' : 'moveTo'](Math.sin(g) * q, -Math.cos(g) * q); } c.closePath(); c.fill(); }), S = or(on(46.4, 1), u.dr(c => { for (let i = 0; i < 46; i++) { const g = i * Math.PI / 23 + 0.03 * (i % 3), q = 45.6 * (1 + 0.035 * Math.sin(3 * g + 0.6) + 0.02 * Math.sin(5 * g + 1)); c.beginPath(); c.arc(Math.sin(g) * q, -Math.cos(g) * q, 2 + (i * 7 % 5) * 0.2, 0, 7); c.fill(); } })), L = on(41, 1), r0 = 20, dib = Math.min(n, Math.floor(21 * u.k / 1.7)), pa = 20 / dib, cor = u.cor(0, 0.5, 31), T = u.t(and(u.flaco(cor, 2.6), u.r(-20, -11, 20, 7)), p.texto), an = or(u.nada, ...Array.from({ length: dib }, (_, i) => { const r = r0 + pa * (i + 0.5); return ring(u.F, on(r, 1 + i * 0.12), Math.max(0.7, Math.min(1.4, pa * u.k * 0.42))); })); if (dib < n) u.av(`Con ese alto caben ${dib} anillos: súbelo para que entren los ${n}.`); return { S, A: or(sub(L, or(an, u.gordo(cor, 1))), T), B: sub(cor, T), pie: 40, sube: 8, redonda: true, nota: `Lleva ${dib} ${dib > 1 ? 'anillos, uno por año' : 'anillo'}.` }; } },
  arco: { tam: [84, 110], dib: (p, u) => { const ar = u.dr(c => { c.lineWidth = 5; c.beginPath(); c.moveTo(-36, 55); c.lineTo(-36, -14); c.arc(0, -14, 36, Math.PI, 0); c.lineTo(36, 55); c.stroke(); }), f = []; for (let i = 0; i <= 13; i++) { const g = Math.PI * (0.94 + i * 1.12 / 13); f.push([36 * Math.cos(g), -14 + 36 * Math.sin(g), 5.4 + (i * 5 % 3) * 0.7]); } for (const s of [-1, 1]) f.push([s * 36, 4, 4.4], [s * 36, 14, 3.4]); const fl = (r0, q) => u.dr(c => { f.forEach(([x, y, r], i) => { for (let j = 0; j < 5; j++) { const g = j * 2 * Math.PI / 5 + i; c.beginPath(); c.arc(x + Math.cos(g) * r * 0.5, y + Math.sin(g) * r * 0.5, r * 0.5 + q, 0, 7); c.fill(); } }); }), cen = u.dr(c => { for (const [x, y, r] of f) { c.beginPath(); c.arc(x, y, r * 0.3, 0, 7); c.fill(); } }), pl = u.r(-25, -20, 25, 17, 3), cu = u.dr(c => { c.lineWidth = 1.9; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 17, -18); c.lineTo(s * 17, -47); c.stroke(); } }); return { S: or(ar, fl(0, 1.1), pl, cu, u.r(-38, 49, 38, 55)), A: or(sub(fl(0, 0.1), u.gordo(cen, 0.5)), u.aro(pl, 1.4, 1), u.t(u.r(-21, -16, 21, 4), p.texto, { l: 2 }), u.t(u.r(-19, 6, 19, 13), recFt(p), { f: 'nunito' })), B: cen, pie: 76, sube: 4 }; } },
  /* marcos de foto: van en mm (mm: true) y el tamaño sale de la foto */
  mflores: { mm: true, tam: p => { const m = REC_MAR.flores(p); return [m.W + 12, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, R, y, rec } = REC_MAR.flores(p), F = u.F, arco = (w, h, x, cy) => u.dr(c => { const r = Math.min(w / 2, h * 0.62); c.beginPath(); c.moveTo(x - w / 2, cy + h / 2); c.lineTo(x - w / 2, cy - h / 2 + r); c.ellipse(x, cy - h / 2 + r, w / 2, r, 0, Math.PI, 2 * Math.PI); c.lineTo(x + w / 2, cy + h / 2); c.closePath(); c.fill(); }), P = u.dr(c => { c.beginPath(); c.moveTo(-R, H / 2); c.lineTo(-R, -H / 2 + R); c.arc(0, -H / 2 + R, R, Math.PI, 0); c.lineTo(R, H / 2); c.closePath(); c.fill(); }), V = arco(fw - 5, fh - 5, 0, y), f = [], ho = [], yc = -H / 2 + R, lh = Math.min(6.4, R * 0.1);
      for (const [s, fin] of [[-1, 104], [1, 82]]) { const n = Math.max(5, Math.round((fin - 20) * Math.PI / 180 / 0.165)); for (let i = 0; i < n; i++) { const t = i / (n - 1), g = (20 + t * (fin - 20)) * Math.PI / 180, q = R * (i % 2 ? 0.965 : 0.9), h = Math.min(16, R * 0.23) * (0.8 + 0.28 * Math.sin(Math.PI * t)) * (i % 2 ? 0.86 : 1); f.push([s * Math.sin(g) * q, yc - Math.cos(g) * q, h, s * g * 0.5 + (i % 3 - 1) * 0.42, i % 2]); if (i % 2 === 0) for (const d of [-1, 1]) ho.push([s * Math.sin(g + 0.07) * (R * 0.93 + d * lh * 1.15), yc - Math.cos(g + 0.07) * (R * 0.93 + d * lh * 1.15), s * (g + d * 0.9)]); } }
      const cz = (k, e) => u.dr(c => { for (const [x, yy, h, g, m] of f) if (m === k) { c.save(); c.translate(x, yy); c.rotate(g); c.translate(0, h / 2); mesaCorazon(c, h); c.restore(); } }), c0 = cz(0), c1 = cz(1), cs = or(sub(c0, u.gordo(c1, 0.55)), c1), to = or(c0, c1), hj = u.dr(c => { for (const [x, yy, g] of ho) { c.save(); c.translate(x, yy); c.rotate(g); c.beginPath(); c.moveTo(-lh, 0); c.quadraticCurveTo(0, -lh, lh, 0); c.quadraticCurveTo(0, lh, -lh, 0); c.fill(); c.restore(); } });
      const li = sub(u.gordo(V, 3.4), u.gordo(V, 2)), y0 = y + fh / 2 + 2.4, d2 = String(p.fecha2 || '').trim(), y1 = d2 ? H / 2 - 9.4 : H / 2 - 3; return { S: or(P, u.gordo(or(to, hj), 0.9)), A: or(li, cs, u.t(u.r(-W / 2 + 5, y0, W / 2 - 5, y1), p.texto), u.t(u.r(-W / 2 + 14, y1 + 1.2, W / 2 - 14, H / 2 - 3), d2, { f: 'nunito' })), B: sub(sub(hj, u.gordo(to, 0.55)), u.gordo(V, 4.4)), cuelga: [0, -H / 2 + 7], pie: W * 0.62, fotos: [{ x: 0, y, w: fw, h: fh, ven: V, arco: rec }], vuela: 8, nota: recNota(fw, fh, 1) + (rec ? ' La foto va recortada en arco: pon la plantilla encima, marca el borde y córtala.' : '') }; } },
  mcorazon: { mm: true, tam: p => { const m = REC_MAR.corazon(p); return [m.W, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, y, hv } = REC_MAR.corazon(p), S = u.cor(0, 0, H), V = recCorEn(u.F, 0, y, hv), I = u.flaco(S, 3), Z = sub(sub(u.flaco(S, 7), u.gordo(V, 5)), u.r(-W, -H, W, y)), g = 50; return { S, A: or(sub(I, u.flaco(I, 1.4)), sub(u.gordo(V, 3.2), u.gordo(V, 1.6))), B: or(u.t(and(Z, u.r(-W, -H, -2, H)), p.nombre1, { giro: g, max: 22 }), u.t(and(Z, u.r(2, -H, W, H)), p.nombre2, { giro: -g, max: 22 })), pie: Math.min(70, W * 0.34), sube: H * 0.13, cuelga: [0, -H * 0.27], fotos: [{ x: 0, y, w: fw, h: fh, ven: V }], nota: recNota(fw, fh, 1) }; } },
  mduo: { mm: true, tam: p => { const m = REC_MAR.duo(p); return [m.W, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, x, y } = REC_MAR.duo(p), S = u.r(-W / 2, -H / 2, W / 2, H / 2, 8), vs = [-1, 1].map(s => u.rc(s * x, y, fw - 5, fh - 5, 5)), y1 = y + recTa(fh) / 2; return { S, A: or(...vs.map(v => sub(u.gordo(v, 3), u.gordo(v, 1.4)))), B: or(p.corazoncito ? sub(u.cor(0, y, 21), or(...vs.map(v => u.gordo(v, 0.2)))) : u.nada, ...[p.nombre1, p.nombre2].map((n, i) => u.t(u.r(i ? 5 : -W / 2 + 6, y1 + 1, i ? W / 2 - 6 : -5, H / 2 - 5), n, { max: 22 }))), cuelga: [0, -H / 2 + 6], pie: W * 0.72, fotos: [-1, 1].map((s, i) => ({ x: s * x, y, w: fw, h: fh, ven: vs[i] })), nota: recNota(fw, fh, 2) }; } },
  minsta: { mm: true, tam: p => { const m = REC_MAR.insta(p); return [m.W + 16, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, y } = REC_MAR.insta(p), P = u.r(-W / 2, -H / 2, W / 2, H / 2, 2), V = u.rc(0, y, fw - 5, fh - 5, 1), cinta = p.cinta ? u.dr(c => { c.translate(-W / 2 + 7.5, -H / 2 + 7); c.rotate(-0.72); const l = 17, a = 5.4; c.beginPath(); c.moveTo(-l, -a); for (let i = 1; i < 8; i++) c.lineTo(l + (i % 2 ? -1.4 : 0), -a + i * 2 * a / 8); c.lineTo(l, a); c.lineTo(-l, a); for (let i = 1; i < 8; i++) c.lineTo(-l + (i % 2 ? 1.4 : 0), a - i * 2 * a / 8); c.closePath(); c.fill(); }) : u.nada, y0 = y + fh / 2 + 1.5, al = H / 2 - y0, co = p.corazoncito ? Math.min(9, al * 0.36) : 0; return { S: or(P, cinta), A: or(sub(cinta, u.gordo(V, 1)), co ? u.cor(W / 2 - 6 - co / 2, y0 + al / 2, co) : u.nada), B: u.t(u.r(-W / 2 + 6, y0 + 1, W / 2 - (co ? 9 + co : 6), H / 2 - 2.5), p.texto, { max: al * 0.8 }), cuelga: [0, -H / 2 + 5.2], pie: W * 0.66, fotos: [{ x: 0, y, w: fw, h: fh, ven: V }], vuela: 8, nota: recNota(fw, fh, 1) }; } },
  msinfin: { mm: true, tam: p => { const m = REC_MAR.sinfin(p); return [m.W, m.H]; }, dib: (p, u) => { const { d, R, x, c: r1, yc, c2, y2, W } = REC_MAR.sinfin(p), T = R / (R + r1), T2 = R / (R + c2), dos = r => or(u.d(-x, 0, r), u.d(x, 0, r)), S = or(dos(R), sub(sub(u.dr(c => { c.beginPath(); c.moveTo(-x, 0); c.lineTo(-x * (1 - T), -yc * T); c.lineTo(x * (1 - T), -yc * T); c.lineTo(x, 0); c.lineTo(x * (1 - T2), y2 * T2); c.lineTo(-x * (1 - T2), y2 * T2); c.closePath(); c.fill(); }), u.d(0, -yc, r1)), u.d(0, y2, c2))), V = dos(d / 2 - 2.5), I = u.flaco(S, 1.8), ym = -(yc - r1), yb = y2 - c2, co = Math.min(13, R * 0.34), Z = sub(sub(u.flaco(S, 4.6), u.gordo(V, 4.4)), u.r(-W, -R, W, ym + 6 + co)); return { S, A: or(sub(I, u.flaco(I, 1.1)), sub(u.gordo(V, 2.9), u.gordo(V, 1.7)), u.cor(0, ym + 4.6 + co / 2, co), u.t(and(Z, u.r(-R * 0.95, 0, R * 0.95, R)), p.texto, { l: 1 })), cuelga: [0, ym + 6], pie: R * 1.7, sube: Math.max(4, R - yb + 3), fotos: [-1, 1].map(s => ({ x: s * x, y: 0, d, ven: u.d(s * x, 0, d / 2 - 2.5) })), nota: `Las dos fotos se recortan en redondo, de ${amoMm(d)} mm. ` + recMeter(2) }; } },
  mcarrete: { mm: true, tam: p => { const m = REC_MAR.carrete(p); return [m.W, m.H]; }, dib: (p, u) => { const { fw, fh, n, W, H, y } = REC_MAR.carrete(p), k = Math.round(H / 8.6), pa = H / k, ag = u.dr(c => { for (let i = 0; i < k - 0; i++) for (const s of [-1, 1]) { const cy = -H / 2 + pa * (i + 0.5); K.roundRect(c, s * (W / 2 - 4.6) - 1.9, cy - 2.2, 3.8, 4.4, 0.9); } c.fill(); }), yb = y(n - 1) + fh / 2 + 3, vs = Array.from({ length: n }, (_, i) => u.rc(0, y(i), fw - 5, fh - 5, 1.6)); return { S: sub(u.r(-W / 2, -H / 2, W / 2, H / 2, 2), ag), A: or(u.t(u.r(-W / 2 + 19, yb, W / 2 - 19, H / 2 - 2.4), p.texto), ...(p.lineas ? vs.map(v => sub(u.gordo(v, 2.3), u.gordo(v, 1.1))) : [])), B: String(p.texto || '').trim() ? or(...[-1, 1].map(s => u.cor(s * (W / 2 - 13), (yb + H / 2 - 2.4) / 2, 7))) : u.nada, cuelga: [0, -H / 2 + 5.6], pie: W * 0.8, fotos: vs.map((ven, i) => ({ x: 0, y: y(i), w: fw, h: fh, ven })), nota: (n < recMarN(p) ? `Con esas fotos solo ${n > 1 ? 'caben ' + n : 'cabe una'}. ` : '') + recNota(fw, fh, n) }; } },
  mcasa: { mm: true, tam: p => { const m = REC_MAR.casa(p); return [m.W + 14, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, tej, fs } = REC_MAR.casa(p), yt = -H / 2, m = tej / (W / 2), gt = 6.4, a = W / 2 + 6, cu = u.dr(c => { c.beginPath(); c.moveTo(-W / 2, H / 2); c.lineTo(-W / 2, yt + tej); c.lineTo(0, yt); c.lineTo(W / 2, yt + tej); c.lineTo(W / 2, H / 2); c.closePath(); c.fill(); }), te = u.dr(c => { c.beginPath(); c.moveTo(0, yt); c.lineTo(a, yt + a * m); c.lineTo(a, yt + a * m + gt); c.lineTo(0, yt + gt * 1.12); c.lineTo(-a, yt + a * m + gt); c.lineTo(-a, yt + a * m); c.closePath(); c.fill(); }), xc = W * 0.29, chi = or(u.r(xc - 5, yt + 1, xc + 5, yt + xc * m + 9), u.r(xc - 6.6, yt + 1, xc + 6.6, yt + 5.6)), vs = fs.map(([x, y]) => u.rc(x, y, fw - 5, fh - 5, 1)), yu = Math.max(...fs.map(q => q[1])) + fh / 2; return { S: or(cu, te, chi), A: or(te, chi, u.cor(0, yt + tej * 0.62, tej * 0.36), u.t(u.r(-W / 2 + 6, yu + 3.4, W / 2 - 6, H / 2 - 3), p.texto, { max: 13 }), ...vs.map((v, i) => sub(or(u.gordo(v, 1.9), u.r(fs[i][0] - fw / 2 - 1.6, fs[i][1] + fh / 2 - 1.4, fs[i][0] + fw / 2 + 1.6, fs[i][1] + fh / 2 + 1.2, 0.6)), u.gordo(v, 0.6)))), cuelga: [0, yt + tej * 0.4], pie: W * 0.8, fotos: fs.map(([x, y], i) => ({ x, y, w: fw, h: fh, ven: vs[i] })), nota: recNota(fw, fh, 4) }; } },
  mcamara: { mm: true, tam: p => { const m = REC_MAR.camara(p); return [m.W, m.H]; }, dib: (p, u) => { const { d, L, bh, W, H, x, y } = REC_MAR.camara(p), yt = H / 2 - bh, V = u.d(x, y, d / 2 - 2.5), an = sub(u.d(x, y, L / 2 - 0.6), u.gordo(V, 1.6)), rm = (L / 2 - 0.6 + d / 2 - 0.9) / 2, mar = u.dr(c => { for (let i = 0; i < 24; i++) { const g = i * Math.PI / 12; const l = i % 6 ? 1.7 : 2.6; c.lineWidth = i % 6 ? 1 : 1.5; c.beginPath(); c.moveTo(x + Math.cos(g) * (rm - l), y + Math.sin(g) * (rm - l)); c.lineTo(x + Math.cos(g) * (rm + l), y + Math.sin(g) * (rm + l)); c.stroke(); } }), S = or(u.r(-W / 2, yt, W / 2, H / 2, 9), u.r(x - L * 0.27, -H / 2, x + L * 0.27, yt + 6, 3), u.r(-W / 2 + 12, yt - 6, -W / 2 + 32, yt + 6, 2)), fl = u.r(x - L * 0.27 + 3.4, -H / 2 + 3.2, x + L * 0.27 - 3.4, yt - 1.6, 1.2), ban = sub(u.r(-W / 2, yt + 11, W / 2, yt + 16), u.d(x, y, L / 2 + 1)), xi = (-W / 2 + x - L / 2) / 2 - 0.5, hu = (x - L / 2) + W / 2, co = Math.min(12, hu * 0.42); return { S, A: or(sub(an, u.gordo(mar, 0.22)), fl, u.r(-W / 2 + 15, yt - 3.6, -W / 2 + 29, yt - 1, 0.8), u.t(and(u.r(-W / 2 + 5, yt + 24 + co, xi + hu / 2, H / 2 - 7), sub(u.r(-W, -H, W, H), u.d(x, y, L / 2 + 2.4))), p.texto, { giro: -90, l: 1 })), B: or(ban, mar, u.cor(xi, yt + 19.5 + co / 2, co)), cuelga: [0, yt + 2], pie: W * 0.62, px: x * 0.4, fotos: [{ x, y, d, ven: V }], nota: `La foto se recorta en redondo, de ${amoMm(d)} mm. ` + recMeter(1) }; } },
  mtele: { mm: true, tam: p => { const m = REC_MAR.tele(p); return [m.W, m.H]; }, dib: (p, u) => { const { fw, fh, W, H, bh, ant, x, y } = REC_MAR.tele(p), yt = H / 2 - bh, V = u.rc(x, y, fw - 5, fh - 5, 7), xa = Math.min(W * 0.26, ant * 0.9), va = u.dr(c => { c.lineWidth = 4.4; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 3, yt + 2); c.lineTo(s * xa, -H / 2 + 4); c.stroke(); } }), bo = r => or(u.d(-xa, -H / 2 + 4.2, r), u.d(xa, -H / 2 + 4.2, r)), S = or(u.r(-W / 2, yt, W / 2, H / 2, 9), va, bo(4.2), u.dr(c => { c.beginPath(); c.ellipse(0, yt + 1, 13, 7, 0, 0, 7); c.fill(); })), xb = (x + fw / 2 + W / 2) / 2 + 1, ys = y - fh / 2 + 8, man = (yy, g) => sub(u.d(xb, yy, 5), u.dr(c => { c.translate(xb, yy); c.rotate(g); K.roundRect(c, -0.8, -4, 1.6, 5.2, 0.5); c.fill(); })), alt = u.dr(c => { for (let i = 0; i < 5; i++) { const yy = ys + 24 + i * 3.4; if (yy < y + fh / 2 - 1) K.roundRect(c, xb - 5, yy, 10, 1.3, 0.6); } c.fill(); }), y0 = y + fh / 2 + 2.8; return { S, A: or(sub(u.gordo(V, 3.8), u.gordo(V, 2)), bo(3.1), man(ys, 0.5), man(ys + 13, -0.8), u.t(u.r(-W / 2 + 9, y0, W / 2 - 9, H / 2 - 4), p.texto)), B: alt, cuelga: [0, yt + 5.4], pie: W * 0.6, fotos: [{ x, y, w: fw, h: fh, ven: V }], nota: recNota(fw, fh, 1) }; } },
};
/* ---- cajas de recuerdo: tapa que se posa y se centra sola (cono a 45°, sin soportes) ---- */
/* caja y tapa con la misma forma. zT: cara de arriba de la tapa tal como se imprime; zM: a qué altura queda montada */
function recCaja(p, F, S, alto) {
  const w = +p.pared || 2.4, x = 0.8, hol = p.holgura, kk = 0.75, eT = w + x + 0.1, nS = Math.ceil((eT + hol) / kk / 0.2), zT = 2 + nS * 0.2 - 0.02 + 2.4, asiento = (w - 0.8) / kk, hB = alto - (zT - 2 - asiento - hol / kk); if (hB < 12) throw new Error('Tan baja no cabe nada: sube el alto.');
  /* los contornos se separan con curvas exactas, no con píxeles: así el cono sale liso y la tapa no roza */
  const k = K.keep, cS = k(k(new (K.mf().CrossSection)(K.traceLoops(F, S), 'Positive')).simplify(0.04)), of = (c, d) => Math.abs(d) < 0.001 ? c : k(k(c.offset(d, 'Round', 2, 72)).simplify(0.02)), pr = (c, z0, z1) => k(k(c.extrude(z1 - z0)).translate([0, 0, z0])), cO = of(cS, x), cI = of(cS, -w), tap = of(cI, -hol), zM = hB - asiento - 2 - hol / kk + 0.2;
  const nA = Math.round(asiento / 0.2), cuerpo = K.subtract(K.union([...Array.from({ length: 6 }, (_, i) => pr(of(cS, -0.9 + (i + 0.5) * 0.15), i * 0.2 - (i ? 0.01 : 0), (i + 1) * 0.2)), pr(cS, 1.19, hB)]), pr(cI, 2, hB + 1), K.union(Array.from({ length: nA }, (_, i) => pr(of(cI, (i + 0.5) / nA * (w - 0.8) + 0.04), hB - asiento + asiento * i / nA - 0.005, hB + asiento * (i + 1) / nA - asiento + (i === nA - 1 ? 0.5 : 0)))));
  const tapa = K.union([pr(tap, 0, 2), ...Array.from({ length: nS }, (_, i) => pr(k(of(tap, (i + 0.5) * 0.2 * kk).intersect(cO)), 2 + i * 0.2 - 0.01, 2 + (i + 1) * 0.2)), ...[[0, zT - 0.8], [0.06, zT - 0.6], [0.16, zT - 0.4], [0.34, zT - 0.2], [0.6, zT]].map(([d, z], i, q) => pr(of(cO, -d), i ? q[i - 1][1] - 0.01 : 2 + nS * 0.2 - 0.02, z))]);
  return { cuerpo, tapa, O: dilate(F, S, x), I: erode(F, S, w), hB, zT, zM, dentro: zM - 2 };
}
const recTapaEn = (p, zM, W) => p.ver === 'cerrada' ? [MESA_RECTO, [0, 0, zM]] : [MESA_RECTO, [W + 12, 0, 0]];
const recMarcoCaja = (W, D) => { const m = Math.max(W, D) + 6; return frame(W + 6, D + 6, { margin: 2, res: Math.min(8, 1200 / m), maxPx: 1300 }); };
/* letras que rodean un cilindro de radio R por delante, metidas «den» y saliendo «sal» */
const recCurva = (G, M, R, zc, den, sal) => K.keep(K.keep(K.maskSolid(G, M, -den, sal).refineToLength(1.4)).warp(v => { const a = v[0] / R, r = R + v[2], z = v[1]; v[0] = r * Math.sin(a); v[1] = -r * Math.cos(a); v[2] = z + zc; }));
/* rosa vista desde arriba: pisos de pétalos cada vez más pequeños */
function recRosa(F, R, n, dz) {
  const P = []; for (let i = 0; i < n; i++) { const r = R * Math.pow(1 - i / n, 0.86), k = i < n - 3 ? 6 : i < n - 1 ? 4 : 3, g0 = i * 0.71; let M = F.draw(c => { for (let j = 0; j < k; j++) { c.save(); c.rotate(g0 + j * 2 * Math.PI / k); c.beginPath(); c.ellipse(r * 0.5, 0, r * 0.5, r * Math.min(0.56, 2.9 / k), 0.16, 0, 7); c.fill(); c.restore(); } }); if (P.length) M = and(M, erode(F, P[P.length - 1].M, 0.9)); if (!K.count(M)) break;
    P.push({ M, raya: r > 9 ? F.draw(c => { c.lineWidth = 0.8; c.lineCap = 'round'; for (let j = 0; j < k; j++) { c.save(); c.rotate(g0 + (j + 0.5) * 2 * Math.PI / k); c.beginPath(); c.moveTo(r, r * 0.04); c.quadraticCurveTo(r * 0.82, -r * 0.1, r * 0.55, r * 0.05); c.stroke(); c.restore(); } }) : null }); }
  const l = P.map((q, i) => K.keep(regCuerpo(F, q.raya ? sub(q.M, P[i + 1] ? sub(q.raya, dilate(F, P[i + 1].M, 1.1)) : q.raya) : q.M, dz + (i ? 0.02 : 0), 0.7).translate([0, 0, i * dz - (i ? 0.02 : 0)])));
  const r = Math.max(2.4, R / n * 0.9), z = P.length * dz; l.push(K.maskSolid(F, and(P[P.length - 1].M, F.draw(c => { c.lineWidth = Math.max(0.9, r * 0.24); c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * 0.17, q = r * 0.12 + r * 0.075 * a; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.stroke(); })), z - 0.72, z + 0.6)); return { s: K.union(l.filter(Boolean)), h: z + 0.6 };
}
/* con p.pomo es un bote: en la tapa, en vez de la rosa, lleva un pomo de corazón */
function gRecCajaRosa(p) {
  mesaCSG(); const W = p.ancho, R = W / 2, sc = regSaco(), F = recMarcoCaja(W, W), S = F.disk(0, 0, R), q = recCaja(p, F, S, p.alto), color = p.letras !== 'grabadas' && !p.uno, w2 = 2 * (+p.pared || 2.4); let cu = q.cuerpo; const cb = [], t = String(p.texto || '').trim(), t2 = String(p.texto2 || '').trim();
  if (t || t2) { const la = Math.min(2 * R * 1.02, 200), al = q.hB - 10, G = frame(la + 4, al + 4, { margin: 1, res: 8, maxPx: 1300 }), Z = G.rectC(0, 0, la, al), zc = q.hB / 2 + 0.6; recCara(p, G, G.rectC(0, 0, la, al), 1, 'Alrededor de la caja, desenrollado', { lim: () => Z }); const dos = t && t2, corte = -al / 2 + al * 0.62;
    [[t, 'n1', dos ? and(Z, G.rect(-G.W, -G.H, G.W, corte)) : Z], [t2, 'n2', dos ? and(Z, G.rect(-G.W, corte + 0.8, G.W, G.H)) : Z]].forEach(([s, id, Zt], i) => { const M = recTx(p, sc, G, id, 2, s, Zt, { max: q.hB * (dos ? (i ? 0.17 : 0.24) : 0.3) }); if (!M) return; cu = K.subtract(cu, recCurva(G, M, R, zc, color ? 0.8 : 0.7, 0.6)); if (color) cb.push(regCap(p, i ? 'Letras de debajo' : 'Letras', recCurva(G, M, R, zc, 0.8, 0.1), M.c)); }); }
  sc.pon('Caja', cb.length > 0, mesaObj('Caja', [regCap(p, 'Caja', cu, 1), ...cb], amoTumbada));
  const r1 = R * 0.84, ro = p.pomo ? (() => { const h = Math.max(9, R * 0.36), C = recCorEn(F, 0, 0, R * 0.5), n = Math.ceil(R * 0.2 / 0.2); return { h, s: K.union([K.maskSolid(F, F.disk(0, 0, R * 0.16), 0, h * 0.4 + 0.1), ...Array.from({ length: n }, (_, i) => K.maskSolid(F, and(C, F.disk(0, 0, R * 0.155 + i * 0.16)), h * 0.12 + i * 0.2 - 0.01, h * 0.12 + (i + 1) * 0.2)), K.keep(regCuerpo(F, C, h * 0.88 - n * 0.2 + 3, 1.4).translate([0, 0, h * 0.12 + n * 0.2 - 0.01]))]) }; })() : recRosa(F, r1, Math.max(5, Math.min(9, Math.round(r1 / 5.4))), 2.4), ct = [regCap(p, 'Tapa', q.tapa, p.pomo ? 2 : 1), regCap(p, p.pomo ? 'Pomo' : 'Rosa', K.keep(ro.s.translate([0, 0, q.zT])), 2)];
  if (p.hojas) { const base = F.draw(c => { for (const g of [-0.5, 1.75, 3.7]) { c.save(); c.rotate(g); c.beginPath(); c.moveTo(R * 0.5, -R * 0.2); c.quadraticCurveTo(R * 0.86, -R * 0.26, R * 0.985, 0); c.quadraticCurveTo(R * 0.86, R * 0.26, R * 0.5, R * 0.2); c.closePath(); c.fill(); c.restore(); } }), ner = F.draw(c => { c.lineWidth = 0.7; for (const g of [-0.5, 1.75, 3.7]) { c.save(); c.rotate(g); c.beginPath(); c.moveTo(R * 0.6, 0); c.lineTo(R * 0.93, 0); c.stroke(); c.restore(); } }), hj = K.subtract(K.maskSolid(F, and(sub(base, ner), erode(F, q.O, 1)), q.zT, q.zT + 1.6), ct[1] && K.keep(ro.s.translate([0, 0, q.zT]))); ct.push(regCap(p, 'Hojas', hj, 3)); }
  sc.pon('Tapa', true, mesaObj('Tapa', ct, recTapaEn(p, q.zM, W))); return regFin(sc, p, W, W, `Cerrada mide ${amoMm(W + 1.6)} de ancho y ${amoMm(p.alto + ro.h)} mm de alto con ${p.pomo ? 'el pomo' : 'la rosa'}. Por dentro: ${amoMm(W - w2)} de ancho y ${amoMm(q.dentro)} mm de alto.`, { como: ' La caja se imprime de pie y la tapa con ' + (p.pomo ? 'el pomo' : 'la rosa') + ' hacia arriba, sin soportes.' + (cb.length ? ' Las letras de alrededor cambian de color en cada capa: hace falta AMS.' : p.pomo ? '' : ' Hace falta AMS para las hojas.') });
}
/* caja de tapa plana con dibujo: cada diseño devuelve la forma, lo que va en Color 2 (A) y en Color 3 (B), lo que se graba (G) y los tabiques */
function gRecCajaPlana(p, dis) {
  mesaCSG(); const sc = regSaco(), [W, D] = dis.tam(p), F = recMarcoCaja(W, D), S = dis.forma(F, p, W, D), q = recCaja(p, F, S, p.alto), ca = recCara(p, F, q.O, 1, 'La tapa'), u = { t: (Z, s, o = {}) => F.el(s, z => !String(s || '').trim() ? F.blank() : regChica(sc, regTexto(F, Z, s, z.f || p.fuente, { tam: p.tamTexto, lineas: o.l || 1, max: o.max })) || F.blank()), Z: erode(F, q.O, 3), W, D, dr: F.draw, sc }, d = dis.dib(F, p, u), lim = erode(F, q.O, 1.2), re = p.relieve || 0.8, mov = ca.els.filter(e => !e.no && K.count(e.M) && (e.mu || +e.q.c)), tapaT = mov.length && dilate(F, or(...mov.map(e => e.M)), 0.5);
  let cu = q.cuerpo; const ta = d.tabique && and(d.tabique, dilate(F, q.I, 0.4)); if (ta && K.count(ta)) cu = K.union([cu, K.maskSolid(F, ta, 1.9, q.zM - 0.4)]); sc.pon('Caja', false, mesaObj('Caja', [regCap(p, 'Caja', cu, 1)], amoTumbada));
  let tp = q.tapa; if (d.G) tp = K.subtract(tp, K.maskSolid(F, and(tapaT ? sub(d.G, tapaT) : d.G, q.O), q.zT - 0.6, q.zT + 1)); const ct = [regCap(p, 'Tapa', tp, 1)]; let B = d.B && and(d.B, lim), A = d.A && and(B ? sub(d.A, dilate(F, B, 0.15)) : d.A, lim);
  /* los textos movidos o cambiados de color van por encima del dibujo */
  const re0 = recReparte(ca.els, [[d.A2, 2, 'x'], [d.B, 3, 'b'], [d.A, 2, 'a']], 1); if (tapaT) { if (A) A = sub(A, tapaT); if (B) B = sub(B, tapaT); if (d.A2) d.A2 = sub(d.A2, tapaT); for (const e of mov) if (e.c > 1) { const M = and(e.M, lim); if (K.count(M)) ct.push(regRel(p, 'Texto: ' + e.et.slice(0, 20), F, M, q.zT, q.zT + re, e.c)); } } if (REC_V.px) { ca.els = re0.els; ca.deco = [[d.G && and(d.G, q.O), 0], [A, 2], [B, 3], [d.A2, 2]]; }
   if (A && K.count(A)) ct.push(regRel(p, 'Dibujo', F, A, q.zT, q.zT + re, 2)); if (B && K.count(B)) ct.push(regRel(p, 'Detalles', F, B, q.zT, q.zT + re, 3)); if (d.A2) ct.push(regRel(p, 'Dibujo de encima', F, d.A2, q.zT + re, q.zT + 2 * re, 2));
  sc.pon('Tapa', true, mesaObj('Tapa', ct, recTapaEn(p, q.zM, W))); const b = bbox(F, q.O), i = bbox(F, q.I); return regFin(sc, p, b.bw, b.bh, `Cerrada mide ${amoMm(b.bw)} × ${amoMm(b.bh)} × ${amoMm(p.alto)} mm. Por dentro: ${amoMm(i.bw)} × ${amoMm(i.bh)} y ${amoMm(q.dentro)} mm de alto.` + (d.nota || ''), { como: ' Se imprime tal cual, con el dibujo de la tapa hacia arriba y sin soportes.' + (A && K.count(A) && B && K.count(B) ? ' El dibujo lleva dos colores a la misma altura: hace falta AMS.' : '') });
}
const recSello = (c, r) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = i * Math.PI / 45, q = r * (0.9 + 0.075 * Math.sin(7 * a) + 0.025 * Math.sin(3 * a + 1)); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); };
const recCorEn = (F, x, y, h, g = 0) => F.draw(c => { c.translate(x, y); c.rotate(g); c.translate(0, h * 0.5); mesaCorazon(c, h); });
const REC_CAJA = {
  tesoros: { tam: p => [p.ancho, p.fondo], forma: (F, p, W, D) => F.rectC(0, 0, W, D, Math.min(12, D * 0.14)), dib: (F, p, u) => { const { W, D } = u, a = W * 0.36, y = t => Math.sin(t * Math.PI) * -D * 0.05 + t * -D * 0.03, n = Math.max(5, Math.round(W / 20)), lh = Math.min(D * 0.17, W * 0.1), tallo = F.draw(c => { c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 15 - 1; c[i ? 'lineTo' : 'moveTo'](t * a, y(t)); } c.stroke(); }), hoj = [], bay = []; for (let i = 0; i < n; i++) { const t = -0.86 + i * 1.8 / (n - 1), s = i % 2 ? 1 : -1; hoj.push([t * a, y(t), s]); hoj.push([t * a + a * 0.09, y(t + 0.09), -s]); if (i % 2 && i < n - 1) bay.push([t * a + a * 0.26, y(t + 0.26) + s * -3.4]); }
      const H = F.draw(c => { for (const [x, yy, s] of hoj) { c.save(); c.translate(x, yy); c.rotate(s > 0 ? 0.95 : -0.95); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(lh * 0.2, -lh * 0.42, lh * 0.85, -lh * 0.42, lh, 0); c.bezierCurveTo(lh * 0.85, lh * 0.42, lh * 0.2, lh * 0.42, 0, 0); c.fill(); c.restore(); } }), C = or(F.blank(), ...bay.map(([x, yy]) => recCorEn(F, x, yy, 5.4))), B = sub(or(tallo, H), dilate(F, C, 0.5)), hu = dilate(F, or(B, C), 1.2), k = Math.max(1, Math.round(p.huecos || 1)), ta = k > 1 ? or(...Array.from({ length: k - 1 }, (_, i) => F.rectC(-W / 2 + (+p.pared || 2.4) + (W - 2 * (+p.pared || 2.4)) * (i + 1) / k, 0, 1.6, D))) : null;
      return { B, A: or(C, u.t(sub(and(u.Z, F.rect(-W * 0.42, -D, W * 0.42, -D * 0.13)), hu), p.tapa, { max: D * 0.26 }), u.t(sub(and(u.Z, F.rect(-W * 0.42, D * 0.15, W * 0.42, D)), hu), p.abajo, { max: D * 0.16 })), tabique: ta, nota: k > 1 ? ` Lleva ${k} huecos.` : '' }; } },
  carta: { tam: p => [p.ancho, p.fondo], forma: (F, p, W, D) => F.rectC(0, 0, W, D, 5), dib: (F, p, u) => { const { W, D } = u, cy = -D * 0.04, r = Math.min(D * 0.17, 24), G = sub(F.draw(c => { c.lineWidth = 1.1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * W / 2, -D / 2 + 1); c.lineTo(0, cy + r * 0.3); c.stroke(); c.beginPath(); c.moveTo(s * W / 2, D / 2 - 1); c.lineTo(s * r * 0.9, cy + r * 0.4); c.stroke(); } }), F.blank()), en = f => F.draw(c => { c.translate(0, cy); f(c); }), se = en(c => recSello(c, r)), aro = sub(se, en(c => recSello(c, r * 0.74))), cor = recCorEn(F, 0, cy, r * 0.82), Zt = and(and(u.Z, F.draw(c => { c.beginPath(); c.moveTo(0, cy); c.lineTo(W / 2, D / 2); c.lineTo(-W / 2, D / 2); c.closePath(); c.fill(); })), sub(F.rect(-W, cy + r + 1, W, D), dilate(F, G, 1.6)));
      return { G: sub(G, dilate(F, se, 0.4)), A: se, A2: or(aro, cor), B: u.t(Zt, p.tapa, { max: D * 0.15 }), nota: p.ancho >= 171 && p.fondo >= 123 ? ' Cabe un sobre C6 (162 × 114 mm).' : '' }; } },
  dos: { tam: p => [p.ancho, p.ancho * 0.66], forma: (F, p, W) => { const h = W * 0.55; return dilate(F, erode(F, close(F, or(recCorEn(F, -W * 0.216, 0, h, -0.1), recCorEn(F, W * 0.216, 0, h, 0.1)), 3), 4), 4);   /* puntas y rincones redondos: así el cono de la tapa llega a todas partes */ }, dib: (F, p, u) => { const { W } = u, h = W * 0.55, L = recCorEn(F, -W * 0.216, 0, h, -0.1), Q = recCorEn(F, W * 0.216, 0, h, 0.1), m = 3, a = K.open(F, erode(F, L, m), 1.6), b = K.open(F, sub(erode(F, Q, m), dilate(F, L, 0.9)), 1.2), t1 = u.t(and(erode(F, a, 3), F.rect(-W, -h * 0.34, W, h * 0.2)), p.nombre1), t2 = u.t(and(erode(F, b, 3), F.rect(-W, -h * 0.34, W, h * 0.2)), p.nombre2), T2 = dilate(F, t2, 0.15); return { A: or(sub(a, t1), t2), B: sub(b, T2), tabique: p.separa ? sub(dilate(F, L, 0), erode(F, L, 1.6)) : null, nota: p.separa ? ' Un tabique separa los dos corazones.' : '' }; } },
};
/* caja tallada: caras de diamante hechas con anillos de puntos y su envolvente. La tapa se imprime boca abajo */
function gRecCajaDiamante(p) {
  mesaCSG(); const W = p.ancho, R = W / 2, n = 10, A = p.alto, h = A * 0.53, hL = A - h, t = +p.pared || 2.8, gra = p.letras === 'grabadas' || p.uno, sc = regSaco(), C = Math.cos(Math.PI / n), hol = p.holgura / C, an = (r, z, g = 0) => Array.from({ length: n }, (_, i) => { const a = (i + g) * 2 * Math.PI / n + Math.PI / 2; return [Math.max(1, r) * Math.cos(a), Math.max(1, r) * Math.sin(a), z]; }), pr = (r, z0, z1, r1 = r) => regHull([...an(r, z0), ...an(r1, z1)]); if (R < 24 || h < 20) throw new Error('Tan pequeña no cabe nada: sube el tamaño.');
  const cuenco = (H, rb, d, zf) => regHull([...an(rb - d, zf, 0), ...an(R * 0.87 - d, H * 0.5, 0.5), ...an(R - d, H, 0)]), rb = R * 0.52, rt = R * 0.58, tap = 3, ri = R - t;
  let ba = K.subtract(cuenco(h, rb, 0, 0), cuenco(h, rb, t, 2.4), pr(ri, h - 0.01, h + 1)); const labio = K.subtract(K.union([pr(ri + 0.5, h - 4.2, h), pr(ri - hol, h - 0.1, h + tap)]), pr(ri - 1.8, h - 5, h + 9), pr(ri + 0.6, h - 4.3, h - 1.8, ri - 1.8)); ba = K.union([ba, K.intersect(labio, K.union([cuenco(h, rb, 0.6, 0.6), pr(ri, h - 0.2, h + 9)]))]); sc.pon('Caja', false, mesaObj('Caja', [regCap(p, 'Caja', ba, 3)], amoTumbada));
  let ta = K.subtract(cuenco(hL, rt, 0, 0), cuenco(hL, rt, t, 2.6), pr(ri, hL - tap - 0.5, hL + 1)); const ct = [], s = String(p.tapa || '').trim(); if (s) { const F = regMarco(2 * rt + 2, 2 * rt + 2), Z = F.disk(0, 0, rt * C - 2.4), ca = recCara(p, F, F.disk(0, 0, rt * C), 1, 'La tapa', { lim: () => F.disk(0, 0, rt * C - 1) }), M = recTx(p, sc, F, 'n1', 2, s, Z); if (M) { const V = regVoltea(F, M), e = gra ? 0.6 : 0.8; ta = K.subtract(ta, K.maskSolid(F, V, -1, e)); if (!gra) ct.push(regRel(p, 'Letras', F, V, 0, e, M.c)); } }
  const boca = [[1, 0, 0], [0, -1, 0], [0, 0, -1]]; sc.pon('Tapa', ct.length > 0, mesaObj('Tapa', [regCap(p, 'Tapa', ta, 1), ...ct], p.ver === 'cerrada' ? [boca, [0, 0, A]] : [boca, [W + 12, 0, hL]]));
  return regFin(sc, p, W, W, `Cerrada mide unos ${amoMm(W)} de ancho y ${amoMm(A)} mm de alto. La tapa entra en un labio de ${tap} mm.`, { como: ' La caja se imprime de pie y la tapa boca abajo, con las letras contra la cama. Las dos sin soportes.' });
}
/* ---- juntos para siempre: parejas de piezas ---- */
/* las mismas ayudas de dibujo que en gRec, para una rejilla cualquiera (k = mm por unidad) */
function recU(F, p, sc, k = 1, oy = 0, ox = 0) {
  const u = { F, k, ox, oy, p, sc, nada: F.blank(), r: (a, b, c, d, r = 0) => F.rect((a + ox) * k, (b + oy) * k, (c + ox) * k, (d + oy) * k, r * k), rc: (x, y, a, b, r = 0) => F.rectC((x + ox) * k, (y + oy) * k, a * k, b * k, r * k), d: (x, y, r) => F.disk((x + ox) * k, (y + oy) * k, r * k), dr: f => F.draw(c => { c.scale(k, k); c.translate(ox, oy); f(c); }), gordo: (m, a) => dilate(F, m, a * k), flaco: (m, a) => erode(F, m, a * k), aro: (m, a, g) => ring(F, a ? erode(F, m, a * k) : m, g * k), cor: (x, y, h, g = 0) => recCorEn(F, (x + ox) * k, (y + oy) * k, h * k, g), mm: (m, a) => a > 0 ? dilate(F, m, a) : erode(F, m, -a), esp: m => K.mirrorTo(F, m, 0, 0),
    /* trazo que cambia de grueso: puntos [x, y, radio] unidos con una curva suave */
    tubo: P => u.dr(c => { const n = P.length - 1, at = t => { const i = Math.min(n - 1, Math.floor(t)), f = t - i, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n, i + 2)]; return [0, 1, 2].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * f * f + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * f * f * f)); }; for (let i = 0; i <= n * 40; i++) { const [x, y, r] = at(i / 40); c.beginPath(); c.arc(x, y, Math.max(0.2, r), 0, 7); c.fill(); } }),
    t: (Z, s, o = {}) => { const haz = q => !String(s || '').trim() || !K.count(Z) ? F.blank() : regChica(sc, regTexto(F, Z, s, q.f || o.f || p.fuente, { tam: p.tamTexto, lineas: o.l || 1, giro: o.giro, max: o.max && o.max * k })) || F.blank(); return F.mueve ? F.el(s, haz, { g: (o.giro || 0) * Math.PI / 180, id: o.id }) : haz({}); } }; return u;
}
/* parejas de figuras gordas: se imprimen tumbadas y se quedan de pie solas. Cada pieza: { S, capas: [[máscara, color]…], c: color, nombre } */
function gRecJunto(p, dis) {
  mesaCSG(); const [w, h] = dis.tam, k = p.alto / h, sc = regSaco(), F = frame(w * k + 8, h * k + 8, { margin: 2, res: Math.min(9, 1150 / Math.max(w * k, h * k)), maxPx: 1300 }), u = recU(F, p, sc, k), e = p.grosor, H = h * k; amoCabe(w * k * (dis.media ? 0.6 : 0.5), H);
  F.mueve = true; const els = recSitios(F, p, k), L = dis.dib(p, u); let x0 = 1e9, x1 = -1e9; for (const q of L) { let S = and(q.S, F.rect(-F.W, -F.H, F.W, H / 2)); S = components(F, S, 4).sort((a, b) => K.count(b) - K.count(a))[0] || S; const E = erode(F, S, Math.max(0.35, p.canto)), cap = [regCap(p, q.nombre, regCuerpo(F, S, e, p.canto), q.c)]; let ya = F.blank(); const rp = recReparte(els, q.capas.map(([m, c], i) => [m, c, q.nom?.[i] || 'dibujo ' + (i + 1)]), q.c, S); if (REC_V.px) REC_V.caras.push({ F, S, c: q.c, nombre: q.nombre, k, els: rp.els, deco: rp.capas.slice().reverse() }); rp.capas.forEach(([m, c, n]) => { const M = and(sub(m, ya), E); ya = or(ya, dilate(F, m, 0.1)); if (K.count(M)) cap.push(regRel(p, q.nombre + ': ' + n, F, M, e, e + p.relieve, c)); });
    const b = bbox(F, S); x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1);
    /* se aguanta sola si el centro de peso cae dentro de lo que apoya */
    let a = 0, n = 0, pa = 1e9, pb = -1e9; const jf = Math.floor((H / 2 - 0.5) * F.res + F.h / 2); for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (S[j * F.w + i]) { a += i; n++; if (j === jf) { pa = Math.min(pa, i); pb = Math.max(pb, i); } } a /= n; if (a < pa + 2 * F.res || a > pb - 2 * F.res) sc.av.push(`«${q.nombre}» se puede volcar hacia un lado.`);
    sc.pon(dis.aparte ? q.nombre : 'Piezas', cap.length > 1, mesaObj(q.nombre, cap, [MESA_PIE, [0, e / 2, H / 2]])); }
  if (dis.sola) return regFin(sc, p, x1 - x0, H, `Mide ${amoMm(x1 - x0)} de ancho, ${amoMm(H)} de alto y ${amoMm(e)} mm de fondo. Se queda de pie sola.`, { capa: e });
  return regFin(sc, p, x1 - x0, H, `Juntas miden ${amoMm(x1 - x0)} de ancho, ${amoMm(H)} de alto y ${amoMm(e)} mm de fondo. Cada una se aguanta de pie sola.` + (dis.nota || ''), dis.ams ? { como: ' Se imprimen tumbadas y sin soportes. El dibujo lleva varios colores a la misma altura: hace falta AMS.' } : { capa: e });
}
const REC_JUN = {
  mitades: { tam: [104, 100], media: true, dib: (p, u) => { const C = or(u.dr(c => { c.translate(0, 45); mesaCorazon(c, 95); }), u.nada), cur = d => u.dr(c => { c.beginPath(); c.moveTo(-60, -60); c.lineTo(d, -60); c.lineTo(d, -34); c.bezierCurveTo(d, -22, d + 12, -16, d + 9, -1); c.bezierCurveTo(d + 6, 12, d - 8, 13, d - 6, 27); c.bezierCurveTo(d - 5, 35, d, 37, d, 43); c.lineTo(d, 60); c.lineTo(-60, 60); c.closePath(); c.fill(); }), pie = or(u.r(-36, 38, -0.6, 50, 2), u.r(-24, 24, -0.6, 44)), pd = u.esp(pie), T = or(C, pie, pd), h = 0.5 / u.k, a = and(T, cur(-h / 2)), b = sub(T, cur(h / 2)), za = and(u.flaco(and(C, a), 5), u.r(-50, -24, 60, 8)), zb = and(u.flaco(and(C, b), 5), u.r(-60, -24, 50, 8)); return [{ S: a, c: 1, nombre: 'Mitad izquierda', capas: [[u.t(za, p.nombre1), 3]] }, { S: b, c: 2, nombre: 'Mitad derecha', capas: [[u.t(zb, p.nombre2), 1]] }]; } },
  cisnes: { tam: [156, 104], ams: true, dib: (p, u) => { const cu = u.tubo([[-7, 36, 8], [-19, 21, 8], [-35, 2, 7], [-44, -18, 6.3], [-40, -37, 5.8], [-26, -45, 5.6], [-13, -39, 6]]), ca = u.dr(c => { c.save(); c.translate(-12, -34.5); c.rotate(0.86); c.beginPath(); c.ellipse(0, 0, 9, 6.4, 0, 0, 7); c.fill(); c.restore(); }), pico = u.dr(c => { c.beginPath(); c.moveTo(-10.4, -27.6); c.quadraticCurveTo(-5, -31, -4, -32.6); c.quadraticCurveTo(-0.4, -25, -1, -19.4); c.quadraticCurveTo(-5, -22, -10.4, -27.6); c.closePath(); c.fill(); }), cp = u.dr(c => { c.beginPath(); c.moveTo(-1, 52); c.lineTo(-1, 34); c.bezierCurveTo(-4, 24, -16, 22, -28, 24); c.bezierCurveTo(-46, 27, -62, 18, -77, 2); c.bezierCurveTo(-76, 12, -73, 17, -70, 20); c.lineTo(-77, 19); c.bezierCurveTo(-74, 28, -70, 31, -67, 33); c.lineTo(-73, 34); c.bezierCurveTo(-68, 44, -60, 52, -48, 52); c.closePath(); c.fill(); }), S = and(close(u.F, or(cu, ca, pico, cp), 1.6 * u.k), u.r(-90, -60, -0.35, 60)), plu = u.dr(c => { c.lineWidth = 1.2; c.lineCap = 'round'; for (const [a, b, d, e, f, g] of [[-70, 13, -58, 25, -42, 29], [-66, 26, -56, 33, -46, 34]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(d, e, f, g); c.stroke(); } }), ojo = u.d(-14.6, -36.6, 1.3), Z = u.r(-50, 27, -4, 47); 
      return [-1, 1].map(s => { const m = q => s < 0 ? q : u.esp(q), T = u.t(and(m(Z), u.flaco(m(S), 2.4)), s < 0 ? p.nombre1 : p.nombre2); return { S: m(S), c: 1, nombre: s < 0 ? 'Cisne izquierdo' : 'Cisne derecho', nom: ['nombre', 'pico', 'ojo', 'plumas'], capas: [[T, 2], [m(u.flaco(pico, 0.4)), 3], [m(ojo), 2], [sub(m(plu), u.gordo(T, 1.2)), 3]] }; }); } },
  gatos: { tam: [150, 100], dib: (p, u) => { const cp = u.dr(c => { c.beginPath(); c.moveTo(-34, 50); c.bezierCurveTo(-25, 42, -27, 20, -36, 2); c.bezierCurveTo(-38, -4, -38, -8, -38, -12); c.lineTo(-66, -12); c.bezierCurveTo(-65, 0, -76, 14, -74, 34); c.bezierCurveTo(-73, 44, -70, 48, -66, 50); c.closePath(); c.fill(); }), ca = u.dr(c => { c.beginPath(); c.ellipse(-51, -22, 17, 15, 0, 0, 7); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-51 + s * 16.4, -20); c.quadraticCurveTo(-51 + s * 17.4, -38, -51 + s * 16, -49); c.quadraticCurveTo(-51 + s * 8, -42, -51 + s * 3, -36); c.closePath(); c.fill(); } }), oreja = u.dr(c => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-51 + s * 14.4, -34); c.lineTo(-51 + s * 14.2, -44.4); c.lineTo(-51 + s * 7.4, -37.6); c.closePath(); c.fill(); } }), cola = u.tubo([[-36, 44, 6], [-20, 45.4, 4.6], [-5.6, 41, 4], [-14, 29, 4], [-24, 17, 4], [-26, 4, 4], [-16, -4.6, 4], [-5.4, 3.4, 4]]), S = and(or(cp, ca, cola, u.r(-60, 44, -8, 50, 2)), u.r(-80, -60, -0.4, 50)), Z = and(u.flaco(cp, 3), u.r(-80, 14, -20, 42));
      return [-1, 1].map(s => { const m = q => s < 0 ? q : u.esp(q); return { S: m(S), c: s < 0 ? 1 : 2, nombre: s < 0 ? 'Gato izquierdo' : 'Gato derecho', capas: [[or(u.t(m(Z), s < 0 ? p.nombre1 : p.nombre2), m(oreja)), s < 0 ? 2 : 1]] }; }); } },
  dianoche: { tam: [104, 104], ams: true, aparte: true, media: true, dib: (p, u) => { const D = or(u.d(0, 0, 51), u.r(-34, 34, 34, 52, 2)), h = 0.25 / u.k, iz = and(D, u.r(-60, -60, -h, 60)), de = and(D, u.r(h, -60, 60, 60)), col = u.dr(c => { c.beginPath(); c.moveTo(-60, 15); c.bezierCurveTo(-36, 6, -20, 16, 0, 9); c.bezierCurveTo(18, 2, 34, 6, 60, 12); c.lineTo(60, 60); c.lineTo(-60, 60); c.closePath(); c.fill(); }), sol = or(u.d(0, -10, 15), u.dr(c => { c.lineWidth = 3.4; c.lineCap = 'round'; for (let i = 0; i < 16; i++) { const g = i * Math.PI / 8 + Math.PI / 16; c.beginPath(); c.moveTo(Math.sin(g) * 20, -10 - Math.cos(g) * 20); c.lineTo(Math.sin(g) * 27, -10 - Math.cos(g) * 27); c.stroke(); } })), luna = sub(u.d(0, -10, 15), u.d(-5, -17, 14.4)), cs = or(...[[14, -34, 7, -0.2], [28, -25, 5, 0.2], [37, -12, 4, 0], [24, -10, 5.6, 0.15], [33, 1, 3.6, 0], [10, -44, 3.6, 0.1]].map(q => u.cor(...q))), L = u.dr(c => { c.lineWidth = 0.9; c.beginPath(); c.moveTo(-60, 28); c.lineTo(60, 28); c.stroke(); });
      return [-1, 1].map(s => { const M = s < 0 ? iz : de, n = s < 0 ? p.nombre1 : p.nombre2, l = s < 0 ? p.sitio1 : p.sitio2, z = (a, b) => and(and(u.flaco(and(M, col), 2.2), u.r(-44, a, 44, b)), M), T = or(u.t(z(27, 46), n), u.t(z(14, 25), l, { max: 8 })); return { S: M, c: s < 0 ? 1 : 2, nombre: s < 0 ? 'Mitad de día' : 'Mitad de noche', nom: ['textos', 'colina', s < 0 ? 'sol' : 'luna y corazones'], capas: [[T, 5], [u.flaco(col, 0), 3], [and(s < 0 ? sol : or(luna, cs), u.flaco(M, 0.8)), 4]] }; }); } },
};
/* rey y reina: torneados, con el corazón aparte que entra en una ranura de arriba y el nombre en el pie */
function gRecAjedrez(p) {
  mesaCSG(); const A = p.alto, k = A / 100, sc = regSaco(), MF = K.mf(), rev = q => K.keep(K.keep(new MF.CrossSection([q.map(([r, z]) => [r * k, z * k])], 'Positive')).revolve(96)), perf = rey => [[0, 0], [30, 0], [30, 3.4], [29, 4.6], [19.4, 4.6], [18.6, 9], [20, 10.6], [20, 12.6], [16, 16], [11.6, 23], [9.4, 34], [8.8, 46], [9.4, 53], [14, 58.4], [14, 60.4], [10.4, 64], ...(rey ? [[10.8, 67], [15.4, 77], [15.4, 81], [0, 81]] : [[10.4, 67], [17, 79], [17, 82], [0, 82]])], ran = 6.4 * k, gz = 5 * k, hol = p.holgura, F = regMarco(62 * k + 4, 62 * k + 4);
  const pz = [p.pieza1 || 'rey', p.pieza2 || 'reina'], igual = pz[0] === pz[1]; [p.nombre1, p.nombre2].forEach((n, i) => { const rey = pz[i] === 'rey', zt = (rey ? 81 : 82) * k, cA = i ? 3 : 1, cB = i ? 1 : 3; let s = K.subtract(rev(perf(rey)), mCyl(9, (rey ? 11.6 : 13) * k, (rey ? 11.6 : 13) * k, zt - 3.4 * k, 96), mBox(-ran / 2 - hol, -gz / 2 - hol, zt - 10.4 * k, ran / 2 + hol, gz / 2 + hol, zt + 9)); const nm = (rey ? 'Rey' : 'Reina') + (igual ? ' ' + (i + 1) : ''), m = rey ? 6 : 10; for (let j = 0; j < m; j++) s = K.subtract(s, K.keep(mBox(5 * k, -(rey ? 1.6 : 1.9) * k, zt - (rey ? 2.6 : 3) * k, 30 * k, (rey ? 1.6 : 1.9) * k, zt + 9).rotate([0, 0, 360 * (j + 0.5) / m])));
    const cap = [regCap(p, nm, s, cA)], ani = sub(F.disk(0, 0, 28.4 * k), F.disk(0, 0, 19.8 * k)), ca = recCara(p, F, F.disk(0, 0, 30 * k), cA, (rey ? 'Pie del rey' : 'Pie de la reina') + (igual ? ' ' + (i + 1) : ''), { lim: () => ani, deco: [[F.disk(0, 0, 19.4 * k), 0]] }), T = recTxM(F, 'n' + (i + 1), cB, n, q => recArco(F, n, q.f || p.fuente, 21.6 * k, 27.8 * k, 140, p.tamTexto)); if (T) cap.push(regRel(p, nm + ': nombre', F, and(T, F.disk(0, 0, 28.4 * k)), 4.6 * k, 4.6 * k + 0.8, T.c));
    const x = (i ? 1 : -1) * (33 * k); sc.pon(nm, !!T, mesaObj(nm, cap, [MESA_RECTO, [x, 0, 0]])); const G = regMarco(30 * k, 40 * k), hc = 17 * k, cz = or(recCorEn(G, 0, -4 * k, hc), G.rect(-ran / 2, 1 * k, ran / 2, 11.4 * k)); sc.pon('Corazones', false, mesaObj('Corazón ' + (i + 1), [regCap(p, 'Corazón ' + (i + 1), regCuerpo(G, cz, gz, 0.6), 2)], [MESA_PIE, [x, gz / 2, zt - 10.4 * k + 11.4 * k + 0.1]])); });
  return regFin(sc, p, 128 * k, 62 * k, `Cada pieza mide ${amoMm(60 * k)} mm de ancho y unos ${amoMm(93 * k)} de alto con el corazón, que entra a presión en la ranura de arriba.`, { como: ' Las dos piezas se imprimen de pie y los corazones tumbados, sin soportes.' });
}
/* texto en arco por delante, dentro del anillo que va de r0 a r1 */
function recArco(F, t, fuente, r0, r1, maxG, tam = 100) { const T0 = F.T; let r9 = 0, s9 = 0; F.T = null; let M9 = null; try { M9 = recArco0(F, t, fuente, r0, r1, maxG, tam, (r, s) => { r9 = r; s9 = s; }); } finally { F.T = T0; } if (M9 && T0) { const x = M9.x; M9 = F.arcText(String(t).trim(), font(fuente), s9, 0, 0, r9, true); M9.x = x; } return M9; }
function recArco0(F, t, fuente, r0, r1, maxG, tam, di) {
  t = String(t || '').trim(); if (!t) return null; const f = font(fuente), m = measure([t], f), rm = (r0 + r1) / 2; let s = (r1 - r0) / m.h * tam / 100; const an = m.w * s * 1.05; if (an > maxG * Math.PI / 180 * r0) s *= maxG * Math.PI / 180 * r0 / an; let M = null, r = r0;
  for (let v = 0; v < 3; v++) { M = F.arcText(t, f, s, 0, 0, r, true); di(r, s); let a = 1e9, b = 0; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (M[j * F.w + i]) { const d = Math.hypot(i + 0.5 - F.w / 2, j + 0.5 - F.h / 2) / F.res; if (d < a) a = d; if (d > b) b = d; } if (!b) return null; const e = rm - (a + b) / 2; if (Math.abs(e) < 0.06) break; r += e; } M.x = measure(['x'], f).h * s; return M;
}
/* sujetalibros: media figura gorda que se clava en su placa */
function gRecSujeta(p) {
  mesaCSG(); const H = p.alto, k = H / 100, e = p.grosor, L = p.base, D = Math.max(60, p.fondo), sc = regSaco(), F = regMarco(110 * k + 6, H + 30), hol = p.holgura, t = 5, blo = 11, hu = 12, lw = 36 * k;
  const C = F.draw(c => { c.translate(0, H / 2 + hu - 1); mesaCorazon(c, 98 * k); }), T = or(C, F.rect(-lw, H / 2 - 12 * k, lw, H / 2 + hu)), G = regMarco(L + 4, D + 4); if (lw + 8 > L) throw new Error('La placa es más corta que la figura: súbela.');
  [p.nombre1, p.nombre2].forEach((n, i) => { const s = i ? 1 : -1, id = i ? ' derecho' : ' izquierdo', S = and(T, i ? F.rect(0.15, -F.H, F.W, F.H) : F.rect(-F.W, -F.H, -0.15, F.H)), c = i ? 2 : 1, cr = i ? 1 : 3, cap = [regCap(p, 'Corazón' + id, regCuerpo(F, S, e, p.canto), c)], Z = and(erode(F, and(S, C), 5 * k), F.rect(-F.W, -H * 0.36, F.W, H * 0.1)), ca = recCara(p, F, and(S, C), c, 'Corazón' + id, { lim: () => erode(F, and(S, C), Math.max(0.8, p.canto)) }), M = recTx(p, sc, F, 'n' + (i + 1), cr, n, Z); if (M) cap.push(regRel(p, 'Corazón' + id + ': nombre', F, M, e, e + p.relieve, M.c));
    sc.pon('Corazones', !!M, mesaObj('Corazón' + id, cap, [MESA_PIE, [0, e / 2, H / 2 + hu + t + blo - hu + 0.05]]));
    /* la placa: base, taco y ranura abierta por el lado de los libros, para que la figura quede a ras */
    const B = G.rectC(0, 0, L, D, 6), xi = -s * L / 2, x = (a, b) => [Math.min(xi + s * a, xi + s * b), Math.max(xi + s * a, xi + s * b)], [a0, a1] = x(1.4, lw + 5), [b0, b1] = x(-1, lw + hol); let b = K.union([regCuerpo(G, B, t, 1.2), K.keep(regCuerpo(G, G.rect(a0, -e / 2 - 5, a1, e / 2 + 5, 1.5), blo, 1).translate([0, 0, t - 0.01]))]); b = K.subtract(b, mBox(b0, -e / 2 - hol, t + blo - hu, b1, e / 2 + hol, 99)); sc.pon('Placas', false, mesaObj('Placa' + id, [regCap(p, 'Placa' + id, b, c)], [MESA_RECTO, [s * (L / 2 + 0.15), 0, 0]])); });
  return regFin(sc, p, 2 * L, D, `Cada uno mide ${amoMm(L)} mm de largo, ${amoMm(D)} de fondo y ${amoMm(H + t + blo - hu + hu)} de alto. La figura entra a presión en su placa.`, { como: ' Todo se imprime tumbado y sin soportes. Con libros grandes, pégales por debajo unas gomas antideslizantes.' });
}
/* posavasos que encajan por un corazón */
function gRecPosavasos(p) {
  mesaCSG(); const L = p.lado, e = p.grosor, g = Math.max(0.05, p.holgura), sc = regSaco(), F = frame(2 * L + 12, L + 8, { margin: 2, res: 1200 / (2 * L + 12), maxPx: 1300 }), hun = 1.2, r = L / 2 - Math.max(5, L * 0.07), q = L * 0.15, h = L * 0.24, cx = [-L / 2 - g, L / 2 + g], kn = or(recCorEn(F, L * 0.075, 0, h, Math.PI / 2), F.rect(-2, -h * 0.17, h * 0.1, h * 0.17)), T = cx.map(x => F.rectC(x, 0, L, L, q)), S = [or(T[0], kn), sub(T[1], dilate(F, kn, 2 * g))];
  [p.nombre1, p.nombre2].forEach((n, i) => { const x = i ? cx[1] + L * 0.065 : cx[0], R = i ? r - L * 0.08 : r, P = F.disk(x, 0, R), id = i ? 'Posavasos derecho' : 'Posavasos izquierdo', c = i ? 2 : 1, cr = i ? 1 : 3, s = K.subtract(regCuerpo(F, S[i], e, 0.6), K.maskSolid(F, P, e - hun, e + 1)), an = ring(F, erode(F, P, 1.6), 1.2), hs = or(...[[-0.17, 0.02, 0.1], [0, -0.03, 0.13], [0.17, 0.02, 0.1]].map(([a, b, t]) => recCorEn(F, x + a * 2 * R * 0.72, -R * 0.52 + b * R, t * 1.7 * R))), D = or(an, hs), ca = recCara(p, F, S[i], c, id, { lim: () => erode(F, P, 0.3), deco: [[D, cr]] }), M = recTx(p, sc, F, 'n' + (i + 1), cr, n, and(erode(F, P, 4.6), F.rect(-F.W, -R * 0.26, F.W, R * 0.5))), otro = M && M.c !== cr;
    sc.pon('Posavasos', true, mesaObj(id, [regCap(p, id, s, c), regRel(p, id + ': dibujo', F, otro ? sub(D, M) : or(D, M || F.blank()), e - hun, e - 0.4, cr), ...(otro ? [regRel(p, id + ': nombre', F, M, e - hun, e - 0.4, M.c)] : [])], amoTumbada)); });
  return regFin(sc, p, 2 * L, L, `Cada uno mide ${amoMm(L)} mm de lado. El dibujo queda un poco hundido para que el vaso apoye en el borde, y los dos se enganchan por el corazón.`, { como: ' Se imprimen tumbados y sin soportes. Son dos colores en las mismas capas: hace falta AMS.' });
}
/* portavelas: un corazón de barrotes partido en dos, con una vela LED en cada mitad */
function gRecPortavelas(p) {
  mesaCSG(); const W = p.ancho, H = p.alto, w = 2.6, fo = 2.4, sc = regSaco(), F = regMarco(W + 6, W + 4), C0 = recCorEn(F, 0, 0, W * 0.93 / 1.0), C = dilate(F, erode(F, C0, 5), 5), rv = p.dVela / 2 + 1, P = regOndas(F, C, 2.6, 9.6), ran = r => F.draw(c => { c.lineWidth = 2 * r; P.forEach(([x, y], i) => { if (Math.abs(x) < 7) return; const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * (w + 2), ny = (b[0] - a[0]) / l * (w + 2); c.beginPath(); c.moveTo(x - nx, y - ny); c.lineTo(x + nx, y + ny); c.stroke(); }); }), ban = sub(dilate(F, C, 0.5), erode(F, C, w + 1.4)), hue = and(ran(2.9), ban);   /* los barrotes acaban en punta: así no hay techos planos y no piden soportes */
  [p.nombre1, p.nombre2].forEach((n, i) => { const s = i ? 1 : -1, S = and(C, i ? F.rect(0.4, -F.H, F.W, F.H) : F.rect(-F.W, -F.H, -0.4, F.H)), I = erode(F, S, w), id = i ? 'Mitad derecha' : 'Mitad izquierda', E = K.edt(F, K.inv(F, I)); let q = 0; for (let j = 0; j < E.length; j++) if (E[j] > E[q]) q = j; const vx = (q % F.w + 0.5 - F.w / 2) / F.res, vy = (Math.floor(q / F.w) + 0.5 - F.h / 2) / F.res, cabe = Math.sqrt(E[q]) / F.res; if (cabe < rv + 0.4) throw new Error(`Una vela de ${amoMm(p.dVela)} mm no cabe: sube el ancho a ${Math.ceil(W * (rv + 1) / cabe)} mm o más.`);
    let b = K.subtract(regBloque(F, S, H, 0.4), K.maskSolid(F, I, fo, H + 1), K.maskSolid(F, hue, 9, H - 10), ...Array.from({ length: 28 }, (_, j) => K.maskSolid(F, and(ran(2.86 - j * 0.1), ban), H - 10 - 0.01 + j * 0.2, H - 10 + (j + 1) * 0.2))); const D = F.disk(vx, vy, rv), aro = and(sub(dilate(F, D, 1.4), D), I); b = K.union([b, K.maskSolid(F, aro, fo - 0.1, fo + 2.4)]); const cp = i && p.dosColores ? 2 : 1, cap = [regCap(p, id, b, cp)], Z = sub(erode(F, I, 2.4), dilate(F, D, 3.4)), ca = recCara(p, F, S, cp, id + ', por dentro', { lim: () => sub(erode(F, I, 0.6), dilate(F, D, 1.8)), deco: [[aro, 0]] }), M = recTx(p, sc, F, 'n' + (i + 1), 3 - cp, n, components(F, Z, 5).sort((a, c) => K.count(c) - K.count(a))[0] || Z); if (M) cap.push(regRel(p, id + ': nombre', F, M, fo, fo + 0.8, M.c));
    sc.pon(id, !!M, mesaObj(id, cap, [MESA_RECTO, [s * p.separa, 0, 0]])); });
  const b = bbox(F, C); return regFin(sc, p, b.bw, b.bh, `Juntas miden ${amoMm(b.bw)} × ${amoMm(b.bh)} mm y ${amoMm(H)} de alto. Cada mitad lleva una vela de té LED de ${amoMm(p.dVela)} mm. Solo LED: una llama de verdad derrite el plástico.`, { como: ' Se imprime de pie y sin soportes.' });
}
/* casa con dos ganchos y un llavero de corazón para cada uno */
function gRecCasaLlaves(p) {
  mesaCSG(); const W = p.ancho, k = W / 150, H = 112 * k, e = 5, sc = regSaco(), F = regMarco(W + 6, H + 6), u = recU(F, p, sc, k), yt = -56, y0 = -14, cu = u.dr(c => { c.beginPath(); c.moveTo(-68, 56); c.lineTo(-68, y0); c.lineTo(0, yt); c.lineTo(68, y0); c.lineTo(68, 56); c.closePath(); c.fill(); }), m = (y0 - yt) / 68, te = u.dr(c => { c.beginPath(); c.moveTo(0, yt); c.lineTo(75, yt + 75 * m); c.lineTo(75, yt + 75 * m + 8); c.lineTo(0, yt + 9); c.lineTo(-75, yt + 75 * m + 8); c.lineTo(-75, yt + 75 * m); c.closePath(); c.fill(); }), chi = u.r(38, yt + 2, 50, yt + 44 * m + 10), S = or(cu, te, chi), py = 21 * k, px = 34 * k, ag = [[-56 * k, 1 * k], [56 * k, 1 * k]], libre = or(...ag.map(([x, y]) => F.disk(x, y, 5.4)), ...[-px, px].map(x => F.disk(x, py, 5.4))), co = u.cor(0, yt + 25, 15), ca = recCara(p, F, S, 1, 'La casa', { lim: () => sub(sub(erode(F, S, 1.2), libre), or(te, chi, co)), deco: [[or(te, chi, co), 2], [libre, 0]] }), T = recTx(p, sc, F, 'titulo', 3, p.titulo, u.r(-46, -16, 46, 2));
  let s = regCuerpo(F, S, e, 1); for (const [x, y] of ag) s = K.subtract(s, amoCil(x, -y, -1, e + 1, 2.2), mCyl(2.3, 2.2, 4.4, e - 2.2, 48, x, -y)); const g = x => [mCyl(11, 2.6, 2.6, e - 0.5, 40, x, -py), mCyl(1.8, 2.6, 4.2, e + 10.4, 40, x, -py), mCyl(1, 4.2, 4.2, e + 12.19, 40, x, -py)]; s = K.union([s, ...g(-px), ...g(px)]);
  const lib2 = or(...ag.map(([x, y]) => F.disk(x, y, 5.4))); sc.pon('Casa', true, mesaObj('Casa', [regCap(p, 'Casa', s, 1), regRel(p, 'Casa: tejado', F, and(sub(or(te, chi, co), lib2), erode(F, S, 1)), e, e + p.relieve, 2), ...(T ? [regRel(p, 'Casa: título', F, sub(T, lib2), e, e + p.relieve, T.c)] : [])], [MESA_PIE, [0, 0, H / 2]]));
  const hc = p.llavero, G = regMarco(hc * 1.2 + 4, hc * 1.1 + 4), cz = dilate(G, erode(G, recCorEn(G, 0, 0, hc), 2), 2), ha = -hc * 0.5 + hc * 0.36, HO = G.disk(0, ha, 5), Sc = sub(cz, HO); if (K.count(components(G, and(Sc, G.rect(-6, -G.H, 6, ha)), 1)[0] || G.blank()) < 4 * G.res) sc.av.push('El agujero del llavero queda muy cerca del borde: haz el corazón más grande.');
  [p.nombre1, p.nombre2].forEach((n, i) => { const x = i ? px : -px, id = i ? 'Llavero derecho' : 'Llavero izquierdo', ca = recCara(p, G, Sc, i ? 3 : 2, id), M = recTx(p, sc, G, 'n' + (i + 1), 1, n, and(erode(G, Sc, 2.6), G.rect(-G.W, ha + 6.4, G.W, G.H))); sc.pon('Llaveros', !!M, mesaObj(id, [regCap(p, id, regCuerpo(G, Sc, 4, 0.8), i ? 3 : 2), ...(M ? [regRel(p, id + ': nombre', G, M, 4, 4 + p.relieve, M.c)] : [])], [MESA_PIE, [x, -e - 1.2 - p.relieve, H / 2 - py - 2.3 + ha]])); });
  return regFin(sc, p, W, H, `La casa mide ${amoMm(150 * k)} × ${amoMm(H)} mm y los llaveros ${amoMm(hc)} mm de alto. Lleva dos agujeros de 4,4 mm avellanados para colgarla con tornillos.`, { como: ' Todo se imprime tumbado, con los ganchos hacia arriba y sin soportes.' });
}
/* platitos para los anillos: un yin y yang con un corazón en cada lado */
function gRecPlatitos(p) {
  mesaCSG(); const W = p.ancho, k = W / 60, hP = p.alto, w = 2.4, fo = 3, sc = regSaco(), F = regMarco(W + 6, W + 6), g = Math.max(0.05, p.holgura), D = F.disk(0, 0, 30 * k), a = sub(or(and(D, F.rect(-F.W, -F.H, 0, F.H)), F.disk(0, -15 * k, 15 * k)), F.disk(0, 15 * k, 15 * k)), red = m => dilate(F, erode(F, m, 1.2), 1.2), A = red(a), B = red(sub(D, dilate(F, a, 2 * g))), hc = Math.min(15, 9 * k), G = regMarco(hc + 8, hc + 8), cz = dilate(G, erode(G, recCorEn(G, 0, 0, hc), 0.8), 0.8);
  [[A, p.nombre1, 0, -15 * k, 1, 3, 3, 'Platito izquierdo'], [B, p.nombre2, 0, 15 * k, 2, 1, 1, 'Platito derecho']].forEach(([S, n, x, y, c, cr, cp, id], i) => { const I = erode(F, S, w), hu = recCorEn(F, x, y, hc), Hh = dilate(F, dilate(F, erode(F, hu, 0.8), 0.8), Math.max(1.1 / F.res, p.holgura)), s = K.subtract(K.union([regBloque(F, S, fo, 0.8), regCuerpo(F, S, hP, 0.8)]), K.maskSolid(F, I, fo, hP + 1), K.maskSolid(F, Hh, fo - 1.6, fo + 1)), cap = [regCap(p, id, s, c)], Z = sub(and(erode(F, I, 2.8), i ? F.rect(2 * k, -F.H, F.W, 12 * k) : F.rect(-F.W, -12 * k, -2 * k, F.H)), dilate(F, hu, 2.4)), ca = recCara(p, F, S, c, id, { lim: () => sub(erode(F, I, 0.5), dilate(F, Hh, 0.8)), deco: [[hu, cp]] }), M = recTx(p, sc, F, 'n' + (i + 1), cr, n, Z, { giro: -78 }); if (M) cap.push(regRel(p, id + ': nombre', F, M, fo, fo + 0.8, M.c));
    sc.pon('Platitos', !!M, mesaObj(id, cap, amoTumbada)); const nc = i ? 'Corazón derecho' : 'Corazón izquierdo'; sc.pon('Corazones', false, mesaObj(nc, [regCap(p, nc, regCuerpo(G, cz, p.poste, 0.8), cp)], [MESA_RECTO, [x, -y, fo - 1.6]])); });
  return regFin(sc, p, W, W, `Juntos miden ${amoMm(W)} mm. Los corazones miden ${amoMm(hc)} mm y entran a presión en su hueco: ahí van los anillos.`, { como: ' Los platitos y los corazones se imprimen de pie, sin soportes.' });
}
/* ---- esculturas: piezas planas o de bulto que se clavan en una base ---- */
const REC_HB = 12, REC_DEP = 8.5;
/* base con ranuras. ra: [{ x, y, w, e, g }] en mm (y hacia atrás), g = 90 si va de lado */
function recBaseEsc(p, sc, o) {
  const G = frame(o.W + 6, o.D + 6, { margin: 2, res: Math.min(9, 1150 / Math.max(o.W, o.D)), maxPx: 1300 }), h = o.h || REC_HB, S = o.S ? o.S(G) : o.forma === 'recta' ? G.rectC(0, 0, o.W, o.D, Math.min(10, o.D * 0.2)) : o.forma === 'capsula' ? G.rectC(0, 0, o.W, o.D, o.D / 2) : o.forma === 'tallada' ? G.draw(c => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i + 0.5) * Math.PI / 5; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * o.W / 2, Math.sin(a) * o.D / 2); } c.closePath(); c.fill(); }) : G.draw(c => { c.beginPath(); c.ellipse(0, 0, o.W / 2, o.D / 2, 0, 0, 7); c.fill(); }), hol = p.holgura, dep = o.dep || REC_DEP;
  let b = regCuerpo(G, S, h, 1.4); for (const r of o.ra || []) { const a = r.w / 2 + hol, d = r.e / 2 + hol; b = K.subtract(b, r.g ? mBox(r.x - d, r.y - a, h - dep, r.x + d, r.y + a, h + 9) : mBox(r.x - a, r.y - d, h - dep, r.x + a, r.y + d, h + 9)); } if (o.quita) b = o.quita(b, G, S);
  const cap = [regCap(p, 'Base', b, +p.peanaC || o.c || 3), ...(o.capas ? o.capas(G, S) : [])]; sc.pon('Base', cap.length > 1, mesaObj('Base', cap, amoTumbada)); return { G, S };
}
/* cómo se queda de pie una pieza dibujada de frente: x, y son el sitio en la base y g el giro */
const recMonta = (x, y, e, z, g) => g ? [[[0, 1, 0], [0, 0, 1], [1, 0, 0]], [x - e / 2, y, z]] : [MESA_PIE, [x, y + e / 2, z]];
/* cartelito con los nombres, clavado delante */
function recCartelito(p, sc, W, D, ra, o = {}) {
  const t = String(p.placa || '').trim(); if (!t) return; const h = 17, e = 4, w = Math.min(o.max || 84, Math.max(44, Math.min(W * (o.k || 0.66), 16 + 7 * t.length))), y = -(D / 2 - (o.in || 8)), F = regMarco(w + 6, 2 * h + 24), S0 = F.rect(-w / 2, -h, w / 2, 0, 2.4), tw = w * 0.6, S = or(S0, F.rect(-tw / 2, -4, tw / 2, REC_DEP - 0.4)), ca = recCara(p, F, S0, o.c || 2, 'El cartelito'), M = recTx(p, sc, F, 'cartel', o.ct || 1, t, F.rect(-w / 2 + 2.6, -h + 2.4, w / 2 - 2.6, -2));
  ra.push({ x: 0, y, w: tw, e }); sc.pon('Cartelito', !!M, mesaObj('Cartelito', [regCap(p, 'Cartelito', regCuerpo(F, S, e, 0.6), o.c || 2), ...(M ? [regRel(p, 'Cartelito: nombres', F, M, e, e + p.relieve, M.c)] : [])], recMonta(0, y, e, REC_HB)));
}
/* piezas planas: dis(p) → { W: ancho del dibujo, H: alto, base, piezas: (u) => [{ nombre, S, e, x, y, g, pie: [a, b], c, capas, solido }] } en unidades de alto 100 */
function gRecEsc(p, dis) {
  mesaCSG(); const k = p.alto / 100, sc = regSaco(), F = frame(dis.W * k + 8, 100 * k + 2 * REC_DEP + 8, { margin: 2, res: Math.min(9, 1150 / Math.max(dis.W * k, 100 * k)), maxPx: 1300 }), u = recU(F, p, sc, k, 50), ra = [], y0 = 50 * k; F.mueve = true; const els = recSitios(F, p, k), L = dis.piezas(p, u, k); let alt = 0;
  for (const q of L) { const pi = q.pie.map(v => v * k), e = q.e, tie = F.rect(-F.W, -F.H, F.W, y0 - 0.12); let S = or(and(q.S, tie), q.pie[1] > q.pie[0] ? F.rect(pi[0], y0 - 3, pi[1], y0 + REC_DEP - 0.4) : F.blank()); S = components(F, S, 4).sort((a, b) => K.count(b) - K.count(a))[0]; if (q.quita) S = sub(S, q.quita); const cantoP = q.canto ?? p.canto ?? 0.8, E = and(erode(F, S, Math.max(0.35, cantoP)), tie); let sol = regCuerpo(F, S, e, cantoP); if (q.solido) sol = q.solido(sol);
    const cap = [regCap(p, q.nombre, sol, q.c)]; let ya = F.blank(); const rp = recReparte(els, q.capas || [], q.c, S); if (REC_V.px && rp.els.length) REC_V.caras.push({ F, S: and(S, tie), c: q.c, nombre: q.nombre, k, els: rp.els, deco: rp.capas.slice().reverse() }); rp.capas.forEach(([m, c, n]) => { const M = and(sub(m, ya), E); ya = or(ya, dilate(F, m, 0.1)); if (K.count(M)) cap.push(regRel(p, q.nombre + ': ' + n, F, M, e, e + p.relieve, c)); });
    if (q.pie[1] > q.pie[0]) ra.push({ x: q.x + (q.g ? 0 : (pi[0] + pi[1]) / 2), y: q.y + (q.g ? (pi[0] + pi[1]) / 2 : 0), w: pi[1] - pi[0], e, g: q.g }); alt = Math.max(alt, y0 - bbox(F, S).y0);
    sc.pon(q.grupo || q.nombre, cap.length > 1, mesaObj(q.nombre, cap, q.monta ? q.monta(y0) : recMonta(q.x, q.y, e, (dis.sinBase ? 0 : REC_HB) + y0 + (dis.sinBase ? 0 : 0.06), q.g))); }
  let W = dis.W * k, D = 40; if (!dis.sinBase) { const b = dis.base(p, k); W = b.W; D = b.D; if (dis.cartel) recCartelito(p, sc, W, D, ra, dis.cartel); recBaseEsc(p, sc, { ...b, ra }); }
  return regFin(sc, p, W, D, `Mide ${amoMm(Math.max(W, dis.ancho ? dis.ancho * k : 0))} mm de ancho y ${amoMm(alt + (dis.sinBase ? 0 : REC_HB))} de alto.` + (dis.nota || (dis.sinBase ? '' : ' Las piezas entran a presión en las ranuras de la base, sin pegamento.')), { como: ' Todo se imprime tumbado y sin soportes.' });
}
const recIns = p => [p.nombre1, p.nombre2].map(recIni).filter(Boolean).join('&');
/* cuántos corazones, cuánto baja cada uno (el último no pasa de pequeño) y su color, del más grande al más pequeño */
const recNc = p => Math.max(2, Math.min(9, Math.round(+p.capasN || 4))), recMenos = (n, a) => Math.min(a, 3 * a / (n - 1)), recTono = (i, n) => [1, 5, 4, 2][n === 1 ? 0 : Math.round(i * 3 / (n - 1))];
const REC_ESC = {
  apoyados: { W: 150, ancho: 140, base: (p, k) => ({ forma: 'capsula', W: 138 * k, D: Math.max(40, 46 * k) }), piezas: (p, u, k) => { const A = u.cor(-24, -44, 98, -0.13), B = u.cor(33, -29, 68, 0.16), e = p.grosor, z = (m, a, b) => and(u.flaco(m, 5), u.r(-80, a, 80, b)); return [{ nombre: 'Corazón grande', S: A, e, x: 0, y: -e * 0.12, pie: [-34, -6], c: 1, capas: [[u.t(z(A, -78, -34), p.nombre1), 2, 'nombre']] }, { nombre: 'Corazón pequeño', S: B, e: e * 0.8, x: 6 * k, y: e * 1.2, pie: [18, 40], c: 4, capas: [[u.t(sub(z(B, -54, -22), u.r(-80, -99, 12, 0)), p.nombre2), 1, 'nombre']] }]; } },
  abrazo: { W: 96, base: (p, k) => ({ forma: 'ovalo', W: 92 * k, D: Math.max(54, 60 * k) }), cartel: { c: 3, ct: 2, in: 9 }, piezas: (p, u) => { const C = u.cor(0, -34, 86), cur = d => u.dr(c => { c.beginPath(); c.moveTo(-60, -120); c.lineTo(d, -120); c.lineTo(d + 5, -66); c.bezierCurveTo(d + 4, -52, d - 13, -50, d - 9, -34); c.bezierCurveTo(d - 5, -20, d + 9, -18, d + 5, 14); c.lineTo(-60, 14); c.closePath(); c.fill(); }), h = 0.35 / u.k, e = p.grosor, k1 = u.d(-17, -84, 13.4), k2 = u.d(20, -81, 12.2), a = or(sub(and(C, cur(-h / 2)), u.gordo(k2, 0.4)), k1), b = or(sub(sub(C, cur(h / 2)), u.gordo(k1, 0.4)), sub(k2, u.gordo(k1, 0.4))); return [{ nombre: 'Figura izquierda', S: a, e, x: 0, y: 4 * u.k, pie: [-13, -1], c: 1, canto: p.canto }, { nombre: 'Figura derecha', S: b, e, x: 0, y: 4 * u.k, pie: [6, 14], c: 4, canto: p.canto }]; } },
  cruzados: { W: 104, base: (p, k) => ({ forma: 'redonda', W: 78 * k, D: 78 * k }), piezas: (p, u) => { const C = u.cor(0, -43, 98), e = p.grosor, h = p.holgura * 2, mit = -40, ra = (a, b) => u.F.rect(-(e + h) / 2, (a + 50) * u.k, (e + h) / 2, (b + 50) * u.k), z = s => and(u.flaco(C, 6), and(u.r(s < 0 ? -60 : 0, -72, s < 0 ? 0 : 60, -34), sub(u.r(-60, -100, 60, 0), u.F.rect(-e / 2 - 2.4, -999, e / 2 + 2.4, 999)))); return [{ nombre: 'Corazón de los nombres', S: C, quita: ra(-120, mit), e, x: 0, y: 0, pie: [-13, 13], c: 1, capas: [[or(u.t(z(-1), p.nombre1), u.t(z(1), p.nombre2)), 2, 'nombres']] }, { nombre: 'Corazón de lado', S: sub(C, or(u.cor(23, -56, 20), u.cor(-23, -56, 20), u.cor(15, -30, 13), u.cor(-15, -30, 13))), quita: ra(mit, 60), e, x: 0, y: 0, g: 90, pie: [-13, 13], c: 5 }]; } },
  cinta: { W: 96, sinBase: true, nota: ' Es de una sola pieza.', piezas: (p, u) => { const a = u.tubo([[-16, -8, 2.5], [2, -25, 2.5], [22, -46, 2.5], [36, -66, 2.5], [38, -84, 2.5], [26, -96, 2.5], [10, -92, 2.5], [0, -78, 2.5]]), S = or(a, u.esp(a), u.r(-40, -17, 40, 0, 3)), T = u.t(u.r(-36, -15, 36, -2.4), p.placa); return [{ nombre: 'Corazón de cinta', S, e: p.grosor, x: 0, y: 0, pie: [0, 0], c: 1, canto: 1, capas: [[T, 2, 'nombres']] }]; } },
  columpio: { W: 112, base: (p, k) => ({ forma: 'ovalo', W: 84 * k, D: Math.max(44, 50 * k) }), piezas: (p, u, k) => { const C = u.cor(0, -43, 104), M = sub(C, u.flaco(C, 6.6)), e = 12, dip = -78, py = dip + 14.6, tal = u.r(-3.4, dip - 6, 3.4, py + 3.4, 1), S = or(M, tal), y = (py + 50) * k, r = 2.4, ch = u.cor(0, -39, 48), an = u.d(0, py + 0.4, 7), P = or(ch, an, u.r(-3.6, py, 3.6, -48)), ag = u.F.disk(0, y, r + 1.1), T = u.t(and(u.flaco(ch, 3.4), u.r(-40, -56, 40, -24)), [p.nombre1, p.nombre2].filter(q => String(q || '').trim()).join('\n'), { l: 2 }); let yM = 0;
    return [{ nombre: 'Marco', S, e, x: 0, y: 0, pie: [-12, 12], c: 3, canto: 1.4, solido: s => K.union([K.subtract(s, K.maskSolid(u.F, sub(dilate(u.F, tal, 1), M), 4.6, 99)), amoCil(0, -y, 4, 12.4, r), mCyl(1.4, r, r + 1.2, 11.4, 40, 0, -y), mCyl(0.6, r + 1.2, r + 1.2, 12.79, 40, 0, -y)]) }, { nombre: 'Corazón colgante', S: P, quita: ag, e: 5, x: 0, y: 0, pie: [0, 0], c: 1, canto: 0.8, capas: [[T, 2, 'nombres']], monta: y0 => [MESA_PIE, [0, 0.8, REC_HB + y0 - 0.7]] }]; } },
  tunel: { W: 108, base: (p, k) => ({ forma: 'recta', W: 84 * k, D: recNc(p) * (p.grosor + p.hueco) + 14 }), piezas: (p, u, k) => { const n = recNc(p), ho = recMenos(n, 19), e = p.grosor, paso = e + p.hueco, y = i => -(n - 1) * paso / 2 + i * paso; return Array.from({ length: n }, (_, i) => { const h = 100 - i * ho, C = u.cor(0, -h * 0.5 + 5, h), S = i < n - 1 ? sub(C, u.flaco(C, p.aro || 8)) : C; return { nombre: 'Corazón ' + (i + 1), S, e, x: 0, y: y(i), pie: [-(13 - i * 4.5 / (n - 1)), 13 - i * 4.5 / (n - 1)], c: recTono(i, n), canto: 0.8, capas: i === n - 1 ? [[u.t(and(u.flaco(C, 3.4), u.r(-40, -h * 0.94, 40, -h * 0.26)), recIns(p)), 1, 'iniciales']] : [] }; }); } },
  capas: { W: 108, base: (p, k) => ({ forma: 'recta', W: 92 * k, D: recNc(p) * (p.grosor + p.hueco) + 30, c: 2 }), cartel: { c: 2, ct: 1, in: 7, k: 0.8 }, piezas: (p, u, k) => { const n = recNc(p), ho = recMenos(n, 15), e = p.grosor, paso = e + p.hueco, D = n * paso + 30; return Array.from({ length: n }, (_, i) => { const h = 100 - i * ho, C = u.cor(0, -h * 0.5 + 6, h); return { nombre: 'Corazón ' + (i + 1), S: C, e, x: 0, y: D / 2 - 6 - e / 2 - i * paso, pie: [-(14 - i * 4.2 / (n - 1)), 14 - i * 4.2 / (n - 1)], c: p.degradado ? recTono(i, n) : 1, canto: Math.min(2, e * 0.35) }; }); } },
  arbol: { W: 104, base: (p, k) => ({ forma: 'redonda', W: 86 * k, D: 86 * k, c: 2 }), cartel: { c: 2, ct: 4, in: 9, k: 0.7 }, piezas: (p, u) => { const C = u.cor(0, -61, 78), tr = or(u.r(-6.4, -40, 6.4, 4), u.dr(c => { c.beginPath(); c.moveTo(-6.4, -10); c.quadraticCurveTo(-8, -2, -13, 2); c.lineTo(13, 2); c.quadraticCurveTo(8, -2, 6.4, -10); c.closePath(); c.fill(); })), S = or(C, tr), e = p.grosor, h = p.holgura * 2, mit = -46, ra = (a, b) => u.F.rect(-(e + h) / 2, (a + 50) * u.k, (e + h) / 2, (b + 50) * u.k), rama = u.dr(c => { c.lineCap = 'round'; for (const s of [-1, 1]) for (const [y, x2, y2, w] of [[-30, 25, -50, 3.4], [-40, 17, -66, 3], [-34, 33, -56, 2.2]]) { c.lineWidth = w; c.beginPath(); c.moveTo(s * 3, y); c.quadraticCurveTo(s * x2 * 0.5, y - 5, s * x2, y2); c.stroke(); } }), hs = or(...[[14, -79, 9, 0.2], [29, -80, 8, -0.2], [27, -65, 9, 0.1], [36, -67, 6, 0.3], [21, -53, 7, -0.2], [15, -66, 6, 0], [21, -90, 7, 0.1], [11, -54, 6, 0.2]].flatMap(([x, y, t, g]) => [u.cor(x, y, t, g), u.cor(-x, y - 1.4, t, -g)])), ce = u.F.rect(-e / 2 - 0.8, -999, e / 2 + 0.8, 999), cp = [[sub(hs, ce), 4, 'corazones'], [sub(or(sub(rama, u.gordo(hs, 0.7)), tr), ce), 3, 'tronco']]; return [{ nombre: 'Árbol de frente', S, quita: ra(-130, mit), e, x: 0, y: 5 * u.k, pie: [-12, 12], c: 1, capas: cp }, { nombre: 'Árbol de lado', S, quita: ra(mit, 60), e, x: 0, y: 5 * u.k, g: 90, pie: [-12, 12], c: 1, capas: cp }]; } },
};
/* corazón de almohada: abombado resolviendo una membrana sobre el dibujo */
function recMembrana(F, S, T) {
  if (REC_V.px) return new Float32Array(F.w * F.h);
  const { w, h } = F, U = new Float32Array(w * h), I = []; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) if (S[j * w + i]) I.push(j * w + i); const om = 1.94; for (let v = 0; v < 420; v++) for (const q of I) U[q] += om * ((U[q - 1] + U[q + 1] + U[q - w] + U[q + w] + 1) / 4 - U[q]); let mx = 0; for (const q of I) if (U[q] > mx) mx = U[q]; const Z = new Float32Array(w * h); for (const q of I) Z[q] = T * Math.sqrt(Math.max(0, U[q]) / mx); return Z;
}
/* dos mitades (delante y detrás) con pasadores, clavadas en una base con cartelito */
function gRecBulto(p, tallado) {
  mesaCSG(); const k = p.alto / 100, sc = regSaco(), T = p.fondo / 2, F = regMarco(118 * k + 6, 100 * k + 2 * REC_DEP + 8), u = recU(F, p, sc, k, 50), y0 = 50 * k, C = u.cor(0, -42, 100), S = and(tallado ? C : dilate(F, erode(F, C, 2), 2), F.rect(-F.W, -F.H, F.W, y0 - 0.12)), eT = 5, tw = 20 * k, tie = F.rect(-tw / 2, y0 - 4, tw / 2, y0 + REC_DEP - 0.4), ra = [], W = 92 * k, D = Math.max(p.fondo + 34, 62 * k); let cuerpo;
  if (tallado) { /* caras: dos envolventes, una por lado, con un anillo de puntos a media altura */
    const b = bbox(F, C), P = regOndas(F, C, 1, (b.bw + b.bh) * 2 / 17), cx = 0, cy = b.y0 + b.bh * 0.42, lado = s => { const Q = P.filter(([x]) => s * x > -0.5), pts = [...Q, [0, b.y0 + b.bh * 0.205], [0, b.y1]], ce = [s * b.bw * 0.2, cy]; const q = []; for (const [x, y] of pts) { q.push([x, -y, 0], [x, -y, T * 0.16]); } pts.forEach(([x, y], i) => { const f = 0.62 + (i % 2) * 0.1, X = Math.abs(x) < 1 ? 0 : ce[0] + (x - ce[0]) * f, Y = ce[1] + (y - ce[1]) * f; q.push([X, -Y, T * (0.72 + (i % 3) * 0.09)]); }); q.push([0, -(cy + b.bh * 0.02), T], [s * b.bw * 0.2, -(cy - b.bh * 0.12), T], [s * b.bw * 0.13, -(cy + b.bh * 0.16), T]); return regHull(q); };
    cuerpo = K.intersect(K.union([lado(-1), lado(1)]), mBox(-999, -(y0 - 0.12), -1, 999, 999, 999)); }
  else { const G = frame(118 * k + 6, 100 * k + 2 * REC_DEP + 8, { margin: 2, res: Math.min(3.2, 380 / (118 * k)) }), uG = recU(G, p, sc, k, 50), CG = uG.cor(0, -42, 100), SG = dilate(G, CG, 0.8), Z = recMembrana(G, CG, T); cuerpo = K.intersect(K.meshSolid(K.maskHeightMesh(G, SG, q => Math.max(0.6, Z[q]), 0)), K.maskSolid(F, S, -1, 99)); }
  cuerpo = K.union([cuerpo, K.maskSolid(F, tie, 0, eT)]); const pas = [[-20 * k, -(-56 + 50) * k], [20 * k, -(-56 + 50) * k], [0, -(-24 + 50) * k]], rp = 2.5; const y = 0.08 * D;
  const del = K.union([cuerpo]), hue = pas.map(([a, b]) => amoCil(a, b, -1, 6.3, rp + p.holgura)); const mitad = (n, s) => sc.pon('Mitades', false, mesaObj(n, [regCap(p, n, s, tallado ? 5 : 1)], n === 'Mitad de delante' ? [MESA_PIE, [0, y, REC_HB + y0 + 0.06]] : [[[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [0, y, REC_HB + y0 + 0.06]])); const con = K.subtract(del, ...hue); mitad('Mitad de delante', con); mitad('Mitad de detrás', con);
  pas.forEach(([a, b], i) => sc.pon('Pasadores', false, mesaObj('Pasador ' + (i + 1), [regCap(p, 'Pasador ' + (i + 1), K.union([mCyl(0.6, rp - 0.5, rp, 0, 40), mCyl(10.8, rp, rp, 0.59, 40), mCyl(0.6, rp, rp - 0.5, 11.38, 40)]), 2)], [MESA_PIE, [a, y + 6, REC_HB + y0 + 0.06 + b]])));
  ra.push({ x: 0, y, w: tw, e: 2 * eT }); recCartelito(p, sc, W, D, ra, tallado ? { c: 3, ct: 2, in: 8, k: 0.8 } : { c: 2, ct: 1, in: 8, k: 0.8 }); recBaseEsc(p, sc, { forma: tallado ? 'tallada' : 'ovalo', W, D, ra, c: tallado ? 3 : 2 });
  return regFin(sc, p, W, D, `Mide ${amoMm(bbox(F, S).bw)} mm de ancho, ${amoMm(p.fondo)} de grueso y ${amoMm(REC_HB + y0 - bbox(F, S).y0)} de alto. El corazón va en dos mitades que se juntan con tres pasadores y entran en la ranura de la base; con una gota de pegamento no se nota la unión.`, { como: ' Todo se imprime sin soportes, las mitades con la cara plana contra la cama.' });
}
/* corte del corazón como CrossSection, centrado y con y hacia arriba */
const recCorCS = (W, r = 3) => { const F = regMarco(W * 1.1 + 6, W * 1.1 + 6), S = dilate(F, erode(F, recCorEn(F, 0, 0, W * 0.96), r), r); return { F, S, cs: K.keep(K.keep(new (K.mf().CrossSection)(K.traceLoops(F, S), 'Positive')).simplify(0.04)) }; };
/* torre de corazón retorcida */
function gRecTorre(p) {
  mesaCSG(); const W = p.ancho, H = p.alto, sc = regSaco(), { F, S, cs } = recCorCS(W), n = Math.round(H / 1.2), g = p.vueltas * Math.PI / 180, ci = p.cintura / 100, fac = t => 1 - ci * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 1.4, cu = K.keep(K.keep(cs.extrude(H, n)).warp(v => { const t = v[2] / H, a = -g * (1 - t), f = fac(t), x = v[0] * f, y = v[1] * f; v[0] = x * Math.cos(a) - y * Math.sin(a); v[1] = x * Math.sin(a) + y * Math.cos(a); }));
  const an = sub(erode(F, S, 1.6), erode(F, S, 3.1)), ca = recCara(p, F, S, 1, 'Arriba del todo', { lim: () => erode(F, S, 3.6), deco: [[an, 2]] }), T = recTx(p, sc, F, 'nombres', 2, [p.nombre1, p.nombre2].filter(q => String(q || '').trim()).join('\n'), erode(F, S, 6), { lineas: 2 }), otro = T && T.c !== 2; sc.pon('Torre', true, mesaObj('Torre', [regCap(p, 'Torre', cu, 1), regRel(p, 'Nombres', F, T && !otro ? or(an, T) : an, H, H + p.relieve, 2), ...(otro ? [regRel(p, 'Nombres, de otro color', F, T, H, H + p.relieve, T.c)] : [])], amoTumbada)); const b = bbox(F, S);
  return regFin(sc, p, b.bw, b.bh, `Mide ${amoMm(b.bw)} × ${amoMm(b.bh)} mm y ${amoMm(H)} de alto.`, { como: ' Se imprime de pie y sin soportes.', capa: H });
}
/* jarrón de corazón con su plato y los nombres alrededor */
function gRecJarron(p) {
  mesaCSG(); const W = p.ancho, H = p.alto, w = p.pared, giM = 0.75 * H / (W * 0.55), gi0 = (+p.gira || 0) * Math.PI / 180, gi = Math.max(-giM, Math.min(giM, gi0)), sc = regSaco(), { F, S, cs } = recCorCS(W, 5),   /* gira a partir de lo que entra en el plato */
    f = t => 0.6 + 0.4 * Math.sin(Math.PI * (0.06 + 0.56 * t)) ** 1.15 - 0.035 * Math.max(0, t - 0.85) / 0.15, n = Math.round(H / 1.5), haz = (c, z0, z1) => K.keep(K.keep(K.keep(c.extrude(z1 - z0, n)).translate([0, 0, z0])).warp(v => { const q = f(Math.min(1, Math.max(0, v[2] / H))); if (gi) { const a = gi * Math.max(0, v[2] - 2.6) / (H - 2.6), c = Math.cos(a) * q, d = Math.sin(a) * q, x = v[0]; v[0] = x * c - v[1] * d; v[1] = x * d + v[1] * c; } else { v[0] *= q; v[1] *= q; } })), inn = K.keep(K.keep(cs.offset(-w / f(0), 'Round', 2, 72)).simplify(0.03)), cu = K.subtract(haz(cs, 0, H), haz(inn, 3, H + 0.6)), hP = 6, rP = W * 0.56, G = regMarco(2 * rP + 4, 2 * rP + 4), hu = 2, SG = recCorEn(G, 0, 0, W * 0.96), pie0 = dilate(G, dilate(G, erode(G, SG, 5), 5), 0.1), esc = K.keep(K.keep(cs.scale([f((hu + 0.3) / H), f((hu + 0.3) / H)])).offset(p.holgura, 'Round', 2, 72)), quita = b => K.subtract(b, K.keep(K.keep(esc.extrude(20)).translate([0, 0, hP - hu])));
  if (gi !== gi0) sc.av.push(`Con ese ancho y ese alto gira ${Math.floor(giM * 180 / Math.PI)}° como mucho: con más, las paredes pedirían soportes.`);
  sc.pon('Jarrón', false, mesaObj('Jarrón', [regCap(p, 'Jarrón', cu, 4)], [MESA_RECTO, [0, 0, hP - hu]])); const t = [p.nombre1, p.nombre2].filter(q => String(q || '').trim()).join(' & '), r0 = W * 0.37, SP = G.disk(0, 0, rP), ca = recCara(p, G, SP, +p.peanaC || 1, 'El plato', { lim: () => sub(G.disk(0, 0, rP - 1.8), recCorEn(G, 0, 0, W * 0.96 * f(0.02) + 2.4)), deco: [[recCorEn(G, 0, 0, W * 0.96 * f(0.02)), 4]] }), T = recTxM(G, 'nombres', +p.peanaC === 2 ? 1 : 2, t, q => recArco(G, t, q.f || p.fuente, r0 + 1, rP - 2.6, 120, p.tamTexto));
  recBaseEsc(p, sc, { S: g => g.disk(0, 0, rP), W: 2 * rP, D: 2 * rP, h: hP, c: 1, quita, capas: () => T ? [regRel(p, 'Nombres', G, T, hP, hP + p.relieve, T.c)] : [] });
  return regFin(sc, p, 2 * rP, 2 * rP, `Mide ${amoMm(W)} mm de ancho y ${amoMm(H + hP - hu)} de alto. Para flores secas o artificiales; si vas a poner agua, mete dentro un vaso o un tubito, porque una pared impresa puede rezumar.`, { como: ' Se imprime de pie y sin soportes.' });
}
/* infinito de pie con un corazón en cada lazo */
function gRecInfDuo(p) {
  mesaCSG(); const W = p.ancho, k = W / 150, sc = regSaco(), hB = 9, dep = 5.5, F = regMarco(W + 8, 74 * k + 8), lem = (F, g) => F.draw(c => { c.scale(k, k); c.lineWidth = g; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 200; i++) { const t = i * Math.PI / 100, q = 60 / (1 + Math.sin(t) ** 2 * 0.7); c[i ? 'lineTo' : 'moveTo'](q * Math.cos(t) * 1.08, q * Math.sin(t) * Math.cos(t) * 1.5); } c.closePath(); c.stroke(); }), hol = p.holgura, ban = lem(F, 5 / k), hue = dilate(F, ban, hol), hc = 44 * k, e = 5, X = 38 * k, G = regMarco(hc * 1.2 + 6, 2 * hc + 26);
  const surco = 2; sc.pon('Infinito', false, mesaObj('Infinito', [regCap(p, 'Infinito', regCuerpo(F, ban, p.alto + surco, 1), 1)], [MESA_RECTO, [0, 0, hB - surco]])); const ra = [];
  [p.nombre1, p.nombre2].forEach((n, i) => { const x = i ? X : -X, S = or(and(recCorEn(G, 0, -hc * 0.42, hc), G.rect(-G.W, -G.H, G.W, -0.12)), G.rect(-6 * k, -3, 6 * k, dep - 0.4)), id = i ? 'Corazón derecho' : 'Corazón izquierdo', ca = recCara(p, G, and(S, G.rect(-G.W, -G.H, G.W, 0)), 2, id), M = recTx(p, sc, G, 'n' + (i + 1), 1, n, and(erode(G, recCorEn(G, 0, -hc * 0.42, hc), 3), G.rect(-G.W, -hc * 0.84, G.W, -hc * 0.36))); ra.push({ x, y: 0, w: 12 * k, e }); sc.pon('Corazones', !!M, mesaObj(id, [regCap(p, id, regCuerpo(G, S, e, 0.8), 2), ...(M ? [regRel(p, id + ': nombre', G, M, e, e + p.relieve, M.c)] : [])], recMonta(x, 0, e, hB + 0.05))); });
  recBaseEsc(p, sc, { S: g => dilate(g, fillHoles(g, lem(g, 5 / k)), 5.5), W: W + 2, D: 74 * k, h: hB, dep, ra, c: 3, quita: (b, g) => K.subtract(b, K.maskSolid(g, dilate(g, lem(g, 5 / k), Math.max(hol, 1.8 / g.res)), hB - surco, hB + 9)) });
  const sal = regFin(sc, p, W, 74 * k, `Mide ${amoMm(W)} mm de largo y ${amoMm(hB + hc * 0.92)} de alto. El infinito y los corazones entran en la base.`, { como: ' El infinito se imprime de pie y los corazones tumbados, sin soportes.' }); sal.tumbado = false; return sal;
}
/* piedras en equilibrio con un corazón encima */
function gRecEquilibrio(p) {
  mesaCSG(); const k = p.alto / 120, sc = regSaco(), MF = K.mf(), W = 104 * k, D = 84 * k, hol = p.holgura, L = [[34, 19, 0, 0], [27.5, 16, 2, 1], [21.5, 14, -1.6, 0], [15.5, 11.5, 1, 0]], rp = 4 * k, hp = 5 * k, ra = []; let z = REC_HB; const y = 6 * k;
  /* cada piedra: de abajo sale a 45° y por arriba es redonda; lleva un tetón arriba y su hueco debajo */
  L.forEach(([r, h, dx, g], i) => { const R = r * k, Hh = h * k, a = Hh * 0.36, pts = [[0, 0], [R - a * 0.86, 0]]; for (let j = 1; j <= 5; j++) { const t = j / 5; pts.push([R - a * 0.86 * (1 - t) ** 1.25, a * t]); } for (let j = 1; j <= 16; j++) { const t = j / 16 * Math.PI / 2; pts.push([Math.max(rp + 3 * k, R * Math.cos(t) ** 0.62), a + (Hh - a) * Math.sin(t)]); } pts.push([0, Hh]);
    let s = K.keep(K.keep(new MF.CrossSection([pts], 'Positive')).revolve(96)); s = K.keep(s.scale([1, 0.86, 1])); const n = 'Piedra ' + (i + 1), ult = i === L.length - 1; s = K.subtract(s, mCyl(hp + 0.4, rp + hol, rp + hol, -0.01, 48)); if (!ult) s = K.union([s, mCyl(hp - 0.8, rp, rp, Hh - 0.3, 48), mCyl(0.8, rp, rp - 0.7, Hh + hp - 1.11, 48)]); else s = K.subtract(s, mBox(-4 * k - hol, -2.5 - hol, Hh - 5.2, 4 * k + hol, 2.5 + hol, Hh + 9)); sc.pon(i % 2 ? 'Piedras claras' : 'Piedras oscuras', false, mesaObj(n, [regCap(p, n, s, i % 2 ? 2 : 3)], [MESA_RECTO, [0, y, z]])); z += Hh; });
  const hc = 34 * k, G = regMarco(hc * 1.2 + 4, 2 * hc + 16), S = or(recCorEn(G, 0, -hc * 0.46, hc), G.rect(-4 * k, -6 * k, 4 * k, 4.8)); sc.pon('Corazón', false, mesaObj('Corazón', [regCap(p, 'Corazón', regCuerpo(G, S, 5, 1), 1)], recMonta(0, y, 5, z + 0.05)));
  recCartelito(p, sc, W, D, ra, { c: 2, ct: 1, in: 8 * k, k: 0.62 }); recBaseEsc(p, sc, { forma: 'ovalo', W, D, ra, c: 2, quita: b => K.union([b, mCyl(hp - 0.8, rp, rp, REC_HB - 0.3, 48, 0, y), mCyl(0.8, rp, rp - 0.7, REC_HB + hp - 1.11, 48, 0, y)]) });
  return regFin(sc, p, W, D, `Mide ${amoMm(W)} mm de ancho y unos ${amoMm(z + hc * 0.95)} de alto. Cada piedra lleva un tetón que entra en la de encima, así que el equilibrio es solo de broma.`, { como: ' Todo se imprime sin soportes.' });
}
/* rosa en relieve, de pétalos, sobre un corazón con vuestros nombres */
function gRecRosaPlato(p) {
  mesaCSG(); const W = p.ancho, sc = regSaco(), { F, S } = recCorCS(W, 4), h = 3.4, bo = 2.6, b = bbox(F, S), R = W * 0.235, y0 = b.y0 + b.bh * 0.405, O = F.disk(0, y0, R + 1), ho = F.draw(c => { for (const g of [-0.35, 0.95, 2.2, 3.5]) { c.save(); c.translate(0, y0); c.rotate(g); c.beginPath(); c.moveTo(R * 0.7, -R * 0.24); c.quadraticCurveTo(R * 1.12, -R * 0.34, R * 1.4, 0); c.quadraticCurveTo(R * 1.12, R * 0.34, R * 0.7, R * 0.24); c.closePath(); c.fill(); c.restore(); } }), ner = F.draw(c => { c.lineWidth = 0.7; for (const g of [-0.35, 0.95, 2.2, 3.5]) { c.save(); c.translate(0, y0); c.rotate(g); c.beginPath(); c.moveTo(R, 0); c.lineTo(R * 1.3, 0); c.stroke(); c.restore(); } }), I = erode(F, S, bo), hj = p.hojas ? and(ho, erode(F, I, 0.8)) : F.blank();
  const Z = sub(erode(F, I, 2.2), dilate(F, or(O, hj), 1.6)), ca = recCara(p, F, S, 2, 'El corazón de debajo', { lim: () => sub(erode(F, I, 0.8), dilate(F, or(O, hj), 0.8)), deco: [[sub(S, I), 1], [F.disk(0, y0, R), 1], [hj, 3]] }), zc = b.y0 + b.bh, T1 = recTx(p, sc, F, 'nombres', 1, p.placa, and(Z, F.rect(-W, y0 + R * 0.7, W, zc - b.bh * 0.17))), t2 = String(p.texto2 || '').trim(), T2 = t2 ? recTx(p, sc, F, 'debajo', 1, t2, and(sub(Z, T1 ? dilate(F, T1, 1.2) : F.blank()), F.rect(-W, zc - b.bh * 0.25, W, zc))) : null;
  const ro = recRosa(F, R, Math.max(5, Math.min(9, Math.round(R / 4.4))), Math.max(1.8, R * 0.085)), cap = [regCap(p, 'Corazón', regBloque(F, S, h, 0.6), 2), regRel(p, 'Borde', F, sub(S, I), h, h + (+p.borde || 3), 1), regCap(p, 'Rosa', K.keep(ro.s.translate([0, -y0, h])), 1)]; if (K.count(hj)) cap.push(regCap(p, 'Hojas', K.subtract(K.maskSolid(F, sub(hj, ner), h, h + 1.6), K.keep(ro.s.translate([0, -y0, h - 0.01]))), 3)); for (const [t, n] of [[T1, 'Nombres'], [T2, 'Letras de debajo']]) if (t) cap.push(regRel(p, n, F, t, h, h + p.relieve, t.c));
  sc.pon('Rosa', true, mesaObj('Rosa sobre su corazón', cap, amoTumbada)); return regFin(sc, p, b.bw, b.bh, `Mide ${amoMm(b.bw)} × ${amoMm(b.bh)} mm y ${amoMm(h + ro.h)} de alto. Es de una sola pieza y va apoyada en la mesa.`, { como: ' Se imprime tal cual, sin soportes. Lleva varios colores a la misma altura: hace falta AMS.' });
}
/* una palabra en letras gordas que se queda de pie, con su pie y una línea pequeña */
function gRecPalabra(p) {
  const f = font(p.fuente), t = (p.mayus ? String(p.palabra || '').toUpperCase() : String(p.palabra || '')).trim() || 'LOVE', cap = measure(['H'], f).h, H0 = 70, seg = t.split(/(♥)/).filter(Boolean); return K.separa((+p.espacio || 0) / 100, () => { const z = H0 / cap, l = seg.map(q => q === '♥' ? { w: H0 * 1.02 } : { t: q, m: measure([q], f) }); for (const q of l) if (q.t) q.w = q.m.w * z; const g = H0 * 0.05, W = l.reduce((a, q) => a + q.w, 0) + g * (l.length - 1), lin = String(p.texto || '').trim(), hb = lin ? 24 : 10, bajo = Math.max(0, ...l.map(q => q.t ? 0 : 0));
    const dis = { tam: [W + 14, H0 + hb], sola: true, dib: (p, u) => { const F = u.F, k = u.k, yb = -((H0 + hb) / 2) + H0 + 2; let x = -W / 2, M = F.blank(); for (const q of l) { const cx = x + q.w / 2; if (q.t) M = or(M, F.text([q.t], f, z * k, cx * k, (yb + (q.m.top + q.m.bot) / 2 * z) * k)); else M = or(M, F.draw(c => { c.translate(cx * k, yb * k); mesaCorazon(c, H0 * k); })); x += q.w + g; } const pie = u.r(-W / 2 - 6, yb - 2, W / 2 + 6, yb + hb - 2, 2.6), S = recUne(F, or(and(M, u.r(-W, -H0 * 2, W, yb)), pie), 5); return [{ nombre: 'Palabra', S, c: 1, capas: lin ? [[u.t(u.r(-W / 2, yb + 1.4, W / 2, yb + hb - 5), lin, { id: 'linea' }), 2]] : [], nom: ['línea pequeña'] }]; } };
    if ((W + 14) * p.alto / dis.tam[1] > 244) throw new Error(`Así sale de ${amoMm((W + 14) * p.alto / dis.tam[1])} mm de largo y no cabe en la cama: baja el alto o acorta la palabra.`); return gRecJunto(p, dis); });
}
/* montones de piezas con una frase cada una (vales o razones), en su caja, en una argolla o sueltas */
function gRecMonton(p, vale) {
  mesaCSG(); const v = recLs(p.frases).slice(0, 40), n = v.length; if (!n) throw new Error('Escribe al menos una línea.'); const a = p.ancho, bb0 = vale ? a * 0.45 : a * 0.92, e = p.eNota, re = 0.6, sc = regSaco(), G = regMarco(a + 4, a + 4), caja = p.guarda === 'caja', arg = p.guarda === 'argolla';
  const base = F => vale ? sub(F.rectC(0, 0, a, bb0, 3), or(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => F.disk(x * a / 2, y * bb0 / 2, 2.6)))) : regCor(F, a, bb0, 2), bas = base(G), xs = a / 2 - bb0 * 0.42, st = vale && p.arranca; let S = bas; const ag = arg ? (vale ? [-a / 2 + 6.4, 0] : [0, bbox(G, bas).y0 + a * 0.27]) : null; if (ag) S = sub(S, G.disk(ag[0], ag[1], 2.6));
  if (st) S = sub(S, G.draw(c => { for (let y = -bb0 / 2 + 2.2; y < bb0 / 2 - 2; y += 3.4) c.fillRect(xs - 0.4, y, 0.8, 2.2); })); const E = erode(G, S, 0.5), filo = p.filo ? sub(ring(G, erode(G, bas, 1.4), 0.8), or(ag ? G.disk(ag[0], ag[1], 4) : G.blank(), st ? G.rect(xs - 1.4, -a, xs + 1.4, a) : G.blank())) : G.blank(), sim = st ? regSim(G, (xs + a / 2) / 2 - 0.4, bb0 * 0.14, bb0 * 0.28, p) : G.blank(), Z0 = sub(erode(G, bas, p.filo ? 3.4 : 2.2), or(ag ? G.disk(ag[0], ag[1], 4.6) : G.blank(), st ? G.rect(xs - 1.6, -a, a, a) : G.blank()));
  const gr = e + re, cada = String(p.cada || '').trim(), piezas = v.map((t, i) => { const id = ' ' + (i + 1), num = !vale && p.numeros, dy = bb0 * 0.27, N = num ? G.disk(0, dy, a * 0.075) : null, ca = i < 12 || !REC_V.px ? recCara(p, G, S, 1, (vale ? 'Vale' : 'Razón') + id, { lim: () => E, deco: [[filo, 2], [sim, 2], [N, 2]] }) : null; if (!ca) return null; const pre = 'm' + (i + 1); let Z = Z0, M = or(filo, sim); const capas = []; if (cada && vale) { const c = recTx(p, sc, G, pre + 'c', 2, cada, and(Z0, G.rect(-a, -bb0 / 2, a, -bb0 * 0.2)), { max: bb0 * 0.2 }); if (c) capas.push([c, 'letra pequeña']); Z = and(Z, G.rect(-a, -bb0 * 0.17, a, bb0)); }
    if (N) { const q = regTexto0(G, erode(G, N, 1), String(i + 1), 'nunito', { lineas: 1 }); M = or(M, q ? sub(N, q) : N); Z = sub(Z, dilate(G, N, 1)); Z = and(Z, G.rect(-a, -a, a, dy - a * 0.075)); } const T = recTxM(G, pre, 2, t, q => K.count(Z) ? regChica(sc, regTexto(G, Z, t, q.f || p.fuente, { tam: p.tamTexto, lineas: 3, max: bb0 * 0.34 })) : null); if (T) capas.push([T, 'frase']); for (const [m] of capas) M = sub(M, dilate(G, m, 0.4));
    const cap = [regCap(p, (vale ? 'Vale' : 'Razón') + id, K.maskSolid(G, S, 0, e), 1)]; if (K.count(and(M, E))) cap.push(regRel(p, (vale ? 'Vale' : 'Razón') + id + ': dibujo', G, and(M, E), e, gr, 2)); for (const [m, nn] of capas) cap.push(regRel(p, (vale ? 'Vale' : 'Razón') + id + ': ' + nn, G, and(m, E), e, gr, m.c)); return { id, cap }; });
  let nota = '', q = null, F = null, Sb = null, zf = 2.1; const w = +p.pared || 2.4, W = a + 2 * (w + 0.9), D = bb0 + 2 * (w + 0.9);
  if (caja) { F = recMarcoCaja(W, D); Sb = dilate(F, close(F, base(F), 6), w + 0.9); let al = Math.max(26, n * (gr + 0.05) + 14); for (let i = 0; i < 4; i++) { q = recCaja(p, F, Sb, al); if (REC_V.px || q.dentro > n * (gr + 0.05) + 1) break; al += n * (gr + 0.05) + 1.2 - q.dentro; } const Zt = erode(F, q.O, 4.6), t2 = String(p.para || '').trim(), bz = bbox(F, Zt), co = bz.y0 + bz.bh * (vale ? 0.62 : 0.56); recCara(p, F, q.O, 2, 'La tapa', { lim: () => erode(F, q.O, 1.6) }); const T = recTx(p, sc, F, 'titulo', 1, p.titulo, t2 ? and(Zt, F.rect(-W, -W, W, co)) : Zt, { lineas: 2 }), T2 = t2 ? recTx(p, sc, F, 'para', 1, t2, and(Zt, F.rect(-W, co + 1, W, W))) : null; const fi = p.filo ? sub(ring(F, erode(F, q.O, 2), 1), F.blank()) : F.blank(), ct = [regCap(p, 'Tapa', q.tapa, 2)]; if (K.count(fi)) ct.push(regRel(p, 'Tapa: línea', F, fi, q.zT, q.zT + 0.8, 1)); if (T) ct.push(regRel(p, 'Tapa: título', F, T, q.zT, q.zT + 0.8, T.c)); if (T2) ct.push(regRel(p, 'Tapa: para', F, T2, q.zT, q.zT + 0.8, T2.c));
    sc.pon('Caja', false, mesaObj('Caja', [regCap(p, 'Caja', q.cuerpo, 2)], amoTumbada)); sc.pon('Tapa', true, mesaObj('Tapa', ct, p.ver === 'cerrada' ? [MESA_RECTO, [0, 0, q.zM]] : [MESA_RECTO, [0, D + 12, 0]])); nota = ` La caja mide ${amoMm(W + 1.6)} × ${amoMm(D + 1.6)} × ${amoMm(al)} mm y caben todas dentro.`; }
  const cc = Math.max(1, Math.round(Math.sqrt(n * bb0 / a))); piezas.forEach((z, i) => { if (!z) return; const fu = caja && p.ver !== 'cerrada' ? Math.min(2, n - 1) : 0, pos = caja ? (i < fu ? [W + 8, i * -(bb0 + 6), 0] : [0, 0, zf + (n - 1 - i) * (gr + 0.05)]) : [(i % cc - (cc - 1) / 2) * (a + 6), -Math.floor(i / cc) * (bb0 + 6), 0]; sc.pon(vale ? 'Vales' : 'Razones', true, mesaObj((vale ? 'Vale' : 'Razón') + z.id, z.cap, [MESA_RECTO, pos])); });
  return regFin(sc, p, a, bb0, `${n} ${vale ? (n > 1 ? 'vales' : 'vale') : n > 1 ? 'corazones' : 'corazón'} de ${amoMm(a)} × ${amoMm(bb0)} mm.` + (st ? ' El trozo del final se arranca por la línea de agujeritos.' : '') + (arg ? ' Pásalos por una argolla o una cinta.' : '') + nota, { como: ' Todo se imprime tumbado y sin soportes.' + (caja ? '' : ` Sin AMS: cambia el filamento a los ${amoMm(e)} mm.`) });
}
/* ---- siluetas: figuras recortadas con los nombres apoyados en una línea ---- */
/* ayudas para dibujar personas y manos; se añaden a las de gRec */
function recPluma(p, u) {
  const F = u.F, lin = (p.linea || 2.2) / u.k, v = {
    /* contorno cerrado y suave que pasa por los puntos */
    curva: (P, t = 0.5) => u.dr(c => { const n = P.length, q = i => P[(i + n) % n]; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2), s = t / 3 * 2; c.bezierCurveTo(b[0] + (d[0] - a[0]) * s / 2, b[1] + (d[1] - a[1]) * s / 2, d[0] - (e[0] - b[0]) * s / 2, d[1] - (e[1] - b[1]) * s / 2, d[0], d[1]); } c.closePath(); c.fill(); }),
    trazo: (P, w) => v.tubo(P.map(q => [q[0], q[1], (w || lin) / 2])),
    tubo: P => u.dr(c => { const n = P.length - 1, at = t => { const i = Math.min(n - 1, Math.floor(t)), f = t - i, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n, i + 2)]; return [0, 1, 2].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * f * f + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * f * f * f)); }; for (let i = 0; i <= n * 40; i++) { const [x, y, r] = at(i / 40); c.beginPath(); c.arc(x, y, Math.max(0.15, r), 0, 7); c.fill(); } }),
    elipse: (x, y, a, b, g = 0) => u.dr(c => { c.beginPath(); c.ellipse(x, y, a, b, g, 0, 7); c.fill(); }),
    /* cabeza de perfil: (x, y) es la nuca a media altura, h el alto y s hacia dónde mira */
    perfil: (x, y, h, s, g = 0, ella) => u.dr(c => { c.save(); c.translate(x, y); c.rotate(g); c.scale(s * h, h); const P = ella ? [[-0.36, -0.08], [-0.3, -0.36], [-0.06, -0.5], [0.16, -0.46], [0.28, -0.3], [0.29, -0.15], [0.28, -0.08], [0.39, 0.07], [0.31, 0.11], [0.345, 0.17], [0.31, 0.205], [0.34, 0.26], [0.28, 0.31], [0.29, 0.4], [0.2, 0.47], [0.02, 0.37], [-0.06, 0.6], [-0.3, 0.6], [-0.27, 0.24]] : [[-0.38, -0.08], [-0.32, -0.36], [-0.08, -0.5], [0.16, -0.47], [0.29, -0.31], [0.32, -0.17], [0.3, -0.09], [0.43, 0.08], [0.33, 0.125], [0.36, 0.18], [0.325, 0.215], [0.36, 0.27], [0.31, 0.32], [0.34, 0.43], [0.22, 0.5], [0.02, 0.38], [-0.02, 0.62], [-0.34, 0.62], [-0.3, 0.24]]; const n = P.length, q = i => P[(i + n) % n]; c.beginPath(); c.moveTo(...P[0]); for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } c.closePath(); c.fill(); c.restore(); }),
    /* pelo corto de él, con su raya */
    pelo: (M, x, y, h, s, g = 0) => { const q = (a, b) => { const X = a * s * h, Y = b * h; return [x + X * Math.cos(g) - Y * Math.sin(g), y + X * Math.sin(g) + Y * Math.cos(g)]; }; return sub(or(M, v.curva([[-0.41, 0.04], [-0.43, -0.28], [-0.24, -0.56], [0.06, -0.63], [0.32, -0.56], [0.4, -0.42], [0.28, -0.34], [0.08, -0.32], [0, -0.1], [-0.14, 0.1], [-0.32, 0.16]].map(r => q(...r)))), v.trazo([[0.27, -0.29], [0.08, -0.25], [0.04, -0.02], [-0.08, 0.13]].map(r => q(...r)), 0.8)); },
    /* pone m delante de S dejando una rendija; «une» se queda pegado (el hombro de un brazo, por ejemplo) */
    pon: (S, m, une, g = 0.95) => or(sub(S, u.mm(m, g)), m, ...(une ? [and(une, or(S, m))] : [])),
    /* dibujo a línea: cada forma tapa a las de antes y deja su contorno */
    linea: L => { let M = F.blank(); for (const q of L) { const m = q.m || q, o = sub(m, u.mm(m, -lin * u.k)); M = or(sub(M, m), q.sin ? sub(o, q.sin) : o); } return M; },
    /* nombre apoyado en una línea horizontal a la altura y, centrado en x */
    nom: (s, x, y, w, h, o = {}) => { s = String(s || '').trim(); const a = o.g || 0, med = q => { const f = font(q.f || p.fuente), m = measure([s], f), z = Math.min(w / m.w, h / (m.bot - m.top)) * (p.tamTexto || 100) / 100 * u.k, c = (+q.cv || 0) * u.k, n = m.w * z * 1.04; return { f, m, z, c, n, R: c ? n * n / (8 * Math.abs(c)) + Math.abs(c) / 2 : 0 }; }, gira = recMat(x * u.k, y * u.k, a, 1, 0, 0);
      return recPon(F, s, q => { const { f, m, z, c, R } = med(q), d = (m.top + m.bot) / 2 * z + 0.25 * lin * u.k; if (measure(['x'], f).h * z * (+q.s || 100) / 100 < 1.6 && u.av) u.av('Los nombres salen muy pequeños: sube el alto o acórtalos.');
        return c ? dilate(F, F.con(gira, () => F.arcText(s, f, z, x * u.k, y * u.k + (c > 0 ? R - 0.2 * lin * u.k : -R + 0.2 * lin * u.k), R, c > 0 ? false : 'base')), 0.18) : F.text([s], f, z, x * u.k + Math.sin(a) * -d, y * u.k + Math.cos(a) * d, { rot: a, bold: Math.min(0.5, z * 0.04) }); },
        { g: a, curva: true, raya: (e, q) => { const { c, n, R } = med(q), W = n / 2 + 1.5 * lin * u.k / e; return F.con(gira, () => F.draw(t => { t.lineWidth = lin * u.k / e; t.beginPath(); if (c) { const b = W / R, y0 = y * u.k + (c > 0 ? R : -R), m0 = c > 0 ? -Math.PI / 2 : Math.PI / 2; t.arc(x * u.k, y0, R, m0 - b, m0 + b); } else { t.moveTo(x * u.k - W, y * u.k); t.lineTo(x * u.k + W, y * u.k); } t.stroke(); const pu = (+p.puntas || 0) / 100 * 22 * u.k / e, lw = lin * u.k / e, fi = Math.max(0.8 / e, lw * 0.3); if (pu) for (const s of [-1, 1]) recCola(t, q => { if (!c) return [x * u.k + s * (W + pu * q - 0.1), y * u.k, 0]; const m0 = c > 0 ? -Math.PI / 2 : Math.PI / 2, a = m0 + s * (W + pu * q - 0.1) / R; return [x * u.k + Math.cos(a) * R, y * u.k + (c > 0 ? R : -R) + Math.sin(a) * R, a + Math.PI / 2]; }, lw, fi); })); } }); },
    /* nombre por encima de un arco de círculo */
    arco: (s, x, y, r, h, maxG, giro = 0) => { s = String(s || '').trim(); const gira = recMat(x * u.k, y * u.k, giro, 1, 0, 0), med = q => { const f = font(q.f || p.fuente), m = measure([s], f); let z = h / (m.bot - m.top); const an = m.w * z * 1.05 / r; if (an > maxG) z *= maxG / an; z *= (p.tamTexto || 100) / 100; return { f, z, an: m.w * z * 1.05 / r }; };
      return recPon(F, s, q => { const { f, z } = med(q); return u.gordo(F.con(gira, () => F.arcText(s, f, z * u.k, x * u.k, y * u.k, (r + 0.2 * lin) * u.k)), 0.18 / u.k); }, { g: giro, raya: (e, q) => { const b = med(q).an / 2 + 1.5 * lin / r; return F.con(gira, () => F.draw(t => { t.lineWidth = lin * u.k / e; t.beginPath(); t.arc(x * u.k, y * u.k, (r - lin * 0.35) * u.k, -Math.PI / 2 - b, -Math.PI / 2 + b); t.stroke(); const pu = (+p.puntas || 0) / 100 * 22 / e, lw = lin * u.k / e, R = (r - lin * 0.35) * u.k; if (pu) for (const s of [-1, 1]) recCola(t, q => { const a = -Math.PI / 2 + s * (b + pu * q / r - 0.002); return [x * u.k + Math.cos(a) * R, y * u.k + Math.sin(a) * R, a + Math.PI / 2]; }, lw, Math.max(0.8 / e, lw * 0.3)); })); } }); }, lin };
  return v;
}
/* parejas, en una caja propia: pies en y = 0 y unos 100 de alto */
const REC_PAR = {
  /* de frente el uno al otro, abrazados */
  abrazo: v => { const el = or(v.pelo(v.perfil(-9, -92, 16, 1, 0.22), -9, -92, 16, 1, 0.22), v.curva([[-13, -85], [-21, -80], [-23.5, -70], [-21, -57], [-20, -47], [-21, -38], [-19, -24], [-19, -10], [-18, -3], [-18, 0], [-5, 0], [-6, -3], [-11, -5], [-10, -14], [-8, -26], [-4, -44], [-4, -58], [-1, -72], [-3, -82], [-7, -86]])), pi = v.tubo([[-10, -42, 6], [-5, -24, 4.4], [-3, -6, 3], [-3, -2, 2.2]]), zap = v.curva([[-6, -4], [2, -3], [7, -1], [7, 0.2], [-6, 0.2]]);
    const pelo = v.curva([[2, -92], [6, -97], [12, -95], [16, -88], [16, -78], [19, -68], [15, -62], [11, -66], [9, -76], [7, -84]]), ella = or(v.perfil(8, -86, 14.4, -1, 0.1, true), pelo, v.curva([[6, -78], [13, -75], [16, -68], [13, -57], [12, -52], [18, -44], [21, -32], [21, -22], [12, -20.5], [1, -22], [0, -34], [2, -46], [3, -56], [0, -68], [2, -76]]), v.tubo([[15, -24, 3.4], [15, -12, 2.8], [14, -4, 1.7], [12, -1.6, 1.4]]), v.tubo([[7, -24, 3.4], [6, -12, 2.8], [8, -4, 1.7], [5, -1.5, 1.4]]), v.curva([[15, -4], [14, 0], [6, 0.2], [2, 0], [7, -3]])); let S = v.pon(or(el, pi, zap), ella); 
    S = v.pon(S, v.tubo([[-15, -76, 4.2], [-9, -64, 3.6], [2, -58, 3], [11, -59, 2.4], [15, -61, 1.9]]), v.elipse(-17, -76, 6, 6)); return v.pon(S, v.tubo([[12, -72, 2.8], [5, -74, 2.5], [-6, -79, 2.2], [-15, -82, 2], [-19, -80, 1.6]]), v.elipse(13, -72, 3.4, 4)); },
  /* él la levanta en brazos */
  vuelo: v => { const el = or(v.pelo(v.perfil(-8, -81, 15, 1, -0.36), -8, -81, 15, 1, -0.36), v.curva([[-12, -73], [-19, -69], [-22, -60], [-20, -48], [-17, -40], [-17, -30], [-16, -14], [-16, -3], [-16, 0], [-3, 0], [-4, -3], [-9, -5], [-7, -18], [-5, -34], [-3, -44], [-1, -58], [-2, -68], [-6, -74]]), v.tubo([[-9, -40, 5.6], [-4, -22, 4.2], [0, -6, 2.8], [1, -2, 2]]), v.curva([[-2, -4], [6, -3], [10, -1], [10, 0.2], [-2, 0.2]]));
    const ella = or(v.perfil(5, -98, 13.6, -1, -0.42, true), v.curva([[2, -104], [9, -106], [16, -100], [19, -90], [23, -82], [19, -78], [14, -82], [11, -90]]), v.curva([[6, -91], [12, -88], [15, -80], [13, -70], [15, -62], [19, -54], [18, -44], [9, -40], [1, -44], [0, -56], [2, -68], [0, -78], [2, -88]]), v.tubo([[12, -46, 5.4], [17, -33, 4.4], [27, -30, 3.8], [36, -33, 2.4], [39, -36, 1.9]]), v.curva([[37, -34], [38, -38], [43, -44], [45, -43], [43, -36], [40, -32]]), v.tubo([[7, -45, 5.4], [9, -29, 4.4], [18, -20, 3.8], [28, -20, 2.4], [31, -22, 1.9]]), v.curva([[29, -20], [30, -24], [35, -30], [37, -29], [35, -22], [32, -18]]));
    let S = v.pon(el, ella); S = v.pon(S, v.tubo([[-15, -65, 4], [-9, -54, 3.5], [2, -48, 3], [12, -50, 2.4], [16, -52, 1.9]]), v.elipse(-16, -64, 6, 6)); return v.pon(S, v.tubo([[11, -84, 2.7], [3, -80, 2.4], [-8, -75, 2.1], [-16, -72, 1.8]]), v.elipse(12, -84, 3.2, 4)); },
  /* de espaldas, juntos y con el brazo por encima */
  juntos: v => { const el = or(v.elipse(-9, -90, 6.4, 8.4), v.curva([[-15.6, -90], [-15.8, -96], [-12, -100], [-5.6, -99.8], [-2, -96], [-2.6, -90], [-9, -88]]), v.elipse(-2.8, -88, 1.3, 2.2), v.elipse(-9, -84, 3.8, 8), v.elipse(-15.2, -88, 1.3, 2.2), v.curva([[-13, -80], [-22, -76.5], [-26, -70], [-27.5, -56], [-28, -42], [-25, -40], [-22.6, -54], [-21.4, -60], [-21, -48], [-21, -30], [-20.5, -14], [-20, -4], [-22, 0], [-11, 0], [-11.4, -4], [-10.4, -24], [-9.6, -40], [-8.8, -24], [-8.4, -4], [-8, 0], [3, 0], [1, -4], [2, -20], [3, -40], [4, -56], [5, -70], [2, -76.5], [-5, -80]]));
    const ella = or(v.elipse(8.5, -82, 5.6, 7.2, -0.3), v.curva([[2, -85], [8, -90], [14, -86], [16, -76], [18, -64], [16, -56], [9, -55], [5, -60], [4, -72]]), v.curva([[6, -72], [14, -71], [19.5, -67], [21.5, -56], [22, -44], [20, -41], [18, -50], [17, -58], [16, -50], [19, -40], [22, -26], [22, -21], [13, -19.6], [3, -21], [4, -34], [6, -46], [5, -58]]), v.tubo([[8.6, -23, 3.2], [9, -12, 2.6], [9, -4, 1.5]]), v.tubo([[16.4, -23, 3.2], [16, -12, 2.6], [15.6, -4, 1.5]]), v.curva([[7.4, -4.6], [10.6, -4.6], [11.4, 0], [6.4, 0]]), v.curva([[14, -4.6], [17.2, -4.6], [18.4, 0], [13.2, 0]]));
    const S = v.pon(el, ella); return v.pon(S, v.tubo([[-2, -73, 3.6], [6, -68, 3.2], [14, -61, 2.7], [18, -57, 2.2]]), v.elipse(-5, -73, 6, 5)); },
  /* paseando de la mano */
  paseo: v => { const el = or(v.pelo(v.perfil(12, -91, 15.4, -1, 0.05), 12, -91, 15.4, -1, 0.05), v.curva([[11, -84], [6, -79], [4, -68], [6, -56], [7, -46], [6, -36], [20, -36], [21, -48], [22, -60], [22, -72], [19, -80], [15, -84]]), v.tubo([[11, -40, 5.6], [6, -24, 4.4], [3, -8, 3], [2, -3, 2.4]]), v.curva([[5, -5], [5, 0], [-6, 0], [-5, -2.4], [0, -4.6]]), v.tubo([[16, -40, 5.8], [20, -26, 4.4], [26, -11, 3], [29, -5, 2.4]]), v.curva([[31, -7], [33, -2], [27, 1.4], [21, 3], [21, 0.6], [26, -4]]), v.tubo([[19, -76, 3.6], [24, -64, 3], [27, -52, 2.4], [25, -45, 2]]));
    const ella = or(v.perfil(-14, -84, 14, 1, -0.05, true), v.curva([[-12, -91], [-17, -92], [-22, -86], [-23, -76], [-27, -64], [-21, -58], [-16, -64], [-15, -76]]), v.curva([[-17, -77], [-10, -76], [-7, -68], [-10, -56], [-8, -48], [-4, -36], [-3, -24], [-14, -20.6], [-29, -24], [-26, -36], [-21, -48], [-20, -56], [-22, -68]]), v.tubo([[-11, -24, 3.4], [-8, -13, 2.8], [-7, -4, 1.6]]), v.curva([[-9, -5], [-5, -4], [1, -0.6], [1, 0], [-9, 0]]), v.tubo([[-20, -24, 3.4], [-23, -13, 2.8], [-29, -5, 1.6]]), v.curva([[-31, -6], [-27, -4], [-24, 1], [-25, 2], [-31, -1.4]]), v.tubo([[-19, -73, 2.8], [-24, -62, 2.4], [-29, -52, 2], [-28, -47, 1.6]]));
    return or(v.pon(el, ella), v.tubo([[-10, -72, 2.8], [-5, -60, 2.4], [-1, -48, 2.1], [0, -44, 2.4]]), v.tubo([[8, -76, 3.4], [4, -62, 2.8], [1, -50, 2.4], [0, -44, 2.4]])); },
  /* él de rodillas con el anillo y ella de pie */
  pregunta: v => { const el = or(v.pelo(v.perfil(-17, -61, 14.4, 1, -0.14), -17, -61, 14.4, 1, -0.14), v.curva([[-20, -54], [-27, -49], [-30, -38], [-28, -26], [-27, -17], [-14, -16], [-12, -28], [-11, -40], [-13, -50], [-16, -54]]), v.tubo([[-21, -19, 6], [-9, -21, 5], [-2, -19, 4], [-2, -9, 3.2], [-3, -3, 2.4]]), v.curva([[-6, -4], [1, -3.4], [6, -1], [6, 0], [-6, 0]]), v.tubo([[-22, -18, 6], [-22, -8, 4.6], [-23, -4, 3.4]]), v.tubo([[-22, -4, 3.6], [-34, -3.4, 2.8], [-41, -3, 2.2]]), v.curva([[-40, -5.4], [-44, -6], [-46, 0], [-38, 0]]), v.tubo([[-20, -45, 3.6], [-11, -38, 3], [-3, -44, 2.4], [2, -48, 2]]), v.elipse(4, -50.4, 2.2, 1.6));
    const ella = or(v.perfil(22, -83, 14, -1, 0.16, true), v.curva([[19, -90], [25, -91], [31, -84], [32, -72], [36, -62], [31, -56], [26, -62], [24, -74]]), v.curva([[21, -76], [27, -74], [31, -67], [28, -56], [28, -50], [33, -40], [36, -26], [36, -21], [25, -19], [13, -21], [14, -34], [17, -46], [18, -56], [15, -67], [17, -75]]), v.tubo([[29, -23, 3.3], [29, -12, 2.7], [28, -4, 1.6]]), v.tubo([[20, -23, 3.3], [20, -12, 2.7], [21, -4, 1.6]]), v.curva([[29.6, -5], [28.4, 0], [18, 0], [13, 0], [18, -2.6], [21, -5]])); return or(el, v.pon(ella, v.tubo([[25, -70, 2.8], [18, -60, 2.4], [12, -64, 2], [13, -72, 1.8], [14, -76, 1.9]]), v.elipse(26, -70, 3.4, 4))); },
  /* baile de boda: vestido largo y velo */
  baile: v => { const el = or(v.pelo(v.perfil(13, -91, 15.6, -1, 0.1), 13, -91, 15.6, -1, 0.1), v.curva([[15, -84], [23, -79], [26, -68], [24, -54], [25, -44], [24, -28], [25, -12], [25, 0], [13, 0], [14, -4], [12, -14], [10, -30], [7, -46], [6, -60], [5, -72], [8, -81]]), v.tubo([[14, -42, 5.6], [9, -24, 4.4], [6, -6, 3]]), v.curva([[8, -5], [8, 0], [-4, 0], [-2, -2.6]]));
    const ella = or(v.perfil(-5, -86, 14, 1, -0.12, true), v.elipse(-11, -91, 4, 3.6), v.curva([[-8, -78], [-2, -76], [2, -68], [-1, -57], [0, -50], [5, -38], [8, -20], [8, 0], [-14, 0], [-38, 0], [-52, 0], [-40, -8], [-27, -24], [-18, -40], [-12, -52], [-12, -60], [-14, -70], [-12, -77]])), pl = or(v.trazo([[-9, -46], [-16, -26], [-30, -8]], 1.1), v.trazo([[-5, -44], [-7, -24], [-14, -5]], 1.1), v.trazo([[-1, -40], [1, -22], [0, -5]], 1.1)); let S = v.pon(el, sub(ella, pl)); S = v.pon(S, v.tubo([[21, -75, 4], [15, -62, 3.4], [5, -56, 2.8], [-5, -57, 2.2], [-10, -59, 1.8]]), v.elipse(22, -74, 5, 6)); return v.pon(S, v.tubo([[-6, -73, 2.7], [2, -71, 2.4], [11, -78, 2.1], [19, -81, 1.8]]), v.elipse(-8, -73, 3.4, 4)); },
  /* sentados de espaldas, con la cabeza apoyada */
  sentados: v => { const el = or(v.elipse(9, -49, 6.6, 8.2), v.curva([[2, -49], [1.4, -55], [6, -59.8], [13, -59.4], [16.6, -54], [16, -48], [9, -46]]), v.elipse(15.6, -47, 1.3, 2.2), v.elipse(9.4, -42, 4, 7), v.curva([[5, -38], [13, -38], [22, -34], [27, -24], [28, -8], [28, 6], [2, 6], [1, -8], [1, -24], [1, -34]])), ella = or(v.elipse(-5, -42, 5.8, 7, 0.34), v.curva([[1, -45], [-5, -49], [-11, -45], [-14, -36], [-15, -24], [-12, -16], [-5, -14], [0, -18], [0, -32]]), v.curva([[-8, -32], [-14, -29], [-18, -20], [-16, -8], [-20, 0], [-21, 6], [2, 6], [1, -10], [0, -24], [-2, -31]])); const S = v.pon(el, ella); return v.pon(S, v.tubo([[4, -31, 3.4], [-5, -25, 3], [-13, -19, 2.4], [-15, -16, 2]]), v.elipse(6, -31, 5, 5)); },
};

/* manos a línea: cada dedo tapa a los de detrás */
const recManos = (v, u, o) => { const d = P => v.tubo(P), [ax, ay, bx, by] = o.brazo, a = Math.atan2(by - ay, ax - bx), pu = s => { const m = u.dr(c => { c.save(); c.translate(s * ax, ay); c.rotate(s * (Math.PI / 2 - a)); c.fillRect(-12, -15, 24, 20); c.restore(); }), r = u.dr(c => { c.save(); c.translate(s * ax, ay); c.rotate(s * (Math.PI / 2 - a)); c.lineWidth = v.lin * 0.8; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(-12 + i * 4.8, -11.4); c.lineTo(-12 + i * 4.8, 1.6); c.stroke(); } c.restore(); }); return { m, r }; }, A = pu(1), B = pu(-1);
  let M = v.linea([d([[ax, ay, 9], [bx, by, 7.6], [17, 5, 8.4], [8, 13, 10]]), A.m, or(d([[-ax, ay, 9], [-bx, by, 7.6], [-16, 6, 9]]), v.curva([[-22, -2], [-12, -7], [0, 0], [9, 8], [8, 22], [0, 32], [-12, 33], [-22, 24], [-26, 10]])), B.m, d([[-13, 30, 3.6], [-6, 38.4, 3.8], [2, 41, 3.4]]), d([[-6, 27, 3.8], [1, 35.4, 3.8], [9, 37, 3.4]]), d([[17, 27, 3.8], [6, 31, 3.9], [-6, 26, 3.6], [-9, 20, 3.3]]), d([[20, 19, 4], [8, 23, 4.2], [-6, 18, 3.9], [-10.6, 11, 3.5]]), d([[21, 10, 4.2], [9, 14.4, 4.3], [-5, 9, 4], [-11, 2, 3.6]]), d([[19, 1, 4.2], [8, 5, 4.2], [-3, 0, 3.9], [-8, -6, 3.4]]), d([[-17, -3, 4.6], [-5, -8, 4.5], [7, -5, 4.2], [13, 1, 3.7]])]); if (o.canale) M = or(M, and(A.r, u.mm(A.m, -0.5)), and(B.r, u.mm(B.m, -0.5)));
  if (o.pulsera) { const x = (ax * 0.28 + bx * 0.72), y = (ay * 0.28 + by * 0.72), br = d([[ax * 0.4 + bx * 0.6, ay * 0.4 + by * 0.6, 9], [bx, by, 8.4]]), l = u.dr(c => { c.lineWidth = v.lin * 0.8; c.save(); c.translate(-x, y); c.rotate(-(Math.PI / 2 - a)); c.beginPath(); c.moveTo(-8.6, -2); c.quadraticCurveTo(0, 2.6, 8.6, -2); c.stroke(); c.restore(); }); M = or(M, l, u.cor(-x - 2.4, y + 5, 6)); } return M; };
const REC_MANO = {
  cogidas: (v, u) => recManos(v, u, { brazo: [49, -39, 29, -13] }),
  entrelazadas: (v, u) => u.esp(recManos(v, u, { brazo: [35, -44, 24, -14], canale: true, pulsera: true })),
  menique: (v, u) => { const d = P => v.tubo(P), lado = s => { const m = P => d(P.map(q => [s * q[0], q[1], q[2]])); return [m([[70, 21, 9], [60, 16, 8.4], [46, 5, 10.4], [38, -2, 14]]), { m: u.dr(c => { c.save(); c.translate(s * 74, 23); c.rotate(s * 0.46); c.fillRect(-9, -12.4, 19, 24.8); c.restore(); }) }, m([[42, 2, 5], [30, 1, 4.9], [21, 2.6, 4.5]]), m([[42, -7, 5.1], [29, -8.6, 5], [19, -6.6, 4.6]]), m([[41, -16.4, 5.1], [30, -18.4, 5], [20.6, -16, 4.6]]), m([[47, -2, 5.4], [43, -14, 5.2], [34, -22, 4.7], [27, -23, 4.2]])]; }, men = s => d([[37, 11.4, 4.8], [23, 12.6, 4.5], [10, 8.6, 4.2], [1, -1, 4], [-3.4, -11, 3.7]].map(q => [s * q[0], q[1], q[2]])); const L = v.linea([...lado(1), ...lado(-1), men(1), men(-1)]), en = u.r(-0.6, -30, 12, -0.6), D = v.linea([men(-1), men(1)]), ta = and(en, or(men(1), men(-1))); return or(sub(L, ta), and(D, ta)); },
};
/* adornos de las tarjetas: qué se dibuja (corazón, dos, con flecha) y con qué trazo. Todo dibujado aquí */
const REC_ADO = { corazon: 'Un corazón', dos: 'Dos corazones', flecha: 'Corazón con flecha', nada: 'Nada' }, REC_TRZ = { limpio: 'Tinta, relleno', lapiz: 'Lápiz', cera: 'Cera', cruzado: 'Rayado cruzado', puntos: 'A rayitas' };
function recTrazo(u, x, y, h, g, est) {
  const C = u.dr(c => { c.translate(x, y); c.rotate(g); c.translate(0, h / 2); mesaCorazon(c, h); }); if (!est || est === 'limpio') return C; const w = Math.max(0.8 / u.k, Math.min(1.4, h * 0.04)), ray = (ang, sep, gr, dash) => u.dr(c => { c.translate(x, y); c.rotate(g + ang); c.lineWidth = gr; c.lineCap = 'round'; if (dash) c.setLineDash(dash); let i = 0; for (let a = -h; a <= h; a += sep) { if (dash) c.lineDashOffset = (i++ * 37 % 11) / 11 * (dash[0] + dash[1]); c.beginPath(); c.moveTo(-h, a); c.lineTo(h, a + (dash ? 0 : 0.0)); c.stroke(); } });
  if (est === 'lapiz') return or(u.aro(C, 0, w), and(u.flaco(C, w * 0.6), ray(-0.95, w * 2.7, w)));
  if (est === 'cruzado') return or(u.aro(C, 0, w * 1.15), and(u.flaco(C, w * 0.6), or(ray(-0.8, w * 3.3, w), ray(0.8, w * 3.3, w))));
  if (est === 'puntos') return sub(C, ray(-1.05, Math.max(2.6 * w, h * 0.11), w, [h * 0.075, h * 0.13]));
  /* cera: borde irregular y huecos por donde se ve el papel */
  const P = regOndas(u.F, C, 0, 1.5 * u.k), ru = u.F.draw(c => { P.forEach(([a, b], i) => { c.beginPath(); c.arc(a, b, (0.35 + (i * 29 % 13) / 13 * 0.75) * u.k * Math.min(1.2, h / 20), 0, 7); c.fill(); }); }); return sub(or(u.flaco(C, 0.35), ru), and(u.flaco(C, 1.1), ray(-1.05, Math.max(2.4 * w, h * 0.1), w, [h * 0.11, h * 0.09])));
}
function recAdorno(u, p, x, y, h) {
  const q = p.adorno || 'corazon', est = p.trazo || 'limpio', el = (n, id, f, g = 0) => u.F.el(n, f, { id, tipo: 'cor', g }), sep = Math.max(0.7, h * 0.035); if (q === 'nada') return u.nada;
  if (q === 'dos') { const b = el('Corazón 2', 'cor2', () => recTrazo(u, x + h * 0.42, y + h * 0.1, h * 0.68, 0.2, est), 0.2), a = el('Corazón', 'cor', () => recTrazo(u, x - h * 0.24, y, h * 0.94, -0.14, est), -0.14); return or(sub(a, u.gordo(fillHoles(u.F, b), sep)), b); }
  const c = el('Corazón', 'cor', () => recTrazo(u, x, y, h, 0, est)); if (q !== 'flecha') return c;
  /* la flecha pasa por detrás: entra por abajo a la izquierda y sale por arriba a la derecha */
  const f = u.F.el('Flecha', () => u.dr(k => { const L = h * 0.98, w = Math.max(0.9 / u.k, h * 0.055), pt = h * 0.2; k.translate(x, y); k.rotate(-0.5); k.lineWidth = w; k.lineCap = 'round'; k.beginPath(); k.moveTo(-L, 0); k.lineTo(L - pt * 0.6, 0); k.stroke(); k.beginPath(); k.moveTo(L + pt * 0.3, 0); k.lineTo(L - pt, -pt * 0.62); k.lineTo(L - pt * 0.62, 0); k.lineTo(L - pt, pt * 0.62); k.closePath(); k.fill(); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const a = -L + i * h * 0.105; k.beginPath(); k.moveTo(a, 0); k.lineTo(a - h * 0.12, s * h * 0.12); k.stroke(); } }), { id: 'flecha', tipo: 'cor', g: -0.5 }); return or(sub(f, u.gordo(fillHoles(u.F, c), sep)), c);
}
/* papel rayado: una raya justo debajo de cada texto, que se abre al llegar a las letras */
function recRayado(u, p, W) {
  if (!p.papel) return u.nada; const F = u.F, L = [], tx = or(u.nada, ...F.els.filter(e => !e.no && K.count(e.M)).map(e => e.M)); for (const e of F.els) { if (e.no || e.tipo !== 'txt' || !K.count(e.M)) continue; const m = measure([e.et], font(e.q.f || (e.id === 'fecha' ? 'nunito' : p.fuente))), h1 = e.w * m.h / m.w, n = e.h > 1.7 * h1 ? 2 : 1, z = e.h / ((n - 1) * 1.06 + m.h); if (e.id === 'fecha') continue; for (let i = 0; i < n; i++) L.push([e, e.h / 2 - m.bot * z - i * 1.06 * z]); }
  return F.el('Rayas', () => sub(u.dr(c => { const g = Math.max(0.7 / u.k, 0.8); c.lineWidth = g; for (const [e, d] of L) { c.save(); c.translate(e.x / u.k, e.y / u.k); c.rotate(e.g); c.beginPath(); const x0 = e.x / u.k; c.moveTo(-W + 6 - x0, d / u.k + g * 0.7); c.lineTo(W - 6 - x0, d / u.k + g * 0.7); c.stroke(); c.restore(); } }), u.gordo(tx, 0.8)), { id: 'papel', tipo: 'raya' });
}
/* punta de una línea: sigue más allá de su final y se va afinando. P(t) da el punto y el giro, de 0 a 1 */
const recCola = (c, P, w, fin) => { c.beginPath(); const n = 24, a = [], b = []; for (let i = 0; i <= n; i++) { const [x, y, g] = P(i / n), r = (w + (fin - w) * i / n) / 2; a.push([x - Math.sin(g) * r, y + Math.cos(g) * r]); b.push([x + Math.sin(g) * r, y - Math.cos(g) * r]); } [...a, ...b.reverse()].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
/* composiciones: dibujo + línea + nombres */
const recSilU = (u, p) => { const sc = { av: { push: s => u.av(s) } }, w = recU(u.F, p, sc, u.k), v = recPluma(p, w), par = (n, x, y, e) => { const z = recU(u.F, p, sc, u.k * e, y / e, x / e); return REC_PAR[n](recPluma(p, z)); }, mano = (n, x, y, e) => { const z = recU(u.F, p, sc, u.k * e, y / e, x / e); return REC_MANO[n](recPluma(p, z), z); }, l = v.lin,
  suelo = (a, b = -a, y = 50) => u.F.el('Línea', () => { const x0 = Math.min(a, b), x1 = Math.max(a, b), pu = (+p.puntas || 0) / 100 * 22, R = w.r(x0, y - l, x1, y); return pu ? or(R, u.dr(c => { const fin = Math.max(0.8 / u.k, l * 0.3), y0 = y - l / 2; for (const [x, s] of [[x0, -1], [x1, 1]]) recCola(c, t => [x + s * (pu * t - 0.2), y0 + (l - fin) / 2 * t, 0], l, fin); })) : R; }, { id: 'raya', tipo: 'raya' }), aroE = (x, y, a, b, g = l) => sub(v.elipse(x, y, a, b), v.elipse(x, y, a - g, b - g)),
  /* nombre apoyado por dentro (o por fuera) de una elipse, girado como ella */
  enE = (s, x, y, a, b, dx, W, H, fuera) => { a -= l / 2; b -= l / 2; const q = Math.sqrt(1 - (dx / a) ** 2), g = -(b / a) * (dx / a) / q; return v.nom(s, x + dx, y + (fuera ? -1 : 1) * b * q, W, H, { g: Math.atan(g) * (fuera ? -1 : 1) }); }; return { w, v, par, mano, l, suelo, aroE, enE }; };
const recNoms = p => [p.nombre1, p.nombre2].map(q => String(q || '').trim()), recJuntos = p => recNoms(p).filter(Boolean).join(' & ');
const REC_SIL = {
  manos: { tam: [212, 104], dib: (p, u) => { const { w, v, mano, l } = recSilU(u, p), [a, b] = recNoms(p), ra = s => v.tubo([[s * 58, -34, l / 2], [s * 68, -28, l / 2], [s * 105, -28, l / 2]]); return { S: or(mano('cogidas', 0, 8, 1), a ? or(u.F.el('Línea 1', () => ra(-1), { id: 'raya1', tipo: 'raya' }), v.nom(a, -86, -28, 35, 18)) : u.nada, b ? or(u.F.el('Línea 2', () => ra(1), { id: 'raya2', tipo: 'raya' }), v.nom(b, 86, -28, 35, 18)) : u.nada), pie: 30, sube: 3 }; } },
  menique: { tam: [142, 104], dib: (p, u) => { const { w, v, mano, l, suelo } = recSilU(u, p), [a, b] = recNoms(p), C = w.cor(0, 1, 102), M = mano('menique', 0, -8, 0.8), f = fillHoles(u.F, M), h = suelo(70, -70, 52); return { S: or(sub(sub(C, w.mm(C, -l * u.k)), w.mm(f, 1)), M, h, v.nom(a, -46, 52 - l / 2, 40, 17), v.nom(b, 46, 52 - l / 2, 40, 17)), pie: 40, sube: 2 }; } },
  entrelazadas: { tam: [136, 106], dib: (p, u) => { const { v, mano, suelo, l } = recSilU(u, p), [a, b] = recNoms(p); return { S: or(mano('entrelazadas', 0, 10, 1), suelo(68, -68, 53), v.nom(a, -45, 53 - l / 2, 40, 18), v.nom(b, 45, 53 - l / 2, 40, 18)), pie: 40, sube: 3 }; } },
  beso: { tam: [124, 104], dib: (p, u) => { const { w, v, aroE, enE, l } = recSilU(u, p), [a, b] = recNoms(p), el = or(v.pelo(v.perfil(-19, -20, 46, 1, 0.13), -19, -20, 46, 1, 0.13), v.curva([[-31, 2], [-48, 12], [-55, 28], [-53, 44], [-12, 44], [-6, 30], [-9, 14], [-17, 6]])), ella = or(v.perfil(18, -15, 42, -1, 0.1, true), v.curva([[6, -30], [14, -41], [28, -39], [37, -28], [36, -14], [43, 0], [45, 16], [37, 26], [30, 16], [28, 2], [24, -10], [16, -22]]), v.curva([[22, 6], [36, 12], [48, 24], [50, 44], [4, 44], [0, 32], [6, 20], [14, 12]])); let S = v.pon(el, ella, null, 1.1); S = v.pon(S, v.tubo([[34, 24, 6], [18, 20, 5], [2, 10, 4], [-14, 6, 3.4], [-22, 2, 3]]), v.elipse(38, 25, 8, 8), 1.1); const R = aroE(0, 38, 61, 14), dentro = v.elipse(0, 38, 61, 14); S = or(sub(S, dentro), R, w.r(-6, 22, 6, 52)); return { S: or(S, enE(a, 0, 38, 61, 14, -33, 38, 16), enE(b, 0, 38, 61, 14, 33, 38, 16)), pie: 36, sube: 5 }; } },
  vuelo: { tam: [130, 106], dib: (p, u) => { const { v, par, aroE, enE } = recSilU(u, p), [a, b] = recNoms(p); return { S: or(par('vuelo', 2, 51, 0.97), u.F.el('Aro', () => aroE(0, 32, 64, 21), { id: 'raya', tipo: 'raya' }), enE(a, 0, 32, 64, 21, -38, 34, 15), enE(b, 0, 32, 64, 21, 40, 32, 15)), pie: 34, sube: 3 }; } },
  baile: { tam: [140, 104], dib: (p, u) => { const { v, par, l } = recSilU(u, p), [a, b] = recNoms(p), q = l / 2, g = -0.4; return { S: or(par('baile', 34, 52, 1), v.tubo([[24, -42, q], [6, -33, q], [-20, -22, q], [-46, -11, q], [-62, 0, q], [-66, 14, q], [-54, 27, q], [-32, 36, q], [-10, 43, q], [4, 47, q]]), v.tubo([[22, -30, q], [8, -14, q], [-8, -4, q], [-30, 5.4, q], [-44, 13, q], [-40, 24, q], [-20, 31, q], [0, 36, q], [12, 40, q]]), v.nom(a, -20, -22, 48, 17, { g }), v.nom(b, -19, 0.8, 34, 13, { g })), pie: 76, px: 22, sube: 3 }; } },
  abrazo: { tam: [106, 104], dib: (p, u) => { const { w, v, par, l } = recSilU(u, p), [a, b] = recNoms(p), C = w.cor(0, 0, 104), R = sub(C, w.mm(C, -4.6 * u.k)), y = -8; return { S: or(R, and(C, w.r(-60, 32, 60, 60)), par('abrazo', 1, 33, 0.68), u.F.el('Línea 1', () => and(C, w.r(-60, y - l, -12, y)), { id: 'raya1', tipo: 'raya' }), u.F.el('Línea 2', () => and(C, w.r(14, y - l, 60, y)), { id: 'raya2', tipo: 'raya' }), v.nom(a, -29, y - l / 2, 29, 17), v.nom(b, 30, y - l / 2, 29, 17), w.r(-14, 46, 14, 52)), pie: 28, sube: 6 }; } },
  luna: { tam: [112, 112], dib: (p, u) => { const { w, v, par } = recSilU(u, p); return { S: or(sub(w.d(2, 9, 47), w.d(9, 0, 39)), par('sentados', 6, 34, 0.92), v.arco(recJuntos(p), 2, 9, 47, 15, 2.1, -0.72)), pie: 34, sube: 5, redonda: true }; } },
  perfiles: { tam: [118, 104], dib: (p, u) => { const { w, v, suelo, l } = recSilU(u, p), [a, b] = recNoms(p), C = w.cor(0, 0, 104), I = w.mm(C, -4 * u.k), el = or(v.pelo(v.perfil(-23, -13, 48, 1, 0.02), -23, -13, 48, 1, 0.02), v.curva([[-40, -4], [-60, -10], [-56, 30], [-14, 46], [-9, 38], [-18, 20], [-22, 8]])), ella = or(v.perfil(23, -12, 45, -1, 0, true), v.curva([[10, -30], [18, -39], [36, -40], [60, -30], [56, 20], [40, 16], [34, 0], [28, -14], [18, -24]]), v.curva([[24, 6], [40, 4], [52, 16], [30, 40], [13, 46], [9, 38], [17, 22]])), hi = v.trazo([[13, -26], [25, -17], [32, 0], [38, 16]], 1.2); return { S: or(sub(C, I), and(I, or(el, sub(ella, hi))), suelo(59, -59, 52), v.nom(a, -38, 52 - l / 2, 38, 17), v.nom(b, 38, 52 - l / 2, 38, 17)), pie: 36, sube: 4 }; } },
  infinito: { tam: [140, 104], dib: (p, u) => { const { v, par, aroE, enE } = recSilU(u, p), [a, b] = recNoms(p); return { S: or(par('abrazo', 1, 52, 1.02), u.F.el('Aro 1', () => aroE(-39, 26, 31, 19), { id: 'raya1', tipo: 'raya' }), u.F.el('Aro 2', () => aroE(41, 26, 29, 19), { id: 'raya2', tipo: 'raya' }), enE(a, -39, 26, 31, 19, -4, 40, 19), enE(b, 41, 26, 29, 19, 6, 36, 19)), pie: 40, sube: 3 }; } },
  pregunta: { tam: [112, 112], dib: (p, u) => { const { w, v, par, suelo } = recSilU(u, p), [a, b] = recNoms(p), arc = (r, g) => w.dr(c => { c.lineWidth = g; c.beginPath(); c.moveTo(-r, 56); c.lineTo(-r, 6); c.arc(0, 6, r, Math.PI, 0); c.lineTo(r, 56); c.stroke(); }); return { S: or(arc(42, 4.4), arc(47, 1.8), and(w.dr(c => { c.lineWidth = 1.6; for (let i = 0; i <= 12; i++) { const g = Math.PI + i * Math.PI / 12; c.beginPath(); c.moveTo(Math.cos(g) * 42, 6 + Math.sin(g) * 42); c.lineTo(Math.cos(g) * 47, 6 + Math.sin(g) * 47); c.stroke(); } }), w.r(-60, -60, 60, 6)), par('pregunta', 4, 54.6, 0.8), w.r(-50, 53.6, 50, 56), v.arco(a, 0, 6, 47.6, 16, 0.95, -0.72), v.arco(b, 0, 6, 47.6, 16, 0.95, 0.72)), pie: 70, sube: 3 }; } },
  juntos: { tam: [136, 104], dib: (p, u) => { const { w, v, par, aroE, enE, suelo } = recSilU(u, p), [a, b] = recNoms(p); return { S: or(par('juntos', 2, 51, 1), u.F.el('Arco', () => and(aroE(0, 52, 66, 21), w.r(-70, 0, 70, 52)), { id: 'arco', tipo: 'raya' }), suelo(66, -66, 52), enE(a, 0, 52, 66, 21, -42, 36, 18, true), enE(b, 0, 52, 66, 21, 43, 36, 18, true)), pie: 50, sube: 3 }; } },
  paseo: { tam: [92, 118], dib: (p, u) => { const { v, w, par, aroE } = recSilU(u, p), rx = 42, ry = 50, R = rx * rx / ry; return { S: or(par('paseo', 0, 56, 0.86), aroE(0, 9, rx, ry, 2.8), w.r(-28, 55, 30, 59), v.arco(recJuntos(p), 0, 9 - ry + R, R, 14, 1.75)), pie: 44, sube: 4 }; } },
  marco: { tam: [110, 104], dib: (p, u) => { const { w, v, l } = recSilU(u, p), [a, b] = recNoms(p), C = w.cor(0, 0, 104), g = Math.max(2.6, l), R = sub(C, w.mm(C, -g * u.k)), li = y => and(C, w.r(-60, y - l, 60, y)); return { S: or(R, a ? or(u.F.el('Línea 1', () => li(-15), { id: 'raya1', tipo: 'raya' }), v.nom(a, 0, -15 - l / 2, 66, 21)) : u.nada, b ? or(u.F.el('Línea 2', () => li(13), { id: 'raya2', tipo: 'raya' }), v.nom(b, 0, 13 - l / 2, 46, 20)) : u.nada, u.dr(c => { c.beginPath(); c.moveTo(-13, 52); c.lineTo(-13, 49); c.quadraticCurveTo(-5, 47, -2.4, 40); c.lineTo(2.4, 40); c.quadraticCurveTo(5, 47, 13, 49); c.lineTo(13, 52); c.closePath(); c.fill(); })), pie: 26, sube: 2 }; } },
  iniciales: { tam: [166, 62], dib: (p, u) => { const { w, v, l } = recSilU(u, p), [a, b] = recNoms(p).map(recIni), g = Math.max(3, l), le = (t, x) => v.nom(t, x, 21.4 + g / 2, 48, 56); return { S: or(le(a, -56), le(b, 56), w.cor(0, 1, 44), w.r(-80, 21.4, 80, 21.4 + g)), pie: 44, sube: 12 }; } },
  love: { tam: [170, 78], dib: (p, u) => { const { w, v, l } = recSilU(u, p), R = w.r(-85, -2, 85, 39, 20), g = Math.max(2.8, l), T = String(p.palabra || '').trim(); return { S: or(sub(R, w.mm(R, -g * u.k)), v.nom(T, 0, -2 + g / 2, 128, 38), v.nom(recJuntos(p), 0, 39 - g / 2, 118, 20)), pie: 58, sube: 2 }; } },
  tuyyo: { tam: [196, 62], dib: (p, u) => { const { w, v, l } = recSilU(u, p), [a, b] = recNoms(p), f = font(p.fuente), m = measure(['&'], f), z = Math.min(40 / m.w, 60 / m.h) * u.k, y = 25, g = Math.max(2.8, l); return { S: or(u.F.text(['&'], f, z, 0, (31 - m.h * z / u.k / 2) * u.k), w.r(-88, y - g, 88, y), w.cor(-90, 20, 14), w.cor(90, 20, 14), v.nom(a, -51, y - g / 2, 58, 24), v.nom(b, 51, y - g / 2, 58, 24)), pie: 44, sube: 6 }; } },
  aniversario: { tam: [186, 88], dib: (p, u) => { const { w, v, l } = recSilU(u, p), R = w.r(-78, 0, 78, 44, 21), g = Math.max(2.8, l), T = String(p.palabra || '').trim(); return { S: or(sub(R, w.mm(R, -g * u.k)), v.nom(T, 0, g / 2, 124, 44), w.cor(-83, 22, 17), w.cor(83, 22, 17), v.nom(recJuntos(p), 0, 44 - g / 2, 110, 21)), pie: 58, sube: 2 }; } },
  propio: { tam: [140, 104], dib: (p, u) => { const { w, v, suelo, l } = recSilU(u, p), [a, b] = recNoms(p); let D = u.nada; if (p.img) { const r = Math.max(0.2, Math.min(4, p.img.width / p.img.height || 1)), al = Math.min(102, Math.min(100, (a || b ? 72 : 134) / r) * (p.tamDib || 100) / 100, 138 / r); D = u.F.image(p.img, 0, (51 - al / 2) * u.k, al * r * u.k, al * u.k, { thr: p.umbral }); D = or(D, u.nada); } return { S: or(D, suelo(68, -68, 52), v.nom(a, -48, 52 - l / 2, 38, 18), v.nom(b, 48, 52 - l / 2, 38, 18)), pie: 50, sube: 4, nota: 'Si el dibujo tiene trozos sueltos, se unen solos.' }; } },
  /* tarjetas */
  tromantica: { tam: [120, 84], dib: (p, u) => { const S = u.r(-60, -42, 60, 42, 5); return { S, A: or(recAdorno(u, p, 0, -26, 17), u.t(u.r(-50, p.adorno !== 'nada' ? -15 : -34, 50, 10), p.titulo, { l: 2 }), u.t(u.r(-46, 11, 46, 24), p.texto), u.t(String(p.fechaT || '').trim() ? u.r(-12, 25.6, 52, 38.4) : u.r(-40, 25.6, 40, 38.4), p.firma), u.t(u.r(-54, 29, -18, 36.5), p.fechaT, { f: 'nunito', id: 'fecha' }), recRayado(u, p, 60)), pie: 60 }; } },
  tcera: { tam: [120, 84], dib: (p, u) => { const suyos = p.adorno === 'dos' && p.trazo === 'cera', S = u.r(-60, -42, 60, 42, 5), ra = (x, y, h, g) => { const C = u.dr(c => { c.translate(x, y + h / 2); c.rotate(g); mesaCorazon(c, h); }), r = u.dr(c => { c.lineWidth = 1.1; for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(x + i * 3 - 8, y - 20); c.lineTo(x + i * 3 + 6 + (i % 3), y + 20); c.stroke(); } }); return or(sub(u.flaco(C, 0.6), r), u.aro(C, 0, 1.4)); }, c2 = !suyos ? u.nada : u.F.el('Corazón 2', () => ra(43, -19, 17, 0.2), { id: 'cor2', tipo: 'cor', g: 0.2 }), c1 = !suyos ? u.nada : sub(u.F.el('Corazón', () => ra(24, -23, 28, -0.12), { id: 'cor', tipo: 'cor', g: -0.12 }), u.gordo(fillHoles(u.F, c2), 0.8)), ad = suyos ? or(c1, c2) : recAdorno(u, p, 32, -21, 28); return { S, B: or(u.t(u.r(-54, -36, 6, -4), p.titulo), u.t(u.r(-54, 2, 40, 18), p.texto, { l: 2 }), u.t(u.r(4, 22, 54, 37), p.firma), u.t(u.r(-54, 28, -14, 36), p.fechaT, { f: 'nunito', id: 'fecha' })), A: or(ad, recRayado(u, p, 60)), pie: 60 }; } },
  tcarta: { tam: [78, 104], dib: (p, u) => { const S = u.r(-39, -52, 39, 52, 4), ls = recLs(p.texto).slice(0, 7), n = ls.length, f = font(p.fuente), d = Math.min(12, 84 / (n + (p.adorno !== 'nada' && n < 7 ? 3.4 : 2.4))), y = i => -46 + d * (i + 1), fil = [p.titulo, ...ls, p.firma].map(q => String(q || '').trim()), ms = fil.map(q => measure([q || 'x'], f)), z = Math.min(...ms.map(m => 63 / m.w), d * 0.86 / (ms[0].bot - ms[0].top)) * u.k * (p.tamTexto || 100) / 100; if (measure(['x'], f).h * z < 1.8) u.av('La letra sale muy pequeña: usa frases más cortas o sube el alto.'); const
    T = or(...fil.map((q, i) => u.F.el(q, o => { const ff = o.f ? font(o.f) : f, m = o.f ? measure([q], ff) : ms[i], w = m.w * z / u.k, x = i === fil.length - 1 ? 35 - w / 2 : -26 + w / 2; return u.F.text([q], ff, z, x * u.k, (y(i) - d * 0.16) * u.k + (m.top + m.bot) / 2 * z); }, { id: i ? i === fil.length - 1 ? 'firma' : 'l' + i : 'titulo' }))), co = n < 7 ? recAdorno(u, p, 4, y(n + 2) - d * 0.1, Math.min(13, d * 1.15)) : u.nada, fe = u.t(u.r(4, 41, 35, 48), p.fechaT, { f: 'nunito', id: 'fecha' }), re = or(...Array.from({ length: Math.floor(92 / d) }, (_, i) => u.r(-36, y(i), 36, y(i) + 0.9))), ma = u.r(-29.6, -46, -28.4, 46); return { S, A: or(sub(or(re, ma), or(u.gordo(or(T, fe), 0.7), u.gordo(co, 1))), co), B: or(T, fe), pie: 44 }; } },
  tnombres: { tam: [120, 84], dib: (p, u) => { const S = u.r(-60, -42, 60, 42, 5), rayi = () => u.dr(c => { c.lineWidth = 1.3; c.lineCap = 'round'; for (let j = 0; j < 8; j++) for (let i = -5; i < 6; i++) { const x = i * 5.4 + (j % 2) * 2.7, y = -31 + j * 5.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1.6, y - 2.8); c.stroke(); } }), f = String(p.texto || '').trim(); const ad = p.adorno === 'corazon' && p.trazo === 'puntos' ? u.F.el('Corazón', () => sub(u.cor(0, -13, 40), rayi()), { id: 'cor', tipo: 'cor' }) : recAdorno(u, p, 0, -13, 40); return { S, B: or(u.t(u.r(-52, 11, 52, f ? 27 : 36), recJuntos(p)), u.t(u.r(-34, 29, 34, 36.5), f, { f: 'nunito' })), A: or(ad, recRayado(u, p, 60)), pie: 60 }; } },
};
Object.assign(REC, Object.fromEntries(Object.entries(REC_SIL).map(([k, q]) => ['s' + k, q])));
const recHitos = p => recLs(p.hitos).slice(0, 7).map(l => { const i = l.search(/[|:]/); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
const recCifras = p => { const f = recFecha(p.fecha), d2 = n => String(n).padStart(2, '0'), a = String(f.a); return p.modo === 'numero' ? recLs(p.numero).slice(0, 5) : p.modo === 'corto' ? [d2(f.d), d2(f.m), a.slice(2)] : [d2(f.d), d2(f.m), a.slice(0, 2), a.slice(2)]; };
/* cruza los dos nombres por la primera letra que comparten; si no hay ninguna, los une un corazón */
function recCruz(p) {
  const lim = s => [...String(s || '').toUpperCase().replace(/\s/g, '')].slice(0, 10), pl = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), a = lim(p.nombre1), b = lim(p.nombre2); if (!a.length || !b.length) throw new Error('Escribe los dos nombres.'); let m = null; for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (pl(a[i]) === pl(b[j])) { const q = Math.abs(i - (a.length - 1) / 2) + Math.abs(j - (b.length - 1) / 2) * 0.6; if (!m || q < m.q) m = { i, j, q }; }
  const l = []; let nota = ''; if (m) { a.forEach((t, x) => l.push({ t, x, y: m.j })); b.forEach((t, y) => { if (y !== m.j) l.push({ t, x: m.i, y }); }); } else { const i = Math.floor(a.length / 2); a.forEach((t, x) => l.push({ t, x, y: 0 })); l.push({ t: '♥', x: i, y: 1 }); b.forEach((t, y) => l.push({ t, x: i, y: y + 2 })); nota = 'Los nombres no comparten ninguna letra: los une un corazón.'; } return { l, w: Math.max(...l.map(q => q.x)) + 1, h: Math.max(...l.map(q => q.y)) + 1, nota };
}

/* ---- más llaveros de pareja ---- cada diseño devuelve sus piezas ya colocadas: S contorno, A y B los dibujos, col = [base, A, B] con el número de color, ang = dónde va la anilla */
Object.assign(REG_PAL, { aguacate: ['Aguacate', '55743A DCE3A0 7A4B2E'], cafe: ['Café', 'F3ECE2 7A4B2E C81E3A'], retro: ['Azul y rosa', '24305C F6B9C4 FFFFFF'], cartas: ['Baraja', 'FFFFFF C81E3A 1F2024'] });
function gRecLl(p, dis) {
  mesaCSG(); const [w, h] = typeof dis.tam === 'function' ? dis.tam(p) : dis.tam, k = dis === RECLL.nombre ? p.ancho / h : p.ancho / w, sc = regSaco(), F = frame(w * k + 24, h * k + 24, { margin: 2, res: Math.min(11, 1100 / Math.max(w * k, h * k)), maxPx: 1300 }), e = p.grosor;
  const u = { F, k, w, h, p, nada: F.blank(), r: (a, b, c, d, r = 0) => F.rect(a * k, b * k, c * k, d * k, r * k), d: (x, y, r) => F.disk(x * k, y * k, r * k), dr: f => F.draw(c => { c.scale(k, k); f(c); }), gordo: (m, a) => dilate(F, m, a * k), flaco: (m, a) => erode(F, m, a * k), aro: (m, a, g) => ring(F, a ? erode(F, m, a * k) : m, Math.max(0.7, g * k)), cor: (x, y, t) => F.draw(c => { c.translate(x * k, (y + t / 2) * k); mesaCorazon(c, t * k); }), gap: m => dilate(F, m, Math.max(0.1, 2 * p.holgura)),
    t: (Z, s, o = {}) => F.el(s, q => K.count(Z) ? regChica(sc, regTexto(F, Z, s, q.f || o.f || p.fuente, { tam: p.tamTexto, lineas: o.l || 1, lh: o.lh, giro: o.giro, max: o.max && o.max * k })) || F.blank() : F.blank(), { g: (o.giro || 0) * Math.PI / 180, id: o.id }) };
  const els = recSitios(F, p, k), v = dis.dib(p, u), caja = []; let tres = false; v.forEach((q, i) => { const c = q.c || [bbox(F, q.S).cx / k, bbox(F, q.S).cy / k], col = q.col || [1, 2, 3], otra = v.length > 1 ? u.gap(or(...v.filter((_, j) => j !== i).map(z => z.S))) : null, an = regAnilla(F, q.S, p, q.ang || 0, [c[0] * k, c[1] * k], otra), S = an.S, E = erode(F, S, Math.max(0.35, p.canto)), n = q.nombre || (v.length > 1 ? 'Llavero ' + (i + 1) : 'Llavero'), li = m => m && sub(and(m, E), an.libre), rp = recReparte(els, [[q.B, col[2], 'detalles'], [q.A, col[1], 'dibujo']], col[0], S, true); if (REC_V.px) { for (const e of rp.els) e.pintado = true; REC_V.caras.push({ F, S, c: col[0], nombre: n, k, els: rp.els, deco: rp.capas.slice().reverse() }); return; } let s = regCuerpo(F, S, e, p.canto); if (q.hueco) s = K.subtract(s, K.maskSolid(F, q.hueco, e - 1.2, e + 1));
    if (String(p.detras || '').trim()) { const Z = sub(erode(F, S, 3), dilate(F, an.libre, 1)), Ev = F.blank(); for (let j = 0; j < F.h; j++) for (let x = 0; x < F.w; x++) Ev[j * F.w + x] = Z[j * F.w + F.w - 1 - x]; const D = regTexto(F, Ev, p.detras, p.fuente, { espejo: true, max: 9 }); if (D) s = K.subtract(s, K.maskSolid(F, D, -1, 0.6)); else sc.av.push('Lo de detrás no cabe: acórtalo.'); }
    const cap = [regCap(p, n, s, col[0])]; let ya = null; const pone = []; for (const [m, c, t] of rp.capas) { const M = li(ya ? sub(m, ya) : m); ya = ya ? or(ya, m) : m; if (K.count(M)) pone.unshift([M, c, t]); } for (const [M, c, t] of pone) cap.push(regRel(p, n + ': ' + t, F, M, e, e + p.relieve, c)); if (new Set(pone.map(q => q[1])).size > 1) tres = true; caja.push(bbox(F, S)); sc.pon(n, true, mesaObj(n, cap, amoTumbada)); });
  if (REC_V.px) return regFin(sc, p, 1, 1, ''); if (dis === RECLL.nombre && caja[0].bw > 200) throw new Error('Con ese nombre sale larguísimo: baja el alto.'); const W = Math.max(...caja.map(q => q.x1)) - Math.min(...caja.map(q => q.x0)), H = Math.max(...caja.map(q => q.y1)) - Math.min(...caja.map(q => q.y0)); return regFin(sc, p, W, H, `${v.length > 1 ? 'Juntos miden' : 'Mide'} ${amoMm(W)} × ${amoMm(H)} mm.` + (v.length > 1 ? ' Son dos llaveros, uno para cada uno.' : ''), tres ? { como: ' Se imprime tumbado y sin soportes. El dibujo lleva dos colores a la misma altura: hace falta AMS.' } : { capa: e });
}
const recIni = s => ([...String(s || '').trim()][0] || '').toUpperCase();
const RECLL = {
  candado: { tam: [92, 72], dib: (p, u) => { const cu = u.r(-44, -10, 4, 34, 7), aro = u.dr(c => { c.lineWidth = 7.4; c.beginPath(); c.moveTo(-32, -6); c.lineTo(-32, -18); c.arc(-20, -18, 12, Math.PI, 0); c.lineTo(-8, -6); c.stroke(); }), oj = u.cor(-20, 21, 13), S = sub(or(cu, aro), oj), C = u.cor(30, -20, 30), Ch = u.cor(30, -20, 15), ll = or(C, u.r(24, -14, 36, 36, 1.6), u.r(30, 20, 44, 25.4, 0.8), u.r(30, 29, 42, 34.4, 0.8)), L = sub(ll, Ch); return [{ S, A: u.t(u.r(-41, -7, 1, 11), p.nombre1), B: sub(u.gordo(oj, 2.2), u.gordo(oj, 0.6)), col: [1, 2, 3], ang: 0, c: [-20, 0], nombre: 'Candado' }, { S: L, A: u.t(u.r(25, -4, 35, 35), p.nombre2, { giro: -90 }), col: [3, 2, 1], ang: 0, c: [30, -20], nombre: 'Llave' }]; } },
  nombre: { tam: p => { const f = font(p.fuente), m = measure([String(p.nombre1 || 'Leo').trim() || 'Leo'], f), h = 20; return [Math.max(30, m.w / (m.bot - m.top) * h + (p.simbolo === 'nada' ? 0 : 20) + 8), h + 10]; }, dib: (p, u) => { const W = u.w, con = p.simbolo !== 'nada', T = u.t(u.r(-W / 2 + 4, -10, W / 2 - 4 - (con ? 19 : 0), 10), p.nombre1, { max: 60 }), s = con ? regSim(u.F, (W / 2 - 13) * u.k, 8.5 * u.k, 17 * u.k, p) : u.nada, M = or(T, s); let S = close(u.F, u.gordo(M, 3), 6 * u.k); if (p.formaN === 'pastilla') S = u.r(-W / 2, -15, W / 2, 15, 15); S = fillHoles(u.F, recUne(u.F, S, 5)); return [{ S, A: M, B: p.borde ? u.aro(S, 0.9, 0.9) : u.nada, col: [1, 2, 2], ang: -90, c: [0, 0] }]; } },
  corazon: { tam: p => [56, { ancho: 44, redondo: 56 }[p.formaN] || 51], dib: (p, u) => { const h = u.h, C0 = u.dr(c => { c.scale(56 / (h * 1.09), 1); c.translate(0, h / 2); mesaCorazon(c, h); }), S = p.formaN === 'redondo' ? close(u.F, u.gordo(u.flaco(C0, 5), 5), 7 * u.k) : u.gordo(u.flaco(C0, 1.6), 1.6), con = p.simbolo !== 'nada', T = u.t(and(u.flaco(S, 5), u.r(-40, -h * 0.3, 40, con ? h * 0.1 : h * 0.24)), p.nombre1, { l: 2 }); return [{ S, A: or(p.borde ? u.aro(S, 1.7, 1.2) : u.nada, T, con ? regSim(u.F, 0, h * 0.31 * u.k, h * 0.17 * u.k, p) : u.nada), col: [1, 2, 3], ang: 0, c: [0, -h * 0.02] }]; } },
  placa2: { tam: [30, 58], dib: (p, u) => { const S = u.r(-15, -29, 15, 29, 5), con = p.simbolo !== 'nada', s = con ? regSim(u.F, 0, 8 * u.k, 13 * u.k, p) : u.nada; return [{ S, A: or(p.borde ? u.aro(S, 1.3, 1) : u.nada, s, u.t(u.r(-11.4, -20, 11.4, con ? -7 : 0), p.nombre1), u.t(u.r(-11.4, con ? 10.6 : 2, 11.4, 24), p.nombre2)), col: [1, 2, 3], ang: 0 }]; } },
  sol: { tam: [64, 62], dib: (p, u) => { const L = sub(u.d(-2, 0, 31), u.d(11, 0, 21.4)), S = or(u.d(11, 0, 15.6), u.dr(c => { for (let i = 0; i < 16; i++) { const g = i * Math.PI / 8; c.beginPath(); c.moveTo(11 + Math.sin(g - 0.17) * 14, -Math.cos(g - 0.17) * 14); c.lineTo(11 + Math.sin(g) * 20.6, -Math.cos(g) * 20.6); c.lineTo(11 + Math.sin(g + 0.17) * 14, -Math.cos(g + 0.17) * 14); c.closePath(); c.fill(); } })), est = u.dr(c => { for (const [x, y, r] of [[-15, -21, 2.4], [-16, 21, 2], [-5, 26, 1.7], [-4, -26, 1.7]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? r * 0.4 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * l, y - Math.cos(a) * l); } c.closePath(); c.fill(); } }); return [{ S: sub(L, u.gap(S)), A: or(u.t(and(u.flaco(L, 1.6), u.r(-33, -15, -10, 15)), p.nombre1, { giro: -90 }), est), ang: -50, c: [-2, 0], nombre: 'Luna' }, { S, A: or(u.aro(u.d(11, 0, 15), 0, 1), u.t(u.d(11, 0, 12.4), p.nombre2)), col: [2, 1, 3], ang: 60, c: [11, 0], nombre: 'Sol' }]; } },
  yin: { tam: [60, 60], dib: (p, u) => { const D = u.d(0, 0, 30), a = sub(or(and(D, u.r(-40, -40, 0, 40)), u.d(0, -15, 15)), u.d(0, 15, 15)), b = sub(D, u.gap(a)), z1 = sub(u.flaco(a, 2), u.cor(1, -15, 11)), z2 = sub(u.flaco(b, 2), u.cor(-1, 15, 11)); return [{ S: a, A: or(u.cor(1, -15, 11), u.t(and(z1, u.r(-30, -14, -9, 20)), p.nombre1, { giro: -78 })), ang: -40, c: [0, 0] }, { S: b, A: or(u.cor(-1, 15, 11), u.t(and(z2, u.r(9, -20, 30, 14)), p.nombre2, { giro: -78 })), col: [2, 1, 3], ang: 140, c: [0, 0] }]; } },
  infinito: { tam: [76, 36], dib: (p, u) => { const lem = g => u.dr(c => { c.lineWidth = g; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 160; i++) { const t = i * Math.PI / 80, q = 25 / (1 + Math.sin(t) ** 2 * 0.72); c[i ? 'lineTo' : 'moveTo'](q * Math.cos(t) * 1.15, q * Math.sin(t) * Math.cos(t) * 1.62); } c.closePath(); c.stroke(); }), l = lem(4.6), S = fillHoles(u.F, u.gordo(l, 1.6)), I = u.flaco(sub(S, l), 1.6); return [{ S, A: l, B: or(u.t(and(I, u.r(-40, -20, -4, 20)), p.nombre1), u.t(and(I, u.r(4, -20, 40, 20)), p.nombre2)), ang: -90 }]; } },
  latido: { tam: [70, 30], dib: (p, u) => { const S = u.r(-35, -15, 35, 15, 15), l = u.dr(c => { c.lineWidth = 1.5; c.lineJoin = c.lineCap = 'round'; c.beginPath(); [[-28, -4], [-15, -4], [-12, -8], [-9, 0], [-5, -11.4], [-1, 1.4], [2, -4], [7, -4]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.moveTo(18, -4); c.lineTo(28, -4); c.stroke(); }); return [{ S, A: or(l, u.cor(12.5, -5, 10)), B: u.t(u.r(-22, 2.6, 22, 11.4), p.nombre1), ang: -90 }]; } },
  letra: { tam: [56, 56], dib: (p, u) => { const L = u.t(u.r(-27, -26, 22, 26), recIni(p.nombre1), { max: 80 }), C = u.cor(12, 11, 30), S = or(u.gordo(L, 2.4), u.gordo(C, 1.6)); return [{ S: recUne(u.F, close(u.F, S, u.k), 3), A: sub(L, u.gordo(C, 1.4)), B: sub(C, u.t(and(u.flaco(C, 4), u.r(-10, -4, 40, 16)), recIni(p.nombre2))), col: [1, 3, 2], ang: -20 }]; } },
  sitio: { tam: [46, 62], dib: (p, u) => { const S = u.dr(c => { c.beginPath(); c.moveTo(0, 31); c.bezierCurveTo(-5, 18, -23, 8, -23, -8); c.arc(0, -8, 23, Math.PI, 0); c.bezierCurveTo(23, 8, 5, 18, 0, 31); c.closePath(); c.fill(); }), D = u.d(0, -8, 18), T = u.t(u.flaco(D, 2), p.texto, { l: 3 }); return [{ S, A: sub(D, T), B: u.cor(0, 17, 8), col: [1, 2, 2], ang: 0 }]; } },
  entrada: { tam: [76, 36], dib: (p, u) => { const m = 16, S = sub(u.r(-38, -18, 38, 18, 2), or(u.d(m, -18, 2.6), u.d(m, 18, 2.6))), pu = u.dr(c => { for (let y = -13; y < 13; y += 3) c.fillRect(m - 0.5, y, 1, 1.8); }); return [{ S, A: or(sub(u.aro(S, 1.2, 0.9), u.r(m - 1, -20, m + 1, 20)), u.t(u.r(-34, -14, m - 3, -3.4), p.titulo, { f: 'oswald' }), u.t(u.r(-34, -2, m - 3, 7), p.nombre1), u.t(u.r(-34, 8.4, m - 3, 14), recFt(p), { f: 'nunito' })), B: or(pu, u.cor(27, 0, 14)), col: [2, 1, 1], ang: -90 }]; } },
  chapa: { tam: [34, 60], dib: (p, u) => { const S = u.r(-17, -30, 17, 30, 9); return [{ S, A: or(u.aro(S, 1.3, 1), u.t(u.r(-12.5, -23, 12.5, -11), p.nombre1), u.r(-11, -9.4, 11, -8.6), u.t(u.r(-12.5, -6.6, 12.5, 16), p.texto, { f: 'nunito', l: 4 }), u.t(u.r(-11, 18.4, 11, 23.4), recFt(p), { f: 'nunito' })), ang: 0 }]; } },
  vinilo: { tam: [56, 56], dib: (p, u) => { const S = u.d(0, 0, 28), eti = u.d(0, 0, 11), sur = or(...[14.4, 25.6].map(r => u.aro(u.d(0, 0, r), 0, 0.7))), T1 = u.t(u.r(-18, -23.4, 18, -14.8), p.titulo), T2 = u.t(u.r(-18, 14.8, 18, 23.4), p.texto); return [{ S, A: sub(eti, u.cor(0, 0, 9)), B: or(sub(sur, u.gordo(or(T1, T2), 0.9)), T1, T2), col: [1, 2, 3], ang: 0 }]; } },
  casete: { tam: [68, 44], dib: (p, u) => { const S = u.r(-34, -22, 34, 22, 3), eti = u.r(-29, -17.6, 29, 9, 2), ven = u.r(-19, -5, 19, 7, 6), T = or(u.t(u.r(-26, -16.4, 26, -10.6), p.titulo), u.r(-26, -9.6, 26, -9), u.t(u.r(-26, -8.4, 26, -5.6), p.texto, { f: 'nunito' })), rue = or(...[-1, 1].map(s => sub(u.d(s * 12, 1, 5), u.cor(s * 12, 1, 5.4)))), pie = u.dr(c => { c.beginPath(); c.moveTo(-17, 19); c.lineTo(-14, 12); c.lineTo(14, 12); c.lineTo(17, 19); c.closePath(); c.fill(); }), tor = or(...[[-30.6, -18.8], [30.6, -18.8], [-30.6, 18.8], [30.6, 18.8]].map(([x, y]) => u.d(x, y, 1))); return [{ S, A: sub(eti, or(u.gordo(ven, 0.8), T)), B: or(rue, u.aro(pie, 0, 0.8), tor), ang: 0, c: [-20, 0] }]; } },
  sobre: { tam: [62, 42], dib: (p, u) => { const S = u.r(-31, -21, 31, 21, 2.4), sel = u.cor(0, 0, 15), l = u.dr(c => { c.lineWidth = 1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-28.6, -18.6); c.lineTo(0, 2); c.lineTo(28.6, -18.6); c.moveTo(-28.6, 18.6); c.lineTo(-10, -4); c.moveTo(28.6, 18.6); c.lineTo(10, -4); c.stroke(); }); return [{ S, A: or(sel, u.t(u.r(-18, 9.4, 18, 18.4), p.nombre1)), B: sub(l, or(u.gordo(sel, 1), u.nada)), col: [1, 2, 3], ang: 0 }]; } },
  flecha: { tam: [92, 26], dib: (p, u) => { const pl = u.r(-20, -8, 20, 8, 8), as = u.r(-38, -1.6, 32, 1.6), pu = u.dr(c => { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -42 + i * 5; c.beginPath(); c.moveTo(x + 4, 0); c.lineTo(x - 2, s * 8.6); c.lineTo(x + 1.6, s * 8.6); c.lineTo(x + 7.6, 0); c.closePath(); c.fill(); } }), cor = u.dr(c => { c.translate(45, 0); c.rotate(-Math.PI / 2); mesaCorazon(c, 19); }); return [{ S: or(u.gordo(or(pl, as), 0.8), u.gordo(pu, 1), u.gordo(cor, 1.2)), A: cor, B: or(pu, u.t(u.r(-16, -6, 16, 6), p.nombre1)), ang: 0, c: [0, 0] }]; } },
  aguacate: { tam: [78, 60], dib: (p, u) => { const pera = (x, q) => u.dr(c => { c.beginPath(); c.moveTo(x, -29 + q); c.bezierCurveTo(x + 11 - q * 0.7, -29 + q, x + 10, -12, x + 15 - q * 0.6, -3); c.bezierCurveTo(x + 25 - q, 13, x + 13, 29 - q, x, 29 - q); c.bezierCurveTo(x - 13, 29 - q, x - 25 + q, 13, x - 15 + q * 0.6, -3); c.bezierCurveTo(x - 10, -12, x - 11 + q * 0.7, -29 + q, x, -29 + q); c.closePath(); c.fill(); }), cara = x => u.dr(c => { for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 5, -7, 1.3, 0, 7); c.fill(); } c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.arc(x, -7, 3, 0.4, Math.PI - 0.4); c.stroke(); }), pz = (x, n, hu) => { const S = pera(x, 0), H = u.cor(x, 7, 15), T = u.t(and(pera(x, 4), u.r(x - 13, 15.4, x + 13, 25)), n); return { S, A: sub(pera(x, 2.6), or(H, u.nada)), B: or(cara(x), T, hu ? u.aro(H, 0, 1) : H), ang: 0, nombre: hu ? 'Mitad con hueco' : 'Mitad con hueso' }; }; return [pz(-20, p.nombre1, false), pz(20, p.nombre2, true)]; } },
  cartas: { tam: [82, 56], dib: (p, u) => { const pica = (x, y, t) => u.dr(c => { c.save(); c.translate(x, y - t * 0.52); c.scale(1, -1); mesaCorazon(c, t * 0.9); c.restore(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + t * 0.2, y + t * 0.5); c.lineTo(x - t * 0.2, y + t * 0.5); c.closePath(); c.fill(); }), pz = (x, n, rojo) => { const S = u.r(x - 19, -28, x + 19, 28, 4), I = recIni(n), fig = (a, b, t) => rojo ? u.cor(a, b, t) : pica(a, b, t), esq = or(u.t(u.r(x - 16, -25, x - 8, -16), I), fig(x - 12, -12.4, 5)), vu = m => { const O = u.F.blank(), F = u.F; const cx = 2 * x * u.k * F.res; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (m[j * F.w + i]) { const a = Math.round(F.w - 1 - i + cx), b = F.h - 1 - j; if (a >= 0 && a < F.w) O[b * F.w + a] = 1; } return O; }; return { S, A: or(fig(x, 0, 21), esq, vu(esq), u.t(u.r(x - 14, 13.4, x + 5.6, 22), n)), col: [1, rojo ? 2 : 3, 1], ang: 0, nombre: rojo ? 'Carta de corazones' : 'Carta de picas' }; }; return [pz(-21, p.nombre1, true), pz(21, p.nombre2, false)]; } },
  cafe: { tam: [56, 58], dib: (p, u) => { const taza = u.dr(c => { c.beginPath(); c.moveTo(-22, -8); c.lineTo(16, -8); c.lineTo(13, 24); c.lineTo(-19, 24); c.closePath(); c.fill(); }), asa = sub(u.dr(c => { c.beginPath(); c.ellipse(16, 6, 11.4, 10.6, 0, 0, 7); c.fill(); }), u.dr(c => { c.beginPath(); c.ellipse(16, 6, 6.2, 5.4, 0, 0, 7); c.fill(); })), pl = u.r(-26, 23.6, 20, 28, 2), cor = u.cor(-3, -19, 20), S = or(taza, sub(asa, taza), pl, u.gordo(cor, 1.2), u.r(-7, -12, 1, -6)), fa = and(taza, u.r(-30, 0, 20, 17)), T = u.t(and(u.flaco(fa, 2.2), u.r(-20, 0, 14, 17)), p.nombre1); return [{ S, A: sub(u.flaco(fa, 0.4), T), B: cor, ang: 0, c: [-3, -10] }]; } },
  parejita: { tam: [74, 50], dib: (p, u) => { const a = shift(u.F, regCor(u.F, 46 * u.k, 43 * u.k, 1.6 * u.k), -14 * u.k, -2 * u.k), b0 = shift(u.F, regCor(u.F, 38 * u.k, 35 * u.k, 1.6 * u.k), 18 * u.k, 5 * u.k), b = sub(b0, u.gap(a)); return [{ S: a, A: u.t(u.flaco(a, 6), recIni(p.nombre1), { max: 26 }), ang: -30, c: [-14, -2] }, { S: b, A: u.t(sub(u.flaco(b, 3), u.r(-40, -40, 11, 40)), recIni(p.nombre2), { max: 20 }), col: [2, 1, 3], ang: 40, c: [18, 5] }]; } },
};

/* ---- miniaturas para elegir (se pintan en la página, a poca resolución) ---- */
const AMO_MINI = { p: '#F6E9E4', n: '#6A2A35', a: '#D7354F', s: '#E9A3AE', c: '#FFFFFF', e: '#6F9A6D' };
function amoMini(que, k, v = {}) {
  if (/^ado/.test(que)) return adoMini(que, k);
  if (que === 'cortDib') { const c = K.canvas(110, 110), x = c.getContext('2d'), d = CORT_DIB[k]; x.translate(55, 55); x.scale(1.06, 1.06); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 2.6; x.fillStyle = x.strokeStyle = CORT_MASA; d[1](cortQ(x)); x.fillStyle = x.strokeStyle = '#7A4A2A'; d[2](cortQ(x)); return c; }
  const lienzo = (F, S, Lz, col) => { const c = K.canvas(F.w, F.h), x = c.getContext('2d'), id = new ImageData(F.w, F.h), pon = (m, h) => { const q = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); for (let i = 0; i < m.length; i++) if (m[i]) { id.data.set(q, i * 4); id.data[i * 4 + 3] = 255; } }; if (S) pon(S, col.p); if (Lz) for (const [r, m] of Object.entries(Lz.M)) pon(m, col[r] || '#333333'); x.putImageData(id, 0, 0); return c; };
  if (que === 'modo') { const c = K.canvas(132, 92), x = c.getContext('2d'), r = (h, a, b, w, t, q = 4) => { x.fillStyle = h; x.beginPath(); K.roundRect(x, a, b, w, t, q); x.fill(); }, fl = (p, a, b, g) => { x.strokeStyle = x.fillStyle = '#4A4A5E'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); p(); x.stroke(); x.save(); x.translate(a, b); x.rotate(g); x.beginPath(); x.moveTo(-7, -6); x.lineTo(7, -6); x.lineTo(0, 7); x.closePath(); x.fill(); x.restore(); };
    if (k === 'ams') { r('#C9CCD6', 14, 58, 104, 20); r('#D7354F', 24, 42, 26, 16); r('#E9A3AE', 53, 42, 26, 16); r('#6F9A6D', 82, 42, 26, 16); }
    else if (k === 'una') { r('#C9CCD6', 14, 60, 104, 20); r('#D7354F', 30, 44, 72, 16); fl(() => x.arc(66, 34, 22, Math.PI * 1.08, Math.PI * 1.86), 87, 29, -0.25); }
    else if (k === 'uno') { r('#D7354F', 14, 60, 104, 20); r('#D7354F', 34, 42, 64, 16); r('#B02A41', 34, 56, 64, 4, 0); }
    else { r('#C9CCD6', 14, 62, 104, 22); r('#FFFFFF', 40, 62, 52, 10, 0); r('#D7354F', 43, 8, 46, 18); fl(() => { x.moveTo(66, 33); x.lineTo(66, 44); }, 66, 50, 0); } return c; }
  if (que === 'ventana') { const c = K.canvas(96, 96), x = c.getContext('2d'); x.strokeStyle = '#4A4A5E'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); if (k === 'corazon') { x.moveTo(48, 80); x.bezierCurveTo(6, 50, 10, 18, 31, 18); x.bezierCurveTo(41, 18, 48, 26, 48, 34); x.bezierCurveTo(48, 26, 55, 18, 65, 18); x.bezierCurveTo(86, 18, 90, 50, 48, 80); x.closePath(); } else if (k === 'ovalo') x.ellipse(48, 48, 24, 34, 0, 0, 7); else if (k === 'arco') { x.moveTo(24, 82); x.lineTo(24, 38); x.arc(48, 38, 24, Math.PI, 0); x.lineTo(72, 82); x.closePath(); } else x.rect(24, 14, 48, 68); x.stroke(); return c; }
  if (que === 'paleta' || que === 'bebPaleta') { const c = K.canvas(120, 40), x = c.getContext('2d'); Object.values((que === 'paleta' ? amoCol : bebCol)({ paleta: k, estilo: v.estilo })).forEach((h, i) => { x.beginPath(); x.arc(20 + i * 16, 20, 14, 0, 7); x.fillStyle = h; x.fill(); x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke(); }); return c; }
  if (que === 'bebe') { const [F, pl] = bebMini(k, v); return lienzo(F, pl.S, pl.Lz, pl.col); }
  if (que === 'regPaleta') { const c = K.canvas(120, 40), x = c.getContext('2d'); regCol({ paleta: k }).slice(0, 2).forEach((h, i) => { x.beginPath(); x.arc(49 + i * 22, 20, 14, 0, 7); x.fillStyle = h; x.fill(); x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke(); }); return c; }
  if (que === 'recPeana') { const c = K.canvas(96, 84), x = c.getContext('2d'), a = '#4A4A5E', b = '#C81E3A', f = s => { x.save(); x.translate(48, 50); x.scale(s, s * 0.62); x.beginPath(); if (k === 'oval') x.ellipse(0, 0, 38, 26, 0, 0, 7); else if (k === 'redonda') x.arc(0, 0, 36, 0, 7); else if (k === 'corazon' || k === 'escalon') { x.restore(); x.save(); x.translate(48, 50 + 27 * s); x.scale(1, 0.72); mesaCorazon(x, 68 * s); x.restore(); return; } else if (k === 'pies') { x.rect(-34, -24, 17, 48); x.rect(17, -24, 17, 48); } else K.roundRect(x, -38, -24, 76, 48, k === 'bloque' ? 0.1 : k === 'zocalo' ? 3 : 14); x.fill(); x.restore(); }, d = k === 'zocalo' || k === 'escalon'; if (k === 'auto') { x.fillStyle = a; x.font = '600 15px sans-serif'; x.textAlign = 'center'; x.fillText('Auto', 48, 48); return c; } x.fillStyle = '#9A9AAC'; x.save(); x.translate(0, 9); f(1.06); x.restore(); x.fillStyle = a; if (d) { f(1.06); x.fillStyle = '#9A9AAC'; x.save(); x.translate(0, -2); f(0.86); x.restore(); x.fillStyle = '#6C6C82'; x.save(); x.translate(0, -8); f(0.86); x.restore(); } else f(1.06); x.fillStyle = b; x.fillRect(k === 'pies' ? 14 : 24, d ? 32 : 40, k === 'pies' ? 68 : 48, 5); return c; }
  if (que === 'recAdorno' || que === 'recTrazo') { const F = K.frame(48, 42, { margin: 0, res: 2, maxPx: 200 }), u = { F, k: 1, nada: F.blank(), dr: F.draw, gordo: (q, a) => dilate(F, q, a), flaco: (q, a) => erode(F, q, a), aro: (q, a, g) => ring(F, a ? erode(F, q, a) : q, g) }; F.el = (n, fn) => fn({}); const M = que === 'recTrazo' ? recTrazo(u, 0, 0, 34, 0, k) : recAdorno(u, { adorno: k, trazo: 'limpio' }, k === 'dos' ? -1.5 : 0, 0, k === 'flecha' ? 22 : 28), c = K.canvas(96, 84), x = c.getContext('2d'), im = x.createImageData(96, 84); for (let i = 0; i < M.length; i++) if (M[i]) { im.data[i * 4] = 200; im.data[i * 4 + 1] = 30; im.data[i * 4 + 2] = 58; im.data[i * 4 + 3] = 255; } if (F.w === 96) x.putImageData(im, 0, 0); if (k === 'nada') { x.fillStyle = '#4A4A5E'; x.font = '600 15px sans-serif'; x.textAlign = 'center'; x.fillText('Nada', 48, 48); } return c; }
  if (que === 'regAnilla') { const c = K.canvas(96, 84), x = c.getContext('2d'); x.fillStyle = '#4A4A5E'; x.save(); x.translate(48, 78); mesaCorazon(x, 58); x.restore(); if (k !== 'no') { const y = k === 'fuera' ? 19 : 46; if (k === 'fuera') { x.beginPath(); x.arc(48, y, 14, 0, 7); x.fill(); x.fillRect(40, y, 16, 24); } x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(48, y, 7, 0, 7); x.fill(); } return c; }
  if (que === 'donde') { const c = K.canvas(96, 80), x = c.getContext('2d'); x.strokeStyle = '#4A4A5E'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); if (k === 'pie') { x.arc(48, 32, 22, 0, 7); x.stroke(); x.beginPath(); K.roundRect(x, 24, 58, 48, 13, 4); } else if (k === 'cuerda') { x.arc(48, 50, 21, 0, 7); x.moveTo(33, 33); x.lineTo(48, 8); x.lineTo(63, 33); } else { x.arc(48, 40, 20, 0, 7); x.stroke(); x.setLineDash([7, 6]); x.lineWidth = 3.5; x.beginPath(); x.rect(14, 6, 68, 68); } x.stroke(); return c; }
  if (que === 'dibujo') { const F = frame(40, 40, { margin: 1, maxPx: 96, res: 2.4 }), Lz = amoLienzo(F), d = AMO_DIB[k]; if (d) amoPinta(F, Lz, k, [{ x: 0, y: 0, t: Math.min(36, 38 / d[1]) }], ['oso', 'osito', 'gato', 'magdalena'].includes(k) ? { ...AMO_MINI, s: '#C99A6B' } : AMO_MINI); return lienzo(F, null, Lz, k === 'zorro' ? { ...AMO_MINI, s: '#E8894A' } : k === 'girasol' ? { ...AMO_MINI, a: '#F2B01E', s: '#7A4B24' } : ['oso', 'osito', 'gato', 'magdalena'].includes(k) ? { ...AMO_MINI, s: '#C99A6B' } : AMO_MINI); }
  const F = frame(62, 46, { margin: 1, maxPx: 130, res: 2 }), Lz = amoLienzo(F), col = { ...AMO_MINI, p: '#D9C3BD' };
  if (que === 'forma') return lienzo(F, k === 'contorno' ? amoSilueta(F, F.text(['Ana'], font('pacifico'), 21, 0, 0), 4) : amoForma(F, k, k === 'circulo' ? 40 : 56, k === 'corazon' ? 42 : 40), k === 'contorno' ? (Lz.pon('n', F.text(['Ana'], font('pacifico'), 21, 0, 0)), Lz) : null, col);
  if (que === 'fondo') { const S = F.rectC(0, 0, 60, 44, 3), c2 = { ...AMO_MINI }; if (AMO_SUELTO.has(k)) amoFondoSuelto(F, Lz, erode(F, S, 1), k, 60, 44, c2); else if (k !== 'no') amoFondoFijo(F, Lz, erode(F, S, k === 'puntilla' ? 3 : 0.6), k, 60, 44, c2, false, { tam: 165 }); return lienzo(F, S, Lz, c2); }
  if (que === 'borde') { const q = amoPlaca({ ...AMO_EST0, borde: k }, 54, 38, { F, bloques: [], sinFondo: true }); return lienzo(F, q.S, q.Lz, { ...AMO_MINI, n: '#8E1B34' }); }
  /* estilo: la placa entera con los nombres */
  const G = frame(132, 94, { margin: 1, maxPx: 230, res: 1.7 }), q = { ...AMO_EST0, ...(AMO_EST[k] || AMO_EST.clasico)[2], estilo: k, nombre1: v.nombre1 || 'Emma', nombre2: v.nombre2 || (v.nombre1 ? '' : 'Noah'), linea2: '', union: 'amp', filas: 'auto' }, pl = amoPlaca(q, q.forma === 'corazon' ? 100 : 130, 92, { F: G }); return lienzo(G, pl.S, pl.Lz, pl.col);
}

/* ===================================================== CATÁLOGO ===================================================== */
const MODELS = {};
/* ===================================================== cortadores, sellos y compañía =====================================================
   Un cortador es: cuchilla (el contorno), base para apretar y, si se quiere, las líneas de dentro, que marcan la masa.
   Dibujos propios en una caja de ±50: [nombre, silueta, líneas de dentro]. Las líneas salen con el grosor que se elija */
const cortQ = c => ({ c,
  e: (x, y, rx, ry = rx, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); },
  r: (x, y, w, h, r = 0) => { c.beginPath(); K.roundRect(c, x, y, w, h, r); c.fill(); },
  p: (...q) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); },
  b: fn => { c.beginPath(); fn(c); c.closePath(); c.fill(); },
  g: (w, ...q) => { const v = c.lineWidth; c.lineWidth = w; c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); c.lineWidth = v; },
  l: (...q) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); },
  s: fn => { c.beginPath(); fn(c); c.stroke(); },
  o: (x, y, rx, ry = rx, a = 0, t0 = 0, t1 = 7) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, t0, t1); c.stroke(); },
  d: (x, y, r = 2) => { c.beginPath(); c.arc(x, y, Math.max(r, c.lineWidth * 0.6), 0, 7); c.fill(); },
  cor: (x, y, h) => { c.save(); c.translate(x, y + h / 2); mesaCorazon(c, h); c.restore(); } });
const cortCara = (q, y, ab = 11, r = 2.6) => { q.d(-ab, y, r); q.d(ab, y, r); }, cortRisa = (q, x, y, w, h) => q.s(c => { c.moveTo(x - w, y); c.quadraticCurveTo(x, y + h, x + w, y); });
const CORT_DIB = {
  conejo: ['Conejo', q => { q.e(0, 18, 31, 27); q.e(-14, -24, 10, 26, -0.16); q.e(14, -24, 10, 26, 0.16); }, q => { q.o(-14.5, -25, 4, 16, -0.16); q.o(14.5, -25, 4, 16, 0.16); cortCara(q, 13, 12); q.b(c => { c.moveTo(-3.6, 20); c.quadraticCurveTo(0, 18.4, 3.6, 20); c.quadraticCurveTo(2, 24, 0, 24.6); c.quadraticCurveTo(-2, 24, -3.6, 20); }); cortRisa(q, -4, 26, 4, 7); cortRisa(q, 4, 26, 4, 7); for (const s of [-1, 1]) { q.l([s * 15, 23], [s * 25, 20]); q.l([s * 15, 27.5], [s * 25, 28.5]); } }],
  osito: ['Osito', q => { q.e(0, 7, 35, 31); q.e(-25, -21, 13); q.e(25, -21, 13); }, q => { q.o(-25, -21, 6, 6, 0, 1.9, 5.9); q.o(25, -21, 6, 6, 0, 3.5, 7.5); cortCara(q, 0, 14, 2.8); q.o(0, 17, 14.5, 10.5); q.e(0, 12.5, 4.6, 3.2); q.l([0, 15], [0, 19]); cortRisa(q, -3.4, 19, 3.4, 5); cortRisa(q, 3.4, 19, 3.4, 5); }],
  gatito: ['Gatito', q => { q.e(0, 9, 35, 28); q.p([-33, 2], [-31, -35], [-7, -17]); q.p([33, 2], [31, -35], [7, -17]); }, q => { q.l([-27, -12], [-26.5, -25], [-17, -17]); q.l([27, -12], [26.5, -25], [17, -17]); for (const s of [-1, 1]) { q.s(c => { c.moveTo(s * 19, 5); c.quadraticCurveTo(s * 13, -2, s * 7, 5); }); q.l([s * 17, 15], [s * 28, 12]); q.l([s * 17, 19.5], [s * 28, 20.5]); } q.p([-3.4, 12], [3.4, 12], [0, 16]); cortRisa(q, -4, 17.5, 4, 6.5); cortRisa(q, 4, 17.5, 4, 6.5); }],
  perrito: ['Perrito', q => { q.e(0, 4, 31, 33); q.e(-31, 2, 11, 25, 0.18); q.e(31, 2, 11, 25, -0.18); }, q => { q.s(c => { c.moveTo(-23, -18); c.quadraticCurveTo(-19, 2, -26, 19); }); q.s(c => { c.moveTo(23, -18); c.quadraticCurveTo(19, 2, 26, 19); }); cortCara(q, -2, 10.5, 3); q.e(0, 11, 5.4, 3.8); q.l([0, 14], [0, 19]); cortRisa(q, -5, 19, 5, 6.5); cortRisa(q, 5, 19, 5, 6.5); q.s(c => { c.moveTo(-3.6, 23); c.quadraticCurveTo(0, 33, 3.6, 23); }); }],
  pollito: ['Pollito', q => { q.e(0, 8, 33, 34); q.e(-5, -28, 4.4, 9, -0.5); q.e(2, -30, 4.6, 10, 0.15); q.e(8.5, -27, 4.2, 8, 0.7); q.e(-33, 11, 8, 14, 0.5); q.e(33, 11, 8, 14, -0.5); q.g(7, [-11, 39], [-13, 46]); q.g(7, [11, 39], [13, 46]); }, q => { cortCara(q, -4, 11.5, 2.8); q.p([-6, 3], [0, -1], [6, 3], [0, 8]); q.s(c => { c.moveTo(-27, 2); c.quadraticCurveTo(-19, 11, -27, 23); }); q.s(c => { c.moveTo(27, 2); c.quadraticCurveTo(19, 11, 27, 23); }); cortRisa(q, 0, 23, 7, 6); }],
  dino: ['Dinosaurio', q => { q.g(21, [17, 15], [20, -12], [20, -27]); q.e(25, -32, 17, 12); q.e(0, 17, 30, 20); q.b(c => { c.moveTo(-22, 4); c.quadraticCurveTo(-42, 12, -49, -8); c.quadraticCurveTo(-50, 30, -18, 33); }); q.r(-21, 24, 14, 22, 4); q.r(8, 24, 14, 22, 4); for (const [x, y] of [[-15, -2], [-3, -6], [8, -15], [9, -29]]) q.e(x, y, 6.5); }, q => { q.d(28, -35, 2.4); cortRisa(q, 33, -28, 6, 4); q.o(-10, 14, 4.5); q.o(4, 20, 3.4); q.o(-20, 20, 2.8); q.s(c => { c.moveTo(11, -2); c.quadraticCurveTo(6, 6, -4, 5); }); q.l([-17.5, 41], [-17.5, 45]); q.l([12, 41], [12, 45]); }],
  mariposa: ['Mariposa', q => { for (const s of [-1, 1]) { q.e(s * 24, -16, 23, 20, s * -0.5); q.e(s * 19, 20, 17, 19, s * 0.5); } q.e(0, 2, 6.5, 30); }, q => { q.o(0, 4, 3.6, 24); for (const s of [-1, 1]) { q.o(s * 25, -16, 13, 10.5, s * -0.5); q.o(s * 20, 20, 8.5, 10, s * 0.5); q.d(s * 25, -16, 3); } }],
  flor: ['Margarita', q => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.e(30 * Math.cos(a), 30 * Math.sin(a), 18, 13.5, a); } q.e(0, 0, 24); }, q => { q.o(0, 0, 12.5); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.l([21 * Math.cos(a), 21 * Math.sin(a)], [36 * Math.cos(a), 36 * Math.sin(a)]); } for (let i = 0; i < 3; i++) { const a = i * 2.1 - 0.5; q.d(5 * Math.cos(a), 5 * Math.sin(a), 1.7); } }],
  corazon: ['Corazón cosido', q => q.cor(0, 1, 88), q => { const c = q.c, h = 68, r = h / 3.7, a = 0.92 * r, d = 2.7 * r, L = Math.hypot(a, d), f = Math.atan2(a, d) + Math.asin(r / L), t = Math.sqrt(L * L - r * r), x = t * Math.sin(f), y = -t * Math.cos(f), g1 = Math.atan2(y + d, x - a), g2 = -Math.PI + Math.acos(0.92); c.save(); c.lineCap = 'butt'; c.setLineDash([7, 5]); c.translate(0, 34); c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y); c.arc(a, -d, r, g1, g2, true); c.moveTo(0, 0); c.lineTo(-x, y); c.arc(-a, -d, r, Math.PI - g1, -g2 - Math.PI, false); c.stroke(); c.restore(); q.cor(0, -4, 20); }],
  jengibre: ['Muñeco de jengibre', q => { q.e(0, -29, 18); q.g(19, [-34, -3], [34, -3]); q.e(0, 6, 17, 21); q.g(21, [-5, 12], [-17, 38]); q.g(21, [5, 12], [17, 38]); }, q => { cortCara(q, -32, 7, 2.3); cortRisa(q, 0, -25, 7, 7); q.p([0, -9], [-9, -13.5], [-9, -4.5]); q.p([0, -9], [9, -13.5], [9, -4.5]); q.d(0, 3, 2.5); q.d(0, 13, 2.5); for (const s of [-1, 1]) { q.l([s * 32, -10], [s * 35, -6.5], [s * 32, -3], [s * 35, 0.5], [s * 32, 4]); q.l([s * 9, 36], [s * 13.5, 34], [s * 16, 39], [s * 20.5, 37], [s * 23, 42]); } }],
  nieve: ['Muñeco de nieve', q => { q.e(0, 22, 27); q.e(0, -14, 19); q.r(-14, -50, 28, 24, 3); q.r(-21, -32, 42, 7, 3); }, q => { q.l([-16, -28], [16, -28]); q.l([-12, -35.5], [12, -35.5]); cortCara(q, -18, 7, 2.3); q.p([-1, -14], [12, -11], [-1, -9]); cortRisa(q, -1, -6, 6, 5); q.s(c => { c.moveTo(-15, 1); c.quadraticCurveTo(0, 9, 15, 1); }); q.l([8, 5], [11, 17]); q.l([14, 3.5], [17, 15]); q.d(0, 15, 2.5); q.d(0, 25, 2.5); q.d(0, 35, 2.5); }],
  arbol: ['Árbol de Navidad', q => { q.p([0, -44], [20, -14], [-20, -14]); q.p([0, -28], [28, 10], [-28, 10]); q.p([0, -8], [36, 36], [-36, 36]); q.r(-7, 34, 14, 13, 2); q.e(0, -42, 7); }, q => { q.d(0, -42, 3); q.s(c => { c.moveTo(-10, -18); c.quadraticCurveTo(2, -10, 12, -20); }); q.s(c => { c.moveTo(-18, 5); c.quadraticCurveTo(2, 14, 18, 0); }); q.s(c => { c.moveTo(-26, 30); c.quadraticCurveTo(2, 36, 25, 22); }); for (const [x, y] of [[-1, -3], [-12, 19], [9, 20], [0, -26]]) q.d(x, y, 2.6); }],
  regalo: ['Regalo', q => { q.r(-33, -10, 66, 54, 4); q.r(-38, -24, 76, 18, 4); q.e(-13, -34, 15, 10, 0.45); q.e(13, -34, 15, 10, -0.45); }, q => { q.l([-34, -7], [-7, -7]); q.l([7, -7], [34, -7]); q.l([-6, -20], [-6, 40]); q.l([6, -20], [6, 40]); q.o(-14, -33.5, 7.5, 4, 0.45); q.o(14, -33.5, 7.5, 4, -0.45); q.e(0, -27, 4.2); q.d(-20, 10, 2.4); q.d(20, 10, 2.4); q.d(-20, 28, 2.4); q.d(20, 28, 2.4); }],
  calcetin: ['Calcetín', q => { q.r(-22, -46, 44, 18, 6); q.b(c => { c.moveTo(-18, -32); c.lineTo(18, -32); c.lineTo(18, 8); c.bezierCurveTo(19, 30, -6, 46, -28, 46); c.bezierCurveTo(-46, 46, -46, 22, -30, 18); c.bezierCurveTo(-20, 15, -18, 8, -18, 0); }); }, q => { q.l([-18, -27], [18, -27]); q.l([-14, -41], [-14, -33]); q.l([-4.5, -41], [-4.5, -33]); q.l([4.5, -41], [4.5, -33]); q.l([14, -41], [14, -33]); q.s(c => { c.moveTo(15, -2); c.quadraticCurveTo(1, 2, 2, 17); c.quadraticCurveTo(3, 24, 10, 26); }); q.s(c => { c.moveTo(-26, 20); c.quadraticCurveTo(-17, 30, -25, 42.5); }); q.cor(0, -13, 13); }],
  bola: ['Bola de Navidad', q => { q.e(0, 9, 37); q.r(-9, -38, 18, 15, 3); q.e(0, -40, 8); }, q => { q.o(0, -41, 3.2); q.l([-8, -27], [8, -27]); q.s(c => { c.moveTo(-32, -2); c.quadraticCurveTo(0, 7, 32, -2); }); q.s(c => { c.moveTo(-32, 20); c.quadraticCurveTo(0, 29, 32, 20); }); q.l([-29, 9], [-20, 14], [-11, 9], [0, 15.5], [11, 9], [20, 14], [29, 9]); q.d(-9, 34, 2.3); q.d(9, 34, 2.3); q.d(0, -11, 2.3); q.d(-15, -12, 2.3); q.d(15, -12, 2.3); }],
  calabaza: ['Calabaza', q => { q.e(-20, 9, 22, 29); q.e(20, 9, 22, 29); q.e(0, 9, 21, 32); q.b(c => { c.moveTo(-6, -18); c.quadraticCurveTo(-3, -32, -10, -40); c.lineTo(3, -44); c.quadraticCurveTo(6, -30, 7, -18); }); }, q => { q.s(c => { c.moveTo(-10, -18); c.quadraticCurveTo(-22, -12, -22, -4); }); q.s(c => { c.moveTo(10, -18); c.quadraticCurveTo(22, -12, 22, -4); }); q.p([-18, 8], [-7, 8], [-12.5, -2]); q.p([18, 8], [7, 8], [12.5, -2]); q.p([-3, 15], [3, 15], [0, 10]); q.l([-23, 18], [-14, 25], [-7, 20.5], [0, 27], [7, 20.5], [14, 25], [23, 18]); }],
  fantasma: ['Fantasma', q => q.b(c => { c.moveTo(-30, 42); c.lineTo(-30, -12); c.bezierCurveTo(-30, -56, 30, -56, 30, -12); c.lineTo(30, 42); c.quadraticCurveTo(22, 46, 18, 36); c.quadraticCurveTo(10, 50, 1, 37); c.quadraticCurveTo(-10, 50, -17, 36); c.quadraticCurveTo(-22, 47, -30, 42); }), q => { q.e(-10, -14, 3.4, 5); q.e(10, -14, 3.4, 5); q.o(0, 2, 5, 6); q.d(-18, -2, 2.2); q.d(18, -2, 2.2); q.s(c => { c.moveTo(-14, 16); c.lineTo(-15, 26); }); q.s(c => { c.moveTo(14, 16); c.lineTo(15, 26); }); }],
  huevo: ['Huevo de Pascua', q => q.b(c => { c.moveTo(0, -46); c.bezierCurveTo(28, -46, 50, 42, 0, 46); c.bezierCurveTo(-50, 42, -28, -46, 0, -46); }), q => { q.s(c => { c.moveTo(-17, -20); c.quadraticCurveTo(0, -14, 17, -20); }); q.l([-23, -6], [-15, 0], [-7.5, -6], [0, 0], [7.5, -6], [15, 0], [23, -6]); q.s(c => { c.moveTo(-27, 11); c.quadraticCurveTo(0, 18, 27, 11); }); q.s(c => { c.moveTo(-26, 28); c.quadraticCurveTo(0, 35, 26, 28); }); q.cor(0, -31, 9); for (const x of [-15, 0, 15]) q.d(x, 22.5 + (x ? 0 : 1), 2.3); }],
  cupcake: ['Cupcake', q => { q.p([-27, 8], [27, 8], [20, 46], [-20, 46]); q.e(-15, 3, 19, 12); q.e(15, 3, 19, 12); q.e(0, -12, 23, 14); q.e(0, -25, 14, 12); q.e(0, -39, 7.5); }, q => { q.o(0, -39, 3.6); q.s(c => { c.moveTo(-28, 11.5); c.quadraticCurveTo(-18, 17.5, -9.5, 12); c.quadraticCurveTo(0, 18.5, 9.5, 12); c.quadraticCurveTo(18, 17.5, 28, 11.5); }); q.s(c => { c.moveTo(-20, -9); c.quadraticCurveTo(0, 2, 19, -11); }); q.s(c => { c.moveTo(-11, -24); c.quadraticCurveTo(0, -16, 11, -25); }); q.l([-12, 23], [-10, 41]); q.l([0, 23], [0, 41]); q.l([12, 23], [10, 41]); }],
  helado: ['Helado', q => { q.p([-22, -1], [22, -1], [4, 46], [-4, 46]); q.e(0, 44, 5); q.e(0, -19, 25, 24); q.e(-17, 1, 10, 8); q.e(17, 1, 10, 8); q.e(0, 3, 11, 9); q.e(6, -42, 6.5); }, q => { q.s(c => { c.moveTo(-24, 5); c.quadraticCurveTo(-16, 11, -9, 5); c.quadraticCurveTo(0, 14, 9, 5); c.quadraticCurveTo(16, 11, 24, 5); }); q.l([-11, 16], [6, 32]); q.l([11, 16], [-6, 32]); q.l([0, 15], [9, 23]); q.l([0, 15], [-9, 23]); q.l([-10, -24], [-7, -18]); q.l([7, -28], [11, -23]); q.l([8, -10], [3, -6]); q.l([-15, -10], [-10, -8]); q.l([0, -35], [-5, -32]); }],
  bodi: ['Bodi de bebé', q => q.b(c => { c.moveTo(-14, -38); c.quadraticCurveTo(0, -24, 14, -38); c.lineTo(27, -36); c.lineTo(45, -14); c.lineTo(33, -3); c.lineTo(25, -10); c.lineTo(26, 20); c.quadraticCurveTo(12, 26, 11, 43); c.lineTo(-11, 43); c.quadraticCurveTo(-12, 26, -26, 20); c.lineTo(-25, -10); c.lineTo(-33, -3); c.lineTo(-45, -14); c.lineTo(-27, -36); }), q => { q.s(c => { c.moveTo(-18, -34.5); c.quadraticCurveTo(0, -18, 18, -34.5); }); q.l([39.5, -15], [32.5, -8.5]); q.l([-39.5, -15], [-32.5, -8.5]); q.s(c => { c.moveTo(21.5, 17.5); c.quadraticCurveTo(8, 23, 7.5, 32); }); q.s(c => { c.moveTo(-21.5, 17.5); c.quadraticCurveTo(-8, 23, -7.5, 32); }); q.l([-7.5, 33], [7.5, 33]); q.d(-4.5, 38, 1.6); q.d(4.5, 38, 1.6); q.cor(0, -1, 17); }],
  biberon: ['Biberón', q => { q.r(-18, -16, 36, 62, 10); q.r(-21, -25, 42, 13, 4); q.b(c => { c.moveTo(-14, -23); c.bezierCurveTo(-13, -33, -7, -32, -7, -41); c.bezierCurveTo(-7, -50, 7, -50, 7, -41); c.bezierCurveTo(7, -32, 13, -33, 14, -23); }); }, q => { q.l([-17, -18.5], [17, -18.5]); q.l([-10, -27], [10, -27]); for (const y of [-4, 7, 18]) q.l([5, y], [13.5, y]); q.cor(-4, 30, 14); }],
  cohete: ['Cohete', q => { q.b(c => { c.moveTo(0, -48); c.bezierCurveTo(24, -28, 21, 12, 14, 27); c.lineTo(-14, 27); c.bezierCurveTo(-21, 12, -24, -28, 0, -48); }); q.b(c => { c.moveTo(-15, 2); c.quadraticCurveTo(-34, 12, -32, 36); c.lineTo(-12, 26); }); q.b(c => { c.moveTo(15, 2); c.quadraticCurveTo(34, 12, 32, 36); c.lineTo(12, 26); }); q.b(c => { c.moveTo(-11, 25); c.quadraticCurveTo(-13, 42, 0, 48); c.quadraticCurveTo(13, 42, 11, 25); }); }, q => { q.o(0, -10, 8); q.s(c => { c.moveTo(-14, -27); c.quadraticCurveTo(0, -23, 14, -27); }); q.l([-12, 24], [12, 24]); q.s(c => { c.moveTo(-17, 3); c.quadraticCurveTo(-18, 14, -14, 24); }); q.s(c => { c.moveTo(17, 3); c.quadraticCurveTo(18, 14, 14, 24); }); q.l([0, 8], [0, 18]); q.s(c => { c.moveTo(-5, 29); c.quadraticCurveTo(-5, 37, 0, 41); c.quadraticCurveTo(5, 37, 5, 29); }); }],
  casita: ['Casita', q => { q.r(-29, -12, 58, 56, 2); q.p([0, -48], [42, -8], [-42, -8]); q.r(15, -42, 12, 24, 1.5); }, q => { q.s(c => { c.moveTo(-34, -11); for (let i = 0; i < 6; i++) { const x = -34 + i * 68 / 6; c.quadraticCurveTo(x + 5.7, -2, x + 68 / 6, -11); } }); q.l([-8, 40.5], [-8, 22]); q.o(0, 22, 8, 8, 0, Math.PI, 2 * Math.PI); q.l([8, 22], [8, 40.5]); q.d(4, 29, 1.6); q.o(-19, 12, 5.5); q.o(19, 12, 5.5); q.cor(0, -25, 11); }] };
const CORT_TEMA = { navidad: ['Navidad', ['jengibre', 'arbol', 'nieve', 'calcetin', 'bola', 'regalo']], halloween: ['Halloween', ['calabaza', 'fantasma', 'gatito']], pascua: ['Pascua', ['conejo', 'huevo', 'pollito', 'flor']], bebe: ['Bebé', ['bodi', 'biberon', 'osito', 'corazon']], animales: ['Animales', ['osito', 'gatito', 'perrito', 'conejo', 'dino', 'mariposa']], fiesta: ['Fiesta', ['cupcake', 'helado', 'regalo', 'cohete']], amor: ['Amor', ['corazon', 'flor', 'osito', 'casita']] };
const cortEsp = (F, m) => { const o = new Uint8Array(m.length), w = F.w; for (let j = 0; j < F.h; j++) for (let i = 0; i < w; i++) o[j * w + i] = m[j * w + w - 1 - i]; return o; };
const cortAncho = p => p.medir === 'libre' ? [+p.ancho, +p.altoD] : [+p.tam, +p.tam];
const cortLimpia = (F, m, mm2 = 0.7) => or(F.blank(), ...components(F, m, Math.max(3, Math.round(mm2 * F.res * F.res))));
/* contorno convexo: la goma que lo rodea todo */
function cortGoma(F, S) { const P = []; for (let j = 0; j < F.h; j++) { let a = -1, b = -1; for (let i = 0; i < F.w; i++) if (S[j * F.w + i]) { if (a < 0) a = i; b = i; } if (a >= 0) P.push([a, j], [b + 1, j]); } P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const lado = q => { const h = []; for (const r of q) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (r[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (r[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(r); } h.pop(); return h; };
  const H = [...lado(P), ...lado(P.slice().reverse())].map(([x, y]) => [(x - F.w / 2) / F.res, (y - F.h / 2) / F.res]); return F.draw(c => { c.beginPath(); K.poly(c, H); c.fill(); }); }
/* el diseño tal como se verá en la galleta. S: silueta; D: líneas de dentro. Se ajusta hasta que la silueta mide lo pedido */
function cortPerfil(p, o = {}) {
  const [W0, H0] = cortAncho(p), ex = o.extra || 0, ey = o.extraY ?? ex, F = frame(W0 + 2 * ex, H0 + 2 * ey, { margin: 2, res: 10.5, maxPx: 1300 }), g = Math.max(0.5, +p.linea || 1.4), modo = p.modo || 'dibujo', f = font(p.fuente || 'fredoka'), mar = Math.max(0, +p.margen || 0);
  const ar = modo === 'imagen' ? (p.img.width / p.img.height || 1) : 1, B = modo === 'imagen' ? [Math.min(W0, H0 * ar), Math.min(H0, W0 / ar)] : [100, 100], ini = modo === 'imagen' ? 1 : Math.min(W0, H0) / 100;
  const pinta = (kx, ky, dx, dy) => { const T = [kx, 0, 0, ky, dx, dy], kg = Math.sqrt(kx * ky); let S, D = F.blank();
    if (modo === 'dibujo') { const d = CORT_DIB[p.dib] || CORT_DIB.conejo, con = fn => F.con(T, () => F.draw(c => { c.lineWidth = g / kg; fn(cortQ(c)); })); S = con(d[1]); D = con(d[2]); }
    else if (modo === 'imagen') { const I = F.image(p.img, dx, dy, B[0] * kx, B[1] * ky, { thr: p.umbral ?? 55, invert: !!p.invierte }); S = fillHoles(F, close(F, dilate(F, I, 0.3), 1.2)); if (!o.suelto) S = cortLimpia(F, S, 12);
      const E = erode(F, S, p.quitaB ?? 1.6), alfa = K.imgHasAlpha(p.img); D = and(alfa ? F.image(p.img, dx, dy, B[0] * kx, B[1] * ky, { thr: p.umbral ?? 55, mode: 'dark', invert: !!p.invierte }) : I, E); if (K.count(D) > K.count(E) * 0.5) D = sub(E, dilate(F, D, 0.15)); D = cortLimpia(F, K.open(F, D, 0.2)); }
    else if (modo === 'texto') { const t = lines(p.texto, 'Ana'), s = fitSize(t, f, 100, 100); D = F.con(T, () => F.text(t, f, s, 0, 0)); S = fillHoles(F, close(F, dilate(F, D, 2.2), 3)); }
    else { S = F.con(T, () => F.shape(p.forma, 0, 0, 100, 100)); const t = String(p.texto || '').trim() ? lines(p.texto, '') : null; if (t) { const q = FIT[p.forma] || [0.6, 0.5], s = fitSize(t, f, 100 * q[0], 100 * q[1]); D = F.con(T, () => F.text(t, f, s, 100 * (q[2] || 0), 100 * (q[3] || 0))); } }
    const c = p.contorno || 'propio'; if (c !== 'propio') { const A = S, b = bbox(F, A); if (c !== 'margen' || modo !== 'texto') D = or(D, ring(F, A, g)); S = c === 'margen' ? fillHoles(F, close(F, dilate(F, A, Math.max(0.6, mar)), 3)) : c === 'goma' ? dilate(F, cortGoma(F, A), mar) : c === 'rect' ? F.rectC(b.cx, b.cy, b.bw + 2 * mar, b.bh + 2 * mar, 4) : c === 'cuadrado' ? F.rectC(b.cx, b.cy, Math.max(b.bw, b.bh) + 2 * mar, Math.max(b.bw, b.bh) + 2 * mar, 5) : c === 'ovalo' ? F.shape('ovalo', b.cx, b.cy, b.bw * 1.33 + 2 * mar, b.bh * 1.33 + 2 * mar) : (() => { let r = 0; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) if (A[j * F.w + i]) r = Math.max(r, Math.hypot((i - F.w / 2) / F.res - b.cx, (j - F.h / 2) / F.res - b.cy)); return F.disk(b.cx, b.cy, r + mar); })(); }
    if (modo === 'dibujo' || modo === 'forma') S = fillHoles(F, S); return { S, D }; };
  let kx = ini, ky = ini, dx = 0, dy = 0, r = null; for (let i = 0; i < 4; i++) { r = pinta(kx, ky, dx, dy); if (!K.count(r.S)) throw new Error(modo === 'imagen' ? 'No se ve ningún dibujo en la imagen: mueve el umbral o marca «Invertir la imagen».' : 'No sale ninguna forma: revisa el texto.'); const b = bbox(F, r.S); let a = W0 / b.bw, c = H0 / b.bh; if (p.medir !== 'libre') a = c = Math.min(a, c); if (i === 3 || Math.abs(a - 1) + Math.abs(c - 1) < 0.012 && Math.hypot(b.cx, b.cy) < 0.15) break; dx = (dx - b.cx) * a; dy = (dy - b.cy) * c; kx *= a; ky *= c; }
  if (!o.suelto) { const cs = components(F, r.S, 4); if (cs.length > 1) r.S = cortLimpia(F, r.S, 6); }
  r.D = and(r.D, erode(F, r.S, 0.7)); return { F, ...r, g, W: W0, H: H0 };
}
/* ---- piezas ---- */
/* pared de grosor w por fuera de S, de z0 a H, con el filo que se pida */
function cortPared(F, S, p, z0, H, w = +p.pared) {
  const filo = p.filo || 'recto', tip = Math.min(w, Math.max(0.3, +p.punta || 0.4)), ch = filo === 'recto' ? 0 : filo === 'redondo' ? w / 2 : Math.min((+p.chaflan || 2) * (filo === 'fondant' ? 2.5 : 1), H - z0 - 1);
  if (!ch) return [K.maskSolid(F, outline(F, S, w), z0, H)]; const n = Math.max(2, Math.min(Math.ceil(ch / 0.1), Math.ceil((w - (filo === 'redondo' ? 0 : tip)) * F.res) + 1)), l = [K.maskSolid(F, outline(F, S, w), z0, H - ch)];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; let a = 0, b = w; if (filo === 'redondo') { const r = w / 2, d = r - Math.sqrt(Math.max(0, r * r - (r * t) ** 2)); a = Math.min(d, r - 0.12); b = w - a; } else if (filo === 'simetrico') { a = (w - tip) / 2 * t; b = w - a; } else b = w - (w - tip) * t; const M = sub(dilate(F, S, b), a > 0.01 ? dilate(F, S, a) : S); if (K.count(M)) l.push(K.maskSolid(F, M, H - ch + ch * i / n - 0.01, H - ch + ch * (i + 1) / n)); } return l;
}
/* líneas en relieve de z0 a z1, con la punta redondeada o en bisel si son gordas */
function cortLineas(F, D, z0, z1, forma) { if (!K.count(D)) return []; if (!forma || forma === 'plano') return [K.maskSolid(F, D, z0, z1)]; const r = Math.min(0.8, z1 - z0 - 0.2), n = 4, l = [K.maskSolid(F, D, z0, z1 - r)], E = K.signedDist(F, D); for (let i = 0; i < n; i++) { const t = (i + 1) / n, d = forma === 'bisel' ? r * 0.8 * t : r - Math.sqrt(Math.max(0, r * r - (r * t) ** 2)), M = new Uint8Array(D.length); for (let k = 0; k < M.length; k++) M[k] = -E[k] > Math.min(d, 9) ? 1 : 0; if (K.count(M)) l.push(K.maskSolid(F, M, z1 - r + r * i / n - 0.01, z1 - r + r * t)); } return l; }
/* tiras de lado a lado para que lo de dentro no quede suelto. fijo: lo que ya va unido a la pared */
function cortSujeta(F, S, fijo, suelto, w) { let B = F.blank(); for (let v = 0; v < 10; v++) { const cs = components(F, or(or(fijo, suelto), B), 6).sort((a, b) => K.count(and(b, fijo)) - K.count(and(a, fijo))), o = cs.slice(1).filter(c => !K.count(and(c, fijo))); if (!o.length) break; let m = null, mp = -1; for (const c of o) { const b = bbox(F, c); for (const t of [0, 1]) { const q = and(F.draw(x => { x.lineCap = 'butt'; x.lineWidth = w; x.beginPath(); if (t) { x.moveTo(b.cx, -F.H); x.lineTo(b.cx, F.H); } else { x.moveTo(-F.W, b.cy); x.lineTo(F.W, b.cy); } x.stroke(); }), S), n = o.filter(z => K.count(and(z, q)) > 2).length - K.count(q) / K.count(S) * 0.5; if (n > mp) { mp = n; m = q; } } } B = or(B, m); } return B; }
/* une con puentes cortos cada trozo suelto a lo que ya va unido: uno por el lado más cercano y otro por el contrario */
function cortPuentes(F, M, w) { let U = M; for (let v = 0; v < 40; v++) { const cs = components(F, U, 3).sort((a, b) => K.count(b) - K.count(a)); if (cs.length < 2) break; const E = K.edt(F, cs[0]); let mejor = null, md = 1e18; for (const c of cs.slice(1)) for (let i = 0; i < c.length; i++) if (c[i] && E[i] < md) { md = E[i]; mejor = c; } const b = bbox(F, mejor), cx = b.cx * F.res + F.w / 2, cy = b.cy * F.res + F.h / 2, L = []; let n0 = null; for (const vez of [0, 1]) { let d = 1e18, k = -1; for (let i = 0; i < mejor.length; i++) if (mejor[i] && E[i] < d && (!vez || (i % F.w - cx) * n0[0] + (Math.floor(i / F.w) - cy) * n0[1] < 0)) { d = E[i]; k = i; } if (k < 0) continue; const x = k % F.w, y = Math.floor(k / F.w), R = Math.ceil(Math.sqrt(d)) + 1; let q = null, qd = 1e18; for (let j = Math.max(0, y - R); j <= Math.min(F.h - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(F.w - 1, x + R); i++) if (cs[0][j * F.w + i]) { const z = (i - x) ** 2 + (j - y) ** 2; if (z < qd) { qd = z; q = [i, j]; } } if (!q) continue; if (!vez) n0 = [q[0] - cx, q[1] - cy]; if (vez && d > md * 9 + (4 * F.res) ** 2) continue; L.push([x, y, ...q]); } U = or(U, F.draw(c => { c.lineWidth = w; for (const [a, b2, e, f] of L) { const h = Math.hypot(e - a, f - b2) || 1, s = 0.6, m = (u, n) => (u + 0.5 - n / 2) / F.res; c.beginPath(); c.moveTo(m(a, F.w) - (e - a) / h * s, m(b2, F.h) - (f - b2) / h * s); c.lineTo(m(e, F.w) + (e - a) / h * s, m(f, F.h) + (f - b2) / h * s); c.stroke(); } })); } return U; }
const cortBarras = (F, S, p) => { const n = +p.barras || 0; if (!n) return F.blank(); const a = (+p.barrasG || 0) * Math.PI / 180, b = bbox(F, S), R = Math.hypot(b.bw, b.bh), v = Math.abs(b.bw * Math.sin(a)) + Math.abs(b.bh * Math.cos(a)); return and(S, F.draw(c => { c.lineCap = 'butt'; c.lineWidth = +p.barrasA || 5; c.translate(b.cx, b.cy); c.rotate(-a); for (let i = 0; i < n; i++) { const y = v * ((i + 1) / (n + 1) - 0.5) + (+p.barrasP || 0); c.beginPath(); c.moveTo(-R, y); c.lineTo(R, y); c.stroke(); } })); };
/* letras pegadas por fuera de la pared, siguiendo el contorno */
function cortLetras(F, S, p, z0, z1) {
  const t = String(p.textoPared || '').trim(); if (!t) return []; const f = font(p.fuente || 'fredoka'), L = K.traceLoops(F, dilate(F, S, +p.pared)).sort((a, b) => b.length - a.length)[0]; let ar = 0; L.forEach((a, i) => { const b = L[(i + 1) % L.length]; ar += a[0] * b[1] - b[0] * a[1]; }); if (ar < 0) L.reverse();
  const ac = [0]; L.forEach((a, i) => { const b = L[(i + 1) % L.length]; ac.push(ac[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); const tot = ac[L.length], en = s => { s = ((s % tot) + tot) % tot; let a = 0, b = L.length; while (b - a > 1) { const m = (a + b) >> 1; if (ac[m] <= s) a = m; else b = m; } const q = L[a], r = L[(a + 1) % L.length], k = (s - ac[a]) / (ac[a + 1] - ac[a] || 1); return [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]; };
  let i0 = 0; L.forEach((q, i) => { if (q[1] < L[i0][1]) i0 = i; }); const alto0 = z1 - z0, m0 = measure([t], f), z = Math.min((+p.altoPared || 5) / (m0.bot - m0.top), alto0 / (m0.bot - m0.top), tot * 0.9 / m0.w), alto = (m0.bot - m0.top) * z, av = K.avances(t, f), sal = 0.4, o = []; let s = ac[i0] + tot * ((+p.posPared || 0) + (String(p.placa || '').trim() && p.placaS !== 'arriba' && !+p.posPared ? 50 : 0)) / 100 - m0.w * z / 2;
  [...t].forEach((ch, i) => { const w = (av[i + 1] - av[i]) * z, c = s + w / 2; s += w; if (!ch.trim()) return; const G = frame(w + 4, alto + 4, { margin: 1, res: 14 }), M = K.measure([ch], f), base = (m0.top + m0.bot) / 2 * z, m = G.draw(x => { x.font = K.fontStr(f, z); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(ch, 0, -base); }); void M; if (!K.count(m)) return; const a = en(c - w * 0.45), b = en(c + w * 0.45), h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, T = [(b[0] - a[0]) / h, (b[1] - a[1]) / h], N = [T[1], -T[0]], P = en(c), q = Math.min(0.5, +p.pared * 0.6); o.push(K.keep(K.maskSolid(G, m, -q, sal).transform([T[0], T[1], 0, 0, 0, 0, 1, 0, N[0], N[1], 0, 0, P[0], P[1], z0 + alto / 2, 1]))); });
  return o;
}
/* el cortador entero. Se imprime con la base en la cama y el filo hacia arriba */
function cortCuerpo(F, S0, D, p, av, o = {}) {
  const w = +p.pared, pest = +p.pestana, hb = +p.hBase || 2, H = o.H || +p.alto, S = p.adentro ? erode(F, S0, w) : S0, l = [], anillo = outline(F, S, w), b = bbox(F, S); let ala = dilate(F, S, w + pest), placa = null;
  if (p.asa && p.asa !== 'no') { const L = b.bw + 2 * (w + pest + (+p.asaL || 18)), A = Math.min(+p.asaA || 30, b.bh), a = (+p.asaG || 0) * Math.PI / 180, y = (+p.asaP || 0) / 100 * b.bh; ala = or(ala, F.draw(c => { c.translate(b.cx, b.cy + y); c.rotate(-a); c.beginPath(); if (p.asa === 'redonda') c.ellipse(0, 0, L / 2, Math.max(A / 2, 6), 0, 0, 7); else K.roundRect(c, -L / 2, -A / 2, L, A, p.asa === 'recta' ? 0.6 : A * 0.32); c.fill(); })); }
  const tp = String(p.placa || '').trim(); if (tp) { const f = font(p.fuente || 'fredoka'), h = +p.placaH || 7, m = measure([tp], f), z = h / (m.bot - m.top), W = m.w * z + 6, A = h + 4, lado = p.placaS === 'arriba' ? -1 : 1, e = extreme(F, ala, lado > 0 ? 'bottom' : 'top', b.cx - 3, b.cx + 3), y = e[1] + lado * (A / 2 - 1.2); ala = or(ala, F.rectC(b.cx, y, W, A, 2.5)); if (p.placaF) { const q = close(F, dilate(F, F.text([tp], f, z, b.cx, y), 2.2), 2); ala = or(and(ala, F.rect(-F.W, -F.H, F.W, F.H)), q); } placa = F.text([tp], f, z, b.cx, y); placa = sub(placa, dilate(F, S, w + 0.4)); }
  const canto = Math.min(p.canto === 'recto' ? 0 : p.canto === 'redondo' ? hb * 0.45 : 0, 1.6); l.push(K.subtract(regCuerpo(F, ala, hb, canto), K.maskSolid(F, S, -1, hb + 1)));
  if (p.simetrica) l.push(K.maskSolid(F, ring(F, S, Math.min(pest, 3)), 0, hb)); l.push(...cortPared(F, S, p, 0, H));
  if (p.refuerzo) { const e = +p.refG || 0.8, h = Math.min(+p.refH || 4, H - hb - 3), n = Math.max(2, Math.ceil(e * F.res)); l.push(K.maskSolid(F, outline(F, S, w + e), 0, hb + h)); for (let i = 0; i < n; i++) l.push(K.maskSolid(F, outline(F, S, w + e * (1 - (i + 0.5) / n)), hb + h + e * 1.2 * i / n - 0.01, hb + h + e * 1.2 * (i + 1) / n)); }
  /* lo de dentro: líneas que marcan o agujeros que cortan */
  const unido = or(anillo, p.simetrica ? ring(F, S, Math.min(pest, 3)) : null, cortBarras(F, S, p)); let pared = F.blank(), suelo = F.blank(); const corta = [];
  const H1 = o.hueco || null, agu = p.dentro === 'corta' ? cortLimpia(F, and(close(F, D, 0.6), erode(F, S, 2.5)), 6) : null; for (const A of [H1, agu]) if (A && K.count(A)) { const q = ring(F, A, w); corta.push(A); l.push(K.maskSolid(F, q, 0, H)); suelo = or(suelo, ring(F, A, w + 1.6), outline(F, A, 1.2)); }
  if (p.dentro === 'marca' && K.count(D)) { let L = p.soloBorde ? or(ring(F, D, 0.8)) : D; if (corta.length) L = sub(L, ...corta.map(A => dilate(F, A, 1))); pared = and(L, erode(F, S, 0.3)); const zt = Math.max(hb + 1, H - (+p.profM || 2)); suelo = or(suelo, and(dilate(F, pared, p.sinSuelo ? 0 : +p.sueloM || 1.5), S)); l.push(...cortLineas(F, pared, 0, zt, p.perfilM)); }
  if (components(F, suelo, 6).length > 5) suelo = and(or(suelo, close(F, suelo, 2.6)), S); if (K.count(or(suelo, unido))) { const T = cortSujeta(F, S, or(unido, outline(F, S, w + pest)), suelo, +p.barrasA || 5), q = or(suelo, and(or(unido, T), S)); let Z = and(q, dilate(F, S, 0.3)); if (corta.length) Z = sub(Z, ...corta.map(A => erode(F, A, w + 1.6))); if (K.count(Z)) l.push(K.maskSolid(F, or(Z, and(dilate(F, Z, 0.5), anillo)), 0, hb)); }
  /* un dibujo en varios trozos: se unen por la base */
  const zonas = components(F, ala, 20); if (zonas.length > 1 && !o.suelto) { l.push(K.maskSolid(F, sub(cortPuentes(F, sub(ala, S), 6), S), 0, hb)); }
  l.push(...cortLetras(F, S, p, hb - 0.1, H - 2.6)); if (String(p.textoPared || '').trim()) av.push('Las letras de la pared sobresalen muy poco: si el laminador les pone soportes, quítalos.'); if (placa && K.count(placa)) l.push(K.maskSolid(F, placa, hb - 0.1, hb + 0.8));
  return K.union(l.filter(Boolean));
}
/* rosca: círculo descentrado que gira, sin voladizos fuertes. R: radio por fuera */
const cortRosca = (R, h) => { const e = 0.6, P = 4, MF = K.mf(), k = K.keep; return k(k(k(k(MF.CrossSection.circle(R - e, 48)).translate([e, 0])).extrude(h, Math.ceil(h / 0.15), 360 * h / P))); };
const cortTorno = perfil => K.meshSolid(K.lathe(perfil, 0, 0, 72));
/* mango: de pie, con el encaje hacia arriba. largo: lo que mide el cuello recto (para émbolos) */
function cortMango(p, largo = 0) {
  const R = (+p.dMango || 18) / 2, h = +p.hMango || 30, rr = Math.min((+p.dRosca || 12) / 2, R - 1), pr = +p.pRosca || 4.5, c = 1.6, k = K.keep; let s; if (largo) { const r = rr + 1.4, B = Math.max(R, r + 4); s = cortTorno([[0, 0], [B - c, 0], [B, c], [B, 7], [r, 7 + (B - r)], [r, 7 + (B - r) + largo], [0, 7 + (B - r) + largo]]); s.h = 7 + (B - r) + largo; } else { s = cortTorno([[0, 0], [R - c, 0], [R, c], [R, h * 0.3], [R * 0.78, h * 0.58], [R * 0.78, h * 0.68], [R, h], [0, h]]); s.h = h; }
  const H = s.h, punta = p.tirador === 'pega' ? k(K.mf().Manifold.cylinder(pr - 0.3, rr * 0.75, rr * 0.7, 48)) : K.intersect(cortRosca(rr, pr - 0.3), cortTorno([[0, 0], [rr + 0.1, 0], [rr + 0.1, pr - 1.1], [rr - 0.9, pr - 0.3], [0, pr - 0.3]])); const t = K.union([s, k(punta.translate([0, 0, H - 0.02]))]); t.alto = H + pr; return t;
}
const cortHembra = (p, x, y) => { const rr = Math.min((+p.dRosca || 12) / 2, (+p.dMango || 18) / 2 - 1), pr = +p.pRosca || 4.5, h = p.holgR ?? 0.25, k = K.keep, s = p.tirador === 'pega' ? k(K.mf().Manifold.cylinder(pr + 0.02, rr * 0.75 + h, rr * 0.75 + h, 48)) : cortRosca(rr + h, pr + 0.02); return k(s.translate([x, -y, -0.02])); };
/* el centro más ancho de una silueta, para poner el mango */
function cortCentro(F, S) { const E = K.edt(F, K.inv(F, S)), b = bbox(F, S); let m = -1e9, q = [0, 0, 0]; for (let i = 0; i < E.length; i += 3) if (S[i]) { const d = Math.sqrt(E[i]) / F.res, x = (i % F.w + 0.5 - F.w / 2) / F.res, y = (Math.floor(i / F.w) + 0.5 - F.h / 2) / F.res, v = Math.min(d, 16) - 0.35 * Math.hypot(x - b.cx, y - b.cy); if (v > m) { m = v; q = [x, y, d]; } } return q; }
/* sello: placa con el dibujo hacia arriba (en espejo) y, por debajo, el sitio del mango */
function cortSello(F, S, D, p, av, o = {}) {
  const tir = p.tirador && p.tirador !== 'no', pr = +p.pRosca || 4.5, e = tir ? Math.max(+p.gSello || 4, pr + 1.2) : +p.gSello || 4, r = +p.relieve, Z = erode(F, S, 0.4); let M = and(D, Z); if (p.inverS) { const N = sub(Z, dilate(F, D, 0.1)); M = cortLimpia(F, K.open(F, N, 0.2)); } if (p.bordeS) M = or(M, ring(F, Z, 1.2)); const l = [regCuerpo(F, S, e, p.bordeS || p.inverS || p.perfilS === 'cupula' ? 0 : 0.4)];
  if (p.perfilS === 'cupula') { const E = K.edt(F, K.inv(F, S)); let mx = 0; for (let i = 0; i < E.length; i++) if (E[i] > mx) mx = E[i]; mx = Math.sqrt(mx); const n = 8, h = Math.min(r, 3); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, d = (1 - Math.sqrt(1 - t * t)) * mx, q = new Uint8Array(S.length); for (let k = 0; k < q.length; k++) q[k] = S[k] && Math.sqrt(E[k]) > d ? 1 : 0; l.push(K.maskSolid(F, q, e - 0.01 + h * i / n, e + h * (i + 1) / n)); const m2 = and(q, M); if (K.count(m2)) l.push(K.maskSolid(F, m2, e, e + h * (i + 1) / n + 1)); } } else l.push(...cortLineas(F, M, e - 0.01, e + r, p.perfilS));
  let s = K.union(l.filter(Boolean)), c = null; if (tir || o.centro) { c = p.mangoX || p.mangoY ? [+p.mangoX || 0, -(+p.mangoY || 0), 99] : cortCentro(F, S); const rr = Math.min((+p.dRosca || 12) / 2, (+p.dMango || 18) / 2 - 1); if (tir && c[2] < rr + 1) { av.push('El sello es muy estrecho para el mango: baja el Ø del encaje o súbelo de tamaño.'); } else if (tir) { s = K.subtract(s, cortHembra(p, c[0], c[1])); const Zs = p.mangoX || p.mangoY || o.centro ? [] : components(F, S, 20); if (Zs.length > 1) { let n = 0; for (const z of Zs) { if (z[Math.floor((c[1] + F.h / 2 / F.res) * F.res) * F.w + Math.floor((c[0] + F.w / 2 / F.res) * F.res)]) { n++; continue; } const q = cortCentro(F, z); if (q[2] >= rr + 1) { s = K.subtract(s, cortHembra(p, q[0], q[1])); n++; } } if (n > 1) av.push(`El sello sale en ${n} trozos: imprime un mango para cada uno.`); } } } s.c = c; s.e = e; return s;
}
/* ---- colocar las piezas: en fila para verlas; cada una apoyada en la cama ---- */
function cortSaco() { const q = { l: [], ref: [], av: [], x: 0, pon(nombre, s, color, o = {}) { const m = Array.isArray(s.pos) ? s : K.solidMesh(s), P = m.pos; let a = 1e9, b = -1e9, c = 1e9, d = -1e9, z = 1e9; for (let i = 0; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); c = Math.min(c, P[i + 1]); d = Math.max(d, P[i + 1]); z = Math.min(z, P[i + 2]); } const e = { m, color, nombre, w: b - a, h: d - c, cx: (a + b) / 2, cy: (c + d) / 2, z, o }; (o.ref ? q.ref : q.l).push(e); return e; } }; return q; }
function cortSale(q, note, o = {}) {
  /* vista: filas de como mucho «cols» piezas */
  const T = [...q.l, ...q.ref], cols = o.cols || Math.max(1, Math.ceil(Math.sqrt(T.length * 1.6))), objs = []; let y = 0; const ref = [];
  for (let i = 0; i < T.length; i += cols) { const f = T.slice(i, i + cols), W = f.reduce((s, e) => s + e.w, 0) + 9 * (f.length - 1), H = Math.max(...f.map(e => e.h)); let x = -W / 2; for (const e of f) { const t = [x + e.w / 2 - e.cx, y - H / 2 - e.cy, -e.z]; x += e.w + 9; if (e.o.ref) { K.translateMesh(e.m, ...t); ref.push({ name: e.nombre, color: e.color, mesh: e.m }); } else objs.push([e, t]); } y -= H + 9; }
  const g = [{ nombre: o.placa || 'Cortadores', colores: false, objs: objs.map(([e, t]) => mesaObj(e.nombre, [{ ...LM(e.nombre, e.m, e.color), de: e.o.de || e.nombre.replace(/ \d+$/, '') }], [MESA_RECTO, t])) }], sal = mesaSalida(g, note + (q.av.length ? ' ' + [...new Set(q.av)].join(' ') : '')); if (ref.length) sal.ref = ref; sal.tumbado = true; return sal;
}
const CORT_NOTA = ' Filamento apto para alimentos (PLA o PETG) y boquilla limpia. Lávalo a mano, con agua templada.';
/* la galleta que sale, solo para verla */
function cortGalleta(F, S, D, p, o = {}) { const e = o.e || 5; let s = regCuerpo(F, S, e, 1.2); if (o.agu && K.count(o.agu)) s = K.subtract(s, K.maskSolid(F, o.agu, -1, e + 1)); if (D && K.count(D)) s = K.subtract(s, K.maskSolid(F, and(dilate(F, D, 0.1), erode(F, S, 0.8)), e - 1.2, e + 1)); return s; }
const CORT_MASA = '#DDAE70';
function cortHueco(F, P, p) { if (!p.hueco || p.hueco === 'no') return null; const b = bbox(F, P.S), h = Math.min(b.bw, b.bh) * p.tamHueco / 100; return and(F.shape(p.hueco, b.cx, b.cy + (+p.posHueco || 0), h, h), erode(F, P.S, 2)); }
const cortExtra = p => [+p.pared + +p.pestana + 2 + (p.asa && p.asa !== 'no' ? (+p.asaL || 18) * 1.1 : 0), +p.pared + +p.pestana + 2 + (p.asa && p.asa !== 'no' && +p.asaG ? (+p.asaL || 18) * 1.1 : 0) + (String(p.placa || '').trim() ? (+p.placaH || 7) + 5 : 0)];
/* cortador, con sello, mango, pareja en espejo o repetido en cuadrícula */
function gCort(p) {
  mesaCSG(); const q = cortSaco(), [ex, ey] = cortExtra(p), tp = String(p.placa || '').trim(), P = cortPerfil(p, { extra: tp ? Math.max(ex, (measure([tp], font(p.fuente || 'fredoka')).w * (+p.placaH || 7) * 1.5 - cortAncho(p)[0]) / 2 + 6) : ex, extraY: ey }), F = P.F, H = cortHueco(F, P, p), notas = [];
  /* la masa se ve del revés de como se ve el filo: el cortador va en espejo para que la galleta salga como el dibujo */
  const lados = p.pareja ? [false, true] : [!!p.espejo], D0 = H ? sub(P.D, dilate(F, H, 1.5)) : P.D; lados.forEach((v, i) => { const m = x => x && (v ? x : cortEsp(F, x)), id = lados.length > 1 ? ' ' + (i + 1) : '', S = m(P.S), D = m(D0), h = m(H);
    let c = cortCuerpo(F, S, D, p, q.av, { hueco: h }); const nc = Math.max(1, +p.cols || 1), nf = Math.max(1, +p.filas || 1); if (nc * nf > 1) c = cortRepite(F, S, c, p, nc, nf); q.pon('Cortador' + id, c, C.rosa);
    if (p.sello) { if (p.dentro === 'marca' || +p.barras) q.av.push('Con líneas o barras por dentro, el sello no entra en el cortador: corta primero y estampa después, fuera.'); const St = erode(F, p.adentro ? erode(F, S, +p.pared) : S, (+p.holgS || 0.8) + (p.simetrica ? Math.min(+p.pestana, 3) : 0)), s = cortSello(F, h ? sub(St, dilate(F, h, +p.pared + 0.6)) : St, D, p, q.av); q.pon('Sello' + id, s, C.lila); if (p.tirador && p.tirador !== 'no') q.pon('Mango' + id, cortMango(p), C.lila); } });
  if (p.verG) { const m = x => x && (lados[0] ? cortEsp(F, x) : x); q.pon('Galleta', cortGalleta(F, m(P.S), p.sello || p.dentro === 'marca' ? m(D0) : null, p, { agu: or(F.blank(), m(H), p.dentro === 'corta' ? cortLimpia(F, and(close(F, m(D0), 0.6), erode(F, m(P.S), 2.5)), 6) : null) }), CORT_MASA, { ref: true }); }
  const b = bbox(F, P.S); return cortSale(q, `La galleta mide ${amoMm(Math.round(b.bw))} × ${amoMm(Math.round(b.bh))} mm. Se imprime con la base en la cama y el filo hacia arriba, sin soportes.` + (p.sello ? ` El sello entra dentro del cortador con ${amoMm(+p.holgS || 0.8)} mm de holgura.` : '') + (p.sello && p.tirador === 'rosca' ? ' El mango se enrosca por detrás.' : p.sello && p.tirador === 'pega' ? ' El mango se pega por detrás.' : '') + CORT_NOTA, { cols: 3 });
}
/* el mismo cortador repetido: las bases se tocan o se unen con tiras */
function cortRepite(F, S, c, p, nc, nf) { const b = bbox(F, S), k = K.keep, dx = b.bw + 2 * +p.pared + (+p.sepX || 0), dy = b.bh + 2 * +p.pared + (+p.sepX || 0), l = [], hb = +p.hBase || 2, pos = []; for (let j = 0; j < nf; j++) for (let i = 0; i < nc; i++) pos.push([(i - (nc - 1) / 2) * dx, (j - (nf - 1) / 2) * dy, p.intercala && (i + j) % 2]); const c0 = k(c.translate([-b.cx, b.cy, 0])), s0 = k(K.maskSolid(F, S, -1, +p.alto + 1).translate([-b.cx, b.cy, 0])), pone = (s, [x, y, g]) => k((g ? k(s.rotate([0, 0, 180])) : s).translate([x, y, 0]));
  const tiras = []; for (let j = 0; j < nf; j++) if (nc > 1) tiras.push(mBox(-(nc - 1) / 2 * dx, (j - (nf - 1) / 2) * dy - 3, 0, (nc - 1) / 2 * dx, (j - (nf - 1) / 2) * dy + 3, hb)); for (let i = 0; i < nc; i++) if (nf > 1) tiras.push(mBox((i - (nc - 1) / 2) * dx - 3, -(nf - 1) / 2 * dy, 0, (i - (nc - 1) / 2) * dx + 3, (nf - 1) / 2 * dy, hb)); for (const q of pos) l.push(pone(c0, q)); const hue = K.union(pos.map(q => pone(s0, q))); if ((+p.sepX || 0) < 0) return K.union([...l, ...tiras]); return K.union([K.subtract(K.union([...l, ...tiras]), hue), ...(p.dentro !== 'no' || +p.barras || p.hueco && p.hueco !== 'no' || p.simetrica ? pos.map((q, i) => K.intersect(l[i], pone(s0, q))) : [])]); }
/* sello suelto con la forma del dibujo */
function gCortSello(p) {
  mesaCSG(); const q = cortSaco(), P = cortPerfil(p, { extra: 3 }), F = P.F, S = cortEsp(F, P.S), D = cortEsp(F, P.D); q.pon('Sello', cortSello(F, S, D, p, q.av), C.lila); if (p.tirador !== 'no') q.pon('Mango', cortMango(p), C.rosa); if (p.verG) q.pon('Galleta', cortGalleta(F, dilate(F, P.S, 2), P.D, p), CORT_MASA, { ref: true });
  return cortSale(q, 'El dibujo va en espejo para que en la masa salga al derecho. Se imprime sin soportes.' + (p.tirador === 'rosca' ? ' El mango se enrosca por detrás.' : p.tirador === 'pega' ? ' El mango se pega por detrás.' : '') + CORT_NOTA, { placa: 'Sellos', cols: 3 });
}
/* varios cortadores a la vez: un tema, el mismo en varios tamaños o los dibujos sueltos de una imagen */
function gCortJuego(p) {
  mesaCSG(); const q = cortSaco(), ex = cortExtra(p)[0], L = []; if (p.juego === 'tallas') { const n = +p.nTallas; for (let i = 0; i < n; i++) L.push([(CORT_DIB[p.dib] || [''])[0] + ' de ' + amoMm(p.tam + i * p.pasoT), cortPerfil({ ...p, modo: 'dibujo', tam: p.tam + i * p.pasoT }, { extra: ex })]); }
  else if (p.juego === 'imagen') { const P = cortPerfil({ ...p, modo: 'imagen', tam: p.anchoImg }, { extra: ex, suelto: true }), cs = components(P.F, P.S, Math.round(25 * P.F.res ** 2)); if (!cs.length) throw new Error('No se ve ningún dibujo en la imagen: mueve el umbral.'); if (cs.length > 12) q.av.push('La imagen tiene más de 12 dibujos sueltos: salen los 12 primeros.'); cs.slice(0, 12).forEach((c, i) => { const b = bbox(P.F, c), G = frame(b.bw + 2 * ex, b.bh + 2 * ex, { margin: 2, res: P.F.res }), co = m => { const o = G.blank(), i0 = Math.round(b.cx * P.F.res + P.F.w / 2 - G.w / 2), j0 = Math.round(b.cy * P.F.res + P.F.h / 2 - G.h / 2); for (let j = 1; j < G.h - 1; j++) for (let k = 1; k < G.w - 1; k++) { const x = k + i0, y = j + j0; if (x >= 0 && y >= 0 && x < P.F.w && y < P.F.h && m[y * P.F.w + x]) o[j * G.w + k] = 1; } return o; }; L.push(['Dibujo ' + (i + 1), { F: G, S: co(c), D: co(and(P.D, c)) }]); }); }
  else for (const k of (CORT_TEMA[p.tema] || CORT_TEMA.navidad)[1]) L.push([CORT_DIB[k][0], cortPerfil({ ...p, modo: 'dibujo', dib: k }, { extra: ex })]);
  for (const [n, P] of L) { const F = P.F, S = cortEsp(F, P.S), D = cortEsp(F, P.D); q.pon(n, cortCuerpo(F, S, D, p, q.av), C.rosa, { de: 'Cortador' }); if (p.sello) q.pon(n + ': sello', cortSello(F, erode(F, S, +p.holgS || 0.8), D, p, q.av), C.lila, { de: 'Sello' }); } if (p.sello && p.tirador !== 'no') q.pon('Mango (sirve para todos)', cortMango(p), C.lila, { de: 'Sello' });
  if (p.sello && (p.dentro === 'marca' || +p.barras)) q.av.push('Con líneas o barras por dentro, los sellos no entran en los cortadores: corta primero y estampa después, fuera.');
  return cortSale(q, `Son ${L.length} cortadores. Se imprimen con la base en la cama y el filo hacia arriba, sin soportes.` + (p.sello && p.tirador === 'rosca' ? ' Un solo mango vale para todos los sellos: se enrosca por detrás.' : '') + CORT_NOTA);
}
/* sándwich: un cortador alto y un prensador que sella los bordes y marca el pan */
function gCortSandwich(p) {
  mesaCSG(); const q = cortSaco(), ex = +p.pared + +p.pestana + 3, P = cortPerfil(p, { extra: ex }), F = P.F, S = cortEsp(F, P.S), D = cortEsp(F, P.D), A = Math.max(3, +p.anchoB), St = erode(F, S, +p.holgS || 0.5); q.pon('Cortador', cortCuerpo(F, S, F.blank(), { ...p, dentro: 'no' }, q.av), C.rosa);
  const tir = p.tirador !== 'no', e = tir ? Math.max(4, (+p.pRosca || 4.5) + 1.2) : 4, h = +p.hondoS, R = ring(F, St, A), l = [K.maskSolid(F, St, 0, e), K.maskSolid(F, R, e - 0.01, e + h)], zp = Math.min(+p.profD, h - 1); if (K.count(erode(F, St, A + 3)) < 40) throw new Error('El borde que sella se come todo el dibujo: baja su ancho o sube el tamaño.');
  if (p.sello && K.count(D)) { const Di = and(D, erode(F, St, A + 1)); if (K.count(Di)) l.push(...cortLineas(F, Di, e - 0.01, e + h - 1, p.perfilS)); } let s = K.union(l); const pts = regOndas(F, erode(F, St, A / 2), 0, +p.pasoD), dx = F.draw(c => { const n = pts.length; pts.forEach(([x, y], i) => { const a = pts[(i + 1) % n], b = pts[(i + n - 1) % n], g = Math.atan2(a[1] - b[1], a[0] - b[0]); c.save(); c.translate(x, y); c.rotate(g); c.beginPath(); if (p.diente === 'punto') c.arc(0, 0, p.tamD / 2, 0, 7); else if (p.diente === 'cor') { c.restore(); c.save(); c.translate(x, y + p.tamD / 2); mesaCorazon(c, +p.tamD); c.restore(); return; } else c.rect(-p.tamD / 2, -A, p.tamD, 2 * A); c.fill(); c.restore(); }); }); s = K.subtract(s, K.maskSolid(F, dx, e + h - zp, e + h + 1)); if (tir) { const c = cortCentro(F, St); s = K.subtract(s, cortHembra(p, c[0], c[1])); } q.pon('Prensador', s, C.lila); if (tir) q.pon('Mango', cortMango(p), C.lila);
  return cortSale(q, `Corta el sándwich, deja el cortador puesto y aprieta con el prensador: el borde de ${amoMm(A)} mm cierra el pan y el centro deja ${amoMm(h)} mm para el relleno. Mejor con pan de molde tierno y poco relleno.` + (tir ? ' El mango ' + (p.tirador === 'pega' ? 'se pega' : 'se enrosca') + ' por detrás.' : '') + ' Se imprime sin soportes.' + CORT_NOTA, { placa: 'Sándwich', cols: 3 });
}
/* cake pop: molde con fondo, émbolo que aplasta y marca, mango que pasa por el fondo y cuna para que cuajen */
function gCortPop(p) {
  mesaCSG(); const q = cortSaco(), w = Math.max(1.2, +p.pared), P = cortPerfil(p, { extra: w + +p.pestana + 3 }), F = P.F, S = cortEsp(F, P.S), D = cortEsp(F, P.D), H = +p.alto, ft = 2.4, rr = Math.min((+p.dRosca || 12) / 2, (+p.dMango || 18) / 2 - 1), rc = rr + 1.4, St = erode(F, S, +p.holgS || 0.5), c = cortCentro(F, St); if (c[2] < rc + 1) throw new Error('El dibujo es muy estrecho para el mango: súbelo de tamaño, elige otro más redondo o baja el Ø del encaje.');
  const ag = F.disk(c[0], c[1], rc + 0.4), b = bbox(F, S); let m = K.union([K.maskSolid(F, sub(dilate(F, S, w), ag), 0, ft), ...cortPared(F, S, p, 0, H, w), regCuerpo(F, sub(dilate(F, S, w + +p.pestana), ag), ft, 0.8)]);
  const gr = +p.grosorPop, e = Math.max(4, (+p.pRosca || 4.5) + 1.2), dp = (+p.dPalo || 4) + 0.5; if (p.palo) { const ab = extreme(F, S, 'bottom', b.cx - 1, b.cx + 1), zc = H - gr / 2; m = K.subtract(m, mBox(b.cx - dp / 2, -(ab[1] + w + +p.pestana + 2), zc - dp / 2, b.cx + dp / 2, -(ab[1] - 4), H + 1)); } q.pon('Molde', m, C.rosa);
  q.pon('Émbolo', (() => { const l = [regCuerpo(F, St, e, 0.4)], Z = and(D, erode(F, St, 1)); if (p.sello && K.count(Z)) l.push(...cortLineas(F, Z, e - 0.01, e + +p.relieve, p.perfilS)); return K.subtract(K.union(l), cortHembra(p, c[0], c[1])); })(), C.lila); q.pon('Mango', cortMango(p, H - e + 4), C.lila);
  if (p.cuna) { /* canal con la forma de la cabeza: los cake pops se apoyan boca abajo, con el palo hacia arriba */
    const n = 60, X = [], mg = 4; for (let i = 0; i <= n; i++) { const x = b.x0 + b.bw * i / n, k = Math.max(1, Math.min(F.w - 2, Math.round(x * F.res + F.w / 2))); let y = null; for (let j = 0; j < F.h; j++) if (S[j * F.w + k]) { y = (j - F.h / 2) / F.res; break; } if (y != null) X.push([x, y - b.y0]); } const pf = b.bh * 0.45, hc = pf + 4, pts = [[b.x0 - mg, 0], [b.x1 + mg, 0], [b.x1 + mg, hc], [b.x1 + 0.8, hc]]; for (const [x, d] of X.slice().reverse()) if (d < pf) pts.push([x, 4 + d]); pts.push([b.x0 - 0.8, hc], [b.x0 - mg, hc]); q.pon('Cuna', K.keep(mPrisma(pts.map(([x, y]) => [x, y]), 0, +p.largoC).rotate([90, 0, 0])), C.celeste); }
  return cortSale(q, `Mete el émbolo en el molde, pasa el mango por el agujero del fondo y ${p.tirador === 'pega' ? 'pégalo' : 'enróscalo'}. Llena el molde con ${amoMm(gr)} mm de masa de cake pop, aprieta contra la mesa${p.palo ? ', mete el palo por la ranura' : ''} y empuja el mango para sacarlo.` + (p.cuna ? ' En la cuna cuajan boca abajo, con el palo hacia arriba.' : '') + ' Se imprime sin soportes.' + CORT_NOTA, { placa: 'Cake pops', cols: 4 });
}
/* plantilla para espolvorear o aerografiar: una hoja con el dibujo recortado, una vez o repetido */
function gCortPlantilla(p) {
  const una = p.reparto === 'una', P = cortPerfil(p, { extra: 3, suelto: true }), A = P.F, n = una ? [1, 1] : [+p.cols, +p.filas], b = bbox(A, P.S), sp = +p.sepP, mg = +p.margenH, Rg = Math.hypot(b.bw, b.bh) / 2 * 0.9, azar = p.reparto === 'azar', paso = azar ? [Rg * 2.5 + sp, Rg * 2.5 + sp] : [b.bw + sp, b.bh + sp], redonda = p.hoja === 'redonda', W0 = n[0] * paso[0] - sp + 2 * mg + (p.reparto === 'alterna' && n[1] > 1 ? paso[0] / 2 : 0), H0 = n[1] * paso[1] - sp + 2 * mg, lejos = () => { let r = 0; for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) if (P.S[j * A.w + i]) r = Math.max(r, Math.hypot((i - A.w / 2) / A.res - b.cx, (j - A.h / 2) / A.res - b.cy)); return 2 * (r + mg); }, dR = redonda ? (una ? lejos() : Math.hypot(W0 - 2 * mg, H0 - 2 * mg) + 2 * mg) : 0, W = dR || W0, H = dR || H0, F = frame(W, H + (p.lengua ? 14 : 0), { margin: 2, res: 9, maxPx: 1500 }), y0 = p.lengua ? 7 : 0;
  let corte = p.que === 'lineas' ? P.D : p.que === 'silueta' || !K.count(P.D) ? P.S : sub(P.S, dilate(A, P.D, 0.1)); if (!K.count(corte)) throw new Error('Este diseño no tiene líneas por dentro: elige recortar la silueta.'); { const T = K.inv(A, corte), cs = components(A, T, 3); if (cs.length > 1) corte = K.inv(A, p.islas ? cortPuentes(A, T, +p.puente || 1.4) : cs.sort((a, c) => K.count(c) - K.count(a))[0]); } const L = [], az = K.rng(+p.semilla || 1); if (azar) { const R = Rg + sp / 2; for (let v = 0; v < 20000 && L.length < n[0] * n[1]; v++) { const x = (az() - 0.5) * (W - 2 * mg - 2 * Rg), y = (az() - 0.5) * (H - 2 * mg - 2 * Rg); if (!(redonda && Math.hypot(x, y) > W / 2 - mg - Rg) && L.every(q => Math.hypot(q[0] - x, q[1] - y) > 2 * R)) L.push([x, y, az() * 2 * Math.PI]); } } else for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) L.push([(i - (n[0] - 1) / 2) * paso[0] + (p.reparto === 'alterna' && n[1] > 1 ? (j % 2 ? 1 : -1) * paso[0] / 4 : 0), (j - (n[1] - 1) / 2) * paso[1], 0]);
  const hoja0 = redonda ? F.disk(0, y0, W / 2) : F.rectC(0, y0, W, H, 5); let hoja = hoja0; if (p.lengua) { const t = bbox(F, hoja0).y0; hoja = sub(or(hoja, F.rectC(0, t - 3, 30, 22, 6)), F.disk(0, t - 7, 2.6)); } let M = F.blank(); for (const [x, y, g] of L) M = or(M, cortPega(F, A, corte, x - b.cx, y0 + y - b.cy, g, b)); M = and(M, erode(F, hoja0, 2)); const T2 = sub(hoja, M), e = +p.gHoja, l = [L2('Plantilla', T2, 0, e, C.celeste)]; if (p.marco) l.push(L2('Plantilla: marco', and(ring(F, hoja, 2.4), T2), e, e + 1.6, C.celeste)); return { F, layers: l, note: `La hoja mide ${amoMm(Math.round(W))} × ${amoMm(Math.round(H))} mm y lleva ${L.length} ${L.length === 1 ? 'dibujo' : 'dibujos'}. Ponla sobre la galleta y pasa por encima azúcar glas, cacao, aerógrafo o glasa.` + (L.length < n[0] * n[1] ? ' No caben todos al azar: sube el margen o baja el tamaño.' : '') + CORT_NOTA };
}
const L2 = (n, m, a, b, c) => ({ name: n, mask: m, z0: a, z1: b, color: c });
/* copia una máscara de otro marco, movida y girada alrededor de su centro */
function cortPega(F, A, m, x, y, g, b, esp) { const o = F.blank(), C0 = Math.cos(g), N = Math.sin(g), R = Math.hypot(b.bw, b.bh) / 2 + 1, px = x + b.cx, py = y + b.cy, lim = (v, n) => Math.max(1, Math.min(n - 1, Math.round(v))), x0 = lim((px - R) * F.res + F.w / 2, F.w), x1 = lim((px + R) * F.res + F.w / 2, F.w), y0 = lim((py - R) * F.res + F.h / 2, F.h), y1 = lim((py + R) * F.res + F.h / 2, F.h); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const u = (i + 0.5 - F.w / 2) / F.res - px, v = (j + 0.5 - F.h / 2) / F.res - py, s = (u * C0 + v * N) * (esp ? -1 : 1) + b.cx, t = v * C0 - u * N + b.cy, k = Math.floor(s * A.res + A.w / 2), l = Math.floor(t * A.res + A.h / 2); if (k >= 0 && l >= 0 && k < A.w && l < A.h && m[l * A.w + k]) o[j * F.w + i] = 1; } return o; }
/* galleta de práctica, para ensayar con glasa */
function gCortPractica(p) {
  mesaCSG(); const q = cortSaco(), P = cortPerfil(p, { extra: 3 }), F = P.F, e = +p.gGalleta; let s = regCuerpo(F, P.S, e, Math.min(1.2, e * 0.4)); const D = and(p.filo2 ? or(P.D, ring(F, erode(F, P.S, 2), 0.9)) : P.D, erode(F, P.S, 1)); if (p.agujero) { const a = extreme(F, erode(F, P.S, 3.4), 'top', -3, 3); s = K.subtract(s, K.maskSolid(F, F.disk(a[0], a[1], 1.8), -1, e + 1)); }
  if (K.count(D)) s = p.lineasG === 'alto' ? K.union([s, K.maskSolid(F, D, e - 0.1, e + 0.6)]) : K.subtract(s, K.maskSolid(F, D, e - 0.8, e + 1)); const n = Math.max(1, +p.copias || 1); for (let i = 0; i < n; i++) q.pon('Galleta' + (n > 1 ? ' ' + (i + 1) : ''), i ? mesaCopia(K.solidMesh(s)) : s, CORT_MASA); return cortSale(q, 'Practica con glasa encima, lávala y repite. Se imprime tumbada y sin soportes.', { placa: 'Galletas' });
}
/* topper con un dibujo o una imagen: fondo, dibujo y líneas, cada uno en su color */
function gTopperDib(p) {
  const P = cortPerfil(p, { extra: 3, suelto: true }), A = P.F, b = bbox(A, P.S), ct = +p.contornoT, tx = String(p.nombreT || '').trim(), f = font(p.fuente || 'fredoka'), h = +p.altoT, m = tx ? measure([tx], f) : null, z = tx ? h / (m.bot - m.top) : 1, wT = tx ? m.w * z : 0, W = Math.max(b.bw, wT) + 2 * ct, hT = tx ? h * 0.8 : 0, lp = +p.largoP, H = b.bh + hT + 2 * ct + lp, F = frame(W, H, { margin: 2, res: 9, maxPx: 1500 });
  const y0 = -H / 2 + ct, cy = y0 + b.bh / 2, S = cortPega(F, A, P.S, -b.cx, cy - b.cy, 0, b), D0 = K.count(P.D) ? cortPega(F, A, P.D, -b.cx, cy - b.cy, 0, b) : F.blank(), T = tx ? F.text([tx], f, z, 0, y0 + b.bh + hT - h / 2) : F.blank(), TB = tx ? dilate(F, T, Math.min(ct, 1.6)) : F.blank();
  let base = close(F, dilate(F, or(S, T), ct), 3); { const cs = components(F, base, 20); if (cs.length > 1) base = or(base, cortPuentes(F, base, 5)); } base = fillHoles(F, base);
  const bb = bbox(F, base), an = +p.anchoP, xs = p.palosT === '2' ? [-bb.bw * 0.22, bb.bw * 0.22] : [0], palos = xs.map(x => { const e = extreme(F, base, 'bottom', bb.cx + x - an / 2, bb.cx + x + an / 2), y = e[1]; return F.draw(c => { const a = bb.cx + x - an / 2, d = a + an, y1 = y + lp; c.beginPath(); c.moveTo(a, y - Math.min(12, bb.bh / 3)); c.lineTo(d, y - Math.min(12, bb.bh / 3)); c.lineTo(d, y1 - an); c.lineTo(bb.cx + x + 0.6, y1); c.lineTo(bb.cx + x - 0.6, y1); c.lineTo(a, y1 - an); c.fill(); }); });
  const g = +p.grosorT, c = +p.capaT, todo = or(base, ...palos), l = [L2('Topper: fondo', todo, 0, g, C.blanco || '#FFFFFF')], S1 = sub(S, TB), Dt = and(D0, S1); if (p.relleno) { l.push(L2('Topper: dibujo', S1, g, g + c, CORT_MASA)); if (K.count(Dt)) l.push(L2('Topper: líneas', Dt, g + c, g + 2 * c, '#7A4A2A')); } else if (K.count(Dt)) l.push(L2('Topper: líneas', or(Dt, and(ring(F, S, 1.2), S1)), g, g + c, '#7A4A2A')); if (tx) l.push(L2('Topper: nombre', T, g, g + c * (p.relleno ? 2 : 1), C.rosa || '#F06292'));
  return { F, layers: l, note: `El topper mide ${amoMm(Math.round(bb.bw))} × ${amoMm(Math.round(bb.bh))} mm, más ${amoMm(lp)} mm de ${xs.length > 1 ? 'palitos' : 'palito'}. Se imprime tumbado, con un cambio de color por capa, y se clava en la tarta. Forra el palito con film o una pajita para que el plástico no toque la tarta.` };
}
/* ideas de mensajes: cada regalo dice qué campos rellena (| separa los campos). Al elegir una, el selector vuelve a su sitio y el texto se puede retocar */
const IDEAS = {
  'reg-anillo': [['dentro'], '¿Te casas\nconmigo?', 'Cásate\nconmigo', 'Di que sí', 'Para siempre\nempieza hoy', 'Contigo,\nhasta el final', 'Eres\nmi casa', 'Nirekin\nezkonduko\nzara?', 'Maite\nzaitut'],
  'reg-caja-llavero': [['dentro'], 'Siempre', 'Di que sí', 'Tú y yo', 'Para ti', 'Por fin', 'Te elijo\na ti', 'Betiko', 'Zuretzat'],
  'reg-tarjetero': [['dentro'], 'Date un\ncapricho', 'Gástalo\nen ti', 'Para lo que\nmás te guste', 'Un café\ny me cuentas', 'Sin excusas:\npara ti', 'Gracias\npor todo', 'Feliz\ncumpleaños', 'Zorionak!'],
  'reg-caja-corazon': [['dentro'], 'Con todo\nmi amor', 'Te quiero\nun montón', 'Mi sitio\neres tú', 'Aquí cabe\nlo nuestro', 'Gracias\npor tanto', 'Para cuando\nme eches\nde menos', 'Eres lo mejor\ndel día', 'Maite\nzaitut'],
  'reg-bombones': [['dentro'], 'Uno por\ncada beso', 'El último\nes mío', 'Comparte,\n¿eh?', 'Para mi\nbombón', 'Endulza\nel día', 'Goxo-goxo'],
  'reg-cerillas': [['tapa', 'dentro'], 'Una cosita\npara ti|Te\nquiero', 'Frágil:\ncontiene|mimos', 'Abrir en caso\nde morros|Perdón', 'Ábreme\ndespacio|Hola,\nguapa', 'Aquí hay\nchispa|Tú\ny yo', 'Zuretzat|Maite\nzaitut'],
  'reg-libro': [['tapa', 'dentro'], 'Nuestra\nhistoria|Continuará…', 'Capítulo\nuno|Y entonces\nllegaste tú', 'Manual para\nquererte|Página 1:\nabrazos,\nmuchos', 'El cuento\nde los dos|Érase una vez\ntú y yo', 'Lo mejor\nestá dentro|¿Lo ves?\nEres tú', 'Gure\nistorioa|Maite\nzaitut'],
  'reg-corazon-abre': [['dentro'], 'Te quiero', 'Sorpresa', 'Di que sí', 'Eres tú', 'Vamos a ser\nuno más', 'Nos vamos\nde viaje', 'Maite\nzaitut'],
  'reg-caja-lazo': [['etiqueta'], 'Para\nti', 'Feliz\ncumple', 'Con\namor', 'Porque\nsí', 'Gracias', 'Ábreme', 'Zorionak'],
  'reg-mas': [['dentro', 'abajo'], 'Te quiero\nmás|Fin.\nHe ganado.', 'No, yo\nmás|Y punto\npelota.', '¿Quién quiere\nmás?|Yo.\nDe nada.', 'Te quiero\nun montón|Y no admito\ndiscusión.', 'Hoy te quiero\nmás|Que ayer.\nMañana, ya\nveremos.', 'Nik zu\ngehiago|Eta kito.'],
  'reg-pase': [['titulo', 'pequeno'], 'Pase\npicante|Válido esta noche', 'Vale por\nun masaje|Sin prisa', 'Noche\na solas|Reserva confirmada', 'Cita\nsorpresa|Tú solo ponte guapo', 'Aquí\nmando yo|Solo por hoy', 'Todo\nincluido|Para dos personas'],
  'reg-clase': [['mensaje'], '¡Molas!', 'Eres genial', 'Me caes bien', 'Gracias por jugar conmigo', '¡Choca esos cinco!', 'El mejor equipo', 'Feliz verano', 'Lagun ona zara'],
  'reg-abrazo': [['titulo', 'nombre', 'mensaje'], 'Un abracito|abrazo|para cuando\nyo no esté', 'Un besito|beso|para antes\nde dormir', 'Un achuchón|ánimo|para los días\nregulares', 'Suerte|tú puedes|para tu\ngran día', 'Un mimo|mimo|gástalo\ncuando quieras', 'Besarkada bat|muxu|zuretzat,\nbeti'],
  'reg-cartel': [['texto'], 'CUIDADO\nTE\nQUIERO', 'ATENCIÓN\nZONA DE\nMIMOS', 'CERRADO\nPOR\nSIESTA', 'AVISO\nHOY NO\nCOCINO', 'PELIGRO\nRECIÉN\nLEVANTADA', 'KONTUZ\nMAITE\nZAITUT'],
  'reg-fecha': [['frase'], 'El día que te conocí', 'Nuestro primer beso', 'El día del sí', 'Donde empezó todo', 'Nuestra fecha', 'Cuando llegaste tú', 'Gure eguna'],
  'reg-clic-caramelo': [['nombre'], 'Dame un abrazo', 'Pide un beso', 'Aprieta aquí', 'Un mimo', 'Llámame', 'Muxu bat'],
  'rec-bocadillo': [['texto'], '¿Has\ncomido\nalgo?', 'Avisa\ncuando\nllegues', 'Cinco\nminutitos\nmás', '¿Qué\ncenamos?', 'Ya voy,\nya voy', 'Te lo\ndije', '¿Dónde están\nmis llaves?'],
  'rec-trazo': [['texto'], 'Mejor\njuntos', 'Tú y yo', 'Mi hogar', 'Siempre', 'Qué suerte\nla mía', 'Elkarrekin'],
  'rec-torre': [['texto'], 'TÚ,\nYO Y\nEL PERRO', 'TÚ,\nYO Y\nEL GATO', 'SOFÁ,\nMANTA\nY PELI', 'MI\nPERSONA\nFAVORITA', 'JUNTOS\nES\nMEJOR', 'ZU\nETA\nNI'],
  'rec-neon': [['texto'], 'hola guapa', 'hola guapo', 'aquí se baila', 'qué suerte', 'tú y yo', 'buenas noches', 'kaixo polita'],
  'rec-corazon-lleno': [['texto'], 'risas café\nviajes y siestas\nabrazos\npelis\nsofá', 'playa sol\nmonte y mochila\nrutas\nmapas\ntú', 'cenas vino\nmúsica y baile\nbesos\nluna\nsí', 'paseos perro\ndomingos lentos\ntostadas\nmanta\ncasa'],
  'rec-cine': [['texto'], 'HOY EN CARTEL\nLEO Y MIA\nLA PELÍCULA', 'NOCHE DE CINE\nTÚ PONES EL SOFÁ\nYO LAS PALOMITAS', 'GRAN ESTRENO\nNUESTRA CASA', 'SESIÓN DOBLE\nCENA Y PELI'],
  'rec-definicion': [['clase', 'texto'], '(nombre propio)|mi persona favorita\nvéase también: casa', '(f.)|la que siempre tiene razón\nsinónimo: mi suerte', '(m.)|el que se duerme en las pelis\nsinónimo: mi suerte', '(n. pr.)|persona que arregla días malos\nno tiene repuesto'],
  'rec-chat': [['texto'], '¿Llegas?\nEn 5 min\nTe espero\nTe quiero', '¿Cenamos?\nVale\n¿Pizza?\nSiempre', 'Mira la luna\nLa veo\nQué bonita\nTú más', 'Buenas noches\nDescansa\nCuelga tú\nNo, tú'],
  'rec-capitulo': [['texto', 'texto2'], 'Érase una vez\ntú y yo…|Y todo\nempezó', 'Aquel día\nllovía|Y no nos\nimportó', 'Nadie nos\navisó|de que sería\npara siempre', 'Primero fue\nun café|Luego fue\ntodo'],
  'rec-pomo': [['texto'], 'No molestar:\nestamos\nocupados\nqueriéndonos', 'Silencio:\nsiesta\nen curso', 'Pasa solo\nsi traes\ncafé', 'Aquí se\nduerme\nhasta tarde', 'Vuelva\nusted\nmañana'],
  'rec-marco-instantanea': [['texto'], 'el mejor día', 'nosotros', 'aquel verano', 'para siempre', 'qué guapos', 'gure eguna'],
  'rec-tarjeta-romantica': [['titulo', 'texto'], 'Sé mía|Tú y yo', 'Te quiero|Hoy y siempre', 'Gracias|Por estar ahí', 'Feliz día|Mi amor', 'Me gustas|Mucho', 'Maite zaitut|Zu eta ni'],
  'rec-tarjeta-ceras': [['titulo', 'texto'], 'Siempre|Tú y yo', 'Para ti|Con todo mi amor', 'Qué suerte|La de tenerte', 'Te quiero|Un montón', 'Felicidades|Mi vida', 'Zorionak|Maitia'],
  'rec-tarjeta-carta': [['texto'], 'Contigo todo\nes más fácil.', 'Gracias por quedarte\nlos días buenos\ny también los otros.', 'Si volviera a empezar,\nte buscaría antes.', 'No sé escribir cartas,\npero sé que te quiero.', 'Eres lo primero que pienso\ny lo último que cuento.'],
  'rec-ll-sitio': [['texto'], 'Aquí\nempezó\ntodo', 'Nuestro\nbanco', 'Mi casa\neres tú', 'Vuelve\npronto', 'Gure\ntokia'],
  'rec-ll-chapa': [['texto'], 'Si me pierdo,\nllévame\ncon Mia', 'Conduce\ncon cuidado,\nte espero', 'Vuelve\na casa', 'Propiedad\nde tu amor', 'Contigo\na todas\npartes'],
  'rec-caja-bote': [['texto', 'texto2'], '100 razones|para quererte', 'Notas|para un mal día', 'Planes|para los dos', 'Caramelos|si te portas bien', 'Recuerdos|de este año', 'Ahorros|para el viaje'],
  'rec-junto-palabra': [['palabra'], 'LOVE', 'AMOR', 'TE ♥', 'CASA', 'BETI', '2027'],
  amor: [['linea2'], 'Desde 2019', 'Siempre juntos', 'Nuestra historia', 'Para toda la vida', 'Te quiero', 'Hoy y siempre', 'Feliz aniversario', 'Beti elkarrekin'],
};
const conIdeas = (id, ps) => { const I = IDEAS[id] || (/^amor-/.test(id) ? IDEAS.amor : null); if (!I) return ps; const [ks, ...ms] = I, i = ps.findIndex(q => q.k === ks[0]); if (i < 0 || ks.some(k => !ps.some(q => q.k === k))) return ps;
  const q = sel('ideaM', 'Ideas de mensajes', 'mias', { mias: 'Elige una y retócala…', ...Object.fromEntries(ms.map((m, j) => ['i' + j, m.split('|').map(t => t.replace(/\n/g, ' ')).join(' · ')])) }, { alCambiar: v => { const m = ms[+String(v.ideaM).slice(1)]; v.ideaM = 'mias'; if (!m) return ['ideaM']; m.split('|').forEach((t, j) => { v[ks[j]] = t; }); return [...ks, 'ideaM']; }, ...(ps[i].show ? { show: ps[i].show } : {}) }); return [...ps.slice(0, i), q, ...ps.slice(i)]; };
function M(id, name, desc, params, gen, extra = {}) {
  params = conIdeas(id, params);
  const ip = params.findIndex(q => q.type === 'img' && q.k === 'img');
  if (ip >= 0 && !SIN_COLOR.test(gen.toString())) { const sh = params[ip].show, g0 = gen;
    /* en los modelos que solo usan la silueta no hay opción: la silueta de una imagen en color sale sola */
    if (!SOLO_SILUETA.has(id)) params = [...params.slice(0, ip + 1),
      sel('colorImg', 'Colores de la imagen', 'color', { color: 'Detectar todos los colores', byn: 'Un solo color (umbral)' }, sh ? { show: sh } : {}),
      cnt('nColores', 'Máximo de colores', 8, 2, 12, { show: q => (!sh || sh(q)) && q.colorImg !== 'byn' }), ...params.slice(ip + 1)];
    gen = q => { IMGC.on = q.colorImg !== 'byn'; IMGC.n = q.nColores || 8; IMGC.regs = []; IMGC.cache = new Map();
      try { return colorear(g0(q)); } finally { IMGC.on = false; IMGC.regs = []; IMGC.cache = new Map(); } }; }
  MODELS[id] = { id, name, desc, params, gen, ...extra };
}
const UMB = num('umbral', 'Umbral de imagen', 55, 5, 95, 1, { unit: '%' });
const NOMBRE_BASE = [txt('texto', 'Texto', 'Maria'), fnt(), num('ancho', 'Ancho del texto', 55, 25, 140), num('borde', 'Contorno', 2.5, 1, 6), num('hBase', 'Grosor base', 3, 1.5, 6), num('hTexto', 'Relieve del texto', 1.2, 0.4, 4, 0.2)];
const PLACA = (o = {}) => [
  ...(o.forma ? [] : [shp(o.def || 'circulo', o.formas || ['circulo', 'ovalo', 'ondulado', 'ovalo_ondulado', 'corazon', 'estrella', 'hexagono', 'cuadrado', 'capsula', 'hueso', 'pez', 'loro', 'flor', 'nube'])]),
  num('ancho', 'Ancho', o.ancho || 45, 20, 120), ...(o.cuadrada ? [] : [num('alto', 'Alto', o.alto || 45, 15, 120)]),
  txt('texto', 'Texto', o.texto ?? 'Luna'), ...(o.linea2 !== false ? [txt('texto2', 'Segunda línea', o.texto2 ?? '')] : []), fnt('fuente', 'Fuente', o.fuente || 'fredoka'),
  ...(o.icono ? [txt('icono', 'Icono (emoji)', o.icono)] : []), num('borde', 'Borde en relieve', o.borde ?? 1.6, 0, 4, 0.2), num('hBase', 'Grosor base', 2.6, 1.2, 6, 0.2), num('hRel', 'Relieve', 1, 0.4, 3, 0.2),
  ...HOLE(o.agujero || 'arriba'), ...(o.glaseado ? [chk('glaseado', 'Línea de glaseado', true)] : []),
];
const CHAPA = (iman, o = {}) => [shp(o.forma || 'ondulado', ['circulo', 'ondulado', 'cuadrado', 'corazon', 'flor', 'hexagono', 'octogono', 'estrella', 'casa', 'arbol', 'bola', 'galleta']), sel('adorno', 'Adorno', o.adorno || 'no', { no: 'Sin adorno', lazo: 'Lazo navideño', acebo: 'Acebo' }),
  sel('dChapa', 'Ø de la chapa', 58, { 25: '25 mm', 32: '32 mm', 38: '38 mm', 44: '44 mm', 56: '56 mm', 58: '58 mm' }), num('holgura', 'Holgura', 0.3, 0, 1, 0.1), num('hChapa', 'Grosor de la chapa', 4.5, 2, 9, 0.5), num('pared', 'Pared', 2.4, 1.2, 6, 0.2), num('labio', 'Pestaña que sujeta', 1, 0.4, 2, 0.1), ...(iman ? [] : HOLE())];

// Llaveros
M('ll-nombre', 'Llavero de nombre', 'Nombre con contorno, en dos colores.', [...NOMBRE_BASE, ...HOLE('izq')], p => gNombre(p));
M('ll-3col', 'Llavero de nombre a 3 colores', 'Base, contorno intermedio y letras.', [...NOMBRE_BASE, num('borde2', 'Segundo contorno', 2, 0.8, 5), num('hMedio', 'Grosor contorno', 1, 0.4, 3, 0.2), ...HOLE('izq')], p => gNombre(p, { tres: true }));
M('ll-superpuesto', 'Llavero de nombres superpuestos', 'Dos palabras cruzadas con base común.', [txt('texto', 'Nombre', 'Elisa'), fnt(), txt('texto2', 'Segunda palabra', 'Borges'), fnt('fuente2', 'Fuente 2', 'luckiest'), num('escala2', 'Tamaño 2ª palabra', 0.75, 0.4, 1.2, 0.05, { unit: '×' }), num('ancho', 'Ancho', 55, 30, 140), num('borde', 'Contorno', 2.5, 1, 5), num('hBase', 'Grosor base', 3, 1.5, 6), num('hTexto', 'Relieve', 1.2, 0.4, 3, 0.2), ...HOLE('izq')], p => gSuperpuestos(p));
M('ll-icono', 'Llavero de nombre y logo', 'Nombre con una imagen o logo al lado.', [...NOMBRE_BASE, img('img', 'Logo / icono', 'logo'), UMB, ...HOLE('izq')], p => gNombre(p, { icono: true }));
M('ll-rect', 'Llavero rectangular con nombre', 'Placa con borde y nombre.', PLACA({ def: 'capsula', ancho: 55, alto: 22, texto: 'Elisa', linea2: false, borde: 1.2, agujero: 'izq', formas: ['capsula', 'rect', 'cuadrado', 'ovalo'] }), p => gPlaca(p, { c1: C.marron }));
M('ll-completo', 'Llavero con nombre completo', 'Nombre y apellidos en dos líneas.', PLACA({ def: 'rect', ancho: 60, alto: 28, texto: 'Aline', texto2: 'García López', borde: 1, agujero: 'izq', formas: ['rect', 'capsula', 'cuadrado'] }), p => gPlaca({ ...p, escala2: 0.5 }, { c1: C.rojo }));
M('ll-nfc-dibujo', 'Llavero NFC con dibujo', 'Hueco NFC escondido y tu dibujo o logo en relieve.', [...PLACA({ def: 'cuadrado', ancho: 42, cuadrada: true, texto: 'Hola', linea2: false, borde: 1.2 }), chk('conImagen', 'Con dibujo', true), img('img', 'Dibujo / logo', 'logo'), UMB, num('dNfc', 'Ø etiqueta NFC', 25, 15, 35), num('eNfc', 'Grosor hueco NFC', 1, 0.4, 2, 0.1)], p => gPlaca({ ...p, alto: p.ancho, nfc: true, escala2: 0.4 }, { c1: C.azul }), { note: 'Pausa la impresión al empezar la capa "Tapa" y mete la etiqueta.' });
M('ll-nfc', 'Llavero con hueco NFC', 'Placa con hueco interior para una etiqueta NFC.', [...PLACA({ def: 'cuadrado', ancho: 40, cuadrada: true, texto: '', linea2: false, icono: '📱', borde: 1.2 }), num('dNfc', 'Ø etiqueta NFC', 25, 15, 35), num('eNfc', 'Grosor hueco NFC', 1, 0.4, 2, 0.1)], p => gPlaca({ ...p, alto: p.ancho, nfc: true }, { c1: C.naranja }), { note: 'Pausa la impresión al empezar la capa "Tapa" y mete la etiqueta.' });
M('ll-conejo', 'Llavero conejo con nombre', 'Silueta de conejo con nombre.', PLACA({ forma: true, ancho: 40, alto: 52, texto: 'Leo', linea2: false, borde: 1.2, fuente: 'pacifico' }), p => gPlaca(p, { forma: 'conejo', c1: C.lila }));
M('ll-zanahoria', 'Llavero zanahoria con nombre', 'Zanahoria con el nombre en el cuerpo.', PLACA({ forma: true, ancho: 62, alto: 26, texto: 'Noah', linea2: false, borde: 0, agujero: 'izq', fuente: 'pacifico' }), p => gPlaca(p, { forma: 'zanahoria', c1: C.naranja }));
M('ll-espejo', 'Llavero con espejo y texto', 'Aro para un espejito redondo con texto alrededor.', [num('dEspejo', 'Ø del espejo', 50, 25, 80), num('banda', 'Ancho del aro', 9, 6, 14), num('hEspejo', 'Profundidad', 2.4, 1, 5, 0.2), txt('texto', 'Texto superior', 'MAFALDA'), txt('texto2', 'Texto inferior', 'BEST MOM'), fnt('fuente', 'Fuente', 'montserrat'), ...HOLE('der')], p => gEspejo(p));
M('ll-rosa', 'Llavero flor con texto', 'Medallón ondulado con flor y nombre en arco.', [num('diametro', 'Diámetro', 48, 30, 80), txt('texto', 'Texto', 'mejor mamá'), fnt('fuente', 'Fuente', 'fredoka'), ...HOLE()], p => gRosa(p));
M('ll-resina', 'Imagen con bordes altos (resina)', 'Contorno y líneas de la imagen en relieve para rellenar con resina.', [img('img', 'Imagen (línea)', 'dibujo'), UMB, num('ancho', 'Tamaño', 50, 25, 120), num('pared', 'Grosor de pared', 1.4, 0.8, 3, 0.2), num('hPared', 'Altura de pared', 2, 1, 5, 0.2), ...HOLE()], p => gResina(p));
M('ll-abrelatas', 'Abrelatas sencillo', 'Palanca con nombre, sin figura.', [txt('texto', 'Texto', 'Ana'), fnt('fuente', 'Fuente', 'luckiest'), num('largo', 'Largo', 70, 50, 100), num('anchoP', 'Ancho', 22, 16, 32), ...RANURA()], p => gAbrelatas(p));
M('chapa-llavero', 'Llavero para chapa', 'Marco a medida para una chapa (botón de alfiler).', CHAPA(false), p => gChapa(p));
M('chapa-iman', 'Imán de nevera para chapa', 'Marco con el fondo abierto: lo sujeta el imán de la chapa.', CHAPA(true), p => gChapa(p, { iman: true }));
M('chapa-nav-llavero', 'Llavero navideño para chapa', 'Marco con forma navideña y lazo o acebo.', CHAPA(false, { forma: 'bola', adorno: 'lazo' }), p => gChapa(p));
M('chapa-nav-iman', 'Imán navideño para chapa', 'Imán de nevera con adorno de Navidad.', CHAPA(true, { forma: 'cuadrado', adorno: 'acebo' }), p => gChapa(p, { iman: true }));
M('chapa-test', 'Test de tamaño de chapa', 'Aros de prueba para afinar la holgura.', [sel('dChapa', 'Ø de la chapa', 58, { 25: '25 mm', 32: '32 mm', 38: '38 mm', 44: '44 mm', 56: '56 mm', 58: '58 mm' }), num('hChapa', 'Altura', 3, 2, 8)], p => gChapa(p, { test: true }));
M('ll-estuche', 'Estuche de pintalabios con nombre', 'Tubo con rosca, textura y nombre grabado en el cuerpo y la tapa.', [num('dInt', 'Ø interior', 20, 10, 40), num('alto', 'Alto cuerpo', 70, 30, 120), num('tapa', 'Alto tapa', 30, 10, 60), num('pared', 'Pared', 1.6, 1, 3, 0.2), num('holgura', 'Holgura', 0.3, 0, 0.8, 0.05), chk('rosca', 'Cierre con rosca', true), num('paso', 'Paso de rosca', 2.5, 1.5, 4, 0.5, { show: p => p.rosca }), txt('nombre', 'Nombre en la tapa', 'Ana'), fnt('fuente', 'Fuente del nombre', 'fredoka'), sel('textura', 'Textura del cuerpo', 'no', { no: 'Lisa', rombos: 'Rombos', panal: 'Panal', floral: 'Floral', ondas: 'Ondas', verticales: 'Estrías', mosaico: 'Mosaico' }, { show: p => p.rosca }), txt('nombreCuerpo', 'Nombre en el cuerpo (vertical)', 'Ana', { show: p => p.rosca }), fnt('fuenteCuerpo', 'Fuente del cuerpo', 'pacifico', { show: p => p.rosca && p.nombreCuerpo })], p => gTubo(p));
M('ll-portapeine', 'Portapeine de pestañas', 'Tubo largo y fino con tapa de rosca.', [num('dInt', 'Ø interior', 12, 6, 25), num('alto', 'Alto cuerpo', 110, 50, 180), num('tapa', 'Alto tapa', 35, 10, 60), num('pared', 'Pared', 1.4, 1, 3, 0.2), num('holgura', 'Holgura', 0.3, 0, 0.8, 0.05), chk('rosca', 'Cierre con rosca', true), num('paso', 'Paso de rosca', 2.5, 1.5, 4, 0.5, { show: p => p.rosca }), txt('nombre', 'Nombre en la tapa', ''), fnt('fuente', 'Fuente del nombre', 'fredoka'), sel('textura', 'Textura del cuerpo', 'no', { no: 'Lisa', rombos: 'Rombos', panal: 'Panal', floral: 'Floral', ondas: 'Ondas', verticales: 'Estrías', mosaico: 'Mosaico' }, { show: p => p.rosca }), txt('nombreCuerpo', 'Nombre en el cuerpo (vertical)', '', { show: p => p.rosca }), fnt('fuenteCuerpo', 'Fuente del cuerpo', 'pacifico', { show: p => p.rosca && p.nombreCuerpo })], p => gTubo(p));
M('bote-peq', 'Bote pequeño con tapa', 'Contenedor redondo con tapa de rosca y nombre.', [num('dInt', 'Ø interior', 30, 10, 80), num('alto', 'Alto', 25, 10, 80), num('pared', 'Pared', 1.6, 1, 3, 0.2), num('holgura', 'Holgura', 0.3, 0, 0.8, 0.05), chk('rosca', 'Cierre con rosca', true), num('paso', 'Paso de rosca', 2.5, 1.5, 4, 0.5, { show: p => p.rosca }), txt('nombre', 'Nombre en la tapa', 'Ana'), fnt('fuente', 'Fuente del nombre', 'fredoka'), sel('textura', 'Textura del cuerpo', 'no', { no: 'Lisa', rombos: 'Rombos', panal: 'Panal', floral: 'Floral', ondas: 'Ondas', verticales: 'Estrías', mosaico: 'Mosaico' }, { show: p => p.rosca }), txt('nombreCuerpo', 'Nombre en el cuerpo (vertical)', '', { show: p => p.rosca }), fnt('fuenteCuerpo', 'Fuente del cuerpo', 'pacifico', { show: p => p.rosca && p.nombreCuerpo })], p => gTubo(p, { bote: true }));
M('bote-grande', 'Bote grande con tapa', 'Contenedor redondo grande con tapa de rosca y textura.', [num('dInt', 'Ø interior', 70, 30, 150), num('alto', 'Alto', 60, 20, 150), num('pared', 'Pared', 2, 1, 4, 0.2), num('holgura', 'Holgura', 0.3, 0, 0.8, 0.05), chk('rosca', 'Cierre con rosca', true), num('paso', 'Paso de rosca', 2.5, 1.5, 4, 0.5, { show: p => p.rosca }), txt('nombre', 'Nombre en la tapa', 'Galletas'), fnt('fuente', 'Fuente del nombre', 'fredoka'), sel('textura', 'Textura del cuerpo', 'no', { no: 'Lisa', rombos: 'Rombos', panal: 'Panal', floral: 'Floral', ondas: 'Ondas', verticales: 'Estrías', mosaico: 'Mosaico' }, { show: p => p.rosca }), txt('nombreCuerpo', 'Nombre en el cuerpo (vertical)', '', { show: p => p.rosca }), fnt('fuenteCuerpo', 'Fuente del cuerpo', 'pacifico', { show: p => p.rosca && p.nombreCuerpo })], p => gTubo(p, { bote: true }));
M('ll-familia', 'Colgante de nombres familiares', 'Una placa por nombre (corazones, huella…), unidas con anillas.', [area('nombres', 'Nombres (uno por línea)', 'Familia\nAline\nAlex\nElisa\nToby'), sel('forma', 'Forma de las placas', 'mixto', { mixto: 'Corazones y huella al final', corazon: 'Corazones', capsula: 'Cápsulas', ovalo: 'Óvalos', nube: 'Nubes' }), fnt('fuente', 'Fuente', 'pacifico'), num('alto', 'Alto de placa', 18, 10, 30), num('anchoMax', 'Ancho máximo', 70, 30, 140)], p => gFamilia(p));

// Cumpleaños
M('topper', 'Topper de tarta', 'Número, nombre e icono, con palitos.', [txt('numero', 'Número / texto grande', '3'), txt('nombre', 'Nombre', 'ELISA'), txt('icono', 'Icono (emoji)', '👑'), fnt('fuente', 'Fuente', 'luckiest'), num('ancho', 'Ancho del nombre', 110, 50, 200), num('contorno', 'Contorno', 3, 1, 6), num('grosor', 'Grosor', 2.6, 1.6, 5, 0.2), num('capa', 'Capa de texto (0 = una pieza)', 1, 0, 3, 0.2), sel('palitos', 'Palitos', 2, { 1: 'Uno', 2: 'Dos' }), num('largo', 'Largo palitos', 60, 30, 100)], p => gTopper(p));
M('topper-circ', 'Topper circular con ventana', 'Aro con hueco para purpurina, número y nombre.', [txt('numero', 'Número', '3'), txt('nombre', 'Nombre', 'ELISA'), fnt('fuente', 'Fuente', 'luckiest'), num('diametro', 'Diámetro', 100, 60, 180), num('largo', 'Largo palito', 55, 30, 100)], p => gTopperCirc(p));
M('palillos', 'Soporte para palillos', 'Base con tubo para sujetar figuras en palillo.', [shp('circulo', ['circulo', 'flor', 'estrella', 'corazon', 'hexagono']), num('diametro', 'Tamaño base', 55, 30, 100), sel('base', 'Base', 'fina', { fina: 'Fina', gruesa: 'Gruesa' }), num('dPalillo', 'Ø palillo', 4, 2, 8, 0.2), num('hTubo', 'Alto tubo', 22, 10, 50)], p => gPalillos(p));
M('soporte-foto', 'Soporte de foto con nombre', 'Base con ranura para una foto o tarjeta.', [txt('texto', 'Texto', 'ELISA'), fnt('fuente', 'Fuente', 'luckiest'), num('ancho', 'Ancho', 90, 50, 180), num('alto', 'Alto base', 9, 6, 16)], p => gSoporteFoto(p));
M('cuadro', 'Cuadro con marco y peana', 'Marco con foto o tela deslizable y peana.', [shp('arco', ['rect', 'arco', 'cuadrado']), num('fotoAncho', 'Ancho de foto', 70, 30, 150), num('fotoAlto', 'Alto de foto', 90, 30, 200), num('borde', 'Borde', 8, 4, 16), txt('texto', 'Texto inferior', 'Elisa'), fnt('fuente', 'Fuente', 'pacifico'), STAND()], p => gMarco(p));
M('cuadro-tela', 'Cuadro de tela', 'Marco en el que la tela o lámina entra por arriba y queda tensa.', [shp('rect', ['rect', 'arco', 'cuadrado']), num('fotoAncho', 'Ancho de la tela', 80, 30, 150), num('fotoAlto', 'Alto de la tela', 100, 30, 200), num('borde', 'Borde', 9, 4, 16), txt('texto', 'Texto inferior', 'Elisa'), fnt('fuente', 'Fuente', 'pacifico'), STAND()], p => gMarco(p), { note: 'Corta la tela 1 mm más pequeña que la medida y deslízala por la ranura superior; queda tensa entre la trasera y el frente.' });
M('tarta', 'Soporte de tarta', 'Plato con borde ondulado y pie estriado, encajables.', [num('diametro', 'Ø plato', 180, 80, 250), sel('borde', 'Borde del plato', 'ondulado', { ondulado: 'Ondulado', liso: 'Liso' }), num('dPie', 'Ø pie', 110, 50, 150), num('dColumna', 'Ø columna', 36, 16, 60), num('alto', 'Alto', 70, 20, 150), cnt('estrias', 'Estrías del pie (0 = liso)', 28, 0, 60), num('estria', 'Profundidad de estría', 4, 1, 8)], p => gTarta(p));
M('multicapa', 'Letrero multicapa desde imagen', 'Tres capas a partir de una imagen.', [img('img', 'Imagen', 'color'), UMB, num('ancho', 'Tamaño', 110, 40, 200), num('offset', 'Contorno exterior', 3, 1, 8)], p => gMulticapa(p));

// Recuerdito
M('placa-lineart', 'Placa de dibujo (line art)', 'Dibujo en relieve sobre placa con peana.', [img('img', 'Dibujo', 'dibujo'), UMB, shp('arco', ['rect', 'arco', 'circulo', 'cuadrado']), num('ancho', 'Ancho', 80, 40, 160), num('alto', 'Alto', 100, 40, 200), txt('texto', 'Texto', ''), fnt('fuente', 'Fuente', 'pacifico'), STAND()], p => gPlacaDibujo(p));
M('placa-rayas', 'Placa de rayas con peana', 'Fondo de rayas o textura y nombre.', [shp('arco', ['arco', 'rect', 'circulo', 'cuadrado']), num('ancho', 'Ancho', 70, 40, 160), num('alto', 'Alto', 90, 40, 200), pat('verticales'), num('sep', 'Separación', 3, 1.5, 10), num('grosorLinea', 'Grosor línea', 1, 0.6, 3, 0.1), txt('texto', 'Texto', 'Café'), fnt('fuente', 'Fuente', 'lobster'), STAND()], p => gPlacaDibujo(p, { rayas: true }));
M('caja', 'Caja con tapa', 'Caja rectangular con tapa encajable y nombre grabado.', [num('ancho', 'Ancho', 80, 30, 150), num('fondo', 'Fondo', 60, 30, 150), num('alto', 'Alto', 30, 10, 100), cnt('cols', 'Divisiones (columnas)', 1, 1, 6), cnt('filas', 'Divisiones (filas)', 1, 1, 6), txt('texto', 'Nombre en la tapa', 'Pegatinas'), fnt('fuente', 'Fuente', 'fredoka')], p => gCaja(p));
M('caja-sellos', 'Caja organizadora con divisiones', 'Caja con compartimentos (sellos, plastilina…).', [num('ancho', 'Ancho', 120, 30, 200), num('fondo', 'Fondo', 80, 30, 200), num('alto', 'Alto', 25, 10, 100), cnt('cols', 'Columnas', 3, 1, 8), cnt('filas', 'Filas', 2, 1, 8), txt('texto', 'Nombre en la tapa', 'Sellos'), fnt('fuente', 'Fuente', 'fredoka')], p => gCaja(p));
M('galleta', 'Adorno galleta', 'Figuras tipo galleta con glaseado y nombre.', PLACA({ def: 'galleta', ancho: 55, alto: 65, texto: 'Noa', linea2: false, borde: 0, glaseado: true, fuente: 'pacifico', formas: ['galleta', 'corazon', 'estrella', 'arbol', 'casa', 'bola', 'campana', 'lazo', 'circulo', 'nube'] }), p => gPlaca(p, { c1: C.marron }));
M('medallon', 'Medallón con nombre', 'Placa con forma, icono y texto.', PLACA({ def: 'corazon', ancho: 50, alto: 46, texto: 'Mamá', texto2: '2026', icono: '🌸' }), p => gPlaca(p, { c1: C.rosa }));
M('litofania', 'Litofanía', 'Foto que se ve al trasluz.', [img('img', 'Foto', 'foto', { hint: 'Foto o dibujo; lo blanco deja pasar la luz' }), num('ancho', 'Ancho', 100, 40, 180), num('eMin', 'Grosor mínimo', 0.8, 0.4, 2, 0.1), num('eMax', 'Grosor máximo', 3.2, 1.5, 6, 0.1), num('marco', 'Marco', 3, 0, 8), chk('invertir', 'Invertir', false)], p => gLitofania(p));
const LITO_AJ = { eMax: 'eMax', eMin: 'eMin', precision: 'precision' };
const reliPreset = v => Object.keys(LITO_REL).find(k => Object.keys(LITO_AJ).every(q => Math.abs(+v[q] - LITO_REL[k][q]) < 1e-6)) || 'personal';
const LITO_CLAS = 'ABCD', esT = (...l) => q => l.some(x => x.includes(q.tipo)), esTubo = esT(LITO_TUBO);
const LUZ_SI = q => LITO_CLAS.includes(q.tipo) || (esTubo(q) && !q.colgar) || (q.tipo === 'E' && q.baseEsf);
/* medidas de partida de una forma: pone sus valores y devuelve los campos que cambian */
const ponForma = (v, t) => { const e = (LITO_FORMAS[t] || {})[v['forma' + t]]; if (e) Object.assign(v, e[1]); return e ? Object.keys(e[1]) : []; };
const LITO_PARAMS = [
  sel('tipo', 'Tipo de lámpara', 'A', { A: 'A · Cilindro con tapa', B: 'B · Cilindro con foto en la tapa', C: 'C · Cubo de 4 caras', D: 'D · Cónica con pie' }),
  ...Object.keys(LITO_FORMAS).map(t => sel('forma' + t, 'Medidas de partida', Object.keys(LITO_FORMAS[t])[0], { ...Object.fromEntries(Object.entries(LITO_FORMAS[t]).map(([k, e]) => [k, e[0]])), personal: 'Personalizadas' }, { show: q => q.tipo === t, alCambiar: v => ponForma(v, t) })),
  sel('esfera', 'Forma de partida', 'bola', { bola: 'Bola de Navidad · 63,5 mm', mesa: 'Globo de mesa · 120 mm (sobre el MH001)', techo325: 'Globo de techo 6″ · soporte de 3¼″', techo225: 'Globo de techo · soporte de 2¼″', colgante: 'Globo colgante grande · 180 mm', plano125: 'Fondo plano · 125 mm', plano145: 'Fondo plano, base ancha · 145 mm', plano105: 'Fondo plano pequeño · 105 mm', personal: 'Personalizada' },
    { show: q => q.tipo === 'E', alCambiar: v => { const e = LITO_ESF[v.esfera]; if (!e) return []; Object.assign(v, { diam: e.diam, boca: e.boca, cuello: e.cuello, labio: e.labio, banda: e.banda, bocaArriba: e.arriba, baseEsf: !!e.base }); return ['diam', 'boca', 'cuello', 'labio', 'banda', 'bocaArriba', 'baseEsf']; } }),
  chk('orejas', 'Orejas para que las caras no se despeguen (se cortan después)', true, { show: q => q.tipo === 'C' }),
  num('diam', 'Diámetro de la esfera', 63.5, 40, 250, 0.5, { show: esT('EH') }),
  num('traseraD', 'Hueco de atrás (0 = todo abierto)', 140, 0, 240, 0.5, { show: esT('H') }), num('tornilloD', 'Agujero para tornillo en el centro (0 = sin agujero)', 0, 0, 30, 0.5, { show: esT('H') }),
  num('banda', 'Alto de la foto (grados)', 90, 20, 170, 5, { unit: '°', show: q => q.tipo === 'E' }),
  num('boca', 'Hueco de la boca', 24, 8, 120, 0.5, { show: q => q.tipo === 'E' }),
  num('cuello', 'Alto del cuello de la boca', 8, 0, 40, 1, { show: q => q.tipo === 'E' }),
  sel('labio', 'Borde del cuello', 'recto', { recto: 'Recto', reborde: 'Con reborde (para tornillos del soporte)', inclinado: 'Inclinado' }, { show: q => q.tipo === 'E' }),
  num('cuelloG', 'Grosor del cuello (0 = automático)', 0, 0, 8, 0.1, { show: esT('E') }),
  num('labioV', 'Cuánto sobresale el borde', 1.5, 0, 10, 0.1, { show: q => q.tipo === 'E' && q.labio !== 'recto' }), num('labioH', 'Alto del borde', 3, 1, 15, 0.1, { show: q => q.tipo === 'E' && q.labio !== 'recto' }),
  chk('baseEsf', 'Con base para apoyarla (boca abajo)', false, { show: esT('E') }),
  chk('bocaArriba', 'Boca arriba (si no, abajo)', true, { show: q => q.tipo === 'E' && !q.baseEsf }),
  num('diamAbajo', 'Diámetro (de abajo)', 140, 80, 250, 1, { show: esT('F', LITO_TUBO) }), num('diamMedio', 'Diámetro del medio', 120, 60, 250, 1, { show: esT('J') }), num('diamArriba', 'Diámetro de arriba', 90, 50, 250, 1, { show: esT('FJKM') }),
  cnt('lados', 'Número de lados', 6, 3, 8, { show: esT('N') }), chk('porLado', 'Una foto por lado', true, { show: esT('N') }),
  num('panelW', 'Ancho de la foto', 200, 60, 240, 1, { show: esT(LITO_PANEL) }), num('curva', 'Curva del panel (0 = plano)', 90, 0, 300, 5, { unit: '°', show: esT('Q') }),
  cnt('ondas', 'Número de ondas', 2, 1, 14, { show: esT('MPRS') }), num('amplitud', 'Amplitud de la onda', 12, 0, 40, 0.5, { show: esT('RS') }),
  cnt('lobulos', 'Número de gajos', 6, 2, 16, { show: esT('LO') }), num('vueltas', 'Vueltas de la hélice', 1, 0, 8, 0.25, { unit: '', show: esT('O') }),
  num('fondo', 'Fondo del relieve de la forma', 5, 0, 30, 0.1, { show: esT('LMOP') }),
  chk('colgar', 'Para colgar (sin base, con agujero arriba)', false, { show: esTubo }),
  sel('cima', 'Parte de arriba', 'tapa', { tapa: 'Con tapa', abierta: 'Abierta' }, { show: q => esTubo(q) && !q.colgar }),
  chk('rabito', 'Rabito de calabaza', true, { show: q => q.tipo === 'L' && !q.colgar && q.cima !== 'abierta' }),
  chk('pie', 'Pie con ranura para el panel', true, { show: esT(LITO_PANEL) }),
  sel('montaje', 'Montaje', 'e27', { e27: 'Portalámparas E27 (anillo de 40 mm)', e14: 'Portalámparas E14 (anillo de 29 mm)', arpa: 'Arpa de lámpara (varilla de 1/4″)', cable: 'Cable o tubo roscado de 10 mm', otro: 'Otro (pon la medida)' },
    { show: q => q.tipo === 'F' || (esTubo(q) && q.colgar), alCambiar: v => { const d = { e27: 40.5, e14: 29, arpa: 7.5, cable: 10.5 }[v.montaje]; if (d) v.montajeD = d; return ['montajeD']; } }),
  num('montajeD', 'Agujero del montaje', 40.5, 4, 60, 0.5, { show: q => q.tipo === 'F' || (esTubo(q) && q.colgar) }),
  num('alto', 'Alto de la foto', 120, 60, 240, 5, { show: q => !'EH'.includes(q.tipo) }), num('ancho', 'Ancho (diámetro o lado)', 90, 80, 150, 1, { show: esT(LITO_CLAS) }),
  sel('partes', 'Lienzo lateral', '1', { 1: 'Completo (una foto alrededor)', 2: '2 partes', 3: '3 partes', 4: '4 partes' }, { show: q => !('CH' + LITO_PANEL).includes(q.tipo) && !(q.tipo === 'N' && q.porLado) }),
  sel('luz', 'Luz', 'mh001', { mh001: 'Kit de luz MH001 (disco LED con USB)', vela: 'Vela LED de té (de pilas)', tira: 'Tira LED USB en espiral' }, { show: LUZ_SI }),
  sel('tiraAncho', 'Ancho de la tira LED', 10, { 5: '5 mm', 8: '8 mm', 10: '10 mm', 12: '12 mm' }, { show: q => LUZ_SI(q) && q.luz === 'tira' }),
  num('tiraD', 'Diámetro del cilindro de la tira', 30, 16, 60, 1, { show: q => LUZ_SI(q) && q.luz === 'tira' }),
  num('velaD', 'Diámetro de la vela', 38, 30, 45, 0.5, { show: q => LUZ_SI(q) && q.luz === 'vela' }),
  chk('prueba', 'Solo la prueba de encaje (pieza pequeña para probar la luz o el soporte)', false),
  chk('imanes', 'Imanes en la tapa (cubo)', false, { show: q => q.tipo === 'C' && q.luz !== 'tira' }),
  num('imanD', 'Diámetro del imán', 8, 2, 10, 0.5, { show: q => q.tipo === 'C' && q.luz !== 'tira' && q.imanes }), num('imanH', 'Alto del imán', 2, 1, 5, 0.5, { show: q => q.tipo === 'C' && q.luz !== 'tira' && q.imanes }),
  { k: 'capas', label: 'Capas de contenido', type: 'lienzo', nuevo: d => [{ t: 'img', seg: 0, auto: true, img: d('foto') }, { t: 'img', seg: 9, auto: true, img: d('foto') }] },
  sel('relieve', 'Ajustes de relieve', 'predet', { predet: 'Predeterminado · 3,2 / 0,8 / 0,3', estandar: 'Estándar · 2,2 / 0 / 0,3', fino: 'Fino · 2,4 / 0 / 0,3', extremo: 'Extremo · 3 / 0 / 0,2', personal: 'Personalizado' },
    { alCambiar: v => { if (LITO_REL[v.relieve]) Object.assign(v, LITO_REL[v.relieve]); return Object.keys(LITO_AJ); } }),
  num('eMax', 'Grosor elevado máx.', 3.2, 0.4, 5, 0.1, { alCambiar: v => { v.relieve = reliPreset(v); return ['relieve']; } }),
  num('eMin', 'Grosor mínimo de relieve', 0.8, 0, 2, 0.1, { alCambiar: v => { v.relieve = reliPreset(v); return ['relieve']; } }),
  num('precision', 'Precisión de malla de relieve', 0.3, 0.15, 1, 0.05, { alCambiar: v => { v.relieve = reliPreset(v); return ['relieve']; } }),
  num('pared', 'Grosor de la pared (debajo del relieve)', 0.8, 0.4, 2, 0.1),
  cnt('muestreo', 'Resolución de muestreo de imagen', 3000, 500, 6000, { unit: 'px' }),
  cnt('brillo', 'Brillo', 0, -50, 50, { unit: '%' }), cnt('contraste', 'Contraste', 0, -50, 50, { unit: '%' }), num('gamma', 'Gamma', 1, 0.4, 2.5, 0.1, { unit: '' }),
  num('suavizado', 'Suavizado', 0, 0, 2, 0.1), chk('invertir', 'Invertir imagen', false),
  sel('mejora', 'Mejora automática de la foto', 'no', { no: 'Apagada', suave: 'Suave', equilibrada: 'Equilibrada', fuerte: 'Fuerte', auto: 'Auto (fotos pequeñas o apagadas)' }),
  num('holgura', 'Holgura de encaje', 0.2, 0.1, 0.5, 0.05),
];
M('lamp-litofania', 'Lámpara de litofanía', 'Foto que se ve al encender: cilindro, cubo o cónica, con el kit de luz MH001, una vela LED de té o una tira LED USB.', LITO_PARAMS, p => gLitoLampara(p));
/* las demás formas: un modelo por forma, con los mismos campos (cada uno se ve solo donde toca) y el tipo fijo */
const LITO_MODELO = {};
const litoModelo = (id, tipo, nombre, desc, ini = {}) => { const f = LITO_FORMAS[tipo], v0 = { ...(LITO_TIPO[tipo] || {}), ...(f ? Object.values(f)[0][1] : {}), ...ini }; LITO_MODELO[tipo] = LITO_MODELO[tipo] || id;
  M(id, nombre, desc, LITO_PARAMS.map(q => q.k === 'tipo' ? { k: 'tipo', type: 'fijo', def: tipo, show: () => false } : q.k in v0 ? { ...q, def: v0[q.k] } : q), p => gLitoLampara({ ...p, tipo })); };
const litoGlobo = k => { const e = LITO_ESF[k]; return { esfera: k, diam: e.diam, boca: e.boca, cuello: e.cuello, labio: e.labio, banda: e.banda, bocaArriba: e.arriba, baseEsf: !!e.base }; };
litoModelo('lito-esfera', 'E', 'Esfera o globo con foto', 'Bola de Navidad, globo de mesa, de techo o colgante, en dos mitades.', litoGlobo('bola'));
litoModelo('lito-fondo-plano', 'E', 'Globo de fondo plano con foto', 'Globo apoyado en su base, con hueco para la luz.', litoGlobo('plano125'));
litoModelo('lito-media-esfera', 'H', 'Media esfera con foto', 'Plafón de techo o aplique de pared; la foto se ve de frente.');
litoModelo('lito-tulipa', 'F', 'Tulipa con foto', 'Pantalla para portalámparas o arpa, con su aro de montaje.');
litoModelo('lito-jarron', 'J', 'Jarrón con foto', 'De cuello alto, reloj de arena o boca ancha.');
litoModelo('lito-campana', 'K', 'Campana con foto', 'Lámpara para colgar, de una sola pieza.');
litoModelo('lito-calabaza', 'L', 'Calabaza con foto', 'Con gajos, tapa y rabito.');
litoModelo('lito-moderna', 'M', 'Lámpara moderna con foto', 'Torre con curvas suaves.');
litoModelo('lito-poligonal', 'N', 'Columna poligonal con foto', 'De 3 a 8 lados, con una foto en cada uno.');
litoModelo('lito-helicoidal', 'O', 'Columna helicoidal con foto', 'Columna retorcida con vueltas a tu gusto.');
litoModelo('lito-anillos', 'P', 'Columna de anillos con foto', 'Columna con anillos suaves.');
litoModelo('lito-panel-curvo', 'Q', 'Panel curvo con foto', 'Panel de pie, plano o curvo hasta 300°.');
litoModelo('lito-panel-ondulado', 'R', 'Panel ondulado con foto', 'Panel de pie con ondas.');
litoModelo('lito-panel-esculpido', 'S', 'Panel esculpido con foto', 'Panel de pie con pliegues que cambian con la altura.');

// String art
const STR = [txt('texto', 'Texto', 'Maria'), fnt('fuente', 'Fuente', 'pacifico'), num('ancho', 'Ancho', 130, 60, 220), num('grosor', 'Grosor', 4, 2, 8, 0.2), num('marco', 'Ancho del marco', 4, 2, 8), num('sep', 'Separación de hilos', 2.4, 1.5, 6, 0.1), num('hilo', 'Grosor de hilo', 0.6, 0.4, 1.2, 0.05), STAND()];
M('sa-corazon', 'String art: corazón', 'Corazón con hilos verticales y nombre.', STR, p => gString(p, { forma: 'corazon' }));
M('sa-rect', 'String art: rectángulo', 'Rectángulo con hilos en rayos.', [...STR, num('alto', 'Alto', 70, 30, 150)], p => gString(p, { forma: 'rect' }));
M('sa-social', 'String art: @usuario', 'Cápsula alargada con tu @.', [...STR.map(x => x.k === 'texto' ? { ...x, def: '@tumarca' } : x.k === 'ancho' ? { ...x, def: 170 } : x), num('alto', 'Alto', 40, 25, 100)], p => gString(p, { forma: 'capsula' }));

// Letra grande
const LETRA = (o = {}) => [txt('letra', 'Letra', o.letra || 'M'), fnt('fuenteLetra', 'Fuente de la letra', 'anton'), num('alto', 'Alto de la letra', 100, 40, 220), num('grosor', 'Grosor / profundidad', o.grosor || 20, 5, 60),
  ...(o.paredes ? [num('pared', 'Pared', 2, 1.2, 4, 0.2), num('suelo', 'Suelo', 1.6, 1, 4, 0.2)] : []), ...(o.patron ? [pat(o.patron), num('sep', 'Separación', 4, 2, 12), num('grosorLinea', 'Grosor línea', 1, 0.6, 3, 0.1)] : []),
  txt('nombre', 'Nombre', o.nombre ?? 'mom'), fnt('fuente', 'Fuente del nombre', 'pacifico'), ...(o.unible ? [chk('unido', 'Nombre unido a la letra (una sola pieza)', o.unidoDef ?? true), num('zNombre', 'El nombre empieza a (del grosor de la letra)', 50, 0, 90, 5, { unit: '%', show: p => p.unido }), num('posNombre', 'Subir / bajar el nombre', -20, -40, 40, 5, { unit: '%', show: p => p.unido })] : [])];
M('letra-nombre', 'Letra grande con nombre', 'Letra maciza con el nombre unido o aparte.', LETRA({ nombre: 'elisa', unible: true }), p => gLetra(p, { v: 'maciza' }));
M('letra-hundido', 'Letra grande con nombre incrustado', 'El nombre va incrustado a ras en otro color.', [...LETRA({ nombre: 'rafael', unible: true, unidoDef: false }), chk('vertical', 'Nombre en vertical', true, { show: p => !p.unido })], p => gLetra(p, { v: 'hundido' }));
M('letra-resina', 'Letra grande con borde (resina / brillo)', 'Letra hueca con paredes para rellenar.', LETRA({ paredes: true, nombre: 'aline', grosor: 12, unible: true }), p => gLetra(p, { v: 'resina' }));
M('letra-textura', 'Letra grande con textura', 'Cara superior con relieve de patrón.', LETRA({ patron: 'zigzag', nombre: 'lara', unible: true }), p => gLetra(p, { v: 'textura' }));
M('letra-fondo', 'Letra grande con fondo texturizado', 'Letra hueca con relieve en el fondo.', LETRA({ paredes: true, patron: 'panal', nombre: 'mattia', grosor: 12, unible: true }), p => gLetra(p, { v: 'fondo' }));
M('letra-floral', 'Letra grande floral', 'Letra hueca con flores en el fondo.', LETRA({ paredes: true, patron: 'floral', nombre: 'mom', grosor: 12, unible: true }), p => gLetra(p, { v: 'fondo' }));
M('letra-lampara', 'Lámpara de letra grande', 'Letra hueca para tira LED, difusor y nombre.', LETRA({ paredes: true, nombre: 'elisa', grosor: 30, unible: true, unidoDef: false }), p => gLetra(p, { v: 'lampara' }), { note: 'Imprime el difusor en blanco o natural; la tira LED va pegada por dentro de las paredes.' });

// QR
const QRB = (o = {}) => [shp(o.forma || 'rect', ['rect', 'arco', 'cuadrado']), num('ancho', 'Ancho', 80, 50, 160), fnt('fuente', 'Fuente del título', 'montserrat'), ...(o.titulo !== false ? [txt('titulo', 'Título', o.titulo || 'Escanéame')] : []), txt('subtitulo', 'Texto inferior', o.sub ?? ''), STAND()];
M('qr-texto', 'Placa QR con texto', 'Enlace a lo que quieras, con título.', [txt('url', 'Enlace', 'https://mariaba.pages.dev'), ...QRB({ titulo: 'Mi portfolio', sub: 'mariaba.pages.dev' })], p => gQR(p, { v: 'texto' }));
M('qr-logo', 'Placa QR con logo', 'QR con tu logo encima.', [txt('url', 'Enlace', 'https://'), img('img', 'Logo', 'logo'), UMB, ...QRB({ titulo: 'Mi marca' })], p => gQR(p, { v: 'logo' }));
M('qr-wifi', 'Placa QR del Wi-Fi', 'Conectarse escaneando, sin teclear la clave.', [txt('ssid', 'Nombre de la red', 'MiCasa'), txt('clave', 'Contraseña', ''), sel('cifrado', 'Seguridad', 'WPA', { WPA: 'WPA/WPA2/WPA3', WEP: 'WEP', nopass: 'Abierta' }), ...QRB({ titulo: 'Wi-Fi', sub: 'Escanea para conectarte' })], p => gQR(p, { v: 'wifi' }));
M('qr-whatsapp', 'Placa QR de WhatsApp', 'Abre un chat contigo.', [txt('tel', 'Teléfono (con prefijo)', '34600000000'), txt('mensaje', 'Mensaje inicial', 'Hola!'), ...QRB({ titulo: 'WhatsApp', sub: 'Escríbenos' })], p => gQR(p, { v: 'whatsapp' }));
M('qr-resenas', 'Placa QR de reseñas', 'Enlace a tu ficha de reseñas, con estrellas.', [txt('url', 'Enlace de reseñas', 'https://'), ...QRB({ titulo: '¡Valóranos!', sub: 'Tu opinión nos ayuda' })], p => gQR(p, { v: 'resenas' }));
M('qr-redes', 'Placa QR de redes sociales', 'Instagram, TikTok, YouTube…', [sel('red', 'Red', 'instagram', { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', x: 'X' }), txt('usuario', 'Usuario', 'tumarca'), ...QRB({ titulo: false, sub: 'Síguenos' })], p => gQR(p, { v: 'redes' }));
M('qr-pago', 'Placa QR de enlace de pago', 'Para un enlace de pago o tienda.', [txt('url', 'Enlace de pago', 'https://'), ...QRB({ titulo: 'Paga aquí', sub: '' })], p => gQR(p, { v: 'texto' }));
M('qr-lista', 'Lista de códigos QR', 'Varios QR en una placa (vertical u horizontal).', [area('lista', 'Etiqueta | enlace (uno por línea, máx. 4)', 'Instagram | https://instagram.com/tumarca\nWeb | https://tumarca.com\nWhatsApp | https://wa.me/34600000000'), txt('titulo', 'Título', 'Encuéntranos'), fnt('fuente', 'Fuente', 'montserrat'), sel('orientacion', 'Orientación', 'horizontal', { horizontal: 'Horizontal', vertical: 'Vertical' }), shp('rect', ['rect', 'arco', 'cuadrado']), num('tamQR', 'Tamaño de cada QR', 40, 25, 80), num('offset', 'Capa de fondo (0 = sin)', 0, 0, 8), STAND()], p => gQRLista(p));
M('qr-lista-capas', 'Lista de QR en capas', 'Igual, con una capa de fondo de otro color.', [area('lista', 'Etiqueta | enlace (uno por línea, máx. 4)', 'Wi-Fi | WIFI:T:WPA;S:MiCasa;P:clave;;\nWhatsApp | https://wa.me/34600000000\nWeb | https://tumarca.com'), txt('titulo', 'Título', 'Hola'), fnt('fuente', 'Fuente', 'montserrat'), sel('orientacion', 'Orientación', 'vertical', { horizontal: 'Horizontal', vertical: 'Vertical' }), shp('arco', ['rect', 'arco', 'cuadrado']), num('tamQR', 'Tamaño de cada QR', 32, 25, 80), num('offset', 'Capa de fondo', 4, 0, 8), STAND()], p => gQRLista(p));

// Navidad
M('nav-portarretrato', 'Adorno portarretrato', 'Adorno con hueco redondo para foto y nombre.', [shp('bola', ['bola', 'estrella', 'corazon', 'arbol', 'circulo', 'campana']), num('ancho', 'Tamaño', 75, 45, 120), num('dFoto', 'Ø de la foto', 40, 20, 80), txt('texto', 'Texto', 'Navidad 2026'), fnt('fuente', 'Fuente', 'pacifico')], p => gPortarretrato(p));
M('nav-portafotos', 'Portafotos colgante', 'Marco con la foto deslizable y anilla.', [shp('rect', ['rect', 'arco', 'cuadrado']), num('fotoAncho', 'Ancho de foto', 60, 30, 150), num('fotoAlto', 'Alto de foto', 80, 30, 200), num('borde', 'Borde', 7, 4, 16), txt('texto', 'Texto inferior', 'Feliz Navidad'), fnt('fuente', 'Fuente', 'pacifico')], p => gMarco({ ...p, peana: false }, { colgar: true }));
M('nav-copo', 'Adorno copo de nieve con nombre', 'Aro con copo y nombre.', [txt('texto', 'Nombre', 'Aline'), fnt('fuente', 'Fuente', 'pacifico'), num('diametro', 'Diámetro', 75, 45, 120), cnt('semilla', 'Variante del copo', 3, 1, 50)], p => gCopo(p));
M('nav-galleta', 'Adornos de galleta navideños', 'Muñeco de jengibre, estrella, árbol, casita…', PLACA({ def: 'galleta', ancho: 55, alto: 65, texto: 'Noa', linea2: false, borde: 0, glaseado: true, fuente: 'pacifico', formas: ['galleta', 'estrella', 'arbol', 'casa', 'bola', 'campana', 'lazo', 'corazon', 'copo'] }), p => gPlaca(p, { c1: C.marron }));
M('nav-medallon', 'Bola de Navidad con nombre', 'Adorno plano con nombre y año.', PLACA({ def: 'bola', ancho: 60, alto: 66, texto: 'Noa', texto2: '2026', icono: '⭐', formas: ['bola', 'estrella', 'arbol', 'campana', 'casa', 'copo'] }), p => gPlaca(p, { c1: C.rojo }));

// Mascotas
const PET = (forma, ancho, alto, extra = {}) => [...PLACA({ forma: true, ancho, alto, texto: extra.texto || 'Luigi', texto2: '600 000 000', fuente: 'luckiest', borde: 1.2, ...extra }), num('escala2', 'Tamaño 2ª línea', 0.4, 0.25, 0.8, 0.05, { unit: '×' }), num('gordo', 'Grosor de las letras', 0, 0, 0.8, 0.1), txt('detras', 'Texto de atrás', ''), txt('detras2', '2ª línea de atrás', ''), num('hAtras', 'Grosor del color de atrás', 0.6, 0.2, 1.2, 0.2, { show: p => !!(p.detras || p.detras2) }), num('gordoAtras', 'Grosor de las letras de atrás', 0.2, 0, 0.8, 0.1, { show: p => !!(p.detras || p.detras2) })];
M('pet-ovalada', 'Placa ovalada', 'Placa clásica con nombre y teléfono.', PET('ovalo', 42, 28), p => gPlaca(p, { forma: 'ovalo', c1: C.lila }));
M('pet-ondulada', 'Placa ovalada ondulada', 'Con el borde ondulado.', PET('ovalo_ondulado', 44, 30, { texto: 'Cacau' }), p => gPlaca(p, { forma: 'ovalo_ondulado', c1: C.lila }));
M('pet-hueso', 'Placa hueso', 'La de toda la vida para perros.', PET('hueso', 48, 26, { texto: 'Feijão', agujero: 'izq' }), p => gPlaca(p, { forma: 'hueso', c1: C.lila }));
M('pet-pez', 'Placa pez', 'Pensada para gatos.', [...PET('pez', 48, 30, { texto: 'Geleia', agujero: 'izq' })], p => gPlaca(p, { forma: 'pez', c1: C.lila }));
M('pet-huella', 'Placa huella', 'Huella con el nombre.', PET('huella', 40, 40, { texto: 'Toby' }), p => gPlaca(p, { forma: 'huella', c1: C.lila }));
M('pet-loro', 'Placa loro', 'Para pájaros: loro de perfil con su nombre.', PET('loro', 46, 52, { texto: 'Lucas', agujero: 'arriba' }), p => gPlaca(p, { forma: 'loro', c1: C.verde || C.lila }));
M('pet-forma', 'Placa con cualquier forma', 'Usa tu propia silueta (PNG con fondo transparente o dibujo negro).', [img('img', 'Silueta', 'silueta'), UMB, ...PET('imagen', 45, 45, { texto: 'Luigi' })], p => gPlaca(p, { forma: 'imagen', c1: C.lila }));

// Lámparas
M('lamp-social', 'Lámpara LED @usuario', 'Panel con tu @ que se ilumina desde la peana.', [txt('texto', 'Texto', '@tumarca'), fnt('fuente', 'Fuente', 'righteous'), num('ancho', 'Ancho del texto', 160, 80, 240), num('grosor', 'Grosor del panel', 3, 2, 6, 0.2), num('fondoP', 'Fondo de la peana', 22, 16, 40), num('altoP', 'Alto de la peana', 18, 12, 30), sel('tira', 'Ancho tira LED', 8, { 5: '5 mm', 8: '8 mm (COB)', 10: '10 mm (COB)', 12: '12 mm' })], p => gLampTexto(p));

// Cortadores
const cortVe = (...m) => p => m.includes(p.modo), CORT_NOM = Object.fromEntries(Object.entries(CORT_DIB).map(([k, d]) => [k, d[0]]));
/* el diseño: dibujo nuestro, forma, texto o imagen, y su medida */
const CORT_DIS = (o = {}) => [sel('modo', 'El dibujo', o.modo || 'dibujo', { dibujo: 'Dibujo nuestro', forma: 'Forma', texto: 'Nombre o texto', imagen: 'Tu imagen' }), sel('dib', 'Dibujo', o.dib || 'conejo', CORT_NOM, { mini: 'cortDib', show: cortVe('dibujo') }), { ...shp(o.forma || 'corazon', ['circulo', 'ovalo', 'ondulado', 'corazon', 'estrella', 'flor', 'nube', 'conejo', 'galleta', 'arbol', 'casa', 'campana', 'bola', 'lazo', 'hueso', 'pez', 'huella', 'zanahoria', 'cuadrado', 'rect', 'hexagono', 'escudo', 'gota', 'copo'], 'forma', 'Forma'), show: cortVe('forma') },
  txt('texto', 'Texto (en una forma, vacío = nada)', o.texto ?? 'Ana', { show: cortVe('texto', 'forma') }), fnt('fuente', 'Fuente', 'fredoka', { show: p => p.modo === 'texto' || p.modo === 'forma' || !!p.textoPared || !!p.placa }), img('img', 'Imagen', 'color', { show: cortVe('imagen') }), { ...UMB, show: cortVe('imagen') }, chk('invierte', 'Invertir la imagen', false, { show: cortVe('imagen') }), num('quitaB', 'Línea de fuera que no se marca', 1.6, 0, 6, 0.2, { show: cortVe('imagen') }),
  sel('contorno', 'Por dónde se corta', 'propio', { propio: 'Por el dibujo', margen: 'Con un margen alrededor', goma: 'Estirado, sin recovecos', circulo: 'En un círculo', ovalo: 'En un óvalo', rect: 'En un rectángulo', cuadrado: 'En un cuadrado' }), num('margen', 'Margen alrededor', 3, 0, 15, 0.5, { show: p => p.contorno !== 'propio' }), ...(o.sinLinea ? [] : [num('linea', 'Grosor de las líneas', o.linea || 1.4, 0.8, 4, 0.1, { show: p => p.modo === 'dibujo' || p.contorno !== 'propio' })]),
  ...(o.sinMedida ? [] : [sel('medir', 'Medida', 'largo', { largo: 'Por el lado más largo', libre: 'Ancho y alto por separado' }), num('tam', 'Lado más largo', o.tam || 75, 15, 200, 1, { show: p => p.medir !== 'libre' }), num('ancho', 'Ancho', o.tam || 75, 15, 200, 1, { show: p => p.medir === 'libre' }), num('altoD', 'Alto', o.tam || 75, 15, 200, 1, { show: p => p.medir === 'libre' })])];
const CORT_FILO = (o = {}) => [num('alto', 'Altura del cortador', o.alto || 15, 8, 60), num('pared', 'Grosor de la cuchilla', o.pared || 0.9, 0.6, 2.4, 0.1), sel('filo', 'Filo', o.filo || 'afilado', { recto: 'Recto', afilado: 'Afilado por fuera', simetrico: 'Afilado por los dos lados', fondant: 'Para fondant (bisel largo)', redondo: 'Redondo (arcilla y niños)' }), num('punta', 'Grosor de la punta', 0.4, 0.3, 1, 0.05, { show: p => p.filo !== 'recto' && p.filo !== 'redondo' }), num('chaflan', 'Alto del afilado', 2, 0.6, 6, 0.2, { show: p => p.filo !== 'recto' && p.filo !== 'redondo' })];
const CORT_BASE = (o = {}) => [chk('afina', 'Ajustes finos de la base y la cuchilla', false), ...[num('pestana', 'Ancho de la base', o.pestana || 4, 1.5, 12), num('hBase', 'Grosor de la base', o.hBase || 3, 1.2, 6, 0.1), sel('canto', 'Canto de la base', 'redondo', { redondo: 'Redondeado', recto: 'Recto' }), chk('simetrica', 'Base también por dentro', false), chk('adentro', 'Meter la cuchilla hacia dentro', false), chk('refuerzo', 'Cuchilla más gorda por abajo', false)].map(q => ({ ...q, show: p => p.afina })), num('refG', 'Cuánto más gorda', 0.8, 0.4, 2, 0.1, { show: p => p.afina && p.refuerzo }), num('refH', 'Alto del refuerzo', 4, 1, 12, 0.5, { show: p => p.afina && p.refuerzo })];
const CORT_ASA = [sel('asa', 'Asas para apretar', 'no', { no: 'Sin asas', redondeada: 'Redondeadas', redonda: 'Ovaladas', recta: 'Rectas' }), num('asaL', 'Largo de cada asa', 18, 8, 50, 1, { show: p => p.asa !== 'no' }), num('asaA', 'Ancho de las asas', 30, 10, 80, 1, { show: p => p.asa !== 'no' }), num('asaP', 'Posición de las asas', 0, -50, 50, 1, { unit: '%', show: p => p.asa !== 'no' }), num('asaG', 'Giro de las asas', 0, -90, 90, 5, { unit: '°', show: p => p.asa !== 'no' })];
const CORT_DENTRO = (o = {}) => [sel('dentro', 'Las líneas de dentro', o.dentro || 'no', { no: 'No se marcan al cortar', marca: 'Marcan la masa al cortar', corta: 'Cortan: hacen agujeros' }), ...[num('profM', 'Quedan por debajo del filo', 3, 0.5, 12, 0.5), sel('perfilM', 'Forma de la línea', 'redondo', { plano: 'Plana', redondo: 'Redondeada', bisel: 'En bisel' }), chk('soloBorde', 'Solo el borde de lo relleno', false), num('sueloM', 'Base de las líneas', 1.5, 0, 5, 0.5)].map(q => ({ ...q, show: p => p.dentro === 'marca' })), cnt('barras', 'Barras de refuerzo por dentro', o.barras || 0, 0, 4), num('barrasA', 'Ancho de las barras y sujeciones', 5, 2, 15, 0.5, { show: p => +p.barras > 0 || p.dentro === 'marca' }), num('barrasG', 'Giro de las barras', 0, 0, 175, 5, { unit: '°', show: p => +p.barras > 0 }), num('barrasP', 'Mover las barras', 0, -40, 40, 1, { show: p => +p.barras > 0 })];
const CORT_MANGO = (ve, o = {}) => [sel('tirador', 'Mango', o.tirador || 'rosca', { rosca: 'Enroscado', pega: 'Encajado, para pegar', ...(o.sin === false ? {} : { no: 'Sin mango' }) }, { show: ve }), ...[num('dMango', 'Ø del mango', o.dMango || 18, 12, 40), num('hMango', 'Alto del mango', 30, 15, 60, 1), num('dRosca', 'Ø del encaje', o.dRosca || 12, 8, 24)].filter(q => o.largo ? q.k !== 'hMango' : true).map(q => ({ ...q, show: p => ve(p) && p.tirador !== 'no' }))];
const CORT_SELLO = (o = {}) => { const ve = o.siempre ? () => true : p => p.sello; return [...(o.siempre ? [] : [chk('sello', 'Con sello', o.sello ?? true)]), ...[num('relieve', 'Relieve del sello', o.relieve || 2.5, 0.6, 6, 0.1), sel('perfilS', 'Forma del relieve', o.perfilS || 'redondo', { plano: 'Plano', redondo: 'Redondeado', bisel: 'En bisel', cupula: 'Abombado' }), chk('inverS', 'Al revés: se hunde el fondo', false), chk('bordeS', 'Línea en el borde del sello', false), ...(o.siempre ? [] : [num('holgS', 'Holgura con el cortador', 0.8, 0.2, 2, 0.1)]), num('gSello', 'Grosor del sello', 4, 2, 10, 0.5)].map(q => ({ ...q, show: ve })), ...CORT_MANGO(ve), ...[num('mangoX', 'Mover el mango en horizontal', 0, -60, 60, 1), num('mangoY', 'Mover el mango en vertical', 0, -60, 60, 1)].map(q => ({ ...q, show: p => ve(p) && p.tirador !== 'no' && p.afina }))]; };
const CORT_TXT = [txt('textoPared', 'Texto por fuera de la pared (vacío = nada)', ''), num('altoPared', 'Alto de ese texto', 5, 3, 10, 0.5, { show: p => !!p.textoPared }), num('posPared', 'Posición en el contorno', 0, 0, 100, 1, { unit: '%', show: p => !!p.textoPared }), txt('placa', 'Plaquita con nombre en la base (vacío = nada)', ''), num('placaH', 'Alto de la letra de la plaquita', 6, 4, 14, 0.5, { show: p => !!p.placa }), sel('placaS', 'Dónde va la plaquita', 'abajo', { abajo: 'Abajo', arriba: 'Arriba' }, { show: p => !!p.placa })];
const CORT_FIN = [chk('espejo', 'Del revés (en espejo)', false, { show: p => !p.pareja }), chk('pareja', 'Pareja: uno a cada lado', false), chk('verG', 'Ver cómo queda la galleta', true)];
const CORT_HUECO = (d = 'no') => [sel('hueco', 'Agujero en la galleta', d, { ...(d === 'no' ? { no: 'Sin agujero' } : {}), corazon: 'Corazón', circulo: 'Círculo', estrella: 'Estrella', flor: 'Flor' }), num('tamHueco', 'Tamaño del agujero', 25, 10, 60, 1, { unit: '%', show: p => p.hueco !== 'no' }), num('posHueco', 'Posición vertical del agujero', d === 'no' ? 0 : 6, -40, 40, 1, { show: p => p.hueco !== 'no' })];
const CORT = (o = {}) => [...CORT_DIS(o), ...CORT_DENTRO(o), ...CORT_HUECO(o.hueco), ...CORT_SELLO(o), ...CORT_FILO(o), ...CORT_ASA, ...CORT_BASE(o), ...CORT_TXT, ...CORT_FIN];
const mCort = (id, n, d, ps, g) => M(id, n, d, ps, g, { grupo: 'cortador', comunes: ['img', 'texto', 'fuente'], muestras: true });
M('cortador', 'Cortador de galletas', 'Desde un dibujo, una forma, un nombre o tu imagen, con su sello y su mango.', CORT({ modo: 'dibujo', tam: 75 }), p => gCort(p));
M('cort-relieve', 'Cortador que marca', 'Corta la galleta y marca el dibujo de una sola vez.', CORT({ dib: 'osito', dentro: 'marca', sello: false }), p => gCort(p));
M('cortador-hueco', 'Cortador con agujero', 'La galleta sale con un corazón, un círculo o una estrella recortados dentro.', CORT({ modo: 'forma', forma: 'estrella', texto: '', hueco: 'corazon', sello: false, tam: 80 }), p => gCort(p));
M('cort-multi', 'Cortador múltiple', 'El mismo cortador repetido: muchas galletas de una vez.', [...CORT_DIS({ modo: 'forma', forma: 'corazon', texto: '', tam: 45 }), cnt('cols', 'Columnas', 3, 1, 8), cnt('filas', 'Filas', 2, 1, 8), num('sepX', 'Separación', 4, -10, 20, 0.5), chk('intercala', 'Girar uno sí y otro no', false), ...CORT_DENTRO(), ...CORT_FILO(), ...CORT_BASE({ pestana: 3 })], p => gCort({ ...p, sello: false, asa: 'no' }));
M('cort-juego', 'Juego de cortadores', 'Un tema entero, el mismo dibujo en varios tamaños o los dibujos sueltos de tu imagen.', [sel('juego', 'El juego', 'tema', { tema: 'Un tema', tallas: 'Un dibujo en varios tamaños', imagen: 'Los dibujos de tu imagen' }), sel('tema', 'Tema', 'navidad', Object.fromEntries(Object.entries(CORT_TEMA).map(([k, d]) => [k, `${d[0]} (${d[1].length})`])), { show: p => p.juego === 'tema' }), sel('dib', 'Dibujo', 'corazon', CORT_NOM, { mini: 'cortDib', show: p => p.juego === 'tallas' }), cnt('nTallas', 'Cuántos tamaños', 4, 2, 6, { show: p => p.juego === 'tallas' }), num('pasoT', 'Cuánto crece cada uno', 14, 6, 40, 1, { show: p => p.juego === 'tallas' }), img('img', 'Imagen con varios dibujos sueltos', 'sueltos', { show: p => p.juego === 'imagen' }), { ...UMB, show: p => p.juego === 'imagen' }, chk('invierte', 'Invertir la imagen', false, { show: p => p.juego === 'imagen' }), num('anchoImg', 'Lado más largo de toda la imagen', 150, 40, 220, 1, { show: p => p.juego === 'imagen' }), num('tam', 'Lado más largo de cada uno (o del pequeño)', 45, 20, 120, 1, { show: p => p.juego !== 'imagen' }), num('linea', 'Grosor de las líneas', 1.2, 0.8, 4, 0.1, { show: p => p.juego !== 'imagen' }), ...CORT_DENTRO({ dentro: 'marca' }), ...CORT_SELLO({ sello: false }), ...CORT_FILO(), ...CORT_BASE({ pestana: 3 })], p => gCortJuego(p));
M('cort-sandwich', 'Cortador de sándwich', 'Corta el pan, sella los bordes y marca un dibujo encima.', [...CORT_DIS({ dib: 'osito', tam: 85, linea: 2 }), chk('sello', 'Marcar el dibujo en el pan', true), sel('perfilS', 'Forma de las líneas', 'redondo', { plano: 'Plana', redondo: 'Redondeada', bisel: 'En bisel' }, { show: p => p.sello }), num('anchoB', 'Ancho del borde que sella', 6, 3, 12, 0.5), num('hondoS', 'Hueco para el relleno', 8, 3, 20, 0.5), sel('diente', 'Muescas del borde', 'raya', { raya: 'Rayas', punto: 'Puntos', cor: 'Corazones' }), num('tamD', 'Tamaño de las muescas', 2.4, 1, 6, 0.1), num('pasoD', 'Separación de las muescas', 5, 2, 15, 0.5), num('profD', 'Fondo de las muescas', 2, 0.6, 6, 0.2), num('holgS', 'Holgura con el cortador', 0.5, 0.2, 2, 0.1), ...CORT_MANGO(() => true), ...CORT_FILO({ alto: 30, pared: 1.2 }), ...CORT_BASE()], p => gCortSandwich(p));
M('cort-cakepop', 'Molde de cake pops', 'Molde con émbolo que da la forma, marca la cara y lo saca entero, con cuna para que cuajen.', [...CORT_DIS({ dib: 'osito', tam: 42, linea: 1.2 }), chk('sello', 'Marcar el dibujo', true), num('relieve', 'Relieve del dibujo', 2, 0.6, 4, 0.1, { show: p => p.sello }), sel('perfilS', 'Forma del relieve', 'redondo', { plano: 'Plano', redondo: 'Redondeado', bisel: 'En bisel' }, { show: p => p.sello }), num('grosorPop', 'Grosor del cake pop', 18, 8, 35, 1), chk('palo', 'Ranura para el palo', true), num('dPalo', 'Ø del palo', 4, 2, 8, 0.5, { show: p => p.palo }), chk('cuna', 'Con cuna para que cuajen', true), num('largoC', 'Largo de la cuna', 90, 30, 200, 5, { show: p => p.cuna }), num('holgS', 'Holgura del émbolo', 0.5, 0.2, 1.5, 0.1), ...CORT_MANGO(() => true, { sin: false, largo: true, dMango: 24 }), num('alto', 'Altura del molde', 32, 15, 60, 1), num('pared', 'Pared', 1.6, 1.2, 3, 0.1), sel('filo', 'Borde del molde', 'simetrico', { recto: 'Recto', afilado: 'Afilado por fuera', simetrico: 'Afilado por los dos lados', redondo: 'Redondo' }), num('pestana', 'Ancho de la base', 3, 1.5, 8)], p => gCortPop({ punta: 0.8, chaflan: 1.6, ...p }));
M('cort-plantilla', 'Plantilla para decorar', 'Hoja recortada para azúcar glas, cacao, aerógrafo o glasa.', [...CORT_DIS({ dib: 'flor', tam: 24, linea: 1.2 }), sel('que', 'Qué se recorta', 'todo', { todo: 'El dibujo, con sus líneas', silueta: 'Solo la silueta', lineas: 'Solo las líneas' }), sel('reparto', 'Cómo se reparte', 'alterna', { una: 'Una sola vez', recta: 'En cuadrícula', alterna: 'En filas alternas', azar: 'Al azar, como confeti' }), cnt('cols', 'Columnas', 4, 1, 12, { show: p => p.reparto !== 'una' }), cnt('filas', 'Filas', 4, 1, 12, { show: p => p.reparto !== 'una' }), num('sepP', 'Separación', 5, 2, 30, 0.5, { show: p => p.reparto !== 'una' }), cnt('semilla', 'Otra mezcla', 1, 1, 99, { show: p => p.reparto === 'azar' }), num('margenH', 'Margen de la hoja', 10, 4, 40, 1), sel('hoja', 'Hoja', 'cuadrada', { cuadrada: 'Rectangular', redonda: 'Redonda' }), num('gHoja', 'Grosor de la hoja', 0.8, 0.4, 2, 0.1), chk('marco', 'Borde más alto para que no se doble', true), chk('lengua', 'Lengüeta para cogerla', true), chk('islas', 'Sujetar lo de dentro con puentes', true), num('puente', 'Ancho de los puentes', 1.4, 0.8, 4, 0.1, { show: p => p.islas })], p => gCortPlantilla(p));
M('cort-practica', 'Galleta de práctica', 'Una galleta de plástico para ensayar la glasa antes de decorar las de verdad.', [...CORT_DIS({ dib: 'jengibre', tam: 80, linea: 1 }), sel('lineasG', 'Las líneas', 'hondo', { hondo: 'Hundidas', alto: 'En relieve' }), chk('filo2', 'Línea por el borde', false), num('gGalleta', 'Grosor', 5, 2, 10, 0.5), chk('agujero', 'Agujero para colgarla', false), cnt('copias', 'Cuántas', 1, 1, 9)], p => gCortPractica(p));
M('sello-dibujo', 'Sello con la forma del dibujo', 'Sello recortado por el contorno, con mango enroscado: para galletas, fondant, arcilla o jabón.', [...CORT_DIS({ dib: 'gatito', tam: 60 }), ...CORT_SELLO({ siempre: true, perfilS: 'redondo' }), chk('verG', 'Ver cómo queda la galleta', true)], p => gCortSello(p));
M('topper-dibujo', 'Topper con dibujo o imagen', 'Un dibujo nuestro, una forma o tu imagen, con el nombre y sus palitos.', [...CORT_DIS({ dib: 'dino', tam: 85, linea: 1.6 }).filter(q => !['contorno', 'margen'].includes(q.k)), txt('nombreT', 'Nombre (vacío = nada)', 'Leo'), num('altoT', 'Alto del nombre', 20, 8, 50), num('contornoT', 'Contorno', 3, 1, 8, 0.5), chk('relleno', 'Dibujo relleno de color', true), num('grosorT', 'Grosor del fondo', 2, 1.2, 5, 0.2), num('capaT', 'Alto de cada color', 0.8, 0.4, 2, 0.2), sel('palosT', 'Palitos', '1', { 1: 'Uno', 2: 'Dos' }), num('largoP', 'Largo de los palitos', 60, 30, 120), num('anchoP', 'Ancho de los palitos', 5, 3, 10, 0.5)], p => gTopperDib(p));
M('cort-grid', 'Cortador de rectángulos en cuadrícula', 'Corta muchas porciones iguales de una vez.', [cnt('cols', 'Columnas', 4, 1, 10), cnt('filas', 'Filas', 3, 1, 10), num('celdaX', 'Ancho de porción', 30, 10, 80), num('celdaY', 'Alto de porción', 30, 10, 80), num('alto', 'Altura', 18, 8, 30), num('pared', 'Cuchilla', 0.9, 0.6, 1.6, 0.1), num('pestana', 'Refuerzo exterior', 3, 1.5, 6)], p => gCortGrid(p));
const SELLO = (o = {}) => [sel('modo', 'Contenido', o.modo || 'imagen', { imagen: 'Imagen', texto: 'Texto' }), img('img', 'Imagen', 'logo', { show: p => p.modo === 'imagen' }), { ...UMB, show: p => p.modo === 'imagen' }, txt('texto', 'Texto', o.texto || 'Hecho a mano', { show: p => p.modo === 'texto' }), fnt('fuente', 'Fuente', 'pacifico', { show: p => p.modo === 'texto' }),
  ...(o.forma ? [shp(o.forma, ['circulo', 'rect', 'cuadrado', 'corazon', 'flor', 'nube'])] : []), num('diametro', o.forma ? 'Ancho' : 'Diámetro', o.d || 40, 15, 120), ...(o.forma ? [num('alto', 'Alto (rectángulo)', 30, 10, 120)] : []), num('relieve', 'Relieve', o.rel || 2, 0.6, 5, 0.2), chk('bordeSello', 'Borde', o.borde ?? true), chk('mango', 'Mango', o.mango ?? true)];
M('sello-circ', 'Sello circular de imagen', 'Logo o dibujo en espejo para estampar.', SELLO(), p => gSello(p));
M('sello-brig', 'Sello pequeño para dulces', 'Sello de 30 mm para brigadeiros y bombones.', SELLO({ d: 28, rel: 1.4 }), p => gSello(p));
M('sello-letras', 'Sellos de letras y números', 'Un sello por carácter.', [txt('texto', 'Letras / números', 'FELIZ 26'), fnt('fuente', 'Fuente', 'luckiest'), num('tam', 'Tamaño', 18, 10, 35), num('relieve', 'Relieve', 2.5, 1, 5, 0.5)], p => gSello(p, { letras: true }));
M('sello-molde-img', 'Sello de molde desde imagen', 'Para goma EVA, fondant o arcilla.', SELLO({ forma: 'rect', d: 70, rel: 3, mango: false, borde: false }), p => gSello(p));
M('sello-molde-txt', 'Sello de molde desde texto', 'Texto en espejo para marcar.', SELLO({ forma: 'rect', modo: 'texto', d: 80, texto: 'Massa EVA', rel: 3, mango: false, borde: false }), p => gSello(p));

// Letreros
const LET = (o = {}) => [txt('texto', 'Texto', o.texto || 'NOAH'), fnt('fuente', 'Fuente', o.fuente || 'luckiest'), num('ancho', 'Ancho', o.ancho || 150, 50, 240), num('contorno', 'Contorno', 3, 1, 8), ...(o.tres ? [num('contorno2', 'Segundo contorno', 3, 1, 8)] : []), num('alto', 'Altura de letras', o.alto || 6, 1, 20), chk('pie', 'Base plana (para dejarlo de pie)', true)];
M('let-2', 'Letrero de palabra (2 colores)', 'Base de contorno y letras en relieve.', LET(), p => gLetrero(p));
M('let-3', 'Letrero de palabra (3 colores)', 'Base, contorno y letras.', LET({ tres: true, texto: 'CECILIA' }), p => gLetrero(p, { tres: true }));
M('let-offset', 'Letrero con contorno lateral', 'Letras y contorno a la misma base, en dos alturas.', LET({ texto: 'NOAH', alto: 10 }), p => gLetrero(p, { offset: true }));
M('let-sep2', 'Letras separadas (2 colores)', 'Cada letra es una pieza.', [txt('texto', 'Texto', 'ELISA'), fnt('fuente', 'Fuente', 'anton'), num('altura', 'Alto de letra', 50, 20, 150), num('contorno', 'Contorno', 3, 1, 8), num('alto', 'Relieve', 5, 1, 15)], p => gSeparadas(p));
M('let-sep3', 'Letras separadas (3 colores)', 'Letras sueltas con doble contorno.', [txt('texto', 'Texto', 'ELISA'), fnt('fuente', 'Fuente', 'anton'), num('altura', 'Alto de letra', 50, 20, 150), num('contorno', 'Contorno', 2.5, 1, 8), num('contorno2', 'Segundo contorno', 2.5, 1, 8), num('alto', 'Relieve', 5, 1, 15)], p => gSeparadas(p, { tres: true }));
M('let-colocacion', 'Letras con plantilla de colocación', 'Letras sueltas y una plantilla para pegarlas rectas.', [txt('texto', 'Texto', 'fagra'), fnt('fuente', 'Fuente', 'montserrat'), num('altura', 'Alto de letra', 40, 20, 150), num('contorno', 'Contorno', 1.5, 0.5, 6), num('alto', 'Relieve', 4, 1, 15)], p => gSeparadas(p, { plantilla: true }));
M('let-corazon', 'Palabras en 2 líneas con corazón', 'Dos líneas y un corazón.', [txt('texto', 'Línea 1', 'Mamá'), fnt('fuente', 'Fuente 1', 'pacifico'), txt('texto2', 'Línea 2', 'te quiero'), fnt('fuente2', 'Fuente 2', 'pacifico'), num('ancho', 'Ancho', 140, 60, 240), num('contorno', 'Contorno', 3, 1, 8), num('alto', 'Relieve', 3, 1, 10)], p => gDosLineas(p, { corazon: true }));
M('let-2lin-img', 'Letrero 2 líneas con imagen', 'Dos líneas de texto y una imagen.', [txt('texto', 'Línea 1', 'Feliz'), fnt('fuente', 'Fuente 1', 'pacifico'), txt('texto2', 'Línea 2', 'PASCUA'), fnt('fuente2', 'Fuente 2', 'luckiest'), img('img', 'Imagen', 'silueta'), UMB, num('ancho', 'Ancho', 140, 60, 240), num('contorno', 'Contorno', 3, 1, 8), num('alto', 'Relieve', 3, 1, 10)], p => gDosLineas(p, { icono: true }));
M('let-2lin-img3', 'Letrero 2 líneas con imagen (3 colores)', 'Con doble contorno.', [txt('texto', 'Línea 1', 'Camila'), fnt('fuente', 'Fuente 1', 'pacifico'), txt('texto2', 'Línea 2', 'MACHADO'), fnt('fuente2', 'Fuente 2', 'bebas'), img('img', 'Imagen', 'logo'), UMB, num('ancho', 'Ancho', 140, 60, 240), num('contorno', 'Contorno', 2.5, 1, 8), num('contorno2', 'Segundo contorno', 2.5, 1, 8), num('alto', 'Relieve', 3, 1, 10)], p => gDosLineas(p, { icono: true, tres: true }));
M('let-superpuesto', 'Letrero de palabras superpuestas', 'Dos palabras cruzadas.', [txt('texto', 'Palabra 1', 'Pietra'), fnt('fuente', 'Fuente 1', 'luckiest'), txt('texto2', 'Palabra 2', 'manuela'), fnt('fuente2', 'Fuente 2', 'pacifico'), num('escala2', 'Tamaño 2ª palabra', 0.8, 0.4, 1.2, 0.05, { unit: '×' }), num('ancho', 'Ancho', 140, 60, 240), num('borde', 'Contorno', 3.5, 1, 8), num('hBase', 'Grosor base', 3, 2, 6), num('hTexto', 'Relieve', 2, 0.6, 8, 0.2)], p => gSuperpuestos(p, { sinAnilla: true }));
const SOC = [txt('usuario', 'Usuario', 'tumarca'), fnt('fuente', 'Fuente', 'righteous'), num('ancho', 'Ancho', 150, 60, 240), num('contorno', 'Contorno', 3, 1, 8), num('alto', 'Relieve', 3, 1, 10)];
M('soc-2', '@usuario (2 colores)', 'Tu @ con contorno.', SOC, p => gSocial(p));
M('soc-3', '@usuario (3 colores)', 'Tu @ con doble contorno.', SOC, p => gSocial(p, { tres: true }));
M('soc-rect2', '@usuario en placa (2 colores)', 'Tu @ sobre un rectángulo.', SOC, p => gSocial(p, { rect: true }));
M('soc-rect3', '@usuario en placa (3 colores)', 'Rectángulo con fondo.', SOC, p => gSocial(p, { rect: true, tres: true }));
M('soc-qr', '@usuario con código QR', 'Tu @ y el QR al perfil.', [sel('red', 'Red', 'instagram', { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', x: 'X' }), ...SOC], p => gSocial(p, { qr: true }));
const MESA_TAM = num('tamNombre', 'Tamaño del nombre (100 % = lo máximo que cabe)', 100, 30, 100, 5, { unit: '%' });
const MESA_FIN = [cnt('copias', 'Cuántas iguales', 1, 1, 30), area('varios', 'Nombres distintos (opcional: uno por línea o con comas)', ''), sel('impresion', 'Cómo imprimes', 'ams', { ams: 'AMS', una: 'Un cambio de filamento' }, { mini: 'modo', pistas: { una: 'No hace falta AMS: todo lo que sobresale va de un color y cambias el filamento una sola vez.' } })];
M('mesa-placa', 'Placa de nombre con soporte', 'Placa con borde, nombre y cargo, que se apoya inclinada en su soporte. Con logo y QR si quieres.', [
  txt('texto', 'Nombre', 'Aurora Angulo'), fnt('fuente', 'Fuente del nombre', 'lilita'), num('tamNombre', 'Tamaño del nombre', 100, 40, 160, 5, { unit: '%' }),
  txt('texto2', 'Cargo (vacío = sin cargo)', 'Directora creativa'), fnt('fuente2', 'Fuente del cargo', 'montserrat', { show: p => !!p.texto2 || /\|/.test(p.varios) }), num('tamCargo', 'Tamaño del cargo', 100, 40, 200, 5, { unit: '%', show: p => !!p.texto2 || /\|/.test(p.varios) }),
  chk('logo', 'Logo a la izquierda', false), img('img', 'Logo', 'logo', { show: p => p.logo }), { ...UMB, show: p => p.logo }, chk('qr', 'Código QR a la derecha', false), txt('qrTexto', 'Enlace del QR', 'https://taller3d-e15.pages.dev', { show: p => p.qr }),
  num('ancho', 'Ancho de la placa', 180, 80, 240, 1), num('alto', 'Alto de la placa', 50, 30, 120, 1), num('grosor', 'Grosor de la placa', 3, 2, 6, 0.2), num('relieve', 'Relieve de las letras', 1, 0.4, 3, 0.2), num('linea', 'Línea del borde (0 = sin línea)', 1.5, 0, 4, 0.1), num('esquinas', 'Esquinas redondas', 4, 0, 20),
  sel('soporte', 'Soporte', 'bloque', { bloque: 'Un bloque', pies: 'Dos pies a los lados' }), sel('inclina', 'Inclinación hacia atrás', '15', { 5: '5°', 10: '10°', 15: '15°', 20: '20°', 25: '25°', 30: '30°' }), num('holgura', 'Holgura de la ranura (por lado)', 0.2, 0, 0.6, 0.05), ...MESA_FIN], p => gMesaPlaca(p));
M('mesa-bloque', 'Nombre en bloque', 'Tu nombre con contorno suave y la base plana: se aguanta solo en la mesa.', [
  txt('texto', 'Nombre', 'Aurora'), fnt('fuente', 'Fuente', 'lilita'), MESA_TAM, num('ancho', 'Ancho máximo', 180, 60, 240, 1), num('altoMax', 'Alto máximo', 60, 20, 120, 1), num('contorno', 'Contorno', 6, 2, 15), num('grosor', 'Grosor (de delante a atrás)', 14, 6, 40, 1), num('relieve', 'Relieve de las letras', 1, 0.4, 3, 0.2), ...MESA_FIN], p => gMesaBloque(p));
const MESA_HOLG = num('holgura', 'Holgura de las ranuras (por lado)', 0.2, 0, 0.6, 0.05), MESA_FIN1 = MESA_FIN.filter(q => q.k !== 'impresion');
M('mesa-organizador', 'Organizador con nombre', 'Tu nombre es el frente de una caja para bolis, tijeras y rotuladores.', [
  txt('texto', 'Nombre', 'Aurora'), fnt('fuente', 'Fuente', 'lilita'), MESA_TAM, sel('estilo', 'Estilo', 'contorno', { contorno: 'Sigue las letras', encajadas: 'Sigue las letras, con letras encajadas aparte', caja: 'Caja recta, con letras encajadas aparte', grandes: 'Letras grandes delante de la caja' }), sel('simbolo', 'Símbolo detrás del nombre', 'no', mesaSim),
  num('ancho', 'Ancho máximo', 180, 80, 240, 1), num('alto', 'Alto', 75, 30, 140, 1), num('fondo', 'Fondo', 50, 25, 120, 1), num('contorno', 'Contorno o margen', 6, 3, 15, 0.5, { show: p => p.estilo !== 'grandes' }),
  sel('reparto', 'Huecos', 'fila', { fila: 'En fila', dos: 'Dos filas', grande: 'Uno grande a la izquierda', 'grande-d': 'Uno grande a la derecha' }), cnt('huecos', 'Huecos por fila (0 = automático)', 0, 0, 10, { show: p => p.reparto === 'fila' || p.reparto === 'dos' }), num('pared', 'Paredes', 2, 1.2, 5, 0.2),
  num('relieve', 'Relieve de las letras', 1, 0.4, 3, 0.2, { show: p => p.estilo !== 'grandes' }), num('holgura', 'Holgura de las letras (por lado)', 0.15, 0, 0.5, 0.05, { show: p => p.estilo === 'encajadas' || p.estilo === 'caja' }), ...MESA_FIN], p => gMesaOrganizador(p));
M('mesa-letras', 'Letras 3D con base', 'Letras gruesas de pie en una base, con o sin contorno detrás.', [
  txt('texto', 'Nombre', 'Aurora'), fnt('fuente', 'Fuente', 'lilita'), MESA_TAM, num('ancho', 'Ancho máximo', 180, 60, 240, 1), num('altoL', 'Alto de las letras', 30, 12, 90, 1), num('grosorL', 'Grosor de las letras', 6, 4, 20), chk('fondo', 'Contorno detrás de las letras', true), num('contorno', 'Contorno', 4, 2, 12, 0.5, { show: p => p.fondo }), MESA_HOLG, ...MESA_FIN1], p => gMesaLetras(p));
M('mesa-corazon', 'Corazón con nombre y base', 'Un corazón de contorno con el nombre de pie delante y una frase en la base.', [
  txt('texto', 'Nombre', 'Aurora'), fnt('fuente', 'Fuente', 'lilita'), MESA_TAM, num('altoL', 'Alto de las letras', 16, 8, 40, 1), txt('linea', 'Frase de la base (vacío = sin frase)', 'Desde 2026'), fnt('fuenteL', 'Fuente de la frase', 'montserrat', { show: p => !!p.linea }),
  num('ancho', 'Ancho de la base', 180, 80, 240, 1), num('altoC', 'Alto del corazón', 82, 40, 150, 1), num('trazo', 'Grosor del trazo', 7, 4, 15), num('giro', 'Inclinación del corazón', -12, -30, 30, 1, { unit: '°' }), num('mueve', 'Corazón a izquierda / derecha', -15, -100, 100, 1), MESA_HOLG, ...MESA_FIN], p => gMesaCorazon(p));
M('mesa-corazon-base', 'Corazón macizo con base', 'Un corazón macizo en una base pequeña con el nombre delante.', [
  txt('texto', 'Nombre', 'Aurora'), fnt('fuente', 'Fuente', 'lilita'), MESA_TAM, num('ancho', 'Ancho de la base', 70, 40, 160, 1), num('altoC', 'Alto del corazón', 55, 25, 120, 1), num('altoL', 'Alto de las letras', 8, 5, 20), chk('grabado', 'Grabar el nombre en la base', false), num('relieve', 'Relieve de las letras', 1, 0.4, 2, 0.2, { show: p => !p.grabado }), ...MESA_FIN], p => gMesaCorazonBase(p));
/* ---------- adornos con nombre ---------- */
/* plantillas: rellenan varios ajustes de golpe. '*colores' borra los colores cambiados a mano */
const ADO_BASE = { fuente: 'fredoka', base: 'nube', acabado: 'relieve', paleta: 'cielo', icono: 'no', posIco: 'detras', anillo: false, arcoiris: false, linea: 'recto', separa: 'no', formaC: 'redonda', formaL: 'redondo', altoL: 12, margen: 2.6 };
const ADO_PLA = {
  nube: ['Nube clásica', {}], corona: ['Princesa con corona', { paleta: 'princesa', icono: 'corona', fuente: 'lilita' }], pastel: ['Estrella pastel', { paleta: 'pastel', icono: 'estrella', posIco: 'ambos' }], triple: ['Triple borde', { paleta: 'princesa', anillo: true, margen: 3.6, fuente: 'lilita' }], pixel: ['Píxel', { base: 'pixel', paleta: 'pixel', icono: 'corazonP', fuente: 'bungee' }], trueno: ['Trueno', { paleta: 'trueno', icono: 'rayo', fuente: 'luckiest', anillo: true, margen: 3.6 }],
  oro: ['Negro y oro a ras', { base: 'rect', acabado: 'ras', paleta: 'noche', icono: 'destello', posIco: 'delante', fuente: 'russo', altoL: 9 }], fiesta: ['Navidad', { paleta: 'navidad', icono: 'arbol', fuente: 'pacifico' }], amor: ['Con corazón', { paleta: 'uva', icono: 'corazon', fuente: 'chewy' }], arco: ['Letras de colores', { paleta: 'mono', arcoiris: true }], zig: ['Zigzag', { linea: 'zigzag', paleta: 'menta', fuente: 'baloo' }], sola: ['Solo letras', { base: 'sin', paleta: 'chuche', fuente: 'lilita' }] };
const ADO_PLAC = { love: ['Pulsera con corazones', { paleta: 'amor', separa: 'extremos', formaC: 'corazon' }], macaron: ['Cuentas macarón', { paleta: 'macaron', separa: 'ambos', formaC: 'redonda' }], retro: ['Cubos de colores', { paleta: 'mono', formaL: 'cubo', arcoiris: true, paletaL: 1 }], estrellas: ['Cordón de estrellas', { paleta: 'espacio', separa: 'ambos', formaC: 'estrella' }], bloques: ['Bloques y rayas', { paleta: 'chuche', separa: 'entre', formaC: 'rayada', formaL: 'cubo' }], discos: ['Discos', { paleta: 'uva', formaL: 'disco', separa: 'extremos', formaC: 'flor' }] };
const ADO_SOP = { pasante: 'Atravesado a lo largo', vertical: 'De capuchón, en la punta', cruzado: 'Cruzado (la pajita pasa de arriba abajo)', cuentas: 'Cuentas sueltas, una por letra', cable: 'Clip abierto por debajo (cable)' };
const ADO_OBJ = { lapiz: ['Lápiz o boli', 8], pajita: ['Pajita', 10], cordon: ['Cordón o pulsera', 5.5], cable: ['Cable', 4.5] };
const ADO_LISTA = () => [cnt('copias', 'Copias de cada uno', 1, 1, 30), area('varios', 'Lista de nombres (opcional, uno por línea). «Emma 2» = dos copias. «Emma | rosa | corona» cambia color e icono. Con número en el nombre, entre comillas: «"Sam 7"»', ''), chk('autoColor', 'Color distinto para cada nombre de la lista', false, { show: p => !!String(p.varios).trim() }), chk('autoIcono', 'Icono distinto para cada nombre de la lista', false, { show: p => !!String(p.varios).trim() }), chk('porColor', 'Una placa por color de base (ahorra purga)', false, { show: p => !!String(p.varios).trim() })];
const ADO_ESTILO = (o = {}) => [
  fnt('fuente', 'Fuente', o.fuente || 'fredoka', { mini: 'fuente', muestra: 'texto', prueba: 'Leo' }), num('altoL', 'Alto de las letras', o.altoL || 12, 6, 30, 0.5), num('espacio', 'Espacio entre letras', 0.2, -1, 4, 0.1), chk('engrosar', 'Engrosar trazos finos (+0,35 mm)', false), sel('linea', 'Colocación', 'recto', { recto: 'Recto', zigzag: 'Zigzag' }, { show: p => p.soporte !== 'cuentas' }), num('largoMax', 'Largo máximo (0 = sin límite; solo encoge los nombres largos)', 0, 0, 240, 5, { show: p => p.soporte !== 'cuentas' }),
  sel('acabado', 'Letras', 'relieve', { relieve: 'En relieve', ras: 'A ras, de otro color', grabado: 'Grabadas' }, { mini: 'adoAcabado' }), num('relieve', 'Relieve', o.relieve || 1.6, 0.4, 4, 0.2, { show: p => p.acabado === 'relieve' }),
  ...(o.tema ? [] : [sel('base', 'Base', o.base || 'nube', { nube: 'Nube alrededor de las letras', rect: 'Rectángulo', pixel: 'Píxeles', sin: 'Solo letras' }, { mini: 'adoBase', show: p => p.soporte !== 'cuentas' })]), num('margen', 'Margen de la base', 2.6, 1, 8, 0.2, { show: p => p.soporte !== 'cuentas' && p.base !== 'sin' }), sel('formaL', 'Forma de las cuentas con letra', 'redondo', { redondo: 'Redondeada', cubo: 'Cubo', disco: 'Disco' }, { show: p => p.soporte === 'cuentas' }),
  sel('paleta', 'Colores', o.tema ? 'tema' : o.paleta || 'cielo', { ...(o.tema ? { tema: 'Los del tema' } : {}), ...Object.fromEntries(Object.entries(ADO_PAL).map(([k, v]) => [k, v[0]])) }, { mini: 'adoPaleta', alCambiar: () => ['*colores'] }), chk('arcoiris', 'Letras de colores alternos', !!o.arcoiris), chk('anillo', 'Borde de otro color alrededor de las letras', false, { show: p => p.soporte !== 'cuentas' && p.acabado === 'relieve' }),
  sel('icono', 'Icono', o.icono || 'no', ADO_ICO, { mini: 'adoIcono' }), img('logo', 'Tu icono (sale de un color)', 'logo', { show: p => p.icono === 'propio' }), { ...UMB, show: p => p.icono === 'propio' }, sel('posIco', 'Sitio del icono', 'detras', { detras: 'Detrás del nombre', delante: 'Delante', ambos: 'A los dos lados' }, { show: p => p.icono !== 'no' || p.autoIcono }),
  sel('separa', 'Cuentas separadoras', o.separa || 'no', { no: 'Sin cuentas', extremos: 'En los extremos', entre: 'Entre las letras', ambos: 'Extremos y entre letras' }, { show: p => p.soporte === 'cuentas' || p.soporte === 'pasante' || !!p.kit }), sel('formaC', 'Forma de las cuentas separadoras', o.formaC || 'redonda', ADO_CUENTAS, { show: p => p.separa !== 'no' }), num('tamC', 'Tamaño de las cuentas', 100, 70, 160, 5, { unit: '%', show: p => p.separa !== 'no' })];
const ADO_AJUSTE = () => [sel('ajuste', 'Ajuste', 'normal', { justo: 'Justo (agarra)', normal: 'Estándar', holgado: 'Holgado' }), num('pared', 'Pared mínima', 1.6, 1.2, 4, 0.1)];
const ADO_IMP = [sel('impresion', 'Cómo imprimes', 'ams', { ams: 'AMS', una: 'Un cambio de filamento' }, { mini: 'modo', pistas: { una: 'No hace falta AMS: todo lo que sobresale va de un color y cambias el filamento una sola vez.' } }), chk('verRef', 'Ver con el lápiz, la pajita o el cable puesto (solo en la vista)', true)];
const adoAplica = (v, o) => { const q = { ...ADO_BASE, ...o }; delete q.paletaL; Object.assign(v, q); return [...Object.keys(q), '*colores']; };
function mAdorno(id, nombre, desc, o) {
  const pl = o.soporte === 'cuentas' ? ADO_PLAC : ADO_PLA, ini = o.plantilla && !o.tema ? { ...ADO_BASE, ...pl[o.plantilla][1] } : {};
  M(id, nombre, desc, [txt('texto', 'Nombre', o.texto || 'Leo'),
    ...(o.tema ? [] : [sel('plantilla', 'Plantilla (rellena los ajustes)', o.plantilla, Object.fromEntries(Object.entries(o.soporte === 'cuentas' ? { ...ADO_PLAC } : { ...ADO_PLA }).map(([k, v]) => [k, v[0]])), { mini: 'adoPlantilla', alCambiar: v => adoAplica(v, pl[v.plantilla][1]) })]),
    sel('objeto', 'Para', o.objeto || 'lapiz', Object.fromEntries(Object.entries(ADO_OBJ).map(([k, v]) => [k, v[0]])), { alCambiar: v => { v.diam = ADO_OBJ[v.objeto][1]; if (v.objeto === 'cable') v.soporte = 'cable'; else if (v.soporte === 'cable') v.soporte = 'pasante'; return ['diam', 'soporte']; } }),
    sel('soporte', 'Cómo se pone', o.soporte || 'pasante', o.tema ? Object.fromEntries(Object.entries(ADO_SOP).filter(([k]) => k !== 'cuentas')) : ADO_SOP, { mini: 'adoSoporte' }), num('diam', 'Diámetro del lápiz, pajita o cable', ADO_OBJ[o.objeto || 'lapiz'][1], 2, 16, 0.1), ...ADO_AJUSTE(), ...ADO_ESTILO({ ...ini, tema: o.tema }), ...ADO_LISTA(), ...ADO_IMP], p => gAdorno({ base: 'nube', ...p, tema: o.tema || 'no' }));
}
mAdorno('adorno-lapiz', 'Nombre para lápiz o boli', 'Se mete en el lápiz a lo largo o de capuchón, con iconos, bordes y colores.', { texto: 'Leo', plantilla: 'nube' });
mAdorno('adorno-pajita', 'Nombre para pajita', 'La pajita lo cruza o lo atraviesa. Para fiestas, con la lista de invitados.', { texto: 'Vera', plantilla: 'amor', objeto: 'pajita', soporte: 'cruzado' });
mAdorno('adorno-cordon', 'Cuentas con letras (pulsera o cordón)', 'Una cuenta por letra y separadores, para pulseras y cordones de sudadera.', { texto: 'LOVE', plantilla: 'love', objeto: 'cordon', soporte: 'cuentas' });
mAdorno('adorno-cable', 'Etiqueta para cable', 'Se encaja por debajo en el cable del cargador.', { texto: 'USB-C', plantilla: 'oro', objeto: 'cable', soporte: 'cable' });
for (const [t, d, n] of [['dino', 'Un dinosaurio de cuello largo con el nombre en la barriga.', 'Leo'], ['mariposa', 'Alas de colores con el nombre en el cuerpo.', 'Vera'], ['coche', 'Un coche con el nombre en la puerta.', 'Max'], ['arcoiris', 'Arcoíris entre nubes encima del nombre.', 'Alba'], ['helado', 'Helado que gotea, con su cereza.', 'Mia'], ['camiseta', 'Camiseta de deporte con el nombre y el número.', 'Sam 7'], ['santa', 'Gorro de Papá Noel y bastón de caramelo.', 'Noa'], ['nieve', 'Árboles y nieve sobre el nombre.', 'Hugo'], ['lazo', 'Un lazo grande encima del nombre.', 'Lola']])
  mAdorno('adorno-' + t, 'Adorno ' + ADO_TEMAS[t].n.toLowerCase(), d + ' Para lápiz, pajita o cable.', { texto: n, tema: t });
M('adorno-kit', 'Kit de nombre completo', 'Con una lista de nombres: lápiz, pajita, pulsera y cable a juego para cada uno.', [txt('texto', 'Nombre', 'Leo'), ...ADO_LISTA(), chk('agrupa', 'Juntar las piezas de cada persona', true),
  cnt('nLapiz', 'Lápiz: cuántos', 1, 0, 5), num('dLapiz', 'Lápiz: diámetro', 8, 2, 16, 0.1, { show: p => p.nLapiz > 0 }), sel('mLapiz', 'Lápiz: cómo se pone', 'pasante', { pasante: ADO_SOP.pasante, vertical: ADO_SOP.vertical, cuentas: ADO_SOP.cuentas }, { show: p => p.nLapiz > 0 }),
  cnt('nPajita', 'Pajita: cuántas', 1, 0, 5), num('dPajita', 'Pajita: diámetro', 10, 2, 16, 0.1, { show: p => p.nPajita > 0 }), sel('mPajita', 'Pajita: cómo se pone', 'cruzado', { pasante: ADO_SOP.pasante, cruzado: ADO_SOP.cruzado, cuentas: ADO_SOP.cuentas }, { show: p => p.nPajita > 0 }),
  cnt('nCordon', 'Pulsera o cordón: cuántos', 1, 0, 5), num('dCordon', 'Pulsera o cordón: diámetro', 5.5, 2, 16, 0.1, { show: p => p.nCordon > 0 }), sel('mCordon', 'Pulsera o cordón: tipo', 'cuentas', { cuentas: ADO_SOP.cuentas, pasante: 'De una pieza' }, { show: p => p.nCordon > 0 }),
  cnt('nCable', 'Cable: cuántos', 1, 0, 5), num('dCable', 'Cable: diámetro', 4.5, 2, 16, 0.1, { show: p => p.nCable > 0 }), ...ADO_AJUSTE(), sel('tema', 'Tema', 'no', { no: 'Sin tema', ...Object.fromEntries(Object.entries(ADO_TEMAS).map(([k, v]) => [k, v.n])) }), ...ADO_ESTILO({ separa: 'extremos', icono: 'corazon' }).map(q => q.k === 'paleta' ? { ...q, opts: { ...q.opts, tema: 'Los del tema' } } : ['separa', 'formaL', 'linea', 'largoMax', 'base', 'margen', 'anillo'].includes(q.k) ? { ...q, show: undefined } : q), ...ADO_IMP], p => gAdornoKit(p));
M('adorno-cuentas', 'Cuentas separadoras sueltas', 'Una placa solo de cuentas: elige forma, color y cantidad.', [num('diam', 'Diámetro del cordón', 5.5, 2, 16, 0.1), ...ADO_AJUSTE(), num('tamC', 'Tamaño', 100, 70, 160, 5, { unit: '%' }),
  ...[['redonda', 'amarillo', 10], ['corazon', 'rojo', 6], ['estrella', 'azul', 0], ['flor', 'rosa', 0]].flatMap(([f, c, n], i) => [cnt('n' + (i + 1), `Tipo ${i + 1}: cuántas`, n, 0, 40), sel('f' + (i + 1), `Tipo ${i + 1}: forma`, f, ADO_CUENTAS, { show: p => p['n' + (i + 1)] > 0 }), sel('c' + (i + 1), `Tipo ${i + 1}: color`, c, Object.fromEntries(Object.keys(ADO_COL).map(k => [k, k[0].toUpperCase() + k.slice(1)])), { show: p => p['n' + (i + 1)] > 0 })])], p => gAdornoCuentas(p));
M('adorno-prueba', 'Prueba de agujero', 'Tira con tres agujeros para saber qué ajuste entra bien antes de hacer muchos.', [num('diam', 'Diámetro del lápiz, pajita o cable', 8, 2, 16, 0.1), num('pared', 'Pared mínima', 1.6, 1.2, 4, 0.1), chk('cable', 'Con la ranura del clip de cable', false)], p => gAdornoPrueba(p));
/* ---------- San Valentín y parejas ---------- */
/* estilos: rellenan forma, borde, dibujo, fondo, letras y colores. [grupo, nombre, ajustes] */
const AMO_EST0 = { forma: 'redondo', borde: 'no', dibujo: 'no', posDib: 'izq', fondo: 'no', fuente: 'pacifico', fuente2: 'dmserif', paleta: 'estilo', tamDib: 100, mayus: false };
/* el cuarto dato son sus colores, en el mismo orden que AMO_PAL */
const AMO_EST = {
  clasico: ['Sencillos', 'Rojo clásico', { forma: 'corazon' }, 'D9304C FFFFFF FFFFFF F2A7B0 FBE4E8 7FA668'],
  suave: ['Sencillos', 'Rosa con borde', { forma: 'corazon', borde: 'fina', fuente: 'dancing' }, 'FBE4E8 A8324A D9536B E8A0A8 FFFFFF 8FA68E'],
  letras: ['Sencillos', 'Solo los nombres', { forma: 'contorno' }, 'FFFFFF D9304C F2A7B0 D9B26A FBE4E8 8FA68E'],
  confeti: ['Sencillos', 'Corazoncitos', { fondo: 'corazones', fuente: 'lobster' }, 'FFFFFF 8E2338 D9304C F2A7B0 F8E4E6 E8748A'],
  flecha: ['Sencillos', 'Flechazo', { forma: 'piedra', dibujo: 'flecha', fuente: 'courgette' }, 'FFFFFF 2B3142 D9304C F2A7B0 FBE4E8 8FA68E'],
  margaritas: ['Sencillos', 'Margarita', { dibujo: 'margarita', fuente: 'chewy', fuente2: 'chewy' }, 'F6B8C2 7A1F40 D9536B F6C945 FFFFFF 7FA668'],
  carta: ['Amor', 'Carta de amor', { forma: 'entrada', dibujo: 'carta', fuente: 'dancing' }, 'E8748A FFFFFF D9304C F5CFDA FFFFFF 8FA68E'],
  esquinas: ['Amor', 'Corazones en las esquinas', { fondo: 'esq-corazones', fuente: 'lobster' }, 'FFFFFF 8E2338 D9304C F2A7B0 F8E4E6 E8748A'],
  beso: ['Amor', 'Un beso', { forma: 'piedra', dibujo: 'beso', fuente: 'lobster' }, 'F9C6D0 7A1F3B D9304C E8748A FFFFFF 8FA68E'],
  llave: ['Amor', 'La llave', { forma: 'capsula', borde: 'fina', dibujo: 'llave', fuente: 'courgette' }, '7A1F3A F6E7C7 F2A7B9 D9A93F FFFFFF 8FA68E'],
  ramo: ['Flores', 'Ramo', { forma: 'arco', dibujo: 'ramo', fuente: 'vibes' }, 'FFF8F4 6B2340 D9536B E9C9A8 F8E3E4 86A483'],
  rosaleda: ['Flores', 'Rosaleda', { fondo: 'esq-rosas', fuente: 'vibes' }, 'FFFBF7 6B2340 D9798B F2C2CC F8E3E4 86A483'],
  rosa: ['Flores', 'Una rosa', { forma: 'hoja', dibujo: 'rosa', fuente: 'lobster' }, 'FFFFFF 7A1F2E C2324A E8A0A8 F6C3CB 5E8A5A'],
  ramas: ['Flores', 'Ramas verdes', { fondo: 'esq-eucalipto', fuente: 'vibes' }, 'FFFFFF 334A3A 7F9F8B B9C9B3 EDF3EA 7F9F8B'],
  tulipan: ['Flores', 'Tulipán', { forma: 'ovalo', dibujo: 'tulipan', fuente: 'courgette' }, 'F4E9F7 4B2A5F A94FB0 C98AD0 FFFFFF 7FA668'],
  girasol: ['Flores', 'Girasol', { borde: 'fina', dibujo: 'girasol' }, 'FBF1DA 5A3A22 D9A030 F2B02E FFFFFF 6E8F4E'],
  osito: ['Tiernos', 'Osito', { forma: 'feston', dibujo: 'osito', fuente: 'chewy', fuente2: 'chewy' }, 'FFF1E2 6B3F1F D9304C C79A6B FFFFFF 8FA68E'],
  pajaros: ['Tiernos', 'Pajaritos', { forma: 'nube', dibujo: 'pajaros', fuente: 'courgette' }, 'DDEFF6 1B4A63 D95368 5B93BB FFFFFF 8FA68E'],
  pinguinos: ['Tiernos', 'Pingüinos', { dibujo: 'pinguinos', fuente: 'bagel', fuente2: 'bagel' }, 'BFE0F0 22304F D9304C F0A24F FFFFFF 8FA68E'],
  globo: ['Tiernos', 'Globo', { forma: 'nube', dibujo: 'globo' }, 'FFFFFF 7A1F40 E84368 F2A7B0 FFFFFF 8FA68E'],
  negro: ['Elegantes', 'Negro y oro', { forma: 'placa', borde: 'doble', fuente: 'dmserif' }, '1E2126 D9A93F D9A93F EED08A FFFFFF 8FA68E'],
  infinito: ['Elegantes', 'Infinito', { forma: 'placa', borde: 'fina', dibujo: 'infinito', posDib: 'arriba', fuente: 'vibes' }, 'FFFFFF 343A42 C2324A D9B26A F3F0E7 8FA68E'],
  vino: ['Elegantes', 'Vino tinto', { forma: 'cortada', borde: 'doble', fuente: 'vibes' }, '6E1629 F3D9C8 E2B86A E2B86A FFFFFF 8FA68E'],
  anillos: ['Elegantes', 'Alianzas', { forma: 'ovalo', borde: 'fina', dibujo: 'anillos', fuente: 'dancing' }, 'FFFFFF 343A42 D9A24A E3B667 F3F0E7 9CCFE3'],
  puntilla: ['Elegantes', 'Puntilla', { forma: 'feston', borde: 'doble', fuente: 'vibes' }, 'FFFFFF A5677D E3A9B5 D9B26A F8ECEF 8FA68E'],
  estrellada: ['Elegantes', 'Noche de estrellas', { fondo: 'estrellas', fuente: 'lobster' }, '1B2A52 FFFFFF F8627E F6C94E DDE6F5 8FB7DE'],
  latido: ['Divertidos', 'Latido', { dibujo: 'latido', posDib: 'arriba', fuente: 'lilita', fuente2: 'lilita' }, '22252B FFFFFF F03E55 F2A7B0 F8E4E6 8FA68E'],
  retro: ['Divertidos', 'Años setenta', { forma: 'piedra', dibujo: 'corazon', posDib: 'ambos', fuente: 'bagel', fuente2: 'bagel' }, 'F28C55 FFFFFF D9304C F6C945 FFF3D0 D95368'],
  brindis: ['Divertidos', 'Brindis', { borde: 'ancha', dibujo: 'copas', fuente: 'lobster' }, '22283A F0C76B F0C76B F0C76B FFFFFF E85965'],
  mar: ['Divertidos', 'Junto al mar', { fondo: 'olas' }, 'FDF3E1 12395F 2F86B5 8CCCD8 FFFFFF 2F86B5'] };
const AMO_FVELA = ['redondo', 'capsula', 'feston', 'entrada', 'placa', 'cortada'];
const AMO_ESTK = Object.keys(AMO_EST0), AMO_COMUN = ['nombre1', 'nombre2', 'union', 'linea2', 'estilo', 'filas', 'impresion', 'holgura', 'prof', 'formaM', 'formaV', 'img', 'umbral', ...AMO_ESTK];
/* lo que comparten los regalos y los recuerdos: colocar los textos, un solo color y separar las letras */
const recSit = { k: 'sitio', label: 'Colocar los textos a mano', type: 'sitio', def: {} }, amoLibre = { ...recSit, label: 'Modo libre: mueve los textos y añade más' }, recUno = chk('uno', 'Todo de un solo color (sin AMS)', false), recEsp = num('espacio', 'Separación entre letras', 0, -10, 60, 1, { unit: '%' });
const amoAplica = v => { const q = { ...AMO_EST0, ...(AMO_EST[v.estilo] || AMO_EST.clasico)[2] }; q.formaM = ['redondo', 'feston', 'entrada', 'placa', 'cortada'].includes(q.forma) ? q.forma : 'redondo'; q.formaV = AMO_FVELA.includes(q.forma) ? q.forma : 'redondo'; Object.assign(v, q); return [...Object.keys(q), '*colores']; };
const amoOps = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
/* o.def: lo que cambia de serie; o.forma: 'libre' (la del estilo), o lista propia con su clave; o.sin: controles que no pintan nada en ese regalo */
/* tamaño en %: agranda o encoge a la vez todas las medidas del regalo, que se siguen pudiendo tocar una a una en mm. En _tam se guarda de cuánto partía cada una para no perder decimales */
const AMO_TAM = ['ancho', 'alto', 'altoMax', 'notaW', 'notaH'];
function amoTamano(medidas) {
  const ms = medidas.filter(q => AMO_TAM.includes(q.k)); if (!ms.length) return null;
  const lo = Math.max(50, Math.ceil(Math.max(...ms.map(q => q.min / q.def * 100)))), hi = Math.min(200, Math.floor(Math.min(...ms.map(q => q.max / q.def * 100))));
  return num('tam', 'Tamaño (cambia todas las medidas a la vez)', 100, lo, hi, 1, { unit: '%', alCambiar: (v, antes) => { const t = v._tam || {}, n = {}; for (const q of ms) { const b = t[q.k] && t[q.k][1] === v[q.k] ? t[q.k][0] : v[q.k] * 100 / (antes || 100); v[q.k] = Math.max(q.min, Math.min(q.max, Math.round(b * v.tam / 10) / 10)); n[q.k] = [b, v[q.k]]; } v._tam = n; return ms.map(q => q.k); } });
}
function amoParams(o = {}) {
  const est = o.estilo || 'clasico', d = { nombre1: 'Emma', nombre2: 'Noah', union: 'amp', linea2: 'Desde 2019', filas: 'auto', ...AMO_EST0, ...AMO_EST[est][2], ...o.def }, sin = new Set(o.sin || []), con = p => p.dibujo !== 'no';
  const l = [txt('nombre1', 'Primer nombre', d.nombre1), txt('nombre2', 'Segundo nombre (vacío = uno solo)', d.nombre2), sel('union', 'Entre los nombres', d.union, { amp: '&', mas: '+', cor: '♥', y: 'y', no: 'Nada' }), txt('linea2', 'Segunda línea (vacío = sin ella)', d.linea2), ...(o.antes || []),
    sel('estilo', 'Estilo (rellena todo lo de abajo)', est, Object.fromEntries(Object.entries(AMO_EST).map(([k, v]) => [k, v[1]])), { alCambiar: v => { const ks = amoAplica(v); if (o.marco) v.posDib = 'izq'; return ks; }, mini: 'estilo', grupos: Object.fromEntries(Object.entries(AMO_EST).map(([k, v]) => [k, v[0]])) }), ...(o.formas ? [sel(o.formas[0], 'Forma', o.formas[1], amoOps(AMO_FORMAS, [o.formas[1], ...o.formas[2].filter(k => k !== o.formas[1])]), { mini: 'forma' })] : sin.has('forma') ? [] : [sel('forma', 'Forma', d.forma, AMO_FORMAS, { mini: 'forma' })]),
    sel('borde', 'Línea en el borde', d.borde, { no: 'Sin línea', fina: 'Fina', ancha: 'Ancha', doble: 'Doble' }, { mini: 'borde' }), sel('dibujo', 'Dibujo', d.dibujo, { no: 'Sin dibujo', ...Object.fromEntries(Object.entries(AMO_DIB).map(([k, v]) => [k, v[0]])), propio: 'Tu logo o imagen' }, { mini: 'dibujo' }), img('img', 'Tu logo o imagen (PNG, JPG o SVG)', 'logo', { show: p => p.dibujo === 'propio' }), { ...UMB, show: p => p.dibujo === 'propio' },
    sel('posDib', 'Sitio del dibujo', d.posDib, { izq: 'A la izquierda', ambos: 'A los dos lados', arriba: 'Arriba', abajo: 'Abajo' }, { show: con }), sel('fondo', 'Fondo y esquinas', d.fondo, AMO_FONDO, { mini: 'fondo' }), num('tamDib', 'Tamaño del dibujo y de las esquinas', d.tamDib, 40, 200, 5, { unit: '%', show: p => con(p) || /^esq-/.test(p.fondo) }), ...(o.sobre ? [chk('sobresale', 'Las esquinas sobresalen de la placa', true, { show: p => /^esq-/.test(p.fondo) && p[o.formas ? o.formas[0] : 'forma'] !== 'contorno' })] : []),
    fnt('fuente', 'Fuente de los nombres', d.fuente, { mini: 'fuente', muestra: 'nombre1', prueba: 'Emma' }), sel('filas', 'Nombres', d.filas, { auto: 'Como quepan más grandes', una: 'En una línea', tres: 'Uno debajo de otro' }), num('tamNombre', 'Tamaño de los nombres (100 % = lo máximo que cabe)', 100, 40, 100, 5, { unit: '%' }), chk('mayus', 'En mayúsculas', d.mayus), recEsp, fnt('fuente2', o.fuente2 || 'Fuente de la segunda línea', d.fuente2, { mini: 'fuente', muestra: sin.has('linea2') ? '' : 'linea2', prueba: 'Desde 20' }), num('tamLinea2', 'Tamaño de la segunda línea', 100, 50, 200, 5, { unit: '%' }),
    sel('paleta', 'Colores', d.paleta, { estilo: 'Los del estilo', ...Object.fromEntries(Object.entries(AMO_PAL).map(([k, v]) => [k, v[0]])) }, { alCambiar: () => ['*colores'], mini: 'paleta' }),
    amoLibre, sel('impresion', 'Cómo imprimes', 'ams', { ams: 'AMS', una: 'Un cambio de filamento', ...(o.sinUno ? {} : { uno: 'Un solo color' }), ...(o.sinSueltas ? {} : { sueltas: 'Piezas sueltas' }) }, { mini: 'modo', pistas: { uno: 'Todo del mismo color, sin AMS y sin cambiar nada: el diseño queda en relieve.', una: 'No hace falta AMS: son dos colores y cambias el filamento una sola vez en toda la placa.', sueltas: 'Cada color se imprime en su placa y las piezas se meten en sus huecos. Mejor con letras grandes.' } }),
    num('holgura', 'Holgura de lo que encaja (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿Entra muy justo? Súbela. ¿Baila? Bájala.', ...o.holgura }), ...(o.sinSueltas ? [] : [num('prof', 'Profundidad del hueco', 0.8, 0.4, 2, 0.1, { show: p => p.impresion === 'sueltas' })]), amoTamano(o.medidas || []), ...(o.medidas || []), num('grosor', o.nomGrosor || 'Grosor', o.grosor || 3, o.grosorMin || 2, 8, 0.2), num('relieve', 'Altura del diseño', 0.8, 0.4, 3, 0.2), ...(sin.has('copias') ? [] : [cnt('copias', 'Cuántos iguales', o.copias || 1, 1, 12)])];
  return [...l.filter(q => q && !sin.has(q.k)), ...(sin.has('img') ? [img('img', 'Tu logo o imagen', 'logo', { show: () => false }), { ...UMB, show: () => false }] : [])];
}
const mAmor = (id, n, d, o, g) => M(id, n, d, amoParams(o), p => { AMO_S.n = 0; return K.separa((+p.espacio || 0) / 100, () => g({ ...AMO_EST0, nombre1: '', nombre2: '', linea2: '', union: 'amp', filas: 'auto', ...p })); }, { grupo: 'amor', comunes: o.marco ? AMO_COMUN.filter(k => k !== 'posDib') : AMO_COMUN, muestras: true });
const AMO_SOLOPIEZAS = { show: p => p.impresion === 'sueltas' }, AMO_RECTAS = ['redondo', 'feston', 'arco', 'entrada', 'placa', 'cortada'], AMO_SINARCO = AMO_RECTAS.filter(k => k !== 'arco'), AMO_CERRADAS = Object.keys(AMO_FORMAS).filter(k => k !== 'contorno');
/* al cambiar de foto, el marco vuelve a lo justo; si se pide menos de lo que hace falta, se queda en el mínimo */
const amoPfoto = (rej, fotos = Object.keys(AMO_FOTO)) => { const m = v => amoMarcoMin(v, rej), aj = v => { const q = m(v); v.marcoW = q.W; v.marcoH = q.H; return ['marcoW', 'marcoH']; };
  return [sel('foto', 'Tu foto', 'insta', Object.fromEntries(fotos.map(k => [k, AMO_FOTO[k][0]])), { alCambiar: aj }), num('fotoW', 'Ancho de la foto', 70, 30, 200, 1, { show: p => p.foto === 'propia', alCambiar: aj }), num('fotoH', 'Alto de la foto', 100, 30, 200, 1, { show: p => p.foto === 'propia', alCambiar: aj }), chk('tumbada', 'Foto apaisada', false, { alCambiar: aj }), sel('ventana', 'Ventana', 'recta', { corazon: 'Corazón', recta: 'Recta', arco: 'Arco', ovalo: 'Óvalo' }, { mini: 'ventana' })]; };
const amoPmarco = (rej, pared) => { const d = amoMarcoMin({ foto: 'insta', nombre1: 'Emma' }, rej); return [num('marcoW', 'Ancho del marco', d.W, 40, 250, 1, { alCambiar: v => { v.marcoW = Math.max(v.marcoW, amoMarcoMin(v, rej).W); return ['marcoW']; } }), num('marcoH', 'Alto del marco', d.H, 40, 250, 1, { pista: (pared ? 'Sin contar la anilla.' : 'Sin contar la base.') + ' El tamaño de la foto se elige arriba, en «Tu foto».', alCambiar: v => { v.marcoH = Math.max(v.marcoH, amoMarcoMin(v, rej).H); return ['marcoH']; } })]; };
mAmor('amor-corazon', 'Corazón con nombres', 'Un corazón (o la forma que quieras) con los dos nombres. Con anilla para una cinta si la pides.', { sobre: true, formas: ['formaC', 'corazon', Object.keys(AMO_FORMAS)], medidas: [num('ancho', 'Ancho', 100, 40, 220, 1), num('alto', 'Alto', 80, 30, 220, 1, { show: p => p.formaC !== 'corazon' }), chk('cinta', 'Anilla para una cinta', false), num('dCinta', 'Ø del agujero', 5, 3, 12, 0.5, { show: p => p.cinta })], holgura: AMO_SOLOPIEZAS }, p => gAmorCorazon(p));
mAmor('amor-llavero', 'Llavero de pareja', 'Llavero con los dos nombres y un dibujo.', { estilo: 'latido', sobre: true, medidas: [num('ancho', 'Ancho', 58, 30, 120, 1), num('alto', 'Alto', 36, 18, 100, 1), sel('agujero', 'Agujero', 'izq', { izq: 'Izquierda', der: 'Derecha', arriba: 'Arriba' }), num('dAg', 'Ø del agujero', 4.5, 3, 8, 0.5)], holgura: AMO_SOLOPIEZAS }, p => gAmorLlavero(p));
mAmor('amor-partido', 'Corazón partido', 'Dos llaveros, uno para cada uno, que juntos forman un corazón.', { estilo: 'suave', sin: ['union', 'filas', 'posDib', 'forma'], def: { borde: 'no' }, medidas: [num('ancho', 'Ancho del corazón entero', 92, 50, 180, 1), num('dAg', 'Ø del agujero', 4.5, 3, 8, 0.5), chk('dosColores', 'La segunda mitad de otro color', false)] }, p => gAmorPartido({ ...p, filas: 'una' }));
mAmor('amor-cartel', 'Cartel de pie', 'Placa con los nombres que se mete en una base.', { sobre: true, estilo: 'osito', medidas: [num('ancho', 'Ancho', 122, 60, 220, 1), num('alto', 'Alto', 84, 40, 200, 1)] }, p => gAmorCartel(p));
mAmor('amor-love', 'Letrero LOVE', 'Una palabra grande con un corazón y los nombres debajo. La palabra la eliges tú.', { estilo: 'clasico', def: { paleta: 'blanco' }, sin: ['forma', 'borde', 'dibujo', 'img', 'umbral', 'posDib', 'tamDib', 'fondo', 'filas'], antes: [txt('palabra', 'Palabra grande (♥ es un corazón)', 'L♥VE'), chk('otraFuente', 'La palabra con otra fuente', false), fnt('fuenteP', 'Fuente de la palabra', 'lilita', { mini: 'fuente', prueba: 'LOVE', show: p => p.otraFuente }), chk('corOtro', 'Corazón de otro color', false)], medidas: [num('ancho', 'Ancho', 150, 80, 230, 1), num('altoMax', 'Alto máximo de la palabra', 60, 20, 120, 1), num('contorno', 'Contorno', 2.8, 1.6, 10, 0.2)] }, p => gAmorLove(p));
mAmor('amor-foto', 'Marco de foto de pie', 'Una foto detrás de una ventana recta, de corazón, de arco u ovalada, con los nombres debajo y base.', { sobre: true, marco: true, def: { posDib: 'izq' }, estilo: 'rosaleda', formas: ['formaM', 'redondo', AMO_RECTAS], antes: amoPfoto([1, 1]), medidas: amoPmarco([1, 1]), grosorMin: 3 }, p => gAmorFoto(p, { rej: [1, 1], pie: true }));
mAmor('amor-foto-duo', 'Marco para dos fotos', 'Dos fotos juntas, con base.', { sobre: true, marco: true, def: { posDib: 'izq' }, estilo: 'ramas', formas: ['formaM', 'redondo', AMO_SINARCO], antes: amoPfoto([2, 1]), medidas: amoPmarco([2, 1]), grosorMin: 3 }, p => gAmorFoto(p, { rej: [2, 1], pie: true }));
mAmor('amor-foto-pared', 'Marco de pared', 'Marco con anilla para colgarlo.', { sobre: true, marco: true, def: { posDib: 'izq' }, estilo: 'latido', formas: ['formaM', 'redondo', AMO_RECTAS], antes: amoPfoto([1, 1]), medidas: [...amoPmarco([1, 1], true), num('dAg', 'Ø del agujero de la anilla', 4, 3, 10, 0.5)], grosorMin: 3 }, p => gAmorFoto(p, { rej: [1, 1], anilla: true }));
mAmor('amor-foto-cuatro', 'Marco para cuatro fotos', 'Cuatro fotos en cuadrícula, con anilla para colgarlo.', { sobre: true, marco: true, def: { posDib: 'izq' }, estilo: 'confeti', formas: ['formaM', 'redondo', AMO_SINARCO], antes: amoPfoto([2, 2], ['insta', 'f6', 'propia']), medidas: [...amoPmarco([2, 2], true), num('dAg', 'Ø del agujero de la anilla', 4, 3, 10, 0.5)], grosorMin: 3 }, p => gAmorFoto(p, { rej: [2, 2], anilla: true }));
mAmor('amor-vela', 'Portavelas LED', 'Un bloque con el hueco para una vela de té LED y los nombres al lado.', { sobre: true, estilo: 'llave', formas: ['formaV', 'capsula', AMO_FVELA], nomGrosor: 'Grosor del suelo, debajo de la vela', medidas: [num('ancho', 'Ancho', 132, 110, 240, 1), num('alto', 'Fondo', 58, 48, 120, 1), num('dVela', 'Ø de la vela LED', 38, 30, 60, 0.5, { pista: 'El hueco se hace 2 mm más ancho.' }), num('hVela', 'Cuánto se hunde la vela', 10, 4, 25, 0.5), cnt('velas', 'Cuántas velas', 1, 1, 3)] }, p => gAmorVela(p));
mAmor('amor-fecha', 'Nuestra fecha', 'La hoja del calendario de vuestro mes, con un corazón en el día. En 11 idiomas.', { estilo: 'suave', sobre: true, def: { fuente: 'pacifico', fuente2: 'dmserif' }, formas: ['formaM', 'redondo', AMO_RECTAS], sin: ['linea2', 'tamLinea2', 'filas', 'posDib'], fuente2: 'Fuente del mes', antes: [fec('fecha', 'Vuestro día', '2027-02-14'), sel('idioma', 'Idioma', 'es', Object.fromEntries(Object.entries(AMO_MES).map(([k, v]) => [k, v[0]]))), chk('lunes', 'La semana empieza en lunes', true)], medidas: [num('ancho', 'Ancho', 106, 70, 196, 1)] }, p => gAmorFecha(p));
mAmor('amor-rosa', 'Flor eterna', 'Una rosa (o el dibujo que quieras) de pie en su base, con los nombres en una cinta.', { estilo: 'rosa', sin: ['forma', 'posDib', 'fondo', 'filas'], medidas: [num('alto', 'Alto de la flor', 176, 100, 230, 1), num('ancho', 'Ancho de la cinta', 84, 50, 200, 1)] }, p => gAmorRosa(p));
mAmor('amor-candado', 'Candado de amor', 'Un candado de adorno con los nombres.', { estilo: 'llave', sobre: true, def: { borde: 'no', dibujo: 'corazon' }, sin: ['forma', 'posDib'], antes: [sel('cuerpo', 'Forma del candado', 'redondo', amoOps(AMO_FORMAS, ['redondo', 'corazon', 'capsula', 'cortada', 'placa', 'circulo']))], medidas: [num('ancho', 'Ancho', 88, 35, 160, 1), num('alto', 'Alto del cuerpo, sin el arco', 68, 28, 140, 1, { show: p => p.cuerpo !== 'corazon' })], holgura: AMO_SOLOPIEZAS }, p => gAmorCandado(p));
const amoRellena = (k, dest, L) => sel(k, 'Rellenar con ideas', 'mias', { mias: 'Las escribo yo', ...Object.fromEntries(Object.entries(L).map(([q, v]) => [q, v[0]])) }, { alCambiar: v => { if (!L[v[k]]) return []; v[dest] = L[v[k]][1].join('\n'); return [dest]; } });
mAmor('amor-caja', 'Caja de razones', 'Caja con tapa corredera llena de notas con tus motivos. Crece con las notas.', { estilo: 'confeti', sin: ['forma', 'copias', 'grosor'], fuente2: 'Fuente de la segunda línea y las notas', antes: [amoRellena('ideas', 'razones', AMO_RAZ), area('razones', 'Tus razones (una por línea, hasta 60)', AMO_RAZ.pareja[1].slice(0, 12).join('\n'))], medidas: [num('notaW', 'Ancho de la nota', 60, 40, 120, 1), num('notaH', 'Alto de la nota', 36, 24, 90, 1)] }, p => gAmorCaja(p));
mAmor('amor-vales', 'Vales de regalo', 'Un vale por línea: desayuno en la cama, un masaje, lo que quieras.', { estilo: 'carta', sin: ['nombre1', 'nombre2', 'union', 'linea2', 'filas', 'tamLinea2', 'copias', 'mayus', 'forma'], holgura: AMO_SOLOPIEZAS, fuente2: 'Fuente del texto', antes: [txt('titulo', 'Título', 'Vale por'), amoRellena('ideas', 'vales', AMO_VALE), area('vales', 'Vales (uno por línea, hasta 60)', AMO_VALE.pareja[1].slice(0, 6).join('\n'))], medidas: [num('ancho', 'Ancho', 92, 60, 150, 1), num('alto', 'Alto', 48, 30, 100, 1)], grosorMin: 1.2 }, p => gAmorVales(p));
mAmor('amor-qr', 'Cartel con QR', 'Vuestra canción, un vídeo o un álbum: se abre con el móvil.', { sinUno: true, estilo: 'latido', sobre: true, formas: ['formaM', 'arco', AMO_RECTAS], sin: ['nombre1', 'nombre2', 'union', 'linea2', 'filas', 'tamLinea2', 'posDib', 'mayus'], sinSueltas: true, fuente2: 'Fuente de abajo', antes: [txt('url', 'Enlace', 'https://taller3d-e15.pages.dev'), txt('arriba', 'Encima del código', 'Nuestra canción'), txt('abajo', 'Debajo del código', 'Escanéame')], medidas: [num('ancho', 'Ancho', 110, 70, 200, 1)] }, p => gAmorQR(p));
/* ---------- Carteles de bebé ---------- */
const BEB_COMUN = ['nombre', 'img', 'iconos', 'estilo', 'fuente', 'fuente2', 'fuenteL', 'paleta', 'donde', 'dAg', 'impresion', 'holgura', 'prof', 'tam', 'lado', 'grosor', 'relieve'];
function bebParams(textos, est, iconos) {
  const f = BEB_EST[est][2], letra = p => /^letra/.test(p.estilo);
  return [...textos, ...(iconos ? [chk('iconos', 'Iconos pequeños junto a los datos', true)] : []),
    sel('estilo', 'Estilo', est, Object.fromEntries(Object.entries(BEB_EST).map(([k, v]) => [k, v[1]])), { alCambiar: v => { const q = bebEst(v)[2]; v.fuente = q[0]; v.fuente2 = q[1]; v.paleta = 'estilo'; return ['fuente', 'fuente2', 'paleta', '*colores']; }, mini: 'bebe', grupos: Object.fromEntries(Object.entries(BEB_EST).map(([k, v]) => [k, v[0]])) }),
    fnt('fuente', 'Fuente del nombre', f[0], { mini: 'fuente', muestra: 'nombre', prueba: 'Emma' }), fnt('fuente2', 'Fuente de la letra pequeña', f[1], { mini: 'fuente', prueba: '12.12.2026' }), fnt('fuenteL', 'Fuente de la inicial grande', 'dmserif', { mini: 'fuente', prueba: 'E', show: letra }),
    sel('paleta', 'Colores', 'estilo', { estilo: 'Los del estilo', ...Object.fromEntries(Object.entries(BEB_PAL).map(([k, v]) => [k, v[0]])) }, { alCambiar: () => ['*colores'], mini: 'bebPaleta' }),
    sel('donde', 'Dónde va', 'pie', { pie: 'De pie', pared: 'En la pared', cuerda: 'Colgado' }, { mini: 'donde', pistas: { cuerda: 'Dos argollas arriba para pasar una cuerda o una cinta.', pared: 'Plano por detrás, para pegarlo con cinta de doble cara.' } }), num('dAg', 'Ø del agujero de las argollas', 4.5, 3, 10, 0.5, { show: p => p.donde === 'cuerda' }),
    amoLibre, img('img', 'Tu logo o imagen', 'logo', { show: () => false }), { ...UMB, show: () => false },
    sel('impresion', 'Cómo imprimes', 'ams', { ams: 'AMS', una: 'Un cambio de filamento', sueltas: 'Piezas sueltas' }, { mini: 'modo', pistas: { una: 'No hace falta AMS: son dos colores y cambias el filamento una sola vez en toda la placa.', sueltas: 'Cada color se imprime en su placa y las piezas se meten en sus huecos. Mejor con estilos sencillos.' } }),
    num('holgura', 'Holgura de lo que encaja (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿Entra muy justo? Súbela. ¿Baila? Bájala.', show: p => p.donde === 'pie' || p.impresion === 'sueltas' }), num('prof', 'Profundidad del hueco', 0.8, 0.4, 2, 0.1, { show: p => p.impresion === 'sueltas' }),
    num('lado', 'Lado más largo', 160, 80, 230, 1), num('grosor', 'Grosor', 4, 2.4, 8, 0.2), num('relieve', 'Altura del diseño', 0.8, 0.4, 3, 0.2), cnt('copias', 'Cuántos iguales', 1, 1, 12)];
}
const mBebe = (id, n, d, est, textos, iconos) => M(id, n, d, bebParams(textos, est, iconos), p => { AMO_S.n = 0; return gBebe(p); }, { grupo: 'bebe', comunes: BEB_COMUN, muestras: true });
const bebLineas = [txt('linea1', 'Otra línea (vacío = sin ella)', ''), txt('linea2', 'Y otra más', '')];
mBebe('bebe-nacer', 'Cartel de nacimiento', 'El nombre con la fecha, la hora, el peso y la talla. 28 estilos, de pie, en la pared o colgado.', 'sencillo', [txt('nombre', 'Nombre', 'Emma'), txt('frase', 'Frase', 'Hola, mundo'), txt('fecha', 'Fecha', '12.12.2026'), txt('hora', 'Hora', '08:24'), txt('peso', 'Peso', '3450 g'), txt('talla', 'Talla (lo que dejes vacío no sale)', '52 cm')], true);
mBebe('bebe-cumple', 'Cartel de cumpleaños', 'El nombre y los años que cumple, bien grandes.', 'espacio', [txt('nombre', 'Nombre', 'Emma'), txt('frase', 'Frase', 'Feliz cumple'), txt('edad', 'Años', '1'), ...bebLineas]);
mBebe('bebe-cuarto', 'Cartel para la habitación', 'Solo el nombre, tan grande como quepa, con el dibujo que elijas.', 'osito', [txt('nombre', 'Nombre', 'Emma'), txt('frase', 'Frase (vacío = sin ella)', ''), ...bebLineas]);
mBebe('bebe-mes', 'Cartel mes a mes', 'Para la foto de cada mes: el número grande y la palabra debajo.', 'arcoiris', [txt('frase', 'Frase', 'Hoy cumplo'), txt('numero', 'Número', '3'), txt('palabra', 'Palabra de debajo', 'meses'), ...bebLineas]);
mBebe('bebe-bautizo', 'Cartel de bautizo', 'El nombre con la fecha, la iglesia y los padrinos.', 'flores', [txt('nombre', 'Nombre', 'Emma'), txt('frase', 'Frase', 'Mi bautizo'), txt('fecha', 'Fecha', '12.12.2026'), txt('iglesia', 'Iglesia', ''), txt('padrinos', 'Padrinos', ''), txt('linea1', 'Otra línea (lo que dejes vacío no sale)', '')], true);
/* ---------- Regalos de amor ---------- */
const regLetra = (f, o = {}) => [fnt('fuente', 'Fuente', f, { mini: 'fuente', muestra: o.muestra || 'nombre1', prueba: 'Leo' }), num('tamTexto', 'Tamaño del texto (100 % = lo máximo que cabe)', 100, 40, 100, 5, { unit: '%' }), ...(o.sinGiro ? [] : [num('giro', 'Girar el texto', o.giro || 0, -90, 90, 1, { unit: '°' })]), ...(o.mayus === undefined ? [] : [chk('mayus', 'En mayúsculas', o.mayus)])];
const regColores = (d, solo) => [sel('paleta', 'Colores', d, Object.fromEntries(Object.entries(REG_PAL).filter(([k, v]) => solo ? solo.includes(k) : v[1].length < 24).map(([k, v]) => [k, v[0]])), { alCambiar: () => ['*colores'], mini: 'regPaleta' })];
const regAro = (d, o = {}) => [sel('anilla', 'Agujero de la anilla', d, { ...(o.sinFuera ? {} : { fuera: 'Lengüeta' }), dentro: 'Dentro', no: 'Sin agujero' }, { mini: 'regAnilla' }), num('dAg', 'Ø del agujero', 5, 2.5, 9, 0.5, { show: p => p.anilla !== 'no' }), num('mueve', 'Mover el agujero por el borde', 0, -60, 60, 1, { unit: '°', show: p => p.anilla !== 'no' })];
const regMed = (w, e, o = {}) => [num('ancho', o.nombre || 'Ancho', w, o.min || 25, o.max || 160, 1), num('grosor', 'Grosor', e, 2, 12, 0.2), num('relieve', 'Altura del relieve', 0.8, 0.4, 3, 0.2), ...(o.sinCanto ? [] : [num('canto', 'Canto de arriba redondeado', o.canto ?? 0.8, 0, 4, 0.2)]), cnt('copias', 'Cuántos iguales', 1, 1, 20)];
const regEncaje = [sel('ajuste', 'Encaje', 'normal', { holgado: 'Holgado', normal: 'Normal', apretado: 'Apretado' }, { alCambiar: v => { v.holgura = { holgado: 0.15, normal: 0.1, apretado: 0.05 }[v.ajuste]; return ['holgura']; } }), num('holgura', 'Holgura (por lado)', 0.1, 0, 0.4, 0.05, { pista: '¿Entra muy justo? Súbela. ¿Baila? Bájala.' })];
const regDetras = txt('detras', 'Grabado por detrás (vacío = nada)', ''), regDos = (a, b) => [txt('nombre1', a || 'Tu nombre', a ? 'MEJORES' : 'Leo'), txt('nombre2', b || 'Su nombre', b ? 'AMIGAS' : 'Mia')];
const REG_SIMB = new Set(['reg-clic-corazon', 'reg-clic-caramelo', 'reg-clic-nombre', 'reg-clic-amor', 'reg-tres', 'reg-mas', 'reg-pase', 'reg-cartel', 'reg-platito', 'reg-anillo', 'reg-caja-llavero', 'reg-tarjetero', 'reg-libro', 'reg-clase']), regSimP = (show, o = {}) => [sel('simbolo', o.n || 'Símbolo', 'corazon', Object.fromEntries(Object.entries(ADO_ICO).filter(([k]) => k !== 'no' && k !== 'propio')), { mini: 'adoIcono', show }), num('tamSim', 'Tamaño del símbolo', 100, 40, 110, 5, { unit: '%', show }), num('giroSim', 'Girar el símbolo', 0, -180, 180, 5, { unit: '°', show })];
const REG_SIN = new Set(['reg-gema', 'reg-clic-nombre']), REG_DOS = new Set(['reg-gema', 'reg-cancion']);   /* los que no llevan textos que mover, y los que no tienen sentido de un solo color */
const mReg = (id, n, d, ps, g, x = {}) => M(id, n, d, ps.flatMap(q => q.k === 'paleta' ? [...(REG_SIMB.has(id) ? regSimP(ps.some(z => z.k === 'corazoncito') ? p => p.corazoncito : undefined) : []), ...(REG_SIN.has(id) ? [] : [recEsp]), q, ...(REG_DOS.has(id) ? [] : [recUno]), ...(REG_SIN.has(id) ? [] : [recSit])] : [q]), p => { p = { mayus: false, canto: 0, mueve: 0, giro: 0, holgura: 0.1, ...p }; REG_S = REG_SIN.has(id) ? null : { p, n: 0, F: [], den: false }; REG_P = p; try { return g(p); } finally { REG_S = REG_P = null; } }, { grupo: 'regalo', comunes: ['nombre1', 'nombre2'], muestras: true, ...x });
mReg('reg-corazon-puzle', 'Corazón puzle', 'Un corazón en dos llaveros que encajan como un puzle.', [...regDos(), regDetras, ...regLetra('pacifico'), ...regColores('rojo'), ...regAro('fuera'), ...regEncaje, ...regMed(68, 4, { min: 45 })], gRegCorazonPuzle);
mReg('reg-piezas', 'Piezas de puzle', 'Dos piezas de puzle que se enganchan con un corazón.', [...regDos(), regDetras, ...regLetra('fredoka'), ...regColores('azul'), ...regAro('fuera'), ...regEncaje, ...regMed(76, 4, { min: 50 })], gRegPiezas);
mReg('reg-chapas', 'Dos chapas, un corazón', 'Dos chapas que juntas forman un corazón, en color o calado.', [...regDos(), sel('corazon', 'Corazón', 'color', { color: 'En color', calado: 'Calado' }), sel('esquinas', 'Esquinas', 'redondas', { redondas: 'Redondeadas', rectas: 'Rectas' }), regDetras, ...regLetra('lilita', { mayus: true }), ...regColores('rosa'), ...regAro('dentro', { sinFuera: true }), ...regEncaje, ...regMed(40, 4, { min: 30, nombre: 'Ancho de las dos juntas' })], gRegChapas);
mReg('reg-pixel', 'Corazones de píxeles', 'Un corazón de videojuego para cada jugador.', [...regDos(), chk('jugador', 'Con el número de jugador', true), txt('letraJ', 'Letra delante del número', 'P', { show: p => p.jugador }), regDetras, ...regLetra('russo'), ...regColores('rojo'), ...regAro('dentro'), ...regMed(48, 4.4, { min: 36, sinCanto: true })], gRegPixel);
mReg('reg-amigos', 'Mejores amigos', 'Un círculo o un corazón partido en dos, con una cara entre los dos.', [...regDos('Mitad izquierda', 'Mitad derecha'), sel('formaA', 'Forma', 'circulo', { circulo: 'Círculo', corazon: 'Corazón' }), sel('cara', 'Cara', 'sonrisa', { sonrisa: 'Sonrisa', guino: 'Guiño', no: 'Sin cara' }), regDetras, ...regLetra('lilita'), ...regColores('lila'), ...regAro('dentro'), ...regEncaje, ...regMed(72, 4, { min: 50 })], gRegAmigos, { comunes: [] });
mReg('reg-gema', 'Corazón facetado', 'Un corazón tallado como una gema, de un solo color.', [sel('facetas', 'Caras planas', 'medianas', { grandes: 'Grandes', medianas: 'Medianas', chicas: 'Pequeñas' }), cnt('semilla', 'Otro tallado', 1, 1, 50), regDetras, fnt('fuente', 'Fuente de detrás', 'fredoka', { mini: 'fuente', muestra: 'detras', prueba: 'Leo', show: p => !!String(p.detras).trim() }), ...regColores('rojo'), ...regAro('fuera'), num('ancho', 'Ancho', 45, 25, 120, 1), num('alto', 'Alto', 14, 6, 40, 0.5), cnt('copias', 'Cuántos iguales', 1, 1, 20)], gRegGema);
mReg('reg-caramelo', 'Corazones de caramelo', 'Corazones gorditos con tus palabras, uno por línea.', [sel('ideas', 'Rellenar con ideas', 'mias', { mias: 'Las escribo yo', ...Object.fromEntries(Object.entries(REG_DULCE).map(([k, v]) => [k, v[0]])) }, { alCambiar: v => { if (!REG_DULCE[v.ideas]) return []; v.frases = REG_DULCE[v.ideas][1].join('\n'); return ['frases']; } }), area('frases', 'Palabras (una por línea, hasta 30)', 'Eres mi sol\nAbrazo\nTú y yo'), chk('puntadas', 'Puntadas en el borde', true), ...regLetra('lilita', { muestra: '', mayus: true }), ...regColores('rosa'), ...regAro('dentro'), ...regMed(40, 7.2, { canto: 2.4 })], gRegCaramelo);
mReg('reg-fecha', 'Llavero con vuestra fecha', 'La hoja del mes con un corazón en vuestro día, en llavero.', [fec('fecha', 'Vuestro día', '2027-02-14'), txt('frase', 'Frase de arriba', 'El día que te conocí'), regDetras, sel('idioma', 'Idioma', 'es', Object.fromEntries(Object.entries(AMO_MES).map(([k, v]) => [k, v[0]]))), chk('lunes', 'La semana empieza en lunes', true), ...regLetra('fredoka', { muestra: 'frase', sinGiro: true }), fnt('fuenteN', 'Fuente de los números', 'nunito', { mini: 'fuente', prueba: '14 feb' }), ...regColores('rojo'), ...regAro('dentro'), ...regMed(64, 3.2, { min: 45 })], gRegFecha);
mReg('reg-cancion', 'Llavero con vuestra canción', 'Se escanea y suena: el QR con el título y los botones del reproductor.', [txt('url', 'Enlace a la canción', 'https://taller3d-e15.pages.dev'), txt('cancion', 'Canción', 'Primer baile'), txt('artista', 'Artista', 'Leo y Mia'), regDetras, sel('formaS', 'Forma', 'alto', { alto: 'Alto', ancho: 'Ancho' }), ...regLetra('fredoka', { muestra: 'cancion', sinGiro: true }), ...regColores('negro'), ...regAro('fuera'), ...regMed(44, 2.4, { min: 34, max: 110, canto: 0.4, nombre: 'Lado corto' })], gRegCancion);
const regMX = (o = {}) => [sel('tecla', 'Teclas', 'suave', { suave: 'Suaves', baja: 'Bajas', alta: 'Altas', facetada: 'Facetadas' }), sel('borde', 'Borde de la base', o.borde || 'alto', { alto: 'Alto, la tecla se hunde', bajo: 'Bajo, la tecla sobresale' }), ...regAro('fuera').map(q => q.k === 'anilla' ? { ...q, opts: { fuera: 'Lengüeta', no: 'Sin agujero' } } : q), sel('ajuste', 'Encaje del interruptor', 'normal', { holgado: 'Holgado', normal: 'Normal', apretado: 'Apretado' }, { pista: 'Vale para el hueco de la base y para la cruz de la tecla.' }), num('pared', 'Pared de la base', 2, 1.2, 5, 0.2), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), cnt('copias', 'Cuántos iguales', 1, 1, 12)];
mReg('reg-clic-corazon', 'Clicador corazón', 'Un corazón con tu nombre que hace clic. Lleva dentro un interruptor MX de teclado.', [txt('nombre', 'Nombre o palabras', 'Mia'), chk('corazoncito', 'Símbolo debajo', true), ...regLetra('pacifico', { muestra: 'nombre', mayus: false }), ...regColores('rojo'), num('ancho', 'Ancho', 46, 40, 90, 1), ...regMX()], gRegClicCorazon, { comunes: [] });
mReg('reg-clic-caramelo', 'Clicador de caramelo', 'Un corazón de caramelo con tus palabras que hace clic. Lleva un interruptor MX.', [txt('nombre', 'Palabras', 'Dame un abrazo'), chk('corazoncito', 'Símbolo debajo', false), ...regLetra('lilita', { muestra: '', mayus: true }), ...regColores('caramelo'), num('ancho', 'Ancho', 48, 40, 90, 1), ...regMX()], gRegClicCorazon, { comunes: [] });
mReg('reg-clic-nombre', 'Clicador con nombre', 'Una tecla por letra y un corazón. Lleva un interruptor MX por tecla.', [txt('nombre', 'Nombre (hasta 11 teclas)', 'Mia'), chk('corazoncito', 'Una tecla con un símbolo al final', true), ...regLetra('archivo', { muestra: 'nombre', mayus: true, sinGiro: true }), ...regColores('rosado'), ...regMX({ borde: 'bajo' })], gRegClicNombre, { comunes: [] });
mReg('reg-clic-amor', 'Clicador «Yo ♥ tú»', 'Tres teclas: un texto, un corazón y otro texto. Lleva tres interruptores MX.', [txt('boton1', 'Primera tecla', 'YO'), txt('boton2', 'Última tecla', 'TÚ'), ...regLetra('archivo', { muestra: '', sinGiro: true }), ...regColores('rojo'), ...regMX({ borde: 'bajo' })], gRegClicAmor, { comunes: [] });
mReg('reg-antiestres', 'Corazón antiestrés', 'Corazones dentro de corazones que se estiran y se encogen. Se imprime de una pieza.', [txt('letra', 'Letra del centro (vacío = nada)', 'M'), sel('cuantos', 'Corazones', 'muchos', { muchos: 'Muchos', algunos: 'Algunos', pocos: 'Pocos' }), chk('cantos', 'Cantos de otro color', true), ...regLetra('archivo', { muestra: 'letra', sinGiro: true }), ...regColores('rojo'), ...regAro('fuera').map(q => q.k === 'anilla' ? { ...q, opts: { fuera: 'Lengüeta', no: 'Sin agujero' } } : q), num('ancho', 'Ancho', 60, 40, 140, 1), num('alto', 'Alto', 12, 8, 30, 0.5), num('holgura', 'Separación entre corazones', 0.35, 0.2, 0.7, 0.05, { pista: '¿Salen pegados? Súbela. ¿Se caen? Bájala.' }), cnt('copias', 'Cuántos iguales', 1, 1, 12)], gRegAntiestres, { comunes: [] });
mReg('reg-tres', 'Tres en raya de amor', 'Corazones contra besos, con vuestros nombres. El tablero es la tapa de su caja.', [...regDos(), sel('caja', 'Tablero', 'si', { si: 'Con caja para las fichas', no: 'Solo el tablero' }), ...regLetra('fredoka', { sinGiro: true }), ...regColores('rojo'), num('ancho', 'Ancho', 95, 70, 180, 1), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), num('holgura', 'Holgura de la tapa (por lado)', 0.25, 0.1, 0.6, 0.05, { show: p => p.caja !== 'no' })], gRegTresRaya);
const regVer = sel('ver', 'Verla (solo en pantalla)', 'abierta', { abierta: 'Abierta', entre: 'Entreabierta', cerrada: 'Cerrada' }), regLetras = (n = 'Textos') => sel('letras', n, 'color', { color: 'De otro color (con AMS)', grabadas: 'Grabados, un solo color' }), regHol = (d = 0.2, n = 'Holgura del cierre (por lado)') => num('holgura', n, d, 0.05, 0.6, 0.05, { pista: '¿Entra muy justa? Súbela. ¿Se abre sola? Bájala.' });
mReg('reg-anillo', 'Caja para anillo', 'Un corazón con bisagra, su cojín y tus palabras en la tapa.', [txt('tapa', 'En la tapa', 'Mia'), area('dentro', 'Dentro de la tapa', 'Con amor,\nLeo'), sel('anillos', 'Dentro', '1', { 1: 'Un anillo', 2: 'Dos anillos', 0: 'Vacía' }), sel('formaC', 'Forma', 'corazon', { corazon: 'Corazón', redonda: 'Redonda', cuadrada: 'Cuadrada' }), chk('corazoncito', 'Un símbolo en la tapa', false), ...regLetra('pacifico', { muestra: 'tapa', sinGiro: true }), ...regColores('rojo'), regLetras(), regVer, num('ancho', 'Ancho', 66, 50, 110, 1), num('alto', 'Alto cerrada', 41, 24, 70, 1), regHol()], p => gRegAnillo({ relieve: 0.8, ...p }), { comunes: [] });
mReg('reg-caja-llavero', 'Caja llavero', 'Una cajita con bisagra para llevar el anillo en las llaves.', [txt('tapa', 'En la tapa', 'Mia'), area('dentro', 'Dentro de la tapa', 'Siempre'), sel('guarda', 'Dentro', 'anillo', { anillo: 'Canal para un anillo', vacia: 'Vacía' }), num('dAnillo', 'Ø del anillo por fuera', 25, 16, 32, 0.5, { show: p => p.guarda === 'anillo' }), chk('corazoncito', 'Un símbolo en la tapa', false), ...regLetra('pacifico', { muestra: 'tapa', sinGiro: true }), ...regColores('rosa'), regLetras(), regVer, num('ancho', 'Ancho', 54, 40, 90, 1), num('alto', 'Alto cerrada', 16, 13, 40, 1), num('dAg', 'Ø del agujero', 4, 2.5, 7, 0.5), regHol()], p => gRegCajaLlavero({ relieve: 0.6, ...p }), { comunes: [] });
mReg('reg-tarjetero', 'Sobre para tarjeta regalo', 'Un sobre con bisagra para regalar una tarjeta o un billete.', [txt('tapa', 'Delante', 'Para Leo'), area('dentro', 'Dentro de la tapa (vacío = un símbolo)', ''), sel('para', 'Para', 'tarjeta', { tarjeta: 'Una tarjeta', billete: 'Un billete doblado' }), chk('sobre', 'Dibujo de sobre con su símbolo', true), ...regLetra('pacifico', { muestra: 'tapa', sinGiro: true }), ...regColores('rosa'), regLetras('Textos y dibujos'), regVer, num('ancho', 'Ancho', 93, 93, 130, 1), regHol()], p => gRegTarjetero({ relieve: 0.8, ...p }), { comunes: [] });
const regTapaDentro = (a, b, n = 'En la tapa') => [txt('tapa', n, a), area('dentro', 'Dentro', b)];
mReg('reg-caja-corazon', 'Caja corazón', 'Un corazón con tapa de ondas, el nombre encima y un mensaje dentro.', [...regTapaDentro('Mia', 'Con todo\nmi amor'), sel('borde', 'Borde de la tapa', 'ondas', { ondas: 'De ondas', liso: 'Liso' }), chk('filo', 'Línea alrededor', true), sel('costados', 'Costados', 'lisos', { lisos: 'Lisos', rayas: 'De rayas', corazones: 'Con corazones', lunares: 'Con lunares' }), sel('dibTapa', 'Dibujos en la tapa', 'no', { no: 'Ninguno', corazones: 'Corazones u otro símbolo', lunares: 'Lunares', rayas: 'Rayas' }), ...regSimP(p => p.dibTapa === 'corazones', { n: 'Símbolo de la tapa' }), ...regLetra('pacifico', { muestra: 'tapa' }), ...regColores('rojo'), regLetras('Texto de dentro'), { ...regVer, opts: { abierta: 'Abierta', cerrada: 'Cerrada' } }, num('ancho', 'Ancho', 90, 60, 200, 1), num('alto', 'Alto', 32, 22, 90, 1), regHol(0.2, 'Holgura de la tapa (por lado)')], p => gRegCajaCor(p), { comunes: [] });
mReg('reg-bombones', 'Caja de bombones', 'Un corazón grande con lazo y un hueco para cada bombón.', [...regTapaDentro('Mia', ''), chk('lazo', 'Cinta con lazo', true), chk('filo', 'Línea alrededor', false), sel('borde', 'Borde de la tapa', 'liso', { ondas: 'De ondas', liso: 'Liso' }), sel('costados', 'Costados', 'rayas', { lisos: 'Lisos', rayas: 'De rayas', corazones: 'Con corazones', lunares: 'Con lunares' }), sel('dibTapa', 'Dibujos en la tapa', 'no', { no: 'Ninguno', corazones: 'Corazones u otro símbolo', lunares: 'Lunares', rayas: 'Rayas' }), ...regSimP(p => p.dibTapa === 'corazones', { n: 'Símbolo de la tapa' }), chk('bandeja', 'Con bandeja para los bombones', true), ...regLetra('pacifico', { muestra: 'tapa' }), ...regColores('caramelo'), regLetras('Texto de dentro'), { ...regVer, opts: { abierta: 'Abierta', cerrada: 'Cerrada' } }, num('ancho', 'Ancho', 160, 90, 230, 1), num('alto', 'Alto', 51, 30, 90, 1), num('dB', 'Ø de cada hueco', 32, 20, 60, 0.5), num('hB', 'Alto de los huecos', 16, 8, 40, 1), regHol(0.25, 'Holgura de la tapa (por lado)')], p => gRegCajaCor(p, { bombon: true }), { comunes: [] });
mReg('reg-cerillas', 'Caja de cerillas', 'Un cajoncito con un mensaje dentro, en su funda con etiqueta.', [area('tapa', 'En la etiqueta', 'Una cosita\npara ti'), area('dentro', 'En el cajón', 'Te\nquiero'), chk('adorno', 'Cerilla de corazón en la etiqueta', true), ...regLetra('pacifico', { muestra: 'dentro', sinGiro: true }), ...regColores('rojo'), regLetras('Texto del cajón'), { ...regVer, opts: { abierta: 'Abierta', cerrada: 'Cerrada' } }, num('largo', 'Largo por dentro', 88, 40, 200, 1), num('ancho', 'Ancho por dentro', 62, 30, 150, 1), num('alto', 'Alto por dentro', 14, 8, 60, 1), regHol(0.3, 'Holgura del cajón (por lado)')], p => gRegCerillas(p), { comunes: [] });
mReg('reg-libro', 'Librito con sorpresa', 'Un libro que se abre y guarda un anillo o un regalito en un corazón.', [area('tapa', 'Título de la tapa', 'Nuestra\nhistoria'), txt('lomo', 'En el lomo', 'Leo y Mia'), area('dentro', 'Dentro de la tapa', 'Para Mia,\ncon amor,\nLeo'), sel('anillos', 'Dentro', '1', { 1: 'Un anillo', 0: 'Vacío' }), chk('filo', 'Línea alrededor de la tapa', true), chk('corazoncito', 'Un símbolo en la tapa', false), ...regLetra('pacifico', { muestra: 'lomo', sinGiro: true }), ...regColores('rojo'), regLetras('Tapa y lomo'), regVer, num('ancho', 'Ancho', 62, 46, 140, 1), num('fondo', 'Fondo', 54, 42, 120, 1), num('alto', 'Grueso', 43, 22, 70, 1), regHol(0.25)], p => gRegLibro({ relieve: 0.8, ...p }), { comunes: [] });
mReg('reg-corazon-abre', 'Corazón que se abre', 'Dos mitades con vuestros nombres que giran y descubren un mensaje.', [...regDos(), area('dentro', 'Dentro', 'Te quiero'), ...regLetra('pacifico'), ...regColores('rojo'), regLetras('Texto de dentro'), regVer, num('ancho', 'Ancho', 90, 70, 180, 1), num('alto', 'Alto', 32, 20, 80, 1), regHol(0.2, 'Holgura del corazoncito (por lado)')], p => gRegCorAbre(p));
mReg('reg-caja-lazo', 'Caja de regalo con lazo', 'Una caja con cintas, lazo y etiqueta que se monta sin pegamento.', [area('etiqueta', 'En la etiqueta (vacío = sin etiqueta)', 'Para\nMia'), sel('anillos', 'Dentro', '0', { 0: 'Vacía', 1: 'Un anillo', 2: 'Dos anillos' }), ...regLetra('pacifico', { muestra: 'etiqueta', sinGiro: true }), ...regColores('rojo'), { ...regVer, def: 'cerrada', opts: { cerrada: 'Cerrada', abierta: 'Abierta' } }, num('ancho', 'Lado por dentro', 50, 36, 150, 1), num('alto', 'Alto por dentro', 39, 20, 150, 1), num('lazo', 'Ancho del lazo', 46, 34, 80, 1), regHol(0.2, 'Holgura de la tapa (por lado)')], p => gRegCajaLazo(p), { comunes: [] });
mReg('reg-mas', 'Tarjeta «te quiero más»', 'Una tarjetita con bisagra que se despliega y tiene la última palabra.', [txt('tapa', 'Delante', 'Para Mia'), area('dentro', 'Dentro, arriba', 'Te quiero\nmás'), area('abajo', 'Dentro, abajo', 'Fin.\nHe ganado.'), chk('corazoncito', 'Símbolo abajo', true), ...regLetra('pacifico', { muestra: 'tapa', sinGiro: true }), ...regColores('rojo'), regVer, num('ancho', 'Ancho', 86, 70, 160, 1), regHol()], p => gRegMas(p), { comunes: [] });
mReg('reg-pase', 'Pase picante', 'Un pase con aire de entrada, en su estuche discreto con bisagra.', [area('titulo', 'Título', 'Pase\npicante'), txt('pequeno', 'Letra pequeña', 'Válido esta noche'), txt('para2', 'Para (opcional)', ''), txt('de', 'De (opcional)', ''), chk('filo', 'Línea alrededor', true), chk('estuche', 'Con estuche', true), txt('tapa', 'En el estuche, por fuera', 'Abrir en privado', { show: p => p.estuche }), area('dentroE', 'En el estuche, por dentro (vacío = un corazón)', '', { show: p => p.estuche }), ...regLetra('pacifico', { muestra: 'titulo', sinGiro: true }), ...regColores('fucsia'), { ...regLetras('Textos del estuche'), show: p => p.estuche }, { ...regVer, show: p => p.estuche }, num('ancho', 'Ancho', 95, 80, 160, 1), regHol()], p => gRegPase({ relieve: 0.8, ...p }), { comunes: [] });
mReg('reg-clase', 'Tarjetas para la clase', 'Una tarjeta por nombre, con un corazón que se saca y se queda.', [area('nombres', 'Nombres, uno por línea', 'Noa\nLeo\nAmaia\nIker'), txt('mensaje', 'Mensaje', '¡Molas!'), txt('de', 'De', 'Sofía'), chk('saca', 'El corazón o el símbolo se saca', true), chk('letra', 'Con la inicial encima', true), chk('anilla', 'Con agujero para llavero', true, { show: p => p.saca }), chk('filo', 'Línea alrededor', true), chk('sello', 'Borde de sello de correos', true), ...regLetra('fredoka', { muestra: 'mensaje', sinGiro: true }), ...regColores('rosa'), num('ancho', 'Ancho', 50, 40, 90, 1), num('grosor', 'Grosor', 1.8, 1.2, 4, 0.2), num('holgura', 'Holgura del corazón (por lado)', 0.1, 0, 0.4, 0.05, { show: p => p.saca, pista: '¿No entra? Súbela. ¿Se cae? Bájala.' })], p => gRegClase(p), { comunes: ['de'] });
mReg('reg-abrazo', 'Abrazo de bolsillo', 'Un corazón gordito que se saca de su tarjeta y se lleva en el bolsillo.', [area('titulo', 'Título', 'Un abracito'), txt('nombre', 'En el corazón', 'abrazo'), area('mensaje', 'Mensaje', 'para cuando\nyo no esté'), txt('detras', 'Grabado por detrás (vacío = nada)', ''), sel('formaH', 'Forma', 'corazon', { corazon: 'Corazón', circulo: 'Círculo', nube: 'Nube' }), chk('tarjeta', 'Con su tarjeta', true), chk('filo', 'Línea alrededor', true, { show: p => p.tarjeta }), ...regLetra('fredoka', { muestra: 'nombre', sinGiro: true }), ...regColores('rojo'), num('ancho', 'Ancho del corazón', 44, 30, 90, 1), num('alto', 'Alto del corazón', 10, 5, 20, 0.5), num('holgura', 'Holgura (por lado)', 0.15, 0, 0.5, 0.05, { show: p => p.tarjeta, pista: '¿No entra? Súbela. ¿Se cae? Bájala.' })], p => gRegAbrazo(p), { comunes: [] });
mReg('reg-cartel', 'Cartelito plegable', 'Como los de «suelo mojado», pero en pequeño y con tu mensaje.', [area('texto', 'Delante', 'CUIDADO\nTE\nQUIERO'), area('detras', 'Detrás (vacío = lo mismo)', ''), sel('estilo', 'Estilo', 'cabecera', { cabecera: 'Con cabecera (la primera línea)', rayas: 'Con rayas', lisa: 'Liso' }), chk('corazoncito', 'Símbolo', true), chk('filo', 'Línea alrededor', true), ...regLetra('bebas', { muestra: 'texto', sinGiro: true }), ...regColores('sol'), regLetras('Letras y dibujos'), num('ancho', 'Ancho', 40, 32, 120, 1), num('alto', 'Alto', 60, 48, 180, 1)], p => gRegCartel(p), { comunes: [] });
mReg('reg-platito', 'Platito para anillos', 'Un platito con vuestras iniciales y vuestra fecha.', [txt('nombre1', 'Inicial o nombre', 'L'), txt('nombre2', 'La otra inicial o nombre', 'M'), txt('frase', 'Fecha o frase', '14.02.2027'), sel('formaC', 'Forma', 'corazon', { corazon: 'Corazón', redonda: 'Redonda', cuadrada: 'Cuadrada' }), sel('borde', 'Borde', 'ondas', { ondas: 'De ondas', canal: 'Acanalado', liso: 'Liso' }), chk('filo', 'Borde de otro color', true), ...regLetra('pacifico', { muestra: 'nombre1', sinGiro: true }), ...regColores('rojo'), num('ancho', 'Ancho', 100, 60, 200, 1), num('alto', 'Alto', 14, 6, 40, 1)], p => gRegPlatito(p));
/* ---------- Recuerdos de pareja ---------- */
const recFor = (d = 'punto', o = {}) => sel('fechaF', 'Cómo se escribe la fecha', d, REC_FEC, o);
/* un solo color, la segunda línea y la forma de la peana, y la separación entre letras */
const recDos2 = (show, d = '') => txt('frase2', 'En la peana, segunda línea (vacío = nada)', d, { show: p => (!show || show(p)) && p.peanaF !== 'pies' });
const recPc = (d, show, o = {}) => sel('peanaC', o.n || 'Color de la peana', d, { ...(o.cero ? { 0: 'El del diseño' } : {}), 1: 'Color 1', 2: 'Color 2', 3: 'Color 3', 9: 'Uno solo para ella' }, { show });
const recPea = show => [sel('peanaF', 'Forma de la peana', 'auto', REC_PEA, { show, mini: 'recPeana' }), sel('peanaA', 'Ancho de la peana', 'compacta', { compacta: 'Compacta', ancha: 'Ancha' }, { show: p => (!show || show(p)) && p.peanaF !== 'pies' }), sel('encaje', 'Cómo encaja la pieza', 'presion', { presion: 'A presión, como de una pieza', pasante: 'Ranura abierta: se cambia fácil' }, { show: p => (!show || show(p)) && p.peanaF !== 'pies' })];
const mRec = (id, n, d, dis, ps, o = {}) => M('rec-' + id, n, d, [...ps, ...(o.sinFrase ? [] : [txt('frase', 'En la peana (vacío = nada)', o.frase ?? 'Leo y Mia', { show: p => p.peanaF !== 'pies' }), recDos2()]), fnt('fuente', 'Fuente', o.fuente || 'pacifico', { mini: 'fuente', muestra: o.muestra || 'texto', prueba: 'Leo' }), num('tamTexto', 'Tamaño del texto (100 % = lo máximo que cabe)', 100, 40, 100, 5, { unit: '%' }), ...(o.mayus ? [chk('mayus', 'En mayúsculas', true)] : []), recEsp, ...regColores(o.pal || 'rojo'), recUno, recSit, ...(REC[dis].sinPeana ? [] : [...recPea(), recPc('1', p => !p.uno)]), num('alto', 'Alto del dibujo', o.alto || 90, o.min || 50, o.max || 220, 1), num('grosor', 'Grosor', o.grosor || 5, o.gMin || 3, 20, o.gMin ? 0.2 : 0.5), num('relieve', 'Altura del relieve', o.relieve || 0.8, 0.4, 2, 0.2), num('canto', 'Canto de arriba redondeado', o.canto ?? 0.8, 0, 2, 0.2), ...(REC[dis].sinPeana ? [] : [num('holgura', 'Holgura de la ranura (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' })])], p => recLista(p, 'nombre1', p => gRec({ mayus: false, holgura: 0.15, ...p, ...(p.fechaP && !String(p.frase2 || '').trim() ? { frase2: recFt(p) } : {}) }, REC[dis])), { grupo: o.grupo || 'recuerdo', comunes: o.comunes || ['frase', 'fecha'], muestras: true });
mRec('bocadillo', 'Bocadillo con tu frase', 'Eso que siempre os decís, en un bocadillo de cómic.', 'bocadillo', [area('texto', 'Texto', '¿Has\ncomido\nalgo?')], { fuente: 'fredoka', pal: 'piedra', frase: '' });
mRec('trazo', 'Frase de un trazo', 'Tu frase calada, de una sola pieza y con una raya debajo.', 'trazo', [area('texto', 'Texto (hasta 2 líneas)', 'Mejor\njuntos')], { pal: 'rojo', alto: 62, min: 40, max: 120, frase: '', grosor: 6 });
mRec('torre', 'Torre de palabras', 'Un cartel con cada línea a todo lo ancho.', 'torre', [area('texto', 'Texto, una línea por renglón', 'TÚ,\nYO Y\nEL PERRO')], { fuente: 'anton', mayus: true, frase: '' });
mRec('neon', 'Cartel de neón', 'Parece un neón: letras claras con su halo.', 'neon', [area('texto', 'Texto', 'hola guapa'), chk('corazoncito', 'Corazón al lado', true)], { pal: 'neon', alto: 62, min: 40, max: 120, frase: '' });
mRec('flechas', 'Poste con vuestros sitios', 'Un poste con una flecha por cada sitio importante.', 'flechas', [area('texto', 'Sitios, uno por línea (hasta 6)', 'Nuestro banco\nPlaya de Laga\nParís')], { fuente: 'fredoka', pal: 'rojo', alto: 130, min: 80 });
mRec('corazon-lleno', 'Corazón lleno de palabras', 'Un corazón con todo lo que os gusta dentro.', 'lleno', [area('texto', 'Palabras, una línea por renglón (hasta 8)', 'risas café\nviajes y siestas\nabrazos\npelis\nsofá')], { fuente: 'fredoka', frase: 'Leo y Mia' });
mRec('cine', 'Cartel de cine', 'La cartelera de vuestra película.', 'cine', [area('texto', 'Texto, una línea por fila (hasta 5)', 'HOY EN CARTEL\nLEO Y MIA\nLA PELÍCULA')], { fuente: 'oswald', mayus: true, pal: 'neon', frase: '', alto: 80 });
mRec('definicion', 'Definición de diccionario', 'Su nombre, explicado como en el diccionario.', 'definicion', [txt('nombre', 'Nombre', 'Mia'), txt('clase', 'Debajo del nombre', '(nombre propio)'), area('texto', 'Definiciones, una por línea (hasta 4)', 'mi persona favorita\nvéase también: casa')], { fuente: 'dmserif', muestra: 'nombre', pal: 'piedra', frase: '', alto: 80 });
mRec('chat', 'Vuestro chat', 'Un móvil con vuestros mensajes de verdad.', 'chat', [txt('nombre', 'Nombre de arriba', 'Mia'), area('texto', 'Mensajes, uno por línea (se turnan)', '¿Llegas?\nEn 5 min\nTe espero\nTe quiero'), txt('hora', 'Hora', '23:59')], { fuente: 'nunito', muestra: 'nombre', pal: 'neon', frase: '', alto: 110 });
mRec('cruzadas', 'Palabras cruzadas', 'Los dos nombres cruzados por una letra que comparten.', 'cruzadas', [txt('nombre1', 'En horizontal', 'Maite'), txt('nombre2', 'En vertical', 'Iker')], { fuente: 'nunito', muestra: 'nombre1', pal: 'crema', frase: '' });
mRec('capitulo', 'Vuestro capítulo', 'Un libro abierto con el principio de vuestra historia.', 'capitulo', [area('texto', 'Página izquierda', 'Érase una vez\ntú y yo…'), area('texto2', 'Página derecha', 'Y todo\nempezó')], { pal: 'rojo', frase: 'Capítulo uno' });
mRec('sello', 'Sello de correos', 'Un sello con vuestro corazón.', 'sello', [txt('nombre', 'En el corazón', 'Mia'), txt('texto', 'Debajo', 'con todo mi amor'), txt('valor', 'Valor', '100')], { muestra: 'nombre', pal: 'piedra', frase: '', alto: 96 });
mRec('cinta', 'Corazón con cinta', 'Un corazón con una cinta y vuestra frase.', 'cinta', [txt('texto', 'En la cinta', 'para siempre')], { frase: '' });
mRec('pomo', 'Cartel para la puerta', 'Para colgar del pomo cuando queréis estar a solas.', 'pomo', [area('texto', 'Texto', 'No molestar:\nestamos\nocupados\nqueriéndonos')], { fuente: 'fredoka', frase: '', sinFrase: true, alto: 200, min: 150, max: 245, grosor: 3 });
const recForN = sel('forma', 'Forma', 'aro', { aro: 'Dentro de un corazón', solo: 'Solo los nombres' }), recJun = sel('junto', 'Entre los nombres', 'simbolo', { simbolo: 'Un símbolo', no: 'Nada' });
mRec('nombres', 'Nombres de pie', 'Vuestros nombres cruzando un corazón, de pie en su base.', 'nombres', [...regDos(), recForN, recJun, ...regSimP(p => p.junto !== 'no')], { muestra: 'nombre1', frase: 'Desde 2019', alto: 92, comunes: ['nombre1', 'nombre2', 'frase'], pal: 'rojo' });
mRec('topper', 'Topper para la tarta', 'Vuestros nombres en un corazón, con su palito para clavarlo en la tarta.', 'topper', [...regDos(), recForN, recJun, ...regSimP(p => p.junto !== 'no'), sel('palos', 'Palitos', '1', { 1: 'Uno', 2: 'Dos' })], { muestra: 'nombre1', sinFrase: true, alto: 160, max: 230, grosor: 3, gMin: 1.6, comunes: ['nombre1', 'nombre2'], pal: 'rosa' });
mRec('marcapaginas', 'Marcapáginas de corazón', 'Un corazón que asoma del libro, con un nombre a lo largo.', 'marca', [txt('nombre1', 'Nombre', 'Mia'), ...regSimP(undefined), sel('arriba', 'Corazón de arriba', 'lleno', { lleno: 'Relleno', hueco: 'Hueco' }), sel('punta', 'Final', 'pico', { pico: 'En punta', redonda: 'Redondo' }), recLisP], { muestra: 'nombre1', sinFrase: true, alto: 130, grosor: 1.4, gMin: 1, relieve: 0.4, canto: 0, comunes: ['nombre1'], pal: 'lila' });
mRec('cifras', 'Torre con vuestra fecha', 'Vuestra fecha, o un número, en cifras gordas apiladas.', 'cifras', [sel('modo', 'Qué pone', 'fecha', { fecha: 'La fecha, con el año entero', corto: 'La fecha, con el año corto', numero: 'Lo que yo escriba' }), fec('fecha', 'Vuestro día', '2027-02-14'), area('numero', 'Una línea por piso', '10\naños', { show: p => p.modo === 'numero' })], { fuente: 'rubik', muestra: '', alto: 120, grosor: 14 });
mRec('reloj', 'El minuto exacto', 'Un reloj parado en la hora en la que pasó.', 'reloj', [txt('hora', 'Hora', '21:45'), txt('texto', 'Qué pasó', 'el primer beso'), fec('fecha', 'Vuestro día', '2027-02-14'), recFor()], { pal: 'piedra', frase: '' });
mRec('luna', 'La luna de aquella noche', 'La luna como estaba de verdad la noche que tú digas.', 'luna', [fec('fecha', 'La noche', '2027-02-14'), chk('fechaP', 'La fecha en la segunda línea de la peana', false, { show: p => p.peanaF !== 'pies' }), recFor('punto', { show: p => p.fechaP && p.peanaF !== 'pies' }), sel('hemis', 'Vista desde', 'norte', { norte: 'El hemisferio norte', sur: 'El hemisferio sur' })], { pal: 'noche', muestra: 'frase' });
mRec('mojon', 'Kilómetro cero', 'Un mojón de carretera con el sitio donde empezó todo.', 'mojon', [txt('titulo', 'Arriba', 'KM 0'), area('texto', 'Texto', 'LEO\n&\nMIA'), fec('fecha', 'Vuestro día', '2027-02-14'), recFor()], { fuente: 'archivo', mayus: true, pal: 'piedra', frase: '' });
mRec('templo', 'Templo con vuestra fecha', 'Un templo con la fecha en números romanos.', 'templo', [fec('fecha', 'Vuestro día', '2027-02-14'), recFor('romana')], { muestra: 'frase', pal: 'piedra', alto: 80, grosor: 8 });
mRec('brujula', 'Brújula', 'Una rosa de los vientos con las coordenadas de vuestro sitio.', 'brujula', [], { muestra: 'frase', fuente: 'dmserif', pal: 'noche', frase: '43.2967° N · 2.9883° O' });
mRec('linea', 'Línea del tiempo', 'Lo que habéis vivido, año por año.', 'linea', [area('hitos', 'Un momento por línea: año | qué pasó (hasta 7)', '2019 | nos conocimos\n2021 | primer piso\n2024 | el sí quiero\nsiempre | tú y yo')], { muestra: 'frase', fuente: 'oswald', pal: 'neon', alto: 46, min: 36, max: 90, frase: '' });
mRec('anillos', 'Anillos de árbol', 'Una rodaja de árbol con un anillo por cada año juntos.', 'anillos', [num('anos', 'Años juntos', 10, 1, 60, 1), txt('texto', 'En el corazón', 'L+M')], { pal: 'madera' });
mRec('arco', 'Arco de flores', 'Un arco de boda con su cartel colgado.', 'arco', [area('texto', 'En el cartel', 'Leo\ny Mia'), fec('fecha', 'Vuestro día', '2027-02-14'), recFor()], { pal: 'crema', alto: 120, min: 80, frase: '' });
const recPfoto = (def, ks, o = {}) => [sel('foto', o.varias ? 'Vuestras fotos' : 'Tu foto', def, Object.fromEntries(ks.map(k => [k, REC_FOTO[k][0]]))), num('fotoW', 'Ancho de la foto', o.w || 60, 30, o.maxW || 160, 1, { show: p => p.foto === 'propia' }), num('fotoH', 'Alto de la foto', o.h || 80, 30, o.maxH || 180, 1, { show: p => p.foto === 'propia' }), chk('tumbada', 'Foto apaisada', !!o.tumbada)], recPred = (def, max) => [num('fotoD', 'Foto redonda: diámetro', def, 30, max, 1, { pista: 'Recorta la foto a esta medida.' })];
const mMar = (id, n, d, dis, ps, o = {}) => M('rec-marco-' + id, n, d, [...ps, txt('frase', 'En la peana (vacío = nada)', '', { show: p => p.donde !== 'pared' && p.peanaF !== 'pies' }), recDos2(p => p.donde !== 'pared'), fnt('fuente', 'Fuente', o.fuente || 'pacifico', { mini: 'fuente', muestra: 'texto', prueba: 'Leo' }), num('tamTexto', 'Tamaño del texto (100 % = lo máximo que cabe)', 100, 40, 100, 5, { unit: '%' }), recEsp, ...regColores(o.pal || 'rojo'), recUno, recSit, sel('donde', 'Cómo va', 'pie', { pie: 'De pie, con peana', pared: 'Colgado de un clavo' }), ...recPea(p => p.donde !== 'pared'), recPc(o.peana || '1', p => p.donde !== 'pared' && !p.uno), num('grosor', 'Grosor', 5, 4, 12, 0.5), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), num('canto', 'Canto de arriba redondeado', 0.8, 0, 2, 0.2), num('gFoto', 'Hueco para la foto (grosor con plástico o cristal)', 0.8, 0.4, 3, 0.1), num('holgura', 'Holgura de la ranura y de las patas (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' })], p => gRec(p, REC[dis]), { grupo: 'recuerdo', comunes: ['frase'], muestras: true });
mMar('corazon', 'Marco corazón', 'Un marco con forma de corazón y vuestros nombres a los lados.', 'mcorazon', [...regDos(), ...recPfoto('c10', ['c10', 'c7', 'c5', 'propia'], { w: 80, h: 80, maxW: 110, maxH: 110 }).filter(q => q.k !== 'tumbada')], { pal: 'rojo' });
mMar('duo', 'Marco para dos fotos', 'Una foto de cada uno, con un corazón en medio.', 'mduo', [...regDos(), ...recPfoto('insta', ['insta', 'f6', 'f9', 'c7', 'propia'], { maxW: 95, maxH: 150 }), chk('corazoncito', 'Corazón en medio', true)], { pal: 'rojo' });
mMar('flores', 'Marco de arco en flor', 'Un arco con corazones y hojas a los dos lados y vuestros nombres debajo.', 'mflores', [txt('texto', 'Nombres', 'Leo y Mia'), txt('fecha2', 'Debajo (vacío = nada)', '14.02.2027'), ...recPfoto('f9', ['f9', 'f10', 'f13', 'f6', 'insta', 'c10', 'propia']), chk('recorta', 'Foto recortada en arco (el marco sale más bajo)', false, { show: p => p.foto !== 'f13' })], { pal: 'rosal' });
mMar('instantanea', 'Marco instantánea', 'Como una foto instantánea gigante, con su cinta y vuestra frase a mano.', 'minsta', [txt('texto', 'Texto', 'el mejor día'), ...recPfoto('c10', ['c10', 'f9', 'f10', 'f13', 'insta', 'c7', 'propia']), chk('cinta', 'Cinta en la esquina', true), chk('corazoncito', 'Corazoncito', true)], { pal: 'piedra', peana: '3', fuente: 'dancing' });
mMar('infinito', 'Marco infinito', 'Un infinito con una foto en cada lazo.', 'msinfin', [txt('texto', 'Nombres', 'Leo y Mia'), ...recPred(50, 90)], { pal: 'rojo' });
mMar('carrete', 'Tira de película', 'Un trozo de carrete con vuestras fotos, una encima de otra.', 'mcarrete', [cnt('fotos', 'Cuántas fotos', 3, 1, 4), ...recPfoto('c5', ['c4', 'c5', 'c7', 'insta', 'f6', 'propia'], { varias: true, w: 50, h: 40 }), chk('lineas', 'Línea alrededor de cada foto', false), txt('texto', 'Abajo (vacío = nada)', 'toma 1')], { pal: 'carrete', peana: '3', fuente: 'fredoka' });
mMar('casa', 'Marco casita', 'Una casa con cuatro ventanas, una foto en cada una.', 'mcasa', [txt('texto', 'En la fachada', 'Nuestra casa'), ...recPfoto('c4', ['c4', 'c5', 'propia'], { varias: true, w: 45, h: 55, maxW: 70, maxH: 70 })], { pal: 'casita', peana: '3' });
mMar('camara', 'Marco cámara de fotos', 'Una cámara con vuestra foto en el objetivo.', 'mcamara', [txt('texto', 'En el lateral', '¡patata!'), ...recPred(70, 120)], { pal: 'carrete', peana: '3' });
mMar('tele', 'Marco televisor', 'Una tele antigua con antenas y vuestra foto en la pantalla.', 'mtele', [txt('texto', 'Debajo de la pantalla', 'Leo y Mia · en directo'), ...recPfoto('f9', ['f9', 'f10', 'insta', 'f6', 'c10', 'propia'], { tumbada: true })], { pal: 'tele', peana: '3' });
const recCajaP = (o = {}) => [recUno, recSit, { ...regVer, def: 'cerrada', opts: { cerrada: 'Cerrada', abierta: 'Abierta' } }, ...(o.medidas || []), num('pared', 'Grosor de la pared', o.pared || 2.4, 1.6, 4, 0.2), regHol(o.hol || 0.2, 'Holgura de la tapa (por lado)')], mCaj = (id, n, d, ps, g) => M('rec-caja-' + id, n, d, ps, p => g(p), { grupo: 'recuerdo', comunes: [], muestras: true });
mCaj('bote', 'Bote de razones', 'Un bote redondo con pomo de corazón para guardar notas o caramelos.', [txt('texto', 'En el bote', '100 razones'), txt('texto2', 'Debajo (vacío = nada)', 'para quererte'), ...regLetra('pacifico', { muestra: 'texto', sinGiro: true }), recEsp, ...regColores('crema'), { ...regLetras('Letras de alrededor'), show: p => !p.uno }, ...recCajaP({ medidas: [num('ancho', 'Ancho', 84, 60, 200, 1), num('alto', 'Alto sin el pomo', 92, 40, 200, 1)] })], p => gRecCajaRosa({ ...p, pomo: true, hojas: false }));
const recMonP = (ideas, L) => [sel('ideas', 'Rellenar con ideas', 'mias', { mias: 'Las escribo yo', ...Object.fromEntries(Object.entries(ideas).map(([k, v]) => [k, v[0]])) }, { alCambiar: v => { if (!ideas[v.ideas]) return []; v.frases = ideas[v.ideas][1].join('\n'); return ['frases']; } }), area('frases', L, Object.values(ideas)[0][1].slice(0, 6).join('\n'))], recGua = sel('guarda', 'Dónde van', 'caja', { caja: 'En su caja', argolla: 'Con agujero, para una argolla', nada: 'Sueltos' }), recMonM = (w, n) => recCajaP({ medidas: [num('ancho', n, w, 40, 120, 1), num('eNota', 'Grosor de cada uno', 1.4, 1, 3, 0.2)] }).map(q => ['pared', 'holgura', 'ver'].includes(q.k) ? { ...q, show: p => p.guarda === 'caja' } : q);
mCaj('vales', 'Vales en su caja', 'Vales con un trozo para arrancar, en una caja con tapa.', [txt('titulo', 'En la tapa', 'Vales de amor', { show: p => p.guarda === 'caja' }), txt('para', 'Debajo (vacío = nada)', 'para Mia', { show: p => p.guarda === 'caja' }), txt('cada', 'En cada vale, arriba', 'Vale por'), ...recMonP(AMO_VALE, 'Vales (uno por línea, hasta 40)'), recGua, chk('arranca', 'Con trozo para arrancar', true), ...regSimP(p => p.arranca), chk('filo', 'Línea alrededor', true), ...regLetra('pacifico', { muestra: 'titulo', sinGiro: true }), recEsp, ...regColores('rosa'), ...recMonM(80, 'Ancho del vale')], p => gRecMonton(p, true));
mCaj('razones', 'Razones en corazones', 'Corazones numerados con tus motivos, en su caja de corazón.', [txt('titulo', 'En la tapa', 'Por qué te quiero', { show: p => p.guarda === 'caja' }), ...recMonP(AMO_RAZ, 'Razones (una por línea, hasta 40)'), recGua, chk('numeros', 'Numerados', true), chk('filo', 'Línea alrededor', true), ...regLetra('pacifico', { muestra: 'titulo', sinGiro: true }), recEsp, ...regColores('rojo'), ...recMonM(62, 'Ancho del corazón')], p => gRecMonton(p, false));
mCaj('rosa', 'Caja de la rosa eterna', 'Una caja redonda con una rosa de pétalos en la tapa y vuestros nombres alrededor.', [txt('texto', 'Alrededor de la caja', 'Leo y Mia'), txt('texto2', 'Debajo, por ejemplo la fecha (vacío = nada)', ''), chk('hojas', 'Hojas', true), ...regLetra('pacifico', { muestra: 'texto', sinGiro: true }), recEsp, ...regColores('rosal'), { ...regLetras('Letras de alrededor'), show: p => !p.uno }, ...recCajaP({ medidas: [num('ancho', 'Ancho', 90, 60, 200, 1), num('alto', 'Alto sin la rosa', 50, 30, 150, 1)] })], p => gRecCajaRosa(p));
mCaj('tesoros', 'Caja de pequeños tesoros', 'Una caja rectangular con una ramita, su nombre y los huecos que quieras por dentro.', [txt('tapa', 'Nombre', 'Mia'), txt('abajo', 'Debajo (vacío = nada)', 'pequeños tesoros'), cnt('huecos', 'Huecos por dentro', 1, 1, 6), ...regLetra('pacifico', { muestra: 'tapa', sinGiro: true }), recEsp, ...regColores('rosal'), ...recCajaP({ medidas: [num('ancho', 'Ancho', 128, 80, 230, 1), num('fondo', 'Fondo', 84, 50, 200, 1), num('alto', 'Alto', 42, 24, 120, 1)] })], p => gRecCajaPlana(p, REC_CAJA.tesoros));
mCaj('carta', 'Caja sobre para cartas', 'Un sobre con su lacre para guardar las cartas de amor.', [txt('tapa', 'En el sobre', 'Para Mia, con amor'), ...regLetra('dancing', { muestra: 'tapa', sinGiro: true }), recEsp, ...regColores('carta'), ...recCajaP({ medidas: [num('ancho', 'Ancho', 172, 90, 235, 1), num('fondo', 'Fondo', 124, 60, 235, 1), num('alto', 'Alto', 34, 24, 120, 1)] })], p => gRecCajaPlana(p, REC_CAJA.carta));
mCaj('dos', 'Caja de dos corazones', 'Dos corazones juntos en una sola caja, con un nombre en cada uno.', [...regDos(), chk('separa', 'Tabique entre los dos', true), ...regLetra('pacifico', { sinGiro: true }), recEsp, ...regColores('crema'), ...recCajaP({ medidas: [num('ancho', 'Ancho', 150, 90, 235, 1), num('alto', 'Alto', 40, 24, 120, 1)] })], p => gRecCajaPlana(p, REC_CAJA.dos));
mCaj('diamante', 'Caja tallada como un diamante', 'Una caja de caras, como una piedra tallada, con vuestras iniciales encima.', [txt('tapa', 'En la tapa', 'L & M'), ...regLetra('dmserif', { muestra: 'tapa', sinGiro: true }), recEsp, ...regColores('tallado'), { ...regLetras('Letras de la tapa'), show: p => !p.uno }, ...recCajaP({ pared: 2.8, medidas: [num('ancho', 'Ancho', 92, 60, 200, 1), num('alto', 'Alto', 84, 50, 180, 1)] })], p => gRecCajaDiamante(p));
/* juntos para siempre */
const mJun = (id, n, d, ps, g, o = {}) => M('rec-junto-' + id, n, d, [...(o.antes || []), ...(o.sinNombres ? [] : regDos()), ...ps[0], ...regLetra(o.fuente || 'dmserif', { sinGiro: true }), recEsp, ...regColores(o.pal || 'rosado', o.solo), recUno, recSit, ...ps[1]], g, { grupo: 'recuerdo', comunes: o.sinComunes ? [] : ['nombre1', 'nombre2'], muestras: true });
const recFig = (al, gr = 24, o = {}) => [num('alto', 'Alto', al, 50, 200, 1), num('grosor', 'Fondo (lo que las aguanta de pie)', gr, 12, 60, 1), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), num('canto', 'Canto de delante redondeado', o.canto ?? 1.6, 0, 4, 0.2)];
mJun('palabra', 'Palabra en letras gordas', 'Una palabra que se queda de pie, con una línea pequeña debajo. Escribe ♥ para poner un corazón.', [[txt('palabra', 'Palabra', 'LOVE'), txt('texto', 'Línea pequeña (vacío = nada)', 'Leo y Mia'), chk('mayus', 'En mayúsculas', true)], recFig(70, 24, { canto: 1.6 })], p => gRecPalabra(p), { sinNombres: true, sinComunes: true, fuente: 'fredoka', pal: 'crema2' });
mJun('mitades', 'Dos mitades', 'Un corazón partido en dos piezas que se quedan de pie, juntas o cada una en su casa.', [[], recFig(100)], p => gRecJunto(p, REC_JUN.mitades));
mJun('cisnes', 'Dos cisnes', 'Dos cisnes que juntos hacen un corazón con el cuello.', [[], recFig(104, 20, { canto: 1.2 })], p => gRecJunto(p, REC_JUN.cisnes), { pal: 'crema' });
mJun('gatos', 'Pareja de gatos', 'Dos gatos de espaldas que hacen un corazón con la cola.', [[], recFig(100, 22, { canto: 1.2 })], p => gRecJunto(p, REC_JUN.gatos), { pal: 'carrete' });
mJun('dia-noche', 'Día y noche', 'Dos mitades para quienes viven lejos: en una es de día y en la otra de noche.', [[txt('sitio1', 'Tu sitio', 'Bilbao'), txt('sitio2', 'Su sitio', 'Tokio')], recFig(104, 22)], p => gRecJunto(p, REC_JUN.dianoche), { pal: 'diario', fuente: 'fredoka', solo: ['diario', 'alba'] });
mJun('ajedrez', 'Rey y reina', 'Un rey y una reina de ajedrez con un corazón encima y el nombre en el pie.', [[sel('pieza1', 'Primera pieza', 'rey', { rey: 'Rey', reina: 'Reina' }), sel('pieza2', 'Segunda pieza', 'reina', { rey: 'Rey', reina: 'Reina' })], [num('alto', 'Tamaño (alto aproximado)', 100, 70, 200, 1), num('holgura', 'Holgura del corazón (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' })]], p => gRecAjedrez(p), { pal: 'carta' });
mJun('sujetalibros', 'Sujetalibros de corazón', 'Medio corazón a cada lado de vuestros libros.', [[], [num('alto', 'Alto', 120, 70, 200, 1), num('grosor', 'Grosor del corazón', 14, 8, 40, 1), num('base', 'Largo de la placa', 95, 60, 200, 1), num('fondo', 'Fondo de la placa', 90, 60, 200, 1), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), num('canto', 'Canto redondeado', 1.2, 0, 4, 0.2), num('holgura', 'Holgura de la ranura (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' })]], p => gRecSujeta(p));
mJun('posavasos', 'Posavasos que se enganchan', 'Dos posavasos que se unen por un corazón.', [[], [num('lado', 'Lado', 95, 70, 118, 1), num('grosor', 'Grosor', 4.4, 3.4, 8, 0.2), num('holgura', 'Holgura entre los dos (por lado)', 0.15, 0.05, 0.4, 0.05)]], p => gRecPosavasos(p));
mJun('portavelas', 'Portavelas compartido', 'Un corazón de barrotes partido en dos, con una vela LED en cada mitad.', [[], [chk('dosColores', 'La segunda mitad de otro color', false), num('ancho', 'Ancho del corazón entero', 150, 110, 230, 1), num('alto', 'Alto', 70, 40, 160, 1), num('dVela', 'Ø de la vela LED', 38, 25, 60, 0.5), num('separa', 'Separarlas (solo en pantalla)', 3, 0, 40, 1)]], p => gRecPortavelas(p), { pal: 'crema' });
mJun('casa', 'Casa con vuestras llaves', 'Una casa para la entrada con dos ganchos y un llavero de corazón para cada uno.', [[], [num('ancho', 'Ancho', 150, 110, 235, 1), num('llavero', 'Alto de los llaveros', 40, 32, 60, 1), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2)]], p => gRecCasaLlaves(p), { pal: 'hogar', antes: [txt('titulo', 'En la casa', 'Nuestra casa')] });
mJun('platitos', 'Platitos para los anillos', 'Un yin y yang en dos platitos, con un corazón para dejar el anillo.', [[], [num('ancho', 'Ancho de los dos juntos', 130, 90, 220, 1), num('alto', 'Alto del borde', 16, 8, 40, 1), num('poste', 'Alto del corazón', 26, 14, 60, 1), num('holgura', 'Holgura (por lado)', 0.15, 0.05, 0.4, 0.05)]], p => gRecPlatitos(p));
/* esculturas */
const REC_ESPAL = ['escul', 'esculA', 'esculV', 'esculO'];
const mEsc = (id, n, d, ps, g, o = {}) => M('rec-escultura-' + id, n, d, [...(o.placa ? [txt('placa', o.placa === true ? 'En el cartelito (vacío = sin cartelito)' : o.placa, 'Leo y Mia')] : regDos()), ...(o.antes || []), ...regLetra(o.fuente || 'dmserif', { sinGiro: true, muestra: o.placa ? 'placa' : 'nombre1' }), recEsp, ...regColores(o.pal || 'escul', o.solo || REC_ESPAL), recUno, ...(o.sinBase ? [] : [recPc('0', p => !p.uno, { cero: true, n: 'Color de la base' })]), recSit, ...ps], p => g({ peanaC: '0', ...p }), { grupo: 'recuerdo', comunes: o.placa ? ['placa'] : ['nombre1', 'nombre2'], muestras: true });
const recAl = (v = 100, a = 60, b = 200) => num('alto', 'Alto de la figura', v, a, b, 1), recGr = (v, a = 4, b = 40, n = 'Grosor') => num('grosor', n, v, a, b, 0.5), recRe = num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), recHo = num('holgura', 'Holgura de las ranuras (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' }), recCa = (v = 1.6) => num('canto', 'Canto redondeado', v, 0, 4, 0.2);
mEsc('torre', 'Torre de corazón', 'Un corazón que sube girando, con vuestros nombres arriba.', [num('ancho', 'Ancho', 78, 50, 160, 1), num('alto', 'Alto', 115, 50, 240, 1), num('vueltas', 'Cuánto gira', 90, 0, 180, 5, { unit: '°' }), num('cintura', 'Cintura', 34, 0, 45, 1, { unit: '%' }), recRe], p => gRecTorre(p));
mEsc('almohada', 'Corazón de almohada', 'Un corazón gordo y suave de pie en su base, con los nombres delante.', [recAl(85), num('fondo', 'Grueso del corazón', 40, 20, 80, 1), recRe, recHo], p => gRecBulto(p), { placa: true });
mEsc('apoyados', 'Apóyate en mí', 'Un corazón grande y otro pequeño que se apoyan.', [recAl(85), recGr(14, 6, 30), recRe, recCa(2), recHo], p => gRecEsc(p, REC_ESC.apoyados));
mEsc('abrazo', 'El abrazo', 'Dos figuras abrazadas que juntas son un corazón.', [recAl(105), recGr(16, 8, 30), recRe, recCa(3), recHo], p => gRecEsc(p, REC_ESC.abrazo), { placa: true });
mEsc('cruzados', 'Por todos los lados', 'Dos corazones cruzados: se ve un corazón desde cualquier sitio.', [recAl(100), recGr(6, 4, 14), recRe, recCa(0.8), recHo], p => gRecEsc(p, REC_ESC.cruzados));
mEsc('cinta', 'Corazón de cinta', 'Una cinta que se cruza y dibuja un corazón, con los nombres en el pie.', [recAl(110), recGr(30, 15, 60, 'Fondo'), recRe], p => gRecEsc({ holgura: 0, ...p }, REC_ESC.cinta), { placa: 'En el pie', sinBase: true });
mEsc('columpio', 'Corazón colgante', 'Un marco de corazón con otro más pequeño colgado dentro, que se balancea.', [recAl(105, 90), recRe, recHo], p => gRecEsc(p, REC_ESC.columpio));
mEsc('tunel', 'Túnel de corazones', 'Corazones huecos, uno detrás de otro, hasta vuestras iniciales.', [cnt('capasN', 'Cuántos corazones', 4, 3, 7), recAl(95), num('aro', 'Ancho de los aros (más ancho = menos hueco)', 8, 4, 12, 0.5), recGr(6, 4, 14), num('hueco', 'Separación entre corazones', 9, 4, 30, 1), recRe, recHo], p => gRecEsc(p, REC_ESC.tunel));
mEsc('capas', 'Capas de amor', 'Corazones de más grande a más pequeño, con los nombres delante.', [cnt('capasN', 'Cuántas capas', 4, 2, 9), chk('degradado', 'Cada corazón de un color', false), recAl(95), recGr(9, 5, 20), num('hueco', 'Separación entre corazones', 3, 1, 20, 1), recRe, recHo], p => gRecEsc(p, REC_ESC.capas), { placa: true });
mEsc('diamante', 'Corazón tallado', 'Un corazón de caras, como una piedra preciosa.', [recAl(90), num('fondo', 'Grueso del corazón', 40, 20, 80, 1), recRe, recHo], p => gRecBulto(p, true), { placa: true });
mEsc('infinito', 'Infinito para dos', 'Un infinito de pie con un corazón en cada lazo.', [num('ancho', 'Largo', 150, 100, 230, 1), num('alto', 'Alto del infinito', 14, 6, 40, 1), recRe, recHo], p => gRecInfDuo(p));
mEsc('arbol', 'Nuestro árbol', 'Un árbol con la copa en forma de corazón que se monta cruzando dos piezas.', [recAl(120, 80), recGr(6, 4, 14), recRe, recCa(0.8), recHo], p => gRecEsc(p, REC_ESC.arbol), { placa: true, pal: 'arbol', solo: ['arbol', 'otono'] });
mEsc('rosa', 'Rosa sobre un corazón', 'Una rosa de pétalos en relieve sobre un corazón con vuestros nombres.', [txt('texto2', 'Debajo (vacío = nada)', ''), num('ancho', 'Ancho', 120, 80, 220, 1), chk('hojas', 'Hojas', true), num('borde', 'Alto del borde', 3, 1, 10, 0.5), recRe], p => gRecRosaPlato(p), { placa: 'Nombres', sinBase: true, pal: 'escul' });
mEsc('jarron', 'Jarrón de corazón', 'Un jarrón con la boca en forma de corazón y vuestros nombres en el plato.', [num('ancho', 'Ancho', 82, 50, 160, 1), num('alto', 'Alto', 125, 60, 230, 1), num('gira', 'Giro (el jarrón sube retorcido)', 0, -90, 90, 1, { unit: '°' }), num('pared', 'Pared', 2, 1.2, 4, 0.2), recRe, recHo], p => gRecJarron(p));
mEsc('equilibrio', 'En equilibrio', 'Unas piedras apiladas con un corazón encima.', [recAl(120, 100), recRe, recHo], p => gRecEquilibrio(p), { placa: true });
/* siluetas */
const mSil = (id, n, d, dis, ps, o = {}) => { const t = REC_SIL[dis].tam, mx = Math.floor(238 / Math.max(1.03, t[0] / t[1])), al = Math.min(mx, o.alto || Math.round(Math.min(130, 150 * t[1] / t[0]))); return M('rec-silueta-' + id, n, d, [...ps, txt('frase', 'En la peana (vacío = nada)', '', { show: p => p.peanaF !== 'pies' }), recDos2(), fnt('fuente', 'Fuente', o.fuente || 'pacifico', { mini: 'fuente', muestra: 'nombre1', prueba: 'Leo' }), num('tamTexto', 'Tamaño de los nombres', 100, 40, 140, 5, { unit: '%' }), recEsp, num('linea', 'Grosor de la línea', 2.4, 1.6, 6, 0.2), num('puntas', o.suelo ? 'Alargar la línea en punta' : 'Alargar en punta las líneas de los nombres que muevas', 0, 0, 100, 5, { unit: '%' }), ...regColores(o.pal || 'crema2'), recUno, recSit, ...recPea(), recPc('2', p => !p.uno), num('alto', 'Alto del dibujo', al, Math.min(50, al), mx, 1), num('grosor', 'Grosor', 4, 3, 12, 0.5), num('holgura', 'Holgura de la ranura (por lado)', 0.15, 0, 0.5, 0.05, { pista: '¿No entra? Súbela. ¿Baila? Bájala.' })], p => gRec({ relieve: 0.8, canto: 0, mayus: false, peanaC: '2', ...p }, REC['s' + dis]), { grupo: 'recuerdo', comunes: ['nombre1', 'nombre2', 'frase'], muestras: true }); };
mSil('manos', 'Manos cogidas', 'Dos manos que se agarran, con un nombre a cada lado.', 'manos', regDos());
mSil('menique', 'Promesa de meñique', 'Dos meñiques enganchados delante de un corazón.', 'menique', regDos(), { suelo: true });
mSil('entrelazadas', 'Manos entrelazadas', 'Dos manos juntas, con puños de jersey y una pulsera.', 'entrelazadas', regDos(), { suelo: true });
mSil('beso', 'Primer beso', 'Una pareja a punto de besarse.', 'beso', regDos());
mSil('en-brazos', 'En brazos', 'Él la levanta del suelo.', 'vuelo', regDos());
mSil('baile', 'Baile de boda', 'Una pareja de novios bailando, con los nombres en el velo.', 'baile', regDos());
mSil('abrazo', 'Abrazo en un corazón', 'Una pareja abrazada dentro de un corazón.', 'abrazo', regDos());
mSil('luna', 'Luz de luna', 'Dos personas sentadas en una luna, mirando lejos.', 'luna', regDos());
mSil('perfiles', 'Perfiles en un corazón', 'Dos caras que se miran dentro de un corazón.', 'perfiles', regDos(), { suelo: true });
mSil('infinito', 'Abrazo infinito', 'Una pareja abrazada en el centro de un infinito.', 'infinito', regDos());
mSil('pregunta', 'La pregunta', 'De rodillas, con el anillo, debajo de un arco.', 'pregunta', regDos());
mSil('juntos', 'Juntos', 'Dos personas de pie, una apoyada en la otra.', 'juntos', regDos(), { suelo: true });
mSil('paseo', 'Paseo', 'Una pareja que camina de la mano.', 'paseo', regDos());
mSil('marco', 'Corazón con nombres', 'Un corazón de una línea con los dos nombres dentro.', 'marco', regDos());
mSil('iniciales', 'Iniciales y corazón', 'Vuestras iniciales con un corazón en medio.', 'iniciales', regDos());
mSil('love', 'Una palabra y los nombres', 'Una palabra grande y vuestros nombres debajo.', 'love', [txt('palabra', 'Palabra', 'Amor'), ...regDos()]);
mSil('tu-y-yo', 'Tú y yo', 'Los dos nombres con un & grande y un corazón en cada punta.', 'tuyyo', regDos());
mSil('aniversario', 'Aniversario', 'Los años que lleváis juntos, en grande.', 'aniversario', [txt('palabra', 'Número', '10'), ...regDos()]);
mSil('propia', 'Tu propio dibujo', 'Sube una silueta en SVG o PNG y ponle los nombres.', 'propio', [img('img', 'Tu dibujo (SVG, PNG o JPG)', 'dibujo'), UMB, num('tamDib', 'Tamaño del dibujo', 100, 40, 190, 5, { unit: '%' }), ...regDos()], { suelo: true });
const mTar = (id, n, d, dis, ps, o = {}) => M('rec-tarjeta-' + id, n, d, [...ps, sel('adorno', 'Dibujo', o.ado || 'corazon', REC_ADO, { mini: 'recAdorno' }), sel('trazo', 'Trazo del dibujo', o.trz || 'limpio', REC_TRZ, { mini: 'recTrazo', show: p => p.adorno !== 'nada' }), ...(o.rayada ? [] : [chk('papel', 'Papel rayado: una línea bajo cada texto', false)]), txt('frase', 'En la peana (vacío = nada)', '', { show: p => p.donde === 'pie' && p.peanaF !== 'pies' }), recDos2(p => p.donde === 'pie'), ...regLetra(o.fuente || 'dancing', { sinGiro: true, muestra: o.muestra || 'titulo' }), recEsp, sel('acabado', 'Textos y dibujos', 'relieve', { relieve: 'En relieve', ras: 'A ras (con AMS)', grabado: 'Grabados, un solo color' }), sel('donde', 'Cómo va', 'pie', { pie: 'De pie, con peana', pata: 'De pie, con una pata por detrás', pared: 'Suelta' }), ...recPea(p => p.donde === 'pie'), ...regColores(o.pal || 'carta'), recUno, recPc('1', p => p.donde === 'pie' && !p.uno), recSit, num('alto', 'Alto', o.alto || 84, 50, o.max || 165, 1), num('grosor', 'Grosor (con pata, 4,2 mm como poco)', 2.4, 1.6, 6, 0.2), num('relieve', 'Altura o profundidad', 0.6, 0.2, 1.2, 0.2), num('holgura', 'Holgura de la ranura (por lado)', 0.15, 0, 0.5, 0.05, { show: p => p.donde !== 'pared' })], p => gRec({ canto: 0, mayus: false, ...p }, REC['s' + dis]), { grupo: 'recuerdo', comunes: ['frase'], muestras: true });
mTar('romantica', 'Tarjeta romántica', 'Una tarjeta con su corazón, un mensaje y la firma.', 'tromantica', [txt('titulo', 'Título', 'Sé mía'), txt('texto', 'Mensaje', 'Tú y yo'), txt('firma', 'Firma', 'Leo'), txt('fechaT', 'Fecha (vacío = nada)', '')], { pal: 'crema' });
mTar('ceras', 'Tarjeta pintada con ceras', 'Una tarjeta con dos corazones rayados, como hechos a mano.', 'tcera', [txt('titulo', 'Título', 'Siempre'), txt('texto', 'Mensaje', 'Tú y yo'), txt('firma', 'Firma', 'Leo'), txt('fechaT', 'Fecha (vacío = nada)', '')], { ado: 'dos', trz: 'cera' });
mTar('carta', 'Carta de amor', 'Una hoja de cuaderno con tu carta escrita.', 'tcarta', [txt('titulo', 'Saludo', 'Querida Mia:'), area('texto', 'Carta, una frase por renglón (hasta 7)', 'Contigo todo\nes más fácil.'), txt('firma', 'Despedida', 'Te quiere, Leo'), txt('fechaT', 'Fecha (vacío = nada)', '')], { alto: 120, max: 200, rayada: true });
mTar('nombres', 'Corazón y nombres', 'Una tarjeta con un corazón punteado y vuestros nombres.', 'tnombres', [...regDos(), txt('texto', 'Debajo (vacío = nada)', '14.02.2027')], { muestra: 'nombre1', trz: 'puntos' });
const mLl = (id, n, d, dis, ps, o = {}) => M('rec-ll-' + id, n, d, [...ps, regDetras, fnt('fuente', 'Fuente', o.fuente || 'pacifico', { mini: 'fuente', muestra: o.muestra || 'nombre1', prueba: 'Leo' }), num('tamTexto', 'Tamaño del texto (100 % = lo máximo que cabe)', 100, 40, 100, 5, { unit: '%' }), recEsp, ...regColores(o.pal || 'rojo'), recUno, recSit, ...regAro(o.aro || 'fuera'), num('ancho', o.nomAncho || (o.par ? 'Ancho de los dos juntos' : 'Ancho'), o.ancho || 60, o.min || 30, 160, 1), num('grosor', 'Grosor', 3.6, 2, 10, 0.2), num('relieve', 'Altura del relieve', 0.8, 0.4, 2, 0.2), num('canto', 'Canto de arriba redondeado', 0.6, 0, 2, 0.2), ...(o.encaja ? [num('holgura', 'Holgura entre los dos (por lado)', 0.1, 0, 0.4, 0.05)] : []), ...(o.lista ? [recLisP] : []), cnt('copias', 'Cuántos iguales', 1, 1, 12)], p => recLista(p, 'nombre1', p => gRecLl({ holgura: 0.1, ...p }, RECLL[dis])), { grupo: 'regalo', comunes: ['nombre1', 'nombre2', 'fecha'], muestras: true });
const llUno = (l, v) => txt('nombre1', l || 'Nombre', v || 'Leo');
const recSimN = regSimP(undefined).map(q => q.k === 'simbolo' ? { ...q, opts: { corazon: 'Corazón', nada: 'Ninguno', ...q.opts } } : { ...q, show: p => p.simbolo !== 'nada' });
mLl('nombre', 'Llavero con tu nombre', 'Letras gordas y un corazón al final, con su contorno.', 'nombre', [llUno(), ...recSimN, sel('formaN', 'Forma', 'contorno', { contorno: 'Sigue las letras', pastilla: 'Pastilla' }), chk('borde', 'Línea alrededor', false)], { fuente: 'fredoka', pal: 'rosa', ancho: 26, min: 14, nomAncho: 'Alto', lista: true });
mLl('corazon', 'Llavero corazón con nombre', 'Un corazón con un nombre y un símbolo debajo.', 'corazon', [llUno(), ...recSimN, sel('formaN', 'Forma', 'clasico', { clasico: 'Clásico', redondo: 'Redondito', ancho: 'Ancho' }), chk('borde', 'Línea alrededor', true)], { pal: 'rojo', ancho: 54, lista: true });
mLl('placa', 'Placa con dos nombres', 'Una placa con un símbolo entre los dos nombres.', 'placa2', [...regDos(), ...recSimN, chk('borde', 'Línea alrededor', true)], { fuente: 'archivo', pal: 'fucsia', ancho: 32, min: 20 });
mLl('candado', 'Candado y llave', 'Un candado para uno y la llave para el otro, cada cual con su nombre.', 'candado', regDos(), { pal: 'oroRojo', par: true, ancho: 96, aro: 'no' });
mLl('sol-luna', 'Sol y luna', 'Una luna y un sol que se juntan en dos llaveros.', 'sol', regDos(), { pal: 'noche', par: true, encaja: true, ancho: 66 });
mLl('yin-yang', 'Yin y yang', 'Dos mitades que giran juntas, con un corazón en cada una.', 'yin', regDos(), { pal: 'negro', par: true, encaja: true });
mLl('infinito', 'Infinito', 'Un infinito con un nombre en cada lazo.', 'infinito', regDos(), { ancho: 76 });
mLl('latido', 'Latido', 'Un electro que acaba en corazón, con su nombre.', 'latido', [llUno('Texto', 'late por Mia')], { pal: 'neon', ancho: 70 });
mLl('letra-corazon', 'Letra y corazón', 'Tu inicial en grande con la suya dentro de un corazón.', 'letra', regDos(), { fuente: 'dmserif', pal: 'neon', ancho: 52 });
mLl('sitio', 'Nuestro sitio', 'El marcador del mapa con el lugar que solo entendéis vosotros.', 'sitio', [area('texto', 'Texto', 'Aquí\nempezó\ntodo')], { muestra: 'texto', fuente: 'fredoka', ancho: 42 });
mLl('entrada', 'Entrada para dos', 'Una entrada con vuestros nombres y la fecha.', 'entrada', [txt('titulo', 'Título', 'ENTRADA PARA DOS'), llUno('Nombres', 'Leo y Mia'), fec('fecha', 'Vuestro día', '2027-02-14'), recFor()], { pal: 'rosa', ancho: 76 });
mLl('chapa', 'Chapa de identidad', 'Como las del ejército, pero para que te lo devuelvan a casa.', 'chapa', [llUno(), area('texto', 'Texto', 'Si me pierdo,\nllévame\ncon Mia'), fec('fecha', 'Fecha', '2027-02-14'), recFor()], { pal: 'noche', fuente: 'fredoka', ancho: 34 });
mLl('vinilo', 'Vinilo', 'Un disco con el título de vuestra canción.', 'vinilo', [txt('titulo', 'Arriba', 'Por fin'), txt('texto', 'Abajo', 'nuestra canción')], { muestra: 'titulo', pal: 'neon', ancho: 56 });
mLl('casete', 'Casete', 'Una cinta de casete grabada para alguien.', 'casete', [txt('titulo', 'En la etiqueta', 'Para Mia'), txt('texto', 'Debajo', 'CARA A · CANCIONES DE AMOR')], { muestra: 'titulo', pal: 'retro', ancho: 72 });
mLl('sobre', 'Sobre con corazón', 'Un sobre cerrado con un corazón.', 'sobre', [llUno('Para quién', 'para Mia')], { pal: 'piedra', ancho: 58 });
mLl('flecha', 'Flecha de Cupido', 'Una flecha con la punta de corazón y un nombre.', 'flecha', [llUno()], { pal: 'neon', ancho: 92 });
mLl('aguacates', 'Medias naranjas de aguacate', 'Dos mitades de aguacate: una con hueso y otra con hueco.', 'aguacate', regDos(), { pal: 'aguacate', par: true, ancho: 82, fuente: 'fredoka' });
mLl('cartas', 'Pareja de cartas', 'Una carta de corazones y otra de picas con vuestras iniciales.', 'cartas', regDos(), { pal: 'cartas', par: true, ancho: 82, fuente: 'dmserif' });
mLl('cafe', 'Primer café', 'Una taza con un nombre y un corazón de vapor.', 'cafe', [llUno()], { pal: 'cafe', ancho: 50 });
mLl('corazones', 'Dos corazones juntos', 'Dos corazones que se acoplan, con vuestras iniciales.', 'parejita', regDos(), { fuente: 'dmserif', pal: 'rosado', par: true, encaja: true, ancho: 76 });
M('placa-prof', 'Placa profesional', 'Logo, nombre y profesión, con base para estar de pie.', [txt('texto', 'Nombre', 'LUANA RUIZ'), fnt('fuente', 'Fuente', 'bebas'), txt('texto2', 'Profesión', 'ABOGADA'), chk('logo', 'Incluir logo', true), img('img', 'Logo', 'logo', { show: p => p.logo }), { ...UMB, show: p => p.logo }, num('ancho', 'Ancho del nombre', 150, 60, 240), num('alto', 'Relieve', 3, 1, 10)], p => gProfesional(p));

// Colorear
const COL = (o = {}) => [img('img', 'Dibujo (líneas negras)', 'dibujo'), UMB, num('ancho', 'Tamaño', 100, 40, 200), num('grosorLinea', 'Grosor de línea', 1.2, 0.6, 3, 0.1), ...(o.offset !== undefined ? [num('offset', 'Margen', o.offset, 2, 20)] : []), ...(o.forma ? [shp(o.forma, ['circulo', 'cuadrado', 'corazon', 'ovalo', 'hexagono', 'flor', 'nube'])] : [])];
M('col-relieve', 'Colorear con bordes en relieve', 'Las líneas del dibujo en relieve.', COL(), p => gColorear(p, { v: 'relieve' }));
M('col-hundida-forma', 'Colorear con imagen hundida (forma)', 'Dibujo grabado en una placa con forma.', COL({ forma: 'circulo', offset: 8 }), p => gColorear(p, { v: 'hundida-forma' }));
M('col-hundida-offset', 'Colorear con imagen hundida (contorno)', 'La placa sigue la silueta del dibujo.', COL({ offset: 6 }), p => gColorear(p, { v: 'hundida-offset' }));
M('col-2partes', 'Colorear en 2 partes', 'Marco y pieza que encaja.', COL(), p => gColorear(p, { v: '2partes' }));
M('puzzle', 'Rompecabezas', 'Puzle con encajes y dibujo opcional.', [num('ancho', 'Ancho', 120, 50, 220), num('alto', 'Alto', 90, 40, 220), cnt('cols', 'Columnas', 4, 2, 12), cnt('filas', 'Filas', 3, 2, 12), num('corte', 'Holgura de corte', 0.4, 0.2, 1, 0.05), cnt('semilla', 'Variante', 7, 1, 99), chk('dibujo', 'Dibujo en relieve', true), img('img', 'Dibujo', 'dibujo', { show: p => p.dibujo }), { ...UMB, show: p => p.dibujo }, chk('bandeja', 'Bandeja', true)], p => gPuzzle(p));
M('multipartes', 'Imagen multipartes', 'El dibujo se divide en piezas que encajan en una bandeja.', COL(), p => gMultipartes(p));

// Oficina
M('portalapices', 'Portalápices con nombre', 'Bote y nombre para pegar delante.', [txt('texto', 'Nombre', 'LAURA'), fnt('fuente', 'Fuente', 'luckiest'), shp('rect', ['rect', 'capsula', 'ovalo', 'hexagono']), num('ancho', 'Ancho', 90, 50, 160), num('fondo', 'Fondo', 55, 30, 100), num('alto', 'Alto', 90, 40, 140), num('pared', 'Pared', 1.8, 1.2, 4, 0.2), chk('corazones', 'Corazones decorativos', true)], p => gPortalapices(p));
const MP = [txt('texto', 'Nombre', 'Lucía'), fnt('fuente', 'Fuente', 'vibes'), num('ancho', 'Ancho', 40, 25, 60), num('largo', 'Largo', 150, 100, 200), num('sep', 'Tamaño del patrón', 8.5, 4, 20)];
M('mp-floral', 'Marcapáginas floral con nombre', 'Flores en relieve.', MP, p => gMarcapaginas(p, { estilo: 'floral' }));
M('mp-elegante', 'Marcapáginas elegante', 'Doble borde y nombre en caligrafía.', MP, p => gMarcapaginas(p, { estilo: 'elegante' }));
M('mp-geometrico', 'Marcapáginas geométrico', 'Rombos en relieve.', MP, p => gMarcapaginas(p, { estilo: 'geometrico' }));
M('mp-imagen', 'Marcapáginas con imagen', 'Tu dibujo arriba y el nombre.', [...MP, img('img', 'Imagen', 'silueta'), UMB], p => gMarcapaginas(p, { estilo: 'imagen' }));
M('mp-silueta', 'Marcapáginas con silueta (castillo)', 'La parte de arriba asoma del libro con la silueta que quieras.', [...MP, img('img', 'Silueta', 'castillo'), UMB], p => gMarcapaginas(p, { estilo: 'silueta' }));
M('tarjeta', 'Tarjeta de presentación', 'Tarjeta de 85 × 55 mm con QR opcional.', [txt('nombre', 'Nombre', 'Maria Bravo'), fnt('fuente', 'Fuente del nombre', 'montserrat'), txt('cargo', 'Cargo', 'Desarrolladora Full Stack'), area('datos', 'Datos de contacto', 'mariaba.pages.dev\ngithub.com/laloba04'), chk('qr', 'Incluir QR', true), txt('url', 'Enlace del QR', 'https://mariaba.pages.dev', { show: p => p.qr })], p => gTarjeta(p));
M('tarjeta-tela', 'Tarjeta de presentación con tela', 'Fondo con textura de tejido y texto en relieve.', [txt('nombre', 'Nombre', '@tumarca'), fnt('fuente', 'Fuente del nombre', 'righteous'), txt('cargo', 'Cargo / lema', 'Modelos 3D personalizados'), area('datos', 'Datos de contacto', 'tumarca.com'), chk('qr', 'Incluir QR', true), txt('url', 'Enlace del QR', 'https://', { show: p => p.qr }), sel('textura', 'Textura', 'cuadricula', { cuadricula: 'Lino', rombos: 'Rombos', diagonales: 'Sarga', panal: 'Panal' })], p => gTarjeta(p));
M('soporte-tarjetas', 'Soporte de tarjetas', 'Tarjetero de mesa con tu nombre.', [txt('texto', 'Texto', '@tumarca'), fnt('fuente', 'Fuente', 'righteous')], p => gSoporteTarjetas(p));
M('portaboli', 'Porta-bolígrafos de rejilla', 'Huecos cuadrados para rotuladores.', [cnt('cols', 'Columnas', 5, 1, 12), cnt('filas', 'Filas', 5, 1, 12), num('celda', 'Hueco', 15, 8, 40), num('alto', 'Alto', 80, 20, 150), num('pared', 'Pared', 1.6, 1, 4, 0.2), num('suelo', 'Suelo', 2, 1, 5, 0.2), sel('tipo', 'Tipo', 'rect', { rect: 'Cuadrado', hex: 'Panal' })], p => gOrganizador(p));
M('organizador-hex', 'Organizador de panal', 'Celdas hexagonales.', [cnt('cols', 'Columnas', 4, 1, 10), cnt('filas', 'Filas', 3, 1, 10), num('celda', 'Celda', 30, 12, 60), num('alto', 'Alto', 70, 20, 150), num('pared', 'Pared', 1.8, 1, 4, 0.2), num('suelo', 'Suelo', 2, 1, 5, 0.2), sel('tipo', 'Tipo', 'hex', { rect: 'Cuadrado', hex: 'Panal' })], p => gOrganizador(p));


const TERMO = (o = {}) => [{ ...shp(o.forma || 'corazon', ['corazon', 'circulo', 'cuadrado', 'ovalo', 'estrella', 'flor', 'lazo', 'nube', 'hexagono', 'bola', 'arbol', 'galleta', 'casa', 'campana']), show: p => !(p.diseno === 'imagen' && p.formaImg) }, sel('perfil', 'Perfil', o.perfil || 'cupula', { cupula: 'Cúpula acolchada', bandeja: 'Bandeja (cajita)' }), num('angulo', 'Inclinación de pared', 70, 45, 85, 1, { unit: '°', show: p => p.perfil === 'bandeja' }),
  num('tam', 'Tamaño', o.tam || 70, 30, 150), sel('diseno', 'Diseño', o.diseno || 'texto', { texto: 'Texto', imagen: 'Imagen', copo: 'Copo de nieve', patron: 'Patrón', ninguno: 'Liso' }),
  area('texto', 'Texto', o.texto ?? 'Feliz\nNavidad', { show: p => p.diseno === 'texto' }), fnt('fuente', 'Fuente', o.fuente || 'pacifico', { show: p => p.diseno === 'texto' }),
  img('imgD', 'Imagen del diseño', 'silueta', { show: p => p.diseno === 'imagen' }),
  num('tamDiseno', 'Tamaño del dibujo', 100, 50, 170, 5, { unit: '%', show: p => p.diseno !== 'ninguno' }),
  sel('colorImg', 'Imagen', 'color', { color: 'En color (detecta los colores)', byn: 'Blanco y negro (umbral)' }, { show: p => p.diseno === 'imagen' }),
  cnt('nColores', 'Número de colores', 4, 2, 8, { show: p => p.diseno === 'imagen' && p.colorImg !== 'byn' }),
  { ...UMB, show: p => p.diseno === 'imagen' && p.colorImg === 'byn' },
  chk('formaImg', 'La forma sigue la silueta de la imagen', true, { show: p => p.diseno === 'imagen' }), num('margenImg', 'Margen alrededor de la imagen', 3, 1, 15, 0.5, { show: p => p.diseno === 'imagen' && p.formaImg }),
  { ...pat('rombos', 'patron', 'Patrón'), show: p => p.diseno === 'patron' }, num('sep', 'Separación del patrón', 6, 3, 15, 0.5, { show: p => p.diseno === 'patron' }), cnt('semilla', 'Variante', 3, 1, 50, { show: p => p.diseno === 'copo' || p.diseno === 'patron' }),
  sel('estilo', 'Diseño en el molde', 'liso', { liso: 'Liso (sin dibujo, como el vídeo)', relieve: 'En relieve', hundido: 'Hundido' }),
  num('alto', 'Altura (profundidad de cada mitad)', o.alto || 12, 2, 40), num('redondeo', 'Redondeo del borde', 7, 1, 25, 0.5, { show: p => p.perfil !== 'bandeja' }), num('relieveD', 'Profundidad del diseño', 1.2, 0.4, 3, 0.1, { show: p => p.estilo !== 'liso' }),
  num('eva', 'Holgura entre moldes (grosor de la malla o lámina)', o.eva || 2, 0.5, 6, 0.1), num('base', 'Grosor de la base', 3, 2, 8, 0.5), sel('piezas', 'Piezas', 'ambas', { ambas: 'Macho + hembra', macho: 'Solo macho' }),
  num('grosorMacho', 'Grosor de la placa del macho', 2, 1, 10, 0.5, { show: p => p.molde !== 'bloque' }), sel('molde', 'Tipo de molde', 'plano', { plano: 'Bandeja + placa con la forma', bloque: 'Bloque cuadrado' }), chk('guias', 'Guías de centrado en las esquinas', true, { show: p => p.molde === 'bloque' }),
  chk('malla', 'Incluir la figura de malla para imprimir', o.malla ?? true), sel('rejilla', 'Agujeros de la malla', 'cuadricula', { cuadricula: 'Cuadrados', rombos: 'Rombos', panal: 'Hexágonos', mosaico: 'Mosaico' }, { show: p => p.malla }),
  num('paso', 'Tamaño de agujero', 3.2, 2, 8, 0.2, { show: p => p.malla }), num('hilo', 'Grosor del hilo', 0.9, 0.5, 2, 0.1, { show: p => p.malla }), num('bordeMalla', 'Borde macizo', 2.5, 1, 6, 0.5, { show: p => p.malla }),
  num('eMalla', 'Grosor de la malla', 0.8, 0.4, 2, 0.1, { show: p => p.malla }), num('pestana', 'Pestaña plana alrededor de la malla', 2, 0, 10, 0.5, { show: p => p.malla }), num('minDiseno', 'Grosor mínimo de las líneas del dibujo', 1.4, 0.8, 3, 0.1, { show: p => p.malla && p.diseno !== 'ninguno' }), sel('disenoMalla', 'Diseño en la malla', 'macizo', { macizo: 'Macizo (como bordado)', malla: 'Malla de otro color' }, { show: p => p.malla && p.diseno !== 'ninguno' }), chk('anilla', 'Pestaña para colgar', false, { show: p => p.malla }), num('movColgar', 'Mover la pestaña', 0, -100, 100, 5, { unit: '%', show: p => p.malla && p.anilla }), sel('trasera', 'Malla trasera', o.trasera || 'si', { si: 'Sí', no: 'Solo la delantera' }, { show: p => p.malla }),
  sel('cierre', 'Cierre', 'rosca', { rosca: 'Rosca arriba + clip abajo', remaches: 'Remaches a presión', pivotes: 'Pivotes pequeños', no: 'Ninguno' }, { show: p => p.malla && p.trasera !== 'no' }),
  num('holgRem', 'Ajuste del remache (más = más suelto)', 0.1, 0, 0.3, 0.02, { show: p => p.malla && p.trasera !== 'no' && p.cierre === 'remaches' }),
  num('holgRosca', 'Holgura de la rosca', 0.35, 0.15, 0.8, 0.05, { show: p => p.malla && p.trasera !== 'no' && p.cierre === 'rosca' }),
  num('holgCanal', 'Holgura del hueco de la boquilla en el molde', 1.5, 0.5, 4, 0.25, { show: p => p.malla && p.trasera !== 'no' && p.cierre === 'rosca' })];
M('termo', 'Generador de termoformado', 'Cualquier forma, en cúpula acolchada o en bandeja, con texto, imagen o copo.', TERMO({ texto: 'Mamá', forma: 'corazon', eva: 1, anilla: true }), p => gTermo(p));
M('termo-nav', 'Molde de termoformado navideño', 'Bolsita de malla de dos caras con mensaje de Navidad, y sus moldes.', TERMO({ texto: 'Feliz\nNavidad', forma: 'corazon', eva: 1, anilla: true }), p => gTermo(p));
M('termo-copo', 'Molde de termoformado: copo', 'Bolsita de malla con un copo de nieve, y sus moldes.', TERMO({ forma: 'flor', diseno: 'copo', texto: '', eva: 1, anilla: true }), p => gTermo(p));


// Modelos curvos y especiales
const ROD = (o = {}) => [num('diametro', 'Diámetro', 30, 15, 60), num('largo', 'Largo', 100, 40, 200), sel('diseno', 'Diseño', o.diseno || 'patron', { patron: 'Patrón', dibujo: 'Dibujo nuestro repetido', texto: 'Texto', imagen: 'Imagen' }), sel('dib', 'Dibujo', o.dib || 'flor', CORT_NOM, { mini: 'cortDib', show: p => p.diseno === 'dibujo' }), chk('relleno', 'Con el dibujo relleno', false, { show: p => p.diseno === 'dibujo' }),
  { ...pat(o.patron || 'mosaico'), show: p => p.diseno === 'patron' }, num('sep', 'Tamaño del patrón', o.sep || 8, 3, 25, 0.5, { show: p => p.diseno === 'patron' }), num('grosorLinea', 'Grosor de línea', 1.2, 0.6, 3, 0.1, { show: p => p.diseno === 'patron' || p.diseno === 'dibujo' }), cnt('semilla', 'Variante', 4, 1, 99, { show: p => p.diseno === 'patron' }),
  txt('texto', 'Texto', 'Hecho a mano', { show: p => p.diseno === 'texto' }), fnt('fuente', 'Fuente', 'pacifico', { show: p => p.diseno === 'texto' }), img('img', 'Imagen', 'dibujo', { show: p => p.diseno === 'imagen' }), { ...UMB, show: p => p.diseno === 'imagen' },
  sel('cubrir', 'Cómo poner la imagen', 'una', { una: 'Una vez, en el centro', repetir: 'Repetida, cubriendo todo el rodillo', estirar: 'Estirada a todo el rodillo' }, { show: p => p.diseno === 'imagen' }),
  num('tamImg', 'Tamaño de cada repetición', o.tamImg || 30, 5, 80, 0.5, { show: p => p.diseno === 'dibujo' || p.diseno === 'imagen' && p.cubrir === 'repetir' }), ...[num('sepT', 'Separación', o.sepT || 0, 0, 20, 0.5), chk('desfase', 'Filas alternas, como ladrillos', !!o.desfase), chk('alterna', 'Uno del derecho y otro en espejo', false), num('giroT', 'Giro de cada dibujo', 0, -90, 90, 5, { unit: '°' })].map(q => ({ ...q, show: p => p.diseno === 'dibujo' || p.diseno === 'imagen' && p.cubrir === 'repetir' })),
  sel('estilo', 'Relieve', 'relieve', { relieve: 'En relieve', hundido: 'Hundido' }), num('relieve', 'Profundidad', 1.2, 0.4, 3, 0.1), num('eje', 'Ø del eje', 8, 4, 14, 0.5), chk('guias', 'Guías de grosor en los extremos', true), num('masa', 'Grosor de la masa', 4, 1, 10, 0.5, { show: p => p.guias })];
M('rodillo', 'Rodillo de textura', 'Rodillo para marcar arcilla, fondant o masa con un patrón, texto o dibujo.', ROD(), p => gRodillo(p));
M('rodillo-dibujo', 'Rodillo de dibujos', 'Rodillo con un dibujo repetido por toda la masa, recto o en filas alternas.', ROD({ diseno: 'dibujo', dib: 'flor', tamImg: 20, sepT: 2, desfase: true }), p => gRodillo(p));
M('rodillo-mosaico', 'Rodillo de textura: mosaico', 'Mosaico irregular continuo.', ROD({ patron: 'mosaico', sep: 7 }), p => gRodillo(p));
const EY = (o = {}) => [shp(o.forma || 'flor', ['circulo', 'ovalo', 'cuadrado', 'corazon', 'flor', 'estrella', 'nube', 'hexagono', 'conejo', 'galleta', 'huella']), num('tam', 'Tamaño', o.tam || 32, 15, 80), num('redondeo', 'Redondeo de esquinas', o.redondeo ?? 0, 0, 8, 0.5),
  sel('cara', 'Cara del émbolo', o.cara || 'plana', { plana: 'Plana (sello)', cupula: 'Cóncava (cúpula)' }), num('hondo', 'Profundidad de la cúpula', 5, 1, 12, 0.5, { show: p => p.cara === 'cupula' }),
  sel('diseno', 'Marca en la pieza', o.diseno || 'texto', { texto: 'Texto', imagen: 'Imagen', ninguno: 'Sin marca' }), txt('texto', 'Texto', o.texto || 'M', { show: p => p.diseno === 'texto' }), fnt('fuente', 'Fuente', 'luckiest', { show: p => p.diseno === 'texto' }), img('img', 'Imagen', 'logo', { show: p => p.diseno === 'imagen' }), { ...UMB, show: p => p.diseno === 'imagen' },
  num('relieve', 'Relieve de la marca', 1, 0.4, 2.5, 0.1), num('alto', 'Altura del cortador', 16, 8, 30), num('pared', 'Pared', 1.2, 0.8, 2.4, 0.1), num('holgura', 'Holgura del émbolo', 0.35, 0.15, 0.8, 0.05)];
M('eyector', 'Cortador con eyector', 'Corta y expulsa la pieza marcada (brigadeiros, fondant, arcilla).', EY(), p => gEyector(p));
M('eyector-cupula', 'Eyector de cúpula redondeada', 'El émbolo es cóncavo: la pieza sale abombada.', EY({ forma: 'circulo', cara: 'cupula', diseno: 'ninguno', tam: 30 }), p => gEyector(p));
M('eyector-escala', 'Eyector redondeado a escala', 'Forma con las esquinas suavizadas al tamaño que quieras.', EY({ forma: 'estrella', redondeo: 3, tam: 40, diseno: 'ninguno' }), p => gEyector(p));
M('eyector-caramelo', 'Eyector de molde de caramelo', 'Forma redondeada y cara cóncava, para caramelo o chocolate.', EY({ forma: 'corazon', cara: 'cupula', redondeo: 2, diseno: 'texto', texto: '♥', tam: 34 }), p => gEyector(p));
M('rosa3d', 'Rosa 3D', 'Rosa de pétalos curvos con base para coletero.', [num('diametro', 'Diámetro', 45, 25, 90), num('alto', 'Altura', 22, 10, 45), cnt('capas', 'Capas de pétalos', 4, 2, 6), cnt('petalos', 'Pétalos en la capa interior', 3, 3, 6), num('apertura', 'Apertura exterior', 38, 10, 45, 1, { unit: '°' }), num('grosorP', 'Grosor de pétalo', 0.9, 0.6, 1.6, 0.1), sel('base', 'Base', 'coletero', { coletero: 'Con ranuras para coletero', plana: 'Plana (broche, imán)' })], p => gRosa3D(p), { note: 'Imprime de pie, sin soportes, con 2 perímetros.' });
M('micro', 'Mini micrófono', 'Micrófono de recuerdo con collarín de nombre.', [num('dCabeza', 'Ø cabeza', 30, 18, 50), num('largo', 'Largo del mango', 70, 40, 140), num('dMango', 'Ø mango (arriba)', 16, 10, 26), txt('nombre', 'Nombre', 'Ana'), fnt('fuente', 'Fuente', 'luckiest')], p => gMicro(p));
M('rascar', 'Contador de rascar', 'Reto de ahorro o de hábitos: rasca cada casilla al cumplirla.', [txt('titulo', 'Título', 'Reto de ahorro'), fnt('fuente', 'Fuente del título', 'luckiest'), sel('modo', 'Casillas', 'numeros', { numeros: 'Números consecutivos', valores: 'Mis valores' }), cnt('cantidad', 'Cantidad', 100, 4, 200, { show: p => p.modo === 'numeros' }), area('valores', 'Valores (separados por comas)', '5,10,20,5,50,10,20,5,10,100,20,5', { show: p => p.modo === 'valores' }), cnt('cols', 'Columnas', 10, 2, 20), num('celda', 'Casilla', 11, 7, 25)], p => gRascar(p));
M('trofeo', 'Trofeo de imagen y texto', 'Figura de tu imagen con un texto, sobre peana escalonada.', [img('img', 'Imagen', 'logo'), UMB, txt('texto', 'Texto', '100K'), fnt('fuente', 'Fuente', 'anton'), txt('subtitulo', 'Texto de la peana', '@tumarca'), num('ancho', 'Ancho', 70, 40, 150), num('alto', 'Alto de la figura', 100, 50, 200)], p => gTrofeo(p));
M('cuenco', 'Cuenco a partir de imagen', 'Cuenco con la silueta que quieras y paredes que se abren.', [sel('modo', 'Forma desde', 'imagen', { imagen: 'Imagen', forma: 'Forma' }), img('img', 'Silueta', 'silueta', { show: p => p.modo === 'imagen' }), { ...UMB, show: p => p.modo === 'imagen' }, shp('flor', ['circulo', 'corazon', 'flor', 'estrella', 'nube', 'hexagono', 'cuadrado'], 'forma', 'Forma'), num('tam', 'Tamaño de la base', 70, 30, 160), num('alto', 'Alto', 25, 8, 60), num('abertura', 'Apertura', 8, 0, 25), num('pared', 'Pared', 1.6, 1, 3, 0.2), num('suelo', 'Suelo', 2, 1, 4, 0.2)], p => gCuenco(p));
M('exhibidor', 'Exhibidor de uñas', 'Mano o paleta para mostrar uñas postizas, con peana.', [sel('forma', 'Formato', 'mano', { mano: 'Mano', rejilla: 'Paleta de muestras' }), num('ancho', 'Ancho', 90, 50, 180), num('alto', 'Alto', 120, 60, 220), cnt('cols', 'Columnas', 5, 2, 10, { show: p => p.forma === 'rejilla' }), cnt('filas', 'Filas', 4, 1, 8, { show: p => p.forma === 'rejilla' }), txt('texto', 'Texto', 'Nails by Ana'), fnt('fuente', 'Fuente', 'vibes'), STAND()], p => gExhibidor(p));
M('panuelos', 'Caja de pañuelos (rollo)', 'Bote estriado para un rollo de papel, con salida por la tapa.', [num('dInt', 'Ø interior', 115, 60, 160), num('alto', 'Alto', 110, 50, 160), cnt('estrias', 'Estrías', 40, 0, 90), num('estria', 'Profundidad de estría', 1.6, 0, 4, 0.2), num('pared', 'Pared', 2, 1.2, 4, 0.2), num('dHueco', 'Ø salida', 36, 20, 60), num('holgura', 'Holgura de tapa', 0.4, 0.1, 1, 0.05), txt('nombre', 'Nombre en la tapa', 'Baño'), fnt('fuente', 'Fuente', 'pacifico')], p => gPanuelos(p));
M('carrete-nfc', 'Llavero carrete de filamento con NFC', 'Mini bobina con hueco NFC y nombre.', [num('diametro', 'Diámetro', 40, 28, 60), num('ancho', 'Ancho del filamento', 9, 5, 16), txt('nombre', 'Nombre', 'mi taller'), fnt('fuente', 'Fuente', 'fredoka'), num('dNfc', 'Ø etiqueta NFC', 25, 15, 30), num('eNfc', 'Grosor hueco NFC', 1, 0.4, 2, 0.1)], p => gCarrete(p));


const BAND = (forma, tam, alto, extra = {}) => TERMO({ trasera: 'no', forma, tam, alto, perfil: 'bandeja', diseno: 'ninguno', texto: '', eva: 1, ...extra });
const BANDNOTE = 'Cajita de malla: imprime las mallas en plano, caliéntalas y presiónalas entre el macho y la hembra hasta que enfríen.';
for (const [id, nm, forma, tam, alto] of [['tb-corazon', 'Corazón termoformado', 'corazon', 80, 22], ['tb-cuadrado', 'Cuadrado liso termoformado', 'cuadrado', 75, 20], ['tb-estrella', 'Estrella termoformada', 'estrella', 85, 18], ['tb-flor', 'Flor termoformada', 'flor', 80, 18], ['tb-lazo', 'Lazo termoformado', 'lazo', 90, 14], ['tb-arbol', 'Árbol de Navidad termoformado', 'arbol', 70, 14]])
  M(id, nm, 'Figura de malla para imprimir y moldes macho y hembra para darle forma de cajita.', BAND(forma, tam, alto), p => gTermo(p), { note: BANDNOTE });


// Abrelatas con cabeza personalizable
const ABR = (o = {}) => [sel('cabeza', 'Diseño', o.cabeza || 'imagen', { imagen: 'Imagen', texto: 'Texto en placa', flor: 'Flor multicolor', esmalte: 'Bote de esmalte', lazo_rosa: 'Lazo solidario', corazon: 'Corazón', estrella: 'Estrella', circulo: 'Círculo' }),
  img('img', 'Imagen', o.demo || 'logo', { show: p => p.cabeza === 'imagen' }), { ...UMB, show: p => p.cabeza === 'imagen' }, txt('texto', 'Texto / icono', o.texto ?? '', { show: p => p.cabeza !== 'imagen' && p.cabeza !== 'flor' && p.cabeza !== 'lazo_rosa' }), fnt('fuente', 'Fuente', o.fuente || 'righteous', { show: p => p.cabeza !== 'imagen' && p.cabeza !== 'flor' && p.cabeza !== 'lazo_rosa' }),
  num('tam', 'Tamaño de la figura', o.tam || 34, 20, 60), num('borde', 'Borde', o.borde ?? 2, 0.6, 5, 0.2), chk('nfc', 'Hueco para NFC', !!o.nfc), num('dNfc', 'Ø etiqueta NFC', 20, 12, 30, 1, { show: p => p.nfc }), num('eNfc', 'Grosor hueco NFC', 1, 0.4, 2, 0.1, { show: p => p.nfc }), sel('anilla', 'Anilla', 'auto', { auto: 'Automática', arriba: 'Arriba', izq: 'A la izquierda', der: 'A la derecha', abajo: 'Abajo', no: 'Sin anilla' }), num('movAn', 'Mover anilla', 0, -100, 100, 5, { unit: '%', show: p => p.anilla !== 'no' }), sel('posR', 'Posición de la ranura', o.posR || 'abajo', { abajo: 'Abajo, en una lengüeta', arriba: 'Arriba, escondida detrás de la figura', izq: 'A la izquierda', der: 'A la derecha' }), ...RANURA()];
M('abre-gen', 'Generador de abrelatas', 'Llavero abrelatas con cualquier imagen, texto o figura.', ABR(), p => gAbrelatas2(p));
M('abre-lazo', 'Abrelatas lazo solidario', 'El lazo de octubre rosa.', ABR({ cabeza: 'lazo_rosa', tam: 52, posR: 'arriba' }), p => gAbrelatas2({ ...p, color2: C.rosa }));
M('abre-rect', 'Abrelatas rectángulo', 'Placa con tu @ o tu nombre.', ABR({ cabeza: 'texto', texto: '@tumarca', tam: 40 }), p => gAbrelatas2(p));
M('abre-flor', 'Abrelatas flor multicolor', 'Flor con pétalos y centro de colores.', ABR({ cabeza: 'flor', tam: 36 }), p => gAbrelatas2({ ...p, color2: C.lila }));
M('abre-borde', 'Abrelatas con borde', 'Texto sobre placa con borde de otro color.', ABR({ cabeza: 'texto', texto: '@tumarca', borde: 3, tam: 40 }), p => gAbrelatas2({ ...p, color1: C.rosa, color2: C.blanco, color3: C.rosa }));
M('abre-esmalte', 'Abrelatas esmalte', 'Bote de esmalte con un corazón o tu inicial.', ABR({ cabeza: 'esmalte', texto: '♥', fuente: 'luckiest', tam: 40 }), p => gAbrelatas2(p));
M('abre-nfc', 'Abrelatas NFC', 'Abrelatas con etiqueta NFC escondida.', ABR({ cabeza: 'texto', texto: 'NFC', fuente: 'luckiest', nfc: true, tam: 40 }), p => gAbrelatas2(p));
// Rattan
const RAT = (o = {}) => [num('paso', 'Tamaño de la rejilla', 4.2, 2.6, 8, 0.2), num('marco', 'Ancho del marco', 4, 2, 8, 0.5), num('grosor', 'Grosor del marco', 5, 2, 12, 0.5), num('grosorRattan', 'Grosor del rattan', 1.4, 0.8, 3, 0.1)];
M('rattan-letras', 'Letras de rattan', 'Un marco de rattan por letra.', [txt('texto', 'Texto', 'ELISA'), fnt('fuente', 'Fuente', 'anton'), num('altura', 'Alto de letra', 120, 50, 220), ...RAT()], p => gRattan(p, { v: 'letras' }));
M('rattan-base', 'Letra de rattan con base', 'Inicial de rattan con el nombre y peana.', [txt('letra', 'Letra', 'N'), fnt('fuente', 'Fuente de la letra', 'anton'), num('altura', 'Alto de letra', 110, 50, 200), txt('nombre', 'Nombre', 'Noah'), fnt('fuenteNombre', 'Fuente del nombre', 'pacifico'), ...RAT()], p => gRattan(p, { v: 'base' }));
M('rattan-pared', 'Letra de rattan para la pared', 'Inicial con nombre y anillas para colgar.', [txt('letra', 'Letra', 'E'), fnt('fuente', 'Fuente de la letra', 'anton'), num('altura', 'Alto de letra', 130, 50, 220), txt('nombre', 'Nombre', 'Elisa'), fnt('fuenteNombre', 'Fuente del nombre', 'pacifico'), ...RAT()], p => gRattan(p, { v: 'pared' }));
M('rattan-panel', 'Panel de rattan', 'Panel rectangular de rejilla, para puertas o cajas.', [num('ancho', 'Ancho', 150, 40, 240), num('alto', 'Alto', 110, 40, 240), ...RAT()], p => gRattan(p, { v: 'panel' }));
// Llavero desde imagen
const LLIMG = (nfc) => [img('img', 'Imagen', 'color'), num('tam', 'Tamaño', 42, 20, 80), txt('texto', 'Texto debajo (opcional)', ''), fnt('fuente', 'Fuente', 'luckiest'), num('borde', 'Borde', 2.2, 0.8, 5, 0.2), ...HOLE('arriba'), chk('nfc', 'Hueco para NFC', nfc), num('dNfc', 'Ø etiqueta NFC', 25, 12, 30, 1, { show: p => p.nfc }), num('eNfc', 'Grosor hueco NFC', 1, 0.4, 2, 0.1, { show: p => p.nfc })];
M('ll-imagen', 'Generador de llavero', 'Llavero a partir de cualquier imagen, en varios colores.', LLIMG(false), p => gLlaveroImagen(p));
M('ll-imagen-nfc', 'Generador de llavero NFC', 'Llavero de imagen con etiqueta NFC escondida.', LLIMG(true), p => gLlaveroImagen(p));
M('rosa-nombre', 'Rosa con nombre', 'Rosa de línea y nombre en caligrafía, de una pieza.', [txt('texto', 'Nombre', 'mamá'), fnt('fuente', 'Fuente', 'dancing'), num('ancho', 'Ancho del nombre', 55, 25, 140), num('borde', 'Contorno', 1.8, 0.8, 4, 0.2), ...HOLE('izq')], p => gRosaNombre(p));
M('ll-conejo-varios', 'Llaveros conejo (hasta 9 nombres)', 'Un conejo por nombre, todos en la misma bandeja.', [area('nombres', 'Nombres (uno por línea)', 'Elisa\nClara\nLeo\nMaju'), num('ancho', 'Ancho', 36, 25, 60), num('alto', 'Alto', 48, 30, 80), fnt('fuente', 'Fuente', 'pacifico'), num('borde', 'Borde', 1.2, 0, 3, 0.2), num('hBase', 'Grosor', 2.6, 1.2, 5, 0.2), num('hRel', 'Relieve', 1, 0.4, 3, 0.2), ...HOLE('arriba')], p => gVarios(p, q => gPlaca(q, { forma: 'conejo', c1: C.lila })));
M('ll-zanahoria-varios', 'Llaveros zanahoria (hasta 9 nombres)', 'Una zanahoria por nombre.', [area('nombres', 'Nombres (uno por línea)', 'Cecilia\nNoah\nElisa\nLaura'), num('ancho', 'Ancho', 62, 40, 90), num('alto', 'Alto', 26, 18, 40), fnt('fuente', 'Fuente', 'pacifico'), num('borde', 'Borde', 0, 0, 3, 0.2), num('hBase', 'Grosor', 2.6, 1.2, 5, 0.2), num('hRel', 'Relieve', 1, 0.4, 3, 0.2), ...HOLE('izq')], p => gVarios(p, q => gPlaca(q, { forma: 'zanahoria', c1: C.naranja })));


M('sellos-plastilina', 'Sellos para plastilina con caja', 'Sellos redondos con dibujos y una caja para guardarlos.', [txt('iconos', 'Dibujos (emojis o letras, separados por comas)', '⭐,🐱,🌸,🦋,🐶,❤'), fnt('fuente', 'Fuente (para letras)', 'luckiest'), num('diametro', 'Diámetro', 30, 18, 50), num('relieve', 'Relieve', 2, 1, 4, 0.2), chk('caja', 'Incluir caja', true)], p => gSellosPlastilina(p));
M('test-tolerancia', 'Test de tolerancia', 'Agujeros con holgura de 0,1 a 0,5 mm y sus pivotes.', [num('diametro', 'Ø del pivote', 10, 5, 20)], p => gTestTolerancia(p));
M('test-cubo', 'Cubo de calibración', 'Cubo para comprobar las medidas de la impresora.', [num('lado', 'Lado', 20, 10, 40)], p => gTestCubo(p));
M('test-puentes', 'Test de puentes', 'Puentes de 10 a 50 mm para ajustar la refrigeración.', [], p => gTestPuentes(p));
M('test-rosca', 'Test de rosca', 'Tornillo y tuerca con tres holguras distintas.', [num('diametro', 'Ø del tornillo', 16, 10, 30)], p => gTestRosca(p));

/* próximamente (necesitan geometría esculpida) */
const SOON = {};
for (const [id, name] of Object.entries(SOON)) MODELS['soon-' + id] = { id: 'soon-' + id, name, desc: 'Próximamente', soon: true, params: [] };

const CATEGORIES = [
  { id: 'llaveros', name: 'Llaveros', icon: '🔑', desc: 'Con nombre, logo, foto o NFC.', models: ['ll-imagen', 'll-imagen-nfc', 'abre-gen', 'abre-nfc', 'll-nombre', 'll-3col', 'll-superpuesto', 'll-icono', 'll-rect', 'll-completo', 'll-nfc', 'll-nfc-dibujo', 'carrete-nfc', 'll-conejo', 'll-conejo-varios', 'll-zanahoria', 'll-zanahoria-varios', 'rosa-nombre', 'll-espejo', 'll-rosa', 'll-resina', 'chapa-llavero', 'll-estuche', 'll-portapeine', 'bote-peq'] },
  { id: 'cumple', name: 'Cumpleaños', icon: '🎂', desc: 'Toppers, soportes y decoración de mesa.', models: ['topper', 'topper-dibujo', 'topper-circ', 'palillos', 'soporte-foto', 'cuadro', 'cuadro-tela', 'tarta', 'col-relieve', 'multicapa'] },
  { id: 'recuerdito', name: 'Recuerdos', icon: '🎁', desc: 'Detalles con nombre para fiestas, clientes y fechas especiales.', models: ['ll-espejo', 'placa-lineart', 'caja', 'cuadro', 'll-rosa', 'll-estuche', 'bote-grande', 'll-portapeine', 'medallon', 'chapa-iman', 'caja-sellos', 'sellos-plastilina', 'galleta', 'placa-rayas', 'chapa-test', 'll-familia', 'll-abrelatas', 'bote-peq', 'chapa-llavero', 'litofania', 'termo', 'rosa-nombre', 'abre-gen', 'micro', 'exhibidor', 'rosa3d', 'panuelos', 'cuadro-tela', 'carrete-nfc'] },
  { id: 'stringart', name: 'String Art', icon: '🧵', desc: 'Efecto de hilos tensados con tu nombre.', models: ['sa-corazon', 'sa-rect', 'sa-social'] },
  { id: 'letra', name: 'Letra grande', icon: '🔠', desc: 'Inicial decorativa con nombre, texturas, rattan o LED.', models: ['rattan-base', 'rattan-pared', 'letra-nombre', 'letra-hundido', 'letra-resina', 'letra-textura', 'letra-fondo', 'letra-floral', 'letra-lampara'] },
  { id: 'qr', name: 'Código QR', icon: '🔳', desc: 'Placas para Wi-Fi, WhatsApp, redes y reseñas.', models: ['qr-texto', 'qr-logo', 'qr-wifi', 'qr-whatsapp', 'qr-resenas', 'qr-redes', 'qr-pago', 'qr-lista', 'qr-lista-capas'] },
  { id: 'navidad', name: 'Navidad', icon: '🎄', desc: 'Adornos con nombre, foto o dibujo.', models: ['nav-portarretrato', 'nav-portafotos', 'nav-copo', 'nav-galleta', 'nav-medallon', 'chapa-nav-iman', 'chapa-nav-llavero', 'termo-nav', 'termo-copo'] },
  { id: 'abrelatas', name: 'Abrelatas', icon: '🥫', desc: 'Llaveros abrelatas con tu imagen, texto o NFC.', models: ['abre-gen', 'abre-lazo', 'abre-rect', 'abre-flor', 'abre-borde', 'abre-esmalte', 'abre-nfc', 'll-abrelatas'] },
  { id: 'rattan', name: 'Rattan', icon: '🪺', desc: 'Letras y paneles con rejilla de rattan.', models: ['rattan-letras', 'rattan-base', 'rattan-pared', 'rattan-panel'] },
  { id: 'pruebas', name: 'Archivos de prueba', icon: '📏', desc: 'Calibración, tolerancias y roscas para ajustar tu impresora.', hidden: true, models: ['test-tolerancia', 'test-cubo', 'test-puentes', 'test-rosca', 'chapa-test'] },
  { id: 'termoformado', name: 'Termoformado', icon: '🧺', desc: 'Figuras de malla impresas que se moldean en caliente, con sus moldes macho y hembra.', models: ['termo', 'tb-corazon', 'tb-cuadrado', 'tb-estrella', 'tb-flor', 'tb-lazo', 'tb-arbol', 'termo-nav', 'termo-copo'] },
  { id: 'mascotas', name: 'Mascotas', icon: '🐾', desc: 'Placas de identificación con nombre y teléfono.', models: ['pet-ovalada', 'pet-ondulada', 'pet-hueso', 'pet-pez', 'pet-huella', 'pet-loro', 'pet-forma'] },
  { id: 'lamparas', name: 'Lámparas', icon: '💡', desc: 'Lámparas LED con tu nombre, tu @ o tus fotos.', models: ['letra-lampara', 'lamp-social', 'lamp-litofania'] },
  { id: 'litofanias', name: 'Formas con foto', icon: '🔮', desc: 'Globos, campanas, calabazas, columnas y paneles de litofanía con tus fotos.', models: ['lito-esfera', 'lito-fondo-plano', 'lito-media-esfera', 'lito-tulipa', 'lito-jarron', 'lito-campana', 'lito-calabaza', 'lito-moderna', 'lito-poligonal', 'lito-helicoidal', 'lito-anillos', 'lito-panel-curvo', 'lito-panel-ondulado', 'lito-panel-esculpido'] },
  { id: 'cortadores', name: 'Cortadores', icon: '🍪', desc: 'Cortadores, sellos, moldes de cake pops, plantillas y rodillos para galletas, pan, fondant y arcilla.', models: ['cortador', 'cort-relieve', 'cort-juego', 'cort-multi', 'cortador-hueco', 'cort-sandwich', 'cort-cakepop', 'sello-dibujo', 'cort-plantilla', 'cort-practica', 'cort-grid', 'sellos-plastilina', 'sello-circ', 'sello-brig', 'sello-letras', 'eyector', 'eyector-cupula', 'eyector-escala', 'eyector-caramelo', 'rodillo-dibujo', 'rodillo', 'rodillo-mosaico', 'cuenco'] },
  { id: 'letreros', name: 'Letreros', icon: '🪧', desc: 'Palabras, nombres y @ en capas de 2 o 3 colores.', models: ['rattan-letras', 'let-2', 'let-3', 'let-offset', 'let-sep2', 'let-sep3', 'let-colocacion', 'let-corazon', 'let-2lin-img', 'let-2lin-img3', 'let-superpuesto', 'soc-2', 'soc-3', 'soc-rect2', 'soc-rect3', 'soc-qr', 'placa-prof', 'multicapa', 'cuadro', 'soporte-foto', 'trofeo'] },
  { id: 'amor', name: 'San Valentín y parejas', icon: '💞', desc: 'Regalos con dos nombres a juego: corazones, llaveros, marcos de foto, flor eterna, vales… Para San Valentín, aniversarios y bodas.', models: ['amor-corazon', 'amor-llavero', 'amor-partido', 'amor-cartel', 'amor-love', 'amor-foto', 'amor-foto-duo', 'amor-foto-pared', 'amor-foto-cuatro', 'amor-vela', 'amor-fecha', 'amor-rosa', 'amor-candado', 'amor-caja', 'amor-vales', 'amor-qr'] },
  { id: 'regalos', name: 'Regalos de amor', icon: '💝', desc: 'Llaveros de pareja que encajan, corazones, vuestra fecha y vuestra canción, clicadores, juegos, cajas y tarjetas.', models: ['reg-corazon-puzle', 'reg-piezas', 'reg-chapas', 'reg-pixel', 'reg-amigos', 'reg-gema', 'reg-caramelo', 'reg-fecha', 'reg-cancion', 'reg-clic-corazon', 'reg-clic-nombre', 'reg-clic-amor', 'reg-clic-caramelo', 'reg-antiestres', 'reg-tres', 'reg-anillo', 'reg-caja-llavero', 'reg-tarjetero', 'reg-caja-corazon', 'reg-bombones', 'reg-cerillas', 'reg-libro', 'reg-corazon-abre', 'reg-caja-lazo', 'reg-mas', 'reg-clase', 'reg-abrazo', 'reg-pase', 'reg-cartel', 'reg-platito', 'rec-ll-nombre', 'rec-ll-corazon', 'rec-ll-placa', 'rec-caja-vales', 'rec-caja-razones', 'rec-nombres', 'rec-topper', 'rec-marcapaginas'] },
  { id: 'recuerdos', name: 'Recuerdos de pareja', icon: '🕰️', desc: 'Piezas de pie y llaveros con vuestras frases, vuestros sitios y vuestras fechas.', models: ['rec-ll-candado', 'rec-marco-corazon', 'rec-marco-duo', 'rec-caja-bote', 'rec-escultura-rosa', 'rec-junto-palabra', 'rec-bocadillo', 'rec-trazo', 'rec-torre', 'rec-neon', 'rec-flechas', 'rec-corazon-lleno', 'rec-cine', 'rec-definicion', 'rec-chat', 'rec-cruzadas', 'rec-capitulo', 'rec-sello', 'rec-cinta', 'rec-pomo', 'rec-cifras', 'rec-reloj', 'rec-luna', 'rec-mojon', 'rec-templo', 'rec-brujula', 'rec-linea', 'rec-anillos', 'rec-arco', 'rec-marco-flores', 'rec-marco-instantanea', 'rec-marco-infinito', 'rec-marco-carrete', 'rec-marco-casa', 'rec-marco-camara', 'rec-marco-tele', 'rec-caja-rosa', 'rec-caja-tesoros', 'rec-caja-carta', 'rec-caja-dos', 'rec-caja-diamante', 'rec-junto-mitades', 'rec-junto-cisnes', 'rec-junto-gatos', 'rec-junto-dia-noche', 'rec-junto-ajedrez', 'rec-junto-sujetalibros', 'rec-junto-posavasos', 'rec-junto-portavelas', 'rec-junto-casa', 'rec-junto-platitos', 'rec-escultura-torre', 'rec-escultura-almohada', 'rec-escultura-apoyados', 'rec-escultura-abrazo', 'rec-escultura-cruzados', 'rec-escultura-cinta', 'rec-escultura-columpio', 'rec-escultura-tunel', 'rec-escultura-capas', 'rec-escultura-diamante', 'rec-escultura-infinito', 'rec-escultura-arbol', 'rec-escultura-jarron', 'rec-escultura-equilibrio', 'rec-silueta-manos', 'rec-silueta-menique', 'rec-silueta-entrelazadas', 'rec-silueta-beso', 'rec-silueta-en-brazos', 'rec-silueta-baile', 'rec-silueta-abrazo', 'rec-silueta-luna', 'rec-silueta-perfiles', 'rec-silueta-infinito', 'rec-silueta-pregunta', 'rec-silueta-juntos', 'rec-silueta-paseo', 'rec-silueta-marco', 'rec-silueta-iniciales', 'rec-silueta-love', 'rec-silueta-tu-y-yo', 'rec-silueta-aniversario', 'rec-silueta-propia', 'rec-tarjeta-romantica', 'rec-tarjeta-ceras', 'rec-tarjeta-carta', 'rec-tarjeta-nombres', 'rec-ll-sol-luna', 'rec-ll-yin-yang', 'rec-ll-infinito', 'rec-ll-latido', 'rec-ll-letra-corazon', 'rec-ll-sitio', 'rec-ll-entrada', 'rec-ll-chapa', 'rec-ll-vinilo', 'rec-ll-casete', 'rec-ll-sobre', 'rec-ll-flecha', 'rec-ll-aguacates', 'rec-ll-cartas', 'rec-ll-cafe', 'rec-ll-corazones'] },
  { id: 'bebe', name: 'Carteles de bebé', icon: '🍼', desc: 'Nacimiento, cumpleaños, habitación, mes a mes y bautizo, en 28 estilos: de pie, en la pared o colgados.', models: ['bebe-nacer', 'bebe-cumple', 'bebe-cuarto', 'bebe-mes', 'bebe-bautizo'] },
  { id: 'adornos', name: 'Adornos con nombre', icon: '✏️', desc: 'Nombres para lápices, pajitas, pulseras, cordones y cables, sueltos o para toda la clase.', models: ['adorno-lapiz', 'adorno-pajita', 'adorno-cordon', 'adorno-cable', 'adorno-dino', 'adorno-mariposa', 'adorno-coche', 'adorno-arcoiris', 'adorno-helado', 'adorno-camiseta', 'adorno-santa', 'adorno-nieve', 'adorno-lazo', 'adorno-kit', 'adorno-cuentas', 'adorno-prueba'] },
  { id: 'mesa', name: 'Nombres de mesa', icon: '🪪', desc: 'Placas y nombres para el escritorio, sueltos o para toda la oficina o la clase.', models: ['mesa-placa', 'mesa-bloque', 'mesa-organizador', 'mesa-letras', 'mesa-corazon', 'mesa-corazon-base'] },
  { id: 'chapas', name: 'Chapas', icon: '📍', desc: 'Llaveros e imanes para tus chapas.', models: ['chapa-llavero', 'chapa-iman', 'chapa-nav-llavero', 'chapa-nav-iman', 'chapa-test'] },
  { id: 'colorear', name: 'Colorear', icon: '🖍️', desc: 'Para pintar a partir de cualquier dibujo, y puzles.', models: ['col-relieve', 'col-hundida-forma', 'col-hundida-offset', 'col-2partes', 'puzzle', 'multipartes'] },
  { id: 'oficina', name: 'Oficina', icon: '✏️', desc: 'Portalápices, marcapáginas, tarjetas y placas.', models: ['portalapices', 'mp-floral', 'mp-elegante', 'mp-geometrico', 'mp-imagen', 'sello-molde-img', 'sello-molde-txt', 'cuadro', 'tarjeta', 'tarjeta-tela', 'soporte-tarjetas', 'portaboli', 'organizador-hex', 'placa-prof', 'rascar', 'panuelos', 'mp-silueta', 'cuadro-tela'] },
];
return { MODELS, CATEGORIES, C, sitio: (id, v, px) => { REC_V.px = px; REC_V.caras = []; REC_V.ext = []; try { K.seco(px, () => MODELS[id].gen(v)); } catch (e) { if (e && e.vista) return e.vista; throw e; } finally { REC_V.px = 0; } return null; }, mini: amoMini, fuentesMini: (k, que) => { if (que === 'bebe') return BEB_EST[k][2]; if (que === 'adoPlantilla') return [(ADO_PLA[k] || ADO_PLAC[k])[1].fuente || 'fredoka']; const q = { ...AMO_EST0, ...(AMO_EST[k] || AMO_EST.clasico)[2] }; return [q.fuente, q.fuente2]; }, LITO: { pinta: litoPinta, segs: litoSegs, imgTam: litoImgTam, recorte: litoRecorte, formas: LITO_FORMAS, tipo: LITO_TIPO, modelo: LITO_MODELO } };
})();
