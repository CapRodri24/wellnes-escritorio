const $ = (id) => document.getElementById(id)
const mensaje = $('mensaje')

const mostrar = (texto, tipo = '') => {
  mensaje.textContent = texto
  mensaje.className = `mensaje ${tipo}`
}

const datos = () => ({
  cadena: $('cadena').value.trim(),
  host: $('host').value.trim(),
  port: $('port').value.trim(),
  database: $('database').value.trim(),
  user: $('user').value.trim(),
  password: $('password').value,
})

const ocupado = (si) => {
  $('probar').disabled = si
  $('guardar').disabled = si
}

window.wellness.estado().then((e) => {
  // Reconfigurar: se muestran los datos actuales menos la contraseña
  if (e.conexion) {
    $('host').value = e.conexion.host
    $('port').value = e.conexion.port
    $('database').value = e.conexion.database
    $('user').value = e.conexion.user
    $('password').placeholder = 'Vuelve a escribir la contraseña'
    $('filaCancelar').hidden = false
  }
})

$('probar').addEventListener('click', async () => {
  ocupado(true)
  mostrar('Probando conexión...')
  const r = await window.wellness.probar(datos())
  mostrar(r.ok ? 'Conexión correcta' : r.error, r.ok ? 'ok' : 'error')
  ocupado(false)
})

$('formulario').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  ocupado(true)
  mostrar('Probando y guardando...')
  const r = await window.wellness.guardar(datos())
  if (!r.ok) {
    mostrar(r.error, 'error')
    ocupado(false)
  }
})

$('cancelar').addEventListener('click', () => window.wellness.reintentar())
