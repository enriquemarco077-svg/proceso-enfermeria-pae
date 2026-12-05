# Proceso de enfermería (PAE) — UAA

Página web estática para armar un proceso de enfermería completo (de 1 a 10 PAE del mismo paciente) con los formatos de la UAA: Hoja de Vaciado de Datos y Hoja(s) de Planeación. Gratis, sin cuenta, sin servidor: todos los datos quedan en el navegador del estudiante.

## Publicar en GitHub Pages

1. Sube todo el contenido de `sitio/` a la raíz de un repositorio público de GitHub.
2. Activa GitHub Pages (Settings → Pages → Deploy from a branch → rama principal, carpeta `/ (root)`).
3. Abre el enlace que da GitHub Pages. No hay pasos de construcción ni dependencias que instalar.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | Entrada de la página (5 pasos + vista previa en vivo de las hojas UAA). |
| `css/style.css` | Estilos de la aplicación, de las hojas UAA y de impresión (`@media print`). |
| `js/app.js` | Toda la lógica, comentada en español: estado y autoguardado, buscador por palabras clave con ranking, sugerencias NOC/NIC, coherencia, vista previa y exportación. |
| `data/nanda-2024-2026.json` | 277 diagnósticos NANDA-I 2024-2026, 13.ª ed., verificados contra el libro. |
| `data/nic-2024.json` | 614 intervenciones NIC, 8.ª ed., 2024. |
| `data/noc-2024.json` | 612 resultados NOC, 7.ª ed., 2024, con 15.039 indicadores y escalas Likert. |
| `docs/prompt-pagina-pae.md` | Prompt original del proyecto. |
| `docs/investigacion-paginas-pae.md` | Investigación de herramientas PAE existentes (qué se copió de cada una). |
| `VERIFICACION-LOCAL.md` | Qué se probó en local y qué quedó pendiente. |

## Recorrido (5 pasos)

1. **Encabezado**: alumno, semestre, grupo.
2. **Vaciado de datos**: datos significativos en FCB / RACU / RAD / RDS y filas editables Problema (P) / Etiología (E) / Signos y síntomas (S). Se escribe una sola vez y se hereda a todos los PAE; se puede volver atrás y editar sin perder nada.
3. **¿Cuántos PAE?**: de 1 a 10.
4. **Armar cada PAE**, en orden: (a) buscador NANDA por palabras clave con ranking; (b) diagnóstico en formato PES con dominio, clase, código y página; (c) resultado NOC buscable + indicador(es) + escala Likert 1–5 con las etiquetas textuales propias de ese resultado, valor inicial y meta; (d) intervención NIC buscable + actividades, cada una con su sistema Orem; (e) fundamento editable con fuente oficial citada o casilla «sin respaldo oficial verificado»; (f) evaluación con fecha, hora y valor Likert alcanzado.
5. **Revisar y exportar**: vista previa en vivo de las hojas UAA, descarga en Word (.docx), impresión / guardar como PDF y copiar.

## Cómo funciona el buscador por palabras clave

- El estudiante marca palabras de su vaciado (o escribe las suyas). La página ordena los 277 diagnósticos por cuántos hallazgos explican, de más a menos.
- Puntuación: coincidencia por token con peso por campo (etiqueta 4, características/factores 3, definición/condiciones/población 2) multiplicada por rareza (IDF: una palabra rara en el catálogo vale más que una genérica como «deterioro»); +10 por frase de 2+ palabras encontrada tal cual; +12 por frase de palabra relacionada.
- **Palabras relacionadas** (`EXPANSION` en `js/app.js`): en el libro NANDA varias palabras clínicas habituales («anuria», «fístula», «electrolito») no aparecen tal cual; la búsqueda también considera vocabulario que sí está en los libros (p. ej. «anuria» → «función renal», «disfunción renal»). Solo sirve para ordenar; el código, la etiqueta y la página siempre salen del libro verificado.
- Junto a cada sugerencia se muestra qué datos la sostienen, qué datos no explica y por qué un diagnóstico parecido no es el elegido (tipo real/riesgo, clase, número de hallazgos). La decisión final siempre es del estudiante.
- También hay una vista «mejor diagnóstico para cada palabra», útil cuando la búsqueda mezcla varios problemas a la vez.

