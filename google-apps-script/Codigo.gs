/**
 * Fundación Unitrans — receptor de registros de la web.
 *
 * El mismo archivo sirve para los dos Apps Script a los que la web envía cada registro:
 *   - Pegado en la hoja de respuestas del Google Form (HOJA_FORMULARIO, "formulario viejo"):
 *     agrega el registro como una fila más en la pestaña de respuestas del formulario,
 *     en las columnas que ya tiene, reconocidas por su título. No crea pestañas nuevas.
 *   - Pegado en cualquier otra hoja ("formulario nuevo", p. ej. "Registros web Unitrans"):
 *     lo guarda con todos los datos en la pestaña "Registros web" de esa hoja.
 *     No lo copia en la hoja del formulario (COPIAR_AL_FORMULARIO), porque de eso ya se
 *     encarga el Apps Script del formulario viejo y quedaría repetido.
 *
 * Un registro por persona: antes de guardar busca el correo + los últimos 4 dígitos del
 * teléfono en las dos hojas. Si ya existe, no duplica y responde { ok, yaRegistrado: true }.
 * También atiende { accion: 'verificar', correo, telefono4 } para que quien ya se registró
 * (en la web o en el Google Form) vea precios y especialistas sin registrarse de nuevo.
 * La web nunca recibe la lista de correos: solo un sí o un no.
 *
 * Panel privado de la web (/admin): atiende { accion: 'estadisticas', clave } y devuelve solo
 * conteos (por mes, estado, identidad, edad...), nunca nombres ni contactos. La clave NO está en
 * este archivo (el repositorio es público): se crea una vez con la función crearClaveEstadisticas()
 * y queda guardada en las propiedades del script.
 *
 * Instalación (una sola vez, con la cuenta de la Fundación):
 *  1. Crea una hoja de cálculo nueva en Google Drive (p. ej. "Registros web Unitrans").
 *  2. Menú Extensiones → Apps Script. Borra lo que haya y pega este archivo completo. Guarda.
 *  3. Botón "Implementar" → "Nueva implementación" → tipo "Aplicación web".
 *       - Ejecutar como: Yo (la cuenta de la Fundación)
 *       - Quién tiene acceso: Cualquier usuario
 *     Autoriza los permisos que pida Google.
 *  4. Copia la "URL de la aplicación web" (termina en /exec) y pégala en
 *     registro-config.js → appsScriptUrl.
 *
 * Si cambias este código, usa "Implementar" → "Gestionar implementaciones" → editar → "Nueva versión"
 * para que la URL siga siendo la misma.
 */

// Nombre de la pestaña donde se guardan los registros (se crea sola)
const HOJA = 'Registros web';

// Hoja de respuestas del Google Form de historia clínica ("Formularios de Atención UNITRANS2020 (respuestas)").
// Vacío = solo se guarda en esta hoja.
const HOJA_FORMULARIO = '1D2wzkuRvVbkkCw9Oyb7oaJ92Kq66vQkLrZvcAGy7bwU';

// true = el Apps Script del formulario nuevo también copia el registro en la hoja del formulario.
// Solo hace falta si la web deja de enviar los registros al Apps Script del formulario viejo.
const COPIAR_AL_FORMULARIO = false;

// Correo que recibe un aviso por cada registro nuevo (sin datos de salud). Vacío = sin aviso.
const CORREO_AVISO = 'fundaunitrans2020@gmail.com';

