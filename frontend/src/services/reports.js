const apiUrl = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '')

export async function fetchReports(filters, { signal } = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== undefined && value !== null) {
      search.set(key, String(value))
    }
  }

  const response = await fetch(`${apiUrl}/denuncias?${search}`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('La API devolvió una respuesta inválida.')
  }

  if (!response.ok) {
    throw new Error(payload?.error?.mensaje || `No se pudieron consultar los casos (HTTP ${response.status}).`)
  }
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(payload.items) ||
    !Number.isInteger(payload.total) ||
    !Number.isInteger(payload.page) ||
    !Number.isInteger(payload.pages)
  ) {
    throw new Error('La API devolvió un formato de resultados inesperado.')
  }

  return payload
}
