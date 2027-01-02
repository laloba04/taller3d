# Taller 3D

Personalizador de modelos para impresión 3D. Eliges un modelo, cambias el texto, la forma, la imagen o las medidas, lo ves en 3D al momento y descargas el archivo listo para el laminador.

**Web:** https://taller3d-e15.pages.dev

## Qué incluye

- **366 modelos** en 24 categorías: llaveros, cumpleaños (toppers y bases de tarta), recuerdos, letras grandes, códigos QR, Navidad, abrelatas, rattan, string art, termoformado, mascotas, lámparas, formas con foto (litofanías), cortadores de galletas (con sello y mango, juegos, sándwich, cake pops, plantillas y rodillos), letreros, nombres de mesa, adornos con nombre, San Valentín y parejas, carteles de bebé, regalos de amor, recuerdos de pareja, chapas, para colorear y oficina.
- **Vista previa 3D** que se actualiza mientras editas. El cálculo va en segundo plano (Web Worker), así que la página no se congela con los modelos pesados.
- **Descarga en STL y 3MF**. El 3MF lleva cada color como una pieza separada, para imprimir multicolor (AMS/MMU) o hacer cambios de filamento. El STL une todas las piezas en un único sólido cerrado.
- **Geometría 3D real con [Manifold](https://github.com/elalish/manifold)** (WebAssembly): uniones y restas de sólidos que siempre dan mallas válidas. El abrelatas, por ejemplo, es una sola pieza con la ranura restada en 3D.
- **Proyecto de Bambu Studio** en las lámparas de litofanía, los nombres de mesa y los adornos: cada pieza sale en su placa, para la A1 o la P2S, con el relleno al 100 % en las piezas con foto y los soportes activados solo en las que los necesitan.
- **Deshacer y rehacer** (Ctrl + Z / Ctrl + Y), **guardar y abrir el diseño** en un archivo `.t3d.json` y **Mis medidas** (se guardan en el navegador).
- **Dibujar a mano** en los cortadores, sellos, plantillas y toppers, con la hoja vacía o encima de tu imagen: pincel, lápiz, rectas, puntos, goma, formas, textos, dibujos e imágenes, con masa, líneas que marcan y agujeros.
- **Diseños listos para abrir** en los cortadores: más de 70, por temas, hechos con 42 dibujos propios.
- **Compartir un diseño con un enlace**: los ajustes van dentro del propio enlace, sin pasar por un servidor (las imágenes subidas no se incluyen).
- **Compartir la web**: al pegar el enlace en WhatsApp, Facebook o Telegram sale una foto con ejemplos y una frase que explica qué es (etiquetas Open Graph en `index.html`, foto en `img/compartir.jpg`). El botón de la portada abre el menú de compartir del móvil con el texto puesto.
- **Buscador y listado completo** en *Modelos*, con filtro por categoría.
- **Favoritos**: se guardan en el navegador.
- **Herramientas**:
  - Conversor de imagen a SVG (PNG, JPEG o WebP a vectores)
  - Generador de códigos QR (PNG o SVG)
  - Archivos de prueba: tolerancias, cubo de calibración, puentes, roscas y tamaño de chapa

Los modelos se calculan en el navegador, sin cuentas, y las imágenes que subes para un modelo no salen de tu ordenador. Solo el apartado *Cosas a mejorar* envía datos a un servidor (ver más abajo).

## Litofanías

Fotos en relieve que se ven al encender la luz.

- **Lámpara de litofanía** (en *Lámparas*): cilindro, cilindro con foto en la tapa, cubo y cónica con pie. Las caras del cubo llevan orejas finas en las esquinas de abajo para que no se despeguen de la cama (se cortan después; se pueden quitar).
- **Formas con foto** (sección propia, 14 modelos): esfera o globo, globo de fondo plano, media esfera, tulipa, jarrón, campana, calabaza, lámpara moderna, columnas poligonal, helicoidal y de anillos, y paneles curvo, ondulado y esculpido.

**Luz:** kit MH001, vela LED de té o tira LED USB. Las formas de tubo también se pueden hacer para colgar. Con bombilla, usa solo LED de poco calor.

**Editor de capas:** varias fotos y textos por parte, recorte, posición y tamaño exactos, alinear, ordenar arrastrando, ocultar, brillo, contraste, desenfoque y opacidad por capa, biblioteca de dibujos, patrones que dan la vuelta sin corte, collages por ocasión, huecos para poner la foto después y exportar el dibujo en PNG.

**Vista previa encendida:** aproxima la luz que pasa según el grosor. No es el resultado exacto.

**Soportes:** la media esfera y las dos mitades de los globos los necesitan por dentro, y el proyecto de Bambu ya los lleva activados. En las demás, el relieve y la forma se limitan a 45° para imprimir sin soportes; si unas medidas pasan de ahí, la nota del modelo lo avisa.

**Ajustes de impresión:** el proyecto de Bambu lleva las piezas con foto con todo paredes (en vez de relleno en zigzag) y velocidad baja, solo en esas piezas. Con el perfil normal, los bordes finos vibran y se deshacen en la parte alta.

**Prueba de encaje:** una casilla saca solo la pieza que encaja en la luz o en el soporte, para probarla antes de imprimir todo.

## San Valentín y parejas

16 regalos a juego con dos nombres y una segunda línea. Los nombres, el estilo y los colores que eliges en uno pasan a los demás al abrirlos (mientras no recargues la página):

- **Regalos:** corazón, llavero, corazón partido en dos llaveros, cartel de pie, letrero LOVE (con la palabra que quieras; `♥` es un corazón), cuatro marcos de foto, portavelas LED (un bloque con el hueco de la vela y los nombres al lado), calendario con un corazón en vuestro día (11 idiomas), flor eterna (cualquier dibujo puede hacer de flor), candado, caja de razones con tapa corredera y las notas de pie dentro, vales y cartel con QR.
- **Estilo:** 30 estilos, 16 formas, 38 dibujos propios (o tu logo), 14 fondos y adornos de esquina, 3 líneas de borde y 17 juegos de colores además de los propios de cada estilo. Todo se elige viendo su miniatura, y después del estilo puedes cambiar solo una cosa. En el corazón, el llavero, el cartel, los marcos de foto, el portavelas, el calendario, el candado y el cartel con QR, los adornos de esquina sobresalen y la placa crece a su alrededor (sin tapar el agujero ni la vela); en el corazón partido y los vales se cambian por un corazón. La letra se ajusta sola a lo máximo que cabe en cada forma.
- **Modo libre:** en cualquier regalo se mueven, giran, curvan y cambian los textos, y se añaden más textos (también emojis), corazones, líneas, dibujos o tu logo o imagen en color. Lo añadido se copia, se pone delante o detrás, se voltea y puede salir más alto que el resto. Todo se deshace y se rehace, también con el dibujo ampliado.
- **Marcos de foto:** para 54 × 86 mm, 6 × 9, 9 × 13, 10 × 15 cm u otra medida. La foto va en una bandeja con cuatro patas que entran por detrás.
- **Tamaño:** un control en % agranda o encoge todo a la vez, y cada medida se puede ajustar aparte en mm. Los marcos van en mm: se elige la foto y, si quieres, un marco más ancho o más alto.
- **Impresión:** con AMS, con una boquilla (un cambio de filamento, y la nota dice en qué capa) o en piezas sueltas, una placa por color, que se encajan en sus huecos (con holgura y profundidad ajustables). El QR no sale en piezas sueltas. En el proyecto de Bambu, lo de varios colores va junto en una placa y lo de un solo color (base, bandejas, caja) en otra.

## Regalos de amor

Llaveros, juegos, cajas y tarjetas para regalar, con dos colores como mucho en cada pieza (basta un cambio de filamento por placa):

- **De pareja, que encajan:** corazón puzle, piezas de puzle, dos chapas que forman un corazón y mejores amigos (círculo o corazón, con cara). El encaje se elige holgado, normal o apretado.
- **Los demás:** corazones de píxeles, corazón facetado, corazones de caramelo (uno por línea, hasta 30), vuestra fecha y vuestra canción (QR con los botones del reproductor).
- **Juegos:** cuatro clicadores (corazón, caramelo, una tecla por letra y «Yo ♥ tú»), que llevan dentro interruptores MX de teclado mecánico; corazón antiestrés, que se imprime de una pieza y se estira; y tres en raya, con el tablero como tapa de su caja.
- **Cajas:** para anillo, llavero con anillo, sobre para tarjeta regalo y librito (las cuatro salen de una pieza, con la bisagra ya puesta); corazón con tapa, bombones con su bandeja, corazón que se abre en dos, caja de cerillas y caja de regalo con cintas y lazo, sin pegamento.
- **Con varios nombres a la vez:** llavero con nombre, llavero de corazón, placa y marcapáginas (uno por línea).
- **Vales y razones:** vales de amor en su caja, con talón para arrancar, y razones numeradas en una caja de corazón.
- **Para la mesa:** nombres de pie en un corazón y topper de tarta.
- **Ideas de mensajes:** en casi todos los que llevan frase hay una lista de mensajes para elegir (también en euskera) y retocar. Están también en «Recuerdos de pareja» y «San Valentín y parejas».
- **Símbolo y dibujos:** en los clicadores, el tres en raya, las tarjetas, las cajas con bisagra, el sobre y el librito, el corazón se cambia por otro símbolo, con su tamaño y su giro. La caja de corazón lleva corazones, lunares o rayas en la tapa y en los costados, y la de bombones va con bandeja o sin ella.
- **Tarjetas y para casa:** tarjeta «te quiero más» que se despliega, una tarjeta por nombre para la clase, abrazo de bolsillo, pase picante en su estuche, cartelito plegable y platito para anillos (con pétalos, canales o liso).
- **Colocar los textos a mano:** cada texto se arrastra, se gira y se cambia de tamaño y de letra; también en «San Valentín y parejas». Y se puede separar las letras y sacar la pieza en un solo color.
- **En los llaveros:** agujero en lengüeta, dentro o sin él, y se puede mover por el borde; texto grabado por detrás; 10 juegos de dos colores.

## Recuerdos de pareja

Piezas de pie, con su peana, para la estantería, marcos de foto, cajas, parejas de piezas que se juntan, esculturas, siluetas, tarjetas y llaveros. Todo se imprime tumbado y encaja sin pegamento.

- **Mensajes:** bocadillo, frase de un trazo, torre de palabras, neón, poste con flechas, corazón lleno de palabras, cartel de cine, definición, chat, palabras cruzadas, libro abierto, sello, corazón con cinta y cartel para la puerta.
- **Fechas:** torre de cifras, reloj parado en el minuto exacto, la luna de aquella noche (la fase se calcula de verdad), kilómetro cero, templo con la fecha en romanos, brújula, línea del tiempo, anillos de árbol y arco de flores.
- **Marcos de foto:** arco en flor, instantánea, infinito (dos fotos), tira de película (hasta cuatro), casita (cuatro ventanas), cámara, televisor, corazón y marco doble con un corazón. El tamaño sale de la foto que elijas (9 × 13, 10 × 15, 10 × 10, Instax mini u otra). Cada foto va en una bandeja que se mete por detrás, y pueden ir de pie o colgados de un clavo.
- **Cajas:** redonda con una rosa de pétalos en la tapa, pequeños tesoros (de uno a seis huecos), sobre con lacre (cabe un C6), dos corazones, diamante tallado y bote de razones con pomo de corazón. Las tapas se centran solas y todo sale sin soportes.
- **Juntos para siempre:** dos mitades, cisnes, gatos, día y noche (con la ciudad de cada uno), rey y reina de ajedrez, sujetalibros, posavasos que se enganchan, portavelas LED, casa con ganchos y llaveros, platitos para los anillos y una palabra gruesa que se tiene de pie sola.
- **Esculturas:** torre retorcida, corazón de almohada, corazón tallado, dos corazones apoyados, el abrazo, corazones cruzados, corazón de cinta, corazón colgante, túnel (de 3 a 7 corazones), capas (de 2 a 9), infinito para dos, árbol, jarrón (recto o retorcido), piedras en equilibrio y rosa en un plato de corazón. Se montan clavando las piezas en su base; el corazón de almohada y el tallado van en dos mitades con pasadores.
- **Siluetas:** manos cogidas, promesa de meñique, manos entrelazadas, primer beso, en brazos, baile de boda, abrazo en un corazón, luz de luna, perfiles, abrazo infinito, la pregunta, juntos, paseo, corazón con nombres, iniciales, una palabra, tú y yo, aniversario y **tu propio dibujo** (SVG, PNG o JPG). Se imprimen tumbadas, de una pieza, y entran en la ranura de su peana. El grosor de la línea se ajusta.
- **Tarjetas:** romántica, pintada con ceras, carta de amor y corazón con nombres. Con los textos en relieve, a ras (AMS) o grabados. Se elige el dibujo (uno o dos corazones, con flecha o nada) y su trazo (tinta, lápiz, cera, rayado cruzado o a rayitas), si van sobre papel rayado, y si se apoyan en una peana o en una pata que se mete por detrás.
- **Colocar los textos a mano:** en todas las piezas de esta sección (también tapas, cartelitos, peanas, platos y llaveros) se arrastra cada texto sobre el dibujo, se gira y se cambia de tamaño, de letra y de color. En las piezas de pie, los marcos, las siluetas y las tarjetas también se añaden textos, corazones y líneas. En las tarjetas cada texto va en relieve, a ras o grabado.
- **Peanas:** automática, redondeada, bloque, dos escalones, ovalada, redonda, corazón, corazón de dos escalones o dos pies; compacta o ancha, con una o dos líneas de texto, y con la pieza a presión o en una ranura abierta para cambiarla.
- **Un solo color:** cualquier pieza se puede sacar en un solo color, sin AMS: los textos se leen por el relieve. La peana puede llevar su propio color.
- **La fecha, como quieras:** 14.02.2027, 14/02/2027, «14 de febrero de 2027», en euskera, en inglés, 2027-02-14 o en romanos. La luna se puede ver desde el hemisferio norte o desde el sur.
- **Llaveros:** sol y luna, yin y yang, infinito, latido, letra y corazón, nuestro sitio, entrada, chapa de identidad, vinilo, casete, sobre, flecha de Cupido, aguacates, cartas, café, dos corazones y candado con su llave.
- La peana llega siempre bajo el centro de peso, y si un dibujo tiene trozos sueltos se unen solos.

## Carteles de bebé

Cinco carteles con el mismo editor: nacimiento (fecha, hora, peso y talla), cumpleaños, habitación, mes a mes y bautizo. El nombre, el estilo y las medidas pasan de uno a otro al abrirlos:

- **Estilos:** 28 con dibujos propios, en cuatro grupos: carteles (nubes, arcoíris, flores, espacio, mar, bosque, tren…), animales (osito, conejo, león, elefante, zorro, panda y dinosaurio), inicial grande con el nombre cruzado (en cumpleaños y mes a mes, la inicial es el número) y con forma (luna, globo, corazón, body y marco de foto). Cada uno trae su letra y sus colores, y hay 8 juegos de colores más.
- **Textos:** se colocan solos, tan grandes como quepan. Lo que dejas vacío no sale, y los datos pueden llevar un icono pequeño.
- **Modo libre:** el mismo de «San Valentín y parejas», con sus dibujos y tu logo o imagen.
- **Dónde va:** de pie con su base, plano para la pared o colgado con dos argollas.
- **Medidas:** se pide el lado más largo (de 80 a 230 mm) y el resto sale en proporción.
- **Impresión:** con AMS, con un cambio de filamento o en piezas sueltas. Casi todos los estilos llevan 5 o 6 colores: con un solo AMS, pon el mismo color en dos sitios.

## Adornos con nombre

Nombres para lápices, bolis, pajitas, pulseras, cordones y cables:

- **Cómo se ponen:** atravesados a lo largo, de capuchón, cruzados, en cuentas sueltas (una por letra) o con un clip abierto por debajo para el cable. El agujero va tumbado y con techo a 45°, sin soportes.
- **Estilo:** plantillas, cuatro bases, letras en relieve, a ras o grabadas, 34 iconos (o el tuyo), borde de otro color, letras de colores y cuentas separadoras. Nueve temas con dibujo propio: dinosaurio, mariposa, coche, arcoíris, helado, camiseta, gorro y bastón, nieve y lazo. La plantilla, la base, las letras, los colores, el icono y la fuente se eligen viendo su miniatura.
- **Listas:** un nombre por línea; `Emma 2` hace dos copias, `Emma | rosa | corona` cambia color e icono, y se puede pegar desde Excel. Hasta 60 piezas por descarga, repartidas en placas.
- **Kit** (lápiz, pajita, pulsera y cable a juego por persona), **cuentas sueltas** y **prueba de agujero** con los tres ajustes.

## Nombres de mesa

Seis modelos para el escritorio, sueltos o en tanda (hasta 30 nombres de una vez; con `Nombre | Cargo` cambia también el cargo):

- **Placa de nombre con soporte:** borde, nombre, cargo, logo y QR; se apoya inclinada en un bloque o en dos pies.
- **Nombre en bloque:** contorno suave y base plana, se aguanta solo.
- **Organizador con nombre:** el nombre es el frente de una caja para bolis, que sigue las letras o es recta. Las letras pueden ir en la caja, encajadas aparte o grandes delante, con un símbolo al final (corazón, luna, corona, trébol…).
- **Letras 3D con base**, **Corazón con nombre y base** y **Corazón macizo con base**.

El botón **Montada** enseña las piezas en su sitio; al descargar salen siempre como se imprimen, repartidas en placas de Bambu. Con una sola boquilla, la nota del modelo dice en qué capa cambiar el filamento.

## Probarla en local

Levanta un servidor sencillo y abre la dirección que te dé:

```bash
npx serve public
```

También se puede abrir `public/index.html` con doble clic, pero así el navegador no deja usar el Web Worker ni cargar Manifold: los modelos se calculan en la propia página y por capas (funciona igual, solo que más lento).

## Publicación

El repositorio está conectado a Cloudflare Pages:

| Ajuste | Valor |
|---|---|
| Framework preset | None |
| Build command | *(vacío)* |
| Build output directory | `public` |

Cada `git push` a `main` vuelve a publicar la web automáticamente.

## Estructura

```
public/
├── index.html          página principal
├── css/app.css         estilos
├── js/
│   ├── core.js         motor geométrico: máscaras 2D, contornos, extrusión, revoluciones,
│   │                   roscas, sólidos 3D con Manifold, miniaturas y exportación STL / 3MF
│   ├── models.js       catálogo de categorías y generadores de cada modelo
│   ├── engine.js       trabajos pesados: generar, miniatura, ZIP de descarga, comprobación
│   ├── bambu.js        proyecto 3MF de Bambu Studio con cada pieza en su placa
│   ├── worker.js       Web Worker que ejecuta engine.js en segundo plano
│   └── app.js          interfaz, navegación, herramientas y visor 3D
└── vendor/manifold/    Manifold (WebAssembly), copiado con tools/vendor-manifold.sh
tests/run_all.py        pruebas automáticas en Chrome sin ventana
tools/                  scripts de mantenimiento
```

### Cómo se calcula un modelo

1. `app.js` manda los parámetros al **Web Worker** (`worker.js`). Las imágenes van como `ImageBitmap`.
2. El worker carga las fuentes de Google Fonts con `FontFace`, ejecuta el generador del modelo (`models.js`) sobre `OffscreenCanvas` y convierte cada capa en malla (`core.js`).
3. Las mallas vuelven a la página como arrays tipados (sin copiarlas) y three.js las dibuja.
4. Al descargar, el worker une las piezas con Manifold para el STL, monta el 3MF y empaqueta el ZIP.

Si el navegador no permite el worker (por ejemplo, abriendo el archivo con doble clic), todo esto se hace en la propia página.

### Sólidos 3D (Manifold)

En `core.js` hay unas funciones sencillas sobre Manifold:

| Función | Qué hace |
|---|---|
| `K.maskSolid(F, máscara, z0, z1)` | Convierte una máscara 2D en un prisma entre dos alturas |
| `K.union([a, b, …])`, `K.subtract(a, b, …)`, `K.intersect(a, b)` | Operaciones booleanas 3D |
| `K.solidMesh(sólido)` | Sólido → malla para el visor y la descarga |
| `K.checkMesh(malla)` | Dice si una malla está cerrada, su volumen y su género |
| `K.hasCSG()` | `true` si Manifold está cargado |

Los generadores deben comprobar `K.hasCSG()` y tener un camino por capas por si Manifold no está disponible (como hace `abreCapas` en el abrelatas).

### Añadir un modelo

1. En `models.js`, escribe una función generadora que reciba los parámetros y devuelva las piezas (una por color). Puede devolver máscaras 2D con altura (`L(...)`) o mallas ya hechas (`LM(...)`).
2. Registra el modelo en `MODELS` con su nombre, descripción y parámetros.
3. Añade su id a la categoría que quieras en `CATEGORIES`.

Para una forma nueva de litofanía de tipo tubo, añade su radio en `litoForma`, sus medidas en `LITO_FORMAS` y regístrala con `litoModelo`: la base, la tapa, la foto y las placas salen solas.

## Librerías

Se cargan desde CDN, así que no hace falta instalar nada:

- [three.js](https://threejs.org) 0.128: visor 3D
- [JSZip](https://stuk.github.io/jszip/) 3.10: empaquetado 3MF y ZIP
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4: códigos QR
- Google Fonts: tipografías para los textos
- [Manifold](https://github.com/elalish/manifold) 3.5.4 (Apache-2.0): operaciones booleanas 3D en WebAssembly. Va incluida en `public/vendor/manifold` porque necesita un archivo `.wasm` del mismo sitio. Para actualizarla: `tools/vendor-manifold.sh <versión>`.

## Cosas a mejorar (reportes de fallos)

Apartado público donde cualquiera puede avisar de un fallo con texto, fotos y (si R2 está activado) vídeos. Los reportes se revisan en `#mejoras-panel`, protegido con contraseña.

- **Servidor:** Cloudflare Pages Functions en `functions/api/mejoras/` (código común en `lib/mejoras.js`).
- **Datos:** base de datos D1 `taller3d-mejoras` (enlace `DB` en `wrangler.jsonc`, esquema en `db/schema.sql`).
- **Archivos:** si existe el enlace `MEDIA` (R2), fotos y vídeos van a R2; si no, solo se aceptan fotos (se reducen en el navegador y se guardan en D1).
- **Anti-spam:** campo trampa oculto y como mucho 5 reportes por hora y conexión (se guarda una huella de la IP, no la IP).

| Ruta | Quién | Qué hace |
|---|---|---|
| `POST /api/mejoras` | cualquiera | Envía un reporte (formulario con `texto`, `modelo`, `nombre`, `contacto`, `archivos`) |
| `GET /api/mejoras?estado=` | panel | Lista reportes y adjuntos |
| `PATCH /api/mejoras/:id` | panel | Cambia `estado` (pendiente, en_curso, arreglado, descartado) o `nota` |
| `DELETE /api/mejoras/:id` | panel | Borra el reporte y sus archivos |
| `GET /api/mejoras/adjunto/:id` | panel | Descarga una foto o vídeo |
| `GET /api/mejoras/config` | cualquiera | Qué está activado |
| `GET/POST/DELETE /api/mejoras/telegram` | panel | Estado, conectar (y mensaje de prueba) o desconectar Telegram |

### Configuración en Cloudflare

1. **Contraseña del panel:** Workers y Pages → taller3d → Configuración → Variables y secretos → añadir secreto `ADMIN_PASSWORD`. Después, volver a desplegar.
2. **Vídeos:** R2 ya está activado, con el bucket `taller3d-mejoras` enlazado en `wrangler.jsonc` así:
   ```jsonc
   "r2_buckets": [{ "binding": "MEDIA", "bucket_name": "taller3d-mejoras" }]
   ```

3. **Avisos por Telegram:** crear un bot con @BotFather, añadir su token como secreto `TELEGRAM_TOKEN` (igual que `ADMIN_PASSWORD`) y volver a desplegar. Luego escribir `/start` al bot y pulsar **Conectar Telegram** en el panel: el chat se guarda en la tabla `ajustes`. Con cada reporte llega un mensaje con el texto, el contacto y el enlace al panel, más las fotos y vídeos (hasta 50 MB).

### Probar en local

```bash
npx wrangler d1 execute taller3d-mejoras --local --file db/schema.sql
npx wrangler pages dev public --r2 MEDIA --binding ADMIN_PASSWORD=prueba
```

## Pruebas

`tests/run_all.py` abre la web en Chrome sin ventana, genera **todos** los modelos con sus valores por defecto dentro del worker, comprueba con Manifold que cada pieza es una malla cerrada, mide si la página se bloquea y prueba la descarga.

```bash
pip install playwright && playwright install chromium
python3 tests/run_all.py            # todos los modelos
python3 tests/run_all.py --shots    # además, capturas en tests/out/
python3 tests/run_all.py --solo abre-gen,ll-abrelatas
```
