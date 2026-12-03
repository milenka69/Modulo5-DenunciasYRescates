import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

test('cookie sessions, CSRF, permissions, revocation and throttling', async t => {
  let profile = 'vecino', revoked = false, rut = '11111111-1'
  const core = createServer(async (req, res) => {
    let text = ''
    for await (const chunk of req) text += chunk
    const body = text ? JSON.parse(text) : {}
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'POST' && body.clave !== 'correcta') {
      res.writeHead(401); res.end(JSON.stringify({error:{codigo:'USUARIO_NO_ENCONTRADO'}})); return
    }
    if (revoked) { res.writeHead(401); res.end('{}'); return }
    res.end(JSON.stringify({token:'secret-core-token',rut,nombre:'Test',perfil:profile,expira:new Date(Date.now()+60000).toISOString()}))
  })
  core.listen(0, '127.0.0.1'); await once(core, 'listening')
  const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe,'listening')
  const port = probe.address().port; await new Promise(resolve => probe.close(resolve))
  const child = spawn(process.execPath, ['src/server.js'], {cwd:new URL('..',import.meta.url), env:{...process.env,PORT:String(port),NUCLEO_URL:`http://127.0.0.1:${core.address().port}`,MONGODB_URI:'',NODE_ENV:'test',FRONTEND_URL:'http://localhost:5173'}})
  t.after(() => { child.kill(); core.close() })
  await Promise.race([once(child.stdout,'data'), once(child,'exit').then(() => {throw new Error('Backend failed to start')})])
  const base = `http://127.0.0.1:${port}/api/auth/sesiones`
  const headers = {'Content-Type':'application/json',Origin:'http://localhost:5173','X-Requested-With':'Modulo5'}
  const unauthorizedReports = await fetch(`http://127.0.0.1:${port}/api/denuncias`)
  assert.equal(unauthorizedReports.status,401)
  assert.equal(unauthorizedReports.headers.get('cache-control'),'no-store')
  const login = (body, extra = {}) => fetch(base,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)})
  const valid = {rut:'11111111-1',clave:'correcta'}
  assert.equal((await login(valid,{Origin:'https://evil.example'})).status,403)
  assert.equal((await login({...valid,clave:{}})).status,400)
  const bad = await login({...valid,clave:'incorrecta'})
  assert.equal(bad.status,401); assert.equal((await bad.json()).error.codigo,'CREDENCIALES_INVALIDAS')
  let result = await login({...valid,recordar:true})
  assert.equal(result.status,201)
  const setCookie = result.headers.get('set-cookie')
  assert.match(setCookie,/HttpOnly/); assert.match(setCookie,/SameSite=Strict/); assert.match(setCookie,/Max-Age=/)
  assert.equal((await result.json()).token,undefined)
  const Cookie = setCookie.split(';')[0]
  const current = await fetch(base+'/actual',{headers:{Cookie}})
  assert.equal(current.status,200)
  assert.equal((await current.json()).token,undefined)
  const createCase = await fetch(`http://127.0.0.1:${port}/api/denuncias`,{
    method:'POST',
    headers:{...headers,Cookie},
    body:JSON.stringify({tipo:'maltrato',fecha_hecho:'2026-12-01',anonima:true,titulo:'Animal en riesgo',tipoAnimal:'Perro',ubicacion:'Plaza central',descripcion:'Necesita revisión'})
  })
  assert.equal(createCase.status,201)
  const createdPayload = await createCase.json()
  assert.match(createdPayload.denuncia.caseId,/^DEN-\d{4}-\d{4}$/)
  assert.equal('ownerRutHash' in createdPayload.denuncia,false)
  assert.equal('denuncianteId' in createdPayload.denuncia,false)
  const ownCases = await fetch(`http://127.0.0.1:${port}/api/denuncias?type=Denuncia`,{headers:{Cookie}})
  assert.equal(ownCases.status,200)
  const ownCasesPayload = await ownCases.json()
  assert.equal(ownCasesPayload.total,1)
  assert.equal(ownCasesPayload.items[0].id,createdPayload.denuncia.caseId)
  assert.equal(ownCasesPayload.items[0].type,'Denuncia')
  assert.equal('ownerRutHash' in ownCasesPayload.items[0],false)
  assert.equal('denuncianteId' in ownCasesPayload.items[0],false)
  rut = '22222222-2'
  const otherLogin = await login({rut,clave:'correcta'})
  const otherCookie = otherLogin.headers.get('set-cookie').split(';')[0]
  const otherCases = await fetch(`http://127.0.0.1:${port}/api/denuncias?type=Denuncia`,{headers:{Cookie:otherCookie}})
  assert.equal((await otherCases.json()).total,1)
  rut = '11111111-1'
  profile = 'funcionario'
  const evaluate = await fetch(`http://127.0.0.1:${port}/api/denuncias/${createdPayload.denuncia.id}/estado`, {method:'PATCH',headers:{...headers,Cookie},body:JSON.stringify({estado:'en_evaluacion'})}); assert.equal(evaluate.status,200)
  const assignRescue = await fetch(`http://127.0.0.1:${port}/api/denuncias/${createdPayload.denuncia.id}/rescates`,{
    method:'POST',
    headers:{...headers,Cookie},
    body:JSON.stringify({equipo_id:1,lugar:'Plaza central'})
  })
  assert.equal(assignRescue.status,201)
  const staffRescues = await fetch(`http://127.0.0.1:${port}/api/denuncias?type=Denuncia`,{headers:{Cookie}})
  const staffRescuesPayload = await staffRescues.json()
  assert.equal(staffRescuesPayload.total,0)
  profile = 'vecino'
  const ownRescues = await fetch(`http://127.0.0.1:${port}/api/denuncias?type=Rescate`,{headers:{Cookie}})
  assert.equal((await ownRescues.json()).total,1)
  rut = '22222222-2'
  const otherRescues = await fetch(`http://127.0.0.1:${port}/api/denuncias?type=Rescate`,{headers:{Cookie:otherCookie}})
  assert.equal((await otherRescues.json()).total,1)
  rut = '11111111-1'
  profile = 'admin'
  assert.equal((await fetch(base+'/actual',{headers:{Cookie}})).status,403)
  profile = 'vecino'
  assert.equal((await fetch(base+'/actual',{headers:{Authorization:'Bearer secret-core-token'}})).status,401)
  assert.equal((await fetch(base+'/actual',{method:'DELETE',headers:{Cookie}})).status,403)
  assert.equal((await fetch(base+'/actual',{method:'DELETE',headers:{...headers,Cookie}})).status,204)
  assert.equal((await fetch(base+'/actual',{headers:{Cookie}})).status,401)
  result = await login(valid)
  assert.doesNotMatch(result.headers.get('set-cookie'),/Max-Age=/)
  revoked = true
  assert.equal((await fetch(base+'/actual',{headers:{Cookie:result.headers.get('set-cookie').split(';')[0]}})).status,401)
  let limited
  for (let i=0;i<12;i++) limited = await login(valid)
  assert.equal(limited.status,429); assert.ok(Number(limited.headers.get('retry-after'))>0)
})

test('production refuses insecure upstream configuration', async () => {
  const child = spawn(process.execPath,['src/server.js'],{cwd:new URL('..',import.meta.url),env:{...process.env,NODE_ENV:'production',NUCLEO_URL:'http://localhost:3000',FRONTEND_URL:'http://localhost:5173'}})
  child.stderr.resume()
  const [code] = await once(child,'exit')
  assert.notEqual(code,0)
})
