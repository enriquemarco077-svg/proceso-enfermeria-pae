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
    vaciado: { fcb: '', racu: '', rad: '', rds: '' },
    filasPES: [{ problema: '', etiologia: '', signos: '' }],
    numPaes: 1,
    paeActual: 0,
    ejemplo: false,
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
    evalFecha: '', evalHora: '', evalLk: ''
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
    estado = Object.assign(estadoVacio(), s);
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
  var n = 0, cuales = [];
  palabras.forEach(function (kw) {
    var hit = false;
    toks.forEach(function (t) { if (t === kw || prefijoComun(kw, t)) hit = true; });
    if (hit) { n++; cuales.push(kw); return; }
    var exp = EXPANSION[kw];
    if (exp) exp.tok.forEach(function (v) {
      toks.forEach(function (t) { if (t === v || prefijoComun(v, t)) hit = true; });
    });
    if (hit) { n++; cuales.push(kw + ' ~'); }
  });
  return { n: n, cuales: cuales };
}
function sugerirNocNic(pae, limite) {
  var diag = porCodigo.nanda[pae.nandaCodigo];
  var base = [];
  if (diag) base = base.concat(tokens(diag.etiqueta + ' ' + (diag.definicion || '')));
  base = base.concat(palabrasClaveActivas());
  var palabras = base.filter(function (t, i, a) { return a.indexOf(t) === i && !STOP.has(t); });
  function top(lista, campoTexto) {
    return lista.map(function (x) {
      var s = solapePalabras(campoTexto(x), palabras);
      return { x: x, n: s.n, cuales: s.cuales };
    }).filter(function (r) { return r.n > 0; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, limite || 5);
  }
  return {
    noc: top(NOC, function (x) { return x.etiqueta + ' ' + (x.definicion || ''); }),
    nic: top(NIC, function (x) { return x.etiqueta + ' ' + (x.definicion || ''); })
  };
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

/* ================= Ejemplo de clase precargado =================
   Paciente femenina 56 años, ERC en hemodiálisis (ejemplo de la clase de
   Alexa Lilian Ponce Gómez, 7°A). SOLO es un ejemplo de formato: NO es la
   respuesta correcta. Correcciones ya aplicadas contra los libros 2024-2026:
   - 00213 Riesgo de traumatismo vascular NO existe: se usa 00248 (pág. 596).
   - NOC 0601 Equilibrio hídrico pág. 467 (el ejemplo decía 468 para el
     resultado; 468 es la página del indicador 060126).
   - NOC 1909 Conducta de prevención de caídas pág. 225 (el ejemplo decía 252)
     y su indicador 190918 también pág. 225 (el ejemplo decía 547).
   - Indicador del PAE 4: 130018 "Muestra resiliencia" (el ejemplo lo etiquetó
     mal como "Muestra resiliencia" con código 130013; 130013 es "Expresa que
     la vida es digna de ser vivida").
   Los fundamentos se copian tal cual del ejemplo de clase y quedan marcados
   como "fuente citada en el ejemplo de clase, verificar". Los valores
   inicial/meta de Likert NO venían en el ejemplo: se ponen 1→3 editables
   (PAE 2: 4→5, porque su evaluación registrada fue 4 y la meta no puede ser
   menor que lo ya alcanzado). */
var EJEMPLO = {
  alumno: 'Alexa Lilian Ponce Gómez', semestre: '7°', grupo: 'A',
  vaciado: {
    fcb: 'Paciente femenina\nEdad: 56 años\nEstado civil: Separada\nNacimiento: Zacatecas, actualmente residiendo en Aguascalientes\nReligión: Católica\nAlergias: Negadas\nAntecedentes heredofamiliares: Padres con ERC\nRed de apoyo: Hijos\nEstado emocional: Tristeza y desesperanza',
    racu: 'FR: 14 rpm\nFC: 65 lpm\nSpO2: 95%\nT/A: 162/61 mmHg\nTemperatura: 36.0°\nPeso seco 46.5 kg, peso pre-HD 48.4 kg, ganancia 1.9 kg\nEliminación urinaria: Anuria\nSesiones de hemodiálisis: 3 veces por semana (martes, jueves y sábado), por 3 h\nAcude a nutrición pero no lleva dieta estricta\nPresencia de sequedad de la piel\nNeurológicamente íntegra\nSin edema ni palidez evidente',
    rad: 'Se encuentra en la adultez (56 años)\nPresenta cambios en la vida cotidiana debido al tratamiento de hemodiálisis\nRefiere sentirse triste y desesperanzada',
    rds: 'ERC diagnosticada hace 6 años\nDM diagnosticada hace 27 años en tratamiento con insulina\nHAS diagnosticada hace 7 años, con tratamiento a través de telmisartán, nifedipino y bisoprolol\n1 año de diálisis peritoneal y después HD desde hace 3 años\nAcceso: FAV braquiocefálica izquierda\nPresencia de catarata en ojo izquierdo'
  },
  filasPES: [
    { problema: 'Riesgo de deterioro del equilibrio hidroelectrolítico', etiologia: 'Disfunción renal', signos: 'Anuria; ganancia de 1.9 kg entre sesiones; TA 162/61 mmHg' },
    { problema: 'Riesgo de deterioro de la integridad tisular', etiologia: 'Multipunción en fístula arteriovenosa', signos: 'FAV braquiocefálica izquierda; sequedad de la piel' },
    { problema: 'Riesgo de caídas en adultos', etiologia: 'Visión inadecuada desatendida', signos: 'Catarata en ojo izquierdo' },
    { problema: 'Afrontamiento desadaptativo', etiologia: 'Deterioro de la resiliencia', signos: 'Frustración; tristeza y desesperanza' }
  ],
  paes: [
    {
      nandaCodigo: '00491', problema: 'Riesgo de deterioro del equilibrio hidroelectrolítico', etiologia: 'Disfunción renal', signos: '',
      nocCodigo: '0601', escalaElegida: 0, indicadores: [{ codigo: '060126', inicial: 1, meta: 3 }],
      nicCodigo: '2110',
      actividades: [
        { texto: 'Utilizar técnicas estériles para lavar y cebar los tubos arteriales, los venosos y el hemofiltro con solución salina heparinizada, y para conectar a otros tubos, según sea necesario', orem: 'total' },
        { texto: 'Extraer todas las burbujas de aire del sistema de hemofiltración', orem: 'total' },
        { texto: 'Administrar una dosis de carga de heparina siguiendo el protocolo o la orden del médico', orem: 'total' },
        { texto: 'Utilizar técnicas estériles para iniciar el acceso venoso y arterial, según el protocolo', orem: 'total' },
        { texto: 'Fijar las conexiones y los tubos de forma segura', orem: 'total' },
        { texto: 'Determinar los signos vitales y el peso basal del paciente', orem: 'parcial' },
        { texto: 'Determinar y registrar la función hemodinámica del paciente', orem: 'parcial' },
        { texto: 'Monitorizar la velocidad de ultrafiltración', orem: 'parcial' },
        { texto: 'Monitorizar si en el sistema de hemofiltración hay fugas en las conexiones y coágulos en el filtro o en los tubos', orem: 'parcial' },
        { texto: 'Monitorizar los parámetros multisistémicos del paciente', orem: 'parcial' },
        { texto: 'Explicar el procedimiento al paciente', orem: 'apoyo' },
        { texto: 'Enseñar al paciente/familia las precauciones que se deben tomar después del tratamiento', orem: 'apoyo' },
        { texto: 'Explicar al paciente sobre los signos de alarma', orem: 'apoyo' }
      ],
      fundamento: 'En la enfermedad renal crónica puede cursar con trastornos hidroelectrolíticos y complicaciones como sobrecarga de volumen, hipercalemia, acidosis metabólica e hipertensión, es por ello que la terapia de sustitución renal es una intervención ideal para prevenir el desequilibrio hidroelectrolítico.',
      fuenteNombre: 'IMSS, GPC Prevención, diagnóstico y tratamiento de la enfermedad renal crónica, 2019 (fuente citada en el ejemplo de clase, verificar)',
      fuenteEnlace: '', sinRespaldo: false,
      evalFecha: '2026-11-05', evalHora: '09:00', evalLk: '1'
    },
    {
      nandaCodigo: '00248', problema: 'Riesgo de deterioro de la integridad tisular', etiologia: 'Multipunción en fístula arteriovenosa', signos: '',
      nocCodigo: '1101', escalaElegida: 0, indicadores: [{ codigo: '110113', inicial: 4, meta: 5 }],
      nicCodigo: '4240',
      actividades: [
        { texto: 'Realizar hemostasia mediante compresión suave en el sitio de punción después de retirar las agujas de hemodiálisis', orem: 'total' },
        { texto: 'Limpiar y desinfectar el sitio de punción de la fístula arteriovenosa utilizando técnica aséptica', orem: 'total' },
        { texto: 'Realizar la punción de la fístula arteriovenosa para iniciar el tratamiento de hemodiálisis, utilizando técnica aséptica y siguiendo el protocolo institucional', orem: 'total' },
        { texto: 'Comprobar si en el lugar de acceso hay eritema, edema, calor, drenaje, hemorragia, hematoma y disminución de la sensibilidad', orem: 'parcial' },
        { texto: 'Comprobar la permeabilidad de la fístula AV a intervalos frecuentes (palpar si hay frémito y auscultar la presencia de un soplo)', orem: 'parcial' },
        { texto: 'Enseñar al paciente a evitar la compresión mecánica del lugar de acceso periférico', orem: 'apoyo' },
        { texto: 'Enseñar al paciente a cuidar el lugar de acceso de diálisis', orem: 'apoyo' },
        { texto: 'Evitar la venopunción y la medición de la presión arterial en la extremidad de acceso periférico', orem: 'apoyo' }
      ],
      fundamento: 'La fístula arteriovenosa es el acceso definitivo que permite el intercambio de sangre entre el paciente y la máquina de hemodiálisis. Por eso el mantenimiento del acceso para diálisis, la vigilancia de frémito y soplo y la educación sobre su cuidado reducen el riesgo de complicaciones durante el tratamiento y favorecen el autocuidado en casa.',
      fuenteNombre: 'IMSS, GPD Procedimiento para otorgar terapias de diálisis peritoneal y hemodiálisis en Unidades Médicas Hospitalarias de Segundo Nivel de Atención (fuente citada en el ejemplo de clase, verificar)',
      fuenteEnlace: '', sinRespaldo: false,
      evalFecha: '2026-11-05', evalHora: '09:00', evalLk: '4'
    },
    {
      nandaCodigo: '00303', problema: 'Riesgo de caídas en adultos', etiologia: 'Visión inadecuada desatendida', signos: '',
      nocCodigo: '1909', escalaElegida: 0, indicadores: [{ codigo: '190918', inicial: 1, meta: 3 }],
      nicCodigo: '6490',
      actividades: [
        { texto: 'Disponer barandillas y pasamanos visibles', orem: 'total' },
        { texto: 'Disponer muebles firmes que no se caigan si se utilizan como apoyo', orem: 'total' },
        { texto: 'Evitar la presencia de objetos desordenados en la superficie del suelo', orem: 'total' },
        { texto: 'Mantener las barandillas de la cama elevadas cuando el paciente permanezca acostado', orem: 'total' },
        { texto: 'Colocar la cama mecánica en la posición más baja', orem: 'total' },
        { texto: 'Bloquear las ruedas de las sillas, camas o camilla en la transferencia', orem: 'total' },
        { texto: 'Evaluar la marcha, el equilibrio y el cansancio al deambular', orem: 'parcial' },
        { texto: 'Colocar los objetos al alcance de la mano', orem: 'parcial' },
        { texto: 'Valorar la presencia de mareos, debilidad o hipotensión después de la hemodiálisis', orem: 'parcial' },
        { texto: 'Orientar al paciente durante la movilización debido a la disminución de la agudeza visual', orem: 'parcial' },
        { texto: 'Proporcionar apoyo físico durante la marcha para evitar tropiezos y caídas', orem: 'parcial' },
        { texto: 'Enseñar a utilizar un bastón, un andador, según corresponda', orem: 'apoyo' },
        { texto: 'Informar sobre los factores de riesgo que contribuyen a las caídas y las formas de reducir dichos riesgos', orem: 'apoyo' },
        { texto: 'Ayudar a identificar y modificar los peligros del hogar', orem: 'apoyo' },
        { texto: 'Enseñar al paciente a levantarse lentamente de la cama o de la silla', orem: 'apoyo' },
        { texto: 'Instruir al paciente y familiares sobre los factores de riesgo', orem: 'apoyo' }
      ],
      fundamento: 'El envejecimiento aumenta la prevalencia de enfermedades que son factores de riesgo de caídas, consideradas el tercer evento adverso más notificado por la Joint Commission International; entre esos factores están los problemas de visión y la falta de seguridad del entorno, por lo que requiere precauciones especiales para prevenir caídas.',
      fuenteNombre: 'Revista de enfermería: Paciente ambulatorio y hospitalizado, estado actual de la evidencia para la prevención de caídas, 2020 (fuente citada en el ejemplo de clase, verificar)',
      fuenteEnlace: '', sinRespaldo: false,
      evalFecha: '2026-11-05', evalHora: '09:00', evalLk: '1'
    },
    {
      nandaCodigo: '00405', problema: 'Afrontamiento desadaptativo', etiologia: 'Deterioro de la resiliencia', signos: 'Frustración y desesperanza',
      nocCodigo: '1300', escalaElegida: 0, indicadores: [{ codigo: '130018', inicial: 1, meta: 3 }],
      nicCodigo: '5270',
      actividades: [
        { texto: 'Permanecer con la persona y proporcionar sentimientos de seguridad durante los períodos de más ansiedad', orem: 'total' },
        { texto: 'Garantizar la intimidad y la confidencialidad', orem: 'total' },
        { texto: 'Escuchar atentamente las preocupaciones, los pensamientos, los sentimientos y las creencias', orem: 'parcial' },
        { texto: 'Favorecer la conversación o el llanto como medio de expresar y liberar la respuesta emocional', orem: 'parcial' },
        { texto: 'Proporcionar ayuda en la toma de decisiones', orem: 'parcial' },
        { texto: 'Proporcionar apoyo durante la negación, ira, negociación y aceptación de las fases del duelo', orem: 'parcial' },
        { texto: 'Enseñar técnicas de relajación y respiración para disminuir la ansiedad', orem: 'apoyo' },
        { texto: 'Orientar sobre estrategias para afrontar los cambios en su estilo de vida derivados de la hemodiálisis', orem: 'apoyo' },
        { texto: 'Fomentar el uso de redes de apoyo familiar y social', orem: 'apoyo' },
        { texto: 'Enseñar estrategias para afrontar el estrés relacionado con las sesiones de hemodiálisis', orem: 'apoyo' }
      ],
      fundamento: 'La enfermedad renal crónica es una patología progresiva e infradiagnosticada en sus primeros estadios y que va a necesitar un tratamiento renal sustitutivo en estadios avanzados, siendo el más utilizado la diálisis. Esto va a provocar un fuerte impacto en el bienestar psicosocial de los pacientes, con repercusión en su calidad de vida; es por eso que el apoyo emocional es una intervención fundamental en estos pacientes.',
      fuenteNombre: 'Revista: Aspectos psicosociales del paciente en diálisis. Una revisión bibliográfica, 2022 (fuente citada en el ejemplo de clase, verificar)',
      fuenteEnlace: '', sinRespaldo: false,
      evalFecha: '2026-11-05', evalHora: '09:00', evalLk: '1'
    }
  ]
};
function cargarEjemplo() {
  if (estado.paes.some(function (p) { return p.nandaCodigo || p.fundamento; }) &&
      !confirm('Esto reemplaza lo que llevas armado con el ejemplo de clase. ¿Continuar?')) return;
  estado.alumno = EJEMPLO.alumno; estado.semestre = EJEMPLO.semestre; estado.grupo = EJEMPLO.grupo;
  estado.vaciado = JSON.parse(JSON.stringify(EJEMPLO.vaciado));
  estado.filasPES = JSON.parse(JSON.stringify(EJEMPLO.filasPES));
  estado.numPaes = 4; estado.paeActual = 0; estado.ejemplo = true;
  estado.paes = JSON.parse(JSON.stringify(EJEMPLO.paes));
  estado.paesGuardados = [];
  palabrasMarcadas = new Set();
  guardar(); renderTodo(); mostrarPaso(4);
  $('avisoEjemplo').hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ================= Navegación ================= */
var pasoActual = 1;
function mostrarPaso(n) {
  pasoActual = n;
  [1, 2, 3, 4, 5].forEach(function (i) { $('paso-' + i).hidden = (i !== n); });
  document.querySelectorAll('#navPasos .paso').forEach(function (b) {
    b.classList.toggle('activo', Number(b.dataset.paso) === n);
  });
  if (n === 4) renderEditorPae();
  if (n === 5) renderHojas();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ================= Render: pasos 1-3 ================= */
function renderEncabezado() {
  $('inAlumno').value = estado.alumno;
  $('inSemestre').value = estado.semestre;
  $('inGrupo').value = estado.grupo;
}
function renderVaciado() {
  $('inFCB').value = estado.vaciado.fcb;
  $('inRACU').value = estado.vaciado.racu;
  $('inRAD').value = estado.vaciado.rad;
  $('inRDS').value = estado.vaciado.rds;
  var cont = $('filasPES');
  cont.innerHTML = '';
  estado.filasPES.forEach(function (fila, i) {
    var div = document.createElement('div');
    div.className = 'fila-pes';
    div.innerHTML =
      '<div class="grid3">' +
      '<label>Problema (P)<input type="text" data-fila="' + i + '" data-campo="problema" value="' + esc(fila.problema) + '" placeholder="Etiqueta diagnóstica"></label>' +
      '<label>Etiología (E)<input type="text" data-fila="' + i + '" data-campo="etiologia" value="' + esc(fila.etiologia) + '" placeholder="Factores relacionados / de riesgo"></label>' +
      '<label>Signos y síntomas (S)<input type="text" data-fila="' + i + '" data-campo="signos" value="' + esc(fila.signos) + '" placeholder="Características definitorias"></label>' +
      '</div>' +
      (estado.filasPES.length > 1 ? '<button type="button" class="btn btn-sec btn-chico" data-quitar-fila="' + i + '">Quitar esta fila</button>' : '');
    cont.appendChild(div);
  });
  cont.querySelectorAll('input').forEach(function (inp) {
    inp.addEventListener('input', function () {
      estado.filasPES[Number(inp.dataset.fila)][inp.dataset.campo] = inp.value;
      guardarPronto(); renderChips();
    });
  });
  cont.querySelectorAll('[data-quitar-fila]').forEach(function (b) {
    b.addEventListener('click', function () {
      estado.filasPES.splice(Number(b.dataset.quitarFila), 1);
      guardarPronto(); renderVaciado(); renderChips();
    });
  });
}
function renderNumPaes() {
  $('inNumPaes').value = estado.numPaes;
  var lista = $('listaPaes');
  lista.innerHTML = estado.paes.map(function (p, i) {
    var d = porCodigo.nanda[p.nandaCodigo];
    return '<div><strong>PAE ' + (i + 1) + ':</strong> ' +
      (d ? esc(d.etiqueta) + ' (' + esc(d.codigo) + ')' : '<span class="vacio">sin diagnóstico todavía</span>') +
      '</div>';
  }).join('');
}
function ajustarNumPaes(n) {
  n = Math.max(1, Math.min(10, n || 1));
  if (n < estado.paes.length) {
    estado.paesGuardados = estado.paes.slice(n).concat(estado.paesGuardados).slice(0, 10);
    estado.paes = estado.paes.slice(0, n);
  } else {
    while (estado.paes.length < n) {
      estado.paes.push(estado.paesGuardados.shift() || paeVacio());
    }
  }
  estado.numPaes = n;
  if (estado.paeActual >= n) estado.paeActual = n - 1;
  guardarPronto(); renderNumPaes(); renderTabsPae();
}

/* ================= Render: chips y buscador NANDA ================= */
function renderChips() {
  var cont = $('chipsPalabras');
  var palabras = palabrasDelVaciado();
  if (!palabras.length) { cont.innerHTML = '<span class="nota">Primero escribe datos en el vaciado (paso 2): las palabras saldrán aquí para marcarlas.</span>'; return; }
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
  renderChips();
  renderResultadosNanda();
  renderListaNandaDirecta();
  // (b) Diagnóstico elegido
  var d = porCodigo.nanda[pae.nandaCodigo];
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
  var noc = porCodigo.noc[pae.nocCodigo];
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
    ? '<div class="aviso verde"><strong>Sugeridos por palabras clave</strong> (coincidencia entre tu diagnóstico, tus datos y la etiqueta/definición del resultado). No es una tabla oficial: verifica con el libro NOC y tu docente.<br>' +
      sug.noc.map(function (r) {
        return '<div style="margin-top:6px"><button type="button" class="btn btn-sec btn-chico" data-elegir-noc="' + esc(r.x.codigo) + '">' + esc(r.x.codigo) + ' ' + esc(r.x.etiqueta) + '</button> <span class="nota">coincide en: ' + esc(r.cuales.join(', ')) + ' · pág. ' + esc(r.x.pagina_libro) + '</span></div>';
      }).join('') + '</div>'
    : '';
  $('sugerenciasNoc').querySelectorAll('[data-elegir-noc]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNoc(b.dataset.elegirNoc); });
  });
  renderResultadosNoc();
  var noc = porCodigo.noc[pae.nocCodigo];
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
  var selEscala = $('selEscala');
  if (selEscala) selEscala.addEventListener('change', function () {
    pae.escalaElegida = Number(selEscala.value); guardarPronto(); renderEditorPae();
  });
  var ind = $('indicadoresNoc');
  ind.innerHTML = '<h4>Indicadores (marca los que vas a medir)</h4>' +
    noc.indicadores.map(function (i) {
      var sel = pae.indicadores.find(function (x) { return x.codigo === i.codigo; });
      var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
      return '<div class="indicador"><label class="check"><input type="checkbox" data-ind="' + esc(i.codigo) + '"' + (sel ? ' checked' : '') + '> <strong>' + esc(i.codigo) + ' ' + esc(i.etiqueta) + '</strong> · pág. ' + esc(i.pagina_libro) + '</label>' +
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
  guardarPronto(); renderEditorPae(); renderHojas();
}

/* ---- NIC ---- */
function renderNic(pae) {
  var sug = sugerirNocNic(pae, 5);
  $('sugerenciasNic').innerHTML = sug.nic.length
    ? '<div class="aviso verde"><strong>Sugeridas por palabras clave</strong> (coincidencia entre tu diagnóstico, tus datos y la etiqueta/definición de la intervención). No es una tabla oficial: verifica con el libro NIC y tu docente.<br>' +
      sug.nic.map(function (r) {
        return '<div style="margin-top:6px"><button type="button" class="btn btn-sec btn-chico" data-elegir-nic="' + esc(r.x.codigo) + '">' + esc(r.x.codigo) + ' ' + esc(r.x.etiqueta) + '</button> <span class="nota">coincide en: ' + esc(r.cuales.join(', ')) + ' · pág. ' + esc(r.x.pagina_libro) + '</span></div>';
      }).join('') + '</div>'
    : '';
  $('sugerenciasNic').querySelectorAll('[data-elegir-nic]').forEach(function (b) {
    b.addEventListener('click', function () { elegirNic(b.dataset.elegirNic); });
  });
  renderResultadosNic();
  var nic = porCodigo.nic[pae.nicCodigo];
  if (!nic) {
    $('tarjetaNic').innerHTML = '<div class="sin-elegir">Aún no elegiste intervención NIC.</div>';
    $('actividadesNic').innerHTML = '';
    return;
  }
  $('tarjetaNic').innerHTML = '<div class="tarjeta"><h4>' + esc(nic.codigo) + ' · ' + esc(nic.etiqueta) + '</h4>' +
    '<p>Dominio ' + nic.dominio_num + ' ' + esc(nic.dominio) + ' · Clase ' + esc(nic.clase) + ' ' + esc(nic.clase_nombre || '') + ' · pág. ' + esc(nic.pagina_libro) + '</p>' +
    '<p>' + esc(nic.definicion || '') + '</p></div>';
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
      ? '<h4>Actividades del ejemplo de clase (no están en la lista del libro tal cual; revísalas)</h4>' +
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
  var d = porCodigo.nanda[pae.nandaCodigo];
  var esRiesgo = d && ((d.tipo || '').indexOf('riesgo') !== -1);
  var frase = (pae.problema || '—') + ' relacionado con ' + (pae.etiologia || '—');
  if (!esRiesgo && pae.signos) frase += ', como lo demuestra ' + pae.signos;
  return frase;
}
/* Variante de frasePES que recibe el mapa de catálogos (para construirDocumentoWord). */
function frasePESCon(pae, cat) {
  var d = cat.nanda[pae.nandaCodigo];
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
    (estado.ejemplo ? '<div class="etiqueta-ejemplo"><strong>Ejemplo de clase, no es la respuesta correcta:</strong> verifica cada código, página y fundamento con tu libro y tu docente.</div>' : '') +
    '<table><tr><th style="width:46%">Datos significativos (FCB / RACU / RAD / RDS)</th><th style="width:18%">Problema (P)<br>(etiqueta diagnóstica)</th><th style="width:18%">Etiología (E)<br>(F. relacionados, F. riesgo, condiciones asociadas, población en riesgo)</th><th style="width:18%">Signos y síntomas (S)<br>(características definitorias)</th></tr>' +
    '<tr><td><strong>FCB</strong>' + lineasALista(estado.vaciado.fcb) + '<strong>RACU</strong>' + lineasALista(estado.vaciado.racu) + '<strong>RAD</strong>' + lineasALista(estado.vaciado.rad) + '<strong>RDS</strong>' + lineasALista(estado.vaciado.rds) + '</td>' +
    '<td colspan="3" style="padding:0;border:none"><table style="margin:0;width:100%">' + (filas || '<tr><td colspan="3"><span class="vacio">Sin filas P / E / S todavía</span></td></tr>') + '</table></td></tr></table>' +
    '</div>';
  // --- Hojas de Planeación (una por PAE) ---
  $('hojasPlaneacion').innerHTML = estado.paes.map(function (pae, i) {
    var d = porCodigo.nanda[pae.nandaCodigo];
    var noc = porCodigo.noc[pae.nocCodigo];
    var nic = porCodigo.nic[pae.nicCodigo];
    var etiquetas = etiquetasEscala(noc, pae.escalaElegida);
    var porOrem = { total: [], parcial: [], apoyo: [] };
    pae.actividades.forEach(function (a) { if (porOrem[a.orem]) porOrem[a.orem].push(a.texto); });
    var indHtml = pae.indicadores.map(function (ind) {
      var info = noc ? noc.indicadores.find(function (x) { return x.codigo === ind.codigo; }) : null;
      return '<div><strong>' + esc(ind.codigo) + ' ' + esc(info ? info.etiqueta : '') + '</strong> · pág. ' + esc(info ? info.pagina_libro : '—') +
        ' · Inicial: ' + ind.inicial + ' · Meta: ' + ind.meta + '</div>';
    }).join('') || '<span class="vacio">—</span>';
    return '<div class="hoja">' + encabezadoHtml() +
      '<h2>Hoja de Planeación — PAE ' + (i + 1) + ' de ' + estado.paes.length + '</h2>' + alumnoHtml() +
      (estado.ejemplo ? '<div class="etiqueta-ejemplo"><strong>Ejemplo de clase, no es la respuesta correcta:</strong> verifica cada código, página y fundamento con tu libro y tu docente.</div>' : '') +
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
  var d = porCodigo.nanda[pae.nandaCodigo];
  var noc = porCodigo.noc[pae.nocCodigo];
  var nic = porCodigo.nic[pae.nicCodigo];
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
      var info = noc.indicadores.find(function (x) { return x.codigo === ind.codigo; });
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
    if (est.ejemplo) hijos.push(P(D, 'Ejemplo de clase, no es la respuesta correcta: verifica cada código, página y fundamento con tu libro y tu docente.', { bold: true }));
    var datos = ['FCB:\n' + (est.vaciado.fcb || ''), 'RACU:\n' + (est.vaciado.racu || ''), 'RAD:\n' + (est.vaciado.rad || ''), 'RDS:\n' + (est.vaciado.rds || '')].join('\n');
    var filasVaciado = [ [celda(D, 'DATOS SIGNIFICATIVOS (FCB / RACU / RAD / RDS)', { bold: true }), celda(D, 'PROBLEMA (P)\n(ETIQUETA DIAGNÓSTICA)', { bold: true }), celda(D, 'ETIOLOGÍA (E)\n(F. RELACIONADOS, F. RIESGO, CONDICIONES ASOCIADAS, POBLACIÓN EN RIESGO)', { bold: true }), celda(D, 'SIGNOS Y SÍNTOMAS (S)\n(CARACTERÍSTICAS DEFINITORIAS)', { bold: true })] ];
    est.filasPES.forEach(function (f, i) {
      filasVaciado.push([celda(D, i === 0 ? datos : ''), celda(D, f.problema), celda(D, f.etiologia), celda(D, f.signos)]);
    });
    if (!est.filasPES.length) filasVaciado.push([celda(D, datos), celda(D, ''), celda(D, ''), celda(D, '')]);
    hijos.push(tabla(D, filasVaciado));
    est.paes.forEach(function (pae, i) {
      var d = cat.nanda[pae.nandaCodigo];
      var noc = cat.noc[pae.nocCodigo];
      var nic = cat.nic[pae.nicCodigo];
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
        var info = noc ? noc.indicadores.find(function (x) { return x.codigo === ind.codigo; }) : null;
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
  renderEncabezado(); renderVaciado(); renderNumPaes(); renderTabsPae(); renderChips(); renderHojas();
  $('avisoEjemplo').hidden = !estado.ejemplo;
}
function conectarEventos() {
  document.querySelectorAll('#navPasos .paso').forEach(function (b) {
    b.addEventListener('click', function () { mostrarPaso(Number(b.dataset.paso)); });
  });
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.addEventListener('click', function () { mostrarPaso(Number(b.dataset.ir)); });
  });
  $('inAlumno').addEventListener('input', function (e) { estado.alumno = e.target.value; guardarPronto(); renderHojas(); });
  $('inSemestre').addEventListener('input', function (e) { estado.semestre = e.target.value; guardarPronto(); renderHojas(); });
  $('inGrupo').addEventListener('input', function (e) { estado.grupo = e.target.value; guardarPronto(); renderHojas(); });
  [['inFCB', 'fcb'], ['inRACU', 'racu'], ['inRAD', 'rad'], ['inRDS', 'rds']].forEach(function (par) {
    $(par[0]).addEventListener('input', function (e) { estado.vaciado[par[1]] = e.target.value; guardarPronto(); renderChips(); renderHojas(); });
  });
  $('btnAgregarFilaPES').addEventListener('click', function () {
    estado.filasPES.push({ problema: '', etiologia: '', signos: '' });
    guardarPronto(); renderVaciado();
  });
  $('inNumPaes').addEventListener('change', function (e) { ajustarNumPaes(Number(e.target.value)); });
  $('inPalabrasLibres').addEventListener('input', function () { renderResultadosNanda(); });
  $('inBuscarNanda').addEventListener('input', function () { renderListaNandaDirecta(); });
  $('inBuscarNoc').addEventListener('input', function () { renderResultadosNoc(); });
  $('inBuscarNic').addEventListener('input', function () { renderResultadosNic(); });
  $('inPESProblema').addEventListener('input', function (e) { estado.paes[estado.paeActual].problema = e.target.value; guardarPronto(); renderHojas(); });
  $('inPESEtiologia').addEventListener('input', function (e) { estado.paes[estado.paeActual].etiologia = e.target.value; guardarPronto(); renderHojas(); });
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
  $('btnEjemplo').addEventListener('click', cargarEjemplo);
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
