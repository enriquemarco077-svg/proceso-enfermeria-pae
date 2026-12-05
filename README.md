# Proceso de enfermería (PAE) — UAA

Página web estática para armar un proceso de enfermería completo (de 1 a 10 PAE del mismo paciente) con los formatos de la UAA: Hoja de Vaciado de Datos y Hoja(s) de Planeación. Gratis, sin cuenta, sin servidor: todos los datos quedan en el navegador del estudiante.

## Flujo automático (desde el 5 dic 2026)

El estudiante **solo describe a su paciente con sus palabras** y la página arma los PAE sola:

1. **Una sola pregunta, grande y al centro: «¿Cómo es tu paciente? ¿Qué tiene?»** — un solo cuadro de texto donde describe el caso en renglones o en párrafo (p. ej. «Tiene dolor de cabeza, sangrado nasal, mareo…»). No se piden FCB/RACU/RAD/RDS, ni filas P/E/S, ni elegir diagnóstico, NOC, NIC ni cuántos PAE antes de generar.
2. Debajo, solo dos cosas pequeñas: un selector «¿Cuántos PAE quieres? Automático (recomendado, hasta 5) / 1 a 10» y los datos de la hoja (alumno, semestre, grupo) como sección **opcional y colapsada**, que no bloquea nada y se puede llenar al final, antes de exportar.
3. Un solo botón grande: **«Armar mis PAE»**. Al pulsarlo, la página genera los PAE y salta a la revisión.

El encabezado y el vaciado siguen existiendo como salida en las hojas UAA, pero se llenan solos desde el caso y los datos opcionales. Hay un enlace «Armarlo a mano» para quien prefiera usar el buscador manual de antes, sin quitarle el modo automático, que es el principal. Y en la revisión hay un botón «Volver a generar» (con el mismo texto, o con otro texto si se cambió).

## Cómo se priorizan los PAE (algoritmo)

Reutiliza el buscador por palabras clave que ya tenía la página (`rankingNanda()` en `js/app.js`: coincidencia por token con peso por campo — etiqueta 4, características/factores 3, definición/condiciones/población 2 — multiplicada por rareza (IDF), más expansión de palabras relacionadas y bonus por frase exacta). Sobre ese ranking se aplica la priorización, en palabras sencillas:

1. **Primero los que explican más hallazgos del caso.** Un diagnóstico que explica dolor de cabeza, sangrado y mareo va antes que uno que solo explica el dolor.
2. **En empate, primero los diagnósticos reales** (enfocados en el problema), luego los de riesgo y luego los de promoción de la salud o de síndrome.
3. **Sin repetir diagnósticos casi iguales:** si ya se eligió uno con la misma etiqueta o del mismo dominio y clase, se salta al siguiente.

En modo Automático se toman los primeros hasta 5 con puntos > 0 (si el usuario eligió un número, ese número, máximo 10). Si ningún diagnóstico puntúa, no se inventa nada: la página muestra «No encontré un diagnóstico que explique lo que describiste, escribe más síntomas o datos» y no genera PAE vacíos.

## Qué se genera por cada PAE (todo editable después, nada se entrega sin revisión)