// Columnas en orden: [clave que envía la web, título de la columna]
const COLUMNAS = [
  ['fechaRegistro', 'Fecha de registro'],
  ['correo', 'Correo electrónico'],
  ['nombre', 'Nombres (con el que se identifica)'],
  ['apellidos', 'Apellidos'],
  ['fechaNacimiento', 'Fecha de nacimiento'],
  ['edad', 'Edad'],
  ['sexoAsignado', 'Sexo asignado al nacer'],
  ['identidad', 'Identidad de género'],
  ['estado', 'Estado donde vive'],
  ['telefono', 'Número de teléfono'],
  ['expectativas', 'Expectativas de atención'],
  ['intervenciones', 'Intervenciones de interés'],
  ['lopnna', 'Conoce el Art. 50 LOPNNA (menores)'],
  ['acompanamiento', 'Acompañamiento de representante'],
  ['representanteNombre', 'Representante: nombre y apellido'],
  ['representanteParentesco', 'Representante: parentesco'],
  ['representanteCedula', 'Representante: cédula'],
  ['representanteTelefono', 'Representante: teléfono'],
  ['representanteCorreo', 'Representante: correo'],
  ['representanteAutoriza', 'Representante autoriza'],
  ['consentimiento', 'Consentimiento de datos'],
  ['posibleDuplicado', 'Posible duplicado (mismo correo, otro teléfono)'],
];

// Máximo de verificaciones por correo y por hora (evita que alguien pruebe correos ajenos al azar)
const MAX_INTENTOS_POR_HORA = 5;
// Límites anti-spam para proteger la hoja y la cuota de avisos
const MAX_REGISTROS_POR_HORA = 3;
const MAX_PETICIONES_GLOBAL_MIN = 30;
const MAX_PAYLOAD_BYTES = 20480;

// Listas blancas idénticas a registro-config.js (impiden inyección de valores arbitrarios)
const OPCIONES_VALIDAS = {
  sexoAsignado: ['Hembra', 'Varón', 'Intersex'],
  identidad: ['Mujer', 'Hombre', 'Mujer Trans (HaM)', 'Hombre Trans (MaH)', 'Genderqueer', 'No Binario'],
  estado: [
    'Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas', 'Bolívar', 'Carabobo', 'Cojedes',
    'Delta Amacuro', 'Distrito Capital', 'Falcón', 'Guárico', 'La Guaira', 'Lara', 'Mérida',
    'Miranda', 'Monagas', 'Nueva Esparta', 'Portuguesa', 'Sucre', 'Táchira', 'Trujillo',
    'Yaracuy', 'Zulia', 'Fuera de Venezuela'
  ],
  expectativas: [
    'Sólo atención Psicológica',
    'Tratamiento de Reemplazo Hormonal (TRH)',
    'Transición quirúrgica',
    'Todas las anteriores'
  ],
  expectativasQuirurgicas: ['Transición quirúrgica', 'Todas las anteriores'],
  intervenciones: ['Facial', 'Corporal', 'Genital', 'Todas las anteriores'],
  parentesco: ['Madre', 'Padre', 'Representante legal', 'Otro familiar'],
  siNo: ['Sí', 'No'],
  acompanamientoSi: 'Sí, con mi representante',
  acompanamientoNo: 'No, por mi cuenta',
};

// Datos que se guardan como texto para que la hoja no los convierta en número
// (si no, "0412 1234567" pierde el 0 inicial y "0000000000" queda como 0)
const COMO_TEXTO = ['telefono', 'representanteTelefono', 'representanteCedula'];

