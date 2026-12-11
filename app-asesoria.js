/* Fundación Unitrans — Módulo de Asesoría Paga Exclusiva en Unitrans App
 *
 * Características:
 * - Bloqueado hasta aprobación de pago por David Pinto (15.000 Bs / $10 USDT).
 * - Personalizado por ruta (FTM / MTF / No binario) y ubicación (Caracas / Puede viajar / Fuera de Caracas).
 * - Recordatorio de cita de asesoría (.ics + integración con Citas médicas de la App).
 * - Chat amplio (con botón Pantalla grande), texto + notas de voz (MediaRecorder).
 * - Historial permanente: incluso al finalizar la asesoría, el usuario siempre puede releer
 *   el chat completo y volver a escuchar todos los audios.
 * - Tono cálido y cercano de David Pinto, recordando antes de empezar la duración mínima
 *   de 60 minutos (flexible según dudas), preguntando siempre si hay dudas y cerrando con
 *   un mensaje súper motivador y lleno de felicitaciones.
 */
(function () {
  'use strict';

  var root = document.getElementById('app-asesoria-root');
  if (!root) return;

  var REG_KEY = 'unitrans-registro';
  var LOCAL_DB = 'unitrans-asesoria-local-v1';
  var STORE_SESSIONS = 'sessions';
  var $ = function (id) { return document.getElementById(id); };

  var esEnCaracas = function (loc) {
    return loc === 'Caracas' || loc === 'Puede viajar a Caracas';
  };

  var construirBienvenidaPaso1 = function (s) {
    var nombre = (s && s.user_name) ? s.user_name : 'bienvenidx';
    return '¡Hola ' + nombre + '! Antes de empezar quiero recordarte algo muy importante: esta sesión tiene un tiempo mínimo de 60 minutos, pero puede ser un poquito más o un poquito menos dependiendo de todas las dudas que tengas. Aquí no hay apuro, mi interés es que salgas con todo clarísimo.\n\n' +
      '¡Bienvenidx a tu espacio de asesoría en Fundación Unitrans! Soy David Pinto, hombre trans, director de la Fundación y llevo 8 años en este camino. Vamos a recorrer tu ruta paso a paso (1. Psicología y aval · 2. Salud sexual y reproductiva · 3. Endocrinología y convenios · 4. Cirugía opcional, SAIME y cuidados seguros) y al final de cada paso me cuentas todas tus preguntas.\n\n' +
      'Empecemos con el PASO 1 · Acompañamiento Psicológico y Aval:\n' +
      '• Necesitas un mínimo de 4 sesiones de acompañamiento psicológico (pueden ser más según tu ritmo e historia, porque es un espacio para sentir seguridad antes de cambios médicos que pueden ser irreversibles).\n' +
      '• Puedes hacerlo con cualquiera de los 4 psicólogos activos de nuestra red ($20 por sesión, modalidad online, capacitados por nuestra coordinadora Lic. Camila Khatcherian) o con tu propio psicólogo o psicóloga externa.\n' +
      '• ¿Por qué es tan clave este documento? Oficialmente es un informe psicológico médico-legal emitido por un profesional colegiado en Venezuela (en Unitrans le decimos "aval" para hacerlo más cercano). Como en Venezuela aún no hay ley de identidad de género, este aval funciona como tu "cédula médica": es el único documento legal que respalda tu identidad.\n' +
      '• Si ya tienes o tramitas tu aval con un psicólogo externo, asegúrate de que incluya obligatoriamente: 1) tu nombre legal, 2) tu nombre/identidad autopercibida, 3) el término clínico "disforia de género" y sello húmedo.\n' +
      '• Consejo mío de oro: apenas tengas tu aval, guárdalo siempre en digital en tu teléfono como respaldo ante cualquier situación incómoda con un ente del Estado.\n' +
      '• Nota sobre orden y tiempos: no podemos saltarnos pasos, pero sí puedes hacer pasos en simultáneo (por ejemplo, avanzar con psicología mientras vas a tu 1era consulta de endocrinología, sabiendo que para la 2da consulta sí te pedirán el aval y los exámenes).\n\n' +
      'Cuéntame con confianza (puedes escribirme o grabarme una nota de voz): ¿ya tienes aval psicológico, estás yendo a terapia o empiezas desde cero? ¿Tienes alguna duda sobre este Paso 1 antes de avanzar?';
  };

  var construirPaso2 = function (s) {
    var enCcs = esEnCaracas(s.location);
    var ruta = s.ruta || 'General';

    if (ruta === 'FTM') {
      var dondeFtm = enCcs
        ? 'Como estás en Caracas (o puedes venir a Caracas), cuentas directamente con nuestra ginecóloga aliada, la Dra. Fabiola Galviz (especialista en ginecología y fertilidad humana). Tiene dos modalidades: en PLAFAM los jueves (con las tarifas publicadas en la web de PLAFAM, pestaña Combos) o en su consultorio privado (cita previa al +58 414-2835278).'
        : 'Como estás fuera de Caracas (' + (s.location || 'otro estado') + '), te lo aclaro con total honestidad: la Dra. Fabiola Galviz atiende presencialmente en Caracas (en PLAFAM y en su consultorio privado). Como estos exámenes físicos son presenciales, te tocará buscar un/a ginecólogo/a de confianza en tu ciudad o estado para hacerte este chequeo anual completo y llevar los resultados a tu endocrinóloga.';

      return '¡Excelente, avancemos al PASO 2 · Salud Sexual y Reproductiva (Ruta FTM · Ginecología)!\n\n' +
        'Aunque nuestra meta sea vernos y vivir plenamente como los hombres que somos, nuestro sexo asignado al nacer requiere cuidados preventivos anuales muy importantes:\n' +
        '• ' + dondeFtm + '\n' +
        '• ¿Qué incluye exactamente tu chequeo ginecológico anual?\n' +
        '  1) Consulta ginecológica (abrir historia clínica y revisar antecedentes familiares).\n' +
        '  2) Citología (muestra del canal vaginal y cuello del útero).\n' +
        '  3) Ecografía: eco transvaginal si ya has tenido relaciones sexuales con penetración, o eco pélvico si no has tenido penetración.\n' +
        '  4) Eco mamario (para revisar la glándula mamaria mientras tengas tejido mamario; la mamografía aplica a partir de los 40 años).\n' +
        '  5) Densitometría ósea (para evaluar la densidad y salud de tus huesos durante tu proceso con testosterona).\n' +
        '• Punto vital sobre anticoncepción: ¡la testosterona NO es un método anticonceptivo! Mientras tengas útero y ovarios, tu cuerpo puede seguir ovulando. Si eres un hombre trans gay o bisexual (o te relacionas con personas con capacidad fecundante) y no deseas embarazo, conversa en ginecología sobre un método anticonceptivo SIN hormonas.\n\n' +
        '¿Te quedó alguna duda sobre estos exámenes ginecológicos, sobre cómo prepararte o sobre dónde hacértelos? Pregúntame todo lo que necesites antes de pasar al Paso 3.';
    }

    if (ruta === 'MTF') {
      var dondeMtf = enCcs
        ? 'Como estás en Caracas (o puedes venir a Caracas), nosotros no tenemos urólogo propio dentro de la Fundación, pero te canalizamos directamente a través de nuestro convenio con el equipo de urología de PLAFAM (sede Los Símbolos o la sede que te quede más cercana).'
        : 'Como estás fuera de Caracas (' + (s.location || 'otro estado') + '), te aclaro que nuestro convenio urológico directo con PLAFAM funciona principalmente en sus sedes de Caracas (como Los Símbolos); si hay sede de PLAFAM en tu estado puedes consultar allí, o buscar un urólogo de confianza en tu ciudad para realizarte este mismo chequeo anual.';

      return '¡Excelente, avancemos al PASO 2 · Salud Sexual y Reproductiva (Ruta MTF · Urología)!\n\n' +
        'Cuidar nuestra salud biológica antes y durante la terapia hormonal es clave para transicionar seguras:\n' +
        '• ' + dondeMtf + '\n' +
        '• ¿Qué incluye tu chequeo urológico anual?\n' +
        '  1) Consulta de urología e historia clínica.\n' +
        '  2) Evaluaciones prostática y uretral según lo que te indique el/la especialista.\n' +
        '  3) Eco testicular una vez al año (es el estudio más importante de este control).\n' +
        '• Punto vital sobre anticoncepción y cuidado: la terapia hormonal feminizante tampoco es un método anticonceptivo. Si te relacionas con mujeres o personas con capacidad de gestar y no buscan embarazo, deben usar método anticonceptivo o protección; y siempre preservativo para prevención de ITS.\n\n' +
        '¿Tienes alguna pregunta sobre este control urológico o cómo gestionarlo? Cuéntame y cuando te sientas lista pasamos al Paso 3.';
    }

    return '¡Excelente, avancemos al PASO 2 · Salud Sexual y Reproductiva!\n\n' +
      'Como persona no binaria (o si aún estás definiendo tu enfoque), tienes exactamente las mismas condiciones que todes en la Fundación. El chequeo anual se adapta a tu anatomía biológica:\n' +
      '• Si requieres control ginecológico: historia clínica, citología, eco transvaginal (si hubo penetración) o pélvico (si no), eco mamario y densitometría ósea. ' +
      (enCcs ? 'En Caracas te atiende nuestra aliada Dra. Fabiola Galviz (PLAFAM los jueves o consultorio privado).' : 'Al estar fuera de Caracas, puedes hacerte estos mismos estudios con un/a ginecólogo/a de confianza en tu ciudad.') + '\n' +
      '• Si requieres control urológico: consulta de urología, evaluación prostática/uretral según indicación y eco testicular anual (' +
      (enCcs ? 'canalizado vía convenio con PLAFAM Los Símbolos o la sede más cercana).' : 'con un urólogo local o sede PLAFAM de tu estado).') + '\n' +
      '• Recuerda que ninguna terapia hormonal sustituye un método anticonceptivo.\n\n' +
      '¿Tienes alguna duda sobre este paso antes de pasar a Endocrinología y Hormonas?';
  };

  var construirPaso3 = function (s) {
    var enCcs = esEnCaracas(s.location);
    var ruta = s.ruta || 'General';

    var introLabs = enCcs
      ? '• Laboratorios en Caracas con convenio: puedes agendar cita gratuita en VIHvos (vihvosapp.com/ingreso) para recibir orden sellada y pagar tarifa preferencial en CEBLAB o ELVILAB (VIHvos también ofrece pruebas gratuitas de VIH/sífilis y PrEP); también tenemos Laboratorio Clínico Corona (WhatsApp 0414-7272111) y PLAFAM (20 números en la mañana). Igual, si consigues un laboratorio más económico, hazlo donde mejor ahorres.'
      : '• Laboratorios fuera de Caracas: nuestros convenios físicos (CEBLAB, ELVILAB, Corona, PLAFAM Caracas) están en la capital, así que te recomiendo buscar el laboratorio más económico y confiable en tu ciudad para hacerte exactamente los exámenes que ordene la endocrinóloga.';

    var detalleRuta = '';
    if (ruta === 'MTF') {
      detalleRuta = '• Especialistas autorizadas para el convenio MTF (MUY IMPORTANTE): para acceder al convenio económico de Metzi en PLAFAM debes atenderte ÚNICAMENTE con la Dra. Teresa Rossamando ($40 presencial · $30 online a tasa BCV · consulta pública lun/vie en Caracas) o con la Dra. Dora Millar ($60 presencial). El aval del Dr. Freddy Salazar NO está autorizado para el convenio de mujeres trans.\n' +
        '• Esquemas habituales MTF (WPATH SOC-8): Valerato de Estradiol 5 mg (2 veces al mes) o Cipionato de Estradiol 5 mg + Espironolactona (25 mg–100 mg).\n' +
        '• Compra de hormonas: ' + (enCcs
          ? 'cuando ya tengas tus 3 documentos (aval psicológico + informe + récipe), me los envías para prepararte el récipe especial del convenio con PLAFAM (recuerda que el retiro de Metzi en PLAFAM Caracas es estrictamente personal). También puedes comparar precios BCV del día en Farmatodo, Badan y Locatel directo aquí en Unitrans App.'
          : 'el retiro por convenio en PLAFAM Caracas es personal; si estás fuera de Caracas y no puedes viajar, con el récipe de la consulta online de la Dra. Teresa Rossamando puedes comprar Mesigyna y Espironolactona en Farmatodo, Badan o Locatel (puedes ver sus precios actualizados en tu pestaña Hormonas).');
    } else if (ruta === 'FTM') {
      detalleRuta = '• Especialistas para FTM: puedes atenderte con la Dra. Teresa Rossamando ($40 presencial · $30 online tasa BCV · consulta pública lun/vie), Dra. Dora Millar ($60 presencial) o Dr. Freddy Salazar ($30 presencial u online · pública viernes). Si estás fuera de Caracas, la modalidad online con Dra. Teresa o Dr. Freddy funciona perfecto.\n' +
        '• Esquemas habituales FTM (WPATH SOC-8): Enantato de Testosterona 250 mg (Enanbolic, cada 21 días) o Undecanoato de Testosterona 1000 mg / 4 ml (Testobolic, cada 2–3 meses).\n' +
        '• Envíos nacionales y convenio FTM (Droguería Divacún): funciona con los mismos requisitos. Cuando ya tengas tus 3 documentos (aval psicológico + informe médico + récipe), me escribes para hacerte el enlace oficial con Droguería Divacún (envíos a todo el país) o comparas precios BCV del día en Farmatodo, Badan y Suplementos Venezuela directo en tu App.';
    } else {
      detalleRuta = '• Especialistas: Dra. Teresa Rossamando (presencial/online/pública), Dra. Dora Millar (presencial) y Dr. Freddy Salazar (presencial/online/pública — nota: no autorizado para convenio MTF en PLAFAM).\n' +
        '• Al tener tus 3 documentos (aval + informe + récipe), me avisas para gestionar el enlace al convenio que corresponda (PLAFAM en MTF o Droguería Divacún con envíos nacionales en FTM).';
    }

    return '¡Genial! Vamos ahora al PASO 3 · Evaluación Endocrinológica (2 consultas), Laboratorios y Convenios:\n\n' +
      '• Cómo funcionan las 2 consultas:\n' +
      '  1) Primera consulta: historia clínica completa, examen físico, revisión de antecedentes familiares (tiroides, hígado/problemas hepáticos, temas hormonales) y orden de exámenes de laboratorio.\n' +
      '  2) Segunda consulta: revisan todos tus exámenes, tu aval psicológico y tu control del Paso 2. Si algún valor sale alterado, NO significa que no puedas transicionar: primero se trata médicamente lo que haga falta (puede tomar unos meses) y después inicias tu TRH con total seguridad. Si todo está en orden, recibes tu informe y récipe.\n' +
      introLabs + '\n' +
      detalleRuta + '\n' +
      '• Controles posteriores (WPATH SOC-8): cada 3 meses durante el primer año y luego cada 6 a 12 meses.\n\n' +
      '¿Qué dudas tienes sobre las consultas de endocrinología, los laboratorios o los convenios antes de pasar al último paso?';
  };

  var construirPaso4 = function (s) {
    var ruta = s.ruta || 'General';
    var cirugiaDetalle = ruta === 'FTM'
      ? '• Cirugía FTM en Venezuela (opcional · Dr. Juan Carlos Blanco, cirujano plástico y maxilofacial): mastectomía bilateral (periareolar o convencional; la técnica exacta la define el cirujano en consulta según tu anatomía), masculinización torácica, lipoescultura masculina/marcación abdominal, procedimientos faciales y rinoplastia.\n' +
        '• Tip súper importante mío para mastectomía: además de cumplir mínimo 6 meses en TRH, entrena pecho/pectorales en gimnasio al menos 6 meses antes de operarte (y síguelo haciendo después) para desarrollar el músculo pectoral y lograr un resultado mucho mejor.\n' +
        '• Modalidades: pública en el Hospital Vargas de Caracas (cirugía gratuita colaborando con insumos/equipos, mínimo 6 meses de TRH, informe psicológico < 1 año, controles al día y cita de anestesiología en archivo del hospital) o privada directo con el Dr. Blanco (el monto lo define únicamente él según cada cuerpo; como referencia muy aproximada de experiencia previa, contempla cerca de $3.000 si buscas privada).\n' +
        '• Faloplastia: no se realiza en Venezuela. Tenemos enlace con el Dr. Javier Belinky en Argentina (son procedimientos muy costosos de ~5 cirugías con estadía allá; es 100% personal y no todos queremos llegar a ese punto).'
      : ruta === 'MTF'
        ? '• Cirugía MTF en Venezuela (opcional · Dr. Juan Carlos Blanco, cirujano plástico y maxilofacial): mamoplastia de aumento, feminización y armonización facial (quirúrgica y sin cirugía) y otros procedimientos estéticos feminizantes.\n' +
          '• Modalidades: pública en el Hospital Vargas de Caracas (operación gratuita colaborando con insumos/equipos; requisitos: mínimo 6 meses de TRH, informe psicológico < 1 año, controles al día y cita de anestesiología) o consulta privada directo con el Dr. Blanco.\n' +
          '• Vaginoplastia / reasignación genital: no se realiza en Venezuela; te canalizamos con el Dr. Javier Belinky en Argentina (requiere preparación con tiempo, presupuesto elevado y una estadía de unos 3 meses allá).'
        : '• Cirugía estética corporal en Venezuela (opcional · Dr. Juan Carlos Blanco, cirujano plástico y maxilofacial): mastectomía bilateral, mamoplastia de aumento, masculinización/feminización facial y armonización (pública en Hospital Vargas colaborando con insumos o privada). En personas no binarias el requisito de 6 meses de TRH puede evaluarse según cada caso. Reasignación genital: enlace con el Dr. Javier Belinky en Argentina.';

    return '¡Llegamos al PASO 4 · Cirugía (opcional), Derechos SAIME y Cuidados Seguros de TRH!\n\n' +
      cirugiaDetalle + '\n\n' +
      '• Tus derechos legales y SAIME en Venezuela:\n' +
      '  – Aún NO es legal cambiar el nombre en la cédula con el aval psicológico.\n' +
      '  – Pero es COMPLETAMENTE ILEGAL que en el SAIME te exijan cambiar tu apariencia física o expresión de género para la foto de tu cédula o pasaporte. Tienes derecho a tomarte la foto con tu apariencia actual (femenina o masculina).\n' +
      '• Cuidados clave al aplicar tus hormonas (WPATH SOC-8 / UCSF):\n' +
      '  – Jamás te automediques ni aumentes dosis por tu cuenta (no acelera cambios y aumenta riesgos de salud).\n' +
      '  – Inyecciones IM seguras: rota siempre los sitios (cadera lateral ventroglútea o muslo externo), lava tus manos, deja secar el alcohol, usa una aguja para cargar y otra nueva estéril para aplicar y nunca reutilices agujas.\n' +
      '  – Si usas Undecanoato 1000 mg / 4 ml (Testobolic): NO se autoaplica en casa; debe aplicarlo personal de salud profundamente en el glúteo, muy despacio (~2 min) con 30 minutos de observación.\n' +
      '  – En MTF (Estradiol + Espironolactona) evita fumar/nicotina y controla potasio y riñón; en FTM controla hemoglobina/hematocrito.\n' +
      '  – Acude a urgencias si presentas tos brusca o falta de aire justo tras inyectarte, hinchazón/dolor súbito en una pierna, dolor de pecho o signos de infección.\n\n' +
      '¿Qué dudas finales te quedaron sobre cirugía, SAIME, cuidados o cualquier parte de tu ruta? Pregúntame lo que quieras, estoy aquí para ti.';
  };

  var construirCierreMotivador = function (s) {
    var nombre = (s && s.user_name) ? s.user_name : 'corazón';
    return '¡Muchísimas felicidades, ' + nombre + '! Quiero tomarte un momento para aplaudirte de corazón por haber dado este paso tan valiente y hermoso por ti y por tu bienestar.\n\n' +
      'Sé de primera mano lo que se siente empezar este camino, las dudas y la emoción que trae consigo, y quiero que te quedes con esta certeza: NO estás solx. Tienes una comunidad entera y a Fundación Unitrans acompañándote, queriéndote y apoyándote en cada etapa, a tu propio ritmo y sin presiones.\n\n' +
      'Recuerda que todo este chat y cada audio quedan guardados aquí en tu Unitrans App para siempre, por si algún día se te olvida un paso, un examen o un consejo y quieres volver a revisarlo. También puedes llevar tus dosis, precios BCV y recordatorios médicos en las demás pestañas.\n\n' +
      'Te deseo el mayor de los éxitos, muchísima salud, paz y felicidad en este camino hacia ser cada día más tú. ¡Un abrazo enorme y cuenta siempre conmigo! — David Pinto · Fundación Unitrans.';
  };

  var state = {
    mode: 'checking',
    uid: null,
    session: null,
    pollTimer: null,
    recorder: null,
    audioChunks: [],
    recordStart: 0,
    recordTimer: null,
    comprobanteDataUrl: ''
  };

  var leerUid = function () {
    try {
      var raw = localStorage.getItem(REG_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return (obj && obj.uid) || 'local-default';
    } catch (e) {
      return null;
    }
  };

  var hoyIso = function () {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  var setStatus = function (el, msg, isError) {
    if (!el) return;
    el.className = 'form-status' + (isError ? ' is-error' : '');
    el.textContent = msg || '';
  };

  var formatHora = function (iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('es-VE', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
    } catch (e) { return ''; }
  };

  /* ---------- Generador .ics para recordatorio de asesoría ---------- */
  var descargarIcsAsesoria = function (session) {
    if (!session || !session.preferred_datetime) return;
    var parts = String(session.preferred_datetime).split(' ');
    var fecha = parts[0] || hoyIso();
    var hora = parts[1] || '14:00';
    var dClean = fecha.replace(/-/g, '');
    var hParts = hora.split(':').map(Number);
    var dtStart = dClean + 'T' + String(hParts[0] || 14).padStart(2, '0') + String(hParts[1] || 0).padStart(2, '0') + '00';
    var endH = (hParts[0] || 14) + 1;
    var dtEnd = dClean + 'T' + String(endH).padStart(2, '0') + String(hParts[1] || 0).padStart(2, '0') + '00';
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

    var ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Fundacion Unitrans//Unitrans App//ES',
      'BEGIN:VEVENT',
      'UID:asesoria-' + session.id + '@fundacionunitrans.vercel.app',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=America/Caracas:' + dtStart,
      'DTEND;TZID=America/Caracas:' + dtEnd,
      'SUMMARY:Asesoría Fundación Unitrans con David Pinto (mín. 60 min)',
      'DESCRIPTION:Tu sesión personalizada paso a paso dentro de Unitrans App (ruta ' + (session.ruta || '') + ').',
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      'DESCRIPTION:Mañana tienes tu asesoría con David Pinto en Unitrans App',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:En 1 hora inicia tu asesoría con David Pinto en Unitrans App',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'asesoria-unitrans-' + fecha + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  };

  /* ---------- IndexedDB local compartido con /admin.html para pruebas sin backend ---------- */
  var openLocalDb = function () {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(LOCAL_DB, 1);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  };

  var localGetAllSessions = function () {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_SESSIONS, 'readonly');
        var req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = function () { db.close(); resolve(req.result || []); };
        req.onerror = function () { db.close(); resolve([]); };
      });
    }).catch(function () { return []; });
  };

  var localSaveSession = function (session) {
    return openLocalDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).put(session);
        tx.oncomplete = function () { db.close(); resolve(session); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  };

  /* ---------- Detección de modo (API Producción vs Prueba Local) ---------- */
  var detectarYRecargar = function () {
    state.uid = leerUid();
    if (!state.uid) return Promise.resolve();

    return fetch('/api/asesoria?uid=' + encodeURIComponent(state.uid), { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404 || r.status === 501 || r.status === 503) throw new Error('local-mode');
        if (!r.ok) throw new Error('api-error');
        return r.json();
      })
      .then(function (data) {
        if (!data || data.backendReady === false) throw new Error('local-mode');
        state.mode = 'api';
        state.session = data.session || null;
        mostrarNotaModo(false);
        renderView();
      })
      .catch(function () {
        state.mode = 'local';
        mostrarNotaModo(true);
        return localGetAllSessions().then(function (all) {
          var mine = all
            .filter(function (s) { return s.user_uid === state.uid; })
            .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
          state.session = mine[0] || null;
          renderView();
        });
      });
  };

  var mostrarNotaModo = function (esLocal) {
    var note = $('app-asesoria-mode-note');
    if (!note) return;
    if (esLocal) {
      note.hidden = false;
      note.textContent = 'Modo vista previa local: puedes probar aquí el envío del comprobante, aprobarlo en /admin.html y probar el chat con texto y audios. En producción (Vercel + Supabase + Gemini) funciona en vivo entre teléfonos distintos.';
    } else {
      note.hidden = true;
    }
  };

  /* ---------- Motor paso a paso local (personalizado por ruta y ubicación) ---------- */
  var responderLocalPasoAPaso = function (session, texto, esAudio) {
    var guia = window.UNITRANS_DAVID_GUIA;
    var cfg = window.UNITRANS_ASESORIA;
    var paso = Number(session.current_step || 1);
    var norm = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    var quiereCerrar = /(cerrar sesion|no tengo mas dudas|ya terminamos|muchas gracias por todo|todo listo gracias)/.test(norm);
    if (quiereCerrar && paso >= 4) {
      return construirCierreMotivador(session);
    }

    var quiereAvanzar = /(siguiente paso|todo claro|avancemos|avanzar|continuar|pasemos al|paso 2|paso 3|paso 4|todo super claro)/.test(norm);
    if (quiereAvanzar) {
      if (paso === 1) { session.current_step = 2; return construirPaso2(session); }
      if (paso === 2) { session.current_step = 3; return construirPaso3(session); }
      if (paso === 3) { session.current_step = 4; return construirPaso4(session); }
      return construirCierreMotivador(session);
    }

    if (esAudio && !texto) {
      return '¡Escuché tu nota de voz! Ya quedó guardada aquí en tu historial para que siempre la tengas a mano. En producción con Gemini API analizo cada detalle de tu audio al instante; aquí en vista previa local ya puedo escucharlo en mi panel (/admin.html) y responderte. ¿Quieres que te aclare alguna duda puntual de este Paso ' + paso + ' o avanzamos al siguiente paso?';
    }

    if (guia && Array.isArray(guia.faqs)) {
      var palabras = norm.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
      var mejor = null;
      var maxScore = 0;
      guia.faqs.forEach(function (item) {
        var score = 0;
        item.keywords.forEach(function (kw) {
          var k = kw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (norm.indexOf(k) > -1) score += k.indexOf(' ') > -1 ? 4 : 2;
          else palabras.forEach(function (w) { if (k === w || (w.length >= 4 && k.indexOf(w) > -1)) score += 1; });
        });
        if (score > maxScore) { maxScore = score; mejor = item; }
      });
      if (mejor && maxScore >= 2) {
        var bs = cfg ? new Intl.NumberFormat('es-VE').format(cfg.montoBs) + ' Bs' : '15.000 Bs';
        var usdt = cfg ? '$' + cfg.montoUsdt + ' USDT' : '$10 USDT';
        var r = mejor.respuesta.replace(/\{\{BS\}\}/g, bs).replace(/\{\{USDT\}\}/g, usdt);
        return r + (paso < 4
          ? '\n\n¿Te quedó alguna otra duda sobre esto, o te sientes listx para avanzar al Paso ' + (paso + 1) + '?'
          : '\n\n¿Tienes alguna otra pregunta antes de cerrar nuestra sesión?');
      }
    }

    return '¡Gracias por contármelo! Me encanta que lo compartas con tanta confianza. Aquí estoy contigo en el Paso ' + paso + '. ¿Hay alguna duda puntual que quieras que aclaremos ahora mismo, o prefieres que pasemos al siguiente paso?';
  };

  /* ---------- Renderizado de estados ---------- */
  var renderView = function () {
    var vReq = $('as-view-request');
    var vPen = $('as-view-pending');
    var vChat = $('as-view-chat');
    if (!vReq || !vPen || !vChat) return;

    var s = state.session;
    if (!s) {
      vReq.hidden = false;
      vPen.hidden = true;
      vChat.hidden = true;
      detenerPolling();
      return;
    }

    if (s.status === 'pending' || s.status === 'rejected') {
      vReq.hidden = true;
      vPen.hidden = false;
      vChat.hidden = true;

      var rejected = s.status === 'rejected';
      $('as-pending-title').textContent = rejected
        ? 'No pudimos validar tu comprobante'
        : 'Tu pago está pendiente de aprobación por David';
      $('as-pending-desc').textContent = rejected
        ? 'Motivo indicado: ' + (s.admin_note || 'Por favor revisa los datos y envía un nuevo comprobante.')
        : 'Recibimos tu comprobante y referencia. Apenas David verifique el pago, se abrirá aquí mismo tu chat paso a paso (mínimo 60 min, con texto y audios guardados para siempre).';
      $('as-btn-new-request').hidden = !rejected;
      var btnIcsPen = $('as-btn-ics-pending');
      if (btnIcsPen) btnIcsPen.hidden = rejected || !s.preferred_datetime;

      var meta = $('as-pending-meta');
      meta.textContent = '';
      [
        ['Nombre', s.user_name],
        ['Ruta y ubicación', (s.ruta || '') + ' · ' + (s.location || 'Caracas')],
        ['Tema principal', s.tema],
        s.preferred_datetime ? ['Fecha/hora preferida', s.preferred_datetime] : null,
        ['Método y referencia', (s.payment_method === 'bs' ? 'Bolívares (Bancamiga)' : 'USDT (Binance Pay)') + ' · Ref: ' + s.payment_reference],
        ['Estado', rejected ? 'Requiere nuevo comprobante' : 'Pendiente de aprobación']
      ].filter(Boolean).forEach(function (pair) {
        var div = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = pair[0];
        var dd = document.createElement('dd');
        dd.textContent = pair[1];
        div.appendChild(dt);
        div.appendChild(dd);
        meta.appendChild(div);
      });
      iniciarPolling();
      return;
    }

    // Estado APROBADO o CERRADO (el historial y audios SIEMPRE permanecen accesibles!)
    var isClosed = s.status === 'closed';
    vReq.hidden = true;
    vPen.hidden = true;
    vChat.hidden = false;
    $('as-chat-title').textContent = 'Asesoría con David Pinto · ' + (s.user_name || 'Tu camino') + ' (' + (s.ruta || 'WPATH') + ')';
    $('as-chat-eyebrow').textContent = isClosed
      ? 'Historial guardado · Asesoría completada'
      : 'Asesoría activa con David Pinto · Mín. 60 min';

    var closedBanner = $('as-closed-banner');
    if (closedBanner) closedBanner.hidden = !isClosed;

    var btnIcsChat = $('as-btn-ics-chat');
    if (btnIcsChat) btnIcsChat.hidden = isClosed || !s.preferred_datetime;

    var quickBox = $('as-chat-quick');
    var formBox = $('as-chat-form');
    if (quickBox) quickBox.hidden = isClosed;
    if (formBox) formBox.hidden = isClosed;

    var paso = Number(s.current_step || 1);
    root.querySelectorAll('[data-chat-step]').forEach(function (li) {
      var n = Number(li.getAttribute('data-chat-step'));
      li.classList.toggle('is-active', !isClosed && n === paso);
      li.classList.toggle('is-done', isClosed || n < paso);
    });

    var log = $('as-chat-log');
    log.textContent = '';
    (s.messages || []).forEach(function (msg) {
      var isUser = msg.sender_role === 'user';
      var wrap = document.createElement('div');
      wrap.className = 'chat-msg chat-msg--' + (isUser ? 'user' : 'david');

      var author = document.createElement('span');
      author.className = 'chat-msg__author';
      var label = isUser ? (s.user_name || 'Tú') : 'David Pinto · Fundación Unitrans';
      author.textContent = label + (msg.created_at ? ' · ' + formatHora(msg.created_at) : '');
      wrap.appendChild(author);

      if (msg.content_text) {
        var p = document.createElement('p');
        p.className = 'chat-msg__text';
        p.textContent = msg.content_text;
        wrap.appendChild(p);
      }

      if (msg.audio_url) {
        var audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'metadata';
        audio.src = msg.audio_url;
        audio.className = 'chat-audio';
        wrap.appendChild(audio);
      }

      log.appendChild(wrap);
    });
    log.scrollTop = log.scrollHeight;
    if (!isClosed) iniciarPolling();
    else detenerPolling();
  };

  var iniciarPolling = function () {
    if (state.pollTimer) return;
    state.pollTimer = setInterval(function () {
      if (!document.hidden && state.uid) detectarYRecargar();
    }, 9000);
  };

  var detenerPolling = function () {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  };

  /* ---------- Envío de comprobante de pago ---------- */
  var fechaCitaEl = $('as-fecha-cita');
  if (fechaCitaEl) {
    fechaCitaEl.min = hoyIso();
    fechaCitaEl.value = hoyIso();
  }

  var fileInput = $('as-comprobante');
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) {
        state.comprobanteDataUrl = '';
        $('as-preview-wrap').hidden = true;
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        state.comprobanteDataUrl = String(reader.result || '');
        $('as-preview-img').src = state.comprobanteDataUrl;
        $('as-preview-name').textContent = file.name;
        $('as-preview-wrap').hidden = false;
      };
      reader.readAsDataURL(file);
    });
  }

  var formReq = $('as-form-request');
  if (formReq) {
    formReq.addEventListener('submit', function (ev) {
      ev.preventDefault();
      state.uid = leerUid();
      if (!state.uid) return;

      var nombre = ($('as-nombre').value || '').trim();
      var ruta = $('as-ruta').value;
      var ubicacion = ($('as-ubicacion') && $('as-ubicacion').value) || 'Caracas';
      var tema = $('as-tema').value;
      var fechaCita = ($('as-fecha-cita') && $('as-fecha-cita').value) || '';
      var horaCita = ($('as-hora-cita') && $('as-hora-cita').value) || '14:00';
      var metodo = $('as-metodo').value;
      var ref = ($('as-referencia').value || '').trim();
      var statusEl = $('as-request-status');

      if (!nombre || !ref || !state.comprobanteDataUrl || !fechaCita) {
        setStatus(statusEl, 'Completa tu nombre, fecha preferida, número de referencia y adjunta la captura del comprobante.', true);
        return;
      }

      var btn = $('as-btn-submit');
      btn.disabled = true;
      setStatus(statusEl, 'Enviando tu comprobante y notificando a David…', false);

      var cfg = window.UNITRANS_ASESORIA;
      var montoLabel = metodo === 'bs'
        ? (cfg ? new Intl.NumberFormat('es-VE').format(cfg.montoBs) + ' Bs' : '15.000 Bs')
        : (cfg ? '$' + cfg.montoUsdt + ' USDT' : '$10 USDT');

      var preferredDatetime = fechaCita + ' ' + horaCita;

      var payload = {
        action: 'create_request',
        user_uid: state.uid,
        user_name: nombre.slice(0, 80),
        ruta: ruta,
        location: ubicacion,
        tema: tema,
        preferred_datetime: preferredDatetime,
        payment_method: metodo,
        payment_amount: montoLabel,
        payment_reference: ref.slice(0, 50),
        receipt_data_url: state.comprobanteDataUrl
      };

      var registrarRecordatorioLocal = function () {
        window.dispatchEvent(new CustomEvent('unitrans:add-asesoria-reminder', {
          detail: { fecha: fechaCita, hora: horaCita }
        }));
      };

      if (state.mode === 'api') {
        fetch('/api/asesoria', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (data) {
            state.session = data.session;
            registrarRecordatorioLocal();
            btn.disabled = false;
            formReq.reset();
            if (fechaCitaEl) fechaCitaEl.value = hoyIso();
            state.comprobanteDataUrl = '';
            $('as-preview-wrap').hidden = true;
            setStatus(statusEl, '', false);
            renderView();
          })
          .catch(function () {
            btn.disabled = false;
            setStatus(statusEl, 'No pudimos enviar el comprobante. Revisa tu conexión e inténtalo de nuevo.', true);
          });
      } else {
        var nuevaSesion = {
          id: 'ses-' + Date.now().toString(36),
          user_uid: state.uid,
          user_name: payload.user_name,
          ruta: payload.ruta,
          location: payload.location,
          tema: payload.tema,
          preferred_datetime: payload.preferred_datetime,
          payment_method: payload.payment_method,
          payment_amount: payload.payment_amount,
          payment_reference: payload.payment_reference,
          receipt_url: payload.receipt_data_url,
          status: 'pending',
          current_step: 1,
          ai_enabled: true,
          admin_note: '',
          created_at: new Date().toISOString(),
          messages: []
        };
        localSaveSession(nuevaSesion).then(function (saved) {
          state.session = saved;
          registrarRecordatorioLocal();
          btn.disabled = false;
          formReq.reset();
          if (fechaCitaEl) fechaCitaEl.value = hoyIso();
          state.comprobanteDataUrl = '';
          $('as-preview-wrap').hidden = true;
          setStatus(statusEl, '', false);
          renderView();
        });
      }
    });
  }

  /* ---------- Botones auxiliares (ICS, pantalla grande, refresh) ---------- */
  var btnIcsPen = $('as-btn-ics-pending');
  if (btnIcsPen) btnIcsPen.addEventListener('click', function () { descargarIcsAsesoria(state.session); });
  var btnIcsChat = $('as-btn-ics-chat');
  if (btnIcsChat) btnIcsChat.addEventListener('click', function () { descargarIcsAsesoria(state.session); });

  var btnExpand = $('as-btn-expand');
  var chatCard = $('as-view-chat');
  if (btnExpand && chatCard) {
    btnExpand.addEventListener('click', function () {
      var expanded = chatCard.classList.toggle('is-expanded');
      btnExpand.textContent = expanded ? 'Salir de pantalla grande' : 'Pantalla grande';
    });
  }

  var btnRefresh = $('as-btn-refresh');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', function () {
      setStatus($('as-pending-status'), 'Consultando estado…', false);
      detectarYRecargar().then(function () {
        if (state.session && state.session.status === 'pending') {
          setStatus($('as-pending-status'), 'Todavía está en revisión por David. Vuelve a comprobar en unos minutos.', false);
        } else {
          setStatus($('as-pending-status'), '', false);
        }
      });
    });
  }

  var btnNewReq = $('as-btn-new-request');
  if (btnNewReq) {
    btnNewReq.addEventListener('click', function () {
      state.session = null;
      renderView();
    });
  }

  var btnSync = $('as-btn-sync');
  if (btnSync) btnSync.addEventListener('click', function () { detectarYRecargar(); });

  /* ---------- Envío de mensaje (texto o nota de voz) ---------- */
  var enviarMensajeChat = function (texto, audioDataUrl, audioMime) {
    if (!state.session || state.session.status !== 'approved') return;
    var statusEl = $('as-chat-status');
    setStatus(statusEl, audioDataUrl ? 'Enviando tu audio a David…' : 'David está escribiendo…', false);

    if (state.mode === 'api') {
      fetch('/api/asesoria-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: state.session.id,
          user_uid: state.uid,
          text: texto || '',
          audio_data_url: audioDataUrl || '',
          audio_mime: audioMime || ''
        })
      })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) {
          if (data && data.session) state.session = data.session;
          setStatus(statusEl, '', false);
          renderView();
        })
        .catch(function () {
          setStatus(statusEl, 'No se pudo enviar el mensaje. Inténtalo de nuevo.', true);
        });
      return;
    }

    // Modo prueba local
    state.session.messages = state.session.messages || [];
    state.session.messages.push({
      id: 'm-' + Date.now().toString(36),
      sender_role: 'user',
      content_text: texto || '',
      audio_url: audioDataUrl || '',
      created_at: new Date().toISOString()
    });

    if (state.session.ai_enabled !== false) {
      var reply = responderLocalPasoAPaso(state.session, texto, !!audioDataUrl);
      state.session.messages.push({
        id: 'm-' + (Date.now() + 1).toString(36),
        sender_role: 'ai',
        content_text: reply,
        audio_url: '',
        created_at: new Date().toISOString()
      });
    }

    localSaveSession(state.session).then(function () {
      setStatus(statusEl, '', false);
      renderView();
    });
  };

  var chatForm = $('as-chat-form');
  var chatInput = $('as-chat-input');
  if (chatForm && chatInput) {
    chatForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var val = chatInput.value.trim();
      if (!val) return;
      chatInput.value = '';
      enviarMensajeChat(val, '', '');
    });
  }

  root.querySelectorAll('[data-quick-reply]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      enviarMensajeChat(btn.getAttribute('data-quick-reply'), '', '');
    });
  });

  /* ---------- Grabación nativa de notas de voz (MediaRecorder) ---------- */
  var btnMic = $('as-btn-mic');
  var voiceBar = $('as-voice-bar');
  var voiceTimerEl = $('as-voice-timer');
  var btnVoiceSend = $('as-voice-send');
  var btnVoiceCancel = $('as-voice-cancel');

  var limpiarGrabacion = function (stream) {
    if (state.recordTimer) { clearInterval(state.recordTimer); state.recordTimer = null; }
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    state.recorder = null;
    state.audioChunks = [];
    if (voiceBar) voiceBar.hidden = true;
    if (btnMic) btnMic.disabled = false;
  };

  if (btnMic) {
    btnMic.addEventListener('click', function () {
      var statusEl = $('as-chat-status');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        setStatus(statusEl, 'Tu navegador no permite grabar notas de voz aquí. Puedes escribir tu mensaje directamente.', true);
        return;
      }
      setStatus(statusEl, '', false);
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(function (stream) {
          var mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm');
          var recorder = new MediaRecorder(stream, { mimeType: mime });
          state.recorder = recorder;
          state.audioChunks = [];
          state.recordStart = Date.now();
          btnMic.disabled = true;
          voiceBar.hidden = false;

          var shouldSend = false;

          recorder.ondataavailable = function (e) {
            if (e.data && e.data.size > 0) state.audioChunks.push(e.data);
          };

          recorder.onstop = function () {
            var chunks = state.audioChunks.slice();
            limpiarGrabacion(stream);
            if (!shouldSend || !chunks.length) return;
            var blob = new Blob(chunks, { type: mime });
            if (blob.size > 3.5 * 1024 * 1024) {
              setStatus(statusEl, 'El audio es muy largo (máximo ~2 minutos por nota). Envíalo en audios más cortos.', true);
              return;
            }
            var reader = new FileReader();
            reader.onload = function () {
              enviarMensajeChat('', String(reader.result || ''), mime);
            };
            reader.readAsDataURL(blob);
          };

          state.recordTimer = setInterval(function () {
            var sec = Math.floor((Date.now() - state.recordStart) / 1000);
            var mm = String(Math.floor(sec / 60)).padStart(2, '0');
            var ss = String(sec % 60).padStart(2, '0');
            voiceTimerEl.textContent = 'Grabando audio… ' + mm + ':' + ss;
            if (sec >= 120 && recorder.state === 'recording') {
              shouldSend = true;
              recorder.stop();
            }
          }, 500);

          btnVoiceSend.onclick = function () {
            if (recorder.state === 'recording') { shouldSend = true; recorder.stop(); }
          };
          btnVoiceCancel.onclick = function () {
            if (recorder.state === 'recording') { shouldSend = false; recorder.stop(); }
          };

          recorder.start();
        })
        .catch(function () {
          setStatus(statusEl, 'Necesitas dar permiso de micrófono en tu navegador para grabar una nota de voz.', true);
        });
    });
  }

  /* ---------- Exponer generadores para uso compartido en modo local ---------- */
  window.UNITRANS_LOCAL_TEXTS = {
    bienvenida: construirBienvenidaPaso1,
    cierre: construirCierreMotivador
  };

  window.addEventListener('unitrans:auth-changed', function () { detectarYRecargar(); });

  if (location.hash === '#asesoria') {
    var tabBtn = document.querySelector('[data-seg-tab="asesoria"]');
    if (tabBtn) tabBtn.click();
  }

  detectarYRecargar();
})();
