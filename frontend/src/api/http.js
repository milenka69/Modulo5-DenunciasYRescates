export const apiUrl = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '')

export function request(ruta, { method = 'GET', body, signal, timeout = 25000, headers = {} } = {}) {
  return fetch(`${apiUrl}${ruta}`, {
    method,
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-Requested-With': 'Modulo5', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: signal || AbortSignal.timeout(timeout),
  })
}

export async function pedirCaso(ruta, options = {}) {
  const response = await request(ruta, options)
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error?.mensaje || (typeof data?.error === 'string' ? data.error : `No se pudo completar la operación (${response.status}).`))
  if (!data) throw new Error('El servidor devolvió una respuesta inválida.')
  return data
}

export function urlFoto(ruta) {
  return apiUrl + ruta.replace(/^\/api/, '')
}