- **NANDA:** el diagnóstico elegido por el algoritmo, con código, etiqueta, dominio, clase y página del catálogo 2024-2026.
- **PES:** problema = etiqueta; etiología = el primer factor relacionado o de riesgo del diagnóstico que coincida con el texto del caso y, si ninguno coincide, el primer factor listado, marcado como revisable; signos = las características definitorias del diagnóstico que aparecen en el texto del caso (si no hay ninguna, se deja en blanco para que el estudiante la escriba, no se inventa).
- **NOC:** el mejor por `sugerirNocNic()`, que compara las definiciones (diagnóstico ↔ NOC) y las características definitorias y factores del diagnóstico, además de las palabras del caso — no solo las etiquetas; primer indicador; Likert inicial 2 y meta 4 como valores **editables**, con el aviso claro de revisarlos y poner el valor observado.
- **NIC:** la mejor por `sugerirNocNic()`, con la misma comparación de definiciones y características; sus 3 primeras actividades, con sistema Orem en «apoyo» por defecto y editable.
- **Motivo de la asociación NOC/NIC:** cada PAE generado guarda por qué se eligió ese NOC y esa NIC (qué definición o qué característica los conecta con el diagnóstico y con el caso) y lo muestra en la revisión, en palabras sencillas. Si la coincidencia es débil — solo coincide con palabras del caso, no con la definición ni las características del diagnóstico — la página lo dice así y deja que el estudiante lo cambie a mano. No se inventan asociaciones fuera de los libros.
- **Fundamento: SE DEJA VACÍO y con «Sin respaldo oficial verificado» marcado.** Nunca se inventa un fundamento ni una fuente GPC. La hoja lo dice así hasta que el estudiante lo escriba.
- **Vaciado UAA:** se llena solo con el texto del caso (cada renglón del caso como un dato significativo), para que la Hoja de Vaciado salga completa sin pedir nada más.
- **Cada PAE generado muestra POR QUÉ se eligió:** qué hallazgos del caso explica («sostiene: dolor de cabeza, sangrado…») y su puntaje, en palabras sencillas, para revisarlo.

## Publicar en GitHub Pages

1. Sube todo el contenido de `sitio/` a la raíz de un repositorio público de GitHub.
2. Activa GitHub Pages (Settings → Pages → Deploy from a branch → rama principal, carpeta `/ (root)`).
3. Abre el enlace que da GitHub Pages. No hay pasos de construcción ni dependencias que instalar.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | Entrada de la página (pregunta única + revisión y edición + revisar y exportar, con vista previa en vivo de las hojas UAA). |
| `css/style.css` | Estilos de la aplicación, de las hojas UAA y de impresión (`@media print`). |
| `js/app.js` | Toda la lógica, comentada en español: estado y autoguardado, generación automática con priorización, buscador por palabras clave con ranking, sugerencias NOC/NIC, coherencia, vista previa y exportación. |
| `data/nanda-2024-2026.json` | 277 diagnósticos NANDA-I 2024-2026, 13.ª ed., verificados contra el libro. |
| `data/nic-2024.json` | 614 intervenciones NIC, 8.ª ed., 2024. |
| `data/noc-2024.json` | 612 resultados NOC, 7.ª ed., 2024, con 15.039 indicadores y escalas Likert. |
| `docs/prompt-pagina-pae.md` | Prompt original del proyecto + cambio a flujo automático (5 dic 2026). |
| `docs/investigacion-paginas-pae.md` | Investigación de herramientas PAE existentes (qué se copió de cada una). |
| `VERIFICACION-LOCAL.md` | Qué se probó en local y qué quedó pendiente. |

## Recorrido (3 etapas)

1. **Describe tu paciente**: una sola pregunta, selector de cuántos PAE y datos opcionales colapsados. Botón «Armar mis PAE».
2. **Revisar y editar PAE**: el editor que ya existía — por cada PAE se muestra por qué se eligió y se puede cambiar cualquier cosa a mano: otro diagnóstico (buscador NANDA por palabras clave con ranking), otro NOC/NIC, otra etiología, Likert, fundamento, actividades y Orem. Botón «Volver a generar» y enlace para cambiar la descripción del paciente.
3. **Revisar y exportar**: vista previa en vivo de las hojas UAA, descarga en Word (.docx), impresión / guardar como PDF y copiar.

Cada PAE lleva los 8 apartados de la Hoja de Planeación UAA, en orden: (1) diagnóstico en formato PES con dominio, clase, código y página; (2) resultado NOC buscable + (3) indicador(es) + (4) escala Likert 1–5 con las etiquetas textuales propias de ese resultado, valor inicial y meta; (5) intervención NIC buscable + (6) fundamento editable con fuente oficial citada o casilla «sin respaldo oficial verificado»; (7) actividades, cada una con su sistema Orem; (8) evaluación con fecha, hora y valor Likert alcanzado.

## Cómo funciona el buscador por palabras clave

