/* Proceso de enfermería (PAE) — UAA
   Sitio 100% estático. Los datos del paciente solo viven en este navegador
   (localStorage). Todos los códigos, páginas, clases, etiquetas, indicadores
   y escalas salen de los JSON verificados en data/; si un JSON no carga, la
   página lo dice y no inventa datos.
   Edición de libros: NANDA 2024-2026 (13.ª ed.), NIC 8.ª ed. 2024, NOC 7.ª ed. 2024. */
'use strict';

/* ================= Utilidades de texto ================= */
// Quita acentos y pasa a minúsculas, para comparar sin importar tildes.
function norm(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
// Singulariza de forma simple: "líquidos" -> "liquido", "respuestas" -> "respuesta".
function stem(t) {
  if (t.length > 5 && t.endsWith('es')) return t.slice(0, -2);
  if (t.length > 4 && t.endsWith('s')) return t.slice(0, -1);
  return t;
}
function tokens(s) {
  return norm(s).split(/[^a-z0-9]+/).map(stem).filter(function (t) { return t.length > 2; });
}
// Dos palabras coinciden si comparten un prefijo de 7+ letras
// (p. ej. "depresion" / "depresivo", "resiliencia" / "resiliente").
function prefijoComun(a, b) {
  var n = 0;
  for (var i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) n++; else break;
  }
  return n >= 7;
}
var STOP = new Set(('para con los las del una unos este esta estos estas que como por sus suyo ella ellos eso esa ese son del los una uno se su al en de la el y o a un es').split(' '));
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function $(id) { return document.getElementById(id); }

/* Palabras relacionadas para la búsqueda por palabras clave.
   Razón documentada: en el libro NANDA varias palabras clínicas habituales
   ("anuria", "fístula", "electrolito") no aparecen tal cual; sin esta
   expansión el buscador no encontraría los diagnósticos que sí las explican.
   Cada palabra relacionada es vocabulario que SÍ está en los libros
   (se verifica contra el catálogo al puntuar). Esto solo ORDENA resultados;
   nunca crea códigos ni etiquetas. */
var EXPANSION = {
  anuria: { tok: ['urinaria', 'orina', 'renal', 'eliminacion'], frases: ['funcion renal', 'disfuncion renal'] },
  fistula: { tok: ['tisular', 'piel', 'lesion', 'integridad', 'dispositivo', 'puncion'], frases: ['dispositivos medicos', 'integridad tisular', 'acceso vascular'] },
  catarata: { tok: ['vision', 'visual', 'ojo'], frases: ['agudeza visual'] },
  tristeza: { tok: ['desesperanza', 'depresion', 'resiliencia', 'afrontamiento'], frases: ['sintomas depresivos'] },
  desesperanza: { tok: ['depresion', 'resiliencia'], frases: ['sintomas depresivos'] },
  frustracion: { tok: ['afrontamiento'], frases: [] },
  resiliencia: { tok: ['afrontamiento'], frases: ['deterioro de la resiliencia'] },
  hemodialisis: { tok: ['dialisis', 'renal'], frases: [] },
  dialisis: { tok: ['renal'], frases: [] },
  electrolito: { tok: ['hidroelectrolitico'], frases: ['equilibrio hidroelectrolitico'] },
  electrolitos: { tok: ['hidroelectrolitico'], frases: ['equilibrio hidroelectrolitico'] },
  sequedad: { tok: ['piel'], frases: [] },
  vision: { tok: ['visual', 'ojo'], frases: ['agudeza visual', 'vision inadecuada'] },
  renal: { tok: ['rinon'], frases: ['disfuncion renal', 'funcion renal'] },
  disfuncion: { tok: ['deterioro'], frases: ['disfuncion renal'] }
};

/* ================= Estado ================= */
var CLAVE_STORAGE = 'pae-uaa-v1';
function estadoVacio() {
  return {
    alumno: '', semestre: '', grupo: '',
    // Entrada única del modo automático: el caso descrito con palabras del estudiante.
    caso: '',
    cantidadPae: 'auto', // 'auto' (hasta 5) o un número 1-10
    autoGenerado: false, // true cuando los PAE actuales los generó el algoritmo
    vaciado: { fcb: '', racu: '', rad: '', rds: '' },
    filasPES: [{ problema: '', etiologia: '', signos: '' }],
    numPaes: 1,
    paeActual: 0,
    paes: [paeVacio()],
    paesGuardados: [] // PAE que sobran al reducir el número, por si se recuperan
  };
}
function paeVacio() {
  return {
    nandaCodigo: '', problema: '', etiologia: '', signos: '',
    nocCodigo: '', escalaElegida: 0, indicadores: [], // {codigo, inicial, meta}
    nicCodigo: '', actividades: [], // {texto, orem: 'total'|'parcial'|'apoyo'|''}
    fundamento: '', fuenteNombre: '', fuenteEnlace: '', sinRespaldo: false,
    evalFecha: '', evalHora: '', evalLk: '',
    // Campos del modo automático (solo revisión, no se imprimen en las hojas UAA):
    motivo: '', // por qué se eligió este diagnóstico, en palabras sencillas
    puntaje: 0, // puntaje del ranking NANDA
    sostiene: [], // hallazgos del caso que explica este diagnóstico
    motivoNoc: '', // por qué se eligió ese NOC: qué definición/característica lo conecta con el diagnóstico y el caso
    motivoNic: '', // por qué se eligió esa NIC: qué definición/característica la conecta con el diagnóstico y el caso
    nocDebil: false, // true si el NOC solo coincide con el caso, no con el diagnóstico
    nicDebil: false, // true si la NIC solo coincide con el caso, no con el diagnóstico
    etiologiaRevisable: false, // true si la etiología es la primera del libro sin coincidir con el caso
    origen: 'manual' // 'auto' | 'manual'
  };
}
var estado = estadoVacio();
function guardar() {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(estado));
    $('estadoGuardado').textContent = 'Guardado en este navegador ✓';
  } catch (e) { $('estadoGuardado').textContent = 'No se pudo guardar en este navegador.'; }
}
var temporizadorGuardar = null;
function guardarPronto() {
  $('estadoGuardado').textContent = 'Guardando…';
  clearTimeout(temporizadorGuardar);
  temporizadorGuardar = setTimeout(guardar, 400);
}
function cargarGuardado() {
  try {
    var raw = localStorage.getItem(CLAVE_STORAGE);
    if (!raw) return false;
    var s = JSON.parse(raw);
    if (!s || !Array.isArray(s.paes) || !s.paes.length) return false;
    if (s.ejemplo) { try { localStorage.removeItem(CLAVE_STORAGE); } catch (e) {} return false; }
    estado = Object.assign(estadoVacio(), s);
    delete estado.ejemplo;
    return true;
  } catch (e) { return false; }
}

/* ================= Catálogos ================= */
var NANDA = [], NIC = [], NOC = [];
var porCodigo = { nanda: {}, nic: {}, noc: {} };
var idfNanda = {}; // peso por rareza: una palabra rara en el catálogo vale más
var CAMPOS_NANDA = [ // [campo, peso] para el ranking
  ['etiqueta', 4], ['definicion', 2], ['caracteristicas_definitorias', 3],
  ['factores_relacionados', 3], ['factores_riesgo', 3],
  ['condiciones_asociadas', 2], ['poblacion_riesgo', 2]
];
function textoCampo(d, campo) {
  var v = d[campo];
  if (Array.isArray(v)) return v.join(' ');
  return v || '';
}
function indiceNanda() {
  // Índice de tokens por diagnóstico y por campo + texto completo (para frases).
  NANDA.forEach(function (d) {
    d._tok = {};
    CAMPOS_NANDA.forEach(function (cw) { d._tok[cw[0]] = new Set(tokens(textoCampo(d, cw[0]))); });
    d._todos = new Set();
    Object.keys(d._tok).forEach(function (k) { d._tok[k].forEach(function (t) { d._todos.add(t); }); });
    d._texto = norm(CAMPOS_NANDA.map(function (cw) { return textoCampo(d, cw[0]); }).join(' '));
  });
  var df = {};
  NANDA.forEach(function (d) {
    d._todos.forEach(function (t) { df[t] = (df[t] || 0) + 1; });
  });
  var N = NANDA.length;
  Object.keys(df).forEach(function (t) { idfNanda[t] = Math.log((N + 1) / (df[t] + 0.5)) + 1; });
}
function pesoCampo(d, tok) {
  for (var i = 0; i < CAMPOS_NANDA.length; i++) {
    var campo = CAMPOS_NANDA[i][0], peso = CAMPOS_NANDA[i][1];
    var set = d._tok[campo];
    var hit = false;
    set.forEach(function (t) { if (t === tok || prefijoComun(tok, t)) hit = true; });
    if (hit) return peso;
  }
  return 0;
}
/* Puntúa un diagnóstico NANDA contra palabras clave.
   Devuelve {puntos, sostiene:[palabras que lo apoyan], falta:[palabras sin explicar]}.
   - Coincidencia directa en etiqueta/definición/características/factores: peso del campo × rareza (IDF).
   - Palabra relacionada (expansión): 60% del peso, con la rareza de la palabra encontrada.
   - Frase de 2+ palabras encontrada tal cual en el texto del diagnóstico: +10 o +12. */
function puntuarNanda(d, palabras, frases) {
  var puntos = 0, sostiene = [], falta = [];
  palabras.forEach(function (kw) {
    var w = pesoCampo(d, kw);
    if (w) { puntos += w * (idfNanda[kw] || 1); sostiene.push(kw); return; }
    var exp = EXPANSION[kw];
    var mejor = 0;
    if (exp) {
      exp.tok.forEach(function (v) {
        var wv = pesoCampo(d, v);
        if (wv) mejor = Math.max(mejor, wv * 0.6 * (idfNanda[v] || 1));
      });
      if (mejor) { puntos += mejor; sostiene.push(kw + ' ~'); }
      exp.frases.forEach(function (f) {
        if (d._texto.indexOf(f) !== -1) { puntos += 12; sostiene.push(kw + ': «' + f + '»'); }
      });
    }
    if (!w && !mejor && !(exp && exp.frases.some(function (f) { return d._texto.indexOf(f) !== -1; }))) falta.push(kw);
  });
  (frases || []).forEach(function (f) {
    if (d._texto.indexOf(f) !== -1) { puntos += 10; sostiene.push('«' + f + '»'); }
  });
  return { puntos: puntos, sostiene: sostiene, falta: falta };
}
function rankingNanda(palabras, frases, limite) {
  var res = NANDA.map(function (d) {
    var p = puntuarNanda(d, palabras, frases);
    return { d: d, puntos: p.puntos, sostiene: p.sostiene, falta: p.falta };
  }).filter(function (r) { return r.puntos > 0; });
  res.sort(function (a, b) { return b.puntos - a.puntos; });
  return res.slice(0, limite || 15);
}

/* ================= Generación automática a partir del caso =================
   El estudiante solo describe al paciente; la página arma los PAE sola.
   Reutiliza rankingNanda() tal cual y luego aplica la priorización:
   (1) primero los que explican más hallazgos del caso (más palabras sostenidas),
   (2) en empate, primero los diagnósticos reales / enfocados en el problema,
       luego los de riesgo y luego los de promoción de la salud o de síndrome,
   (3) sin repetir diagnósticos casi iguales: si ya se eligió uno con la misma
       etiqueta o con el mismo dominio y clase, se salta al siguiente. */
