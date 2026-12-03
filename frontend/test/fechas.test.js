import test from 'node:test'
import assert from 'node:assert/strict'
import { fechaHora, ordenCronologico } from '../src/utils/fechas.js'

test('fechas de Antofagasta con hora de 24 horas, sin segundos', () => {
  const texto = fechaHora('2026-12-03T21:45:37.123Z')
  assert.match(texto, /18:45/)
  assert.doesNotMatch(texto, /18:45:37|123|p\.?\s?m\.?/i)
  assert.equal(fechaHora('invalido'), 'Fecha no disponible')
})
test('intervenciones ordenadas por fecha y hora, con desempate por id', () => {
  const lista = [{ id: 3, registrado_en: '2026-12-03T21:45:00Z' }, { id: 1, registrado_en: '2026-12-03T20:00:00Z' }, { id: 2, registrado_en: '2026-12-03T21:45:00Z' }]
  assert.deepEqual(lista.sort(ordenCronologico).map(i => i.id), [1, 2, 3])
})
