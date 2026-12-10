// electron/actualizador.cjs
// Actualización automática desde GitHub Releases (electron-updater).
// - Busca al abrir, cada 4 horas y al volver de suspensión.
// - Descarga en segundo plano mostrando el progreso en la barra de tareas.
// - Al terminar ofrece "Reiniciar ahora"; si no, se instala al cerrar la app.
const { app, BrowserWindow, Notification, dialog, powerMonitor } = require('electron')
const { autoUpdater } = require('electron-updater')
const fs = require('fs')
const path = require('path')

const CADA_MS = 4 * 60 * 60 * 1000
const PRIMERA_MS = 15 * 1000

let configurado = false
let buscando = false
let manual = false
let versionAvisada = null
let versionLista = null

const ventana = () => BrowserWindow.getAllWindows()[0] || null

// Registro propio de actualizaciones (para soporte)
function registro() {
  const archivo = path.join(app.getPath('userData'), 'logs', 'actualizaciones.log')
  fs.mkdirSync(path.dirname(archivo), { recursive: true })
  const escribir = (nivel) => (...partes) =>
    fs.appendFile(
      archivo,
      `${new Date().toISOString()} [${nivel}] ${partes.map(String).join(' ')}\n`,
      () => {}
    )
  return { info: escribir('info'), warn: escribir('warn'), error: escribir('error'), debug: () => {} }
}

function avisar(titulo, cuerpo) {
  if (Notification.isSupported()) new Notification({ title: titulo, body: cuerpo }).show()
}

async function preguntarReinicio(version) {
  const r = await dialog.showMessageBox(ventana() || undefined, {
    type: 'info',
    title: 'Actualización lista',
    message: `Wellness Escritorio ${version} está lista para instalarse.`,
    detail:
      'Se instalará al reiniciar la aplicación. Si eliges "Al cerrar", se ' +
      'instalará sola la próxima vez que cierres Wellness.',
    buttons: ['Reiniciar ahora', 'Al cerrar'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })
  if (r.response === 0) {
    // Silenciosa y vuelve a abrir la app al terminar
    setImmediate(() => autoUpdater.quitAndInstall(true, true))
  }
}

async function buscar(esManual = false) {
  if (versionLista) {
    if (esManual) await preguntarReinicio(versionLista)
    return
  }
  if (buscando) return
  buscando = true
  manual = esManual
  try {
    await autoUpdater.checkForUpdates()
  } catch {
    // El error se informa en el evento 'error'
  } finally {
    buscando = false
  }
}

function configurar() {
  if (configurado) return
  // En desarrollo no hay instalador que actualizar. Para probar el flujo se
  // puede forzar con WELLNESS_PROBAR_ACTUALIZADOR=1 y un dev-app-update.yml.
  const forzar = process.env.WELLNESS_PROBAR_ACTUALIZADOR === '1'
  if (!app.isPackaged && !forzar) return
  configurado = true

  autoUpdater.logger = registro()
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowDowngrade = false
  autoUpdater.disableWebInstaller = true
  if (forzar) autoUpdater.forceDevUpdateConfig = true

  autoUpdater.on('update-available', (info) => {
    if (versionAvisada === info.version) return
    versionAvisada = info.version
    avisar('Actualización disponible', `Descargando Wellness Escritorio ${info.version}...`)
  })
  autoUpdater.on('update-not-available', () => {
    if (!manual) return
    dialog.showMessageBox(ventana() || undefined, {
      type: 'info',
      message: 'Wellness Escritorio está actualizado',
      detail: `Versión ${app.getVersion()}`,
    })
  })
  autoUpdater.on('download-progress', (p) => {
    ventana()?.setProgressBar(Math.max(0, Math.min(1, p.percent / 100)))
  })
  autoUpdater.on('update-downloaded', (info) => {
    ventana()?.setProgressBar(-1)
    if (versionLista === info.version) return
    versionLista = info.version
    preguntarReinicio(info.version)
  })
  autoUpdater.on('error', (error) => {
    ventana()?.setProgressBar(-1)
    if (!manual) return // sin internet, etc.: se reintenta en el próximo ciclo
    dialog.showMessageBox(ventana() || undefined, {
      type: 'warning',
      message: 'No se pudo buscar actualizaciones',
      detail: 'Revisa la conexión a internet e inténtalo más tarde.\n\n' + (error?.message || ''),
    })
  })

  setTimeout(() => buscar(false), PRIMERA_MS)
  setInterval(() => buscar(false), CADA_MS).unref()
  powerMonitor.on('resume', () => setTimeout(() => buscar(false), PRIMERA_MS))
}

module.exports = { configurar, buscarManual: () => buscar(true) }
