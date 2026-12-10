// scripts/version.cjs
// Calcula la versión a publicar SIN hacer commits en main:
//   siguiente = la mayor entre package.json y (última etiqueta vX.Y.Z + 1 parche).
// Así, para un salto grande (2.0.0) basta con cambiarla en package.json.
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const archivo = path.join(__dirname, '..', 'package.json')
const pkg = JSON.parse(fs.readFileSync(archivo, 'utf8'))

const partes = (v) => v.replace(/^v/, '').split('.').map(Number)
const mayor = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i] ? a : b
  return a
}

let etiquetas = []
try {
  etiquetas = execSync('git tag --list "v*"', { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
} catch {
  /* sin etiquetas todavía */
}

let siguiente = partes(pkg.version)
if (etiquetas.length) {
  const ultima = etiquetas.map(partes).reduce(mayor)
  siguiente = mayor(siguiente, [ultima[0], ultima[1], ultima[2] + 1])
}

const version = siguiente.join('.')
pkg.version = version
fs.writeFileSync(archivo, JSON.stringify(pkg, null, 2) + '\n')
console.log(`Versión a publicar: ${version}`)
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`)
}