function doPost(e) {
  // Estadísticas para el panel privado: solo lectura, no espera el bloqueo de los registros
  let pedido = null;
  try { pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { /* sigue abajo */ }
  if (pedido && pedido.accion === 'estadisticas') {
    try {
      return respuesta(estadisticas(pedido.clave, pedido.dias));
    } catch (err) {
      return respuesta({ ok: false, error: String(err) });
    }
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > MAX_PAYLOAD_BYTES) return respuesta({ ok: false, error: 'solicitud demasiado grande' });

    const datos = JSON.parse(raw || '{}');
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
      return respuesta({ ok: false, error: 'formato inválido' });
    }

    // Campo trampa para bots: las personas no lo ven ni lo llenan
    if (datos.sitioWeb) return respuesta({ ok: true });

    // Protección contra ráfagas automatizadas
    if (!limiteGlobal()) return respuesta({ ok: false, error: 'demasiados intentos' });

    // Acceso de quien ya tiene registro: correo + últimos 4 dígitos del teléfono
    if (datos.accion === 'verificar') {
      const correoVer = String(datos.correo || '').trim().toLowerCase();
      const tel4 = String(datos.telefono4 || '').replace(/\D/g, '');
      if (!esCorreoValido(correoVer) || !/^\d{4}$/.test(tel4)) {
        return respuesta({ ok: false, error: 'datos inválidos' });
      }
      if (!limiteDeIntentos('v', correoVer, MAX_INTENTOS_POR_HORA)) {
        return respuesta({ ok: false, error: 'demasiados intentos' });
      }
      return respuesta({ ok: true, registrado: buscarRegistro(correoVer, tel4).completo });
    }

    // Validación estricta del registro en servidor (incluye edad, LOPNNA, representante y listas blancas)
    const errorValidacion = validarYNormalizarRegistro(datos);
    if (errorValidacion) return respuesta({ ok: false, error: errorValidacion });

    if (!limiteDeIntentos('r', datos.correo, MAX_REGISTROS_POR_HORA)) {
      return respuesta({ ok: false, error: 'demasiados intentos' });
    }

    // Un registro por persona
    const previo = buscarRegistro(datos.correo, ultimos4(datos.telefono), true);
    if (previo.completo) return respuesta({ ok: true, yaRegistrado: true });
    datos.posibleDuplicado = previo.correo ? 'Sí' : '';

    const libro = SpreadsheetApp.getActiveSpreadsheet();

    // Apps Script del formulario viejo: solo una fila más en la pestaña de respuestas del formulario.
    // Sin aviso por correo: ya lo envía el Apps Script del formulario nuevo.
    if (HOJA_FORMULARIO && libro.getId() === HOJA_FORMULARIO) {
      const resultado = guardarEnHojaDelFormulario(datos);
      if (resultado !== 'ok') return respuesta({ ok: false, error: resultado });
      return respuesta({ ok: true, hojaFormulario: resultado });
    }

    const hoja = libro.getSheetByName(HOJA) || libro.insertSheet(HOJA);
    // Títulos siempre al día (por si se agregan columnas nuevas)
    hoja.getRange(1, 1, 1, COLUMNAS.length)
      .setValues([COLUMNAS.map(function (c) { return c[1]; })])
      .setFontWeight('bold');
    hoja.setFrozenRows(1);

    hoja.appendRow(COLUMNAS.map(function (c) {
      return c[0] === 'fechaRegistro' ? new Date() : limpiar(datos[c[0]], COMO_TEXTO.indexOf(c[0]) > -1);
    }));

    // Copia en la hoja de respuestas del formulario de historia clínica
    let copiaFormulario = 'sin configurar';
    if (HOJA_FORMULARIO && COPIAR_AL_FORMULARIO) {
      try {
        copiaFormulario = guardarEnHojaDelFormulario(datos);
      } catch (err) {
        copiaFormulario = 'error: ' + err;
      }
    }

    // El aviso es opcional y NO incluye datos personales en asunto o cuerpo.
    if (CORREO_AVISO) {
      try {
        MailApp.sendEmail({
          to: CORREO_AVISO,
          subject: 'Nuevo registro recibido en la web de Unitrans',
          body: 'Se guardó un nuevo registro en la web de la Fundación Unitrans.\n\n' +
            'Consúltalo en la hoja privada "' + HOJA + '":\n' + libro.getUrl(),
        });
      } catch (err) {
        console.warn('No se pudo enviar el aviso por correo: ' + err);
      }
    }
    return respuesta({ ok: true, hojaFormulario: copiaFormulario });
  } catch (err) {
    return respuesta({ ok: false, error: 'error interno' });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Validación estricta en servidor ---------- */

function esCorreoValido(c) {
  return typeof c === 'string' && c.length >= 5 && c.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(c);
}

function textoPlano(v, maxLen) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen || 150);
}

