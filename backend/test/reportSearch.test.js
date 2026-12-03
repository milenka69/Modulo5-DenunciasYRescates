import assert from 'node:assert/strict'
import test from 'node:test'
import { buildReportSearch, normalizeReportId, SearchParameterError } from '../src/services/reportSearch.js'
import { hashReportOwnerRut } from '../src/utils/reportOwner.js'

const testSecret = 'test-secret-with-at-least-32-characters'

function configureSecret(t) {
  const previousSecret = process.env.REPORT_OWNER_SECRET
  process.env.REPORT_OWNER_SECRET = testSecret
  t.after(() => {
    if (previousSecret === undefined) delete process.env.REPORT_OWNER_SECRET
    else process.env.REPORT_OWNER_SECRET = previousSecret
  })
}

test('builds filters from the authenticated user and separate case type', (t) => {
  configureSecret(t)
  const filters = buildReportSearch({
    q: 'Ñuñoa DEN-2026-0001',
    type: 'Denuncia',
    status: 'En terreno',
    rescueStatus: '',
    date: '2026-12-01',
    sector: 'Ñuñoa',
    ownerRutHash: 'attacker-selected-owner',
    rut: '11111111-1',
  }, {
    perfil: 'vecino',
    rut: '12.345.678-5',
  })

  assert.deepEqual(filters, {
    queryTokens: ['nunoa', 'den', '2026', '0001'],
    type: 'Denuncia',
    status: 'En terreno',
    rescueStatus: '',
    date: '2026-12-01',
    sectorTokens: ['nunoa'],
    responsibleTokens: [],
    ownerRutHash: hashReportOwnerRut('12345678-5'),
    page: 1,
    limit: 20,
  })
})

test('staff can search all cases and responsible filters are staff-only', (t) => {
  configureSecret(t)
  assert.deepEqual(buildReportSearch({
    q: 'RES-2026-0001',
    type: 'Rescate',
    responsible: 'Equipo Norte',
    limit: '10',
  }, { perfil: 'funcionario' }), {
    queryTokens: ['res', '2026', '0001'],
    type: 'Rescate',
    status: '',
    rescueStatus: '',
    date: '',
    sectorTokens: [],
    responsibleTokens: ['equipo', 'norte'],
    ownerRutHash: '',
    page: 1,
    limit: 10,
  })

  assert.deepEqual(buildReportSearch({ responsible: 'Equipo Norte' }, {
    perfil: 'vecino',
    rut: '12.345.678-5',
  }).responsibleTokens, [])
})

test('rejects invalid profiles, status, date, and pagination', (t) => {
  configureSecret(t)
  assert.throws(
    () => buildReportSearch({}, { perfil: 'desconocido', rut: '12.345.678-5' }),
    (error) => error instanceof SearchParameterError && error.statusCode === 403,
  )
  assert.throws(() => buildReportSearch({ status: 'urgente' }, { perfil: 'funcionario' }), SearchParameterError)
  assert.throws(() => buildReportSearch({ date: '2026-02-30' }, { perfil: 'funcionario' }), SearchParameterError)
  assert.throws(() => buildReportSearch({ limit: '101' }, { perfil: 'funcionario' }), SearchParameterError)
})

test('normalizes valid case IDs and rejects invalid formats', () => {
  assert.equal(normalizeReportId(' den-2026-0001 '), 'DEN-2026-0001')
  assert.equal(normalizeReportId('res-2026-0002'), 'RES-2026-0002')
  assert.throws(() => normalizeReportId('DEN-26-1'), SearchParameterError)
  assert.throws(() => normalizeReportId(['DEN-2026-0001']), SearchParameterError)
})
