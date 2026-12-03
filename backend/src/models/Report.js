import mongoose from 'mongoose'
import { tokenizeSearchText } from '../utils/searchTokens.js'

const reportSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      immutable: true,
      match: /^(?:DEN|RES)-\d{4}-\d{4}$/,
      validate: {
        validator(value) {
          const prefix = this.type === 'Denuncia'
            ? 'DEN'
            : this.type === 'Rescate'
              ? 'RES'
              : null
          return Boolean(prefix && typeof value === 'string' && value.startsWith(`${prefix}-`))
        },
        message: 'El identificador debe corresponder al tipo de caso.',
      },
    },
    type: {
      type: String,
      enum: ['Denuncia', 'Rescate'],
      required: true,
      index: true,
    },
    animal: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 5000, select: false },
    location: { type: String, required: true, trim: true, maxlength: 200, select: false },
    sector: { type: String, required: true, trim: true, maxlength: 120 },
    date: { type: Date, required: true, index: true },
    responsible: { type: String, required: true, trim: true, maxlength: 120, select: false },
    ownerRutHash: { type: String, required: true, immutable: true, select: false },
    status: {
      type: String,
      enum: ['Ingresada', 'Asignada', 'En terreno', 'Resuelta', 'Cerrada'],
      required: true,
      index: true,
    },
    statusHistory: {
      type: [{
        status: {
          type: String,
          enum: ['Ingresada', 'Asignada', 'En terreno', 'Resuelta', 'Cerrada'],
          required: true,
        },
        changedAt: { type: Date, required: true },
      }],
      default: [],
    },
    publicSearchTerms: { type: [String], default: [], select: false },
    sectorTokens: { type: [String], default: [], select: false },
    responsibleTokens: { type: [String], default: [], select: false },
  },
  { timestamps: true, collection: 'denuncias' },
)

reportSchema.pre('validate', function updateSearchTokens() {
  this.publicSearchTerms = tokenizeSearchText([
    this.id,
    this.type,
    this.animal,
    this.title,
    this.sector,
    this.status,
  ].join(' '))
  this.sectorTokens = tokenizeSearchText(this.sector)
  this.responsibleTokens = tokenizeSearchText(this.responsible)
})

reportSchema.pre('save', function trackStatusChange() {
  if (this.isNew || this.isModified('status')) {
    this.statusHistory.push({ status: this.status, changedAt: new Date() })
  }
})

reportSchema.index({ publicSearchTerms: 1 })
reportSchema.index({ sectorTokens: 1, date: -1 })
reportSchema.index({ responsibleTokens: 1, date: -1 })
reportSchema.index({ ownerRutHash: 1, type: 1, date: -1 })
reportSchema.index({ type: 1, status: 1, date: -1 })

const Report = mongoose.model('Report', reportSchema)

export default Report
