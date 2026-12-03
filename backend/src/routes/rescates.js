import { perteneceAlEquipo } from '../utils/casePermissions.js'
import express from 'express'
import { conBloqueoCaso } from '../utils/caseLock.js'
import { EQUIPOS } from '../services/rescates.js'
import { asignarEquipo, listarEquipos, listarRescates, consultarEstadoRescate, actualizarEstadoRescate } from '../services/rescates.js'

const fail = (res, status, codigo, mensaje) => res.status(status).json({ error: { codigo, mensaje } })

// `proteger` es requiereSesion de server.js; `origen` el control anti-CSRF de las rutas que modifican datos.
export function routerRescates({ proteger, origen, repos }) {
  const router = express.Router()
  const soloFuncionario = proteger('funcionario')

  router.get('/equipos', soloFuncionario, async (req, res, next) => {
    try {
      const { disponible } = req.query
      if (disponible !== undefined && disponible !== 'true' && disponible !== 'false') {
        return fail(res, 422, 'PARAMETRO_INVALIDO', "El parámetro 'disponible' debe ser true o false.")
      }
      const equipos = await listarEquipos(disponible === undefined ? undefined : disponible === 'true', repos)
      res.json({ data: equipos, total: equipos.length })
    } catch (e) { next(e) }
  })

  router.post('/denuncias/:id/rescates', origen, soloFuncionario, async (req, res, next) => {
    try {
      const r = await conBloqueoCaso(Number(req.params.id), () => asignarEquipo(Number(req.params.id), req.body, repos, req.tokenNucleo))
      if (r.error) return fail(res, r.error.status, r.error.codigo, r.error.mensaje)
      res.status(201).json(r.rescate)
    } catch (e) { next(e) }
  })

  // HU-06: registrar el resultado del rescate (solo funcionario).
  router.get('/rescates', soloFuncionario, async (req, res, next) => {
    try {
      const permitidos = new Set((await repos.rescates.listar()).filter(r => perteneceAlEquipo(r, req.usuario)).map(r => r.id))
      const data = (await listarRescates(repos)).filter(r => permitidos.has(r.id))
      res.json({ data, total: data.length })
    } catch (e) { next(e) }
  })

  router.get('/rescates/:id/estado', soloFuncionario, async (req, res, next) => {
    try {
      const rescate = await repos.rescates.buscar(Number(req.params.id))
      if (rescate && !perteneceAlEquipo(rescate, req.usuario)) return fail(res, 403, 'EQUIPO_NO_AUTORIZADO', 'No tienes acceso a este rescate.')
      const r = await consultarEstadoRescate(Number(req.params.id), repos)
      if (r.error) return fail(res, r.error.status, r.error.codigo, r.error.mensaje)
      res.json(r.detalle)
    } catch (e) { next(e) }
  })

  router.patch('/rescates/:id/estado', origen, soloFuncionario, async (req, res, next) => {
    try {
      const rescate = await repos.rescates.buscar(Number(req.params.id))
      const equipo = EQUIPOS.find(e => e.id === rescate?.equipo_id)
      if (rescate && !equipo?.funcionarios.includes(req.usuario.rut)) {
        return fail(res, 403, 'EQUIPO_NO_AUTORIZADO', 'Solo el funcionario del equipo asignado puede actualizar el rescate.')
      }
      const r = await conBloqueoCaso(rescate?.denuncia_id, () => actualizarEstadoRescate(Number(req.params.id), req.body, repos))
      if (r.error) return fail(res, r.error.status, r.error.codigo, r.error.mensaje)
      res.json(r.resultado)
    } catch (e) { next(e) }
  })
  return router
}
