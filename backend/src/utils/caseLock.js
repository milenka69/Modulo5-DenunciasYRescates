const pendientes = new Map()
// Serializa modificaciones del mismo caso en esta instancia.
export async function conBloqueoCaso(id, operation) {
  const anterior = pendientes.get(id) || Promise.resolve()
  let liberar
  const turno = new Promise(resolve => { liberar = resolve })
  pendientes.set(id, turno)
  await anterior
  try { return await operation() } finally {
    liberar()
    if (pendientes.get(id) === turno) pendientes.delete(id)
  }
}
