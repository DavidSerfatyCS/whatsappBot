const XLSX = require('xlsx');
const config = require('./config');

// Columnas del Excel (índice 0)
const COL_CELULAR = 0;   // "Celular EN ISRAEL"
const COL_EMAIL = 1;     // "E-mail"
const COL_CONTACTADO = 5; // "LOGRE CONTACTAR SI-NO"
const COL_FECHA = 9;     // "Fecha del contacto"

function formatearNumero(raw) {
  if (!raw || typeof raw !== 'string') return null;

  // Quitar espacios, guiones, paréntesis, puntos
  let num = raw.replace(/[\s\-().]/g, '');

  // Si empieza con +, quitar el +
  if (num.startsWith('+')) num = num.slice(1);

  // Si empieza con 00, quitar los 00
  if (num.startsWith('00')) num = num.slice(2);

  // Si empieza con 0 (número local israelí), agregar código de país 972
  if (num.startsWith('0') && !num.startsWith('972')) {
    num = '972' + num.slice(1);
  }

  // Validación mínima: al menos 10 dígitos
  if (!/^\d{10,15}$/.test(num)) return null;

  return num;
}

// Devuelve solo contactos no contactados (para enviar el primer mensaje)
function leerContactos() {
  const wb = XLSX.readFile(config.EXCEL_PATH);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(ws, { header: 1 });

  const contactos = [];
  const numerosVistos = new Set();

  for (let i = 1; i < filas.length; i++) {
    const fila = filas[i];
    if (!fila || fila.length === 0) continue;

    const celularRaw = fila[COL_CELULAR];
    const email = fila[COL_EMAIL] || '';
    const yaContactado = fila[COL_CONTACTADO];

    if (yaContactado && String(yaContactado).trim().toUpperCase() === 'SI') continue;

    const numero = formatearNumero(String(celularRaw || ''));
    if (!numero) continue;

    if (numerosVistos.has(numero)) continue;
    numerosVistos.add(numero);

    contactos.push({
      numero,
      email: String(email).trim(),
      filaIndex: i,
    });
  }

  return contactos;
}

// Devuelve TODOS los números del Excel (para filtrar mensajes entrantes)
function obtenerTodosLosNumeros() {
  const wb = XLSX.readFile(config.EXCEL_PATH);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(ws, { header: 1 });

  const numeros = new Set();

  for (let i = 1; i < filas.length; i++) {
    const fila = filas[i];
    if (!fila || fila.length === 0) continue;

    const numero = formatearNumero(String(fila[COL_CELULAR] || ''));
    if (numero) numeros.add(numero);
  }

  return numeros;
}

function marcarContactado(filaIndex) {
  const wb = XLSX.readFile(config.EXCEL_PATH);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(ws, { header: 1 });

  const fila = filas[filaIndex];
  if (!fila) return;

  fila[COL_CONTACTADO] = 'SI';
  fila[COL_FECHA] = new Date().toLocaleDateString('es-IL');

  const nuevaHoja = XLSX.utils.aoa_to_sheet(filas);
  wb.Sheets[wb.SheetNames[0]] = nuevaHoja;
  XLSX.writeFile(wb, config.EXCEL_PATH);
}

module.exports = { leerContactos, obtenerTodosLosNumeros, marcarContactado, formatearNumero };
