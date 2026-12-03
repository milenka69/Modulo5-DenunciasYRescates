import { tokenizeSearchText } from '../utils/searchTokens.js'
import { hashReportOwnerRut } from '../utils/reportOwner.js'

const reportTypes = new Set(['Denuncia', 'Rescate'])
const reportStatuses = new Set([
  'Ingresada',
  'En evaluación',
  'Asignada',
  'En terreno',
  'Resuelta',
  'Cerrada',
  'Sin ubicar',
  'Descartada',
])

export class SearchParameterError extends Error {
  constructor(message, statusCode = 400) {
    super(message)
    this.name = 'SearchParameterError'
    this.statusCode = statusCode
  }
}

function readStringParam(params, name, maxLength = 100) {
  const value = params[name]
  if (value === undefined) return ''
  if (typeof value !== 'string') {
    throw new SearchParameterError(`El parámetro "${name}" debe ser un texto único.`)
  }

  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw new SearchParameterError(`El parámetro "${name}" supera el máximo de ${maxLength} caracteres.`)
  }
  return trimmed
}

function readEnumParam(params, name, allowedValues) {
  const value = readStringParam(params, name)
  if (value && !allowedValues.has(value)) {
    throw new SearchParameterError(`El valor de "${name}" no es válido.`)
  }
  return value
}

function readDateParam(params) {
  const value = readStringParam(params, 'date', 10)
  if (!value) return ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new SearchParameterError('La fecha debe tener formato AAAA-MM-DD.')
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new SearchParameterError('La fecha no existe.')
  }
  return value
}

function readPositiveInteger(params, name, defaultValue, maximum) {
  const value = readStringParam(params, name, 6)
  if (!value) return defaultValue
  if (!/^\d+$/.test(value)) {
    throw new SearchParameterError(`El parámetro "${name}" debe ser un entero positivo.`)
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new SearchParameterError(`El parámetro "${name}" debe estar entre 1 y ${maximum}.`)
  }
  return parsed
}

export function buildReportSearch(params, user) {
  const query = readStringParam(params, 'q')
  const type = readEnumParam(params, 'type', reportTypes)
  const status = readEnumParam(params, 'status', reportStatuses)
  const rescueStatus = readEnumParam(params, 'rescueStatus', new Set(['pendiente', 'en_camino', 'rescatado', 'derivado', 'fallido']))
  const date = readDateParam(params)
  const sector = readStringParam(params, 'sector')
  const responsible = user?.perfil === 'funcionario'
    ? readStringParam(params, 'responsible')
    : ''
  const page = readPositiveInteger(params, 'page', 1, 100000)
  const limit = readPositiveInteger(params, 'limit', 20, 100)

  let ownerRutHash = ''
  if (user?.perfil === 'vecino' || user?.perfil === 'comunitario') {
    ownerRutHash = hashReportOwnerRut(user.rut)
  } else if (user?.perfil !== 'funcionario') {
    throw new SearchParameterError('El perfil no está autorizado para consultar denuncias.', 403)
  }

  const queryTokens = tokenizeSearchText(query)
  const sectorTokens = tokenizeSearchText(sector)
  const responsibleTokens = tokenizeSearchText(responsible)
  if (query && !queryTokens.length) {
    throw new SearchParameterError('La búsqueda debe incluir al menos una palabra o número.')
  }
  if (sector && !sectorTokens.length) {
    throw new SearchParameterError('El sector debe incluir al menos una palabra o número.')
  }
  if (responsible && !responsibleTokens.length) {
    throw new SearchParameterError('El responsable debe incluir al menos una palabra o número.')
  }

  return { queryTokens, type, status, rescueStatus, date, sectorTokens, responsibleTokens, ownerRutHash, page, limit }
}

export function normalizeReportId(value) {
  if (typeof value !== 'string') {
    throw new SearchParameterError('Ingresa un identificador de denuncia válido.')
  }

  const id = value.trim().toUpperCase()
  if (!/^(?:DEN|RES)-\d{4}-\d{4,}$/.test(id)) {
    throw new SearchParameterError('El ID debe tener el formato DEN-AAAA-NNNN o RES-AAAA-NNNN.')
  }
  return id
}
