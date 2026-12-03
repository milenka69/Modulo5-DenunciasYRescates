import { Router } from 'express'
import { listarRescates } from '../rescates/dominio.js'
import { hashReportOwnerRut } from '../utils/reportOwner.js'
import { tokenizeSearchText } from '../utils/searchTokens.js'
import { buildReportSearch, normalizeReportId } from '../services/reportSearch.js'

const estados = {
  ingresada: 'Ingresada',
  asignada: 'Asignada',
  en_terreno: 'En terreno',
  'en terreno': 'En terreno',
  resuelta: 'Resuelta',
  cerrada: 'Cerrada',
  sin_ubicar: 'Sin ubicar',
  'sin ubicar': 'Sin ubicar',
  descartada: 'Descartada',
  pendiente: 'Pendiente',
  en_camino: 'En camino',
  'en camino': 'En camino',
  rescatado: 'Rescatado',
  fallido: 'Fallido',
  cancelado: 'Cancelado',
  completado: 'Completado',
}

function mostrarEstado(value) {
  return estados[String(value || '').toLocaleLowerCase('es')] || value || 'Desconocido'
}

function formatoId(prefix, date, internalId) {
  const parsedDate = new Date(date || Date.now())
  const year = Number.isFinite(parsedDate.getTime()) ? parsedDate.getUTCFullYear() : new Date().getUTCFullYear()
  return `${prefix}-${year}-${String(internalId).padStart(4, '0')}`
}

function mapDenuncia(denuncia) {
  return {
    id: denuncia.caseId || formatoId('DEN', denuncia.fechaRegistro, denuncia.id),
    type: 'Denuncia',
    animal: denuncia.tipoAnimal,
    title: denuncia.titulo,
    description: denuncia.descripcion || '',
    location: denuncia.ubicacion || '',
    sector: denuncia.sector || denuncia.ubicacion || '',
    date: denuncia.fechaRegistro,
    responsible: denuncia.responsable || '',
    status: mostrarEstado(denuncia.estado),
    statusHistory: (denuncia.statusHistory || []).map((entry) => ({
      status: mostrarEstado(entry.status),
      changedAt: entry.changedAt,
    })),
  }
}

function mapRescate(rescate, denuncia, equipo) {
  const date = rescate.fecha_asignacion || denuncia?.fechaRegistro
  return {
    id: rescate.caseId || formatoId('RES', date, rescate.id),
    type: 'Rescate',
    animal: denuncia?.tipoAnimal || 'No especificado',
    title: denuncia ? `Rescate: ${denuncia.titulo}` : `Rescate asociado a denuncia ${rescate.denuncia_id}`,
    description: denuncia?.descripcion || '',
    location: rescate.lugar || denuncia?.ubicacion || '',
    sector: denuncia?.sector || denuncia?.ubicacion || rescate.lugar || '',
    date,
    responsible: equipo || '',
    status: mostrarEstado(denuncia?.estado || rescate.estado),
    statusHistory: (denuncia?.statusHistory || []).map((entry) => ({
      status: mostrarEstado(entry.status),
      changedAt: entry.changedAt,
    })),
  }
}

function includesTokens(value, tokens) {
  if (!tokens.length) return true
  const actual = new Set(tokenizeSearchText(value))
  return tokens.every((token) => actual.has(token))
}

function matchesFilters(report, filters) {
  const timestamp = report.date ? new Date(report.date).getTime() : Number.NaN
  const date = Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 10) : ''
  return (!filters.type || report.type === filters.type) &&
    (!filters.status || report.status === filters.status) &&
    (!filters.date || date === filters.date) &&
    includesTokens([report.id, report.type, report.animal, report.title, report.description, report.location, report.status].join(' '), filters.queryTokens) &&
    includesTokens([report.sector, report.location].join(' '), filters.sectorTokens) &&
    includesTokens(report.responsible, filters.responsibleTokens)
}

async function reportsFor(filters, repos) {
  const denuncias = await repos.denuncias.listar(filters.ownerRutHash)
  const denunciaReports = filters.type === 'Rescate' ? [] : denuncias.map(mapDenuncia)
  if (filters.type === 'Denuncia') return denunciaReports

  const ownedIds = new Set(denuncias.map((denuncia) => denuncia.id))
  const [rescates, details] = await Promise.all([
    repos.rescates.listar(),
    listarRescates(repos),
  ])
  const equiposPorRescate = new Map(details.map((detail) => [detail.id, detail.equipo_nombre]))
  const denunciasPorId = new Map(denuncias.map((denuncia) => [denuncia.id, denuncia]))

  const rescateReports = rescates
    .filter((rescate) => ownedIds.has(rescate.denuncia_id))
    .map((rescate) => mapRescate(
      rescate,
      denunciasPorId.get(rescate.denuncia_id),
      equiposPorRescate.get(rescate.id),
    ))
  return filters.type === 'Rescate' ? rescateReports : [...denunciaReports, ...rescateReports]
}

