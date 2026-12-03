import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { rescatesEnMemoria, denunciasEnMemoria, intervencionesEnMemoria } from '../src/repositories/memoria.js'
import { cifrarDatos } from '../src/security/encryption.js'
import { descifrarDatos } from '../src/security/encryption.js'
import { validarFoto } from '../src/utils/photoValidation.js'

const usuarios = {
  '11111111-1': { rut: '11111111-1', perfil: 'vecino', nombre: 'Vecina de prueba' },
  '13333333-9': { rut: '13333333-9', perfil: 'comunitario', nombre: 'Comunitaria de prueba' },
  '17777777-3': { rut: '17777777-3', perfil: 'funcionario', nombre: 'Funcionaria Alfa' },
  '18888888-7': { rut: '18888888-7', perfil: 'funcionario', nombre: 'Funcionario Beta' },
}

test('integración completa de denuncias, privacidad, reintentos, cierre y vinculación', async t => {
  const nucleo = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    let usuario
    if (req.method === 'POST') {
      let body = ''
      for await (const chunk of req) body += chunk
      usuario = usuarios[JSON.parse(body).rut]
    } else usuario = usuarios[req.headers.authorization?.replace('Bearer ', '')]
    if (!usuario) { res.writeHead(401); res.end('{}'); return }
    if (req.method === 'POST') res.writeHead(201)
    res.end(JSON.stringify({ ...usuario, token: usuario.rut, expira: new Date(Date.now() + 3600000).toISOString() }))
  })
  nucleo.listen(0, '127.0.0.1')
  await once(nucleo, 'listening')
  t.after(() => { nucleo.closeAllConnections(); nucleo.close() })
  process.env.NUCLEO_URL = `http://127.0.0.1:${nucleo.address().port}`
  process.env.MONGODB_URI = ''
  process.env.REPORT_OWNER_SECRET = 'integration-secret-private-longer-than-32-characters'
  process.env.FRONTEND_URL = 'http://localhost:5173'
  const { app, repos } = await import('../src/app.js')
  repos.denuncias = denunciasEnMemoria([])
  repos.rescates = rescatesEnMemoria()
  repos.intervenciones = intervencionesEnMemoria()
  repos.animales = {
    async consultar(id) {
      if (id === 'SIM-999999') throw Object.assign(new Error('No existe'), { status: 404 })
      return { animalId: id, nombre: 'Cholito', especie: 'perro', estado: 'registrado' }
    },
    async existe() { return true },
  }
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  const base = `http://127.0.0.1:${server.address().port}/api`
  const headers = { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', 'X-Requested-With': 'Modulo5' }
  async function ingresar(rut) {
    const r = await fetch(`${base}/auth/sesiones`, { method: 'POST', headers, body: JSON.stringify({ rut, clave: 'prueba' }) })
    assert.equal(r.status, 201)
    return r.headers.get('set-cookie').split(';')[0]
  }
  async function pedir(cookie, ruta, method = 'GET', body, esperado = 200) {
    const r = await fetch(base + ruta, { method, headers: { ...headers, Cookie: cookie }, body: body ? JSON.stringify(body) : undefined })
    const data = await r.json()
    assert.equal(r.status, esperado, JSON.stringify(data))
    return data
  }
  const autor = await ingresar('11111111-1')
  const ajeno = await ingresar('13333333-9')
  const alfa = await ingresar('17777777-3')
  const beta = await ingresar('18888888-7')
  const cuerpo = { titulo: 'Caso ficticio', descripcion: 'Animal que requiere atención', tipoAnimal: 'Perro', ubicacion: 'Antofagasta, sector de prueba', tipo: 'maltrato', fecha_hecho: '2026-12-01', anonima: false, correo: 'ficticio@example.test' }
  const foto = { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ioAAAAASUVORK5CYII=' }
  const creada = (await pedir(autor, '/denuncias', 'POST', { ...cuerpo, foto }, 201)).denuncia
  const fotografia = await fetch(base + '/denuncias/1/foto', { headers: { Cookie: ajeno } })
  assert.equal(fotografia.status, 200)
  assert.equal(fotografia.headers.get('content-type'), 'image/png')
  assert.equal(Buffer.from(await fotografia.arrayBuffer()).toString('base64'), foto.base64)
  assert.equal(creada.tmpId, 'TMP-000001')
  assert.equal((await pedir(ajeno, '/denuncias')).total, 1)
  assert.equal((await pedir(ajeno, '/denuncias?scope=mine')).total, 0)
  assert.equal((await pedir(ajeno, '/denuncias/1')).denunciante, undefined)
  assert.equal((await pedir(autor, '/denuncias/1')).denunciante.correo, cuerpo.correo)
  assert.equal((await pedir(alfa, '/denuncias/1')).denunciante.nombre, usuarios['11111111-1'].nombre)
  const guardada = await repos.denuncias.buscar(1)
  assert.ok(guardada.datosPersonales.contenido)
  assert.equal(JSON.stringify(guardada).includes(cuerpo.correo), false)
  assert.equal(JSON.stringify(await pedir(ajeno, '/denuncias/1')).includes('ownerRutHash'), false)
  assert.equal(JSON.stringify(await pedir(ajeno, '/denuncias')).includes(foto.base64), false)
  await pedir(autor, '/denuncias', 'POST', { ...cuerpo, anonima: true }, 201)
  assert.equal((await repos.denuncias.buscar(2)).datosPersonales, undefined)
  await pedir(autor, '/denuncias', 'POST', { ...cuerpo, fecha_hecho: '2026-02-31' }, 422)
  await pedir(autor, '/denuncias', 'POST', { ...cuerpo, ubicacion: 'Antofagasta' }, 422)
  assert.equal((await pedir(alfa, '/denuncias?scope=queue')).total, 2)
  await pedir(ajeno, '/denuncias/1/animal', 'PATCH', { animal_id: 'SIM-000001' }, 403)
  await pedir(alfa, '/denuncias/1/animal', 'PATCH', { animal_id: 'SIM-999999' }, 404)
  await pedir(alfa, '/denuncias/1/estado', 'PATCH', { estado: 'en_evaluacion' })
  const primerRescate = await pedir(alfa, '/denuncias/1/rescates', 'POST', { equipo_id: 1, lugar: cuerpo.ubicacion }, 201)
  await pedir(beta, '/denuncias/1', 'GET', undefined, 403)
  await pedir(beta, '/denuncias/1/foto', 'GET', undefined, 403)
  await pedir(beta, `/rescates/${primerRescate.id}/estado`, 'GET', undefined, 403)
  assert.equal((await pedir(beta, '/denuncias?scope=assigned')).total, 0)
  assert.equal((await pedir(alfa, '/denuncias?scope=assigned')).total, 1)
  assert.equal((await pedir(alfa, '/denuncias/1')).rescates[0].puedeActualizar, true)
  assert.equal((await pedir(autor, '/denuncias/1')).rescates[0].puedeActualizar, false)
  assert.equal((await pedir(beta, '/denuncias?scope=queue')).total, 1)
  await pedir(autor, '/registro/animales/SIM-000001', 'GET', undefined, 403)
  assert.equal((await pedir(beta, '/rescates')).total, 0)
  await pedir(beta, `/rescates/${primerRescate.id}/estado`, 'PATCH', { estado: 'en_camino' }, 403)
  await pedir(alfa, `/rescates/${primerRescate.id}/estado`, 'PATCH', { estado: 'en_camino' })
  await pedir(alfa, `/rescates/${primerRescate.id}/estado`, 'PATCH', { estado: 'fallido' })
  assert.equal((await pedir(autor, '/denuncias/1')).estado, 'sin_ubicar')
  assert.equal((await pedir(autor, '/denuncias?rescueStatus=fallido')).total, 1)
  assert.equal((await pedir(alfa, '/equipos?disponible=true')).total, 2)
  await pedir(alfa, `/rescates/${primerRescate.id}/estado`, 'PATCH', { estado: 'rescatado' }, 409)
  const segundo = await pedir(beta, '/denuncias/1/rescates', 'POST', { equipo_id: 2, lugar: cuerpo.ubicacion }, 201)
  assert.equal((await pedir(autor, '/denuncias?rescueStatus=fallido')).total, 0)
  assert.equal((await pedir(autor, '/denuncias?status=Asignada&rescueStatus=pendiente')).total, 1)
  await pedir(autor, '/denuncias?rescueStatus=inventado', 'GET', undefined, 400)
  await pedir(beta, `/rescates/${segundo.id}/estado`, 'PATCH', { estado: 'en_camino' })
  await pedir(beta, `/rescates/${segundo.id}/estado`, 'PATCH', { estado: 'rescatado' })
  assert.equal((await pedir(autor, '/denuncias/1')).estado, 'en_terreno')
  assert.equal((await pedir(alfa, '/equipos?disponible=true')).total, 1)
  await pedir(beta, `/rescates/${segundo.id}/estado`, 'PATCH', { estado: 'derivado', derivado_a: 'adopciones' })
  assert.equal((await pedir(autor, '/denuncias/1')).estado, 'resuelta')
  assert.equal((await pedir(autor, '/denuncias?status=Resuelta&rescueStatus=derivado')).total, 1)
  assert.equal((await pedir(alfa, '/equipos?disponible=true')).total, 2)
  await pedir(alfa, '/denuncias/1/estado', 'PATCH', { estado: 'cerrada' }, 422)
  await pedir(alfa, '/denuncias/1/estado', 'PATCH', { estado: 'cerrada', motivo: 'Seguimiento completado para esta prueba' })
  const vinculada = await pedir(alfa, '/denuncias/1/animal', 'PATCH', { animal_id: 'SIM-000001' })
  assert.equal(vinculada.estado, 'cerrada')
  assert.equal((await pedir(autor, '/denuncias/1')).animal_id, undefined)
  assert.equal(vinculada.animal_id, 'SIM-000001')
  assert.equal(vinculada.rescates.length, 2)
  assert.equal(vinculada.vinculaciones.length, 1)
  assert.equal(vinculada.vinculaciones[0].actor, usuarios['17777777-3'].nombre)
  assert.equal(JSON.stringify(await pedir(ajeno, '/denuncias/1')).includes(usuarios['11111111-1'].nombre), false)
  const cierre = vinculada.statusHistory.at(-1)
  assert.equal(cierre.actor, usuarios['17777777-3'].nombre)
  assert.ok(cierre.changedAt)
  assert.match(cierre.motivo, /Seguimiento/)
  await pedir(beta, '/denuncias/1/estado', 'PATCH', { estado: 'en_evaluacion', motivo: 'Nuevos antecedentes de prueba' })
})

test('cifrado autenticado y límites de fotografías', () => {
  process.env.REPORT_OWNER_SECRET = 'test-private-key-with-more-than-32-characters'
  const cifrado = cifrarDatos({ nombre: 'Prueba', correo: 'persona@example.test' })
  assert.equal(descifrarDatos(cifrado).nombre, 'Prueba')
  assert.throws(() => descifrarDatos({ ...cifrado, tag: Buffer.alloc(16).toString('base64') }))
  assert.throws(() => validarFoto({ base64: Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64') }))
  assert.throws(() => validarFoto({ base64: Buffer.from('<script>alert(1)</script>').toString('base64') }))
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ioAAAAASUVORK5CYII='
  assert.equal(validarFoto({ base64: png }).mime, 'image/png')
})
