const path = require('path');

module.exports = {
  // Ruta al archivo Excel con los contactos
  EXCEL_PATH: path.join(__dirname, 'David contactos shajak.xlsx'),

  // Tu nombre para el mensaje inicial
  TU_NOMBRE: 'David Serfaty',

  // Zona horaria de Israel
  TIMEZONE: 'Asia/Jerusalem',

  // Segundos de espera entre cada mensaje enviado (anti-ban)
  DELAY_ENTRE_MENSAJES_SEG: 10,

  // Modo test: si está definido, el bot solo envía a este número (el tuyo).
  // Ponlo en null para enviar a todos los contactos del Excel.
  // Formato: código de país + número sin + ni espacios, ej: '972501234567'
  TEST_NUMERO: null,

  // Link al formulario para quienes prefieren no hablar por teléfono.
  // Si está definido, se incluye al final del mensaje inicial.
  // Ponlo en null para no incluirlo.
  LINK_FORMULARIO: 'https://forms.gle/68cLCmtJsLsbTvKU6',

  // Primer mensaje: solo presentación, sin mencionar llamada ni formulario
  MENSAJE_INICIAL: `Hola, ¿cómo estás? 😊 Mi nombre es David Serfaty, soy voluntario en La Olei (https://www.olei.org.il), la organización que acompaña a los inmigrantes de habla hispana y portuguesa aquí en Israel.\n\n¿Nos conocés o escuchaste hablar de nosotros?`,

  // Mensaje cuando no conocen La Olei: comando "n <id>"
  MENSAJE_NO_CONOCE: `¡No hay problema! 😊 La Olei es una organización sin fines de lucro que acompaña a los inmigrantes de habla hispana y portuguesa en Israel. Estamos para ayudarte con trámites, el idioma, el trabajo y demas!! \n\nPodés conocernos más acá: https://www.olei.org.il`,

  // Mensaje de llamada/formulario: comando "s <id>" — funciona para ambos casos (conoce o no conoce Olei)
  get MENSAJE_SEGUIMIENTO() {
    const base = `¿Tendrías unos minutos esta semana para que te llame? 😊 ¿Qué día y hora te viene bien?`;
    if (this.LINK_FORMULARIO) {
      return base + `\n\nSi preferís, también podés completar este formulario en vez (maximo 3 minutos): ${this.LINK_FORMULARIO}`;
    }
    return base;
  },

  // Ruta a las credenciales de Google Calendar
  GOOGLE_CREDENTIALS_PATH: path.join(__dirname, 'credentials', 'google-credentials.json'),
  GOOGLE_TOKEN_PATH: path.join(__dirname, 'credentials', 'google-token.json'),
};
