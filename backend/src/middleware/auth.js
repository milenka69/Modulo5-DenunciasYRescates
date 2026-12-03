import { origin } from '../config.js'
import { sessions, idOf, cookie, fail } from '../services/sessions.js'
import { nucleus } from '../integrations/nucleoSesiones.js'

export function verificarOrigen(req,res,next) {
  if (req.headers.origin !== origin || req.headers['x-requested-with'] !== 'Modulo5') return fail(res,403,'ORIGEN_INVALIDO','Petición no autorizada.')
  next()
}
export function requiereSesion(...perfiles) {
  return async (req,res,next) => {
    const id = idOf(req), session = sessions.get(id)
    if (!session || session.expires <= Date.now()) { sessions.delete(id); cookie(res,'',0); return fail(res,401,'SESION_INVALIDA','La sesión expiró. Ingresa nuevamente.') }
    try {
      const {response,data} = await nucleus('GET',session.token)
      if (!response.ok) {
        if (response.status === 401) { sessions.delete(id); cookie(res,'',0) }
        return fail(res,response.status === 401 ? 401 : 503,'SESION_INVALIDA','No se pudo validar la sesión.')
      }
      if (!perfiles.includes(data.perfil)) return fail(res,403,'PERFIL_NO_AUTORIZADO','Perfil no autorizado.')
      req.usuario = data; req.tokenNucleo = session.token; req.expira = new Date(session.expires).toISOString(); next()
    } catch { fail(res,503,'NUCLEO_NO_DISPONIBLE','No se pudo validar la sesión.') }
  }
}
