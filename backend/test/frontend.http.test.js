import { test } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { servirFrontend } from '../src/middleware/frontend.js'

test('frontend y API comparten servidor sin exponer archivos privados ni ocultar 404', async t => {
  const directorio = await mkdtemp(path.join(tmpdir(), 'm5-frontend-'))
  await writeFile(path.join(directorio, 'index.html'), '<html>Inicio del módulo</html>')
  await writeFile(path.join(directorio, 'app.js'), 'console.log("inicio")')
  await writeFile(path.join(directorio, '.env'), 'PRIVATE_VALUE=no-publicar')
  const app = express()
  app.get('/api/salud', (req, res) => res.json({ ok: true }))
  servirFrontend(app, { directorio, requerido: true })
  app.use((req, res) => res.status(404).json({ error: 'no_encontrado' }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(directorio, { recursive: true, force: true })
  })
  const base = `http://127.0.0.1:${server.address().port}`
  for (const ruta of ['/', '/denuncias/1042']) {
    const response = await fetch(base + ruta, { headers: { Accept: 'text/html' } })
    assert.equal(response.status, 200)
    assert.match(await response.text(), /Inicio del módulo/)
    assert.equal(response.headers.get('cache-control'), 'no-cache')
  }
  assert.match(await (await fetch(base + '/app.js')).text(), /console.log/)
  assert.deepEqual(await (await fetch(base + '/api/salud')).json(), { ok: true })
  for (const ruta of ['/api/no-existe', '/api', '/no-existe.js', '/.env', '/package.json']) {
    assert.equal((await fetch(base + ruta)).status, 404, ruta)
  }
  assert.throws(() => servirFrontend(express(), { directorio: path.join(directorio, 'ausente'), requerido: true }), /Falta el frontend/)
})
