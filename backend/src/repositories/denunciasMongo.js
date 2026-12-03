// Adaptador de SOLO el acceso que necesita HU-05 al módulo de denuncias (que es de otra persona).
// SUPUESTO: colección "denuncias" con un campo numérico `id` y un campo `estado`.
// Si el módulo de denuncias usa otro esquema, solo hay que cambiar este archivo.
import mongoose from 'mongoose'
import Denuncia from '../models/Denuncia.js'
import { hashReportOwnerRut } from '../utils/reportOwner.js'

const col = () => mongoose.connection.collection('denuncias')
const contadores = () => mongoose.connection.collection('contadores')
const formatoId = (date, id) => {
  const parsedDate = new Date(date || Date.now())
  const year = Number.isFinite(parsedDate.getTime()) ? parsedDate.getUTCFullYear() : new Date().getUTCFullYear()
  return `DEN-${year}-${String(id).padStart(4, '0')}`
}

export async function prepararDenunciasMongo() {
  const collection = col()
  const ultima = await collection.find({ id: { $type: 'number' } }).sort({ id: -1 }).limit(1).next()
  await contadores().updateOne(
    { _id: 'denuncias' },
    { $max: { n: ultima?.id || 0 } },
    { upsert: true },
  )

  const antiguas = await collection.find({
    $or: [
      { caseId: { $exists: false } },
      { ownerRutHash: { $exists: false } },
      { denuncianteId: { $exists: true } },
      { tmpId: { $exists: false } },
    ],
  }).toArray()
  let sinPropietarioVinculado = 0

  for (const denuncia of antiguas) {
    if (!Number.isSafeInteger(denuncia.id) || denuncia.id < 1) {
      throw new Error('No se puede migrar una denuncia sin un ID interno válido.')
    }
    const candidateDate = new Date(denuncia.fechaRegistro || Date.now())
    const fechaRegistro = Number.isFinite(candidateDate.getTime()) ? candidateDate : new Date()
    const cambios = {}
    if (!denuncia.tmpId && !denuncia.animal_id) cambios.tmpId = `TMP-${String(denuncia.id).padStart(6, '0')}`
    if (!denuncia.caseId) cambios.caseId = formatoId(fechaRegistro, denuncia.id)
    if (!denuncia.statusHistory) {
      cambios.statusHistory = [{ status: denuncia.estado || 'Ingresada', changedAt: fechaRegistro }]
    }
    if (!denuncia.ownerRutHash && denuncia.denuncianteId) {
      try {
        cambios.ownerRutHash = hashReportOwnerRut(denuncia.denuncianteId)
      } catch {
        sinPropietarioVinculado += 1
      }
    }

    const update = {
      ...(Object.keys(cambios).length ? { $set: cambios } : {}),
      ...(denuncia.denuncianteId !== undefined ? { $unset: { denuncianteId: '' } } : {}),
    }
    if (Object.keys(update).length) {
      await collection.updateOne({ _id: denuncia._id }, update)
    }
  }

  if (sinPropietarioVinculado) {
    console.warn(`${sinPropietarioVinculado} denuncias antiguas no pudieron vincularse a una sesión.`)
  }
  await Denuncia.init()
}

export const denunciasDesdeMongo = {
  async buscar(id) { return col().findOne({ id }, { projection: { _id: 0 } }) },
  async actualizar(id, cambios) { await col().updateOne({ id }, { $set: cambios }) },
  async listar(ownerRutHash) {
    const filter = ownerRutHash ? { ownerRutHash } : {}
    return col().find(filter, { projection: { _id: 0, 'foto.base64': 0 } }).toArray()
  },
  async crear(datos) {
    const resultado = await contadores().findOneAndUpdate(
      { _id: 'denuncias' },
      { $inc: { n: 1 } },
      { returnDocument: 'after', upsert: true },
    )
    const id = (resultado.value || resultado).n
    const denuncia = {
      id,
      ...datos,
      tmpId: datos.animal_id ? null : `TMP-${String(id).padStart(6, '0')}`,
      caseId: formatoId(datos.fechaRegistro, id),
    }
    await col().insertOne(denuncia)
    return denuncia
  },
  async cambiarEstado(id, estado, auditoria = {}) {
    await col().updateOne(
      { id },
      {
        $set: { estado },
        $push: { statusHistory: { status: estado, changedAt: new Date(), ...auditoria } },
      },
    )
  },
}
