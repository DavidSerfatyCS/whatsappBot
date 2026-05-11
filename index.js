const readline = require('readline');
const config = require('./config');
const estado = require('./estado');
const { leerContactos } = require('./contacts');
const { obtenerCliente: obtenerClienteCalendar } = require('./calendar');
const { iniciarCliente, enviarMensajes } = require('./whatsapp');
const { iniciarComandos } = require('./comandos');

function preguntar(pregunta) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(pregunta, (resp) => {
      rl.close();
      resolve(resp.trim().toLowerCase());
    });
  });
}

async function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║     Bot de WhatsApp — Entrevistas        ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log('');

  // Cargar estado persistente
  estado.cargar();

  // 1. Leer contactos del Excel
  console.log('📊 Leyendo contactos del Excel...');
  let contactos;
  try {
    contactos = leerContactos();
  } catch (err) {
    console.error('❌ Error leyendo el Excel:', err.message);
    console.error('   Verifica que el archivo existe y no está abierto en Excel.');
    process.exit(1);
  }

  if (contactos.length === 0) {
    console.log('ℹ️  No hay contactos nuevos con número de celular para contactar.');
    console.log('   (Todos ya fueron marcados como contactados, o no tienen número)');
  }

  // Mostrar resumen del estado
  const todos = estado.obtenerTodos();
  const totalEstado = Object.keys(todos).length;

  if (config.TEST_NUMERO) {
    console.log(`🧪 MODO TEST — solo se enviará a ${config.TEST_NUMERO}\n`);
  } else if (contactos.length > 0) {
    console.log(`✅ ${contactos.length} contacto(s) nuevos para contactar.`);
  }
  if (totalEstado > 0) {
    const respondieron = Object.values(todos).filter(c => c.estado === 'respondio').length;
    const enviados = Object.values(todos).filter(c => c.estado === 'enviado').length;
    console.log(`📊 Estado: ${enviados} esperando respuesta, ${respondieron} respondieron (escribí "l" para ver detalles)`);
  }
  console.log('');

  // 2. Configurar Google Calendar (opcional)
  let calendarAuth = null;
  const usarCalendar = await preguntar('📅 ¿Conectar Google Calendar? (s/n): ');
  if (usarCalendar === 's' || usarCalendar === 'si' || usarCalendar === 'sí') {
    calendarAuth = await obtenerClienteCalendar();
    if (!calendarAuth) {
      console.log('   (Sin calendario — las fechas se mostrarán solo en consola)\n');
    } else {
      console.log('✅ Google Calendar configurado.\n');
    }
  } else {
    console.log('   (Saltando Calendar)\n');
  }

  // 3. Iniciar WhatsApp
  console.log('📱 Iniciando WhatsApp...');
  const clienteWA = iniciarCliente(calendarAuth);

  await new Promise((resolve) => clienteWA.once('ready', resolve));

  // 4. Confirmar antes de enviar
  if (contactos.length > 0) {
    const destinatarios = config.TEST_NUMERO
      ? `1 contacto en modo test (${config.TEST_NUMERO})`
      : `${contactos.length} contacto(s)`;
    const respuesta = await preguntar(`\n¿Enviar el mensaje a ${destinatarios}? (s/n): `);

    if (respuesta === 's' || respuesta === 'si' || respuesta === 'sí') {
      await enviarMensajes(contactos);
    } else {
      console.log('\nCancelado. El bot sigue escuchando respuestas.\n');
    }
  }

  // 5. Iniciar interfaz de comandos
  iniciarComandos(clienteWA, calendarAuth);
}

process.on('unhandledRejection', (err) => {
  console.error('\n❌ Error no manejado:', err.message || err);
});

main().catch((err) => {
  console.error('Error fatal:', err);
  process.exit(1);
});
