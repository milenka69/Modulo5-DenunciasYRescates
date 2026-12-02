// Cliente de la API de resultado del rescate (HU-06).
const apiUrl = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '')

async function pedir(ruta, { method = 'GET', cuerpo } = {}) {
  let respuesta
  try {
    respuesta = await fetch(`${apiUrl}${ruta}`, {
      method,
      credentials: 'include', // la sesión viaja en una cookie
      headers: {
        'X-Requested-With': 'Modulo5', // el servidor lo exige en las operaciones que modifican datos
        ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }
  const datos = await respuesta.json().catch(() => ({}))
  if (!respuesta.ok) throw new Error(datos?.error?.mensaje || 'No se pudo completar la operación.')
  return datos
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