function lineasCaso(texto) {
  return (texto || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
}
function palabrasDelCaso() {
  var vistos = {}, lista = [];
  tokens(estado.caso).forEach(function (t) {
    if (STOP.has(t) || vistos[t]) return;
    vistos[t] = true; lista.push(t);
  });
  return lista;
}
function frasesDelCaso() {
  var toks = tokens(estado.caso), frases = [];
  for (var i = 0; i < toks.length - 1; i++) {
    var f = toks[i] + ' ' + toks[i + 1];
    if (!STOP.has(toks[i]) && !STOP.has(toks[i + 1]) && frases.indexOf(f) === -1) frases.push(f);
  }
  return frases;
}
// Prioridad de tipo para el desempate: real (0) < riesgo (1) < promoción/síndrome (2).
function tipoPrioridad(d) {
  var t = (d.tipo || '').toLowerCase();
  if (t.indexOf('riesgo') !== -1) return 1;
  if (t.indexOf('promocion') !== -1 || t.indexOf('sindrome') !== -1 || t.indexOf('síndrome') !== -1) return 2;
  return 0; // 'real' / enfocado en el problema
}
function ordenarPriorizados(ranking) {
  var ordenado = ranking.slice().sort(function (a, b) {
    if (b.sostiene.length !== a.sostiene.length) return b.sostiene.length - a.sostiene.length;
    var ta = tipoPrioridad(a.d), tb = tipoPrioridad(b.d);
    if (ta !== tb) return ta - tb;
    return b.puntos - a.puntos;
  });
  var elegidos = [], etiquetas = {}, dominioClase = {};
  ordenado.forEach(function (r) {
    var et = norm(r.d.etiqueta);
    var dc = r.d.dominio_num + '|' + (r.d.clase_num != null ? r.d.clase_num : r.d.clase);
    if (etiquetas[et] || dominioClase[dc]) return; // casi igual a uno ya elegido: se salta
    etiquetas[et] = true; dominioClase[dc] = true;
    elegidos.push(r);
  });
  return elegidos;
}
// Primer factor relacionado o de riesgo cuyos tokens aparecen en el caso.
// Si ninguno coincide, devuelve el primer factor listado y marca revisable.
function factorQueCoincide(d, casoToks) {
  var caso = {};
  casoToks.forEach(function (t) { caso[t] = true; });
  function coincide(texto) {
    return tokens(texto).some(function (t) {
      if (caso[t]) return true;
      var hit = false;
      casoToks.forEach(function (ct) { if (prefijoComun(ct, t)) hit = true; });
      return hit;
    });
  }
  var listas = [(d.factores_relacionados || []), (d.factores_riesgo || [])];
  for (var i = 0; i < listas.length; i++) {
    var lista = listas[i];
    for (var j = 0; j < lista.length; j++) {
      if (coincide(lista[j])) return { texto: lista[j], coincide: true };
    }
  }
  var primero = (d.factores_relacionados && d.factores_relacionados[0]) ||
    (d.factores_riesgo && d.factores_riesgo[0]) || '';
  return { texto: primero, coincide: false };
}
// Características definitorias del diagnóstico que aparecen en el texto del caso
// (comparten al menos un token no genérico con el caso). Si no hay ninguna,
// se devuelve lista vacía: el estudiante la escribe, no se inventa.
function caracteristicasEnCaso(d, casoToks) {
  var caso = {};
  casoToks.forEach(function (t) { caso[t] = true; });
  var lista = (d.caracteristicas_definitorias || []).filter(function (c) {
    return tokens(c).some(function (t) {
      if (STOP.has(t)) return false;
      if (caso[t]) return true;
      var hit = false;
      casoToks.forEach(function (ct) { if (prefijoComun(ct, t)) hit = true; });
      return hit;
    });
  });
  return lista.slice(0, 5);
}
/* Genera los PAE a partir de estado.caso. Devuelve {ok, mensaje}.
   - En modo Automático toma los primeros hasta 5 con puntos > 0;
     si el usuario eligió un número, toma ese número (máximo 10).
   - Si ningún diagnóstico puntúa, no genera nada y lo dice. */
function generarPaesAutomaticos() {
  var palabras = palabrasDelCaso();
  if (!palabras.length) return { ok: false, mensaje: 'Escribe primero cómo es tu paciente o qué tiene.' };
  var ranking = rankingNanda(palabras, frasesDelCaso(), 50);
  if (!ranking.length) {
    return { ok: false, mensaje: 'No encontré un diagnóstico que explique lo que describiste, escribe más síntomas o datos.' };
  }
  var priorizados = ordenarPriorizados(ranking);
  var cuantos = estado.cantidadPae === 'auto' ? 5 : Math.max(1, Math.min(10, Number(estado.cantidadPae) || 5));
  priorizados = priorizados.slice(0, cuantos);
  var casoToks = palabras;
  var paes = priorizados.map(function (r) {
    var d = r.d;
    var pae = paeVacio();
    pae.origen = 'auto';
    pae.nandaCodigo = d.codigo;
    pae.problema = d.etiqueta;
    var factor = factorQueCoincide(d, casoToks);
    pae.etiologia = factor.texto;
    pae.etiologiaRevisable = !factor.coincide && !!factor.texto;
    pae.signos = caracteristicasEnCaso(d, casoToks).join('; ');
    pae.puntaje = Math.round(r.puntos * 10) / 10;
    pae.sostiene = r.sostiene;
    pae.motivo = 'Sostiene: ' + (r.sostiene.length ? r.sostiene.join(', ') : '—') + ' · Puntaje ' + pae.puntaje;
    // NOC y NIC: el mejor por sugerirNocNic() con las palabras del caso + el diagnóstico.
    // La asociación compara definiciones y características/factores, no solo etiquetas;
    // el motivo de cada asociación se guarda para mostrarlo en la revisión.
    var sug = sugerirNocNic(pae, 1, casoToks);
    if (sug.noc.length) {
      var noc = sug.noc[0].x;
      pae.nocCodigo = noc.codigo;
      pae.escalaElegida = 0;
      pae.motivoNoc = motivoAsociacion('NOC', sug.noc[0], d);
      pae.nocDebil = !!sug.noc[0].debil;
      if (noc.indicadores && noc.indicadores.length) {
        // Primer indicador, Likert inicial 2 y meta 4 (editables; hay que revisarlos).
        pae.indicadores = [{ codigo: noc.indicadores[0].codigo, inicial: 2, meta: 4 }];
      }
    }
    if (sug.nic.length) {
      var nic = sug.nic[0].x;
      pae.nicCodigo = nic.codigo;
      pae.motivoNic = motivoAsociacion('NIC', sug.nic[0], d);
      pae.nicDebil = !!sug.nic[0].debil;
      // Sus 3 primeras actividades, con sistema Orem en "apoyo" por defecto (editable).
      pae.actividades = (nic.actividades || []).slice(0, 3).map(function (a) { return { texto: a, orem: 'apoyo' }; });
    }
    // Fundamento: SE DEJA VACÍO y con "Sin respaldo oficial verificado" marcado.
    // Nunca se inventa un fundamento ni una fuente.
    pae.fundamento = ''; pae.fuenteNombre = ''; pae.fuenteEnlace = ''; pae.sinRespaldo = true;
    return pae;
  });
  // Vaciado UAA: se llena solo con el texto del caso (cada renglón, un dato significativo).
  estado.vaciado = { fcb: lineasCaso(estado.caso).join('\n'), racu: '', rad: '', rds: '' };
  estado.filasPES = paes.map(function (p) {
    return { problema: p.problema, etiologia: p.etiologia, signos: p.signos };
  });
  estado.paes = paes;
  estado.numPaes = paes.length;
  estado.paeActual = 0;
  estado.autoGenerado = true;
  palabrasMarcadas = new Set(palabras);
  guardarPronto();
  return { ok: true, mensaje: 'Se armaron ' + paes.length + ' PAE a partir de tu descripción. Revísalos y cambia lo que quieras.' };
}
function armarAPartirDelCaso() {
  var res = generarPaesAutomaticos();
  var el = $('avisoAuto');
  if (!res.ok) {
    el.innerHTML = '<div class="aviso amarillo">' + esc(res.mensaje) + '</div>';
    return;
  }
  el.innerHTML = '<div class="aviso verde">' + esc(res.mensaje) + '</div>';
  mostrarPaso(4);
}
function armarAMano() {
  // Modo manual: un PAE vacío con el buscador de siempre, sin generación automática.
  estado.paes = [paeVacio()];
  estado.numPaes = 1;
  estado.paeActual = 0;
  estado.autoGenerado = false;
  estado.vaciado = { fcb: lineasCaso(estado.caso).join('\n'), racu: '', rad: '', rds: '' };
  estado.filasPES = [{ problema: '', etiologia: '', signos: '' }];
  palabrasMarcadas = new Set(palabrasDelCaso());
  guardarPronto();
  mostrarPaso(4);
}
/* Palabras clave que se pueden marcar: salen del vaciado (datos + filas P/E/S). */
function palabrasDelVaciado() {
  var texto = [estado.vaciado.fcb, estado.vaciado.racu, estado.vaciado.rad, estado.vaciado.rds]
    .concat(estado.filasPES.map(function (f) { return (f.problema || '') + ' ' + (f.etiologia || '') + ' ' + (f.signos || ''); }))
    .join(' ');
  var vistos = {}, lista = [];
  tokens(texto).forEach(function (t) {
    if (STOP.has(t) || vistos[t]) return;
    vistos[t] = true; lista.push(t);
  });
  return lista;
}
/* Frases de 2 palabras del vaciado (para el bonus de frase exacta). */
function frasesDelVaciado() {
  var texto = [estado.vaciado.fcb, estado.vaciado.racu, estado.vaciado.rad, estado.vaciado.rds]
    .concat(estado.filasPES.map(function (f) { return (f.problema || '') + ' ' + (f.etiologia || '') + ' ' + (f.signos || ''); }))
    .join(' ');
  var toks = tokens(texto), frases = [];
  for (var i = 0; i < toks.length - 1; i++) {
    var f = toks[i] + ' ' + toks[i + 1];
    if (!STOP.has(toks[i]) && !STOP.has(toks[i + 1]) && frases.indexOf(f) === -1) frases.push(f);
  }
  return frases;
}
/* Coincidencia de palabras clave entre un texto (etiqueta+definición) y las
   palabras del diagnóstico/datos. Se usa para sugerir NOC/NIC. Es solo una
   sugerencia por palabras clave: NO existe tabla oficial NANDA-NOC-NIC. */
function solapePalabras(texto, palabras) {
  var toks = new Set(tokens(texto));
  // prefijoComun(a, b) es true si a y b comparten un prefijo de 7+ letras,
  // lo que equivale a que sus primeros 7 caracteres sean iguales: un Set de
  // prefijos de 7 letras lo resuelve en O(1) por palabra en vez de comparar
  // cada palabra con cada token del texto.
  var prefijos = new Set();
  toks.forEach(function (t) { if (t.length >= 7) prefijos.add(t.slice(0, 7)); });
  function coincide(kw) {
    if (toks.has(kw)) return true;
    return kw.length >= 7 && prefijos.has(kw.slice(0, 7));
  }
  var n = 0, cuales = [];
  palabras.forEach(function (kw) {
    if (coincide(kw)) { n++; cuales.push(kw); return; }
    var exp = EXPANSION[kw];
    var hit = false;
    if (exp) exp.tok.forEach(function (v) { if (!hit && coincide(v)) hit = true; });
    if (hit) { n++; cuales.push(kw + ' ~'); }
  });
  return { n: n, cuales: cuales };
}
/* Asociación diagnóstico ↔ NOC ↔ NIC por definiciones, no solo por etiquetas.
   La asociación no es solo por la etiqueta: se comparan las definiciones
   (diagnóstico ↔ NOC ↔ NIC) y las características definitorias y factores
   del diagnóstico, para que el NOC y la NIC propuestos tengan sentido con
   ese diagnóstico y con el caso, no solo coincidan en una palabra suelta.
   Todo sale de los libros: si la coincidencia es débil, se dice así y el
   estudiante lo cambia a mano. */
function listasDiagnostico(d) {
  function lista(texto) {
    return tokens(texto).filter(function (t, i, a) { return a.indexOf(t) === i && !STOP.has(t); });
  }
  var caracteristicas = []
    .concat(d.caracteristicas_definitorias || [])
    .concat(d.factores_relacionados || [])
    .concat(d.factores_riesgo || [])
    .concat(d.condiciones_asociadas || [])
    .join(' ');
  return {
    definicion: lista((d.etiqueta || '') + ' ' + (d.definicion || '')),
    caracteristicas: lista(caracteristicas)
  };
}
// Frases de 2 palabras de un texto (para el bonus de frase exacta).
function frasesDeTexto(texto) {
  var toks = tokens(texto), frases = [];
  for (var i = 0; i < toks.length - 1; i++) {
    var f = toks[i] + ' ' + toks[i + 1];
    if (!STOP.has(toks[i]) && !STOP.has(toks[i + 1]) && frases.indexOf(f) === -1) frases.push(f);
  }
  return frases;
}
function sugerirNocNic(pae, limite, palabrasExtra) {
  var diag = porCodigo.nanda[pae.nandaCodigo];
  // En modo automático se usan las palabras del caso; en el editor, las palabras activas (chips + texto libre).
  var caso = (palabrasExtra || palabrasClaveActivas()).filter(function (t, i, a) { return a.indexOf(t) === i && !STOP.has(t); });
  var listas = diag ? listasDiagnostico(diag) : { definicion: [], caracteristicas: [] };
  var frasesDiag = diag
    ? frasesDeTexto((diag.definicion || '') + ' ' + (diag.caracteristicas_definitorias || []).join(' '))
    : [];
  function puntuar(x) {
    var texto = x.etiqueta + ' ' + (x.definicion || '');
    var textoNorm = norm(texto);
    var sDef = solapePalabras(texto, listas.definicion);
    var sCar = solapePalabras(texto, listas.caracteristicas);
    var sCaso = solapePalabras(texto, caso);
    var frases = frasesDiag.filter(function (f) { return textoNorm.indexOf(f) !== -1; });
    // La definición del diagnóstico pesa más que sus características, y estas
    // más que una palabra suelta del caso: así la asociación es conceptual,
    // no solo «coinciden en una palabra».
    var puntos = 3 * sDef.n + 2 * sCar.n + 1 * sCaso.n + 5 * frases.length;
    var cuales = sDef.cuales.concat(sCar.cuales, sCaso.cuales).filter(function (t, i, a) { return a.indexOf(t) === i; });
    return {
      x: x, n: puntos, puntos: puntos, cuales: cuales,
      coincideDiag: sDef.cuales, coincideCaract: sCar.cuales, coincideCaso: sCaso.cuales,
      frases: frases,
      // Débil: solo coincide con palabras del caso, no con la definición
      // ni con las características/factores del diagnóstico.
      debil: diag ? (sDef.n + sCar.n === 0) : true
    };
  }
  function top(lista) {
    return lista.map(puntuar).filter(function (r) { return r.puntos > 0; })
      .sort(function (a, b) {
        if (b.puntos !== a.puntos) return b.puntos - a.puntos;
        return (b.coincideDiag.length + b.coincideCaract.length) - (a.coincideDiag.length + a.coincideCaract.length);
      }).slice(0, limite || 5);
  }
  return { noc: top(NOC), nic: top(NIC) };
}
/* Motivo de la asociación NOC/NIC en palabras sencillas, para la revisión.
   Dice qué definición o qué característica conecta el diagnóstico con el
   NOC/NIC elegido, y avisa cuando la coincidencia es débil. */
function motivoAsociacion(kind, r, diag) {
  if (!r) return '';
  var partes = [];
  var conDiag = r.coincideDiag.concat(r.coincideCaract).filter(function (t, i, a) { return a.indexOf(t) === i; });
  if (r.frases.length) partes.push('la frase «' + r.frases.join('», «') + '» aparece en ambas definiciones');
  if (conDiag.length) partes.push('su definición coincide con el diagnóstico en «' + conDiag.join(', ') + '»');
  if (r.coincideCaso.length) partes.push('coincide con tu caso en «' + r.coincideCaso.join(', ') + '»');
  var base = kind + ' ' + r.x.codigo + ' ' + r.x.etiqueta + ': ';
  if (r.debil) {
    return base + 'coincidencia débil — ' + (partes.length ? partes.join('; ') + '; pero ' : '') +
      'no coincide con la definición ni con las características del diagnóstico. Revísalo y cámbialo si no te cuadra.';
  }
  return base + 'se eligió porque ' + partes.join('; ') + '.';
}
/* Texto corto de la asociación para la lista de sugerencias. */
function textoAsociacion(r) {
  var conDiag = r.coincideDiag.concat(r.coincideCaract).filter(function (t, i, a) { return a.indexOf(t) === i; });
  var partes = [];
  if (conDiag.length) partes.push('con el diagnóstico en: ' + conDiag.join(', '));
  if (r.coincideCaso.length) partes.push('con tu caso en: ' + r.coincideCaso.join(', '));
  if (r.frases.length) partes.push('frase «' + r.frases.join('», «') + '»');
  var txt = partes.length ? partes.join(' · ') : 'sin coincidencias';
  if (r.debil) txt += ' (coincidencia débil: solo con tu caso)';
  return txt;
}
/* Recalcula los motivos de asociación del NOC y la NIC actuales contra el
   diagnóstico actual. Se usa cuando Enrique cambia algo a mano, para que el
   motivo mostrado nunca quede desactualizado. */
function actualizarMotivosAsociacion(pae) {
  var diag = porCodigo.nanda[pae.nandaCodigo];
  var sug = sugerirNocNic(pae, 100);
  function buscar(lista, codigo, kind) {
    if (!codigo) return { motivo: '', debil: false };
    var r = null;
    lista.forEach(function (x) { if (x.x.codigo === codigo) r = x; });
    if (!r) {
      return { motivo: kind + ' ' + codigo + ': no encontré ninguna palabra que lo conecte con el diagnóstico ni con tu caso. Revísalo y cámbialo si no te cuadra.', debil: true };
    }
    return { motivo: motivoAsociacion(kind, r, diag), debil: !!r.debil };
  }
  var mNoc = buscar(sug.noc, pae.nocCodigo, 'NOC');
  pae.motivoNoc = mNoc.motivo; pae.nocDebil = mNoc.debil;
  var mNic = buscar(sug.nic, pae.nicCodigo, 'NIC');
  pae.motivoNic = mNic.motivo; pae.nicDebil = mNic.debil;
}

/* Palabras clave activas ahora mismo (chips marcados + texto libre). */
var palabrasMarcadas = new Set();
function palabrasClaveActivas() {
  var libres = tokens($('inPalabrasLibres').value.replace(/,/g, ' '));
  var lista = [];
  palabrasMarcadas.forEach(function (t) { lista.push(t); });
  libres.forEach(function (t) { if (lista.indexOf(t) === -1 && !STOP.has(t)) lista.push(t); });
  return lista;
}
function textoVaciadoCompleto() {
  return [estado.vaciado.fcb, estado.vaciado.racu, estado.vaciado.rad, estado.vaciado.rds].join('\n');
}

/* ================= Resolución por catálogo =================
   Todo sale únicamente del catálogo verificado 2024-2026 en data/.
   No hay casos precargados ni anulaciones: si un código no está
   en el catálogo, no se ofrece. */
function nandaResuelto(pae, cat) {
  var mapa = (cat || porCodigo).nanda;
  return mapa[pae.nandaCodigo] || null;
}
function nocResuelto(pae, cat) {
  var mapa = (cat || porCodigo).noc;
  return mapa[pae.nocCodigo] || null;
}
function nicResuelto(pae, cat) {
  var mapa = (cat || porCodigo).nic;
  return mapa[pae.nicCodigo] || null;
}
function indicadorResuelto(ind, nocRes) {
  var info = null;
  if (nocRes && nocRes.indicadores) info = nocRes.indicadores.find(function (x) { return x.codigo === ind.codigo; });
  return {
    codigo: ind.codigo,
    etiqueta: (info && info.etiqueta) || '',
    pagina_libro: info ? info.pagina_libro : null
  };
}

/* ================= Navegación =================
   Tres etapas visibles: 1 describir al paciente, 4 revisar y editar los PAE,
   5 revisar y exportar. Los números 4 y 5 se conservan del editor y la
   exportación originales; no hay pasos 2 y 3: el encabezado es opcional y
   colapsado en el paso 1, y el vaciado y el número de PAE se llenan solos
   desde el caso. */
var pasoActual = 1;
function mostrarPaso(n) {
  pasoActual = n;
  [1, 4, 5].forEach(function (i) {
    var sec = $('paso-' + i);
    if (sec) sec.hidden = (i !== n);
  });
  document.querySelectorAll('#navPasos .paso').forEach(function (b) {
    b.classList.toggle('activo', Number(b.dataset.paso) === n);
  });
  if (n === 4) renderEditorPae();
  if (n === 5) renderHojas();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ================= Render: encabezado (opcional, paso 1) ================= */
function renderEncabezado() {
  $('inAlumno').value = estado.alumno;
  $('inSemestre').value = estado.semestre;
  $('inGrupo').value = estado.grupo;
  $('inCaso').value = estado.caso;
  $('inCantidadPae').value = estado.cantidadPae;
}

/* ================= Render: chips y buscador NANDA ================= */
function renderChips() {
  var cont = $('chipsPalabras');
  var palabras = palabrasDelVaciado();
  if (!palabras.length) { cont.innerHTML = '<span class="nota">Primero describe a tu paciente en el paso 1 y pulsa «Armar mis PAE»: las palabras saldrán aquí para marcarlas.</span>'; return; }
  cont.innerHTML = '';
  palabras.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (palabrasMarcadas.has(t) ? ' sel' : '');
    b.textContent = t;
    b.addEventListener('click', function () {
      if (palabrasMarcadas.has(t)) palabrasMarcadas.delete(t); else palabrasMarcadas.add(t);
      renderChips(); renderResultadosNanda();
    });
    cont.appendChild(b);
  });
}
function tarjetaDiagnostico(d, r) {
  var tipo = d.tipo || d.estado_diagnostico || '';
  return '<div class="resultado' + (r && r.puntos >= 20 ? ' top' : '') + '">' +
    '<div><span class="codigo">' + esc(d.codigo) + ' · ' + esc(d.etiqueta) + '</span></div>' +
    '<div class="meta">Dominio ' + d.dominio_num + ' ' + esc(d.dominio) + ' · Clase ' + esc(d.clase_num != null ? d.clase_num : d.clase) + ' ' + esc(d.clase) +
    ' · pág. ' + esc(d.pagina_libro) + (tipo ? ' · ' + esc(tipo) : '') + '</div>' +
    '<div>' + esc(d.definicion || '') + '</div>' +
    (r ? '<div class="puntaje" title="Puntaje de coincidencia"><i style="width:' + Math.min(100, Math.round(r.puntos)) + '%"></i></div>' +
      '<div class="sostiene"><strong>Qué datos lo sostienen:</strong> ' + (r.sostiene.length ? esc(r.sostiene.join(', ')) : 'ninguna de las palabras marcadas') + '</div>' +
      '<div class="falta"><strong>Datos que no explica:</strong> ' + (r.falta.length ? esc(r.falta.join(', ')) : 'ninguno: explica todas las palabras marcadas') + '</div>' : '') +
    '<div style="margin-top:8px"><button type="button" class="btn btn-prim btn-chico" data-elegir-nanda="' + esc(d.codigo) + '">Elegir este diagnóstico</button></div>' +
    '</div>';
}
/* Explica por qué un diagnóstico parecido NO es el elegido: compara el elegido
   con el competidor más cercano (mismo dominio, distinto código). */
