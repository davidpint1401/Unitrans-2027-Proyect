/* Fundación Unitrans — Configuración centralizada de Asesoría Personalizada (David Pinto)
 *
 * Para actualizar el costo en bolívares cuando cambie, edita únicamente `montoBs` aquí:
 * se actualizará automáticamente en toda la web, en el flujo de reserva, en la Guía de David
 * y en el mensaje prellenado de Telegram.
 */
window.UNITRANS_ASESORIA = {
  director: 'David Pinto',
  modalidad: 'Telegram (chat y audios, sin videollamadas)',
  duracion: '60 minutos',
  horario: 'Lunes a viernes, 11:00 am – 6:00 pm (previa cita)',
  telegramUrl: 'https://t.me/FundacionUnitransOf',
  telegramUsuario: '@FundacionUnitransOf',
  telefonoCoordinacion: '+58 414-1305217',

  // Tarifa actual (actualiza solo este número cuando suba en Bs)
  montoBs: 15000,
  montoUsdt: 10,
  notaTarifa: 'Monto en bolívares sujeto a actualización periódica según variación económica. Confirma siempre antes de transferir.',

  pagoBs: {
    banco: 'Bancamiga',
    metodo: 'Pago Móvil o Transferencia',
    cedula: '26.221.000',
    cuenta: '0172 0111 5011 1969 9435',
    telefono: '0414-1305217'
  },

  pagoUsdt: {
    plataforma: 'Binance Pay',
    payId: '224402105'
  },

  temas: [
    { id: 'inicio-trh', etiqueta: 'Inicio de TRH (protocolo WPATH)' },
    { id: 'especialistas', etiqueta: 'Especialistas, horarios y costos' },
    { id: 'convenios', etiqueta: 'Convenios PLAFAM / VIHvos / farmacias' },
    { id: 'cirugia', etiqueta: 'Cirugía y requisitos (Hospital Vargas)' },
    { id: 'dudas-generales', etiqueta: 'Dudas generales sobre mi camino' }
  ],

  franjas: [
    'Lunes a viernes · Mañana (11:00 am – 1:00 pm)',
    'Lunes a viernes · Tarde temprana (1:00 pm – 3:30 pm)',
    'Lunes a viernes · Tarde (3:30 pm – 6:00 pm)',
    'A convenir por Telegram'
  ]
};

(function () {
  var congelar = function (obj) {
    if (!obj || typeof obj !== 'object') return obj;
    Object.keys(obj).forEach(function (k) { congelar(obj[k]); });
    return Object.freeze(obj);
  };
  congelar(window.UNITRANS_ASESORIA);
})();
