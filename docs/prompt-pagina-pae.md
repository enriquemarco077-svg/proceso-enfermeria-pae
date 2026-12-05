# Prompt para construir la página del proceso de enfermería (PAE) — GitHub Pages

Fecha: 4 dic 2026. Estado: prompt listo para usar mañana. La base NANDA se está revisando aparte; no se construye la página hasta que Enrique diga que iniciemos.

## 1. Qué hay que construir

Una página web estática en GitHub Pages, gratis, en español, sin cuenta, sin registro y sin que los datos del paciente salgan del dispositivo, para que un estudiante de Enfermería de la UAA arme un proceso de enfermería (PAE) completo y coherente.

El usuario escribe el contexto de su paciente una sola vez y la página lo ayuda a armar de **1 a 10 PAE de ese mismo paciente**, todos completos, todos con sentido entre sí.

## 2. Para quién

Estudiante de la Licenciatura en Enfermería, UAA, 7.º semestre. Usa los formatos oficiales de la UAA y entrega sus PAE en esos formatos. Necesita que todo lleve página, código y clase, y que el fundamento tenga fuente oficial.

## 3. Libros de referencia — única fuente de códigos

No inventar ningún código, dominio, clase ni página. Todo sale de estos tres libros, ya verificados:

- **NANDA-I, Diagnósticos Enfermeros. Definiciones y clasificación 2024-2026, 13.ª edición, Elsevier, Edición hispanoamericana.** 277 diagnósticos. Base terminada y verificada en `~/workspace/proceso-enfermeria/nanda-2024-2026.json` (revisión visual/OCR del PDF escaneado, página impresa del libro, no número de PDF; 277/277 verificados, 0 dudosos).
- **NIC, Clasificación de Intervenciones de Enfermería, 8.ª edición, 2024, Elsevier.** 614 intervenciones, 7 dominios, 30 clases.
- **NOC, Clasificación de Resultados de Enfermería, 7.ª edición, 2024, Elsevier.** 612 resultados, 7 dominios, 36 clases, 82 nuevos en esta edición.

Si un código, una etiqueta o una página no está verificado en estos libros, la página lo marca como no verificado y no lo ofrece como si fuera seguro. No copiar la redacción de otras webs: varias mezclan etiquetas anteriores a 2024-2026.

## 4. Entrada: el contexto del paciente

> **Actualización 5 dic 2026 (§14):** la entrada ya no es esta pantalla de contexto. Ahora hay UNA SOLA PREGUNTA — «¿Cómo es tu paciente? ¿Qué tiene?» — y la página arma los PAE sola. Lo que sigue queda como referencia de lo que antes se pedía a mano y de cómo se llena ahora automáticamente el vaciado.

Primero, una sola pantalla de contexto, con encabezado: alumno, semestre y grupo.

Hoja de Vaciado de Datos UAA, en 4 columnas:
- Datos significativos, organizados en FCB / RACU / RAD / RDS.
- Problema (P), etiqueta diagnóstica.
- Etiología (E): factores relacionados, factores de riesgo, condiciones asociadas, población en riesgo.
- Signos y síntomas (S): características definitorias.

El contexto se escribe una vez y se hereda a los 1-10 PAE. Se puede volver atrás y editarlo sin perder lo ya armado. Autoguardado local en el navegador.

## 5. Cómo se sugieren los diagnósticos: por palabras clave, con ranking

> **Actualización 5 dic 2026 (§14):** el usuario ya no marca palabras clave ni elige cuántos PAE antes de ver nada: solo describe el caso y la página aplica este mismo ranking y la priorización de §14. El buscador por palabras clave sigue existiendo en la revisión, para cambiar un diagnóstico a mano.

- El usuario marca o escribe palabras clave y datos del vaciado (por ejemplo: dolor, fiebre, disnea).
- La página ordena los diagnósticos NANDA por cuántos hallazgos explican, de más a menos, solo con el catálogo verificado 2024-2026, en español.
- Junto a cada sugerencia, muestra qué datos la sostienen y qué datos faltan, y explica por qué un diagnóstico parecido NO es el elegido.
- La decisión final siempre es del usuario. La página ordena y justifica, no decide por él.
- El usuario elige cuántos PAE quiere armar: de 1 a 10, y los arma uno por uno con el mismo contexto.

## 6. Estructura de cada PAE — Hoja de Planeación UAA

Cada PAE lleva los 8 apartados, en este orden, con página, código y clase donde corresponde:

1. **Diagnóstico de enfermería** (NANDA): etiqueta, dominio, clase, código y página. En formato PES: problema relacionado con etiología, como lo demuestra signos y síntomas.
2. **Resultado(s)** (NOC): resultado, dominio, clase, código y página.
3. **Indicador(es)** (NOC): indicador, código y página.
4. **Escala de Likert 1-5**: valor inicial y valor meta por indicador, con la escala textual que corresponde a ese resultado (por ejemplo: gravemente / sustancialmente / moderadamente / levemente / no comprometido, o nunca / raramente / a veces / frecuentemente / siempre demostrado, según el NOC).
5. **Intervención** (NIC): intervención, dominio, clase, código y página.
6. **Fundamento**: con fuente oficial citada (Guía de Práctica Clínica de la OMS, IMSS u otra página oficial, con nombre y, si se puede, enlace). Si no hay respaldo oficial, la página lo dice en vez de inventarlo.
7. **Actividades**: divididas por sistema de Orem: sistema totalmente compensador, sistema parcialmente compensador y sistema de apoyo educativo.
8. **Evaluación**: fecha y hora, y valor Likert alcanzado (E LK).

Nota obligatoria en el formato, tal como está en la hoja UAA: en diagnóstico, resultado(s), indicador(es) e intervención(es) debe anotarse la página y el código respectivo.

## 7. Regla central: coherencia obligatoria

Todo bajo un solo contexto. La página debe avisar, no dejar pasar, cuando:
- Un diagnóstico no tiene ningún dato del vaciado que lo sostenga.
- Un NOC o un NIC no corresponde al diagnóstico elegido.
- Un fundamento no tiene fuente oficial.
- Se intenta armar un PAE con datos de otro paciente o con un diagnóstico suelto.

La página empieza vacía, sin ningún caso ni ejemplo precargado: el estudiante escribe el contexto de su propio paciente desde cero. Para los PAE nuevos la página debe armarlos con códigos y páginas vigentes 2024-2026, coherencia datos → diagnóstico → NOC → NIC, fundamento con fuente oficial, y sin inconsistencias.

## 8. Recorrido: 3 etapas, vista previa en vivo

Un solo recorrido visible: describir al paciente → revisar y editar los PAE → revisar y exportar. El usuario siempre ve en qué etapa está, puede volver atrás sin perder nada, y ve una vista previa en vivo del PAE mientras trabaja. El recorrido se repite por cada PAE (1 a 10), sin volver a escribir el contexto.

## 9. Exportar: Word y PDF, en los formatos de Enrique

Lo que más pidió Enrique: descargar el trabajo en **Word y en PDF, con los formatos que él dio**.

- **Word (.docx)**: Hoja de Vaciado de Datos y Hoja de Planeación UAA, con encabezado (Universidad Autónoma de Aguascalientes, Centro de Ciencias de la Salud, Departamento de Enfermería; alumno, semestre, grupo), las tablas con sus columnas exactas, la escala Likert, los sistemas Orem y la nota de página y código.
- **PDF**: el mismo documento, listo para entregar e imprimir, con las mismas tablas y el mismo encabezado.
- Los dos deben salir del mismo contenido que se ve en pantalla, sin que el usuario tenga que reescribir nada.
- También: imprimir desde el navegador y copiar el PAE.

## 10. Lo mejor de cada página investigada — qué copiar

Investigación completa en `~/workspace/proceso-enfermeria/investigacion-paginas-pae.md` (11 herramientas revisadas el 4 dic 2026).