function textoParecido(elegido, ranking) {
  var otros = ranking.filter(function (r) { return r.d.codigo !== elegido.codigo; }).slice(0, 3);
  if (!otros.length) return '';
  var lineas = otros.map(function (r) {
    var d = r.d;
    var diferencia;
    if ((d.tipo || '') !== (elegido.tipo || '')) {
      diferencia = 'es de tipo «' + (d.tipo || d.estado_diagnostico || '?') + '» mientras que el elegido es «' + (elegido.tipo || elegido.estado_diagnostico || '?') + '»';
    } else if (d.clase_num !== elegido.clase_num || d.clase !== elegido.clase) {
      diferencia = 'pertenece a otra clase (' + esc(d.clase) + ') dentro del mismo dominio';
    } else {
      diferencia = 'comparte palabras clave, pero explica menos hallazgos (' + r.sostiene.length + ' frente a ' + (ranking.find(function (x) { return x.d.codigo === elegido.codigo; }) || { sostiene: [] }).sostiene.length + ')';
    }
    return '<div class="parecido"><strong>¿Por qué no ' + esc(d.codigo) + ' ' + esc(d.etiqueta) + '?</strong> ' + diferencia + '. Revísalo en el libro, pág. ' + esc(d.pagina_libro) + '.</div>';
  });
  return lineas.join('');
}
function renderResultadosNanda() {
  var palabras = palabrasClaveActivas();
  var cont = $('resultadosNanda');
  var mejor = $('mejorPorPalabra');
  if (!palabras.length) {
    cont.innerHTML = '<div class="aviso amarillo">Marca palabras del vaciado o escribe palabras clave para ver el ranking.</div>';
    mejor.innerHTML = '';
    return;
  }
  var frases = frasesDelVaciado();
  var ranking = rankingNanda(palabras, frases, 20);
  var max = ranking.length ? ranking[0].puntos : 1;
  if (!ranking.length) {
    cont.innerHTML = '<div class="aviso amarillo">Ningún diagnóstico coincide con esas palabras. Prueba con otras palabras del vaciado (p. ej. «renal», «visión», «piel»).</div>';
    mejor.innerHTML = '';
    return;
  }
  cont.innerHTML = '<h4>Ranking: de más a menos hallazgos explicados (' + ranking.length + ' mejores de 277)</h4>' +    ranking.map(function (r) {
      var html = tarjetaDiagnostico(r.d, { puntos: r.puntos / max * 100, sostiene: r.sostiene, falta: r.falta });
      return html;
    }).join('');
  // Mejor diagnóstico para cada palabra por separado.
  mejor.innerHTML = '<h4>Mejor diagnóstico para cada palabra</h4><p class="nota">Útil cuando mezclas varios problemas en una sola búsqueda: cada palabra tiene su propio mejor candidato.</p>' +
    palabras.map(function (kw) {
      var r1 = rankingNanda([kw], [], 5);
      if (!r1.length) return '';
      return '<div class="resultado"><strong>«' + esc(kw) + '» →</strong> ' +
        r1.map(function (r) { return esc(r.d.codigo) + ' ' + esc(r.d.etiqueta) + ' (pág. ' + esc(r.d.pagina_libro) + ')'; }).join(' · ') + '</div>';
    }).join('');
  cont.querySelectorAll('[data-elegir-nanda]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNanda(b.dataset.elegirNanda); });
  });
}
function renderListaNandaDirecta() {
  var q = norm($('inBuscarNanda').value.trim());
  var cont = $('listaNandaDirecta');
  if (!q) { cont.innerHTML = ''; return; }
  var res = NANDA.filter(function (d) {
    return d.codigo.indexOf(q) === 0 || norm(d.etiqueta).indexOf(q) !== -1 || norm(d.definicion || '').indexOf(q) !== -1;
  }).slice(0, 20);
  cont.innerHTML = '<h4>Búsqueda directa (' + res.length + ' resultados)</h4>' +
    (res.length ? res.map(function (d) { return tarjetaDiagnostico(d, null); }).join('') : '<p class="nota">Sin resultados. Revisa el código o la palabra.</p>');
  cont.querySelectorAll('[data-elegir-nanda]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNanda(b.dataset.elegirNanda); });
  });
}
function elegirNanda(codigo) {
  var pae = estado.paes[estado.paeActual];
  var d = porCodigo.nanda[codigo];
  if (!d) return;
  pae.nandaCodigo = codigo;
  pae.problema = d.etiqueta;
  actualizarMotivosAsociacion(pae); // el NOC/NIC que ya tenía se valora contra el nuevo diagnóstico
  guardarPronto(); renderEditorPae(); renderHojas();
  var tarjeta = document.querySelector('#tarjetaNanda');
  if (tarjeta && tarjeta.scrollIntoView) tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ================= Render: editor del PAE ================= */
function renderTabsPae() {
  var cont = $('tabsPae');
  cont.innerHTML = '';
  estado.paes.forEach(function (p, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab' + (i === estado.paeActual ? ' activo' : '') + (paeCompleto(p).faltantes.length ? ' incompleto' : '');
    b.textContent = 'PAE ' + (i + 1);
    b.setAttribute('role', 'tab');
    b.addEventListener('click', function () { estado.paeActual = i; guardarPronto(); renderEditorPae(); });
    cont.appendChild(b);
  });
}
function renderEditorPae() {
  renderTabsPae();
  var pae = estado.paes[estado.paeActual];
  // Resumen de la generación automática: por qué se eligió cada PAE.
  var res = $('resumenAuto');
  if (estado.autoGenerado && estado.paes.some(function (p) { return p.origen === 'auto'; })) {
    res.innerHTML = '<div class="resumen-auto"><h4>Por qué se eligieron estos PAE</h4>' +
      estado.paes.map(function (p, i) {
        var d = nandaResuelto(p);
        var lineas = '<div><strong>PAE ' + (i + 1) + ' — ' + (d ? esc(d.codigo) + ' ' + esc(d.etiqueta) : 'sin diagnóstico') + ':</strong> ' +
          (p.motivo ? esc(p.motivo) : 'elegido a mano') + '</div>';
        if (p.motivoNoc) lineas += '<div class="motivo-asoc' + (p.nocDebil ? ' debil' : '') + '">' + esc(p.motivoNoc) + '</div>';
        if (p.motivoNic) lineas += '<div class="motivo-asoc' + (p.nicDebil ? ' debil' : '') + '">' + esc(p.motivoNic) + '</div>';
        return lineas;
      }).join('') +
      '<p class="nota">Orden: primero los que explican más hallazgos de tu caso; en empate, primero los reales, luego los de riesgo y luego los de promoción o síndrome; sin repetir diagnósticos casi iguales. Revisa cada uno y cambia lo que quieras.</p></div>';
  } else {
    res.innerHTML = '';
  }
  renderChips();
  renderResultadosNanda();
  renderListaNandaDirecta();
  // (b) Diagnóstico elegido
  var d = nandaResuelto(pae);
  $('tarjetaNanda').innerHTML = d
    ? '<div class="tarjeta"><h4>' + esc(d.codigo) + ' · ' + esc(d.etiqueta) + '</h4>' +
      '<p>Dominio ' + d.dominio_num + ' ' + esc(d.dominio) + ' · Clase ' + esc(d.clase_num != null ? d.clase_num : d.clase) + ' ' + esc(d.clase) + ' · pág. ' + esc(d.pagina_libro) + ' · ' + esc(d.tipo || d.estado_diagnostico || '') + '</p>' +
      '<p>' + esc(d.definicion || '') + '</p>' +
      (d.caracteristicas_definitorias && d.caracteristicas_definitorias.length ? '<p><strong>Características definitorias:</strong> ' + esc(d.caracteristicas_definitorias.join('; ')) + '</p>' : '') +
      (d.factores_relacionados && d.factores_relacionados.length ? '<p><strong>Factores relacionados:</strong> ' + esc(d.factores_relacionados.join('; ')) + '</p>' : '') +
      (d.factores_riesgo && d.factores_riesgo.length ? '<p><strong>Factores de riesgo:</strong> ' + esc(d.factores_riesgo.join('; ')) + '</p>' : '') +
      (d.condiciones_asociadas && d.condiciones_asociadas.length ? '<p><strong>Condiciones asociadas:</strong> ' + esc(d.condiciones_asociadas.join('; ')) + '</p>' : '') +
      textoParecido(d, rankingNanda(palabrasClaveActivas(), frasesDelVaciado(), 6)) +
      '</div>'
    : '<div class="sin-elegir">Aún no elegiste diagnóstico. Usa el buscador de arriba: elige el que mejor expliquen tus datos.</div>';
  $('inPESProblema').value = pae.problema;
  $('inPESEtiologia').value = pae.etiologia;
  $('inPESSignos').value = pae.signos;
  $('avisoEtiologia').innerHTML = pae.etiologiaRevisable
    ? '<div class="aviso amarillo"><strong>Revisa la etiología:</strong> es la primera que lista el libro para este diagnóstico, pero ninguna de sus palabras coincidía con tu caso. Cámbiala si no cuadra.</div>'
    : (pae.origen === 'auto' && !pae.signos
      ? '<div class="aviso amarillo"><strong>Escribe los signos y síntomas:</strong> ninguna característica definitoria de este diagnóstico aparecía tal cual en tu caso, así que este campo quedó en blanco para que lo llenes tú. No se inventó nada.</div>'
      : '');
  renderNoc(pae);
  renderNic(pae);
  // (e) Fundamento
  $('inFundamento').value = pae.fundamento;
  $('inFuenteNombre').value = pae.fuenteNombre;
  $('inFuenteEnlace').value = pae.fuenteEnlace;
  $('inSinRespaldo').checked = !!pae.sinRespaldo;
  // (f) Evaluación
  $('inEvalFecha').value = pae.evalFecha;
  $('inEvalHora').value = pae.evalHora;
  renderEvalLk(pae);
  renderAvisos(pae);
  renderHojas();
}
function renderEvalLk(pae) {
  var sel = $('inEvalLk');
  var noc = nocResuelto(pae);
  var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
  sel.innerHTML = '<option value="">— sin registrar —</option>' +
    [1, 2, 3, 4, 5].map(function (v) {
      return '<option value="' + v + '"' + (String(pae.evalLk) === String(v) ? ' selected' : '') + '>' + v + (etiquetas[v - 1] ? ' — ' + esc(etiquetas[v - 1]) : '') + '</option>';
    }).join('');
}
function etiquetasEscala(noc, indice) {
  if (!noc) return ['', '', '', '', ''];
  if (indice === 1 && noc.escala_2_etiquetas) return noc.escala_2_etiquetas;
  return noc.escala_etiquetas || ['', '', '', '', ''];
}
function nombreEscala(noc, indice) {
  if (!noc) return '';
  if (indice === 1 && noc.escala_2) return noc.escala_2;
  return noc.escala || '';
}

/* ---- NOC ---- */
function renderNoc(pae) {
  var sug = sugerirNocNic(pae, 5);
  $('sugerenciasNoc').innerHTML = sug.noc.length
    ? '<div class="aviso verde"><strong>Sugeridos por definición y palabras clave</strong> (coincidencia entre la definición y las características del diagnóstico, tus datos y la etiqueta/definición del resultado). No es una tabla oficial: verifica con el libro NOC y tu docente.<br>' +
      sug.noc.map(function (r) {
        return '<div style="margin-top:6px"><button type="button" class="btn btn-sec btn-chico" data-elegir-noc="' + esc(r.x.codigo) + '">' + esc(r.x.codigo) + ' ' + esc(r.x.etiqueta) + '</button> <span class="nota">' + esc(textoAsociacion(r)) + ' · pág. ' + esc(r.x.pagina_libro) + '</span></div>';
      }).join('') + '</div>'
    : '';
  $('sugerenciasNoc').querySelectorAll('[data-elegir-noc]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNoc(b.dataset.elegirNoc); });
  });
  renderResultadosNoc();
  var noc = nocResuelto(pae);
  if (!noc) {
    $('tarjetaNoc').innerHTML = '<div class="sin-elegir">Aún no elegiste resultado NOC.</div>';
    $('indicadoresNoc').innerHTML = '';
    return;
  }
  var escalas = [nombreEscala(noc, 0)];
  if (noc.escala_2) escalas.push(nombreEscala(noc, 1));
  $('tarjetaNoc').innerHTML = '<div class="tarjeta"><h4>' + esc(noc.codigo) + ' · ' + esc(noc.etiqueta) + '</h4>' +
    '<p>Dominio ' + noc.dominio_num + ' ' + esc(noc.dominio) + ' · Clase ' + esc(noc.clase) + ' ' + esc(noc.clase_nombre || '') + ' · pág. ' + esc(noc.pagina_libro) + '</p>' +
    '<p>' + esc(noc.definicion || '') + '</p>' +
    (escalas.length > 1
      ? '<label>Escala a usar <select id="selEscala">' + escalas.map(function (e, i) {
          return '<option value="' + i + '"' + (pae.escalaElegida === i ? ' selected' : '') + '>' + esc(e) + '</option>';
        }).join('') + '</select></label>'
      : '<p><strong>Escala:</strong> ' + esc(escalas[0]) + '</p>') +
    '<p><strong>Escala Likert 1–5:</strong> ' + etiquetasEscala(noc, pae.escalaElegida).map(function (e, i) { return (i + 1) + ' ' + esc(e); }).join(' · ') + '</p>' +
    '</div>';
  if (pae.motivoNoc) $('tarjetaNoc').innerHTML += '<div class="motivo-asoc' + (pae.nocDebil ? ' debil' : '') + '">' + esc(pae.motivoNoc) + '</div>';
  var selEscala = $('selEscala');
  if (selEscala) selEscala.addEventListener('change', function () {
    pae.escalaElegida = Number(selEscala.value); guardarPronto(); renderEditorPae();
  });
  var ind = $('indicadoresNoc');
  ind.innerHTML = '<h4>Indicadores (marca los que vas a medir)</h4>' +
    noc.indicadores.map(function (i) {
      var sel = pae.indicadores.find(function (x) { return x.codigo === i.codigo; });
      var resInd = indicadorResuelto(sel || i, noc);
      var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
      return '<div class="indicador"><label class="check"><input type="checkbox" data-ind="' + esc(i.codigo) + '"' + (sel ? ' checked' : '') + '> <strong>' + esc(i.codigo) + ' ' + esc(resInd.etiqueta) + '</strong> · pág. ' + esc(resInd.pagina_libro) + '</label>' +
        (sel ? '<div class="grid3">' +
          '<label>Inicial (1–5)<select data-ind-inicial="' + esc(i.codigo) + '">' + [1, 2, 3, 4, 5].map(function (v) {
            return '<option value="' + v + '"' + (sel.inicial === v ? ' selected' : '') + '>' + v + ' — ' + esc(etiquetas[v - 1] || '') + '</option>';
          }).join('') + '</select></label>' +
          '<label>Meta (1–5)<select data-ind-meta="' + esc(i.codigo) + '">' + [1, 2, 3, 4, 5].map(function (v) {
            return '<option value="' + v + '"' + (sel.meta === v ? ' selected' : '') + '>' + v + ' — ' + esc(etiquetas[v - 1] || '') + '</option>';
          }).join('') + '</select></label>' +
          '</div>' : '') +
        '</div>';
    }).join('');
  ind.querySelectorAll('[data-ind]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      if (cb.checked) pae.indicadores.push({ codigo: cb.dataset.ind, inicial: 1, meta: 3 });
      else pae.indicadores = pae.indicadores.filter(function (x) { return x.codigo !== cb.dataset.ind; });
      guardarPronto(); renderEditorPae();
    });
  });
  ind.querySelectorAll('[data-ind-inicial]').forEach(function (s) {
    s.addEventListener('change', function () {
      var it = pae.indicadores.find(function (x) { return x.codigo === s.dataset.indInicial; });
      if (it) it.inicial = Number(s.value);
      guardarPronto(); renderHojas();
    });
  });
  ind.querySelectorAll('[data-ind-meta]').forEach(function (s) {
    s.addEventListener('change', function () {
      var it = pae.indicadores.find(function (x) { return x.codigo === s.dataset.indMeta; });
      if (it) it.meta = Number(s.value);
      guardarPronto(); renderHojas();
    });
  });
}
function renderResultadosNoc() {
  var q = norm($('inBuscarNoc').value.trim());
  var cont = $('resultadosNoc');
  if (!q) { cont.innerHTML = ''; return; }
  var res = NOC.filter(function (x) {
    return x.codigo.indexOf(q) === 0 || norm(x.etiqueta).indexOf(q) !== -1;
  }).slice(0, 12);
  cont.innerHTML = res.map(function (x) {
    return '<div class="resultado"><span class="codigo">' + esc(x.codigo) + ' · ' + esc(x.etiqueta) + '</span> <span class="meta">Dom. ' + x.dominio_num + ' · Clase ' + esc(x.clase) + ' · pág. ' + esc(x.pagina_libro) + ' · ' + esc(x.escala || '') + '</span> ' +
      '<button type="button" class="btn btn-prim btn-chico" data-elegir-noc="' + esc(x.codigo) + '">Elegir</button></div>';
  }).join('') || '<p class="nota">Sin resultados.</p>';
  cont.querySelectorAll('[data-elegir-noc]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNoc(b.dataset.elegirNoc); });
  });
}
function elegirNoc(codigo) {
  var pae = estado.paes[estado.paeActual];
  pae.nocCodigo = codigo; pae.escalaElegida = 0; pae.indicadores = [];
  actualizarMotivosAsociacion(pae);
  guardarPronto(); renderEditorPae(); renderHojas();
}

