# Verificación local — sitio PAE UAA

Fecha: 5 dic 2026 (rediseño a flujo automático; actualiza la verificación del mismo día del modo manual).
Servidor local: el script de prueba levanta su propio servidor HTTP en `127.0.0.1` (puerto aleatorio) desde `sitio/`; para repetir a mano: `cd sitio && python3 -m http.server 8123` y abrir http://localhost:8123/.

Método: pruebas automatizadas con Node 24 + jsdom 24 sobre el sitio servido por HTTP (los JSON se cargan con `fetch`, igual que en GitHub Pages; jsdom no expone `fetch`, así que la prueba lo polyfillea con el `fetch` de Node resolviendo URLs relativas contra la página), en `/tmp/pae-test-auto/test_auto.js` (copia guardada en `~/workspace/proceso-enfermeria/work/test_auto_2026-12-05.js`). El .docx se genera con el mismo `construirDocumentoWord` de `js/app.js` y la librería real `docx@8` (npm), se valida el ZIP y el contenido con `adm-zip`, y además se comprobó que LibreOffice lo abre y lo convierte a PDF. Caso de prueba: «Paciente con dolor de cabeza intenso, sangrado nasal, mareo y náuseas».

## Sin caso precargado

- No hay botón de ejemplo ni aviso de ejemplo en la página, y en `index.html` y `js/app.js` no aparece ningún caso precargado.
- La página empieza vacía: solo la pregunta «¿Cómo es tu paciente? ¿Qué tiene?». Un guardado antiguo en `localStorage` que fuera del ejemplo retirado se descarta al cargar (`cargarGuardado` lo borra y empieza de cero).
- Los catálogos no se tocaron: NANDA 277, NIC 614, NOC 612.

## Probado y correcto (5 dic 2026, flujo automático) — 30 comprobaciones, todas en verde

- **Carga de catálogos**: `index.html`, `css/style.css`, `js/app.js` y los 3 JSON responden 200. La página muestra «NANDA 2024-2026: 277 diagnósticos · NIC 8.ª: 614 intervenciones · NOC 7.ª: 612 resultados». Sin errores de JavaScript.
- **Entrada única**: se ve la pregunta «¿Cómo es tu paciente? ¿Qué tiene?», el selector de cuántos PAE, los datos opcionales colapsados y el botón «Armar mis PAE». Ya no existen en la entrada los pasos viejos (sin `inFCB`, sin `inNumPaes`, sin secciones paso-2 ni paso-3).
- **Generación automática con el caso de prueba**: al pulsar «Armar mis PAE» salta a la revisión y genera **5 PAE** (modo Automático, hasta 5):
  1. **00400 Ansiedad excesiva** (Dominio 9 Afrontamiento/tolerancia al estrés, Clase 2 Respuestas de afrontamiento, pág. 534, real) — sostiene: dolor, intenso, mareo, nausea · Puntaje 51.4.
  2. **00103 Deterioro de la deglución** — sostiene: dolor, cabeza, nasal, nausea · Puntaje 46.1.
  3. **00384 Autogestión de las náuseas ineficaz** — sostiene: dolor, mareo, nausea · Puntaje 41.
  4. **00045 Deterioro de la integridad de la mucosa oral** — sostiene: dolor, sangrado, nasal · Puntaje 34.4.
  5. **00007 Hipertermia** — sostiene: intenso, nausea · Puntaje 27.6.
  - Sin diagnósticos repetidos y sin repetir mismo dominio+clase (9|2, 2|1, 1|2, 11|2, 11|6).
  - Cada PAE trae NANDA + NOC + primer indicador (Likert inicial 2, meta 4) + NIC + 3 actividades con Orem en «apoyo», fundamento vacío con «Sin respaldo oficial verificado» y su motivo visible en la revisión («Por qué se eligieron estos PAE»).
  - El vaciado se llenó solo con el caso (FCB = el texto del caso; filas P/E/S = una por PAE generado).
