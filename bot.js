const notifier = require('node-notifier');
const config = require('./config');
const estado = require('./estado');

function detectarRespuesta(texto) {
  const t = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (t.length === 0) return null;

  const negativo = /\b(no|nope|nunca|jamas|para nada|no los conozco|no las conozco|no conozco|no los conocia|no las conocia|no escuche|no se|desconozco|ni idea|tampoco)\b/;
  if (negativo.test(t)) return 'no';

  const positivo = /\b(si+|sip|sep|yes|yeah|claro|obvio|dale|por supuesto|las conozco|los conozco|conozco|conocia|escuche|escuche hablar|me suena|algo se|se algo|creo que si|mas o menos)\b/;
  if (positivo.test(t)) return 'si';

  return null;
}

function notificar(numero, texto, id, accionAuto) {
  console.log('\n' + '─'.repeat(60));
  console.log(`📱 [${id}] ${numero}:\n"${texto}"`);
  if (accionAuto) {
    console.log(`🤖 Auto-respondido: ${accionAuto}`);
  } else {
    console.log(`   → Respondé con: s ${id} / n ${id} / f ${id} / c ${id} <fecha>`);
  }
  console.log('─'.repeat(60));

  notifier.notify({
    title: `💬 [${id}] nueva respuesta`,
    message: `[${id}] ${numero}: ${texto.slice(0, 80)}`,
    sound: true,
  });
}

async function procesarRespuesta(numero, texto, clienteWA) {
  // Registrar mensaje entrante en el estado persistente
  estado.registrarMensajeEntrante(numero, texto);
  const id = estado.getId(numero);
  const estadoActual = estado.obtenerEstado(numero);

  // Solo auto-responder si es la primera respuesta del contacto
  if (estadoActual === 'respondio') {
    // Verificar si es su primer mensaje (solo 1 mensaje de contacto en historial)
    const contacto = estado.obtenerOCrear(numero);
    const msgContacto = contacto.mensajes.filter(m => m.de === 'contacto');

    if (msgContacto.length === 1) {
      // Primer mensaje: intentar detectar sí/no
      const deteccion = detectarRespuesta(texto);

      if (deteccion === 'si' && clienteWA) {
        notificar(numero, texto, id, 'seguimiento (llamada/formulario)');
        try {
          await clienteWA.sendMessage(`${numero}@c.us`, config.MENSAJE_SEGUIMIENTO);
          estado.registrarMensajeSaliente(numero, 'seguimiento');
        } catch (err) {
          console.error(`❌ Error auto-respondiendo a ${numero}: ${err.message}`);
        }
        return;
      } else if (deteccion === 'no' && clienteWA) {
        notificar(numero, texto, id, 'presentación de Olei');
        try {
          await clienteWA.sendMessage(`${numero}@c.us`, config.MENSAJE_NO_CONOCE);
          estado.registrarMensajeSaliente(numero, 'presentacion');
        } catch (err) {
          console.error(`❌ Error auto-respondiendo a ${numero}: ${err.message}`);
        }
        return;
      }
    }
  }

  // Cualquier otro caso: notificar al usuario
  notificar(numero, texto, id, null);
}

module.exports = { procesarRespuesta, detectarRespuesta };
