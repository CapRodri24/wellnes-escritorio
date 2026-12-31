// scripts/sincronizar.cjs
// Trae a esta app el back y el front de Wellness (los proyectos web) y les
// aplica los únicos ajustes que necesita el escritorio:
//   back:  entrega el front (STATIC_DIR), escucha solo en esta PC (HOST),
//          usa bcryptjs (bcrypt nativo no funciona dentro de Electron)
//   front: la API está en el mismo origen (front/.env.production)
//
// Uso:  npm run sincronizar
//       npm run sincronizar -- <ruta-wellness-back> <ruta-wellness-front>
// Por defecto busca ../wellness-back y ../wellness-front.
// Solo copia archivos versionados en git (nada de .env ni node_modules).
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const ORIGEN_BACK = path.resolve(process.argv[2] || path.join(RAIZ, '..', 'wellness-back'))
const ORIGEN_FRONT = path.resolve(process.argv[3] || path.join(RAIZ, '..', 'wellness-front'))

// Archivos de los proyectos web que no hacen falta en el escritorio
const OMITIR = {
  back: new Set(['hashPasswords.js', 'run-cron-manual.js', '.env.copy', '.env', 'package-lock.json']),
  // base.sql trae un usuario admin de ejemplo con su hash
  front: new Set(['base.sql', 'update.sql', '.env']),
}
// Archivos propios del escritorio que no vienen de la web
const PROPIOS = {
  // El lock del back es propio: lleva bcryptjs en vez de bcrypt
  back: new Set(['package-lock.json']),
  front: new Set(['.env.production']),
}

function archivosGit(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) {
    throw new Error(`No se encontró el repositorio en ${dir}`)
  }
  return execFileSync('git', ['ls-files', '-z'], { cwd: dir, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}

function listar(dir, base = dir, salida = []) {
  if (!fs.existsSync(dir)) return salida
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist') continue
    const ruta = path.join(dir, e.name)
    if (e.isDirectory()) listar(ruta, base, salida)
    else salida.push(path.relative(base, ruta).split(path.sep).join('/'))
  }
  return salida
}

function copiar(nombre, origen) {
  const destino = path.join(RAIZ, nombre)
  const archivos = archivosGit(origen).filter(
    // Los update-AAAA-MM-DD.sql se ejecutan aparte en la base
    (f) => !OMITIR[nombre].has(f) && !/^update-.*\.sql$/.test(f)
  )
  const nuevos = new Set(archivos)

  // Borra lo que ya no existe en la web (sin tocar node_modules, dist ni lo propio)
  for (const f of listar(destino)) {
    if (!nuevos.has(f) && !PROPIOS[nombre].has(f)) fs.rmSync(path.join(destino, f))
  }
  for (const f of archivos) {
    const a = path.join(origen, f)
    const b = path.join(destino, f)
    fs.mkdirSync(path.dirname(b), { recursive: true })
    fs.copyFileSync(a, b)
  }
  console.log(`${nombre}: ${archivos.length} archivos copiados desde ${origen}`)
}

function reemplazar(archivo, buscar, poner, descripcion) {
  const ruta = path.join(RAIZ, archivo)
  const texto = fs.readFileSync(ruta, 'utf8')
  if (texto.includes(poner)) return
  if (!texto.includes(buscar)) {
    throw new Error(`No se pudo aplicar "${descripcion}" en ${archivo}: cambió el código de origen`)
  }
  fs.writeFileSync(ruta, texto.replace(buscar, poner))
}

function ajustarBack() {
  reemplazar(
    'back/index.js',
    '// Manejador de errores global',
    `// ============================================
// APP DE ESCRITORIO: este mismo servidor entrega el front
// (STATIC_DIR la define Electron). Así las rutas de React funcionan al
// recargar y no hay problemas de CORS.
// ============================================
if (process.env.STATIC_DIR) {
  const path = require("path");
  const staticDir = path.resolve(process.env.STATIC_DIR);
  app.use(express.static(staticDir, { index: false }));
  app.get(/^\\/(?!api\\/).*/, (req, res) => {
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

// Manejador de errores global`,
    'servir el front'
  )
  reemplazar(
    'back/index.js',
    'app.listen(PORT, () => {',
    `// En escritorio solo se escucha en esta PC (HOST=127.0.0.1)
    app.listen(PORT, process.env.HOST || undefined, () => {`,
    'escuchar solo en esta PC'
  )

  for (const f of listar(path.join(RAIZ, 'back'))) {
    if (!f.endsWith('.js')) continue
    const ruta = path.join(RAIZ, 'back', f)
    const texto = fs.readFileSync(ruta, 'utf8')
    const nuevo = texto
      .replace(/require\("bcrypt"\)/g, 'require("bcryptjs")')
      .replace(/require\('bcrypt'\)/g, "require('bcryptjs')")
    if (nuevo !== texto) fs.writeFileSync(ruta, nuevo)
  }

  const rutaPkg = path.join(RAIZ, 'back', 'package.json')
  const pkg = JSON.parse(fs.readFileSync(rutaPkg, 'utf8'))
  pkg.name = 'wellness-escritorio-back'
  delete pkg.homepage
  delete pkg.bugs
  delete pkg.repository
  pkg.scripts = { start: 'node index.js' }
  if (pkg.dependencies.bcrypt) {
    delete pkg.dependencies.bcrypt
    pkg.dependencies.bcryptjs = '^3.0.3'
  }
  delete pkg.dependencies.nodemon
  pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort())
  pkg.private = true
  fs.writeFileSync(rutaPkg, JSON.stringify(pkg, null, 2) + '\n')

  // Deja el lock del back de acuerdo con su package.json (lo exige npm ci)
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: path.join(RAIZ, 'back'),
    stdio: 'inherit',
    shell: true,
  })
}

copiar('back', ORIGEN_BACK)
copiar('front', ORIGEN_FRONT)
ajustarBack()
console.log('Listo. Para probar en esta PC: npm run instalar && npm run dev')