function calcularEdad(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
  const p = iso.split('-').map(Number);
  const fecha = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  if (fecha.getUTCFullYear() !== p[0] || fecha.getUTCMonth() !== p[1] - 1 || fecha.getUTCDate() !== p[2]) return null;
  const hoy = new Date();
  let e = hoy.getFullYear() - p[0];
  if (hoy.getMonth() + 1 < p[1] || (hoy.getMonth() + 1 === p[1] && hoy.getDate() < p[2])) e--;
  return e >= 0 && e < 120 ? e : null;
}

function validarYNormalizarRegistro(datos) {
  if (datos._t !== undefined) {
    const t = Number(datos._t);
    if (!Number.isFinite(t) || t < 1000) return 'envío demasiado rápido';
  }

  datos.correo = textoPlano(datos.correo, 254).toLowerCase();
  datos.nombre = textoPlano(datos.nombre, 120);
  datos.apellidos = textoPlano(datos.apellidos, 120);
  datos.fechaNacimiento = textoPlano(datos.fechaNacimiento, 10);
  datos.telefono = textoPlano(datos.telefono, 30);
  datos.sexoAsignado = textoPlano(datos.sexoAsignado, 40);
  datos.identidad = textoPlano(datos.identidad, 60);
  datos.estado = textoPlano(datos.estado, 60);
  datos.expectativas = textoPlano(datos.expectativas, 80);
  datos.intervenciones = textoPlano(datos.intervenciones, 40);
  datos.consentimiento = textoPlano(datos.consentimiento, 20);

  if (!esCorreoValido(datos.correo)) return 'correo inválido';
  if (!datos.nombre || !datos.apellidos) return 'faltan nombre o apellidos';
  if (datos.consentimiento !== 'Acepto') return 'falta consentimiento';

  const edadCalc = calcularEdad(datos.fechaNacimiento);
  if (edadCalc === null) return 'fecha de nacimiento inválida';
  datos.edad = String(edadCalc);

  const digitosTel = datos.telefono.replace(/\D/g, '');
  if (digitosTel.length < 10 || digitosTel.length > 18) return 'teléfono inválido';

  if (OPCIONES_VALIDAS.sexoAsignado.indexOf(datos.sexoAsignado) === -1) return 'sexo asignado inválido';
  if (OPCIONES_VALIDAS.identidad.indexOf(datos.identidad) === -1) return 'identidad inválida';
  if (OPCIONES_VALIDAS.estado.indexOf(datos.estado) === -1) return 'estado inválido';
  if (OPCIONES_VALIDAS.expectativas.indexOf(datos.expectativas) === -1) return 'expectativas inválidas';

  if (OPCIONES_VALIDAS.expectativasQuirurgicas.indexOf(datos.expectativas) > -1) {
    if (OPCIONES_VALIDAS.intervenciones.indexOf(datos.intervenciones) === -1) return 'intervenciones inválidas';
  } else {
    datos.intervenciones = '';
  }

  const menor14 = edadCalc < 14;
  const adolescente = edadCalc >= 14 && edadCalc < 18;
  const menor = menor14 || adolescente;

  if (menor) {
    datos.lopnna = textoPlano(datos.lopnna, 10);
    if (OPCIONES_VALIDAS.siNo.indexOf(datos.lopnna) === -1) return 'falta confirmación LOPNNA';
  } else {
    datos.lopnna = '';
  }

  if (menor14) {
    datos.acompanamiento = OPCIONES_VALIDAS.acompanamientoSi;
  } else if (adolescente) {
    datos.acompanamiento = textoPlano(datos.acompanamiento, 50);
    if (datos.acompanamiento !== OPCIONES_VALIDAS.acompanamientoSi &&
        datos.acompanamiento !== OPCIONES_VALIDAS.acompanamientoNo) {
      return 'falta opción de acompañamiento';
    }
  } else {
    datos.acompanamiento = '';
  }

  const conRep = menor14 || (adolescente && datos.acompanamiento === OPCIONES_VALIDAS.acompanamientoSi);
  if (conRep) {
    datos.representanteNombre = textoPlano(datos.representanteNombre, 120);
    datos.representanteParentesco = textoPlano(datos.representanteParentesco, 40);
    datos.representanteCedula = textoPlano(datos.representanteCedula, 20);
    datos.representanteTelefono = textoPlano(datos.representanteTelefono, 30);
    datos.representanteCorreo = textoPlano(datos.representanteCorreo, 254).toLowerCase();
    datos.representanteAutoriza = textoPlano(datos.representanteAutoriza, 10);

    if (!datos.representanteNombre) return 'falta nombre del representante';
    if (OPCIONES_VALIDAS.parentesco.indexOf(datos.representanteParentesco) === -1) return 'parentesco inválido';
    if (datos.representanteCedula.replace(/\D/g, '').length < 6) return 'cédula de representante inválida';
    const repTelDig = datos.representanteTelefono.replace(/\D/g, '');
    if (repTelDig.length < 10 || repTelDig.length > 18) return 'teléfono de representante inválido';
    if (datos.representanteCorreo && !esCorreoValido(datos.representanteCorreo)) return 'correo de representante inválido';
    if (datos.representanteAutoriza !== 'Sí') return 'falta autorización del representante';
  } else {
    datos.representanteNombre = '';
    datos.representanteParentesco = '';
    datos.representanteCedula = '';
    datos.representanteTelefono = '';
    datos.representanteCorreo = '';
    datos.representanteAutoriza = '';
  }

  return '';
}

