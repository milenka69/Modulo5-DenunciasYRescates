import { puedeVerDenuncia, esPendienteDeGestion, perteneceAlEquipo } from '../utils/casePermissions.js'
import { fotoVisible } from '../utils/photos.js'
import { hashReportOwnerRut } from '../utils/reportOwner.js'
import { cifrarDatos } from '../security/encryption.js'
import { validarFoto } from '../utils/photoValidation.js'
import { estadoCanonico } from '../utils/states.js'
import { conBloqueoCaso } from '../utils/caseLock.js'
import { buildReportSearch } from '../services/reportSearch.js'
import { tokenizeSearchText } from '../utils/searchTokens.js'

import { buscar, presentar, texto, codigoCaso, esPropio, puedeEditar } from '../services/denuncias.js'

function fail(res, status, mensaje) {
  const codigos = { 403: 'PERFIL_NO_AUTORIZADO', 404: 'DENUNCIA_NO_ENCONTRADA', 409: 'TRANSICION_NO_PERMITIDA', 422: 'DATOS_INVALIDOS' }
  return res.status(status).json({ error: { codigo: codigos[status] || 'SOLICITUD_INVALIDA', mensaje } })
}

export function createReportsController(repos) {
  const listarDenuncias = async (req, res, next) => {
    try {
      const filters = buildReportSearch(req.query, req.usuario)
      if (req.query.tipo && !['maltrato', 'abandono'].includes(req.query.tipo)) return fail(res, 422, 'Tipo de denuncia inválido.')
      if (req.query.scope && !['mine', 'others', 'queue', 'assigned'].includes(req.query.scope)) return fail(res, 422, 'Ámbito de consulta inválido.')
      // La propiedad identifica los casos propios; el listado público contiene una proyección sin identidad.
      const todas = await repos.denuncias.listar()
      const rescates = await repos.rescates.listar()
      const items = []
      for (const d of todas) {
        if (!await puedeVerDenuncia(d, req.usuario, repos, rescates)) continue
        if (req.query.scope === 'queue' && !esPendienteDeGestion(d)) continue
        if (req.query.scope === 'assigned' && !rescates.some(r => r.denuncia_id === d.id && perteneceAlEquipo(r, req.usuario))) continue
        if (req.query.scope === 'mine' && !esPropio(d, req.usuario)) continue
        if (req.query.scope === 'others' && esPropio(d, req.usuario)) continue
        const item = await presentar(d, req.usuario, repos, false, rescates)
        const contenido = tokenizeSearchText([item.id, item.animal, item.title, item.description, item.location, item.status].join(' '))
        if (filters.status && item.status !== filters.status) continue
        if (filters.rescueStatus) {
          const ultimo = rescates.filter(r => r.denuncia_id === d.id).sort((a, b) => b.id - a.id)[0]
          if (ultimo?.estado !== filters.rescueStatus) continue
        }
        if (req.query.tipo && item.tipo !== req.query.tipo) continue
        if (filters.date && new Date(item.date).toISOString().slice(0, 10) !== filters.date) continue
        if (!filters.queryTokens.every(t => contenido.includes(t))) continue
        if (!filters.sectorTokens.every(t => tokenizeSearchText(item.sector || '').includes(t))) continue
        if (!filters.responsibleTokens.every(t => tokenizeSearchText(item.responsible).includes(t))) continue
        items.push(item)
      }
      items.sort((a, b) => new Date(b.date) - new Date(a.date) || b.internalId - a.internalId)
      const start = (filters.page - 1) * filters.limit
      res.json({ items: items.slice(start, start + filters.limit), total: items.length, page: filters.page, limit: filters.limit, pages: Math.ceil(items.length / filters.limit) })
    } catch (error) { next(error) }
  }

  const obtenerFoto = async (req, res, next) => {
    try {
      const referencia = await buscar(repos, req.params.id)
      const d = referencia && await repos.denuncias.buscar(referencia.id)
      if (!d?.foto) return fail(res, 404, 'Fotografía no encontrada.')
      if (!await puedeVerDenuncia(d, req.usuario, repos)) return fail(res, 403, 'No tienes acceso a esta denuncia.')
      const foto = await fotoVisible(d.foto)
      res.set('Content-Type', foto.mime)
      res.set('X-Content-Type-Options', 'nosniff')
      res.set('Content-Disposition', 'inline')
      res.send(Buffer.from(foto.base64, 'base64'))
    } catch (error) { next(error) }
  }

  const obtenerDetalle = async (req, res, next) => {
    try {
      const d = await buscar(repos, req.params.id)
      if (!d) return fail(res, 404, 'Denuncia no encontrada.')
      if (!await puedeVerDenuncia(d, req.usuario, repos)) return fail(res, 403, 'No tienes acceso a esta denuncia.')
      res.json(await presentar(d, req.usuario, repos, true))
    } catch (error) { next(error) }
  }

  const registrarDenuncia = async (req, res, next) => {
    try {
      const titulo = texto(req.body, 'titulo', 160)
      const tipoAnimal = texto(req.body, 'tipoAnimal', 80)
      const ubicacion = texto(req.body, 'ubicacion', 500)
      const descripcion = texto(req.body, 'descripcion', 5000)
      const { tipo, fecha_hecho, anonima } = req.body || {}
      if (!titulo || !ubicacion || !descripcion || !['Perro', 'Gato', 'Otro'].includes(tipoAnimal) || !['maltrato', 'abandono'].includes(tipo) || typeof anonima !== 'boolean') return fail(res, 422, 'Completa título, especie, ubicación, descripción, tipo y anonimato.')
      if (/^antofagasta[\s,.]*$/i.test(ubicacion)) return fail(res, 422, 'Indica una calle, número, departamento o referencia precisa para localizar al animal.')
      if (typeof fecha_hecho !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha_hecho) || !Number.isFinite(Date.parse(fecha_hecho)) || new Date(fecha_hecho).toISOString().slice(0, 10) !== fecha_hecho) return fail(res, 422, 'Fecha del hecho inválida.')
      const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(new Date())
      if (fecha_hecho > hoy) return fail(res, 422, 'La fecha del hecho no puede ser futura.')
      const correo = texto(req.body, 'correo', 254)
      if (!anonima && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return fail(res, 422, 'Ingresa un correo válido para la denuncia identificada.')
      if (req.body.animal_id) return fail(res, 403, 'La vinculacion corresponde al funcionario.')
      const animalId = null
      if (animalId && (typeof animalId !== 'string' || !/^[A-Za-z0-9-]{3,40}$/.test(animalId))) return fail(res, 422, 'animalId inválido.')
      if (animalId) await repos.animales.consultar(animalId.toUpperCase(), req.tokenNucleo)
      const foto = await fotoVisible(validarFoto(req.body.foto))
      const fechaRegistro = new Date()
      const d = await repos.denuncias.crear({ titulo, tipoAnimal, tipo, ubicacion, descripcion, fecha_hecho, anonima,
        sector: ubicacion, estado: 'ingresada', fechaRegistro, animal_id: animalId?.toUpperCase() || null,
        ...(foto ? { foto } : {}),
        ...(!anonima ? { datosPersonales: cifrarDatos({ nombre: req.usuario.nombre, correo }) } : {}),
        statusHistory: [{ status: 'ingresada', changedAt: fechaRegistro }], ownerRutHash: hashReportOwnerRut(req.usuario.rut),
      })
      res.status(201).json({ mensaje: 'Denuncia registrada.', denuncia: { id: d.id, caseId: codigoCaso(d), estado: d.estado, fechaRegistro, tmpId: d.tmpId, animal_id: d.animal_id } })
    } catch (error) { next(error) }
  }

  const cambiarEstadoDenuncia = async (req, res, next) => {
    try {
      const d = await buscar(repos, req.params.id)
      if (!d) return fail(res, 404, 'Denuncia no encontrada.')
      await conBloqueoCaso(d.id, async () => {
        const actual = await repos.denuncias.buscar(d.id)
        if (!await puedeVerDenuncia(actual, req.usuario, repos)) return fail(res, 403, 'No tienes acceso a esta denuncia.')
        const estado = estadoCanonico(req.body?.estado)
        const desde = estadoCanonico(actual.estado)
        const transiciones = { ingresada: ['en_evaluacion'], en_evaluacion: ['descartada'], cerrada: ['en_evaluacion'], resuelta: ['cerrada'] }
        if (estado === 'cerrada' && desde !== 'resuelta') return fail(res, 409, 'El caso debe estar resuelto para cerrarlo.')
        if (!(transiciones[desde] || []).includes(estado)) return fail(res, 409, 'Transición de denuncia no permitida.')
        const motivo = texto(req.body, 'motivo', 2000)
        if (['cerrada', 'descartada'].includes(estado) || desde === 'cerrada') {
          if (!motivo) return fail(res, 422, 'Escribe la justificación de esta operación.')
        }
        await repos.denuncias.cambiarEstado(d.id, estado, { motivo, actor: req.usuario.nombre, actorRut: req.usuario.rut })
        res.json(await presentar(await repos.denuncias.buscar(d.id), req.usuario, repos, true))
      })
    } catch (error) { next(error) }
  }

  const vincularAnimal = async (req, res, next) => {
    try {
      const d = await buscar(repos, req.params.id)
      if (!d) return fail(res, 404, 'Denuncia no encontrada.')
      if (!await puedeVerDenuncia(d, req.usuario, repos)) return fail(res, 403, 'No tienes acceso a esta denuncia.')
      if (!puedeEditar(d, req.usuario)) return fail(res, 403, 'Solo el autor o un funcionario puede vincular el animal.')
      const animalId = req.body?.animal_id
      if (typeof animalId !== 'string' || !/^[A-Za-z0-9-]{3,40}$/.test(animalId)) return fail(res, 422, 'animalId inválido.')
      const animal = await repos.animales.consultar(animalId.toUpperCase(), req.tokenNucleo)
      await conBloqueoCaso(d.id, async () => {
        const actual = await repos.denuncias.buscar(d.id)
        const actor = req.usuario.perfil === 'funcionario' ? req.usuario.nombre : 'Autor de la denuncia'
        const vinculaciones = [...(actual.vinculaciones || []), { anterior: actual.animal_id || null, animal_id: animal.animalId, fecha: new Date(), actor }]
        await repos.denuncias.actualizar(d.id, { animal_id: animal.animalId, vinculaciones })
        res.json(await presentar(await repos.denuncias.buscar(d.id), req.usuario, repos, true))
      })
    } catch (error) { next(error) }
  }
  return { listarDenuncias, obtenerFoto, obtenerDetalle, registrarDenuncia, cambiarEstadoDenuncia, vincularAnimal }
}
