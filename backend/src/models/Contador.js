import mongoose from 'mongoose'

export const Contador = mongoose.models.ContadorRescate || mongoose.model('ContadorRescate',
  new mongoose.Schema({ _id: String, n: Number }, { versionKey: false }))

