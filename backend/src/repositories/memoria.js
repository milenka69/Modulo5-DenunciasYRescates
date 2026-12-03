// Repositorios en memoria: para pruebas y para desarrollo sin MONGODB_URI.
import { ESTADOS_RESCATE_ACTIVOS } from '../services/rescates.js'

const activo = (r) => ESTADOS_RESCATE_ACTIVOS.includes(r.estado)

export function rescatesEnMemoria(lista = []) {
  return {
    lista,
    async equiposOcupados() { return lista.filter(activo).map((r) => r.equipo_id) },
    async activoDeDenuncia(id) { return lista.find((r) => r.denuncia_id === id && activo(r)) ?? null },
    // Síncrono dentro: la comprobación y el guardado no se pueden intercalar (equivale al índice único de Mongo).
    async crear(datos) {
      if (lista.some((r) => r.equipo_id === datos.equipo_id && activo(r))) return { conflicto: 'equipo' }
      if (lista.some((r) => r.denuncia_id === datos.denuncia_id && activo(r))) return { conflicto: 'denuncia' }
      const rescate = { id: Math.max(0, ...lista.map((r) => r.id)) + 1, ...datos }
      lista.push(rescate)
      return { rescate }
    },
    async eliminar(id) { const i = lista.findIndex((r) => r.id === id); if (i >= 0) lista.splice(i, 1) },
    async buscar(id) { return lista.find((r) => r.id === id) ?? null },
    async listar() { return [...lista].sort((a, b) => b.id - a.id) },
    async cambiarEstado(id, estado, cambios = {}) { const r = lista.find((x) => x.id === id); if (r) Object.assign(r, { estado, ...cambios }) },
  }
}

// HU-06: intervenciones (resultado de cada salida a terreno).
export function intervencionesEnMemoria(lista = []) {
  return {
    lista,
    async crear(datos) {
      const intervencion = { id: Math.max(0, ...lista.map((i) => i.id)) + 1, ...datos }
      lista.push(intervencion)
      return intervencion
    },
    async eliminar(id) { const i = lista.findIndex(item => item.id === id); if (i >= 0) lista.splice(i, 1) },
    async listar(rescateId) { return lista.filter((i) => i.rescate_id === rescateId).sort((a, b) => b.id - a.id) },
  }
}

// Denuncias de prueba. En producción las provee el módulo de denuncias (ver denunciasMongo.js).
export function denunciasEnMemoria(lista) {
  return {
    lista,
    async buscar(id) { return lista.find((d) => d.id === id) ?? null },
    async listar(ownerRutHash) {
      return lista.filter((denuncia) => !ownerRutHash || denuncia.ownerRutHash === ownerRutHash)
    },
    async crear(datos) {
      const id = Math.max(0, ...lista.map((denuncia) => denuncia.id)) + 1
      const fechaRegistro = datos.fechaRegistro || new Date()
      const caseId = `DEN-${new Date(fechaRegistro).getUTCFullYear()}-${String(id).padStart(4, '0')}`
      const denuncia = { id, ...datos, caseId, tmpId: datos.animal_id ? null : `TMP-${String(id).padStart(6, '0')}` }
      lista.unshift(denuncia)
      return denuncia
    },
    async actualizar(id, cambios) { const d = lista.find(item => item.id === id); if (d) Object.assign(d, cambios) },
    async cambiarEstado(id, estado, auditoria = {}) {
      const denuncia = lista.find((item) => item.id === id)
      if (denuncia && denuncia.estado !== estado) {
        denuncia.estado = estado
        denuncia.statusHistory = [
          ...(denuncia.statusHistory || []),
          { status: estado, changedAt: new Date(), ...auditoria },
        ]
      }
    },
  }
}

export const animalesEnMemoria = (ids = []) => ({ async existe(id) { return ids.includes(id) } })
