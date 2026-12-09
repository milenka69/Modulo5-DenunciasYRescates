import test from 'node:test'
import assert from 'node:assert/strict'
import { actualizarEstadoRescate, consultarEstadoRescate, listarRescates } from '../src/services/rescates.js'
import { rescatesEnMemoria, denunciasEnMemoria, intervencionesEnMemoria } from '../src/repositories/memoria.js'

function preparar(estadoDenuncia = 'asignada') {
  return {
    rescates: rescatesEnMemoria([{ id: 1, denuncia_id: 7, equipo_id: 1, animal_id: null, lugar: 'Calle 1', estado: estadoDenuncia === 'en_terreno' ? 'en_camino' : 'pendiente' }]),
    denuncias: denunciasEnMemoria([{ id: 7, estado: estadoDenuncia, fechaRegistro: '2026-12-01T15:00:00.000Z',}]),
    intervenciones: intervencionesEnMemoria(),
  }
}
const ok = { estado: 'en_terreno', fechaIntervencion: '2026-12-01', resultado: 'Rescatado', observaciones: ' Todo bien ' }

test('rescate inexistente: 404 en consultar y en actualizar', async () => {
  const r = preparar()
  assert.equal((await consultarEstadoRescate(99, r)).error.status, 404)
  assert.equal((await actualizarEstadoRescate(99, { estado: 'en_terreno' }, r)).error.codigo, 'RESCATE_NO_ENCONTRADO')
  assert.equal((await actualizarEstadoRescate(NaN, { estado: 'en_terreno' }, r)).error.status, 404)
})
test('estado distinto de en_terreno: 422', async () => {
  const r = preparar()
  assert.equal((await actualizarEstadoRescate(1, { estado: 'cerrada' }, r)).error.status, 422)
  assert.equal((await actualizarEstadoRescate(1, undefined, r)).error.status, 422)
})
test('iniciar: asignada -> en_terreno y rescate en_camino', async () => {
  const r = preparar()
  const x = await actualizarEstadoRescate(1, { estado: 'en_terreno' }, r)
  assert.equal(x.resultado.estado, 'en_terreno')
  assert.equal((await r.denuncias.buscar(7)).estado, 'en_terreno')
  assert.equal((await r.rescates.buscar(1)).estado, 'en_camino')
})
test('iniciar dos veces: 409', async () => {
  const r = preparar()
  await actualizarEstadoRescate(1, { estado: 'en_terreno' }, r)
  assert.equal((await actualizarEstadoRescate(1, { estado: 'en_terreno' }, r)).error.status, 409)
})
test('guardar sin iniciar: 409 y no guarda nada', async () => {
  const r = preparar()
  assert.equal((await actualizarEstadoRescate(1, ok, r)).error.codigo, 'ESTADO_INVALIDO')
  assert.equal(r.intervenciones.lista.length, 0)
})
test('guardar intervención válida y verla en el historial', async () => {
  const r = preparar('en_terreno')
  const x = await actualizarEstadoRescate(1, ok, r)
  assert.equal(x.resultado.intervencion.observaciones, 'Todo bien')
  await actualizarEstadoRescate(1, { ...ok, resultado: 'Derivado a veterinario', fechaIntervencion: '2026-12-02' }, r)
  const d = (await consultarEstadoRescate(1, r)).detalle
  assert.equal(d.intervenciones.length, 2)
  assert.equal(d.intervenciones[0].resultado, 'Derivado a veterinario') // la más nueva primero
  assert.equal(d.equipo.nombre, 'Equipo Alfa')
  assert.equal(d.estado, 'resuelta')
})
test('validaciones de la intervención: 422', async () => {
  const r = preparar('en_terreno')
  for (const malo of [
    { ...ok, fechaIntervencion: undefined }, { ...ok, resultado: undefined }, { ...ok, fechaIntervencion: '2026-02-31' },
    { ...ok, fechaIntervencion: '01-12-2026' }, { ...ok, resultado: 'Otro' }, { ...ok, observaciones: 5 },
    { ...ok, observaciones: 'x'.repeat(1001) },
  ]) assert.equal((await actualizarEstadoRescate(1, malo, r)).error.status, 422)
  assert.equal(r.intervenciones.lista.length, 0)
})
test('observaciones opcionales', async () => {
  const r = preparar('en_terreno')
  const x = await actualizarEstadoRescate(1, { estado: 'en_terreno', fechaIntervencion: '2026-12-01', resultado: 'Fallecido' }, r)
  assert.equal(x.resultado.intervencion.observaciones, '')
})
test('si la denuncia falla al iniciar, el rescate vuelve a pendiente', async () => {
  const r = preparar()
  r.denuncias.cambiarEstado = async () => { throw new Error('caída') }
  assert.equal((await actualizarEstadoRescate(1, { estado: 'en_terreno' }, r)).error.status, 503)
  assert.equal((await r.rescates.buscar(1)).estado, 'pendiente')
})
test('listar rescates', async () => {
  const r = preparar()
  assert.deepEqual(await listarRescates(r), [{ id: 1, denuncia_id: 7, equipo_nombre: 'Equipo Alfa', lugar: 'Calle 1', estado_rescate: 'pendiente', estado: 'asignada' }])
})