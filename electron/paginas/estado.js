const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)

if (params.get('modo') === 'error') {
  $('titulo').textContent = params.get('titulo') || 'No se pudo iniciar'
  $('detalle').textContent = params.get('mensaje') || ''
  $('girando').hidden = true
  $('acciones').hidden = false
  const log = params.get('log')
  if (log) {
    $('log').textContent = log
    $('detalles').hidden = false
  }
}

$('reintentar').addEventListener('click', () => window.wellness.reintentar())
$('configurar').addEventListener('click', () => window.wellness.configurar())
$('registro').addEventListener('click', () => window.wellness.abrirRegistro())
$('salir').addEventListener('click', () => window.wellness.salir())
