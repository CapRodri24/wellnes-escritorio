// electron/config.cjs
// Configuración de la conexión, guardada CIFRADA con el cifrado de Windows
// del usuario (safeStorage). Nunca va dentro del instalador.
const { app, safeStorage } = require('electron')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const archivo = () => path.join(app.getPath('userData'), 'conexion.dat')

function leer() {
  try {
    if (!fs.existsSync(archivo())) return null
    if (!safeStorage.isEncryptionAvailable()) return null
    const datos = JSON.parse(safeStorage.decryptString(fs.readFileSync(archivo())))
    return datos && datos.host ? datos : null
  } catch (error) {
    console.error('[CONFIG] No se pudo leer la configuración:', error.message)
    return null
  }
}

function guardar(conexion) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows no permite cifrar datos para este usuario')
  }
  const anterior = leer()
  const datos = {
    host: String(conexion.host).trim(),
    port: Number(conexion.port) || 5432,
    database: String(conexion.database || 'postgres').trim(),
    user: String(conexion.user).trim(),
    password: String(conexion.password),
    // Firma de las sesiones: propia de esta PC y se conserva al reconfigurar
    jwtSecret: anterior?.jwtSecret || crypto.randomBytes(48).toString('hex'),
  }
  fs.mkdirSync(path.dirname(archivo()), { recursive: true })
  fs.writeFileSync(archivo(), safeStorage.encryptString(JSON.stringify(datos)))
  return datos
}

// Acepta una cadena "postgresql://usuario:clave@host:puerto/base"
function desdeCadena(cadena) {
  const url = new URL(String(cadena).trim())
  if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error('La cadena debe empezar con postgresql://')
  return {
    host: url.hostname,
    port: Number(url.port) || 5432,
    database: decodeURIComponent(url.pathname.replace(/^\//, '')) || 'postgres',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  }
}

function validar(c) {
  for (const campo of ['host', 'user', 'password']) {
    if (!c || !String(c[campo] || '').trim()) throw new Error(`Falta el dato: ${campo}`)
  }
  const puerto = Number(c.port) || 5432
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) throw new Error('Puerto inválido')
}

module.exports = { leer, guardar, desdeCadena, validar }
