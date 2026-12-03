import mongoose from 'mongoose';

const denunciaSchema = new mongoose.Schema({
    id: { type: Number, unique: true },
    caseId: { type: String, required: true, unique: true, immutable: true, match: /^DEN-\d{4}-\d{4}$/ },
    titulo: { type: String, required: true, trim: true },
    tipoAnimal: { type: String, required: true, enum: ['Perro', 'Gato', 'Otro'] },
    ubicacion: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    estado: { type: String, default: 'Ingresada' },
    fechaRegistro: { type: Date, default: Date.now },
    sector: { type: String, default: '' },
    responsable: { type: String, default: '' },
    ownerRutHash: { type: String, required: true, immutable: true, select: false },
    statusHistory: {
        type: [{
            status: { type: String, required: true },
            changedAt: { type: Date, required: true },
        }],
        default: [],
    },
}, { collection: 'denuncias' })

denunciaSchema.index({ ownerRutHash: 1, fechaRegistro: -1 })
denunciaSchema.index({ estado: 1, fechaRegistro: -1 })

export default mongoose.model('Denuncia', denunciaSchema);