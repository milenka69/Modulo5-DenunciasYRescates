import { pedirCaso } from '../api/http.js'

function pedir(ruta, { method = 'GET', cuerpo } = {}) {
  return pedirCaso(ruta, { method, body: cuerpo })
}

export async function listarRescates() {
  return (await pedir('/rescates')).data
}

export function consultarRescate(id) {
  return pedir(`/rescates/${id}/estado`)
}

export function iniciarIntervencion(id) {
  return pedir(`/rescates/${id}/estado`, { method: 'PATCH', cuerpo: { estado: 'en_terreno' } })
}

export function guardarIntervencion(id, { fecha, resultado, observaciones }) {
  return pedir(`/rescates/${id}/estado`, {
    method: 'PATCH',
    cuerpo: { estado: 'en_terreno', fechaIntervencion: fecha, resultado, observaciones },
  })
}