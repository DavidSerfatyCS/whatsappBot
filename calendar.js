const fs = require('fs');
const http = require('http');
const { google } = require('googleapis');
const config = require('./config');

const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];
const LOCAL_PORT = 3000;
const REDIRECT_URI = `http://localhost:${LOCAL_PORT}`;

async function obtenerCliente() {
  if (!fs.existsSync(config.GOOGLE_CREDENTIALS_PATH)) {
    console.log('\n⚠️  No encontré el archivo de credenciales de Google Calendar.');
    console.log('   Sigue las instrucciones en el README para configurarlo.');
    console.log('   Por ahora, las fechas acordadas se mostrarán solo en consola.\n');
    return null;
  }

  const credenciales = JSON.parse(fs.readFileSync(config.GOOGLE_CREDENTIALS_PATH));
  const { client_secret, client_id } = credenciales.installed || credenciales.web;
  const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, REDIRECT_URI);

  if (fs.existsSync(config.GOOGLE_TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(config.GOOGLE_TOKEN_PATH));
    oAuth2Client.setCredentials(token);
    return oAuth2Client;
  }

  // Primera vez: abrir navegador y capturar el código con un servidor local
  const authUrl = oAuth2Client.generateAuthUrl({ access_type: 'offline', scope: SCOPES });

  console.log('\n🔑 Abrí este link en tu navegador para autorizar Google Calendar:');
  console.log('\n   ' + authUrl + '\n');
  console.log('   (El bot captura el código automáticamente — no necesitás copiar nada)\n');

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const params = new URL(req.url, REDIRECT_URI).searchParams;
      const code = params.get('code');
      const error = params.get('error');

      if (error) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h2>❌ Acceso denegado. Podés cerrar esta pestaña.</h2>');
        server.close();
        reject(new Error(`Acceso denegado: ${error}`));
        return;
      }

      if (code) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h2>✅ ¡Autorización completada! Podés cerrar esta pestaña y volver al bot.</h2>');
        server.close();
        resolve(code);
      }
    });

    server.listen(LOCAL_PORT, () => {
      console.log(`   Esperando autorización en puerto ${LOCAL_PORT}...`);
    });

    server.on('error', (err) => {
      reject(new Error(`No se pudo iniciar el servidor local en puerto ${LOCAL_PORT}: ${err.message}`));
    });
  });

  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);
  fs.writeFileSync(config.GOOGLE_TOKEN_PATH, JSON.stringify(tokens));
  console.log('✅ Google Calendar autorizado y token guardado.\n');
  return oAuth2Client;
}

async function crearEvento(auth, { titulo, fechaHoraISO, numero }) {
  if (!auth) {
    console.log(`📅 [Sin calendario] Evento a crear: "${titulo}" el ${fechaHoraISO}`);
    return;
  }

  const calendar = google.calendar({ version: 'v3', auth });

  const inicio = new Date(fechaHoraISO);
  const fin = new Date(inicio.getTime() + 5 * 60 * 1000); // 5 minutos después

  const evento = {
    summary: titulo,
    description: `Llamada de entrevista de 5 minutos con ${numero}`,
    start: { dateTime: inicio.toISOString(), timeZone: config.TIMEZONE },
    end: { dateTime: fin.toISOString(), timeZone: config.TIMEZONE },
  };

  try {
    const res = await calendar.events.insert({ calendarId: 'primary', resource: evento });
    console.log(`📅 Evento creado en Google Calendar: ${res.data.htmlLink}`);
    return res.data;
  } catch (err) {
    console.error('❌ Error creando evento en Calendar:', err.message);
  }
}

module.exports = { obtenerCliente, crearEvento };