## Coherencia obligatoria (avisos visibles, no bloqueos silenciosos)

- Diagnóstico sin ningún dato del vaciado que lo sostenga.
- NOC o NIC que no comparte palabras clave con el diagnóstico ni con los datos.
- Fundamento sin fuente oficial (o sin marcar «sin respaldo»).
- Indicador con meta menor que el valor inicial.
- Lista de verificación por PAE con los 8 apartados de la Hoja de Planeación.

## Sugerencias NOC/NIC: qué son y qué no son

Son por coincidencia de palabras clave entre el diagnóstico, los datos y las etiquetas/definiciones. **No existe una tabla oficial NANDA-NOC-NIC en estos tres libros**, así que la página lo dice en la interfaz y pide verificar cada sugerencia con el libro y el docente. Nunca se inventan vínculos.

## Exportar

- **Word (.docx)**: librería `docx@8` desde el CDN público `https://cdn.jsdelivr.net/npm/docx@8/build/index.umd.js`, descarga por blob. Si no hay internet en ese momento, la página lo dice y ofrece la impresión a PDF.
- **PDF**: botón «Imprimir / guardar como PDF» con CSS de impresión dedicado (solo se imprimen las hojas UAA). En el diálogo de impresión se elige «Guardar como PDF».
- **Copiar**: todo el PAE en texto plano al portapapeles.

## Ejemplo de clase precargado

Botón «Cargar ejemplo de clase»: paciente femenina de 56 años con ERC en hemodiálisis (ejemplo de la clase de Alexa Lilian Ponce Gómez, 7°A), con 4 PAE editables y el aviso prominente «Ejemplo de clase, no es la respuesta correcta». Correcciones ya aplicadas contra los libros 2024-2026:

- **00213 Riesgo de traumatismo vascular no existe** en NANDA 2024-2026 (retirado); se usa **00248 Riesgo de deterioro de la integridad tisular, pág. 596**.
- NOC **0601 Equilibrio hídrico, pág. 467** (el ejemplo decía 468 para el resultado; 468 es la página del indicador 060126).
- NOC **1909 Conducta de prevención de caídas, pág. 225** (el ejemplo decía 252) y su indicador **190918, pág. 225** (el ejemplo decía 547).
- Indicador del PAE 4: **130018 «Muestra resiliencia»** (el ejemplo lo etiquetó con el código 130013; 130013 es «Expresa que la vida es digna de ser vivida»).
- Los fundamentos se copian tal cual del ejemplo y quedan marcados como «fuente citada en el ejemplo de clase, verificar». Los valores inicial/meta de Likert no venían en el ejemplo: se ponen 1→3 editables (PAE 2: 4→5, porque su evaluación registrada fue 4).

## Notas de los formatos

- Ojo: en los archivos que dio Enrique, los nombres están cruzados: `vaciado_de_datos_4_0tmp.pdf` contiene la **Hoja de Planeación** y `DOC-20261119-WA0080_5_nm20.pdf` contiene la **Hoja de Vaciado de Datos**. Las hojas de esta página siguen el contenido real de cada formato, no el nombre del archivo.
- La nota obligatoria de la hoja UAA se reproduce tal cual: «En los apartados diagnóstico de enfermería, resultado(s), indicador(es) e intervención(es) deberá anotarse la página y código respectivo».

## Privacidad

Sin cuentas, sin servidor, sin analítica. Los datos se guardan solo en `localStorage` de tu navegador (autoguardado) y se pueden borrar con el botón «Borrar todo» o descargar como respaldo `.json`.
