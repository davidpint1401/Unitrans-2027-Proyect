/* Fundación Unitrans — Base de conocimiento textual completa de la "Guía de David"
 * Construida a partir de las asesorías reales de David Pinto (FTM, MTF y No binario)
 * y guías clínicas WPATH (SOC-8) / UCSF Transgender Care para aplicación y cuidados seguros.
 *
 * Estructura:
 * - `modulos`: guía estructurada navegable por ruta (general, ftm, mtf, cuidados, legal, cirugia).
 * - `faqs`: base de respuestas instantáneas en texto para el chat de dudas rápidas.
 * - Usa {{BS}} y {{USDT}} para inyectar automáticamente la tarifa vigente de asesoria-config.js.
 */
window.UNITRANS_DAVID_GUIA = {
  modo: 'texto',
  webhookUrl: '',
  saludo: 'Hola, bienvenidx. Soy la guía de texto de David Pinto (Fundación Unitrans). Aquí tienes explicaciones claras sobre la ruta FTM, MTF y no binaria en Venezuela: aval psicológico, menores de 18 (LOPNNA), SAIME, ginecología, urología, endocrinología, convenios PLAFAM/Divacún, cuidados al inyectarte y cirugía. Pregúntame lo que necesites o escríbeme directo en Telegram.',

  sugerencias: [
    '¿Qué debe decir el aval psicológico?',
    '¿Y si tengo menos de 18 años o soy no binarix?',
    '¿Me pueden exigir cambiar mi apariencia en el SAIME?',
    'Cuidados al aplicar mis hormonas y qué evitar',
    '¿Cómo funciona el convenio PLAFAM y Divacún?',
    'Mastectomía y cirugía FTM / MTF'
  ],

  /* ---------- Guía estructurada por ruta (se renderiza en #espacio-guia-david) ---------- */
  modulos: [
    {
      id: 'mod-asesoria',
      ruta: 'general',
      etiqueta: 'Inicio · Cómo funciona',
      titulo: 'Tu ruta paso a paso (FTM, MTF y personas no binarias)',
      resumen: 'Mismas condiciones y protocolo WPATH (SOC-8) para todas las personas trans y no binarias. Respetamos el orden sin saltarnos pasos, aunque puedes adelantar algunos en paralelo.',
      puntos: [
        'Paso 1: Acompañamiento psicológico y aval (mínimo 4 sesiones).',
        'Paso 2: Salud sexual y reproductiva (ginecología en FTM · urología en MTF).',
        'Paso 3: Evaluación endocrinológica (2 consultas) + exámenes de laboratorio + récipe e informe.',
        'Paso 4 (opcional): Acompañamiento quirúrgico en Hospital Vargas o consulta privada.',
        'Personas no binarias: acceden bajo exactamente las mismas condiciones, derechos y protocolo médico individualizado que el resto de la red.',
        'Paralelismo permitido: puedes avanzar con sesiones de psicología mientras vas a tu 1era consulta de endocrinología, sabiendo que para la 2da consulta te pedirán obligatoriamente el aval psicológico y los exámenes.'
      ]
    },
    {
      id: 'mod-menores',
      ruta: 'general',
      etiqueta: 'Menores de 18 · LOPNNA',
      titulo: 'Atención a adolescentes y menores de 18 años',
      resumen: 'Orientada según el Artículo 50 de la LOPNNA sobre el derecho a la salud sexual y reproductiva.',
      puntos: [
        'Desde los 14 años (14 a 17 años): pueden realizar su registro y avanzar por su cuenta (o acompañadxs de su madre, padre o representante, si así lo prefieren).',
        'Menores de 14 años: requieren obligatoriamente el acompañamiento y autorización de su madre, padre o representante legal.',
        'Inicio de TRH: en todos los casos de menores de edad, el inicio, esquema y momento adecuado del tratamiento hormonal será siempre una decisión médica evaluada por el equipo especialista junto a la persona.'
      ]
    },
    {
      id: 'mod-aval',
      ruta: 'general',
      etiqueta: 'Paso 1 · Psicología',
      titulo: 'Aval psicológico: tu "cédula médica" en Venezuela',
      resumen: 'Es un informe psicológico médico-legal emitido por profesional colegiado en Venezuela (en Unitrans lo llamamos aval para hacerlo más cercano).',
      puntos: [
        'Mínimo 4 sesiones (pueden ser más según tu ritmo e historia, para decidir con seguridad ante cambios médicos irreversibles).',
        'Puedes atenderte con cualquiera de los 4 psicólogos activos de la red ($20/sesión) o con tu propio psicólogo/a externo.',
        'Si lo tramitas con un profesional externo, debe incluir obligatoriamente: 1) tu nombre legal, 2) tu nombre/identidad autopercibida, 3) el término clínico "disforia de género" y sello húmedo.',
        'Tip de David: lleva siempre tu aval psicológico en digital en tu teléfono como respaldo de tu identidad.'
      ]
    },
    {
      id: 'mod-saime',
      ruta: 'legal',
      etiqueta: 'Legal · SAIME',
      titulo: 'Cédula, pasaporte y derechos ante entes del Estado',
      resumen: 'Claridad real sobre lo que hoy es legal y lo que aún no está permitido en Venezuela.',
      puntos: [
        'Cambio de nombre legal: todavía no es legal cambiar el nombre en la cédula en Venezuela usando el aval psicológico.',
        'Foto de cédula y pasaporte (SAIME): es completamente ilegal que te exijan cambiar tu apariencia o expresión de género para tomarte la foto. Aunque el nombre legal aún no cambie, tienes derecho a salir en la foto con tu apariencia actual (femenina o masculina).',
        'Resguardo: el aval psicológico es hoy el único documento médico-legal que respalda tu identidad ante cualquier situación incómoda con un ente del Estado.'
      ]
    },
    {
      id: 'mod-ftm-gine',
      ruta: 'ftm',
      etiqueta: 'FTM · Paso 2',
      titulo: 'Salud sexual, ginecología y anticoncepción (Hombres trans)',
      resumen: 'Chequeo anual con la Dra. Fabiola Galviz (ginecóloga especialista en fertilidad), en PLAFAM los jueves o en su consultorio privado.',
      puntos: [
        'Chequeo anual completo: consulta ginecológica (historia clínica), citología (canal vaginal y cuello del útero), eco mamario (mamografía a partir de los 40 años) y densitometría ósea (control de salud de los huesos).',
        'Ecografía según tu experiencia: eco transvaginal si has tenido relaciones con penetración, o eco pélvico si no has tenido penetración.',
        'Mito importante: la testosterona NO es un método anticonceptivo. Mientras tengas útero y ovarios, existe posibilidad de embarazo si tienes relaciones con penetración con alguien con capacidad fecundante.',
        'Si eres hombre trans gay o bisexual (o te relacionas con personas con capacidad fecundante) y no deseas embarazo, conversa con ginecología sobre un método anticonceptivo sin hormonas.'
      ]
    },
    {
      id: 'mod-mtf-uro',
      ruta: 'mtf',
      etiqueta: 'MTF · Paso 2',
      titulo: 'Salud sexual, urología y cuidado integral (Mujeres trans)',
      resumen: 'Chequeo urológico anual canalizado a través de nuestro convenio con PLAFAM (sede Los Símbolos o la sede más cercana).',
      puntos: [
        'Control anual recomendado: consulta de urología, evaluación prostática/uretral según indicación médica y especialmente eco testicular una vez al año.',
        'Unitrans no cuenta con urólogo propio, por lo que referimos directamente al equipo de urología de nuestro aliado PLAFAM.',
        'Anticoncepción y cuidado: la terapia hormonal feminizante tampoco es método anticonceptivo. Si mantienes relaciones con mujeres (o personas con capacidad de gestar) y no buscan embarazo, usen protección o método anticonceptivo, además del preservativo para prevención de ITS.'
      ]
    },
    {
      id: 'mod-endo',
      ruta: 'general',
      etiqueta: 'Paso 3 · Hormonas y Convenios',
      titulo: 'Las 2 consultas de endocrinología y convenios PLAFAM / Divacún',
      resumen: 'Evaluación médica responsable antes de recibir tu informe y récipe para comprar tus hormonas.',
      puntos: [
        'Mujeres trans (MTF): para el convenio económico de Metzi en PLAFAM debes atenderte únicamente con Dra. Teresa Rossamando o Dra. Dora Millar (presencial en Caracas u online). El aval del Dr. Freddy Salazar no aplica para el convenio MTF.',
        'Hombres trans (FTM): pueden atenderse con Dra. Teresa Rossamando, Dra. Dora Millar o Dr. Freddy Salazar.',
        '1era consulta: historia clínica completa, examen físico, antecedentes familiares (tiroides, hígado, hormonas) y orden de laboratorios.',
        '2da consulta: revisión de exámenes, aval y control ginecológico/urológico. Si un valor sale alterado, primero se trata eso (puede tomar unos meses) y luego inicias TRH de forma segura.',
        'Enlace a convenios (PLAFAM en MTF y Droguería Divacún para envíos nacionales FTM): ambos tienen exactamente los mismos requisitos. Cuando tengas tus 3 documentos (aval psicológico + informe + récipe), escríbele a David por Telegram para gestionar el enlace y récipe del convenio.'
      ]
    },
    {
      id: 'mod-cuidados-inyeccion',
      ruta: 'cuidados',
      etiqueta: 'Cuidados TRH · Guía clínica WPATH / UCSF',
      titulo: 'Aplicación segura de hormonas inyectables y precauciones',
      resumen: 'Buenas prácticas basadas en WPATH (SOC-8) y guías clínicas de salud trans (UCSF / Endocrine Society). Sigue siempre la indicación exacta de tu médica/o.',
      puntos: [
        'No te automediques ni aumentes la dosis por tu cuenta: más dosis NO acelera los cambios y aumenta riesgos prevenibles (espesamiento de la sangre/poliglobulia con testosterona; coágulos/trombosis y prolactina alta con estrógenos).',
        'Zonas más seguras para inyección intramuscular (IM): zona ventroglútea (cadera lateral) o vasto lateral del muslo (tercio medio externo). Rota siempre el lado en cada aplicación para evitar fibrosis o nódulos.',
        'Higiene estricta: lava tus manos 20 segundos, limpia con alcohol la tapa del vial y la piel esperando a que seque por completo (evita ardor), usa una aguja para cargar y otra nueva estéril para aplicar, y jamás reutilices ni compartas agujas ni jeringas.',
        'Precaución CRÍTICA con Undecanoato 1000 mg / 4 ml (Testobolic / Nebido): por ser 4 ml en base oleosa, NO se autoaplica en casa. Debe aplicarlo personal de salud profundamente en el glúteo, muy lento (unos 2 minutos), con 30 minutos de observación por el riesgo poco frecuente de microembolia oleosa pulmonar (tos súbita, falta de aire o mareo inmediato).',
        'Después de inyectar: presiona suavemente con gasa limpia sin frotar fuerte y desecha la aguja (sin retapar) en un envase rígido resistente a pinchazos.'
      ]
    },
    {
      id: 'mod-cuidados-controles',
      ruta: 'cuidados',
      etiqueta: 'Cuidados TRH · Controles y señales de alerta',
      titulo: 'Qué cuidar en tu día a día y cuándo acudir a consulta',
      resumen: 'Seguimiento responsable durante el Año 1 (controles cada 3 meses) y luego cada 6–12 meses.',
      puntos: [
        'Si usas Estradiol + Espironolactona (MTF): evita fumar o vapear nicotina (aumenta de forma importante el riesgo de trombosis venosa con estrógenos), hidrátate bien y controla periódicamente en laboratorio estradiol, testosterona, prolactina, potasio y función renal (la espironolactona ahorra potasio y puede bajar la tensión).',
        'Si usas Testosterona (FTM): controla periódicamente testosterona total, hemoglobina y hematocrito (vigilar poliglobulia), lípidos y presión arterial.',
        'Si olvidaste una fecha de dosis: aplícala según te haya indicado tu especialista, pero nunca dupliques la dosis para compensar.',
        'Señales de alerta para consultar de inmediato: enrojecimiento que se extiende, calor fuerte o pus en el sitio de inyección; tos brusca o falta de aire justo tras inyectarte; dolor o hinchazón súbita en una pierna; dolor en el pecho o mareos intensos.'
      ]
    },
    {
      id: 'mod-cirugia-ftm',
      ruta: 'cirugia',
      etiqueta: 'FTM · Paso 4 (Opcional)',
      titulo: 'Mastectomía, masculinización torácica y faloplastia',
      resumen: 'Cirugías estéticas corporales con el Dr. Juan Carlos Blanco (cirujano plástico y maxilofacial) en Hospital Vargas (pública con insumos) o privada.',
      puntos: [
        'Mastectomía bilateral: existen distintas técnicas (periareolar o convencional); el tipo exacto lo define únicamente el cirujano plástico en consulta según tus condiciones mamarias.',
        'Tip de David: además de mínimo 6 meses en TRH, entrena pecho/pectorales en el gimnasio al menos 6 meses antes de operarte para desarrollar el músculo y facilitar un mejor resultado (y sigue trabajándolo después).',
        'Otros procedimientos FTM en Venezuela: masculinización torácica, lipoescultura masculina / marcación abdominal, masculinización facial (con o sin cirugía) y rinoplastia.',
        'Costos privados: los define directamente el Dr. Juan Blanco en consulta según tu caso (como referencia muy aproximada de experiencia previa, contempla cerca de $3.000 para privada; en Hospital Vargas la cirugía es gratuita colaborando con insumos y equipos).',
        'Faloplastia: no se hace en Venezuela. Tenemos enlace con el Dr. Javier Belinky en Argentina (son procedimientos muy costosos que implican unas 5 cirugías y estadía en el exterior; es totalmente opcional).'
      ]
    },
    {
      id: 'mod-cirugia-mtf',
      ruta: 'cirugia',
      etiqueta: 'MTF · Paso 4 (Opcional)',
      titulo: 'Mamoplastia, feminización facial y vaginoplastia',
      resumen: 'Acompañamiento quirúrgico estético en Venezuela (Hospital Vargas o privado) y enlace internacional para reasignación.',
      puntos: [
        'Procedimientos MTF en Venezuela (público en Hospital Vargas con insumos o privado con el Dr. Juan Carlos Blanco): mamoplastia de aumento, feminización y armonización facial (quirúrgica y sin cirugía) y otros procedimientos estéticos feminizantes.',
        'Requisitos en Hospital Vargas: al menos 6 meses de TRH (puede variar en personas no binarias), informe psicológico con menos de 1 año, controles al día, insumos/equipos y cita de anestesiología en archivo del hospital.',
        'Vaginoplastia / reasignación genital: no se realiza en Venezuela; te canalizamos con el Dr. Javier Belinky en Argentina (requiere preparación con tiempo, presupuesto elevado y estadía aproximada de 3 meses).'
      ]
    }
  ],

  /* ---------- Respuestas rápidas en texto para el chat ---------- */
  faqs: [
    {
      id: 'inicio-ruta',
      titulo: 'Cómo empezar y orden de los pasos',
      keywords: ['empezar', 'inicio', 'comenzar', 'pasos', 'ruta', 'orden', 'paralelo', 'simultaneo', 'historia clinica', 'primera vez', 'como funciona'],
      respuesta: 'Para comenzar en Fundación Unitrans el primer paso es completar tu Historia Clínica en la sección Contacto. Luego seguimos 4 pasos bajo protocolo WPATH (SOC-8):\n1) Psicología (mínimo 4 sesiones para el aval).\n2) Salud sexual y reproductiva (ginecología en FTM · urología en MTF).\n3) Endocrinología (2 consultas + laboratorios para récipe e informe).\n4) Cirugía (totalmente opcional).\n\n¿Se pueden hacer pasos en paralelo? Sí: por ejemplo, puedes avanzar con psicología mientras vas a tu 1era consulta de endocrinología, pero para la 2da consulta te pedirán obligatoriamente el aval psicológico y tus exámenes.'
    },
    {
      id: 'menores-lopnna',
      titulo: 'Personas menores de 18 años y LOPNNA (Art. 50)',
      keywords: ['menor', 'menores', '18', 'edad', 'adolescente', '14', 'lopnna', 'articulo 50', 'representante', 'mama', 'papa', 'padres', 'permiso'],
      respuesta: 'Nos guiamos por el Artículo 50 de la LOPNNA (derecho de niñas, niños y adolescentes a la salud sexual y reproductiva):\n• A partir de los 14 años (14 a 17 años): pueden registrarse y avanzar por su cuenta, o con acompañamiento de su representante si así lo eligen.\n• Menores de 14 años: requieren obligatoriamente acompañamiento y autorización de su madre, padre o representante.\n• Respecto al inicio de TRH: en todos los casos la decisión final y el momento adecuado corresponden siempre al criterio médico del equipo especialista.'
    },
    {
      id: 'no-binario',
      titulo: 'Personas no binarias en Fundación Unitrans',
      keywords: ['no binario', 'no binaria', 'no binarix', 'nobinario', 'nb', 'microdosis', 'dosis baja', 'genderqueer', 'fluido'],
      respuesta: 'Las personas no binarias tienen exactamente las mismas condiciones, derechos y acceso a toda la red de Fundación Unitrans que cualquier persona trans (historia clínica, acompañamiento psicológico para aval, salud sexual/reproductiva y evaluación con nuestras especialistas en terapia hormonal para definir tu esquema de forma individualizada).'
    },
    {
      id: 'aval-requisitos',
      titulo: 'Aval psicológico (qué es, sesiones y aval externo)',
      keywords: ['aval', 'psicologia', 'psicologo', 'psicologa', 'sesiones', 'informe', 'externo', 'disforia', 'sello humedo', 'camila', 'cuatro sesiones'],
      respuesta: 'El aval psicológico es un informe psicológico médico-legal válido emitido por un profesional colegiado en Venezuela (en Unitrans lo llamamos "aval" para que sea más cercano). Requiere un mínimo de 4 sesiones (pueden ser más según cada persona, ya que acompaña decisiones frente a cambios médicos irreversibles).\n\nPuedes hacerlo con los 4 psicólogos disponibles de nuestra red ($20/sesión) o con tu propio psicólogo/a externo. Si lo tramitas por fuera, asegúrate de que incluya obligatoriamente:\n• Tu nombre legal\n• Tu nombre/identidad autopercibida\n• El término clínico "disforia de género" y sello húmedo.\n\nTip de David: lleva siempre tu aval en digital en el teléfono.'
    },
    {
      id: 'legal-saime',
      titulo: 'SAIME, cédula, pasaporte y cambio de nombre en Venezuela',
      keywords: ['saime', 'cedula', 'pasaporte', 'foto', 'apariencia', 'nombre', 'cambiar nombre', 'cambio de nombre', 'legal', 'leyes', 'policia', 'estado'],
      respuesta: 'En Venezuela todavía no existen leyes de identidad de género, por lo que aún NO es legal cambiar el nombre en la cédula usando el aval psicológico.\n\nSin embargo, hay dos puntos muy importantes que debes conocer:\n1) Foto de cédula y pasaporte (SAIME): es completamente ILEGAL que te exijan cambiar tu apariencia o expresión de género para la foto. Aunque el nombre legal aún no cambie, tienes derecho a tomarte la foto con tu apariencia actual (femenina o masculina), respaldado por normativa interna del SAIME.\n2) Resguardo: el aval psicológico funciona como una "cédula médica" y es el único documento médico-legal que respalda tu identidad ante cualquier ente del Estado. Guárdalo siempre en digital en tu teléfono.'
    },
    {
      id: 'ftm-ginecologia',
      titulo: 'Ginecología y chequeo anual FTM (Hombres trans)',
      keywords: ['ginecologia', 'ginecologa', 'fabiola', 'galviz', 'citologia', 'eco', 'transvaginal', 'pelvico', 'mamario', 'mamografia', 'densitometria', 'huesos', 'ftm', 'hombre trans'],
      respuesta: 'En la ruta FTM (Paso 2) es fundamental el chequeo anual con la Dra. Fabiola Galviz (ginecóloga especialista en fertilidad), quien atiende en PLAFAM los jueves y también en su consultorio privado.\n\nEl chequeo anual incluye:\n• Consulta ginecológica (historia clínica y antecedentes familiares)\n• Citología (canal vaginal y cuello uterino)\n• Ecografía: eco transvaginal (si has tenido penetración) o eco pélvico (si no has tenido penetración)\n• Eco mamario (para cuidar el tejido mamario; mamografía a partir de los 40 años)\n• Densitometría ósea (para vigilar la salud y densidad de los huesos durante el proceso).'
    },
    {
      id: 'mtf-urologia',
      titulo: 'Urología y chequeo anual MTF (Mujeres trans)',
      keywords: ['urologia', 'urologo', 'testicular', 'eco testicular', 'prostata', 'prostatica', 'uretra', 'los simbolos', 'mtf', 'mujer trans'],
      respuesta: 'En la ruta MTF (Paso 2), las mujeres trans necesitan su control anual de salud sexual y reproductiva en urología: consulta urológica, evaluaciones prostática/uretral según indicación médica y especialmente eco testicular una vez al año.\n\nUnitrans no tiene urólogo propio, pero te canalizamos directamente con el equipo de urología de nuestro convenio con PLAFAM (sede Los Símbolos o la sede más cercana a ti).'
    },
    {
      id: 'anticoncepcion',
      titulo: 'Anticoncepción y embarazo durante la TRH (FTM y MTF)',
      keywords: ['anticonceptivo', 'anticoncepcion', 'embarazo', 'embarazado', 'embarazada', 'hijos', 'fertilidad', 'preservativo', 'condon', 'gay', 'lesbiana', 'hetero', 'orientacion'],
      respuesta: 'Importante: la terapia hormonal NO es un método anticonceptivo, ni en hombres trans ni en mujeres trans.\n\n• En FTM: mientras tengas útero y ovarios tu cuerpo puede ovular. Si tienes relaciones sexuales con penetración con alguien con capacidad fecundante y no buscas embarazo, conversa con ginecología sobre un método anticonceptivo SIN hormonas.\n• En MTF: si mantienes relaciones con mujeres (o personas con capacidad de gestar) y no desean embarazo, deben usar protección o método anticonceptivo.\n• En todos los casos se recomienda preservativo para prevención de ITS.'
    },
    {
      id: 'endocrinologia-consultas',
      titulo: 'Cómo funcionan las 2 consultas de endocrinología',
      keywords: ['endocrino', 'endocrinologia', 'endocrinologo', 'teresa', 'rossamando', 'dora', 'millar', 'freddy', 'salazar', 'primera consulta', 'segunda consulta', 'examenes', 'alterado', 'tiroides', 'higado', 'hepatico'],
      respuesta: 'La evaluación hormonal consta de 2 consultas:\n• 1era consulta: historia clínica detallada, examen físico, antecedentes familiares (tiroides, hígado, temas hormonales) y orden de exámenes de laboratorio y médicos.\n• 2da consulta: revisan todos tus laboratorios, tu aval psicológico y tu control de ginecología/urología.\n\nSi algún valor sale alterado, no significa que no puedas transicionar: primero se trata médicamente lo necesario (puede tomar unos meses) y luego inicias tu TRH con seguridad. Si todo está en orden, recibes tu informe y récipe.\n\nNota clave: para el convenio de hormonas de mujeres trans en PLAFAM únicamente aplican Dra. Teresa Rossamando y Dra. Dora Millar (presencial u online).'
    },
    {
      id: 'convenios-compra',
      titulo: 'Convenios PLAFAM (MTF), Droguería Divacún (FTM) y laboratorios',
      keywords: ['plafam', 'divacun', 'envio', 'envios', 'interior', 'nacional', 'metzi', 'mesigyna', 'espironolactona', 'enanbolic', 'testobolic', 'comprar', 'recipe', 'convenio', 'farmatodo', 'badan', 'locatel', 'suplementos', 'precio', 'vihvos', 'ceblab', 'elvilab', 'corona', 'laboratorio'],
      respuesta: 'Tanto el convenio MTF con PLAFAM como el convenio FTM con Droguería Divacún (envíos nacionales) tienen exactamente los mismos requisitos.\n\nCuando ya tengas tus 3 documentos (aval psicológico + informe médico + récipe), escríbele directamente a David por Telegram (@FundacionUnitransOf) para hacerte el enlace con el convenio:\n• Mujeres trans (MTF): convenio económico de Metzi en PLAFAM (retiro personal) o compra en Farmatodo, Badan y Locatel.\n• Hombres trans (FTM): enlace al convenio de Droguería Divacún (envíos nacionales) o compra en Farmatodo, Badan y Suplementos Venezuela.\n• Laboratorios: VIHvos + CEBLAB/ELVILAB (cita gratuita en vihvosapp.com/ingreso), Laboratorio Corona (0414-7272111), PLAFAM o el laboratorio más económico que consigas.'
    },
    {
      id: 'cuidados-aplicacion',
      titulo: 'Cuidados al aplicar hormonas, inyecciones y no automedicación',
      keywords: ['inyectar', 'inyeccion', 'inyectarme', 'aplicar', 'aplicacion', 'aguja', 'jeringa', 'muslo', 'gluteo', 'automedicar', 'automedicarse', 'cuidado', 'cuidados', 'fumar', 'cigarrillo', 'nicotina', 'potasio', 'hematocrito', 'olvide', 'dosis', 'nebido', 'undecanoato', 'embolia', 'alerta', 'evitar'],
      respuesta: 'Recomendaciones clínicas clave (WPATH SOC-8 / UCSF Transgender Care):\n• Nunca te automediques ni subas la dosis por tu cuenta: no acelera los cambios y aumenta riesgos (poliglobulia/hematocrito alto con testosterona; coágulos y prolactina alta con estrógenos).\n• Aplicación IM segura: zonas recomendadas son cadera lateral (ventroglútea) o muslo externo (vasto lateral), rotando siempre de lado. Lava manos, deja secar el alcohol antes de pinchar, usa una aguja para cargar y otra estéril nueva para aplicar, jamás reutilices agujas y no frotes fuerte al terminar.\n• Undecanoato 1000 mg / 4 ml (Testobolic): NO debe autoaplicarse en casa. Requiere personal de salud, inyección glútea profunda muy lenta (~2 min) y 30 minutos de observación.\n• En MTF (Estradiol + Espironolactona): evita fumar/nicotina, hidrátate bien y controla potasio y función renal.\n• En FTM (Testosterona): controla hemoglobina/hematocrito y presión arterial.\n• Acude a urgencias si presentas tos brusca o falta de aire justo tras inyectarte, hinchazón/dolor súbito en una pierna, dolor de pecho o signos de infección en el sitio.'
    },
    {
      id: 'cirugia-ftm',
      titulo: 'Mastectomía, masculinización torácica y faloplastia (FTM)',
      keywords: ['mastectomia', 'pecho', 'pectoral', 'gimnasio', 'toracica', 'masculinizacion', 'lipoescultura', 'abdomen', 'faloplastia', 'juan blanco', 'costo cirugia', 'precio cirugia', 'dolares'],
      respuesta: 'En Venezuela realizamos cirugías estéticas corporales FTM con el Dr. Juan Carlos Blanco (cirujano plástico y maxilofacial), en modalidad pública (Hospital Vargas, cirugía gratuita colaborando con insumos/equipos) o privada:\n• Mastectomía bilateral (periareolar o convencional): el tipo exacto lo define el cirujano en consulta según tus condiciones mamarias.\n• Tip de David: además de mínimo 6 meses de TRH, entrena pecho/pectorales en gimnasio al menos 6 meses antes de operarte para lograr un mejor resultado.\n• También se realiza masculinización torácica, lipoescultura masculina y procedimientos faciales.\n• Costo privado: lo fija directamente el Dr. Blanco según tu caso (como referencia aproximada de experiencia previa, contempla cerca de $3.000 si buscas privada).\n• Faloplastia: no se hace en Venezuela; tenemos enlace con el Dr. Javier Belinky en Argentina (son ~5 cirugías de alto costo con estadía allá, totalmente opcional).'
    },
    {
      id: 'cirugia-mtf',
      titulo: 'Mamoplastia, feminización facial y vaginoplastia (MTF)',
      keywords: ['mamoplastia', 'implantes', 'senos', 'feminizacion', 'armonizacion', 'facial', 'vaginoplastia', 'reasignacion', 'belinky', 'argentina', 'hospital vargas', 'vargas', 'cirugia', 'insumos'],
      respuesta: 'Para mujeres trans en Venezuela, con el Dr. Juan Carlos Blanco (cirujano plástico y maxilofacial) en el Hospital Vargas (pública colaborando con insumos/equipos) o en privado se realizan: mamoplastia de aumento, feminización y armonización facial (con y sin cirugía) y otros procedimientos estéticos.\n\nRequisitos en Hospital Vargas: mínimo 6 meses de TRH (puede variar en personas no binarias), informe psicológico con menos de 1 año, controles al día, insumos y cita de anestesiología en archivo del hospital.\n\nLa vaginoplastia (reasignación genital) no se realiza en Venezuela, pero te canalizamos con el Dr. Javier Belinky en Argentina (es un proceso costoso que requiere unos 3 meses de estadía y planificación con tiempo).'
    },
    {
      id: 'asesoria-pago',
      titulo: 'Asesoría personalizada con David Pinto (tarifa y horario)',
      keywords: ['asesoria', 'david', 'costo', 'pagar', 'pago', 'bs', 'bolivares', 'usdt', 'binance', 'bancamiga', 'pago movil', 'horario', 'cita', 'videollamada', 'duracion', 'minutos'],
      respuesta: 'La asesoría personalizada conmigo dura un mínimo de 60 minutos (si hace falta extendernos para aclarar todas tus dudas paso a paso, no hay problema). Es por Telegram (chat y audios, sin videollamadas), previa cita de lunes a viernes entre 11:00 am y 6:00 pm.\n\nTarifa vigente: {{BS}} (Pago Móvil o Transferencia Bancamiga · CI 26.221.000 · Cuenta 0172 0111 5011 1969 9435 · Tel 0414-1305217) o {{USDT}} (Binance Pay ID 224402105). Puedes preparar tu reserva aquí mismo para abrir Telegram con tu resumen listo.'
    },
    {
      id: 'sede-red',
      titulo: 'Sede física, atención online y pagos a especialistas',
      keywords: ['sede', 'direccion', 'donde estan', 'clinica', 'ubicacion', 'caracas', 'interior', 'online', 'presencial'],
      respuesta: 'Fundación Unitrans no es una clínica ni tiene sede física. Somos una red de acompañamiento en Venezuela: cada especialista atiende en su propio consultorio (muchxs también ofrecen consulta online si estás fuera de Caracas) y le pagas directamente a cada profesional; la Fundación no intermedia pagos médicos.'
    },
    {
      id: 'app-seguimiento',
      titulo: 'Unitrans App, seguimiento hormonal y recordatorios médicos',
      keywords: ['app', 'instalar', 'descargar', 'seguimiento', 'recordatorio', 'diario', 'privacidad', 'datos', 'sesion', 'iniciar sesion', 'pdf', 'respaldo'],
      respuesta: 'Puedes descargar Unitrans App directo desde esta web en Android o iOS. Inicia sesión con tu correo registrado y los últimos 4 dígitos de tu teléfono para llevar el control de tus dosis, precios BCV actualizados de tus hormonas, recordatorios de citas médicas y tu diario personal 100% privado en tu dispositivo (con calendario .ics, respaldo cifrado y resumen PDF).'
    }
  ],

  fallback: 'No encontré una coincidencia exacta en la guía automática para esa pregunta, pero estoy en línea para responderte personalmente. Toca el botón "Hablar directamente con David en Telegram" y te aclaro tu duda con gusto.'
};

(function () {
  var congelar = function (obj) {
    if (!obj || typeof obj !== 'object') return obj;
    Object.keys(obj).forEach(function (k) { congelar(obj[k]); });
    return Object.freeze(obj);
  };
  congelar(window.UNITRANS_DAVID_GUIA);
})();