/* ---- NIC ---- */
function renderNic(pae) {
  var sug = sugerirNocNic(pae, 5);
  $('sugerenciasNic').innerHTML = sug.nic.length
    ? '<div class="aviso verde"><strong>Sugeridas por definición y palabras clave</strong> (coincidencia entre la definición y las características del diagnóstico, tus datos y la etiqueta/definición de la intervención). No es una tabla oficial: verifica con el libro NIC y tu docente.<br>' +
      sug.nic.map(function (r) {
        return '<div style="margin-top:6px"><button type="button" class="btn btn-sec btn-chico" data-elegir-nic="' + esc(r.x.codigo) + '">' + esc(r.x.codigo) + ' ' + esc(r.x.etiqueta) + '</button> <span class="nota">' + esc(textoAsociacion(r)) + ' · pág. ' + esc(r.x.pagina_libro) + '</span></div>';
      }).join('') + '</div>'
    : '';
  $('sugerenciasNic').querySelectorAll('[data-elegir-nic]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNic(b.dataset.elegirNic); });
  });
  renderResultadosNic();
  var nic = nicResuelto(pae);
  if (!nic) {
    $('tarjetaNic').innerHTML = '<div class="sin-elegir">Aún no elegiste intervención NIC.</div>';
    $('actividadesNic').innerHTML = '';
    return;
  }
  $('tarjetaNic').innerHTML = '<div class="tarjeta"><h4>' + esc(nic.codigo) + ' · ' + esc(nic.etiqueta) + '</h4>' +
    '<p>Dominio ' + nic.dominio_num + ' ' + esc(nic.dominio) + ' · Clase ' + esc(nic.clase) + ' ' + esc(nic.clase_nombre || '') + ' · pág. ' + esc(nic.pagina_libro) + '</p>' +
    '<p>' + esc(nic.definicion || '') + '</p></div>';
  if (pae.motivoNic) $('tarjetaNic').innerHTML += '<div class="motivo-asoc' + (pae.nicDebil ? ' debil' : '') + '">' + esc(pae.motivoNic) + '</div>';
  var cont = $('actividadesNic');
  var marcadas = new Set(pae.actividades.map(function (a) { return a.texto; }));
  cont.innerHTML = '<h4>Actividades (marca las que vas a hacer y asígnales su sistema Orem)</h4>' +
    nic.actividades.map(function (a, i) {
      var sel = pae.actividades.find(function (x) { return x.texto === a; });
      return '<div class="actividad"><input type="checkbox" data-act="' + i + '"' + (sel ? ' checked' : '') + ' aria-label="Incluir actividad">' +
        '<span class="texto">' + esc(a) + '</span>' +
        (sel ? '<select data-act-orem="' + i + '" aria-label="Sistema Orem">' +
          '<option value="">— sistema Orem —</option>' +
          '<option value="total"' + (sel.orem === 'total' ? ' selected' : '') + '>Totalmente compensador</option>' +
          '<option value="parcial"' + (sel.orem === 'parcial' ? ' selected' : '') + '>Parcialmente compensador</option>' +
          '<option value="apoyo"' + (sel.orem === 'apoyo' ? ' selected' : '') + '>Apoyo educativo</option>' +
          '</select>' : '<span class="del-catalogo">NIC ' + esc(nic.codigo) + '</span>') +
        '</div>';
    }).join('') +
    (pae.actividades.filter(function (a) { return nic.actividades.indexOf(a.texto) === -1; }).length
      ? '<h4>Actividades fuera de la lista del libro (revísalas)</h4>' +
        pae.actividades.filter(function (a) { return nic.actividades.indexOf(a.texto) === -1; }).map(function (a, i) {
          return '<div class="actividad"><span class="texto">' + esc(a.texto) + '</span>' +
            '<select data-act-extra-orem="' + i + '" aria-label="Sistema Orem">' +
            '<option value="">— sistema Orem —</option>' +
            '<option value="total"' + (a.orem === 'total' ? ' selected' : '') + '>Totalmente compensador</option>' +
            '<option value="parcial"' + (a.orem === 'parcial' ? ' selected' : '') + '>Parcialmente compensador</option>' +
            '<option value="apoyo"' + (a.orem === 'apoyo' ? ' selected' : '') + '>Apoyo educativo</option>' +
            '</select>' +
            '<button type="button" class="btn btn-sec btn-chico" data-quitar-act-extra="' + i + '">Quitar</button></div>';
        }).join('') : '');
  cont.querySelectorAll('[data-act]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      var texto = nic.actividades[Number(cb.dataset.act)];
      if (cb.checked) pae.actividades.push({ texto: texto, orem: '' });
      else pae.actividades = pae.actividades.filter(function (x) { return x.texto !== texto; });
      guardarPronto(); renderEditorPae();
    });
  });
  cont.querySelectorAll('[data-act-orem]').forEach(function (s) {
    s.addEventListener('change', function () {
      var texto = nic.actividades[Number(s.dataset.actOrem)];
      var it = pae.actividades.find(function (x) { return x.texto === texto; });
      if (it) it.orem = s.value;
      guardarPronto(); renderHojas(); renderAvisos(pae);
    });
  });
  var extras = pae.actividades.filter(function (a) { return nic.actividades.indexOf(a.texto) === -1; });
  cont.querySelectorAll('[data-act-extra-orem]').forEach(function (s) {
    s.addEventListener('change', function () {
      extras[Number(s.dataset.actExtraOrem)].orem = s.value;
      guardarPronto(); renderHojas();
    });
  });
  cont.querySelectorAll('[data-quitar-act-extra]').forEach(function (b) {
    b.addEventListener('click', function () {
      var quitada = extras[Number(b.dataset.quitarActExtra)];
      pae.actividades = pae.actividades.filter(function (x) { return x !== quitada; });
      guardarPronto(); renderEditorPae();
    });
  });
}
function renderResultadosNic() {
  var q = norm($('inBuscarNic').value.trim());
  var cont = $('resultadosNic');
  if (!q) { cont.innerHTML = ''; return; }
  var res = NIC.filter(function (x) {
    return x.codigo.indexOf(q) === 0 || norm(x.etiqueta).indexOf(q) !== -1;
  }).slice(0, 12);
  cont.innerHTML = res.map(function (x) {
    return '<div class="resultado"><span class="codigo">' + esc(x.codigo) + ' · ' + esc(x.etiqueta) + '</span> <span class="meta">Dom. ' + x.dominio_num + ' · Clase ' + esc(x.clase) + ' · pág. ' + esc(x.pagina_libro) + '</span> ' +
      '<button type="button" class="btn btn-prim btn-chico" data-elegir-nic="' + esc(x.codigo) + '">Elegir</button></div>';
  }).join('') || '<p class="nota">Sin resultados.</p>';
  cont.querySelectorAll('[data-elegir-nic]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNic(b.dataset.elegirNic); });
  });
}
function elegirNic(codigo) {
  var pae = estado.paes[estado.paeActual];
  pae.nicCodigo = codigo; pae.actividades = [];
  actualizarMotivosAsociacion(pae);
  guardarPronto(); renderEditorPae(); renderHojas();
}

