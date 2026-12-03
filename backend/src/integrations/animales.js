export function animalesDesdeNucleo(nucleoUrl, ruta = '/api/registro/animales') {
  async function consultar(id, token) {
    let response
    try {
      response = await fetch(nucleoUrl + ruta + '/' + encodeURIComponent(id), {
        headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000), redirect: 'error',
      })
    } catch { throw Object.assign(new Error('El núcleo no está disponible.'), { status: 503 }) }
    if (!response.ok) {
      const status = [401, 403, 404].includes(response.status) ? response.status : 503
      throw Object.assign(new Error(status === 404 ? 'Animal no encontrado.' : status === 403 ? 'No tienes permiso para consultar este animal.' : 'No se pudo consultar el núcleo.'), { status })
    }
    let animal
    try { animal = await response.json() } catch { throw Object.assign(new Error('Respuesta inválida del núcleo.'), { status: 502 }) }
    if (animal?.animalId !== id) throw Object.assign(new Error('Respuesta inválida del registro.'), { status: 502 })
    const { animalId, nombre, especie, estado, raza, sexo, microchip, comunitario } = animal
    return { animalId, nombre, especie, estado, raza, sexo, microchip, comunitario }
  }
  return {
    consultar,
    async existe(id, token) {
      try { await consultar(id, token); return true } catch (error) { if (error.status === 404) return false; throw error }
    },
  }
}
