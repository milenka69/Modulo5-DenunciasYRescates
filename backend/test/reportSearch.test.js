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

test('limits neighbor searches to the authenticated user and selected case type', (t) => {
  configureSecret(t)
  const { filter, page, limit } = buildReportSearch({
    type: 'Denuncia',
    ownerRutHash: 'attacker-selected-owner',
    rut: '11111111-1',
  }, {
    perfil: 'vecino',
    rut: '12.345.678-5',
  })

  assert.deepEqual(filter, {
    ownerRutHash: hashReportOwnerRut('12345678-5'),
    type: 'Denuncia',
  })
  assert.equal(page, 1)
  assert.equal(limit, 20)
})

test('allows staff searches across both case types but rejects invalid profiles', () => {
  const { filter } = buildReportSearch({ q: 'DEN-2026-0001' }, { perfil: 'funcionario' })
  assert.deepEqual(filter, { publicSearchTerms: { $all: ['den', '2026', '0001'] } })
  assert.throws(
    () => buildReportSearch({}, { perfil: 'desconocido', rut: '12.345.678-5' }),
    (error) => error instanceof SearchParameterError && error.statusCode === 403,
  )
})

test('normalizes valid case IDs and rejects invalid formats', () => {
  assert.equal(normalizeReportId(' den-2026-0001 '), 'DEN-2026-0001')
  assert.equal(normalizeReportId('res-2026-0002'), 'RES-2026-0002')
  assert.throws(() => normalizeReportId('DEN-26-1'), SearchParameterError)
  assert.throws(() => normalizeReportId(['DEN-2026-0001']), SearchParameterError)
})
