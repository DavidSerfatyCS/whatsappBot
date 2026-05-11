// Test offline — correr con: node test-deteccion.js

const { detectarRespuesta } = require('./bot');
const { leerContactos, obtenerTodosLosNumeros } = require('./contacts');
const estado = require('./estado');

// ── Test: detección de sí/no ─────────────────────────────────────────────────

const casosTest = [
  ['si', 'si'], ['Si', 'si'], ['SI', 'si'], ['sí', 'si'], ['Sí', 'si'],
  ['sip', 'si'], ['sep', 'si'], ['yes', 'si'], ['yeah', 'si'],
  ['claro', 'si'], ['Claro!', 'si'], ['obvio', 'si'], ['dale', 'si'],
  ['por supuesto', 'si'], ['sí, los conozco', 'si'], ['Si los conozco!', 'si'],
  ['escuché hablar de ustedes', 'si'], ['me suena', 'si'], ['creo que si', 'si'],
  ['mas o menos', 'si'], ['Siii', 'si'],

  ['no', 'no'], ['No', 'no'], ['NO', 'no'], ['nope', 'no'],
  ['nunca', 'no'], ['jamas', 'no'], ['jamás', 'no'], ['para nada', 'no'],
  ['no los conozco', 'no'], ['No, nunca escuché de ustedes', 'no'],
  ['ni idea', 'no'], ['desconozco', 'no'], ['tampoco', 'no'],
  ['no sé quiénes son', 'no'],

  ['Hola', null], ['quiénes son?', null], ['qué quieren?', null],
  ['👍', null], ['jajaja', null], ['buenas', null],
  ['hola, cómo conseguiste mi número?', null], ['', null],
];

console.log('\n══ TEST: Detección sí/no ══\n');
let ok = 0, fail = 0;
for (const [input, esperado] of casosTest) {
  const r = detectarRespuesta(input);
  if (r === esperado) { ok++; }
  else { fail++; console.log(`  ❌ "${input}" → esperado: ${esperado}, obtuvo: ${r}`); }
}
console.log(`  ✅ ${ok} pasaron, ❌ ${fail} fallaron\n`);

// ── Test: Excel ──────────────────────────────────────────────────────────────
console.log('══ TEST: Excel ══\n');
try {
  const contactos = leerContactos();
  const todos = obtenerTodosLosNumeros();
  console.log(`  Nuevos: ${contactos.length} | Total en Excel: ${todos.size}`);
  console.log(`  Primeros 5: ${[...todos].slice(0, 5).join(', ')}\n`);
} catch (err) {
  console.log(`  ❌ Error: ${err.message}\n`);
}

// ── Test: Estado ─────────────────────────────────────────────────────────────
console.log('══ TEST: Estado persistente ══\n');
estado.cargar();
estado.marcarEnviado('972000000001');
estado.registrarMensajeEntrante('972000000001', 'si');
estado.registrarMensajeSaliente('972000000001', 'seguimiento');
estado.marcarCompletado('972000000001');

const e = estado.obtenerEstado('972000000001');
console.log(`  Estado después de completar: ${e} ${e === 'completado' ? '✅' : '❌'}`);

// Limpiar test data
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'estado-bot.json')));
delete data.contactos['972000000001'];
fs.writeFileSync(path.join(__dirname, 'estado-bot.json'), JSON.stringify(data, null, 2));
console.log('  Limpiado dato de test ✅\n');

// ── Test: Simulación de procesarRespuesta ────────────────────────────────────
console.log('══ TEST: Simular mensaje entrante ══\n');
const { procesarRespuesta } = require('./bot');
estado.cargar(); // recargar sin test data

(async () => {
  estado.marcarEnviado('972999999999');
  console.log('  Simulando respuesta "si" de 972999999999...');
  await procesarRespuesta('972999999999', 'si', null); // null = no enviar WhatsApp real
  const est = estado.obtenerEstado('972999999999');
  console.log(`  Estado: ${est} ${est === 'respondio' ? '✅ (respondio — auto-reply necesita WhatsApp real)' : '❌'}\n`);

  // Limpiar
  const data2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'estado-bot.json')));
  delete data2.contactos['972999999999'];
  fs.writeFileSync(path.join(__dirname, 'estado-bot.json'), JSON.stringify(data2, null, 2));
  console.log('  Limpiado ✅\n');
})();
