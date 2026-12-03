import { createHmac } from 'node:crypto'

const exampleSecret = 'replace-this-with-a-random-report-owner-secret'
const rutPattern = /^\d{7,8}-[\dk]$/i

function normalizeRut(value) {
  if (typeof value !== 'string') {
    const error = new Error('La sesión no contiene un RUT válido.')
    error.status = 403
    throw error
  }

  const rut = value.replace(/[.\s]/g, '').toUpperCase()
  if (!rutPattern.test(rut)) {
    const error = new Error('La sesión no contiene un RUT válido.')
    error.status = 403
    throw error
  }
  return rut
}

export function assertReportOwnerSecret() {
  const secret = process.env.REPORT_OWNER_SECRET
  if (!secret || secret.length < 32 || secret === exampleSecret) {
    throw new Error('Configura REPORT_OWNER_SECRET con una clave aleatoria de al menos 32 caracteres.')
  }
  return secret
}

export function hashReportOwnerRut(value) {
  return createHmac('sha256', assertReportOwnerSecret())
    .update(`report-owner:${normalizeRut(value)}`)
    .digest('hex')
}
