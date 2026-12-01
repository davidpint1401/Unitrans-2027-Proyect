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
const MAX_INTENTOS_POR_HORA = 8;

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
    const datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Campo trampa para bots: las personas no lo ven ni lo llenan
    if (datos.sitioWeb) return respuesta({ ok: true });

    // Acceso de quien ya tiene registro: correo + últimos 4 dígitos del teléfono
    if (datos.accion === 'verificar') {
      if (!limiteDeIntentos(datos.correo)) return respuesta({ ok: false, error: 'demasiados intentos' });
      const tel4 = String(datos.telefono4 || '').replace(/\D/g, '').slice(-4);
      return respuesta({ ok: true, registrado: buscarRegistro(datos.correo, tel4).completo });
    }

    if (!datos.nombre || !datos.correo) return respuesta({ ok: false, error: 'faltan datos' });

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

    // El aviso es opcional: si falla (p. ej. por el límite diario de correos de Google), el registro
    // ya está guardado y se responde ok. Si no, la persona reintentaría y quedaría duplicado.
    if (CORREO_AVISO) {
      try {
        MailApp.sendEmail({
          to: CORREO_AVISO,
          subject: 'Nuevo registro en la web: ' + limpiar(datos.nombre),
          body: 'Hay un registro nuevo en la web de la Fundación Unitrans.\n\n' +
            'Revísalo en la hoja "' + HOJA + '":\n' + libro.getUrl(),
        });
      } catch (err) {
        console.warn('No se pudo enviar el aviso por correo: ' + err);
      }
    }
    return respuesta({ ok: true, hojaFormulario: copiaFormulario });
  } catch (err) {
    return respuesta({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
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

function limiteDeIntentos(correo) {
  const cache = CacheService.getScriptCache();
  const clave = 'v:' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(correo || '').trim().toLowerCase()));
  const intentos = Number(cache.get(clave) || 0) + 1;
  cache.put(clave, String(intentos), 3600);
  return intentos <= MAX_INTENTOS_POR_HORA;
}

// Texto plano, máximo 500 caracteres, y sin fórmulas (evita que una respuesta como "=..." se ejecute en la hoja).
// comoTexto: el apóstrofo inicial hace que la hoja lo guarde tal cual (no se ve en la celda).
function limpiar(valor, comoTexto) {
  if (valor === undefined || valor === null) return '';
  let texto = Array.isArray(valor) ? valor.join(', ') : String(valor);
  texto = texto.slice(0, 500).trim();
  return texto && (comoTexto || /^[=+\-@]/.test(texto)) ? "'" + texto : texto;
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
