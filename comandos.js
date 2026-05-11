const readline = require('readline');
const chrono = require('chrono-node');
const config = require('./config');
const { crearEvento } = require('./calendar');
const { procesarRespuesta } = require('./bot');
const estado = require('./estado');

function iniciarComandos(clienteWA, calendarAuth) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('');
  console.log('┌────────────────────────────────────────────────────────┐');
  console.log('│  Comandos:                                             │');
  console.log('│                                                        │');
  console.log('│  s <id>          → seguimiento (llamada + form)        │');
  console.log('│  n <id>          → no conoce Olei (presentación)       │');
  console.log('│  f <id>          → envía solo el formulario            │');
  console.log('│  c <id> <fecha>  → confirma llamada + Calendar         │');
  console.log('│  d <id>          → marcar como completado              │');
  console.log('│  l               → lista contactos por estado          │');
  console.log('│  t <num> <texto> → test: simula mensaje entrante       │');
  console.log('│                                                        │');
  console.log('│  Ejemplo: s 1 / c 1 lunes 15:00 / t 972... hola       │');
  console.log('└────────────────────────────────────────────────────────┘');
  console.log('');

  rl.on('line', async (linea) => {
    const partes = linea.trim().split(/\s+/);
    const cmd = partes[0]?.toLowerCase();

    if (!cmd) return;

    // ── HELP ──────────────────────────────────────────────────────────────
    if (cmd === 'help' || cmd === 'h') {
      console.log('');
      console.log('  s <id>          → seguimiento (llamada + formulario)');
      console.log('  n <id>          → no conoce Olei (presentación)');
      console.log('  f <id>          → envía solo el formulario');
      console.log('  c <id> <fecha>  → confirma llamada + Calendar');
      console.log('  d <id>          → marcar como completado');
      console.log('  l               → lista contactos por estado');
      console.log('  t <num> <texto> → test: simula mensaje entrante');
      console.log('');
      console.log('  Ejemplos: s 1 / n 1 / c 1 lunes 15:00');
      console.log('  Test:     t 972501234567 si');
      console.log('');
      return;
    }

    // ── LIST ──────────────────────────────────────────────────────────────
    if (cmd === 'l' || cmd === 'list') {
      estado.listar();
      return;
    }

    // ── TEST ──────────────────────────────────────────────────────────────
    if (cmd === 't' || cmd === 'test') {
      const numTest = partes[1];
      const textoTest = partes.slice(2).join(' ');
      if (!numTest || !textoTest) {
        console.log('❌ Uso: t <número> <texto>');
        console.log('   Ejemplo: t 972501234567 si\n');
        return;
      }
      console.log(`\n🧪 Simulando mensaje de ${numTest}: "${textoTest}"\n`);
      await procesarRespuesta(numTest, textoTest, clienteWA);
      return;
    }

    // ── Comandos que necesitan ID ─────────────────────────────────────────
    const input = partes[1];
    if (!input) {
      console.log(`❌ Falta el ID. Ejemplo: ${cmd} 1\n`);
      return;
    }

    const numero = estado.resolverNumero(input);
    const destino = `${numero}@c.us`;

    // ── DONE ──────────────────────────────────────────────────────────────
    if (cmd === 'd' || cmd === 'done') {
      estado.marcarCompletado(numero);
      console.log(`✅ [${input}] ${numero} marcado como completado.\n`);
      return;
    }

    // ── NO CONOCE ─────────────────────────────────────────────────────────
    if (cmd === 'n') {
      try {
        await clienteWA.sendMessage(destino, config.MENSAJE_NO_CONOCE);
        estado.registrarMensajeSaliente(numero, 'presentacion');
        console.log(`✅ Presentación enviada a [${input}] ${numero}\n`);
      } catch (err) {
        console.error(`❌ Error: ${err.message}\n`);
      }
      return;
    }

    // ── SEGUIMIENTO ───────────────────────────────────────────────────────
    if (cmd === 's') {
      try {
        await clienteWA.sendMessage(destino, config.MENSAJE_SEGUIMIENTO);
        estado.registrarMensajeSaliente(numero, 'seguimiento');
        console.log(`✅ Seguimiento enviado a [${input}] ${numero}\n`);
      } catch (err) {
        console.error(`❌ Error: ${err.message}\n`);
      }
      return;
    }

    // ── FORM ──────────────────────────────────────────────────────────────
    if (cmd === 'f') {
      if (!config.LINK_FORMULARIO) {
        console.log('❌ No hay formulario configurado en config.js\n');
        return;
      }
      try {
        await clienteWA.sendMessage(
          destino,
          `Te comparto nuestro formulario por si preferís completarlo en vez de una llamada 🙏\n${config.LINK_FORMULARIO}`
        );
        estado.registrarMensajeSaliente(numero, 'formulario');
        console.log(`✅ Formulario enviado a [${input}] ${numero}\n`);
      } catch (err) {
        console.error(`❌ Error: ${err.message}\n`);
      }
      return;
    }

    // ── CALL ──────────────────────────────────────────────────────────────
    if (cmd === 'c') {
      const textoFecha = partes.slice(2).join(' ');
      if (!textoFecha) {
        console.log('❌ Falta la fecha. Ejemplo: c 1 lunes 15:00\n');
        return;
      }

      const resultados = chrono.es.parse(textoFecha, new Date(), { forwardDate: true });
      if (resultados.length === 0) {
        console.log(`❌ No entendí la fecha "${textoFecha}".\n   Intentá: "lunes 15:00" o "12 de mayo 10:30"\n`);
        return;
      }

      const fecha = resultados[0].start.date();
      const dia = fecha.toLocaleDateString('es-IL', {
        weekday: 'long', day: 'numeric', month: 'long', timeZone: config.TIMEZONE,
      });
      const hora = fecha.toLocaleTimeString('es-IL', {
        hour: '2-digit', minute: '2-digit', timeZone: config.TIMEZONE,
      });

      try {
        await clienteWA.sendMessage(
          destino,
          `¡Perfecto! Te llamo el ${dia} a las ${hora}. ¡Hasta entonces! 😊`
        );
        estado.registrarMensajeSaliente(numero, `llamada: ${dia} ${hora}`);
        console.log(`✅ Confirmación enviada a [${input}] ${numero}: ${dia} a las ${hora}`);

        await crearEvento(calendarAuth, {
          titulo: `📞 Llamada entrevista — ${numero}`,
          fechaHoraISO: fecha.toISOString(),
          numero,
        });
      } catch (err) {
        console.error(`❌ Error: ${err.message}\n`);
      }
      return;
    }

    console.log(`❌ Comando desconocido: "${cmd}". Escribí "h" para ayuda.\n`);
  });
}

module.exports = { iniciarComandos };
