import { ESTADOS_RESCATE_ACTIVOS } from '../services/rescates.js'
import { Rescate } from '../models/Rescate.js'
import { Intervencion } from '../models/Intervencion.js'
import { Contador } from '../models/Contador.js'

const limpio = (d) => { const { _id: _mongoId, activo: _activo, ...r } = d.toObject(); return r }

export async function prepararMongo() { await Rescate.init(); await Intervencion.init() } // crea los índices antes de recibir tráfico

export function rescatesEnMongo() {
  return {
    async equiposOcupados() { return (await Rescate.find({ activo: true }, 'equipo_id').lean()).map((r) => r.equipo_id) },
    async activoDeDenuncia(id) { return Rescate.findOne({ denuncia_id: id, activo: true }, '-_id id').lean() },
    async crear(datos) {
      const { n } = await Contador.findOneAndUpdate({ _id: 'rescates' }, { $inc: { n: 1 } }, { upsert: true, new: true })
      try {
        const doc = await Rescate.create({ ...datos, id: n, activo: ESTADOS_RESCATE_ACTIVOS.includes(datos.estado) })
        return { rescate: limpio(doc) }
      } catch (e) {
        if (e?.code !== 11000) throw e
        return { conflicto: e.keyPattern?.denuncia_id ? 'denuncia' : 'equipo' }
      }
    },
    async eliminar(id) { await Rescate.deleteOne({ id }) },
    async buscar(id) { return Rescate.findOne({ id }, '-_id id denuncia_id equipo_id animal_id lugar estado derivado_a').lean() },
    async listar() { return Rescate.find({}, '-_id id denuncia_id equipo_id animal_id lugar estado fecha_asignacion').sort({ id: -1 }).lean() },
    async cambiarEstado(id, estado, cambios = {}) { await Rescate.updateOne({ id }, { $set: { ...cambios, estado, activo: ESTADOS_RESCATE_ACTIVOS.includes(estado) } }) },
  }
}

export function intervencionesEnMongo() {
  return {
    async crear(datos) {
      const { n } = await Contador.findOneAndUpdate({ _id: 'intervenciones' }, { $inc: { n: 1 } }, { upsert: true, new: true })
      return limpio(await Intervencion.create({ ...datos, id: n }))
    },
    async eliminar(id) { await Intervencion.deleteOne({ id }) },
    async listar(rescateId) { return Intervencion.find({ rescate_id: rescateId }, '-_id').sort({ id: -1 }).lean() },
  }
}
