import express from 'express'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const frontendDist = fileURLToPath(new URL('../../../frontend/dist/', import.meta.url))

export function servirFrontend(app, { directorio = frontendDist, requerido = false } = {}) {
  const index = path.join(directorio, 'index.html')
  if (!existsSync(index)) {
    if (requerido) throw new Error('Falta el frontend compilado. Ejecuta npm run build desde la raíz antes de iniciar producción.')
    return
  }
  const archivos = express.static(directorio, { index: false, dotfiles: 'deny' })
  // Las rutas API y archivos inexistentes conservan su respuesta 404.
  app.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next()
    return archivos(req, res, next)
  })
  app.get('/{*ruta}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/') || req.path.split('/').some(parte => parte.startsWith('.')) || path.extname(req.path) || !req.accepts('html')) return next()
    res.set('Cache-Control', 'no-cache')
    res.sendFile(index)
  })
}
