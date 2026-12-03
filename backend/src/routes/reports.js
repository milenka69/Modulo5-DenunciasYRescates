import { Router } from 'express'
import mongoose from 'mongoose'
import Report from '../models/Report.js'
import { buildReportSearch, normalizeReportId } from '../services/reportSearch.js'

const router = Router()
const reportFields = 'id type animal title +description +location sector date +responsible status statusHistory -_id'

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: { codigo: 'BASE_NO_DISPONIBLE', mensaje: 'La consulta de denuncias no está disponible en este momento.' },
    })
  }
  return next()
})

router.get('/', async (req, res) => {
  const { filter, page, limit } = buildReportSearch(req.query, req.usuario)
  const skip = (page - 1) * limit
  const [items, total] = await Promise.all([
    Report.find(filter)
      .select(reportFields)
      .sort({ date: -1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Report.countDocuments(filter),
  ])

  return res.json({
    items,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  })
})

router.get('/:id', async (req, res) => {
  const { filter } = buildReportSearch({}, req.usuario)
  const report = await Report.findOne({
    ...filter,
    id: normalizeReportId(req.params.id),
  })
    .select(reportFields)
    .lean()

  if (!report) {
    return res.status(404).json({
      error: { codigo: 'DENUNCIA_NO_ENCONTRADA', mensaje: 'No se encontró el caso solicitado o no tienes permiso para verlo.' },
    })
  }
  return res.json(report)
})

export default router