- **Asociación NOC/NIC por definiciones (aclaración de Enrique, 5 dic 11:40):** `sugerirNocNic()` ya no puntúa solo por etiquetas: compara las definiciones (diagnóstico ↔ NOC ↔ NIC) y las características definitorias y factores del diagnóstico, con peso definición ×3, características/factores ×2, palabra del caso ×1, más +5 por frase exacta en ambas definiciones. Con el caso de prueba, los NOC/NIC elegidos y sus motivos guardados son:
  1. PAE 1 (00400): **NOC 1310 Resolución de la culpa** — «su definición coincide con el diagnóstico en "percibido, intenso, comportamiento, frecuencia, pensamiento"; coincide con tu caso en "intenso"»; **NIC 5230 Mejora del afrontamiento** — «coincide con el diagnóstico en "percibido, amenazant, conductual, cambio, afrontamiento, cognitivo"».
  2. PAE 2 (00103): **NOC 1012 Estado de deglución: fase oral** — frase «fase oral» en ambas definiciones; **NIC 1340 Estimulación cutánea** — coincide en «nausea, dolor, disminucion, muscular» y con el caso en «dolor, nausea».
  3. PAE 3 (00384): **NOC 1868 Conocimiento: manejo de la ansiedad**; **NIC 5580 Información preparatoria: sensorial**.
  4. PAE 4 (00045): **NOC 3010 Satisfacción del paciente/usuario: seguridad**; **NIC 1730 Restablecimiento de la salud oral** — frase «mucosa oral» en ambas definiciones.
  5. PAE 5 (00007): **NOC 1922 Control del riesgo: hipertermia** — frase «temperatura corporal» en ambas definiciones; **NIC 3800 Manejo de la hipotermia** — frase «temperatura corporal», «corporal central».
  - Los 10 motivos se guardan en cada PAE (`motivoNoc`/`motivoNic`) y se muestran en el resumen de la revisión y bajo las tarjetas NOC/NIC; las sugerencias del editor muestran el desglose («con el diagnóstico en: … · con tu caso en: …»). Ninguno de los 10 salió débil en este caso (todos coinciden con el diagnóstico, no solo con el caso).
  - Ojo, para que Enrique lo juzgue: hay asociaciones que el motivo deja ver como flojas aunque el puntaje las ponga arriba — p. ej. **NOC 1310 «Resolución de la culpa»** para Ansiedad excesiva (coincide en palabras genéricas como «percibido, comportamiento, pensamiento») y **NIC 3800 «Manejo de la hipotermia»** para Hipertermia (coincide por la frase «temperatura corporal», no por el sentido). El motivo las muestra tal cual para que las cambie a mano; no se inventó ninguna asociación fuera de los libros.
  - **Coincidencia débil verificada aparte:** con un resultado fabricado que solo coincide con el caso, `motivoAsociacion()` produce «coincidencia débil — … no coincide con la definición ni con las características del diagnóstico. Revísalo y cámbialo si no te cuadra.» y `textoAsociacion()` «con tu caso en: dolor (coincidencia débil: solo con tu caso)». En el caso de prueba real no se dio ningún débil, así que la rama débil se verificó por unidad, no en el flujo completo.
  - **Cambio manual de NOC:** elegir otro NOC sugerido (1310 → 3010) recalcula su motivo de asociación con el diagnóstico actual; lo mismo al cambiar el diagnóstico (el motivo del NOC/NIC que ya tenía se valora contra el nuevo diagnóstico) o la NIC.
  - **Rendimiento:** la comparación de definiciones hizo la generación lenta al principio (5,5 s para 5 PAE en Node); se optimizó `solapePalabras()` con un Set de prefijos de 7 letras (equivalente exacto a la regla de prefijo común de 7+ letras) y quedó en 0,7 s para los 5 PAE y ~0,1 s por escaneo del editor. Los resultados no cambiaron con la optimización (misma suite, 30/30).

- **Carga de catálogos**: `index.html`, `css/style.css`, `js/app.js` y los 3 JSON responden 200. La página muestra «NANDA 2024-2026: 277 diagnósticos · NIC 8.ª: 614 intervenciones · NOC 7.ª: 612 resultados». Sin errores de JavaScript.
- **Entrada única**: se ve la pregunta «¿Cómo es tu paciente? ¿Qué tiene?», el selector de cuántos PAE, los datos opcionales colapsados y el botón «Armar mis PAE». Ya no existen en la entrada los pasos viejos (sin `inFCB`, sin `inNumPaes`, sin secciones paso-2 ni paso-3).
- **Generación automática con el caso de prueba**: al pulsar «Armar mis PAE» salta a la revisión y genera **5 PAE** (modo Automático, hasta 5):
  1. **00400 Ansiedad excesiva** (Dominio 9 Afrontamiento/tolerancia al estrés, Clase 2 Respuestas de afrontamiento, pág. 534, real) — sostiene: dolor, intenso, mareo, nausea · Puntaje 51.4.
  2. **00103 Deterioro de la deglución** — sostiene: dolor, cabeza, nasal, nausea · Puntaje 46.1.
  3. **00384 Autogestión de las náuseas ineficaz** — sostiene: dolor, mareo, nausea · Puntaje 41.
  4. **00045 Deterioro de la integridad de la mucosa oral** — sostiene: dolor, sangrado, nasal · Puntaje 34.4.
  5. **00007 Hipertermia** — sostiene: intenso, nausea · Puntaje 27.6.
  - Sin diagnósticos repetidos y sin repetir mismo dominio+clase (9|2, 2|1, 1|2, 11|2, 11|6).
  - Cada PAE trae NANDA + NOC + primer indicador (Likert inicial 2, meta 4) + NIC + 3 actividades con Orem en «apoyo», fundamento vacío con «Sin respaldo oficial verificado» y su motivo visible en la revisión («Por qué se eligieron estos PAE»).
  - El vaciado se llenó solo con el caso (FCB = el texto del caso; filas P/E/S = una por PAE generado).