// Columnas de la hoja del formulario → dato de la web. Se reconocen por el título (sin tildes ni mayúsculas);
// la primera regla que coincide gana. Las columnas que no coinciden quedan vacías.
const REGLAS_FORMULARIO = [
  [/marca temporal|timestamp/, 'fechaRegistro'],
  [/direccion de correo/, 'correo'],
  [/correo/, 'correo'],
  [/apellido/, 'apellidos'],
  [/nombre/, 'nombre'],
  [/sexo/, 'sexoAsignado'],
  [/identidad/, 'identidad'],
  [/lopnna/, 'lopnna'],
  [/fecha de nacimiento/, 'fechaNacimiento'],
  [/edad/, 'edad'],
  [/estado/, 'estado'],
  [/telefono/, 'telefono'],
  [/expectativa/, 'expectativas'],
  [/intervenci/, 'intervenciones'],
];

function normalizar(texto) {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function guardarEnHojaDelFormulario(datos) {
  const libro = SpreadsheetApp.openById(HOJA_FORMULARIO);
  const hojas = libro.getSheets().filter(function (h) { return h.getName() !== HOJA && h.getLastColumn() > 0; });
  // La pestaña de respuestas es la que está vinculada al Google Form ("Respuestas de formulario 1").
  // Si no se encuentra así, la que tiene "Marca temporal" y "Apellidos" en la primera fila.
  const hoja = hojas.find(function (h) { return !!h.getFormUrl(); }) ||
    hojas.find(function (h) { return /^(respuestas de formulario|form responses)/.test(normalizar(h.getName())); }) ||
    hojas.find(function (h) {
      const titulos = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(normalizar).join('|');
      return /marca temporal|timestamp/.test(titulos) && /apellido/.test(titulos);
    });
  if (!hoja) return 'no se encontró la pestaña de respuestas';

  const titulos = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
  const fila = titulos.map(function (titulo) {
    const t = normalizar(titulo);
    const regla = REGLAS_FORMULARIO.find(function (r) { return r[0].test(t); });
    if (!regla) return '';
    return regla[1] === 'fechaRegistro' ? new Date() : limpiar(datos[regla[1]], COMO_TEXTO.indexOf(regla[1]) > -1);
  });
  hoja.appendRow(fila);
  return 'ok';
}

/* ---------- Búsqueda de registros previos ---------- */

function ultimos4(telefono) {
  const d = String(telefono || '').replace(/\D/g, '');
  return d.length >= 4 ? d.slice(-4) : '';
}

// ¿Algún número del texto termina en esos 4 dígitos? (hay celdas con dos teléfonos)
function telefonoCoincide(texto, tel4) {
  if (!/^\d{4}$/.test(String(tel4 || ''))) return false;
  const limpio = String(texto || '').replace(/[\s\-().]/g, '');
  return new RegExp(tel4 + '(?!\\d)').test(limpio);
}

// Busca en esta hoja y en la del formulario. Devuelve si coincide el correo y si coincide correo + teléfono.
// soloDondeGuarda: al guardar, cada Apps Script mira solo la hoja donde él escribe. Si mirara también
// la del otro, el que responde segundo vería la fila del primero y no guardaría la suya.
function buscarRegistro(correo, tel4, soloDondeGuarda) {
  const buscado = String(correo || '').trim().toLowerCase();
  const resultado = { correo: false, completo: false };
  if (!buscado) return resultado;

  const activo = SpreadsheetApp.getActiveSpreadsheet();
  const esFormulario = !!HOJA_FORMULARIO && activo.getId() === HOJA_FORMULARIO;
  const hojas = [];
  const propia = activo.getSheetByName(HOJA);
  if (propia && !(soloDondeGuarda && esFormulario)) hojas.push(propia);
  if (HOJA_FORMULARIO && (!soloDondeGuarda || esFormulario)) {
    try {
      SpreadsheetApp.openById(HOJA_FORMULARIO).getSheets().forEach(function (h) { hojas.push(h); });
    } catch (err) { /* sin acceso a la hoja del formulario */ }
  }

  hojas.forEach(function (hoja) {
    if (resultado.completo || hoja.getLastRow() < 2) return;
    const valores = hoja.getDataRange().getValues();
    const titulos = valores[0].map(normalizar);
    const colsCorreo = [], colsTel = [];
    titulos.forEach(function (t, i) {
      if (/correo/.test(t)) colsCorreo.push(i);
      if (/telefono/.test(t)) colsTel.push(i);
    });
    for (let f = 1; f < valores.length && !resultado.completo; f++) {
      const fila = valores[f];
      const mismoCorreo = colsCorreo.some(function (i) { return String(fila[i]).trim().toLowerCase() === buscado; });
      if (!mismoCorreo) continue;
      resultado.correo = true;
      if (colsTel.some(function (i) { return telefonoCoincide(fila[i], tel4); })) resultado.completo = true;
    }
  });
  return resultado;
}

function limiteGlobal() {
  const cache = CacheService.getScriptCache();
  const minuto = Math.floor(Date.now() / 60000);
  const clave = 'g:' + minuto;
  const total = Number(cache.get(clave) || 0) + 1;
  cache.put(clave, String(total), 120);
  return total <= MAX_PETICIONES_GLOBAL_MIN;
}

function limiteDeIntentos(prefijo, correo, max) {
  const cache = CacheService.getScriptCache();
  const clave = prefijo + ':' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(correo || '').trim().toLowerCase()));
  const intentos = Number(cache.get(clave) || 0) + 1;
  cache.put(clave, String(intentos), 3600);
  return intentos <= max;
}