function validarTexto(body, key, maxLength) {
  const value = typeof body?.[key] === 'string' ? body[key].trim() : ''
  if (!value || value.length > maxLength) return ''
  return value
}

export function createReportsRouter({ repos, proteger, origen }) {
  const router = Router()

  router.get('/', proteger('vecino', 'comunitario', 'funcionario'), async (req, res, next) => {
    try {
      const filters = buildReportSearch(req.query, req.usuario)
      const reports = await reportsFor(filters, repos)
      const matching = reports
        .filter((report) => matchesFilters(report, filters))
        .sort((a, b) => {
          const first = new Date(a.date).getTime()
          const second = new Date(b.date).getTime()
          return (Number.isFinite(second) ? second : 0) - (Number.isFinite(first) ? first : 0)
        })
      const start = (filters.page - 1) * filters.limit
      const items = matching.slice(start, start + filters.limit)

      return res.json({
        items,
        total: matching.length,
        page: filters.page,
        limit: filters.limit,
        pages: Math.ceil(matching.length / filters.limit),
      })
    } catch (error) {
      return next(error)
    }
  })

  router.get('/:id', proteger('vecino', 'comunitario', 'funcionario'), async (req, res, next) => {
    try {
      const id = normalizeReportId(req.params.id)
      const ownerRutHash = req.usuario.perfil === 'funcionario'
        ? ''
        : hashReportOwnerRut(req.usuario.rut)
      const [denuncias, rescates] = await Promise.all([
        repos.denuncias.listar(ownerRutHash),
        repos.rescates.listar(),
      ])
      const denuncia = denuncias.find((item) => (
        item.caseId || formatoId('DEN', item.fechaRegistro, item.id)
      ) === id)
      let report

      if (id.startsWith('DEN-') && denuncia && (!ownerRutHash || denuncia.ownerRutHash === ownerRutHash)) {
        report = mapDenuncia(denuncia)
      } else if (id.startsWith('RES-')) {
        const rescate = rescates.find((item) => (item.caseId || formatoId('RES', item.fecha_asignacion, item.id)) === id)
        const linkedDenuncia = rescate && denuncias.find((item) => item.id === rescate.denuncia_id)
        const authorized = linkedDenuncia && (!ownerRutHash || linkedDenuncia.ownerRutHash === ownerRutHash)
        if (rescate && authorized) {
          const details = await listarRescates(repos)
          const equipo = details.find((item) => item.id === rescate.id)?.equipo_nombre
          report = mapRescate(rescate, linkedDenuncia, equipo)
        }
      }

      if (!report) {
        return res.status(404).json({
          error: { codigo: 'DENUNCIA_NO_ENCONTRADA', mensaje: 'No se encontró el caso solicitado o no tienes permiso para verlo.' },
        })
      }
      return res.json(report)
    } catch (error) {
      return next(error)
    }
  })

  router.post('/', origen, proteger('vecino', 'comunitario'), async (req, res, next) => {
    try {
      const titulo = validarTexto(req.body, 'titulo', 160)
      const tipoAnimal = validarTexto(req.body, 'tipoAnimal', 80)
      const ubicacion = validarTexto(req.body, 'ubicacion', 200)
      const descripcion = validarTexto(req.body, 'descripcion', 5000)
      if (!titulo || !tipoAnimal || !ubicacion || !descripcion) {
        return res.status(400).json({ error: 'Todos los campos obligatorios deben completarse.' })
      }
      if (!['Perro', 'Gato', 'Otro'].includes(tipoAnimal)) {
        return res.status(400).json({ error: 'El tipo de animal debe ser Perro, Gato u Otro.' })
      }

      const fechaRegistro = new Date()
      const denuncia = await repos.denuncias.crear({
        titulo,
        tipoAnimal,
        ubicacion,
        descripcion,
        sector: ubicacion,
        estado: 'Ingresada',
        fechaRegistro,
        statusHistory: [{ status: 'Ingresada', changedAt: fechaRegistro }],
        ownerRutHash: hashReportOwnerRut(req.usuario.rut),
      })
      return res.status(201).json({
        mensaje: 'Denuncia registrada con éxito',
        denuncia: {
          id: denuncia.id,
          caseId: denuncia.caseId || formatoId('DEN', denuncia.fechaRegistro, denuncia.id),
          titulo: denuncia.titulo,
          tipoAnimal: denuncia.tipoAnimal,
          estado: denuncia.estado,
          fechaRegistro: denuncia.fechaRegistro,
        },
      })
    } catch (error) {
      return next(error)
    }
  })

  return router
}
