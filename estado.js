const fs = require('fs');
const path = require('path');

const ESTADO_PATH = path.join(__dirname, 'estado-bot.json');

// Estados posibles:
//   enviado        → le mandamos el mensaje, esperando su respuesta
//   respondio      → nos respondió, esperando nuestra acción
//   en_conversacion → le respondimos, conversación activa
//   completado     → caso cerrado, no necesita seguimiento

let datos = { contactos: {} };
let contadorId = 1;
const idANumero = new Map();
const numeroAId = new Map();

// Cargar estado desde disco
function cargar() {
  if (fs.existsSync(ESTADO_PATH)) {
    datos = JSON.parse(fs.readFileSync(ESTADO_PATH, 'utf-8'));
  }
  // Reconstruir mapas de IDs
  contadorId = 1;
  idANumero.clear();
  numeroAId.clear();
  for (const numero of Object.keys(datos.contactos)) {
    const id = contadorId++;
    idANumero.set(id, numero);
    numeroAId.set(numero, id);
  }
}

function guardar() {
  fs.writeFileSync(ESTADO_PATH, JSON.stringify(datos, null, 2));
}

function obtenerOCrear(numero) {
  if (!datos.contactos[numero]) {
    datos.contactos[numero] = { estado: 'enviado', mensajes: [] };
  }
  if (!numeroAId.has(numero)) {
    const id = contadorId++;
    idANumero.set(id, numero);
    numeroAId.set(numero, id);
  }
  return datos.contactos[numero];
}

function getId(numero) {
  return numeroAId.get(numero) || '?';
}

function resolverNumero(input) {
  const id = parseInt(input);
  if (!isNaN(id) && idANumero.has(id)) {
    return idANumero.get(id);
  }
  return input;
}

function marcarEnviado(numero) {
  const contacto = obtenerOCrear(numero);
  contacto.estado = 'enviado';
  contacto.mensajes.push({ de: 'bot', tipo: 'inicial', fecha: new Date().toISOString() });
  guardar();
}

function registrarMensajeEntrante(numero, texto) {
  const contacto = obtenerOCrear(numero);
  contacto.estado = 'respondio';
  contacto.mensajes.push({ de: 'contacto', texto, fecha: new Date().toISOString() });
  guardar();
}

function registrarMensajeSaliente(numero, tipo) {
  const contacto = obtenerOCrear(numero);
  contacto.estado = 'en_conversacion';
  contacto.mensajes.push({ de: 'bot', tipo, fecha: new Date().toISOString() });
  guardar();
}

function marcarCompletado(numero) {
  const contacto = obtenerOCrear(numero);
  contacto.estado = 'completado';
  guardar();
}

function obtenerEstado(numero) {
  return datos.contactos[numero]?.estado || null;
}

function obtenerTodos() {
  return datos.contactos;
}

function obtenerEnviados() {
  return new Set(
    Object.entries(datos.contactos)
      .filter(([_, c]) => c.mensajes.some(m => m.de === 'bot' && m.tipo === 'inicial'))
      .map(([num]) => num)
  );
}

function listar() {
  const contactos = Object.entries(datos.contactos);
  if (contactos.length === 0) {
    console.log('\n   No hay contactos registrados.\n');
    return;
  }

  const estados = {
    enviado: '📤 Enviado',
    respondio: '💬 Respondió',
    en_conversacion: '🔄 En conversación',
    completado: '✅ Completado',
  };

  console.log('');
  for (const estado of ['respondio', 'enviado', 'en_conversacion', 'completado']) {
    const grupo = contactos.filter(([_, c]) => c.estado === estado);
    if (grupo.length === 0) continue;

    console.log(`  ${estados[estado]} (${grupo.length}):`);
    for (const [numero, c] of grupo) {
      const id = numeroAId.get(numero);
      const ultimoMsg = c.mensajes.filter(m => m.de === 'contacto').pop();
      const preview = ultimoMsg ? `"${ultimoMsg.texto.slice(0, 40)}"` : '';
      console.log(`    [${id}] ${numero}  ${preview}`);
    }
    console.log('');
  }
}

module.exports = {
  cargar, guardar, obtenerOCrear, getId, resolverNumero,
  marcarEnviado, registrarMensajeEntrante, registrarMensajeSaliente,
  marcarCompletado, obtenerEstado, obtenerTodos, obtenerEnviados, listar,
};
