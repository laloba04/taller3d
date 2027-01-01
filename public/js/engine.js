/* Taller 3D — trabajos pesados: generar un modelo, hacer su miniatura y preparar la descarga.
   Se ejecutan dentro del Web Worker (worker.js) y, si el navegador no puede usar el worker, en la propia página. */
'use strict';
const JOBS = (() => {
const { MODELS } = CAT;

async function fontsFor(m, v) {
  const ids = new Set(['montserrat']); for (const p of m.params) { if (p.type === 'font') ids.add(v[p.k]); if (p.type === 'sitio') for (const q of Object.values(v[p.k] || {}).flat()) if (q && q.f) ids.add(q.f); if (p.type === 'lienzo') for (const l of v[p.k] || []) if (l.t === 'txt') ids.add(l.fuente); if (p.type === 'mano') for (const l of v[p.k] || []) if (l.t === 'txt') ids.add(l.f || 'fredoka'); }
  await Promise.all([...ids].map(id => K.loadFont(K.font(id))));
}
/* resultado del generador → piezas con malla (una por color/capa) */
function toParts(r) {
  const parts = [];
  for (const L of r.layers) {
    if (L.mesh) { if (L.mesh.idx.length) parts.push({ name: L.name, color: L.color, mesh: L.mesh, ...(L.montaje ? { montaje: L.montaje, de: L.de } : {}) }); continue; }
    if (!L.mask || !K.count(L.mask) || L.z1 <= L.z0) continue;
    const mesh = K.meshFromMasksOk(r.F, L);
    if (mesh.idx.length) parts.push({ name: L.name, color: L.color, mesh, z0: L.z0, z1: L.z1 });
  }
  return parts;
}
/* mallas en arrays tipados (se pasan del worker a la página sin copiar) */
function pack(parts) { return parts.map(p => ({ ...p, mesh: { pos: Float32Array.from(p.mesh.pos), idx: Uint32Array.from(p.mesh.idx), ...(p.mesh.luz ? { luz: Float32Array.from(p.mesh.luz) } : {}) } })); }

async function gen({ id, values }) {
  const m = MODELS[id]; if (!m) throw new Error('Modelo desconocido: ' + id);
  await fontsFor(m, values); K.MESH_WARN.n = 0;
  try { const r = m.gen(values); return { parts: pack(toParts(r)), note: r.note || '', placas: r.placas || null, ref: r.ref ? pack(r.ref) : null, frente: r.frente ?? null, tumbado: !!r.tumbado, csg: K.hasCSG(), warn: K.MESH_WARN.n }; }
  finally { K.csgFree(); }
}
async function thumb({ id, values }) {
  const m = MODELS[id]; await fontsFor(m, values);
  const old = { ...K.QUALITY }; K.setQuality(260, 2.5);
  try { return K.renderThumb(m.gen(values)); } finally { K.setQuality(old.maxPx, old.res); K.csgFree(); }
}
/* ZIP con STL (una sola malla; unida en un sólido válido si hay Manifold) + 3MF (una pieza por color) + LEEME */
/* con placas (p. ej. la lámpara de litofanía): el 3MF es un proyecto de Bambu con cada pieza en su placa; si no se pueden bajar los perfiles de Bambu, sale el 3MF normal */
async function zip({ parts, title, base, readme, placas, impresora }) {
  const meshes = parts.map(p => p.mesh); const joined = K.unionMeshes(meshes);
  let tmf = null, bambu = null;
  if (placas && placas.length && typeof BAMBU !== 'undefined') { try { tmf = await BAMBU.proyecto(parts, placas, impresora, title); bambu = 'ok'; } catch (e) { console.warn('Sin perfiles de Bambu; sale el 3MF normal.', e); bambu = e.message || String(e); } }
  if (!tmf) tmf = await K.to3MF(parts, title);
  const stl = K.toSTL(joined ? [joined] : meshes);
  const stlInfo = joined ? 'todas las piezas unidas en un único sólido cerrado.' : 'todas las piezas en un mismo archivo (sin unir).';
  const z = new JSZip(); z.file(base + '.stl', stl); z.file(base + '.3mf', tmf);
  z.file('LEEME.txt', readme.replace('{STL}', stlInfo));
  return { blob: await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }), joined: !!joined, bambu };
}
/* comprueba cada pieza (cerrada, volumen, género); lo usan las pruebas */
function check({ parts }) { try { return parts.map(p => ({ name: p.name, ...K.checkMesh(p.mesh) })); } finally { K.csgFree(); } }
return { gen, thumb, zip, check, toParts };
})();
