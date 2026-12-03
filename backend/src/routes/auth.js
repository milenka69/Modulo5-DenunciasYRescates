import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { production } from '../config.js'
import { sessions, attempts, fail, idOf, cookie } from '../services/sessions.js'
import { nucleus } from '../integrations/nucleoSesiones.js'
import { requiereSesion, verificarOrigen } from '../middleware/auth.js'

export const authRouter = Router()
authRouter.use( (req,res,next) => {
  res.set('Cache-Control','no-store'); res.set('X-Content-Type-Options','nosniff')
  if (production) {
    res.set('Strict-Transport-Security','max-age=31536000')
    if (!req.secure) return fail(res,400,'HTTPS_REQUERIDO','Se requiere HTTPS.')
  }
  if (!['GET','HEAD'].includes(req.method)) return verificarOrigen(req,res,next)
  next()
})
authRouter.post('/sesiones', async (req,res) => {
  // El limite IP se aplica incluso a peticiones con datos invalidos.
  const {rut,clave,recordar} = req.body || {}
  for (const [key,limit] of [['ip:'+req.ip,30], ['rut:'+(typeof rut === 'string' ? rut.slice(0,12).toUpperCase() : ''),10]]) {
    let entry = attempts.get(key)
    if (!entry || entry.reset <= Date.now()) {
      if (attempts.size >= 10000) return fail(res,429,'LIMITE_INTENTOS','Inténtalo más tarde.')
      entry = { count:0, reset:Date.now()+900000 }; attempts.set(key,entry)
    }
    if (++entry.count > limit) { res.set('Retry-After',String(Math.ceil((entry.reset-Date.now())/1000))); return fail(res,429,'LIMITE_INTENTOS','Demasiados intentos. Inténtalo más tarde.') }
  }
  if (typeof rut !== 'string' || !/^\d{7,8}-[\dkK]$/.test(rut) || typeof clave !== 'string' || !clave.length || clave.length > 128 || (recordar !== undefined && typeof recordar !== 'boolean')) return fail(res,400,'DATOS_INVALIDOS','Revisa el RUT y la clave (máximo 128 caracteres).')
  try {
    const {response,data} = await nucleus('POST',null,{rut,clave})
    if ([400,401,404].includes(response.status)) return fail(res,401,'CREDENCIALES_INVALIDAS','RUT o clave incorrectos.')
    if (!response.ok) return fail(res,503,'NUCLEO_NO_DISPONIBLE','No se pudo iniciar sesión.')
    const expires = Date.parse(data.expira)
    if (typeof data.token !== 'string' || !Number.isFinite(expires) || expires <= Date.now() || typeof data.rut !== 'string' || typeof data.nombre !== 'string') throw new Error('Sesión inválida')
    if (!['vecino','comunitario','funcionario'].includes(data.perfil)) return fail(res,403,'PERFIL_NO_AUTORIZADO','Perfil no autorizado.')
    if (sessions.size >= 10000) return fail(res,503,'CAPACIDAD','Inténtalo más tarde.')
    sessions.delete(idOf(req))
    const id = randomBytes(32).toString('hex'); sessions.set(id,{token:data.token,expires})
    cookie(res,id,recordar ? expires-Date.now() : undefined)
    res.status(201).json({rut:data.rut,nombre:data.nombre,perfil:data.perfil,expira:data.expira})
  } catch { fail(res,503,'NUCLEO_NO_DISPONIBLE','No se pudo contactar al núcleo.') }
})
authRouter.get('/sesiones/actual',requiereSesion('vecino','comunitario','funcionario'),(req,res) => res.json({rut:req.usuario.rut,nombre:req.usuario.nombre,perfil:req.usuario.perfil,expira:req.expira}))
authRouter.delete('/sesiones/actual',(req,res) => { sessions.delete(idOf(req)); cookie(res,'',0); res.status(204).end() })

