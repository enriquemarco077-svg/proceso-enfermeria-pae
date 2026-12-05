# Verificación local — sitio PAE UAA

Fecha: 5 dic 2026. Servidor local: `python3 -m http.server 8123` desde `sitio/` (ya apagado; para repetir: `cd sitio && python3 -m http.server 8123` y abrir http://localhost:8123/).

Método: pruebas automatizadas con Node 24 + jsdom 31 sobre el sitio servido por HTTP (los JSON se cargan con `fetch`, igual que en GitHub Pages). Los scripts de prueba quedaron en `/tmp/pae-test/` (`test.js`, `test2.js`, `test3.js`, `debug*.js`); no forman parte del sitio.

## Probado y correcto

- **Carga de catálogos**: `index.html`, `css/style.css`, `js/app.js` y los 3 JSON responden 200. La página muestra «NANDA 2024-2026: 277 diagnósticos · NIC 8.ª: 614 intervenciones · NOC 7.ª: 612 resultados». Sin errores de JavaScript en ninguna prueba.
- **Ejemplo de clase**: el botón carga alumna Alexa Lilian Ponce Gómez, 7°, grupo A, 4 PAE, aviso «Ejemplo de clase, no es la respuesta correcta» visible en la página y en las hojas. El código retirado **00213 no aparece en ningún lado**.
- **Buscador por palabras clave, con las palabras propias de cada PAE** (el flujo previsto: marcar solo las palabras de ese problema):
  - `anuria, renal, disfunción, hemodiálisis` → **00491 en 1.ª posición**.
  - `fístula, piel, punción` → **00248 en 4.ª posición** (por encima están 00044/00046/00047, diagnósticos reales de integridad tisular/cutánea; la interfaz explica la diferencia real/riesgo).
  - `catarata, visión` → **00303 en 4.ª posición**.
  - `tristeza, desesperanza, frustración, resiliencia` → **00405 en 1.ª posición**.
- **Buscador con las 4 palabras juntas** (`anuria, fístula, catarata, tristeza`, con el vaciado del ejemplo cargado): 00303 en 2.ª, 00248 en 9.ª, 00491 en 10.ª posición del top 20. **00405 no entra en el top 20**: explica solo 1 de las 4 palabras y el ranking ordena por hallazgos explicados, así que es el comportamiento correcto, no un error. Además, en «Mejor diagnóstico para cada palabra», `anuria` → 00491 en 1.ª posición y `fístula` → 00248 entre los 5 primeros. Conclusión honesta: la consulta combinada de 4 problemas distintos no es la forma prevista de usar el buscador; por PAE, con sus propias palabras, los 4 diagnósticos quedan entre los 4 primeros.
- **Vista previa (hojas UAA)**: verificadas en el HTML generado: NOC 0601 pág. 467, 1101 pág. 547, 1909 pág. 225, indicador 130018 «Muestra resiliencia», NIC 2110/4240/6490/5270, escala Likert con etiquetas («Gravemente comprometido», «Nunca demostrado»), sistemas Orem, nota de página y código, E LK de evaluación (PAE 1 = 1). Sin 00213.
- **Coherencia**: al elegir el diagnóstico 00097 con las palabras «anuria, renal» marcadas, la página muestra el aviso rojo «Este diagnóstico no tiene ningún dato del vaciado que lo sostenga».
- **Word (.docx)**: generado con el mismo `construirDocumentoWord` de `js/app.js` y la librería real `docx@8` (npm). Archivo válido: ZIP íntegro, 19 partes, `word/document.xml` presente, 17 tablas, 13.018 bytes. Contenido verificado dentro del XML: encabezado UAA, Hoja de Vaciado, Hojas de Planeación, alumna, los 4 NANDA (00491/00248/00303/00405), los 4 NOC, los 4 indicadores (060126/110113/190918/130018), los 4 NIC, etiquetas Likert, sistemas Orem, nota de página y código, fuentes GPC y E LK. Sin 00213.
- **Copiar**: texto plano de 11.208 caracteres con los 4 NANDA, 4 NOC, 4 NIC y la nota de página y código.
- **Imprimir**: `window.print()` se invoca al pulsar el botón (la vista de impresión real y el «Guardar como PDF» dependen del diálogo del navegador; el CSS `@media print` solo muestra las hojas).
- **Autoguardado**: `localStorage` (`pae-uaa-v1`) guarda el estado tras cargar el ejemplo.

## Limitaciones de la prueba local (no del sitio)

- **jsdom no ejecuta `docx.Packer.toBlob`**: en jsdom la promesa no resuelve nunca (limitación del entorno, no de la librería). Por eso la descarga por botón no se pudo probar dentro de jsdom; en su lugar se probó el mismo código de construcción con la librería real en Node (arriba) y se comprobó que el CDN `https://cdn.jsdelivr.net/npm/docx@8/build/index.umd.js` responde 200 (742.858 bytes). En un navegador real el flujo es: clic → carga del CDN → `Packer.toBlob` → descarga. **Pendiente: pulsar «Descargar Word» una vez en un navegador real (Chrome/Firefox) y abrir el .docx en Word/LibreOffice.**
- **jsdom no implementa `scrollIntoView`**: se añadió una guarda (`if (tarjeta && tarjeta.scrollIntoView)`); en navegador real funciona. Tras la guarda, cero errores JS.
- **Vista de impresión no renderizada visualmente**: el CSS de impresión solo se revisó por código, no con captura de pantalla. **Pendiente: abrir la vista de impresión en un navegador real y comprobar que solo salen las hojas UAA, con las tablas completas, antes de publicar.**
- **No se probó en celular real**: el diseño es responsive (una columna <700 px, botones ≥44 px), pero **pendiente: abrir el enlace en un teléfono y comprobar pasos, chips y tablas.**
- **GitHub Pages no probado**: el sitio es 100% estático con rutas relativas (`css/`, `js/`, `data/`), así que debe funcionar igual publicado; **pendiente: publicar y abrir el enlace.**

## Bugs encontrados y corregidos durante la verificación

1. `scrollIntoView is not a function` en jsdom → guarda añadida (en navegador no afecta).
2. En el refactor de la exportación Word, una llamada `celda(i === 0 ? datos : '')` quedó sin el argumento de la librería → `D.TextRun is not a constructor`. Corregido; tras la corrección el .docx se genera y se valida completo.
3. Límite del ranking subido de 15 a 20 resultados; «mejor por palabra» subido de 3 a 5.

## Notas

- Los nombres de los PDF de formato que dio Enrique están cruzados: `vaciado_de_datos_4_0tmp.pdf` contiene la Hoja de Planeación y `DOC-20261119-WA0080_5_nm20.pdf` la Hoja de Vaciado. Las hojas del sitio siguen el contenido real de cada formato (ver README).
- Los valores Likert inicial/meta del ejemplo no venían en el ejemplo de clase: se pusieron 1→3 editables (PAE 2: 4→5, porque su evaluación registrada fue 4).
