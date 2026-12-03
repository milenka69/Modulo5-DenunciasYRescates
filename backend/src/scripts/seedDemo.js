// Datos ficticios persistentes. Ejecutar únicamente contra el backend local.
import assert from 'node:assert/strict'
const base = 'http://localhost:4000/api'
const headers = { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', 'X-Requested-With': 'Modulo5' }
const clave = process.env.NUCLEO_SEED_PASSWORD
assert.ok(clave, 'Configura NUCLEO_SEED_PASSWORD en el entorno local antes de ejecutar este script.')

async function ingresar(rut) {
  const r = await fetch(`${base}/auth/sesiones`, { method: 'POST', headers, body: JSON.stringify({ rut, clave }), signal: AbortSignal.timeout(60000) })
  assert.equal(r.status, 201, 'No se pudo iniciar sesión en el núcleo')
  return r.headers.get('set-cookie').split(';')[0]
}
async function pedir(cookie, ruta, method = 'GET', body, status = 200) {
  const r = await fetch(base + ruta, { method, headers: { ...headers, Cookie: cookie }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) })
  const result = await r.json()
  assert.equal(r.status, status, JSON.stringify(result))
  return result
}
const autor = await ingresar('11111111-1')
const otra = await ingresar('13333333-9')
const alfa = await ingresar('17777777-3')
const beta = await ingresar('18888888-7')

async function asegurar(titulo, anonima, foto = false) {
  const existentes = await pedir(autor, `/denuncias?scope=mine&q=${encodeURIComponent(titulo)}`)
  const existente = existentes.items.find(d => d.title === titulo)
  if (existente) return pedir(autor, `/denuncias/${existente.internalId}`)
  const data = await pedir(autor, '/denuncias', 'POST', {
    titulo, tipo: 'abandono', tipoAnimal: 'Perro', ubicacion: 'Avenida Argentina 1840, acceso norte del edificio',
    descripcion: 'Animal encontrado sin tutor junto al acceso del edificio.', fecha_hecho: '2026-12-01',
    anonima, ...(!anonima ? { correo: 'contacto@example.test' } : {}),
    ...(foto ? { foto: { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ioAAAAASUVORK5CYII=' } } : {}),
  }, 201)
  return pedir(autor, `/denuncias/${data.denuncia.id}`)
}
async function evaluarAsignar(d, cookie, equipo) {
  if (d.estado === 'ingresada') await pedir(cookie, `/denuncias/${d.internalId}/estado`, 'PATCH', { estado: 'en_evaluacion' })
  d = await pedir(cookie, `/denuncias/${d.internalId}`)
  if (d.estado === 'en_evaluacion') await pedir(cookie, `/denuncias/${d.internalId}/rescates`, 'POST', { equipo_id: equipo, lugar: d.location }, 201)
  return pedir(cookie, `/denuncias/${d.internalId}`)
}
let cerrada = await asegurar('Perro encontrado sin tutor en avenida Argentina', false, true)
cerrada = await evaluarAsignar(cerrada, alfa, 1)
let rescate = cerrada.rescates.find(r => ['pendiente', 'en_camino', 'rescatado'].includes(r.estado))
if (rescate?.estado === 'pendiente') await pedir(alfa, `/rescates/${rescate.id}/estado`, 'PATCH', { estado: 'en_camino' })
if (rescate) {
  const actual = await pedir(alfa, `/rescates/${rescate.id}/estado`)
  if (actual.estado_rescate === 'en_camino') await pedir(alfa, `/rescates/${rescate.id}/estado`, 'PATCH', { estado: 'rescatado' })
  await pedir(alfa, `/rescates/${rescate.id}/estado`, 'PATCH', { estado: 'derivado', derivado_a: 'consultorio_veterinario' })
}
cerrada = await pedir(alfa, `/denuncias/${cerrada.internalId}`)
if (cerrada.estado === 'resuelta') await pedir(alfa, `/denuncias/${cerrada.internalId}/estado`, 'PATCH', { estado: 'cerrada', motivo: 'Atención veterinaria y seguimiento completados.' })
if (!cerrada.animal_id) await pedir(alfa, `/denuncias/${cerrada.internalId}/animal`, 'PATCH', { animal_id: 'SIM-000001' })
assert.equal((await pedir(otra, `/denuncias/${cerrada.internalId}`)).denunciante, undefined)
assert.equal((await pedir(autor, `/denuncias/${cerrada.internalId}`)).denunciante.correo, 'contacto@example.test')

let sinUbicar = await asegurar('Perro sin resguardo en calle Sucre', true)
if (sinUbicar.estado !== 'sin_ubicar') {
  sinUbicar = await evaluarAsignar(sinUbicar, alfa, 1)
  const intento = sinUbicar.rescates.find(r => ['pendiente', 'en_camino'].includes(r.estado))
  if (intento?.estado === 'pendiente') await pedir(alfa, `/rescates/${intento.id}/estado`, 'PATCH', { estado: 'en_camino' })
  if (intento) await pedir(alfa, `/rescates/${intento.id}/estado`, 'PATCH', { estado: 'fallido' })
}
let activa = await asegurar('Perro que requiere atención en pasaje Los Pinos', true)
activa = await evaluarAsignar(activa, beta, 2)
const salida = activa.rescates.find(r => r.estado === 'pendiente')
if (salida) await pedir(beta, `/rescates/${salida.id}/estado`, 'PATCH', { estado: 'en_camino' })
for (const d of [cerrada, sinUbicar, activa]) {
  const actual = await pedir(autor, `/denuncias/${d.internalId}`)
  console.log(actual.id, actual.title, actual.estado, actual.animal_id || actual.tmpId)
}
const datosAnimal = await pedir(alfa, '/registro/animales/SIM-000001')
assert.equal(datosAnimal.nombre, 'Cholito')
console.log('Integración real verificada. Los casos ficticios se conservaron en MongoDB.')
