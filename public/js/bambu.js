/* Taller 3D — 3MF de PROYECTO de Bambu Studio, con cada pieza en su placa.
   El 3MF normal no tiene placas: todo cae en la misma. Las placas son cosa de Bambu: Metadata/model_settings.config
   dice qué objeto va en qué placa y qué filamento lleva cada parte. Sin Metadata/project_settings.config Bambu Studio 2.x
   ignora las placas; esos ajustes salen de los perfiles OFICIALES de Bambu (impresora, 0,20 mm Standard, PLA Basic),
   que se bajan de su repositorio público al descargar (son AGPL y no se copian aquí). Si no se pueden bajar, no hay 3MF con placas. */
'use strict';
const BAMBU = (() => {
const VERSION = '02.09.01.70';
const RAIZ = `https://raw.githubusercontent.com/bambulab/BambuStudio/v${VERSION}/resources/profiles/BBL`;
const IMPRESORAS = {
  A1: { impresora: 'Bambu Lab A1 0.4 nozzle', perfil: '0.20mm Standard @BBL A1', filamento: 'Bambu PLA Basic @BBL A1' },
  P2S: { impresora: 'Bambu Lab P2S 0.4 nozzle', perfil: '0.20mm Standard @BBL P2S', filamento: 'Bambu PLA Basic @BBL P2S' },
};
const CAMA = 256, PASO = CAMA * 1.2;
const q = v => Math.round(v * 1000) / 1000;
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const hex = h => '#' + String(h).replace('#', '').toUpperCase().slice(0, 6).padEnd(6, '0');

/* perfiles: del repositorio de Bambu, guardados en memoria */
const cache = new Map();
const leer = (tipo, nombre) => { const url = `${RAIZ}/${tipo}/${encodeURIComponent(nombre)}.json`; let p = cache.get(url);
  if (!p) { p = fetch(url).then(r => { if (!r.ok) throw new Error(`No se ha podido bajar el perfil ${nombre} (${r.status})`); return r.json(); }); p.catch(() => cache.delete(url)); cache.set(url, p); } return p; };
const META = new Set(['type', 'name', 'from', 'inherits', 'instantiation', 'setting_id', 'include', 'description', 'renamed_from', 'version', 'filament_id', 'base_id']);
const esMeta = k => META.has(k) || k.includes('compatible_');
/* aplana un perfil con su cadena de herencia e inclusiones, como Bambu */
async function aplanar(tipo, nombre, prof = 0) {
  if (prof > 12) throw new Error('Cadena de perfiles demasiado larga: ' + nombre);
  const p = await leer(tipo, nombre); let out = {};
  if (typeof p.inherits === 'string' && p.inherits) out = await aplanar(tipo, p.inherits, prof + 1);
  for (const i of Array.isArray(p.include) ? p.include : []) { const t = await leer(tipo, i); for (const [k, v] of Object.entries(t)) if (k !== 'name' && k !== 'instantiation') out[k] = v; }
  return { ...out, ...p };
}
/* Metadata/project_settings.config: impresora + perfil + n filamentos con sus colores */
async function ajustesProyecto(colores, cual = 'A1') {
  const { impresora, perfil, filamento: fil } = IMPRESORAS[cual] || IMPRESORAS.A1; const n = Math.max(1, colores.length);
  const [maquina, proceso, filamento] = await Promise.all([aplanar('machine', impresora), aplanar('process', perfil), aplanar('filament', fil)]);
  if (!maquina.machine_start_gcode || !maquina.printable_area) throw new Error('El perfil de la impresora ha llegado incompleto.');
  const cfg = {}; for (const [k, v] of Object.entries(maquina)) if (!esMeta(k)) cfg[k] = v; for (const [k, v] of Object.entries(proceso)) if (!esMeta(k)) cfg[k] = v;
  /* los del filamento, la lista ENTERA de fábrica repetida n veces (Bambu los lee en bloques) */
  const cadaUno = v => Array.from({ length: n }, () => v);
  for (const [k, v] of Object.entries(filamento)) { if (esMeta(k)) continue; cfg[k] = Array.isArray(v) ? Array.from({ length: n }, () => v).flat() : v; }
  const cs = colores.length ? colores : ['#FFFFFF'];
  cfg.filament_colour = cs; cfg.filament_multi_colour = cs; cfg.filament_settings_id = cadaUno(fil);
  /* sin filament_self_index Bambu 2.9 da el proyecto por inválido: una entrada por filamento y variante de extrusor */
  const variantes = Array.isArray(filamento.filament_extruder_variant) ? Math.max(1, filamento.filament_extruder_variant.length) : 1;
  cfg.filament_self_index = cs.flatMap((_, i) => Array.from({ length: variantes }, () => String(i + 1)));
  cfg.filament_map = cadaUno('1'); cfg.filament_map_mode = 'Auto For Flush'; cfg.filament_ids = cadaUno(typeof filamento.filament_id === 'string' ? filamento.filament_id : '');
  cfg.filament_nozzle_map = cadaUno('0'); cfg.filament_volume_map = cadaUno('0'); cfg.filament_colour_type = cadaUno('1'); cfg.default_filament_colour = cadaUno('');
  cfg.filament_diameter_map = cadaUno('0.4'); cfg.filament_is_mixed = cadaUno('0'); cfg.nozzle_volume_type = ['Standard']; cfg.extruder_nozzle_volume_type = ['Standard'];
  cfg.curr_bed_type = 'Textured PEI Plate';
  cfg.flush_volumes_matrix = cs.flatMap((_, i) => cs.map((__, j) => (i === j ? '0' : '280'))); cfg.flush_volumes_vector = Array.from({ length: 2 * n }, () => '140'); cfg.flush_multiplier = ['1'];
  cfg.printer_settings_id = impresora; cfg.print_settings_id = perfil; cfg.from = 'project'; cfg.name = 'project_settings'; cfg.version = VERSION;
  return JSON.stringify(cfg, null, 4);
}
/* placas: [{ nombre, partes: [nombres de pieza], ajustes }]; parts: [{ name, color, mesh: { pos, idx } }].
   Las partes de una placa forman UN objeto (cada una con su filamento), centrado en la placa y apoyado en la cama. */
function plan(parts, placas) {
  const filamentos = [], fil = c => { const h = hex(c); let i = filamentos.indexOf(h); if (i < 0) i = filamentos.push(h) - 1; return i + 1; };
  const cols = Math.max(1, Math.ceil(Math.sqrt(placas.length))); let id = 1; const out = [];
  placas.forEach((pl, k) => { const objetos = [];
    /* normalmente la placa entera es un objeto; con 'objetos' lleva varios sueltos, cada uno en su sitio (mm desde el centro) */
    for (const ob of pl.objetos || [pl]) {
      const ps = ob.partes.map(n => parts.find(p => p.name === n)).filter(Boolean); if (!ps.length) continue;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity;
      for (const p of ps) { const P = p.mesh.pos; for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; if (P[i + 2] < z0) z0 = P[i + 2]; } }
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, objId = id++;
      objetos.push({ id: objId, nombre: ob.nombre, ajustes: ob.ajustes || pl.ajustes, x: (k % cols) * PASO + CAMA / 2 + (ob.x || 0), y: -Math.floor(k / cols) * PASO + CAMA / 2 + (ob.y || 0),
        partes: ps.map(p => ({ id: id++, nombre: p.name, filamento: fil(p.color), mesh: p.mesh, d: [-mx, -my, -z0] })) });
    }
    if (objetos.length) out.push({ nombre: pl.nombre, objetos });
  });
  return { filamentos, placas: out };
}
function malla(pt) {
  const P = pt.mesh.pos, I = pt.mesh.idx, [dx, dy, dz] = pt.d; const v = [], t = [];
  for (let i = 0; i < P.length; i += 3) v.push(`<vertex x="${q(P[i] + dx)}" y="${q(P[i + 1] + dy)}" z="${q(P[i + 2] + dz)}"/>`);
  for (let i = 0; i < I.length; i += 3) t.push(`<triangle v1="${I[i]}" v2="${I[i + 1]}" v3="${I[i + 2]}"/>`);
  return `<object id="${pt.id}" type="model"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`;
}
/* ajustes de un objeto. 'velocidades' (mm/s) son topes: en el perfil hay un valor por variante de extrusor, así que se
   escribe la lista entera, con la misma longitud, sin subir nunca la velocidad de fábrica */
function deObjeto(ajustes, json) {
  const { velocidades, ...out } = ajustes || {}; if (!velocidades) return out; const cfg = JSON.parse(json);
  for (const [k, v] of Object.entries(velocidades)) { const f = cfg[k]; if (Array.isArray(f) && f.length) out[k] = f.map(x => String(Math.min(v, parseFloat(x) || v))).join(','); }
  return out;
}
/* el archivo: un .3mf de proyecto (Blob) */
async function proyecto(parts, placas, impresora, titulo) {
  const pl = plan(parts, placas); const json = await ajustesProyecto(pl.filamentos, impresora);
  const recursos = [], build = [], config = [], placasCfg = [];
  pl.placas.forEach((placa, k) => { const inst = [];
    for (const o of placa.objetos) {
      for (const pt of o.partes) recursos.push(malla(pt));
      recursos.push(`<object id="${o.id}" type="model"><components>${o.partes.map(pt => `<component objectid="${pt.id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`).join('')}</components></object>`);
      build.push(`<item objectid="${o.id}" transform="1 0 0 0 1 0 0 0 1 ${q(o.x)} ${q(o.y)} 0" printable="1"/>`);
      config.push(`<object id="${o.id}"><metadata key="name" value="${xml(o.nombre)}"/><metadata key="extruder" value="${o.partes[0].filamento}"/>` +
        Object.entries(deObjeto(o.ajustes, json)).map(([k, v]) => `<metadata key="${xml(k)}" value="${xml(v)}"/>`).join('') +
        o.partes.map(pt => `<part id="${pt.id}" subtype="normal_part"><metadata key="name" value="${xml(pt.nombre)}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/><metadata key="extruder" value="${pt.filamento}"/></part>`).join('') + `</object>`);
      inst.push(`<model_instance><metadata key="object_id" value="${o.id}"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="${o.id}"/></model_instance>`);
    }
    placasCfg.push(`<plate><metadata key="plater_id" value="${k + 1}"/><metadata key="plater_name" value="${xml(placa.nombre)}"/><metadata key="locked" value="false"/><metadata key="filament_map_mode" value="Auto For Flush"/>${inst.join('')}</plate>`); });
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-ES" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">` +
    `<metadata name="Application">BambuStudio-${VERSION}</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">${xml(titulo || 'Taller 3D')}</metadata>` +
    `<resources>${recursos.join('')}</resources><build>${build.join('')}</build></model>`;
  const z = new JSZip();
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`);
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`);
  z.file('3D/3dmodel.model', model);
  z.file('Metadata/model_settings.config', `<?xml version="1.0" encoding="UTF-8"?><config>${config.join('')}${placasCfg.join('')}</config>`);
  z.file('Metadata/slice_info.config', `<?xml version="1.0" encoding="UTF-8"?><config><header><header_item key="X-BBL-Client-Type" value="slicer"/><header_item key="X-BBL-Client-Version" value="${VERSION}"/></header></config>`);
  z.file('Metadata/project_settings.config', json);
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
return { VERSION, IMPRESORAS, plan, proyecto, ajustesProyecto };
})();