/* ---- Coherencia y lista de verificación ---- */
function paeCompleto(pae) {
  var faltantes = [];
  if (!pae.nandaCodigo) faltantes.push('diagnóstico NANDA');
  if (!pae.problema || !pae.etiologia) faltantes.push('frase PES completa (problema + etiología)');
  if (porCodigo.nanda[pae.nandaCodigo] && (porCodigo.nanda[pae.nandaCodigo].tipo || '').indexOf('riesgo') === -1 && !pae.signos) faltantes.push('signos y síntomas (diagnóstico real)');
  if (!pae.nocCodigo) faltantes.push('resultado NOC');
  if (!pae.indicadores.length) faltantes.push('al menos un indicador con Likert inicial y meta');
  if (!pae.nicCodigo) faltantes.push('intervención NIC');
  if (!pae.actividades.length) faltantes.push('al menos una actividad');
  if (pae.actividades.some(function (a) { return !a.orem; })) faltantes.push('sistema Orem en todas las actividades');
  if (!pae.fundamento) faltantes.push('fundamento');
  if (!pae.fuenteNombre && !pae.sinRespaldo) faltantes.push('fuente oficial del fundamento (o marcar «sin respaldo»)');
  if (!pae.evalFecha || !pae.evalLk) faltantes.push('evaluación (fecha y E LK)');
  return { faltantes: faltantes };
}
function renderAvisos(pae) {
  var avisos = [];
  var palabras = palabrasClaveActivas();
  var d = porCodigo.nanda[pae.nandaCodigo];
  if (d && palabras.length) {
    var p = puntuarNanda(d, palabras, []);
    if (p.sostiene.length === 0) {
      avisos.push('<div class="aviso rojo"><strong>Este diagnóstico no tiene ningún dato del vaciado que lo sostenga.</strong> Ninguna de las palabras marcadas aparece en su etiqueta, definición, características, factores o condiciones asociadas. Revísalo con el libro o elige otro diagnóstico.</div>');
    }
  }
  if (d && pae.nocCodigo) {
    var noc = porCodigo.noc[pae.nocCodigo];
    var base = tokens(d.etiqueta + ' ' + (d.definicion || '')).concat(palabras);
    var s = solapePalabras(noc.etiqueta + ' ' + (noc.definicion || ''), base.filter(function (t, i, a) { return a.indexOf(t) === i; }));
    if (s.n === 0) avisos.push('<div class="aviso amarillo"><strong>El resultado NOC elegido no comparte palabras clave con el diagnóstico ni con los datos.</strong> Puede ser válido, pero verifícalo con el libro NOC y tu docente.</div>');
  }
  if (d && pae.nicCodigo) {
    var nic = porCodigo.nic[pae.nicCodigo];
    var base2 = tokens(d.etiqueta + ' ' + (d.definicion || '')).concat(palabras);
    var s2 = solapePalabras(nic.etiqueta + ' ' + (nic.definicion || ''), base2.filter(function (t, i, a) { return a.indexOf(t) === i; }));
    if (s2.n === 0) avisos.push('<div class="aviso amarillo"><strong>La intervención NIC elegida no comparte palabras clave con el diagnóstico ni con los datos.</strong> Puede ser válida, pero verifícala con el libro NIC y tu docente.</div>');
  }
  if (pae.fundamento && !pae.fuenteNombre && !pae.sinRespaldo) {
    avisos.push('<div class="aviso amarillo"><strong>El fundamento no tiene fuente oficial citada.</strong> Escribe la fuente o marca «sin respaldo oficial verificado».</div>');
  }
  if (pae.indicadores.some(function (i) { return i.meta < i.inicial; })) {
    avisos.push('<div class="aviso amarillo"><strong>Hay un indicador con meta menor que el valor inicial.</strong> Revisa los valores Likert.</div>');
  }
  var comp = paeCompleto(pae);
  $('avisosPae').innerHTML = avisos.join('') ||
    (comp.faltantes.length ? '' : '<div class="aviso verde"><strong>PAE completo.</strong> Tiene diagnóstico, NOC con indicador y Likert, NIC con actividades por Orem, fundamento con fuente y evaluación.</div>');
  $('checkPae').innerHTML =
    ['diagnóstico NANDA', 'frase PES completa (problema + etiología)', 'signos y síntomas (diagnóstico real)', 'resultado NOC', 'al menos un indicador con Likert inicial y meta', 'intervención NIC', 'al menos una actividad', 'sistema Orem en todas las actividades', 'fundamento', 'fuente oficial del fundamento (o marcar «sin respaldo»)', 'evaluación (fecha y E LK)']
      .map(function (item) {
        var ok = comp.faltantes.indexOf(item) === -1;
        return '<li class="' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓ ' : '✗ ') + esc(item) + '</li>';
      }).join('');
}

