// electron/preload-local.cjs
// Solo para las pantallas propias de la app (configuración y errores).
// La ventana del sistema NO recibe este preload.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('wellness', {
  estado: () => ipcRenderer.invoke('wellness:estado'),
  probar: (datos) => ipcRenderer.invoke('wellness:probar', datos),
  guardar: (datos) => ipcRenderer.invoke('wellness:guardar', datos),
  reintentar: () => ipcRenderer.invoke('wellness:reintentar'),
  configurar: () => ipcRenderer.invoke('wellness:configurar'),
  abrirRegistro: () => ipcRenderer.invoke('wellness:abrir-registro'),
  salir: () => ipcRenderer.invoke('wellness:salir'),
})
