# Verificación local — sitio PAE UAA

Fecha: 5 dic 2026 (actualizada tras quitar el ejemplo de clase, que es privado).
Servidor local: `python3 -m http.server 8123` desde `sitio/` (ya apagado; para repetir: `cd sitio && python3 -m http.server 8123` y abrir http://localhost:8123/).

Método: pruebas automatizadas con Node 24 + jsdom 31 sobre el sitio servido por HTTP (los JSON se cargan con `fetch`, igual que en GitHub Pages), en `/tmp/pae-test/test_sin_ejemplo.js`. Se arma un PAE a mano con datos neutros de prueba (alumno "Prueba Manual", sin ningún caso real). El .docx se genera con el mismo `construirDocumentoWord` de `js/app.js` y la librería real `docx@8` (npm), y se valida el archivo en `/tmp/pae-test/salida_sin_ejemplo.docx`.

## Sin ejemplo precargado

- No hay botón de ejemplo ni aviso de ejemplo en la página, y en `index.html` y `js/app.js` no aparece el nombre del caso retirado, ni "EJEMPLO", ni "cargarEjemplo".
- La página empieza vacía. Un guardado antiguo en `localStorage` que fuera del ejemplo se descarta al cargar (`cargarGuardado` lo borra y empieza de cero).
- Los catálogos no se tocaron: NANDA 277, NIC 614, NOC 612.

## Probado y correcto (5 dic 2026, después de quitar el ejemplo)

- **Carga de catálogos**: `index.html`, `css/style.css`, `js/app.js` y los 3 JSON responden 200. La página muestra «NANDA 2024-2026: 277 diagnósticos · NIC 8.ª: 614 intervenciones · NOC 7.ª: 612 resultados». Sin errores de JavaScript.
- **PAE armado a mano**: buscar NANDA por código 00491 y elegirlo, buscar NOC 0601 y elegirlo, marcar el indicador 060126, buscar NIC 2110 y elegirlo, marcar una actividad, escribir fundamento con fuente oficial y registrar evaluación. Todo funciona desde la interfaz.
- **Vista previa (hojas UAA)**: 00491 pág. 323 (catálogo), NOC 0601 pág. 467 (catálogo), NIC 2110, indicador 060126, nota de página y código, alumno "Prueba Manual". Sin el nombre del caso retirado, sin el código retirado y sin "Ejemplo de clase".
- **Coherencia**: al elegir el diagnóstico 00097 con palabras que no lo sostienen, la página muestra el aviso rojo «Este diagnóstico no tiene ningún dato del vaciado que lo sostenga».
- **Word (.docx)**: generado con el mismo `construirDocumentoWord` y la librería real `docx@8`. Archivo válido: ZIP íntegro, 8.743 bytes, 5 tablas, contiene 00491, sin el nombre ni el código del caso retirado.
- **Copiar**: texto plano de 1.290 caracteres con el PAE armado, sin el nombre del caso retirado. **Imprimir**: `window.print()` se invoca al pulsar el botón.
- **Autoguardado**: `localStorage` (`pae-uaa-v1`) guarda el estado armado a mano.

## Limitaciones de la prueba local (no del sitio)

- **jsdom no ejecuta `docx.Packer.toBlob`**: en jsdom la promesa no resuelve nunca (limitación del entorno, no de la librería). Por eso la descarga por botón no se pudo probar dentro de jsdom; en su lugar se probó el mismo código de construcción con la librería real en Node (arriba). En un navegador real el flujo es: clic → carga del CDN → `Packer.toBlob` → descarga. **Pendiente: pulsar «Descargar Word» una vez en un navegador real (Chrome/Firefox) y abrir el .docx en Word/LibreOffice.**
- **jsdom no implementa `scrollIntoView`**: se añadió una guarda (`if (tarjeta && tarjeta.scrollIntoView)`); en navegador real funciona. Tras la guarda, cero errores JS.
- **Vista de impresión no renderizada visualmente**: el CSS de impresión solo se revisó por código, no con captura de pantalla. **Pendiente: abrir la vista de impresión en un navegador real y comprobar que solo salen las hojas UAA, con las tablas completas.**
- **No se probó en celular real**: el diseño es responsive (una columna <700 px, botones ≥44 px), pero **pendiente: abrir el enlace en un teléfono y comprobar pasos, chips y tablas.**
- **Despliegue de GitHub Pages**: tras subir los cambios, la página publicada puede tardar unos minutos en actualizarse. **Pendiente: abrir el enlace publicado y comprobar que ya no aparece el botón de ejemplo.**

## Notas

- Los nombres de los PDF de formato que dio Enrique están cruzados: `vaciado_de_datos_4_0tmp.pdf` contiene la Hoja de Planeación y `DOC-20261119-WA0080_5_nm20.pdf` la Hoja de Vaciado. Las hojas del sitio siguen el contenido real de cada formato (ver README).
- La única mención restante a la palabra "ejemplo" en `js/app.js` es la guarda que descarta un guardado antiguo del ejemplo en `localStorage`; no hay ningún caso precargado en el sitio.
