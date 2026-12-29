#!/usr/bin/env python3
"""Pruebas de Taller 3D en un Chrome sin ventana (Playwright).

Genera todos los modelos con sus valores por defecto dentro del Web Worker, comprueba con Manifold
que cada pieza es una malla cerrada y válida, mide si la página se congela y hace capturas.

Uso:
  pip install playwright && playwright install chromium
  python3 tests/run_all.py [--vendor DIR] [--solo id1,id2] [--shots]

--vendor DIR: carpeta con copias locales de three@0.128.0, jszip@3.10.1 y qrcode-generator@1.4.4
(como las deja `npm pack`), para probar sin acceso a jsdelivr.
"""
import argparse, functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
CDN = {
    'https://cdn.jsdelivr.net/npm/three@0.128.0/': 'three-0.128.0/package/',
    'https://cdn.jsdelivr.net/npm/jszip@3.10.1/': 'jszip-3.10.1/package/',
    'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/': 'qrcode-generator-1.4.4/package/',
}


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=ROOT)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f'http://127.0.0.1:{s.server_port}/'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--vendor'); ap.add_argument('--solo'); ap.add_argument('--shots', action='store_true')
    ap.add_argument('--chrome', default=os.environ.get('CHROME'))
    a = ap.parse_args()
    srv, url = serve()
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(out_dir, exist_ok=True)
    fails = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=a.chrome) if a.chrome else pw.chromium.launch()
        ctx = br.new_context(viewport={'width': 1280, 'height': 860})
        if a.vendor:
            def local(route):
                u = route.request.url
                for pre, rel in CDN.items():
                    if u.startswith(pre):
                        return route.fulfill(path=os.path.join(a.vendor, rel, u[len(pre):]))
                route.abort()
            ctx.route('https://cdn.jsdelivr.net/**', local)
            ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
        page = ctx.new_page()
        logs = []
        page.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        page.on('pageerror', lambda e: logs.append(f'pageerror: {e}'))
        page.goto(url + '#inicio')
        mode = page.evaluate('() => __T3D.Engine.mode')
        print('motor:', mode)
        if mode != 'worker': fails.append(('motor', mode))
        ids = page.evaluate("""() => { const s = new Set(); for (const c of CAT.CATEGORIES) for (const id of c.models) if (CAT.MODELS[id] && !CAT.MODELS[id].soon) s.add(id); return [...s]; }""")
        if a.solo: ids = [i for i in ids if i in a.solo.split(',')]
        print(len(ids), 'modelos')
        t0 = time.time()
        for i, mid in enumerate(ids):
            r = page.evaluate("""async (id) => {
              const m = CAT.MODELS[id], E = __T3D.Engine; const v = __T3D.defaults(m);
              /* mide cuánto se bloquea la página mientras el worker calcula */
              let last = performance.now(), worst = 0; const tick = setInterval(() => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; }, 16);
              const t = performance.now();
              try {
                const res = await E.gen(m, v); const ms = performance.now() - t;
                const chk = await E.run('check', null, null, { parts: res.parts.map(p => ({ name: p.name, mesh: { pos: p.mesh.pos, idx: p.mesh.idx } })) });
                return { ok: true, ms, worst, parts: res.parts.length, tris: res.parts.reduce((a, p) => a + p.mesh.idx.length / 3, 0), csg: res.csg, warn: res.warn,
                         bad: chk.filter(c => c.ok === false).map(c => c.name + ': ' + c.status), nulls: chk.filter(c => c.ok === null).length };
              } catch (e) { return { ok: false, error: String(e.message || e) }; } finally { clearInterval(tick); }
            }""", mid)
            if not r['ok'] or not r['parts'] or r['bad']:
                fails.append((mid, r)); flag = 'FALLO'
            else:
                flag = 'ok'
            print(f"[{i + 1:3}/{len(ids)}] {flag:5} {mid:24} " + (f"{r['parts']:2} piezas {int(r['tris']):8} tri {r['ms']:7.0f} ms  bloqueo máx {r['worst']:4.0f} ms" if r['ok'] else r['error'])
                  + (f"  NO CERRADAS: {r['bad']}" if r.get('bad') else ''), flush=True)
        print(f'tiempo total {time.time() - t0:.0f} s')
        # descarga completa (STL unido + 3MF) del abrelatas
        z = page.evaluate("""async () => { const m = CAT.MODELS['abre-gen']; const res = await __T3D.Engine.gen(m, __T3D.defaults(m));
            const z = await __T3D.Engine.zip({ parts: res.parts, title: m.name, base: 'abre-gen', readme: 'x {STL}' }); return { size: z.blob.size, joined: z.joined, parts: res.parts.map(p => p.name) }; }""")
        print('descarga abre-gen:', z)
        if not z['joined']: fails.append(('zip abre-gen', z))
        # nombre unido en letra incrustada y lámpara (no es lo de por defecto)
        extra = page.evaluate("""async () => { const E = __T3D.Engine, out = [];
          for (const [id, ov] of [['lamp-litofania', { tipo: 'C', orejas: false }],
            ['amor-corazon', { impresion: 'sueltas', fondo: 'esq-rosas', union: 'cor' }], ['amor-llavero', { fondo: 'esq-ramas', dibujo: 'no' }], ['amor-llavero', { fondo: 'esq-corazones', agujero: 'der', copias: 3, impresion: 'sueltas' }], ['amor-llavero', { forma: 'cinta', borde: 'fina' }], ['amor-llavero', { forma: 'piedra', fondo: 'esq-encaje', agujero: 'arriba' }], ['amor-llavero', { forma: 'contorno' }], ['amor-foto-cuatro', { foto: 'f6', marcoW: 156, marcoH: 235, formaM: 'cortada', ventana: 'arco', fondo: 'olas' }], ['amor-foto-cuatro', { formaM: 'feston', borde: 'doble', impresion: 'sueltas' }], ['amor-foto-pared', { ventana: 'corazon' }], ['amor-foto-pared', { formaM: 'feston', borde: 'doble', impresion: 'sueltas' }], ['amor-llavero', { fondo: 'corazones', borde: 'doble' }], ['amor-foto', { fondo: 'corazones', borde: 'no' }], ['amor-foto-duo', { fondo: 'lunares', borde: 'fina', ventana: 'corazon' }], ['amor-corazon', { fondo: 'petalos', impresion: 'sueltas' }], ['amor-partido', { borde: 'doble', dosColores: true }], ['amor-partido', { fondo: 'esq-corazones', borde: 'fina', copias: 2 }], ['amor-partido', { fondo: 'esq-rosas', sobresale: false, impresion: 'sueltas', prof: 1.4 }], ['amor-partido', { fondo: 'guirnalda', ancho: 50 }], ['amor-foto', { marcoW: 110, marcoH: 160, fondo: 'esq-rosas', impresion: 'sueltas', prof: 2 }], ['amor-cartel', { fondo: 'esq-corazones', forma: 'redondo', impresion: 'sueltas' }], ['amor-cartel', { fondo: 'esq-ramas', forma: 'corazon' }], ['amor-cartel', { forma: 'corazon', borde: 'doble', impresion: 'sueltas' }], ['amor-cartel', { forma: 'feston', fondo: 'olas', estilo: 'mar' }], ['amor-llavero', { forma: 'corazon', borde: 'ancha' }], ['amor-foto', { estilo: 'llave', paleta: 'estilo', dibujo: 'llave', copias: 2 }], ['amor-corazon', { formaC: 'contorno', cinta: true, copias: 3 }], ['amor-corazon', { fondo: 'esq-ramas', cinta: true }], ['amor-corazon', { fondo: 'esq-encaje', formaC: 'ovalo', tamDib: 160, impresion: 'sueltas' }], ['amor-corazon', { fondo: 'circulos', sobresale: false }], ['amor-cartel', { fondo: 'esq-eucalipto', dibujo: 'encaje' }], ['amor-llavero', { forma: 'corazon', alto: 52, impresion: 'una' }], ['amor-partido', { dosColores: true, dibujo: 'corazon', impresion: 'sueltas' }],
            ['amor-cartel', { forma: 'nube', fondo: 'guirnalda', dibujo: 'pinguinos', impresion: 'una' }], ['amor-cartel', { forma: 'feston', borde: 'doble', dibujo: 'propio' }], ['amor-love', { palabra: 'FAMIL♥A', corOtro: true }], ['amor-love', { fuente: 'lobster', impresion: 'sueltas' }], ['amor-love', { fuente: 'courgette', fuente2: 'dmserif', corOtro: true }], ['amor-love', { palabra: '♥', nombre1: '', nombre2: '', linea2: '' }], ['amor-love', { otraFuente: true, fuenteP: 'vibes', ancho: 80 }], ['amor-foto', { foto: 'f10', formaM: 'arco', ventana: 'arco', impresion: 'sueltas' }], ['amor-foto-duo', { foto: 'f6', tumbada: true, ventana: 'ovalo' }],
            ['reg-clic-corazon', { ancho: 40, tecla: 'facetada', anilla: 'no', ajuste: 'holgado' }], ['reg-clic-caramelo', { ancho: 80, tecla: 'alta', borde: 'bajo', copias: 2 }], ['reg-clic-nombre', { nombre: 'Maximiliano', corazoncito: false, tecla: 'baja', ajuste: 'apretado' }], ['reg-clic-amor', { boton1: 'MAITE', boton2: 'ZAITUT', borde: 'alto' }], ['reg-antiestres', { cuantos: 'pocos', cantos: false, letra: '', ancho: 90, alto: 18 }], ['reg-antiestres', { cuantos: 'algunos', anilla: 'no', holgura: 0.5 }], ['reg-tres', { caja: 'no', ancho: 140 }],
            ['reg-anillo', { formaC: 'redonda', anillos: '2', ver: 'cerrada' }], ['reg-anillo', { formaC: 'cuadrada', anillos: '0', letras: 'grabadas', ancho: 90, alto: 30 }], ['reg-caja-llavero', { guarda: 'vacia', ver: 'entre', alto: 13 }], ['reg-caja-llavero', { ancho: 90, alto: 40, dentro: '', tapa: '' }], ['reg-tarjetero', { para: 'billete', sobre: false, dentro: 'Felicidades' }], ['reg-tarjetero', { letras: 'grabadas', ancho: 120, ver: 'cerrada' }], ['reg-caja-corazon', { borde: 'liso', costados: 'rayas', filo: false, letras: 'grabadas' }], ['reg-caja-corazon', { ancho: 200, alto: 90, ver: 'cerrada' }], ['reg-bombones', { borde: 'ondas', costados: 'lisos', lazo: false, dentro: 'Endulza tu día', dB: 26, ancho: 120 }], ['reg-cerillas', { largo: 40, ancho: 30, alto: 8, tapa: 'Sí', adorno: false }], ['reg-cerillas', { letras: 'grabadas', largo: 150, ver: 'cerrada' }], ['reg-libro', { anillos: '0', ver: 'cerrada', letras: 'grabadas', alto: 26 }], ['reg-libro', { ancho: 120, fondo: 100, alto: 60, filo: false, lomo: '', ver: 'entre' }], ['reg-corazon-abre', { ancho: 70, alto: 20, letras: 'grabadas', ver: 'entre' }], ['reg-corazon-abre', { ancho: 160, dentro: '', ver: 'cerrada' }], ['reg-caja-lazo', { etiqueta: '', anillos: '1' }], ['reg-caja-lazo', { ancho: 120, alto: 80, lazo: 80, ver: 'abierta' }],
            ['reg-mas', { corazoncito: false, abajo: '', ver: 'entre' }], ['reg-clase', { saca: false, sello: false, letra: false, de: '' }], ['reg-clase', { nombres: Array.from({ length: 24 }, (_, i) => 'Nombre ' + (i + 1)).join('\\n'), anilla: false }], ['reg-abrazo', { tarjeta: false, detras: 'Leo', alto: 14 }], ['reg-abrazo', { formaH: 'circulo', filo: false, ancho: 70 }], ['reg-pase', { estuche: false, para2: 'Mia', de: 'Leo' }], ['reg-pase', { ver: 'cerrada', dentroE: 'Solo para ti', letras: 'grabadas', filo: false }], ['reg-cartel', { estilo: 'lisa', detras: 'HOLA', corazoncito: false, filo: false }], ['reg-cartel', { estilo: 'rayas', ancho: 100, alto: 160, letras: 'grabadas' }], ['reg-platito', { formaC: 'redonda', borde: 'liso', filo: false, nombre2: '' }], ['reg-platito', { formaC: 'cuadrada', nombre1: 'Leo', nombre2: 'Mia', frase: '', ancho: 160 }],
            ['rec-bocadillo', { frase: 'Leo y Mia', alto: 160 }], ['rec-trazo', { texto: 'para siempre', alto: 50 }], ['rec-torre', { texto: 'UNO', mayus: false }], ['rec-torre', { texto: 'UNO\\nDOS\\nTRES\\nCUATRO\\nCINCO\\nSEIS' }], ['rec-neon', { corazoncito: false, texto: 'tú\\ny yo' }], ['rec-flechas', { texto: 'Casa' }], ['rec-flechas', { texto: 'A\\nB\\nC\\nD\\nE\\nF' }], ['rec-corazon-lleno', { texto: 'risa' }], ['rec-cine', { texto: 'FIN', alto: 140 }], ['rec-definicion', { texto: 'uno\\ndos\\ntres\\ncuatro', clase: '' }], ['rec-chat', { texto: 'Hola', hora: '' }], ['rec-cruzadas', { nombre1: 'Leo', nombre2: 'Mia' }], ['rec-cruzadas', { nombre1: 'Ana', nombre2: 'Iñaki' }], ['rec-capitulo', { texto2: '', frase: '' }], ['rec-sello', { valor: '', nombre: '' }], ['rec-cifras', { modo: 'corto' }], ['rec-cifras', { modo: 'numero', numero: '7' }], ['rec-reloj', { hora: '6:00' }], ['rec-luna', { fecha: '2024-01-25' }], ['rec-luna', { fecha: '2024-01-11' }], ['rec-luna', { fecha: '2026-12-05' }], ['rec-templo', { fecha: '1988-08-28', alto: 140 }], ['rec-linea', { hitos: '2020 | hola' }], ['rec-linea', { hitos: '1: a\\n2: b\\n3: c\\n4: d\\n5: e\\n6: f\\n7: g', alto: 36 }], ['rec-anillos', { anos: 1 }], ['rec-anillos', { anos: 40, alto: 150 }], ['rec-arco', { alto: 200 }], ['rec-marco-flores', { donde: 'pared', foto: 'insta', fecha2: '' }], ['rec-marco-flores', { foto: 'f10', frase: 'Para siempre' }], ['rec-marco-instantanea', { donde: 'pared', foto: 'f10', cinta: false }], ['rec-marco-instantanea', { foto: 'propia', fotoW: 160, fotoH: 180 }], ['rec-marco-infinito', { donde: 'pared', fotoD: 90, texto: 'Maximiliano y Fernanda' }], ['rec-marco-carrete', { donde: 'pared', lineas: true, fotos: 4, foto: 'c4' }], ['rec-marco-carrete', { fotos: 4, foto: 'insta' }], ['rec-marco-casa', { donde: 'pared', foto: 'propia', fotoW: 70, fotoH: 70 }], ['rec-marco-camara', { donde: 'pared', fotoD: 110, gFoto: 2 }], ['rec-marco-tele', { foto: 'insta', tumbada: false }], ['rec-marco-tele', { donde: 'pared', foto: 'f10' }], ['rec-caja-rosa', { ancho: 160, alto: 80, letras: 'grabadas', hojas: false, texto: 'Maximiliano y Fernanda' }], ['rec-caja-rosa', { ancho: 60, alto: 30, texto: '', ver: 'abierta' }], ['rec-caja-tesoros', { ancho: 230, fondo: 200, alto: 80, huecos: 6, abajo: '' }], ['rec-caja-tesoros', { ancho: 80, fondo: 50, alto: 24, huecos: 2 }], ['rec-caja-carta', { ancho: 100, fondo: 70 }], ['rec-caja-dos', { ancho: 230, separa: false, nombre1: 'Maximiliano' }], ['rec-caja-dos', { ancho: 90, alto: 24 }], ['rec-caja-diamante', { ancho: 160, alto: 120, letras: 'grabadas' }], ['rec-caja-diamante', { ancho: 60, alto: 50, tapa: '', ver: 'abierta' }],
            ['rec-ll-sol-luna', { detras: '2027', holgura: 0.3 }], ['rec-ll-yin-yang', { ancho: 90, anilla: 'no' }], ['rec-ll-infinito', { nombre1: 'Maximiliano', nombre2: '' }], ['rec-ll-latido', { anilla: 'dentro', nombre1: '' }], ['rec-ll-letra-corazon', { nombre1: 'Iker', nombre2: 'Ana', ancho: 80 }], ['rec-ll-sitio', { texto: 'París', copias: 3 }], ['rec-ll-entrada', { titulo: '', ancho: 110 }], ['rec-ll-chapa', { texto: 'Hola', detras: 'Leo' }], ['rec-ll-vinilo', { texto: '' }], ['rec-ll-casete', { ancho: 100 }], ['rec-ll-sobre', { nombre1: '' }], ['rec-ll-flecha', { nombre1: 'Maximiliano' }], ['rec-ll-aguacates', { ancho: 120 }], ['rec-ll-cartas', { nombre1: 'Ñu', nombre2: '' }], ['rec-ll-cafe', { ancho: 80, canto: 0 }], ['rec-ll-corazones', { nombre1: '', anilla: 'dentro' }],
            ['reg-corazon-puzle', { detras: 'Desde 2019', holgura: 0.2, canto: 0, copias: 3 }], ['reg-corazon-puzle', { nombre1: 'Maximiliano', nombre2: '', ancho: 100, anilla: 'dentro', giro: -40, fuente: 'vibes' }], ['reg-piezas', { anilla: 'no', detras: 'Siempre juntos', ancho: 120, mayus: true }], ['reg-chapas', { corazon: 'calado', esquinas: 'rectas', detras: 'Te quiero' }], ['reg-pixel', { jugador: false, anilla: 'fuera', nombre1: 'Aitor', ancho: 60 }], ['reg-amigos', { formaA: 'corazon', cara: 'guino', detras: 'Desde 2019' }], ['reg-amigos', { cara: 'no', anilla: 'fuera', mueve: 20 }], ['reg-gema', { facetas: 'grandes', anilla: 'dentro', detras: 'Leo' }], ['reg-gema', { facetas: 'chicas', anilla: 'no', semilla: 9, ancho: 90, alto: 30 }], ['reg-caramelo', { frases: 'Uno\\nDos\\nTres\\nCuatro\\nMaite zaitut', puntadas: false, anilla: 'no', canto: 3.6 }], ['reg-fecha', { fecha: '2026-08-31', idioma: 'eu', lunes: false, detras: 'Aste Nagusia', anilla: 'fuera' }], ['reg-cancion', { formaS: 'ancho', anilla: 'dentro', paleta: 'oro' }],
            ...['nubes','nombre','mar','bosque','corona','tren','conejo','leon','elefante','zorro','panda','dino','letra','letra-oso','letra-globos','letra-conejo','letra-cohete','luna','luna-oso','globo','corazon','body','foto'].map(e => ['bebe-nacer', { estilo: e }]), ['bebe-nacer', { estilo: 'flores', donde: 'cuerda', iconos: false, nombre: 'Maria José', frase: 'Bienvenida a la familia' }], ['bebe-nacer', { estilo: 'letra-cohete', nombre: 'Iker', lado: 220, fuente: 'bagel' }], ['bebe-cumple', { estilo: 'letra-oso', edad: '12', impresion: 'una' }], ['bebe-cuarto', { nombre: 'Maximiliano', estilo: 'luna', donde: 'cuerda', dAg: 8 }], ['bebe-cuarto', { impresion: 'sueltas', donde: 'pared', paleta: 'noche' }], ['bebe-cuarto', { nombre: '', frase: '' }], ['bebe-mes', { estilo: 'letra', numero: '12', lado: 100 }], ['bebe-bautizo', { estilo: 'corazon', iglesia: 'Parroquia de San Vicente Mártir', padrinos: 'Diana y Mikel', linea1: 'Barakaldo' }],
            ['amor-foto-pared', { foto: 'propia', fotoW: 120, fotoH: 80, marcoW: 180, marcoH: 190, ventana: 'recta' }], ['amor-vela', { velas: 3 }], ['amor-vela', { formaV: 'placa', dibujo: 'infinito', posDib: 'arriba', impresion: 'sueltas' }], ['amor-vela', { formaV: 'feston', fondo: 'esq-corazones', dibujo: 'no' }], ['amor-vela', { formaV: 'redondo', fondo: 'corazones', dVela: 60, alto: 48, impresion: 'una' }], ['amor-fecha', { idioma: 'pl', fecha: '2026-08-31', formaM: 'arco' }], ['amor-rosa', { dibujo: 'girasol', borde: 'fina' }], ['amor-rosa', { dibujo: 'infinito', impresion: 'sueltas' }], ['amor-rosa', { dibujo: 'propio' }], ['amor-fecha', { idioma: 'es', fecha: '2026-08-31', formaM: 'redondo', dibujo: 'corazon', borde: 'doble' }], ['amor-fecha', { fondo: 'esq-rosas', impresion: 'sueltas' }], ['amor-fecha', { fondo: 'corazones', nombre1: '', nombre2: '' }], ['amor-candado', { cuerpo: 'corazon' }], ['amor-candado', { cuerpo: 'corazon', fondo: 'esq-corazones', dibujo: 'no' }], ['amor-candado', { cuerpo: 'circulo', fondo: 'esq-ramas', impresion: 'sueltas' }], ['amor-caja', { razones: 'Porque sí', impresion: 'una' }], ['amor-caja', { razones: Array(60).fill('Me haces reír').join('\\n'), fondo: 'esq-corazones', borde: 'fina', impresion: 'sueltas' }], ['amor-vales', { impresion: 'una', ideas: 'mias', vales: 'Un helado' }], ['amor-vales', { impresion: 'sueltas', fondo: 'esq-rosas', dibujo: 'no' }], ['amor-qr', { paleta: 'crema', formaM: 'redondo' }], ['amor-qr', { formaM: 'redondo', fondo: 'esq-corazones' }], ['amor-qr', { fondo: 'corazones', borde: 'doble' }],
            ['adorno-lapiz', { soporte: 'vertical', acabado: 'grabado', texto: 'José' }], ['adorno-lapiz', { base: 'pixel', icono: 'espada', acabado: 'ras' }], ['adorno-lapiz', { base: 'sin', arcoiris: true, separa: 'extremos', formaC: 'estrella' }], ['adorno-lapiz', { anillo: true, margen: 3.6, impresion: 'una', icono: 'corona', linea: 'zigzag' }],
            ['adorno-lapiz', { varios: 'Emma 2\\nNoah | rosa | corona\\n"Sam 7"\\nMaría Fernanda', autoColor: true, autoIcono: true, porColor: true, largoMax: 60 }], ['adorno-dino', { soporte: 'cruzado', texto: 'Maximiliano' }], ['adorno-lazo', { objeto: 'cable', soporte: 'cable', diam: 4.5 }],
            ['adorno-cordon', { formaL: 'cubo', arcoiris: true, separa: 'ambos', formaC: 'rayada' }], ['adorno-kit', { tema: 'mariposa', paleta: 'tema', varios: 'Ana\\nLeo' }], ['adorno-cuentas', { f1: 'tambor', f2: 'rayo', n3: 2, n4: 2, f4: 'cuadrada' }], ['adorno-prueba', { cable: true, diam: 4.5 }], ['mesa-placa', { logo: true, qr: true, soporte: 'pies', alto: 70, inclina: '30' }], ['mesa-placa', { varios: 'Ana | Dirección, Peggy', copias: 3, impresion: 'una' }],
            ['mesa-bloque', { texto: 'José Miguel', fuente: 'pacifico' }], ['mesa-organizador', { estilo: 'encajadas', reparto: 'grande', simbolo: 'corazon' }], ['mesa-organizador', { estilo: 'grandes', texto: 'Íñigo', fuente: 'anton', simbolo: 'huella' }], ['mesa-organizador', { estilo: 'caja', reparto: 'dos', simbolo: 'mariposa', tamNombre: 70 }], ['mesa-organizador', { reparto: 'grande-d', simbolo: 'copo', tamNombre: 60 }],
            ['mesa-letras', { tamNombre: 50 }], ['mesa-corazon', { tamNombre: 50 }],
            ['mesa-letras', { fondo: false, texto: 'Jorge Jiménez' }], ['mesa-corazon', { impresion: 'una', varios: 'Ana, Peggy', giro: 25, mueve: 80 }], ['mesa-corazon-base', { grabado: true, altoC: 100 }],
            ['letra-hundido', { unido: true }], ['letra-lampara', { unido: true }], ['letra-lampara', { unido: true, zNombre: 0 }], ['pet-hueso', { detras: 'Si me pierdo', detras2: '600 000 000' }], ['pet-huella', { detras: 'Toby' }], ['pet-ovalada', { detras2: '600 000 000' }], ['pet-forma', { detras: 'Luigi' }], ['pet-hueso', { detras: 'Taco', hAtras: 2, gordoAtras: 0.6, gordo: 0.6 }], ['pet-ovalada', { detras: 'Taco', hAtras: 0.4, gordoAtras: 0, hBase: 1.2 }], ['lamp-litofania', { tipo: 'B', partes: '2', capas: [{ t: 'img', seg: 0, auto: true, img: K.demoImage('foto') }, { t: 'img', seg: 1, auto: false, img: K.demoImage('dibujo'), w: 60, cx: 10, cy: -5, rot: 30 }, { t: 'txt', seg: 0, texto: 'Aurora', fuente: 'fredoka', tam: 12, cx: 0, cy: 40, rot: 10 }] }], ['lamp-litofania', { tipo: 'C', capas: [{ t: 'txt', seg: 3, texto: 'Taco', fuente: 'pacifico', tam: 15, cx: 5, cy: 0, rot: -20 }] }], ['lamp-litofania', { relieve: 'extremo', eMax: 3, eMin: 0, precision: 0.2 }], ['lamp-litofania', { tipo: 'B', luz: 'vela', velaD: 39 }], ['lamp-litofania', { tipo: 'D', luz: 'vela' }], ['lamp-litofania', { tipo: 'C', luz: 'vela' }], ['lamp-litofania', { tipo: 'C', imanes: true }], ['lamp-litofania', { tipo: 'C', luz: 'tira' }], ['lamp-litofania', { tipo: 'C', luz: 'tira', tiraAncho: 5, tiraD: 60, ancho: 80, imanes: true }], ['lamp-litofania', { tipo: 'A', luz: 'tira' }], ['lamp-litofania', { tipo: 'B', luz: 'tira', tiraAncho: 8 }], ['lamp-litofania', { tipo: 'D', luz: 'tira' }], ['lamp-litofania', { tipo: 'D', luz: 'tira', tiraAncho: 12, tiraD: 60, ancho: 80 }], ['lamp-litofania', { tipo: 'E' }], ['lamp-litofania', { tipo: 'E', esfera: 'mesa', diam: 120, boca: 60.5, cuello: 8, banda: 120, bocaArriba: false, partes: 2, precision: 0.5 }], ['lamp-litofania', { tipo: 'E', esfera: 'techo225', diam: 122.2, boca: 52.3, cuello: 18, labio: 'reborde', banda: 120, precision: 0.6 }], ['lamp-litofania', { tipo: 'F', precision: 0.5 }], ['lamp-litofania', { tipo: 'F', montaje: 'arpa', montajeD: 7.5, diamAbajo: 120, diamArriba: 120, precision: 0.6 }], ['lamp-litofania', { tipo: 'E', prueba: true }], ['lamp-litofania', { tipo: 'F', prueba: true }], ['lamp-litofania', { tipo: 'B', prueba: true, luz: 'vela' }], ['lamp-litofania', { tipo: 'C', prueba: true, luz: 'tira' }], ['lamp-litofania', { tipo: 'A', mejora: 'auto' }], ...Object.entries(CAT.LITO.formas).flatMap(([t, f]) => Object.values(f).map(e => ['lamp-litofania', { tipo: t, ...(CAT.LITO.tipo[t] || {}), ...e[1], precision: 0.8 }])), ...['J', 'L', 'M', 'N', 'P'].map(t => ['lamp-litofania', { tipo: t, ...Object.values(CAT.LITO.formas[t])[0][1], colgar: true, montajeD: 40.5, precision: 0.9 }]), ['lamp-litofania', { tipo: 'O', luz: 'tira', diamAbajo: 126, fondo: 4, alto: 170, precision: 0.9 }], ['lamp-litofania', { tipo: 'N', lados: 3, luz: 'vela', porLado: false, diamAbajo: 80, precision: 0.9 }], ['lamp-litofania', { tipo: 'E', diam: 125, boca: 72, cuello: 4, banda: 100, baseEsf: true, precision: 0.7 }], ['lamp-litofania', { tipo: 'E', baseEsf: true, labio: 'inclinado', precision: 0.7 }], ['lamp-litofania', { tipo: 'E', labio: 'inclinado', cuelloG: 1.5, labioV: 4, labioH: 4, precision: 0.7 }], ['lamp-litofania', { tipo: 'S', prueba: true }], ['lamp-litofania', { tipo: 'H', prueba: true }], ['lamp-litofania', { tipo: 'K', colgar: true, prueba: true }], ['lamp-litofania', { tipo: 'A', mejora: 'fuerte', capas: [{ t: 'img', seg: 0, auto: true, img: K.demoImage('foto'), recorte: [0.1, 0.2, 0.7, 0.9] }, { t: 'img', seg: 0, auto: false, img: K.demoImage('dibujo'), w: 40, cx: 5, cy: 0, rot: 0, recorte: [0.3, 0, 1, 0.5] }] }], ['lamp-litofania', { tipo: 'C', imanes: true, imanD: 8, imanH: 3, ancho: 80 }], ['lamp-litofania', { tipo: 'D', partes: '3', relieve: 'extremo' }], ['lamp-litofania', { tipo: 'A', partes: '4', ancho: 80, alto: 60, suavizado: 0.5, invertir: true }]]) { const m = CAT.MODELS[id]; const v = { ...__T3D.defaults(m), ...ov };
            try { const res = await E.gen(m, v); const chk = await E.run('check', null, null, { parts: res.parts.map(p => ({ name: p.name, mesh: { pos: p.mesh.pos, idx: p.mesh.idx } })) });
              out.push({ id, ov: JSON.stringify(ov), parts: res.parts.map(p => p.name), bad: chk.filter(c => c.ok === false).map(c => c.name + ': ' + c.status) });
            } catch (e) { out.push({ id, ov: JSON.stringify(ov), error: String(e.message || e) }); } }
          return out; }""")
        for r in extra:
            print('extra:', json.dumps(r, ensure_ascii=False)[:300])
            if r.get('error') or r.get('bad'): fails.append(('extra ' + r['id'], r))
            elif r['id'] == 'lamp-litofania' and not ({'Pantalla', 'Base', 'Tapa'} <= set(r['parts']) or {'Cara 1', 'Cara 4', 'Base con columnas', 'Tapa'} <= set(r['parts']) or {'Pantalla', 'Pie', 'Tapa'} <= set(r['parts']) or {'Cara 1', 'Cara 4', 'Base con cilindro', 'Marco con columnas'} <= set(r['parts']) or {'Mitad de arriba', 'Mitad de abajo'} <= set(r['parts']) or {'Pantalla', 'Aro de montaje'} <= set(r['parts']) or {'Pantalla', 'Base'} <= set(r['parts']) or 'Panel' in r['parts'] or r['parts'] in (['Pantalla'], ['Media esfera']) or r['parts'][0] == 'Prueba de encaje'): fails.append(('extra lamp-litofania piezas', r))
            elif r['id'].startswith('pet-') and 'Texto de atrás' not in ' '.join(r['parts']): fails.append(('extra ' + r['id'] + ' sin texto de atrás', r))
        if a.shots:
            for mid in ['abre-gen', 'abre-nfc', 'll-abrelatas']:
                page.goto(url + '#m-' + mid); page.wait_for_function("() => document.querySelector('#busy').classList.contains('hidden') && document.querySelector('#dims').textContent !== '—'", timeout=60000)
                page.wait_for_timeout(800); page.screenshot(path=os.path.join(out_dir, mid + '.png'))
            page.goto(url + '#abrelatas'); page.wait_for_timeout(6000); page.screenshot(path=os.path.join(out_dir, 'cat-abrelatas.png'))
        if logs: print('\n'.join(['consola:'] + logs[:30]))
        br.close()
    srv.shutdown()
    print('\nFALLOS:' if fails else '\nTodo OK', *(f'- {f[0]}: {json.dumps(f[1], ensure_ascii=False)[:300]}' for f in fails), sep='\n')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
