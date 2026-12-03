import { EQUIPOS } from '../services/rescates.js'
import { estadoCanonico } from './states.js'

export const esPendienteDeGestion = denuncia => ['ingresada', 'en_evaluacion', 'sin_ubicar'].includes(estadoCanonico(denuncia.estado))
export function perteneceAlEquipo(rescate, usuario) {
  return Boolean(EQUIPOS.find(e => e.id === rescate.equipo_id)?.funcionarios.includes(usuario.rut))
}
export async function puedeVerDenuncia(denuncia, usuario, repos, rescates) {
  if (usuario.perfil !== 'funcionario') return true
  if (esPendienteDeGestion(denuncia)) return true
  const intentos = rescates || await repos.rescates.listar()
  return intentos.some(r => r.denuncia_id === denuncia.id && perteneceAlEquipo(r, usuario))
}
