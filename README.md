# Wellness Escritorio

Aplicación de escritorio (Electron) de Wellness Gym. Incluye el front y el back;
el back corre dentro de la app y se conecta a la base de datos (PostgreSQL).

## Cómo funciona

1. Al abrir, la app verifica que no haya otra abierta (si la hay, la enfoca).
2. La primera vez pide los datos de conexión a la base. Se guardan **cifrados**
   con el cifrado de Windows del usuario en
   `%APPDATA%\Wellness Escritorio\conexion.dat`. El instalador no lleva secretos.
3. Arranca el back en `http://127.0.0.1:47321` (solo accesible desde esa PC).
   El mismo back entrega el front, así que las rutas y F5 funcionan.
4. Si algo falla (sin internet, contraseña cambiada, puerto ocupado) muestra
   una pantalla con Reintentar, Cambiar conexión y el registro de errores
   (`%APPDATA%\Wellness Escritorio\logs\servidor.log`).

Menú (tecla Alt): Ver (recargar, zoom, pantalla completa) y Sistema
(cambiar conexión, registro de errores, herramientas de desarrollo, versión).

## De dónde salen `back/` y `front/`

Son copias de los proyectos web `wellness-back` y `wellness-front` (deben estar
al lado de esta carpeta). Después de cambiar la web:

```
npm run sincronizar
git add -A && git commit -m "Sincronizar con la web" && git push
```

El script copia solo los archivos versionados y aplica los ajustes de
escritorio (el back entrega el front, escucha en 127.0.0.1 y usa `bcryptjs`).
Si el código de origen cambió y un ajuste ya no se puede aplicar, se detiene
y avisa.

## Comandos

```
npm run sincronizar  # trae el back y el front de ../wellness-back y ../wellness-front
npm run instalar   # instala dependencias de la app, el front y el back
npm run dev        # compila el front y abre la app sin empaquetar
npm run pack       # app empaquetada sin instalador (release/win-unpacked)
npm run dist       # instalador (release/Wellness Escritorio Setup x.y.z.exe)
```

## Notas

- El puerto 47321 es fijo porque el servicio de huella solo acepta ese origen.
- `bcrypt` se reemplazó por `bcryptjs` (mismo formato de contraseña, funciona
  dentro de Electron).
- El front usa `VITE_API_URL=/api` (`front/.env.production`).
- Cada PC tiene su propio back: la tarea diaria de inscripciones corre en cada
  una (solo recalcula estados, es inofensivo).

## Actualización automática

1. Cada `git push` a `main` ejecuta `.github/workflows/release.yml` en GitHub:
   instala, compila y publica un Release con el instalador.
2. La versión la calcula `scripts/version.cjs`: última etiqueta `vX.Y.Z` + 1.
   No se hacen commits automáticos en `main`. Para un salto grande (por
   ejemplo 2.0.0) basta con cambiar `version` en `package.json`.
3. La app instalada busca versiones nuevas a los 15 s de abrir, cada 4 horas
   y al volver de suspensión (menú Sistema > Buscar actualizaciones también).
   Descarga en segundo plano (solo la diferencia cuando es posible), muestra
   el avance en la barra de tareas y pregunta "Reiniciar ahora" o "Al cerrar".
4. Registro: `%APPDATA%\Wellness Escritorio\logs\actualizaciones.log`.

El repositorio debe ser **público** para que las PCs vean los Releases sin
token. Los cambios solo en archivos `.md` no publican versión.
