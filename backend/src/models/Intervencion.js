import mongoose from 'mongoose'
import { RESULTADOS_INTERVENCION } from '../services/rescates.js'

// HU-06: una fila por cada intervención registrada (el historial del rescate).
export const Intervencion = mongoose.models.IntervencionRescate || mongoose.model('IntervencionRescate', new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  rescate_id: { type: Number, required: true, index: true },
  denuncia_id: { type: Number, required: true },
  fecha_intervencion: { type: String, required: true },
  resultado: { type: String, required: true, enum: RESULTADOS_INTERVENCION },
  observaciones: { type: String, default: '' },
  registrado_en: { type: String, required: true },
}, { versionKey: false }), 'intervenciones')
