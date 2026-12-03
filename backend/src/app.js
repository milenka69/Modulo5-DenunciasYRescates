import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { routerRescates } from './routes/rescates.js'
import { rescatesEnMemoria, denunciasEnMemoria, intervencionesEnMemoria } from './repositories/memoria.js'
import { rescatesEnMongo, intervencionesEnMongo } from './repositories/rescatesMongo.js'
import { denunciasDesdeMongo } from './repositories/denunciasMongo.js'
import { animalesDesdeNucleo } from './integrations/animales.js'
import { createReportsRouter } from './routes/reports.js'

import { nucleoUrl, production, origin } from './config.js'
import { servirFrontend } from './middleware/frontend.js'
import { authRouter } from './routes/auth.js'
import { requiereSesion, verificarOrigen } from './middleware/auth.js'
import { fail } from './services/sessions.js'

export const app = express()
app.disable('x-powered-by')
app.use(cors({ origin, credentials: true }))
app.use(express.json({ limit: '8mb' }))

app.get('/api/denuncias/salud', (req, res) => {
  res.json({ estado: 'activo', modulo: 'Denuncias y Rescate', mongodb: mongoose.connection.readyState === 1 ? 'conectado' : 'sin conexión' })
})


if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.use('/api/auth', authRouter)

// HU-05: equipos y asignación de rescates (solo funcionario). Los repositorios se pueden reemplazar en pruebas.
export const repos = {
  rescates: process.env.MONGODB_URI ? rescatesEnMongo() : rescatesEnMemoria(),
  intervenciones: process.env.MONGODB_URI ? intervencionesEnMongo() : intervencionesEnMemoria(),
  denuncias: process.env.MONGODB_URI ? denunciasDesdeMongo : denunciasEnMemoria([]),
  animales: animalesDesdeNucleo(nucleoUrl, process.env.NUCLEO_ANIMALES_PATH || undefined),
}
if (production && !process.env.MONGODB_URI) throw new Error('Producción requiere MONGODB_URI (los rescates no pueden vivir en memoria)')
app.use('/api/denuncias', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
}, createReportsRouter({ repos, proteger: requiereSesion, origen: verificarOrigen }))
app.get('/api/registro/animales/:animalId', requiereSesion('funcionario'), async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (!/^[A-Za-z0-9-]{3,40}$/.test(req.params.animalId)) return fail(res, 422, 'ANIMAL_ID_INVALIDO', 'Identificador de animal inválido.')
  try { res.json(await repos.animales.consultar(req.params.animalId.toUpperCase(), req.tokenNucleo)) } catch (error) { next(error) }
})
app.use('/api', routerRescates({ proteger: requiereSesion, origen: verificarOrigen, repos }))
servirFrontend(app, { requerido: production })
app.use((req, res) => res.status(404).json({ error: { codigo: 'RUTA_NO_ENCONTRADA', mensaje: 'La ruta solicitada no existe.' } }))
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  const status = [400, 401, 403, 404, 409, 413, 422, 502, 503].includes(err.status || err.statusCode) ? (err.status || err.statusCode) : 500
  const codigo = err.type === 'entity.parse.failed' ? 'JSON_INVALIDO' : [400, 422].includes(status) ? 'SOLICITUD_INVALIDA' : status === 403 ? 'PERFIL_NO_AUTORIZADO' : 'ERROR_INTERNO'
  const mensaje = status < 500 ? err.message : 'Ocurrió un error interno.'
  if (status === 500) console.error(err)
  return res.status(status).json({ error: { codigo, mensaje } })
})