- **Por qué el primer PAE es 00400 y no «Dolor agudo» (00132):** es lo que da el algoritmo reutilizado tal cual (`rankingNanda()` + priorización por hallazgos explicados): en el texto del catálogo, «Dolor agudo» solo coincide con la palabra «dolor» (9.0 puntos) y «Riesgo de hemorragia excesiva» (00374) solo con «sangrado» (14.3 puntos), mientras que 00400 explica 4 hallazgos del caso (dolor, intenso, mareo, náusea). El primer PAE sí explica el dolor de cabeza, el mareo y las náuseas del caso — no es un diagnóstico sin relación — y el sangrado lo explica el PAE 4. El motivo se muestra en la revisión para que Enrique lo juzgue y lo cambie si no le cuadra. Si Enrique espera «Dolor agudo» primero para este caso, habría que ajustar el algoritmo (p. ej. dar más peso a la etiqueta); eso sería un cambio de criterio, no un error de implementación.
- **Vista previa (hojas UAA)**: contiene el código 00400 y su página 534, y muestra «Sin respaldo oficial verificado».
- **Word (.docx)**: generado con el mismo `construirDocumentoWord` y la librería real `docx@8`. Archivo válido: ZIP íntegro (19 entradas), 11.180 bytes; contiene 00400, pág. 534, 00103, «Sin respaldo oficial verificado», el caso en el vaciado, NOC 1310 y NIC 5230. LibreOffice lo abre y lo convierte a PDF (111.035 bytes).
- **Cambio manual de diagnóstico**: en el editor, elegir otro diagnóstico del ranking (00400 → 00045) funciona: cambia el código en la tarjeta y en `localStorage`. Nota: el ranking del editor lista primero los diagnósticos ya elegidos, porque las filas P/E/S que la generación automática llena alimentan `frasesDelVaciado()` y dan bonus de frase a esos diagnósticos; para cambiar hay que elegir uno distinto al actual (el botón del ya elegido lo re-elige sin cambio). No impide cambiar, pero el orden del editor no es idéntico al de la generación.
- **Botón «Volver a generar»**: presente en la revisión y en exportar (2 instancias).
- **Caso sin sentido («asdf qwer»)**: no genera PAE (se conservan los 5 anteriores) y muestra «No encontré un diagnóstico que explique lo que describiste, escribe más síntomas o datos».
- **Autoguardado**: `localStorage` (`pae-uaa-v1`) guarda el caso y los PAE generados.

## Limitaciones de la prueba local (no del sitio)

- **jsdom no ejecuta `docx.Packer.toBlob`**: en jsdom la promesa no resuelve nunca (limitación del entorno, no de la librería). Por eso la descarga por botón no se pudo probar dentro de jsdom; en su lugar se probó el mismo código de construcción con la librería real en Node (arriba) y la apertura del archivo con LibreOffice. En un navegador real el flujo es: clic → carga del CDN → `Packer.toBlob` → descarga. **Pendiente: pulsar «Descargar Word» una vez en un navegador real (Chrome/Firefox) y abrir el .docx en Word/LibreOffice.**
- **jsdom no implementa `scrollIntoView`**: se añadió una guarda (`if (tarjeta && tarjeta.scrollIntoView)`); en navegador real funciona. Tras la guarda, cero errores JS.
- **jsdom no expone `fetch`**: la prueba lo polyfillea con el `fetch` de Node 24; en navegador real `fetch` es nativo.
- **Vista de impresión no renderizada visualmente**: el CSS de impresión solo se revisó por código, no con captura de pantalla. **Pendiente: abrir la vista de impresión en un navegador real y comprobar que solo salen las hojas UAA, con las tablas completas.**
- **No se probó en celular real**: el diseño es responsive (una columna <700 px, botones ≥44 px, botón «Armar mis PAE» de 52 px), pero **pendiente: abrir el enlace en un teléfono y comprobar la pregunta, el botón y las tablas.**
- **Despliegue de GitHub Pages**: tras subir los cambios, la página publicada puede tardar unos minutos en actualizarse. **Pendiente: abrir el enlace publicado y comprobar el flujo automático.**

## Notas

- Los nombres de los PDF de formato que dio Enrique están cruzados: `vaciado_de_datos_4_0tmp.pdf` contiene la Hoja de Planeación y `DOC-20261119-WA0080_5_nm20.pdf` la Hoja de Vaciado. Las hojas del sitio siguen el contenido real de cada formato (ver README).
- La única mención restante a la palabra "ejemplo" en `js/app.js` es la guarda que descarta un guardado antiguo del ejemplo en `localStorage`; no hay ningún caso precargado en el sitio.