// Texto plano, máximo 500 caracteres, sin caracteres de control ni fórmulas (Formula / CSV Injection).
// comoTexto: el apóstrofo inicial hace que la hoja lo guarde tal cual (no se ve en la celda).
function limpiar(valor, comoTexto) {
  if (valor === undefined || valor === null) return '';
  let texto = Array.isArray(valor) ? valor.join(', ') : String(valor);
  texto = texto.replace(/[\x00-\x1F\x7F]/g, ' ').slice(0, 500).trim();
  return texto && (comoTexto || /^\s*[=+\-@\t\r]/.test(texto)) ? "'" + texto : texto;
}

/* ---------- Estadísticas para el panel privado ---------- */

const ZONA_HORARIA = 'America/Caracas';

// Ejecuta esta función UNA vez desde el editor (elígela arriba y pulsa ▶ Ejecutar).
// Crea la clave y la muestra en el "Registro de ejecución": cópiala en Vercel como
// APPS_SCRIPT_ESTADISTICAS_CLAVE. Si la vuelves a ejecutar, la clave anterior deja de servir.
function crearClaveEstadisticas() {
  const clave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('CLAVE_ESTADISTICAS', clave);
  Logger.log('Clave para Vercel (APPS_SCRIPT_ESTADISTICAS_CLAVE): ' + clave);
  return clave;
}

