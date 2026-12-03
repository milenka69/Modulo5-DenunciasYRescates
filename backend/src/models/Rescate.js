import mongoose from 'mongoose'

const esquema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  denuncia_id: { type: Number, required: true },
  equipo_id: { type: Number, required: true },
  animal_id: { type: String, default: null },
  lugar: { type: String, required: true },
  estado: { type: String, required: true, enum: ['pendiente', 'en_camino', 'rescatado', 'fallido', 'derivado'] },
  derivado_a: { type: String, enum: ['consultorio_veterinario', 'adopciones'] },
  activo: { type: Boolean, required: true }, // true mientras el estado está en ESTADOS_RESCATE_ACTIVOS
  fecha_asignacion: { type: String, required: true },
}, { versionKey: false })
esquema.index({ equipo_id: 1 }, { unique: true, partialFilterExpression: { activo: true } })
esquema.index({ denuncia_id: 1 }, { unique: true, partialFilterExpression: { activo: true } })

export const Rescate = mongoose.models.Rescate || mongoose.model('Rescate', esquema)