/* ================= Vista previa: hojas UAA ================= */
function encabezadoHtml() {
  return '<div class="encabezado">Universidad Autónoma de Aguascalientes<br>Centro de Ciencias de la Salud<br>Departamento de Enfermería</div>';
}
function alumnoHtml() {
  return '<div class="alumno-linea">ALUMNO: <strong>' + esc(estado.alumno || '________________________') + '</strong> &nbsp;&nbsp; SEMESTRE: <strong>' + esc(estado.semestre || '______') + '</strong> &nbsp;&nbsp; GRUPO: <strong>' + esc(estado.grupo || '______') + '</strong></div>';
}
function lineasALista(texto) {
  var lineas = (texto || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  if (!lineas.length) return '<span class="vacio">—</span>';
  return '<ul>' + lineas.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
}
function frasePES(pae) {
  var d = nandaResuelto(pae);
  var esRiesgo = d && ((d.tipo || '').indexOf('riesgo') !== -1);
  var frase = (pae.problema || '—') + ' relacionado con ' + (pae.etiologia || '—');
  if (!esRiesgo && pae.signos) frase += ', como lo demuestra ' + pae.signos;
  return frase;
}
/* Variante de frasePES que recibe el mapa de catálogos (para construirDocumentoWord). */
function frasePESCon(pae, cat) {
  var d = nandaResuelto(pae, cat);
  var esRiesgo = d && ((d.tipo || '').indexOf('riesgo') !== -1);
  var frase = (pae.problema || '—') + ' relacionado con ' + (pae.etiologia || '—');
  if (!esRiesgo && pae.signos) frase += ', como lo demuestra ' + pae.signos;
  return frase;
}
function renderHojas() {
  // --- Hoja de Vaciado de Datos ---
  var filas = estado.filasPES.map(function (f) {
    return '<tr><td>' + esc(f.problema || '') + '</td><td>' + esc(f.etiologia || '') + '</td><td>' + esc(f.signos || '') + '</td></tr>';
  }).join('');
  $('hojaVaciado').innerHTML = '<div class="hoja">' + encabezadoHtml() +
    '<h2>Hoja de Vaciado de Datos</h2>' + alumnoHtml() +
    '<table><tr><th style="width:46%">Datos significativos (FCB / RACU / RAD / RDS)</th><th style="width:18%">Problema (P)<br>(etiqueta diagnóstica)</th><th style="width:18%">Etiología (E)<br>(F. relacionados, F. riesgo, condiciones asociadas, población en riesgo)</th><th style="width:18%">Signos y síntomas (S)<br>(características definitorias)</th></tr>' +
    '<tr><td><strong>FCB</strong>' + lineasALista(estado.vaciado.fcb) + '<strong>RACU</strong>' + lineasALista(estado.vaciado.racu) + '<strong>RAD</strong>' + lineasALista(estado.vaciado.rad) + '<strong>RDS</strong>' + lineasALista(estado.vaciado.rds) + '</td>' +
    '<td colspan="3" style="padding:0;border:none"><table style="margin:0;width:100%">' + (filas || '<tr><td colspan="3"><span class="vacio">Sin filas P / E / S todavía</span></td></tr>') + '</table></td></tr></table>' +
    '</div>';
  // --- Hojas de Planeación (una por PAE) ---
  $('hojasPlaneacion').innerHTML = estado.paes.map(function (pae, i) {
    var d = nandaResuelto(pae);
    var noc = nocResuelto(pae);
    var nic = nicResuelto(pae);
    var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
    var porOrem = { total: [], parcial: [], apoyo: [] };
    pae.actividades.forEach(function (a) { if (porOrem[a.orem]) porOrem[a.orem].push(a.texto); });
    var indHtml = pae.indicadores.map(function (ind) {
      var info = noc ? indicadorResuelto(ind, noc) : null;
      return '<div><strong>' + esc(ind.codigo) + ' ' + esc(info ? info.etiqueta : '') + '</strong> · pág. ' + esc(info ? info.pagina_libro : '—') +
        ' · Inicial: ' + ind.inicial + ' · Meta: ' + ind.meta + '</div>';
    }).join('') || '<span class="vacio">—</span>';
    return '<div class="hoja">' + encabezadoHtml() +
      '<h2>Hoja de Planeación — PAE ' + (i + 1) + ' de ' + estado.paes.length + '</h2>' + alumnoHtml() +
        '<table>' +
      '<tr><th colspan="2" class="sec-titulo">1. Diagnóstico de enfermería</th></tr>' +
      '<tr><td colspan="2">' + esc(frasePES(pae)) + '<br>' +
        (d ? 'Dominio: ' + d.dominio_num + ', Clase: ' + esc(d.clase_num != null ? d.clase_num : d.clase) + ', Código: ' + esc(d.codigo) + ', Página: ' + esc(d.pagina_libro) : '<span class="vacio">Sin diagnóstico elegido</span>') + '</td></tr>' +
      '<tr><th>2. Resultado(s)</th><th>3. Indicador(es)</th></tr>' +
      '<tr><td>' + (noc ? esc(noc.etiqueta) + '<br>Código: ' + esc(noc.codigo) + ', Página: ' + esc(noc.pagina_libro) : '<span class="vacio">—</span>') + '</td><td>' + indHtml + '</td></tr>' +
      '<tr><th colspan="2" class="sec-titulo">4. Escala de Likert</th></tr>' +
      '<tr><td colspan="2">' + (noc ? '<table class="likert"><tr>' + [1, 2, 3, 4, 5].map(function (v) { return '<th>' + v + '</th>'; }).join('') + '</tr><tr>' + etiquetas.map(function (e) { return '<td>' + esc(e) + '</td>'; }).join('') + '</tr></table><p class="nota">Escala: ' + esc(nombreEscala(noc, pae.escalaElegida)) + '</p>' : '<span class="vacio">—</span>') + '</td></tr>' +
      '<tr><th>5. Intervención</th><th>6. Fundamento</th></tr>' +
      '<tr><td>' + (nic ? esc(nic.etiqueta) + '<br>Código: ' + esc(nic.codigo) + ', Página: ' + esc(nic.pagina_libro) : '<span class="vacio">—</span>') + '</td>' +
      '<td>' + (pae.fundamento ? esc(pae.fundamento) + '<br>' : '<span class="vacio">—</span>') +
        (pae.sinRespaldo ? '<span class="sin-respaldo">Sin respaldo oficial verificado.</span>' :
          (pae.fuenteNombre ? '<strong>Fuente:</strong> ' + esc(pae.fuenteNombre) + (pae.fuenteEnlace ? ' (<a href="' + esc(pae.fuenteEnlace) + '">' + esc(pae.fuenteEnlace) + '</a>)' : '') : '')) + '</td></tr>' +
      '<tr><th colspan="2" class="sec-titulo">7. Actividades</th></tr>' +
      '<tr><td><strong>Sistema totalmente compensador</strong>' + (porOrem.total.length ? '<ul>' + porOrem.total.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<br><span class="vacio">—</span>') + '</td>' +
      '<td><strong>Sistema parcialmente compensador</strong>' + (porOrem.parcial.length ? '<ul>' + porOrem.parcial.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<br><span class="vacio">—</span>') +
      '<br><strong>Sistema apoyo educativo</strong>' + (porOrem.apoyo.length ? '<ul>' + porOrem.apoyo.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<br><span class="vacio">—</span>') + '</td></tr>' +
      '<tr><th colspan="2" class="sec-titulo">8. Evaluación</th></tr>' +
      '<tr><td colspan="2">Fecha / hora: ' + esc(pae.evalFecha || '—') + ' ' + esc(pae.evalHora || '') + ' &nbsp;&nbsp; E LK: ' + esc(pae.evalLk || '—') + '</td></tr>' +
      '</table>' +
      '<p class="nota-hoja">Nota: En los apartados diagnóstico de enfermería, resultado(s), indicador(es) e intervención(es) deberá anotarse la página y código respectivo</p>' +
      '</div>';
  }).join('');
}

/* ================= Texto plano (copiar) ================= */
function paeATexto(pae, i) {
  var d = nandaResuelto(pae);
  var noc = nocResuelto(pae);
  var nic = nicResuelto(pae);
  var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
  var porOrem = { total: [], parcial: [], apoyo: [] };
  pae.actividades.forEach(function (a) { if (porOrem[a.orem]) porOrem[a.orem].push(a.texto); });
  var L = [];
  L.push('PAE ' + (i + 1) + ' — ' + (d ? d.etiqueta + ' (' + d.codigo + ', pág. ' + d.pagina_libro + ')' : 'sin diagnóstico'));
  L.push('1. Diagnóstico: ' + frasePES(pae));
  if (d) L.push('   Dominio ' + d.dominio_num + ', Clase ' + (d.clase_num != null ? d.clase_num : d.clase) + ', Código ' + d.codigo + ', Página ' + d.pagina_libro);
  if (noc) {
    L.push('2. Resultado: ' + noc.etiqueta + ' (Código ' + noc.codigo + ', pág. ' + noc.pagina_libro + ')');
    L.push('   Escala: ' + nombreEscala(noc, pae.escalaElegida) + ' — ' + etiquetas.map(function (e, j) { return (j + 1) + ' ' + e; }).join(' · '));
    pae.indicadores.forEach(function (ind) {
      var info = indicadorResuelto(ind, noc);
      L.push('3. Indicador: ' + ind.codigo + ' ' + (info ? info.etiqueta : '') + ' (pág. ' + (info ? info.pagina_libro : '—') + ') — Inicial ' + ind.inicial + ', Meta ' + ind.meta);
    });
  }
  if (nic) L.push('5. Intervención: ' + nic.etiqueta + ' (Código ' + nic.codigo + ', pág. ' + nic.pagina_libro + ')');
  L.push('6. Fundamento: ' + (pae.fundamento || '—'));
  L.push('   Fuente: ' + (pae.sinRespaldo ? 'Sin respaldo oficial verificado.' : (pae.fuenteNombre || '—') + (pae.fuenteEnlace ? ' ' + pae.fuenteEnlace : '')));
  ['total', 'parcial', 'apoyo'].forEach(function (k) {
    var nombre = { total: 'Totalmente compensador', parcial: 'Parcialmente compensador', apoyo: 'Apoyo educativo' }[k];
    L.push('7. Actividades — ' + nombre + ':');
    (porOrem[k].length ? porOrem[k] : ['—']).forEach(function (t) { L.push('   • ' + t); });
  });
  L.push('8. Evaluación: ' + (pae.evalFecha || '—') + ' ' + (pae.evalHora || '') + ' — E LK: ' + (pae.evalLk || '—'));
  return L.join('\n');
}
function todoATexto() {
  var L = ['UNIVERSIDAD AUTÓNOMA DE AGUASCALIENTES', 'CENTRO DE CIENCIAS DE LA SALUD', 'DEPARTAMENTO DE ENFERMERÍA', '',
    'ALUMNO: ' + (estado.alumno || '') + '   SEMESTRE: ' + (estado.semestre || '') + '   GRUPO: ' + (estado.grupo || ''), '',
    'HOJA DE VACIADO DE DATOS', 'FCB: ' + (estado.vaciado.fcb || '').replace(/\n/g, ' | '), 'RACU: ' + (estado.vaciado.racu || '').replace(/\n/g, ' | '),
    'RAD: ' + (estado.vaciado.rad || '').replace(/\n/g, ' | '), 'RDS: ' + (estado.vaciado.rds || '').replace(/\n/g, ' | '), ''];
  estado.filasPES.forEach(function (f) { L.push('P: ' + f.problema + ' | E: ' + f.etiologia + ' | S: ' + f.signos); });
  L.push('', 'HOJA(S) DE PLANEACIÓN', '');
  estado.paes.forEach(function (p, i) { L.push(paeATexto(p, i), ''); });
  L.push('NOTA: En los apartados diagnóstico de enfermería, resultado(s), indicador(es) e intervención(es) deberá anotarse la página y código respectivo');
  return L.join('\n');
}

/* ================= Exportar a Word (.docx) ================= */
var docxCargado = false, docxCargando = null;
function cargarDocx() {
  if (docxCargado) return Promise.resolve();
  if (docxCargando) return docxCargando;
  docxCargando = new Promise(function (res, rej) {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/docx@8/build/index.umd.js';
    s.onload = function () { docxCargado = true; res(); };
    s.onerror = function () { rej(new Error('No se pudo cargar la librería docx desde el CDN. Revisa tu conexión e inténtalo de nuevo, o usa «Imprimir / guardar como PDF».')); };
    document.head.appendChild(s);
  });
  return docxCargando;
}
function P(D, texto, opts) {
  opts = opts || {};
  var run = new D.TextRun({ text: texto || '', bold: !!opts.bold, italics: !!opts.italics, size: opts.size || 22 });
  return new D.Paragraph({ children: [run], alignment: opts.alinear || D.AlignmentType.LEFT, spacing: { after: 60 } });
}
function celda(D, texto, opts) {
  opts = opts || {};
  var runs = String(texto == null ? '' : texto).split('\n').map(function (t, i) {
    return new D.TextRun({ text: t, bold: !!opts.bold, size: 20, break: i > 0 ? 1 : 0 });
  });
  return new D.TableCell({ children: [new D.Paragraph({ children: runs })], width: opts.ancho ? { size: opts.ancho, type: D.WidthType.PERCENTAGE } : undefined });
}
function tabla(D, filas) {
  return new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: filas.map(function (f) {
    return new D.TableRow({ children: f });
  }) });
}
/* Construye el documento Word completo a partir del estado y los catálogos.
   Es una función pura respecto al DOM (recibe la librería docx como D),
   así se puede probar fuera del navegador. */
function construirDocumentoWord(est, cat, D) {
  var hijos = [];
    hijos.push(P(D, 'UNIVERSIDAD AUTÓNOMA DE AGUASCALIENTES', { bold: true, alinear: D.AlignmentType.CENTER }));
    hijos.push(P(D, 'CENTRO DE CIENCIAS DE LA SALUD', { bold: true, alinear: D.AlignmentType.CENTER }));
    hijos.push(P(D, 'DEPARTAMENTO DE ENFERMERÍA', { bold: true, alinear: D.AlignmentType.CENTER }));
    hijos.push(P(D, 'HOJA DE VACIADO DE DATOS', { bold: true, alinear: D.AlignmentType.CENTER, size: 26 }));
    hijos.push(P(D, 'ALUMNO: ' + (est.alumno || '') + '    SEMESTRE: ' + (est.semestre || '') + '    GRUPO: ' + (est.grupo || '')));
    var datos = ['FCB:\n' + (est.vaciado.fcb || ''), 'RACU:\n' + (est.vaciado.racu || ''), 'RAD:\n' + (est.vaciado.rad || ''), 'RDS:\n' + (est.vaciado.rds || '')].join('\n');
    var filasVaciado = [ [celda(D, 'DATOS SIGNIFICATIVOS (FCB / RACU / RAD / RDS)', { bold: true }), celda(D, 'PROBLEMA (P)\n(ETIQUETA DIAGNÓSTICA)', { bold: true }), celda(D, 'ETIOLOGÍA (E)\n(F. RELACIONADOS, F. RIESGO, CONDICIONES ASOCIADAS, POBLACIÓN EN RIESGO)', { bold: true }), celda(D, 'SIGNOS Y SÍNTOMAS (S)\n(CARACTERÍSTICAS DEFINITORIAS)', { bold: true })] ];
    est.filasPES.forEach(function (f, i) {
      filasVaciado.push([celda(D, i === 0 ? datos : ''), celda(D, f.problema), celda(D, f.etiologia), celda(D, f.signos)]);
    });
    if (!est.filasPES.length) filasVaciado.push([celda(D, datos), celda(D, ''), celda(D, ''), celda(D, '')]);
    hijos.push(tabla(D, filasVaciado));
    est.paes.forEach(function (pae, i) {
      var d = nandaResuelto(pae, cat);
      var noc = nocResuelto(pae, cat);
      var nic = nicResuelto(pae, cat);
      var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
      var porOrem = { total: [], parcial: [], apoyo: [] };
      pae.actividades.forEach(function (a) { if (porOrem[a.orem]) porOrem[a.orem].push(a.texto); });
      hijos.push(new D.Paragraph({ children: [new D.TextRun({ text: '', break: 1 })] }));
      hijos.push(P(D, 'HOJA DE PLANEACIÓN — PAE ' + (i + 1) + ' de ' + est.paes.length, { bold: true, alinear: D.AlignmentType.CENTER, size: 26 }));
      hijos.push(P(D, 'ALUMNO: ' + (est.alumno || '') + '    SEMESTRE: ' + (est.semestre || '') + '    GRUPO: ' + (est.grupo || '')));
      hijos.push(P(D, '1. DIAGNÓSTICO DE ENFERMERÍA', { bold: true }));
      hijos.push(P(D, frasePESCon(pae, cat)));
      if (d) hijos.push(P(D, 'Dominio: ' + d.dominio_num + ', Clase: ' + (d.clase_num != null ? d.clase_num : d.clase) + ', Código: ' + d.codigo + ', Página: ' + d.pagina_libro));
      var indTexto = pae.indicadores.map(function (ind) {
        var info = noc ? indicadorResuelto(ind, noc) : null;
        return ind.codigo + ' ' + (info ? info.etiqueta : '') + ' (pág. ' + (info ? info.pagina_libro : '—') + ') — Inicial ' + ind.inicial + ', Meta ' + ind.meta;
      }).join('\n');
      hijos.push(tabla(D, [
        [celda(D, '2. RESULTADO(S)', { bold: true }), celda(D, '3. INDICADOR(ES)', { bold: true })],
        [celda(D, noc ? noc.etiqueta + '\nCódigo: ' + noc.codigo + ', Página: ' + noc.pagina_libro : ''), celda(D, indTexto)]
      ]));
      hijos.push(P(D, '4. ESCALA DE LIKERT — ' + (noc ? nombreEscala(noc, pae.escalaElegida) : ''), { bold: true }));
      if (noc) hijos.push(tabla(D, [[celda(D, '1', { bold: true }), celda(D, '2', { bold: true }), celda(D, '3', { bold: true }), celda(D, '4', { bold: true }), celda(D, '5', { bold: true })], etiquetas.map(function (e) { return celda(D, e); })]));
      hijos.push(tabla(D, [
        [celda(D, '5. INTERVENCIÓN', { bold: true }), celda(D, '6. FUNDAMENTO', { bold: true })],
        [celda(D, nic ? nic.etiqueta + '\nCódigo: ' + nic.codigo + ', Página: ' + nic.pagina_libro : ''),
         celda(D, (pae.fundamento || '') + '\n' + (pae.sinRespaldo ? 'Sin respaldo oficial verificado.' : (pae.fuenteNombre ? 'Fuente: ' + pae.fuenteNombre + (pae.fuenteEnlace ? ' ' + pae.fuenteEnlace : '') : '')))]
      ]));
      hijos.push(P(D, '7. ACTIVIDADES', { bold: true }));
      hijos.push(tabla(D, [
        [celda(D, 'SISTEMA TOTALMENTE COMPENSADOR', { bold: true }), celda(D, 'SISTEMA PARCIALMENTE COMPENSADOR', { bold: true }), celda(D, 'SISTEMA APOYO EDUCATIVO', { bold: true })],
        [celda(D, porOrem.total.map(function (t) { return '• ' + t; }).join('\n')), celda(D, porOrem.parcial.map(function (t) { return '• ' + t; }).join('\n')), celda(D, porOrem.apoyo.map(function (t) { return '• ' + t; }).join('\n'))]
      ]));
      hijos.push(P(D, '8. EVALUACIÓN', { bold: true }));
      hijos.push(P(D, 'Fecha / hora: ' + (pae.evalFecha || '') + ' ' + (pae.evalHora || '') + '    E LK: ' + (pae.evalLk || '')));
      hijos.push(P(D, 'NOTA: En los apartados diagnóstico de enfermería, resultado(s), indicador(es) e intervención(es) deberá anotarse la página y código respectivo', { bold: true }));
    });
  return new D.Document({ sections: [{ children: hijos }] });
}

function exportarWord() {
  var estadoEl = $('estadoExportar');
  estadoEl.textContent = 'Preparando el documento Word…';
  cargarDocx().then(function () {
    return docx.Packer.toBlob(construirDocumentoWord(estado, porCodigo, docx));
  }).then(function (blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PAE-UAA-' + (est.alumno || 'alumno').replace(/\s+/g, '-').slice(0, 40) + '.docx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    estadoEl.textContent = 'Word descargado. Ábrelo para revisar que las tablas y el encabezado salgan como en los formatos UAA.';
  }).catch(function (err) {
    estadoEl.textContent = 'No se pudo descargar el Word: ' + err.message;
  });
}

/* ================= Inicio y eventos ================= */
function renderTodo() {
  renderEncabezado(); renderTabsPae(); renderChips(); renderHojas();
}
function conectarEventos() {
  document.querySelectorAll('#navPasos .paso').forEach(function (b) {
    b.addEventListener('click', function () { mostrarPaso(Number(b.dataset.paso)); });
  });
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.addEventListener('click', function () { mostrarPaso(Number(b.dataset.ir)); });
  });
  document.querySelectorAll('[data-volver-generar]').forEach(function (b) {
    b.addEventListener('click', function () { mostrarPaso(1); });
  });
  // Entrada única: la descripción del caso + cuántos PAE.
  $('inCaso').addEventListener('input', function (e) { estado.caso = e.target.value; guardarPronto(); });
  $('inCantidadPae').addEventListener('change', function (e) { estado.cantidadPae = e.target.value; guardarPronto(); });
  $('btnArmarPae').addEventListener('click', armarAPartirDelCaso);
  $('btnManual').addEventListener('click', armarAMano);
  // Datos opcionales de la hoja (no bloquean nada).
  $('inAlumno').addEventListener('input', function (e) { estado.alumno = e.target.value; guardarPronto(); renderHojas(); });
  $('inSemestre').addEventListener('input', function (e) { estado.semestre = e.target.value; guardarPronto(); renderHojas(); });
  $('inGrupo').addEventListener('input', function (e) { estado.grupo = e.target.value; guardarPronto(); renderHojas(); });
  $('inPalabrasLibres').addEventListener('input', function () { renderResultadosNanda(); });
  $('inBuscarNanda').addEventListener('input', function () { renderListaNandaDirecta(); });
  $('inBuscarNoc').addEventListener('input', function () { renderResultadosNoc(); });
  $('inBuscarNic').addEventListener('input', function () { renderResultadosNic(); });
  $('inPESProblema').addEventListener('input', function (e) { estado.paes[estado.paeActual].problema = e.target.value; guardarPronto(); renderHojas(); });
  $('inPESEtiologia').addEventListener('input', function (e) { var p = estado.paes[estado.paeActual]; p.etiologia = e.target.value; p.etiologiaRevisable = false; guardarPronto(); renderHojas(); });
  $('inPESSignos').addEventListener('input', function (e) { estado.paes[estado.paeActual].signos = e.target.value; guardarPronto(); renderHojas(); });
  $('inFundamento').addEventListener('input', function (e) { estado.paes[estado.paeActual].fundamento = e.target.value; guardarPronto(); renderHojas(); renderAvisos(estado.paes[estado.paeActual]); });
  $('inFuenteNombre').addEventListener('input', function (e) { estado.paes[estado.paeActual].fuenteNombre = e.target.value; guardarPronto(); renderHojas(); renderAvisos(estado.paes[estado.paeActual]); });
  $('inFuenteEnlace').addEventListener('input', function (e) { estado.paes[estado.paeActual].fuenteEnlace = e.target.value; guardarPronto(); renderHojas(); });
  $('inSinRespaldo').addEventListener('change', function (e) { estado.paes[estado.paeActual].sinRespaldo = e.target.checked; guardarPronto(); renderHojas(); renderAvisos(estado.paes[estado.paeActual]); });
  $('inEvalFecha').addEventListener('change', function (e) { estado.paes[estado.paeActual].evalFecha = e.target.value; guardarPronto(); renderHojas(); renderAvisos(estado.paes[estado.paeActual]); });
  $('inEvalHora').addEventListener('change', function (e) { estado.paes[estado.paeActual].evalHora = e.target.value; guardarPronto(); renderHojas(); });
  $('inEvalLk').addEventListener('change', function (e) { estado.paes[estado.paeActual].evalLk = e.target.value; guardarPronto(); renderHojas(); renderAvisos(estado.paes[estado.paeActual]); });
  $('btnPaeAnterior').addEventListener('click', function () {
    if (estado.paeActual > 0) { estado.paeActual--; guardarPronto(); renderEditorPae(); }
  });
  $('btnPaeSiguiente').addEventListener('click', function () {
    if (estado.paeActual < estado.paes.length - 1) { estado.paeActual++; guardarPronto(); renderEditorPae(); }
  });
  $('btnBorrar').addEventListener('click', function () {
    if (!confirm('¿Borrar todo lo armado en este navegador?')) return;
    localStorage.removeItem(CLAVE_STORAGE);
    estado = estadoVacio(); palabrasMarcadas = new Set();
    guardar(); renderTodo(); mostrarPaso(1);
  });
  $('btnRespaldo').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'respaldo-pae-uaa.json';
    document.body.appendChild(a); a.click(); a.remove();
  });
  $('btnWord').addEventListener('click', exportarWord);
  $('btnImprimir').addEventListener('click', function () {
    renderHojas();
    window.print();
  });
  $('btnCopiar').addEventListener('click', function () {
    var texto = todoATexto();
    var done = function () { $('estadoExportar').textContent = 'Copiado al portapapeles.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(done, function () { $('estadoExportar').textContent = 'No se pudo copiar automáticamente. Selecciona el texto de las hojas y cópialo manualmente.'; });
    } else { $('estadoExportar').textContent = 'Tu navegador no permite copiar automáticamente. Selecciona el texto de las hojas y cópialo manualmente.'; }
  });
}
function cargarCatalogos() {
  var el = $('estadoCatalogos');
  return Promise.all([
    fetch('data/nanda-2024-2026.json').then(function (r) { if (!r.ok) throw new Error('NANDA'); return r.json(); }),
    fetch('data/nic-2024.json').then(function (r) { if (!r.ok) throw new Error('NIC'); return r.json(); }),
    fetch('data/noc-2024.json').then(function (r) { if (!r.ok) throw new Error('NOC'); return r.json(); })
  ]).then(function (res) {
    NANDA = res[0]; NIC = res[1]; NOC = res[2];
    NANDA.forEach(function (d) { porCodigo.nanda[d.codigo] = d; });
    NIC.forEach(function (d) { porCodigo.nic[d.codigo] = d; });
    NOC.forEach(function (d) { porCodigo.noc[d.codigo] = d; });
    indiceNanda();
    el.textContent = 'Catálogos cargados: NANDA 2024-2026: ' + NANDA.length + ' diagnósticos · NIC 8.ª: ' + NIC.length + ' intervenciones · NOC 7.ª: ' + NOC.length + ' resultados.';
    el.classList.add('ok');
  }).catch(function (err) {
    el.textContent = 'Error: no se pudieron cargar los catálogos (' + err.message + '). Sin ellos la página no puede ofrecer códigos ni páginas: revisa que la carpeta data/ esté completa y recarga. No se inventó ningún dato.';
    el.classList.add('error');
  });
}
document.addEventListener('DOMContentLoaded', function () {
  var teniaGuardado = cargarGuardado();
  conectarEventos();
  renderTodo();
  cargarCatalogos().then(function () {
    renderTodo();
    if (pasoActual === 4) renderEditorPae();
    if (teniaGuardado) $('estadoGuardado').textContent = 'Se recuperó tu trabajo guardado en este navegador ✓';
  });
  mostrarPaso(1);
});