- El estudiante marca palabras de su caso (o escribe las suyas). La página ordena los 277 diagnósticos por cuántos hallazgos explican, de más a menos.
- Puntuación: coincidencia por token con peso por campo (etiqueta 4, características/factores 3, definición/condiciones/población 2) multiplicada por rareza (IDF: una palabra rara en el catálogo vale más que una genérica como «deterioro»); +10 por frase de 2+ palabras encontrada tal cual; +12 por frase de palabra relacionada.
- **Palabras relacionadas** (`EXPANSION` en `js/app.js`): en el libro NANDA varias palabras clínicas habituales («anuria», «fístula», «electrolito») no aparecen tal cual; la búsqueda también considera vocabulario que sí está en los libros (p. ej. «anuria» → «función renal», «disfunción renal»). Solo sirve para ordenar; el código, la etiqueta y la página siempre salen del libro verificado.
- Junto a cada sugerencia se muestra qué datos la sostienen, qué datos no explica y por qué un diagnóstico parecido no es el elegido (tipo real/riesgo, clase, número de hallazgos). La decisión final siempre es del estudiante.
- También hay una vista «mejor diagnóstico para cada palabra», útil cuando la búsqueda mezcla varios problemas a la vez.

## Coherencia obligatoria (avisos visibles, no bloqueos silenciosos)

- Diagnóstico sin ningún dato del caso que lo sostenga.
- NOC o NIC que no comparte palabras clave con el diagnóstico ni con los datos.
- Fundamento sin fuente oficial (o sin marcar «sin respaldo»).
- Etiología generada automáticamente que no coincidió con ninguna palabra del caso (se marca como revisable).
- Indicador con meta menor que el valor inicial.
- Lista de verificación por PAE con los 8 apartados de la Hoja de Planeación.

## Sugerencias NOC/NIC: qué son y qué no son

Son por coincidencia entre las definiciones y las características del diagnóstico, los datos del caso y las etiquetas/definiciones del NOC/NIC. La puntuación da más peso a coincidir con la definición del diagnóstico (×3) que con sus características y factores (×2), y a estos más que a una palabra suelta del caso (×1), más un bonus por frases exactas que aparecen en ambas definiciones. **No existe una tabla oficial NANDA-NOC-NIC en estos tres libros**, así que la página lo dice en la interfaz, muestra en palabras sencillas qué conecta cada NOC/NIC con el diagnóstico y pide verificar cada sugerencia con el libro y el docente. Nunca se inventan vínculos ni asociaciones fuera de los libros: si la coincidencia es débil, la página lo dice.

## Exportar

- **Word (.docx)**: librería `docx@8` desde el CDN público `https://cdn.jsdelivr.net/npm/docx@8/build/index.umd.js`, descarga por blob. Si no hay internet en ese momento, la página lo dice y ofrece la impresión a PDF.
- **PDF**: botón «Imprimir / guardar como PDF» con CSS de impresión dedicado (solo se imprimen las hojas UAA). En el diálogo de impresión se elige «Guardar como PDF».
- **Copiar**: todo el PAE en texto plano al portapapeles.

## Sin caso precargado

La página empieza vacía: no incluye ningún caso ni ejemplo de paciente. El estudiante escribe el contexto de su propio paciente desde cero, con sus propias palabras.

## Notas de los formatos

- Ojo: en los archivos que dio Enrique, los nombres están cruzados: `vaciado_de_datos_4_0tmp.pdf` contiene la **Hoja de Planeación** y `DOC-20261119-WA0080_5_nm20.pdf` contiene la **Hoja de Vaciado de Datos**. Las hojas de esta página siguen el contenido real de cada formato, no el nombre del archivo.
- La nota obligatoria de la hoja UAA se reproduce tal cual: «En los apartados diagnóstico de enfermería, resultado(s), indicador(es) e intervención(es) deberá anotarse la página y código respectivo».

## Privacidad

Sin cuentas, sin servidor, sin analítica. Los datos se guardan solo en `localStorage` de tu navegador (autoguardado) y se pueden borrar con el botón «Borrar todo» o descargar como respaldo `.json`.
