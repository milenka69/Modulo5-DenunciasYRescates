import { EQUIPOS, ESTADOS_RESCATE_ACTIVOS } from './rescates.js'
import { perteneceAlEquipo } from '../utils/casePermissions.js'
import { hashReportOwnerRut } from '../utils/reportOwner.js'
import { descifrarDatos } from '../security/encryption.js'
import { estadoCanonico } from '../utils/states.js'

const nombres = { ingresada: 'Ingresada', en_evaluacion: 'En evaluación', asignada: 'Asignada', en_terreno: 'En terreno', resuelta: 'Resuelta', cerrada: 'Cerrada', descartada: 'Descartada', sin_ubicar: 'Sin ubicar', pendiente: 'Pendiente', en_camino: 'En camino', rescatado: 'Rescatado', derivado: 'Derivado', fallido: 'Fallido' }
const nombreEstado = value => nombres[estadoCanonico(value)] || value

export const codigoCaso = d => d.caseId || `DEN-${new Date(d.fechaRegistro).getUTCFullYear()}-${String(d.id).padStart(4, '0')}`
export const esPropio = (d, u) => d.ownerRutHash === hashReportOwnerRut(u.rut)
export const puedeEditar = (d, u) => u.perfil === 'funcionario'

export async function buscar(repos, id) {
  const todas = await repos.denuncias.listar()
  return todas.find(d => String(d.id) === id || codigoCaso(d) === id.toUpperCase())
}

export async function presentar(d, usuario, repos, detalle = false, listaRescates = null) {
  const propio = esPropio(d, usuario)
  const rescates = (listaRescates || await repos.rescates.listar()).filter(r => r.denuncia_id === d.id)
  const activo = rescates.find(r => ESTADOS_RESCATE_ACTIVOS.includes(r.estado))
  const equipo = EQUIPOS.find(e => e.id === activo?.equipo_id)
  const salida = {
    id: codigoCaso(d), internalId: d.id, type: 'Denuncia', animal: d.tipoAnimal, tipo: d.tipo || null,
    title: d.titulo, description: d.descripcion, location: d.ubicacion, sector: d.sector || d.ubicacion,
    date: d.fechaRegistro, fecha_hecho: d.fecha_hecho || null, responsible: equipo?.nombre || '',
    status: nombreEstado(d.estado), estado: estadoCanonico(d.estado), own: propio, anonima: d.anonima !== false,
    animal_id: d.animal_id || null, tmpId: d.tmpId || (!d.animal_id ? `TMP-${String(d.id).padStart(6, '0')}` : null),
    photoUrl: d.foto ? `/api/denuncias/${d.id}/foto` : null,
    statusHistory: (d.statusHistory || []).map(h => ({ status: nombreEstado(h.status), changedAt: h.changedAt, motivo: h.motivo, actor: h.actor })),
  }
  if (detalle) {
    salida.rescates = await Promise.all(rescates.map(async r => ({ ...r, equipo: EQUIPOS.find(e => e.id === r.equipo_id)?.nombre, puedeActualizar: usuario.perfil === 'funcionario' && perteneceAlEquipo(r, usuario), intervenciones: await repos.intervenciones.listar(r.id) })))
    if (usuario.perfil === 'funcionario') salida.vinculaciones = d.vinculaciones || []
    else {
      delete salida.animal_id
      delete salida.tmpId
      salida.rescates = salida.rescates.map(({ animal_id: _animalId, ...r }) => r)
    }
    if (d.anonima === false && d.datosPersonales && (propio || usuario.perfil === 'funcionario')) salida.denunciante = descifrarDatos(d.datosPersonales)
  }
  if (usuario.perfil !== 'funcionario') {
    delete salida.animal_id
    delete salida.tmpId
  }
  return salida
}

export function texto(body, campo, max) {
  return typeof body?.[campo] === 'string' && body[campo].trim().length <= max ? body[campo].trim() : ''
}