function claveEstadisticasValida(clave) {
  const guardada = PropertiesService.getScriptProperties().getProperty('CLAVE_ESTADISTICAS');
  if (!guardada) return false;
  const a = String(clave || '');
  if (a.length !== guardada.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ guardada.charCodeAt(i);
  return diferencia === 0;
}

// La pestaña de respuestas del Google Form tiene a todas las personas: las del formulario
// y las de la web (el Apps Script del formulario viejo también escribe ahí).
function hojaDeRespuestas() {
  const libro = HOJA_FORMULARIO ? SpreadsheetApp.openById(HOJA_FORMULARIO) : SpreadsheetApp.getActiveSpreadsheet();
  const hojas = libro.getSheets().filter(function (h) { return h.getName() !== HOJA && h.getLastColumn() > 0; });
  return hojas.find(function (h) { return !!h.getFormUrl(); }) ||
    hojas.find(function (h) { return /^(respuestas de formulario|form responses)/.test(normalizar(h.getName())); }) ||
    libro.getSheetByName(HOJA);
}

function estadisticas(clave, diasPedidos) {
  if (!claveEstadisticasValida(clave)) {
    Utilities.sleep(500);
    return { ok: false, error: 'clave incorrecta o sin crear' };
  }
  const hoja = hojaDeRespuestas();
  if (!hoja) return { ok: false, error: 'no se encontró la pestaña de respuestas' };

  const valores = hoja.getDataRange().getValues();
  const titulos = (valores[0] || []).map(normalizar);
  function columna(regla, evitar) {
    return titulos.findIndex(function (t) { return regla.test(t) && !(evitar && evitar.test(t)); });
  }
  const col = {
    fecha: columna(/marca temporal|timestamp|fecha de registro/),
    nacimiento: columna(/fecha de nacimiento/),
    edad: columna(/edad/, /representante/),
    identidad: columna(/identidad/),
    sexo: columna(/sexo/),
    estado: columna(/estado/, /representante/),
    intervenciones: columna(/intervenci/),
  };

  const dias = [7, 30, 90, 365].indexOf(Number(diasPedidos)) > -1 ? Number(diasPedidos) : 30;
  const ahora = new Date();
  const hoy = Utilities.formatDate(ahora, ZONA_HORARIA, 'yyyy-MM-dd');
  const limite7 = new Date(ahora.getTime() - 7 * 864e5);
  const limite30 = new Date(ahora.getTime() - 30 * 864e5);
  const limiteRango = new Date(ahora.getTime() - dias * 864e5);
  const limiteAnterior = new Date(ahora.getTime() - 2 * dias * 864e5);

  const porMes = {}, porDia = {}, identidad = {}, sexo = {}, estado = {}, edades = {}, intervenciones = {};
  let total = 0, ultimos7 = 0, ultimos30 = 0, enRango = 0, rangoAnterior = 0, menores = 0, mesActual = 0;
  const mesHoy = hoy.slice(0, 7);

  function sumar(mapa, valor) {
    const texto = String(valor === undefined || valor === null ? '' : valor).trim();
    const llave = texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : 'Sin dato';
    mapa[llave] = (mapa[llave] || 0) + 1;
  }

  for (let f = 1; f < valores.length; f++) {
    const fila = valores[f];
    if (!fila.some(function (v) { return v !== '' && v !== null; })) continue;
    total++;

    const fecha = col.fecha > -1 && fila[col.fecha] instanceof Date ? fila[col.fecha] : null;
    if (fecha) {
      const mes = Utilities.formatDate(fecha, ZONA_HORARIA, 'yyyy-MM');
      porMes[mes] = (porMes[mes] || 0) + 1;
      if (mes === mesHoy) mesActual++;
      if (fecha >= limite7) ultimos7++;
      if (fecha >= limite30) ultimos30++;
      if (fecha >= limiteRango) {
        enRango++;
        const dia = Utilities.formatDate(fecha, ZONA_HORARIA, 'yyyy-MM-dd');
        porDia[dia] = (porDia[dia] || 0) + 1;
      } else if (fecha >= limiteAnterior) {
        rangoAnterior++;
      }
    }

    // Edad: la columna "edad" o, si no hay, la calculada con la fecha de nacimiento
    const numeroEdad = col.edad > -1 ? String(fila[col.edad]).match(/\d+/) : null;
    let edad = numeroEdad ? parseInt(numeroEdad[0], 10) : NaN;
    if (isNaN(edad) && col.nacimiento > -1 && fila[col.nacimiento] instanceof Date) {
      edad = Math.floor((ahora - fila[col.nacimiento]) / (365.25 * 864e5));
    }
    let grupo = 'Sin dato';
    if (!isNaN(edad) && edad > 0 && edad < 100) {
      if (edad < 18) { grupo = 'Menos de 18'; menores++; }
      else if (edad < 25) grupo = '18 a 24';
      else if (edad < 35) grupo = '25 a 34';
      else if (edad < 45) grupo = '35 a 44';
      else grupo = '45 o más';
    }
    edades[grupo] = (edades[grupo] || 0) + 1;

    if (col.identidad > -1) sumar(identidad, fila[col.identidad]);
    if (col.sexo > -1) sumar(sexo, fila[col.sexo]);
    if (col.estado > -1) sumar(estado, fila[col.estado]);
    if (col.intervenciones > -1) {
      String(fila[col.intervenciones] || '').split(/,\s+(?=[A-ZÁÉÍÓÚÑ])/).forEach(function (op) {
        if (op.trim()) sumar(intervenciones, op);
      });
    }
  }

  function ordenar(mapa, maximo) {
    const lista = Object.keys(mapa).map(function (k) { return { nombre: k, valor: mapa[k] }; })
      .sort(function (a, b) { return b.valor - a.valor; });
    if (lista.length <= maximo) return lista;
    const resto = lista.slice(maximo - 1).reduce(function (a, x) { return a + x.valor; }, 0);
    return lista.slice(0, maximo - 1).concat([{ nombre: 'Otros', valor: resto }]);
  }

  // Últimos 12 meses, con ceros donde no hubo registros
  const meses = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 15);
    const m = Utilities.formatDate(d, ZONA_HORARIA, 'yyyy-MM');
    meses.push({ mes: m, valor: porMes[m] || 0 });
  }
  const diasLista = [];
  for (let i = dias - 1; i >= 0; i--) {
    const d = Utilities.formatDate(new Date(ahora.getTime() - i * 864e5), ZONA_HORARIA, 'yyyy-MM-dd');
    diasLista.push({ fecha: d, valor: porDia[d] || 0 });
  }
  const ordenEdades = ['Menos de 18', '18 a 24', '25 a 34', '35 a 44', '45 o más', 'Sin dato'];

  return {
    ok: true,
    estadisticas: {
      hoja: hoja.getName(),
      dias: dias,
      total: total,
      ultimos7: ultimos7,
      ultimos30: ultimos30,
      mesActual: mesActual,
      enRango: enRango,
      rangoAnterior: rangoAnterior,
      menores: menores,
      porMes: meses,
      porDia: diasLista,
      edades: ordenEdades.filter(function (g) { return edades[g]; }).map(function (g) { return { nombre: g, valor: edades[g] }; }),
      identidad: ordenar(identidad, 8),
      sexo: ordenar(sexo, 5),
      estado: ordenar(estado, 10),
      intervenciones: ordenar(intervenciones, 10),
    },
  };
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
