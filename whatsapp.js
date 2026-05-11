const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { procesarRespuesta } = require('./bot');
const { obtenerTodosLosNumeros, formatearNumero } = require('./contacts');
const estado = require('./estado');

const DEBUG_PATH = path.join(__dirname, 'debug.log');

let clienteWA = null;
let calendarAuth = null;
let numerosExcel = new Set(); // todos los números del Excel

function debug(msg) {
  const linea = `[${new Date().toLocaleTimeString()}] ${msg}\n`;
  fs.appendFileSync(DEBUG_PATH, linea);
}

// Normalizar un número para poder compararlo
function normalizar(num) {
  if (!num) return null;
  let n = String(num).replace(/[^0-9]/g, '');
  if (n.startsWith('0') && !n.startsWith('972')) {
    n = '972' + n.slice(1);
  }
  return n.length >= 10 ? n : null;
}

// Buscar si un número coincide con alguno del Excel
function buscarEnExcel(numero) {
  if (!numero) return null;
  const norm = normalizar(numero);
  if (!norm) return null;

  if (numerosExcel.has(norm)) return norm;

  // Coincidencia parcial (diferencias de código de país)
  for (const numExcel of numerosExcel) {
    if (norm.endsWith(numExcel.slice(-9)) || numExcel.endsWith(norm.slice(-9))) {
      return numExcel;
    }
  }
  return null;
}

function iniciarCliente(authCalendar) {
  calendarAuth = authCalendar;

  // Cargar todos los números del Excel para filtrar mensajes
  try {
    numerosExcel = obtenerTodosLosNumeros();
    debug(`Cargados ${numerosExcel.size} números del Excel`);
  } catch (err) {
    debug(`Error cargando Excel: ${err.message}`);
  }

  // En modo test, agregar el número de test al filtro
  if (config.TEST_NUMERO) {
    numerosExcel.add(String(config.TEST_NUMERO));
  }

  clienteWA = new Client({
    authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  });

  clienteWA.on('qr', (qr) => {
    console.log('\n📱 Escanea este código QR con WhatsApp en tu teléfono:\n');
    qrcode.generate(qr, { small: true });
    console.log('\n(Abre WhatsApp → Dispositivos vinculados → Vincular un dispositivo)\n');
  });

  clienteWA.on('ready', () => {
    console.log('✅ WhatsApp conectado y listo.\n');
  });

  clienteWA.on('auth_failure', () => {
    console.error('❌ Falló la autenticación de WhatsApp. Borra la carpeta .wwebjs_auth y vuelve a intentarlo.');
    process.exit(1);
  });

  clienteWA.on('disconnected', (reason) => {
    console.error(`\n❌ WhatsApp desconectado: ${reason}`);
    console.error('   Reiniciá el bot con: node index.js\n');
    process.exit(1);
  });

  clienteWA.on('message_create', async (msg) => {
    if (msg.fromMe) return;

    debug(`EVENT: from=${msg.from} type=${msg.type} body="${(msg.body || '').slice(0, 50)}"`);

    // Filtros rápidos
    if (msg.from === 'status@broadcast') return;
    if (msg.from.endsWith('@broadcast')) return;
    if (msg.from.endsWith('@g.us')) return;

    // === RESOLUCIÓN DE NÚMERO ===
    // Estrategia: usar el CHAT ID que siempre es @c.us para chats privados
    let numero = null;

    // Intento 1: msg.from es @c.us (camino rápido)
    if (msg.from.endsWith('@c.us')) {
      numero = msg.from.replace('@c.us', '');
      debug(`  Ruta @c.us: ${numero}`);
    }

    // Intento 2: obtener el chat (funciona para @lid y cualquier formato)
    if (!numero) {
      try {
        const chat = await msg.getChat();
        debug(`  Chat: id=${chat.id?._serialized} isGroup=${chat.isGroup}`);
        if (chat.isGroup) return;

        if (chat.id?._serialized?.endsWith('@c.us')) {
          numero = chat.id.user || chat.id._serialized.replace('@c.us', '');
          debug(`  Ruta chat.id: ${numero}`);
        }
      } catch (err) {
        debug(`  Error getChat: ${err.message}`);
      }
    }

    // Intento 3: getContact
    if (!numero) {
      try {
        const contact = await msg.getContact();
        debug(`  Contact: number=${contact.number} id=${contact.id?._serialized}`);
        numero = contact.number;
        if (!numero && contact.id?._serialized?.endsWith('@c.us')) {
          numero = contact.id.user;
        }
      } catch (err) {
        debug(`  Error getContact: ${err.message}`);
      }
    }

    if (!numero) {
      debug(`  NO SE PUDO RESOLVER NÚMERO — descartado`);
      return;
    }

    // Buscar coincidencia con la lista del Excel
    const numExcel = buscarEnExcel(numero);
    debug(`  buscarEnExcel(${numero}) = ${numExcel || 'NO MATCH'}`);
    if (!numExcel) return;

    // Ignorar mensajes sin texto
    const texto = msg.body;
    if (!texto || texto.trim() === '') return;

    debug(`  ✅ PROCESANDO: ${numExcel} → "${texto}"`);

    try {
      await procesarRespuesta(numExcel, texto, clienteWA);
    } catch (err) {
      debug(`  ERROR procesarRespuesta: ${err.message}`);
      console.error(`❌ Error procesando mensaje de ${numExcel}:`, err.message);
    }
  });

  clienteWA.initialize();
  return clienteWA;
}

async function enviarMensajes(contactos) {
  const delaySeg = config.DELAY_ENTRE_MENSAJES_SEG;

  let lista = contactos;
  if (config.TEST_NUMERO) {
    lista = [{ numero: String(config.TEST_NUMERO), filaIndex: null }];
    console.log(`\n🧪 Modo test activado — solo enviando a ${config.TEST_NUMERO}\n`);
  }

  console.log(`📤 Enviando mensaje a ${lista.length} contacto(s) con ${delaySeg}s de pausa entre cada uno...\n`);

  for (let i = 0; i < lista.length; i++) {
    const { numero, filaIndex } = lista[i];
    const numStr = String(numero);
    const destino = `${numStr}@c.us`;

    try {
      const esValido = await clienteWA.isRegisteredUser(destino);
      if (!esValido) {
        console.log(`⚠️  [${i + 1}/${lista.length}] ${numStr} — no tiene WhatsApp, saltando.`);
        continue;
      }

      await clienteWA.sendMessage(destino, config.MENSAJE_INICIAL);
      estado.marcarEnviado(numStr);
      console.log(`✉️  [${i + 1}/${lista.length}] Enviado a ${numStr}`);
    } catch (err) {
      console.error(`❌ [${i + 1}/${lista.length}] Error enviando a ${numStr}: ${err.message}`);
    }

    if (i < lista.length - 1) {
      await new Promise((r) => setTimeout(r, delaySeg * 1000));
    }
  }

  console.log('\n✅ Todos los mensajes enviados. El bot sigue escuchando respuestas...\n');
}

function obtenerCliente() {
  return clienteWA;
}

module.exports = { iniciarCliente, enviarMensajes, obtenerCliente };