- **De NandiNurse** (https://nandinurse.me/): PAE completo paso a paso en un solo recorrido, diagnósticos diferenciales desde los datos con el motivo explicado, vista previa en vivo, autoguardado y exportación a Word.
- **De PoliSafe** (https://polisafe.app/): ficha con la página exacta del libro en cada NANDA/NIC/NOC, catálogos completos verificados, 5 etapas con historial, y que todo funcione sin internet. Nuestra ventaja: lo mismo, pero en web, sin instalar una app de 227 MB y sin excluir iPhone.
- **De Nurse Go** (https://nurse-go.app/conoce): sugerir NANDA según la valoración con NOC/NIC, y que la IA o el buscador cite fuentes oficiales y diga cuando no encuentra respaldo, en vez de inventar.
- **De nandaenfermeria.com y NurseStudy**: buscador por síntomas/pistas con ranking, ordenando los diagnósticos por cuántos hallazgos explican y con guía de diferencias entre diagnósticos parecidos.
- **De Tutors Gallery**: advertir que un plan estándar copiado sin los datos propios no vale; no ofrecer casos precargados: la página empieza vacía y el estudiante escribe sus propios datos.

## 10b. En GitHub — requisito no negociable

Todo esto tiene que estar en una página de GitHub, lo más completa posible y bien hecha, no una versión recortada.

- Repositorio público en GitHub, con GitHub Pages activado, para que la página se abra con su enlace, sin instalar nada.
- Sitio 100% estático: solo HTML, CSS y JavaScript, sin servidor, sin base de datos en línea, sin backend, sin cuentas y sin llaves de pago. Todo lo que la página necesita vive en el propio repositorio.
- Estructura clara en el repo: `index.html` como entrada, carpeta de estilos y scripts, carpeta `data/` con los catálogos verificados en JSON (NANDA 2024-2026, NIC 8.ª, NOC 7.ª), y carpeta `docs/` con este prompt y la investigación.
- Que funcione al abrir el enlace de GitHub Pages, en celular y en computadora, sin pasos extra. Si algo solo funciona en local, no cuenta como terminado.
- Exportar a Word y a PDF debe funcionar desde la página publicada, no solo en el equipo donde se desarrolló, usando solo librerías que se puedan cargar desde el propio repo o desde un CDN público y estable.
- Sin dependencias de pago, sin fecha de caducidad y sin servicios que se apaguen: la página debe seguir funcionando igual dentro de un año, solo con lo que está en el repositorio.

## 11. Diseño y técnica

- Página estática para GitHub Pages: HTML, CSS y JavaScript, sin servidor, sin base de datos en línea, sin cuenta.
- Funciona en celular y en computadora, se puede agregar a pantalla de inicio.
- Español mexicano, tono claro y directo, sin jerga innecesaria.
- Los catálogos NANDA/NIC/NOC van en archivos de datos locales de la página (JSON), cargados desde la base verificada, no escritos a mano en el HTML.
- Accesible: letra legible, botones grandes en celular, y que todo se pueda hacer sin internet una vez cargada la página.

## 12. Lo que NO debe hacer la página

- No inventar códigos, páginas, clases ni fundamentos.
- No decidir el diagnóstico por el usuario.
- No mezclar diagnósticos de ediciones anteriores a 2024-2026.
- No pedir cuenta, correo ni datos personales, y no enviar datos del paciente a ningún servidor.
- No ser una app de descarga: es web, se abre en el navegador.
- No cobrar ni caducar: gratis, sin fecha límite como la de Nurse Go (gratis hasta junio 2027).

## 13. Cómo se sabrá que quedó bien

Prueba de aceptación: con datos coherentes de un paciente, la página sugiere diagnósticos verificados en los libros 2024-2026, con página/código/clase correctos, y permite armar PAE completos y coherentes, cada uno con su NOC, indicador, Likert, NIC, fundamento con fuente oficial, actividades por Orem y evaluación. Luego, exportar en Word y en PDF y comprobar que las tablas, el encabezado y la nota de página y código salen como en los formatos UAA que dio Enrique. No hay ningún caso precargado: la página empieza vacía.

## 14. Cambio del 5 dic 2026: flujo AUTOMÁTICO (pedido de Enrique)

Enrique pidió que la página fuera automática: «yo simplemente te voy a dar como un caso y a partir de ese caso tú solo sin que yo te ponga nada me tienes que armar los procesos en base a un algoritmo que los priorice como está ahí, o sea me pides demasiados datos, yo solamente simplemente tiene que estar una pregunta para así decirlo de cómo es tu paciente o qué tiene tu paciente y a partir de ahí describir, no sé dolor de cabeza, tú me das los [PAE] no yo te los doy a ti». Ejemplo suyo: escribir «tiene dolor de cabeza, tiene sangrado, etc.» y que los PAE se prioricen automáticamente.

El flujo cambió así:

- **Entrada: UNA SOLA PREGUNTA**, grande y al centro: «¿Cómo es tu paciente? ¿Qué tiene?» — un solo cuadro de texto donde describe el caso con sus palabras, en renglones o en párrafo. Debajo, solo un selector «¿Cuántos PAE quieres? Automático (recomendado, hasta 5) / 1 a 10» y los datos de la hoja (alumno, semestre, grupo) como sección opcional y colapsada, que no bloquea nada. Un solo botón grande: «Armar mis PAE». Ya no se piden FCB/RACU/RAD/RDS, ni filas P/E/S, ni elegir diagnóstico, NOC, NIC ni cuántos PAE antes de generar. El encabezado y el vaciado siguen existiendo como salida en las hojas UAA, pero se llenan solos desde el caso y los datos opcionales.
- **Algoritmo de priorización** (reutiliza `rankingNanda()` tal cual: puntos por coincidencia en etiqueta/definición/características/factores, con peso por campo y por rareza, más expansión de palabras relacionadas): (1) primero los que explican más hallazgos del caso, (2) en empate, primero los diagnósticos reales / enfocados en el problema, luego los de riesgo y luego promoción/síndrome, (3) sin repetir diagnósticos casi iguales (misma etiqueta o mismo dominio y clase). En modo Automático, los primeros hasta 5 con puntos > 0; si el usuario eligió un número, ese número, máximo 10. Si ningún diagnóstico puntúa, no se inventa nada: «No encontré un diagnóstico que explique lo que describiste, escribe más síntomas o datos».
- **Por cada PAE generado:** NANDA con código, etiqueta, dominio, clase y página; PES con problema = etiqueta, etiología = primer factor relacionado o de riesgo que coincida con el caso (si ninguno coincide, el primer factor listado, marcado como revisable) y signos = las características definitorias que aparecen en el caso (si no hay ninguna, en blanco, no se inventa); NOC mejor por `sugerirNocNic()`, primer indicador, Likert inicial 2 y meta 4 editables con aviso de revisarlos; NIC mejor por `sugerirNocNic()`, sus 3 primeras actividades con Orem en «apoyo» por defecto y editable; **fundamento VACÍO con «Sin respaldo oficial verificado»** (nunca se inventa fundamento ni fuente); vaciado UAA llenado solo con el texto del caso (cada renglón, un dato significativo); y cada PAE muestra POR QUÉ se eligió (qué hallazgos explica y su puntaje).
- **Asociación NOC/NIC por definiciones (aclaración de Enrique, 5 dic 11:40):** como la página tiene la definición de cada diagnóstico, de cada objetivo NOC y de cada intervención NIC, usa esas definiciones para revisar qué diagnósticos le quedan al caso, con qué se asocian y demás: la asociación no es solo por la etiqueta. Al elegir NOC y NIC para un diagnóstico, `sugerirNocNic()` compara también las definiciones (diagnóstico ↔ NOC ↔ NIC) y las características definitorias / factores, con peso definición ×3, características/factores ×2 y palabra del caso ×1, más bonus por frase exacta en ambas definiciones, para que el NOC y la NIC propuestos tengan sentido con ese diagnóstico y con el caso, no solo coincidan en una palabra suelta. Cada PAE generado guarda el motivo de esa asociación (`motivoNoc`/`motivoNic`) y la revisión lo muestra en palabras sencillas (qué definición o qué característica conecta el diagnóstico con el NOC/NIC elegido). No se inventan asociaciones fuera de los libros: si la coincidencia es débil (solo coincide con el caso, no con el diagnóstico), la página lo dice y deja que Enrique lo cambie a mano; el motivo se recalcula también cuando cambia el diagnóstico, el NOC o la NIC a mano.
- **Revisión y edición:** la pantalla de revisión es el editor que ya existía: Enrique puede cambiar cualquier cosa a mano — otro diagnóstico, otro NOC/NIC, otra etiología, Likert, fundamento, actividades y Orem — y luego ir a Revisar y exportar (Word .docx y PDF por impresión), que siguen igual. Hay botón «Volver a generar» y enlace «Armarlo a mano» para quien quiera usar el buscador manual de antes, sin quitarle el modo automático, que es el principal.
- **Verificación del cambio (5 dic 2026, ver `VERIFICACION-LOCAL.md`):** con «Paciente con dolor de cabeza intenso, sangrado nasal, mareo y náuseas» genera 5 PAE priorizados (primero 00400 Ansiedad excesiva, pág. 534 — sostiene dolor, intenso, mareo, nausea, 51.4 puntos); cada PAE trae NANDA + NOC + indicador + NIC + actividades, sin fundamento inventado; la vista previa UAA y la exportación a Word funcionan y contienen los códigos y páginas; cambiar un diagnóstico a mano sigue funcionando; con «asdf qwer» no genera PAE y avisa.
