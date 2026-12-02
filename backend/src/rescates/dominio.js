// Reglas de negocio de HU-05 (asignar equipo de rescate). No conoce Express ni MongoDB:
// recibe "repositorios" (memoria o Mongo) con la misma interfaz asíncrona.

export const ESTADOS_RESCATE_ACTIVOS = ['pendiente', 'en_camino', 'rescatado']
export const ESTADOS_DENUNCIA_CERRADOS = ['descartada', 'resuelta', 'cerrada']
export const FORMATO_ID_ANIMAL = /^[A-Za-z0-9-]{3,40}$/
export const RESULTADOS_INTERVENCION = ['Rescatado', 'No encontrado', 'Fallecido', 'Derivado a veterinario']

export const EQUIPOS = [
  { id: 1, nombre: 'Equipo Alfa', integrantes: 3 },
  { id: 2, nombre: 'Equipo Beta', integrantes: 2 },
]

const error = (status, codigo, mensaje) => ({ error: { status, codigo, mensaje } })

// #70 Equipos con su campo `disponible` (se calcula desde los rescates activos).
export async function listarEquipos(disponible, { rescates }) {
  const ocupados = new Set(await rescates.equiposOcupados())
  const todos = EQUIPOS.map((e) => ({ ...e, disponible: !ocupados.has(e.id) }))
  return disponible === undefined ? todos : todos.filter((e) => e.disponible === disponible)
}

// #71 a #74. Devuelve { rescate } o { error }.
// `token` es el token de la sesión del núcleo, solo para comprobar el animal.
export async function asignarEquipo(denunciaId, datos, { denuncias, rescates, animales }, token) {
  if (!Number.isInteger(denunciaId)) return error(404, 'DENUNCIA_NO_ENCONTRADA', 'La denuncia no existe.')
  const denuncia = await denuncias.buscar(denunciaId)
  if (!denuncia) return error(404, 'DENUNCIA_NO_ENCONTRADA', `No existe una denuncia con id ${denunciaId}.`)

  const { equipo_id, lugar, animal_id = null } = datos || {}
  if (!Number.isInteger(equipo_id)) return error(422, 'DATO_INVALIDO', "El campo 'equipo_id' es obligatorio y debe ser un número entero.")
  if (typeof lugar !== 'string' || lugar.trim().length < 3 || lugar.trim().length > 200) {
    return error(422, 'DATO_INVALIDO', "El campo 'lugar' es obligatorio y debe tener entre 3 y 200 caracteres.")
  }
  if (animal_id !== null && !(typeof animal_id === 'string' && FORMATO_ID_ANIMAL.test(animal_id))) {
    return error(422, 'DATO_INVALIDO', "El campo 'animal_id' debe tener el formato del registro de animales (por ejemplo, SIM-000001) o no enviarse.")
  }

  const equipo = EQUIPOS.find((e) => e.id === equipo_id)
  if (!equipo) return error(404, 'EQUIPO_NO_ENCONTRADO', `No existe un equipo con id ${equipo_id}.`)

  if (ESTADOS_DENUNCIA_CERRADOS.includes(denuncia.estado)) {
    return error(409, 'DENUNCIA_CERRADA', `La denuncia está '${denuncia.estado}' y no admite nuevos rescates.`)
  }

  // Comprobación temprana (mensajes claros). La garantía real contra carreras la da rescates.crear().
  if ((await rescates.equiposOcupados()).includes(equipo_id)) {
    return error(409, 'EQUIPO_NO_DISPONIBLE', `El ${equipo.nombre} no está disponible.`)
  }
  const activo = await rescates.activoDeDenuncia(denunciaId)
  if (activo) return error(409, 'DENUNCIA_CON_EQUIPO', `La denuncia ya tiene un equipo asignado (rescate ${activo.id}).`)

  // El animal debe existir en el registro del núcleo.
  const animal = animal_id === null ? null : animal_id.toUpperCase()
  if (animal !== null) {
    let existe
    try { existe = await animales.existe(animal, token) } catch {
      return error(503, 'NUCLEO_NO_DISPONIBLE', 'No se pudo comprobar el animal en el núcleo. Inténtalo nuevamente.')
    }
    if (!existe) return error(404, 'ANIMAL_NO_ENCONTRADO', `El animal ${animal} no existe en el registro de animales.`)
  }

  const resultado = await rescates.crear({
    denuncia_id: denunciaId, equipo_id, animal_id: animal, lugar: lugar.trim(),
    estado: 'pendiente', fecha_asignacion: new Date().toISOString(),
  })
  if (resultado.conflicto === 'equipo') return error(409, 'EQUIPO_NO_DISPONIBLE', `El ${equipo.nombre} no está disponible.`)
  if (resultado.conflicto === 'denuncia') return error(409, 'DENUNCIA_CON_EQUIPO', 'La denuncia ya tiene un equipo asignado.')

  try {
    await denuncias.cambiarEstado(denunciaId, 'asignada') // #74
  } catch {
    await rescates.eliminar(resultado.rescate.id) // no dejar un rescate sin que la denuncia lo refleje
    return error(503, 'DENUNCIAS_NO_DISPONIBLE', 'No se pudo actualizar la denuncia. Inténtalo nuevamente.')
  }
  return { rescate: resultado.rescate }
}

// ---- HU-06: registrar el resultado del rescate ----

// Lista los rescates (más nuevos primero) con el estado actual de su denuncia.
export async function listarRescates({ rescates, denuncias }) {
  const todos = await rescates.listar()
  return Promise.all(todos.map(async (r) => {
    const denuncia = await denuncias.buscar(r.denuncia_id)
    const equipo = EQUIPOS.find((e) => e.id === r.equipo_id)
    return {
      id: r.id, denuncia_id: r.denuncia_id, equipo_nombre: equipo?.nombre ?? null,
      lugar: r.lugar, estado_rescate: r.estado, estado: denuncia?.estado ?? null,
    }
  }))
}

// Devuelve { detalle } o { error }. `estado` es el estado de la denuncia (asignada, en_terreno...).
export async function consultarEstadoRescate(rescateId, { rescates, denuncias, intervenciones }) {
  if (!Number.isInteger(rescateId)) return error(404, 'RESCATE_NO_ENCONTRADO', 'El rescate no existe.')
  const rescate = await rescates.buscar(rescateId)
  if (!rescate) return error(404, 'RESCATE_NO_ENCONTRADO', `No existe un rescate con id ${rescateId}.`)
  const denuncia = await denuncias.buscar(rescate.denuncia_id)
  const equipo = EQUIPOS.find((e) => e.id === rescate.equipo_id) ?? null
  return {
    detalle: {
      rescate_id: rescate.id, denuncia_id: rescate.denuncia_id, estado: denuncia?.estado ?? null,
      estado_rescate: rescate.estado, equipo, lugar: rescate.lugar, animal_id: rescate.animal_id ?? null,
      intervenciones: await intervenciones.listar(rescate.id),
    },
  }
}

const esFechaValida = (f) =>
  typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f

// PATCH /rescates/:id/estado. Dos usos:
//   { estado: 'en_terreno' }                                                -> iniciar (asignada -> en_terreno)
//   { estado: 'en_terreno', fechaIntervencion, resultado, observaciones }   -> guardar una intervención
// Devuelve { resultado } o { error }.
export async function actualizarEstadoRescate(rescateId, datos, { rescates, denuncias, intervenciones }) {
  if (!Number.isInteger(rescateId)) return error(404, 'RESCATE_NO_ENCONTRADO', 'El rescate no existe.')
  const rescate = await rescates.buscar(rescateId)
  if (!rescate) return error(404, 'RESCATE_NO_ENCONTRADO', `No existe un rescate con id ${rescateId}.`)

  const { estado, fechaIntervencion, resultado, observaciones } = datos || {}
  if (estado !== 'en_terreno') return error(422, 'DATO_INVALIDO', "El campo 'estado' debe ser 'en_terreno'.")

  const denuncia = await denuncias.buscar(rescate.denuncia_id)
  if (!denuncia) return error(404, 'DENUNCIA_NO_ENCONTRADA', `No existe una denuncia con id ${rescate.denuncia_id}.`)

  const registraIntervencion = fechaIntervencion !== undefined || resultado !== undefined || observaciones !== undefined

  if (!registraIntervencion) { // Iniciar la intervención
    if (denuncia.estado !== 'asignada') {
      return error(409, 'ESTADO_INVALIDO', `La denuncia está '${denuncia.estado}'. Solo se puede iniciar una denuncia 'asignada'.`)
    }
    const estadoAnterior = rescate.estado // se guarda antes de cambiarlo, por si hay que revertir
    await rescates.cambiarEstado(rescate.id, 'en_camino')
    try {
      await denuncias.cambiarEstado(denuncia.id, 'en_terreno')
    } catch {
      await rescates.cambiarEstado(rescate.id, estadoAnterior) // no dejar el rescate adelantado respecto a la denuncia
      return error(503, 'DENUNCIAS_NO_DISPONIBLE', 'No se pudo actualizar la denuncia. Inténtalo nuevamente.')
    }
    return { resultado: { mensaje: 'La intervención ha comenzado.', rescate_id: rescate.id, estado: 'en_terreno', estado_rescate: 'en_camino' } }
  }

  // Guardar una intervención
  if (denuncia.estado !== 'en_terreno') return error(409, 'ESTADO_INVALIDO', 'Primero debes iniciar la intervención.')
  if (!fechaIntervencion || !resultado) return error(422, 'DATO_INVALIDO', 'Debes completar la fecha y el resultado de la intervención.')
  if (!esFechaValida(fechaIntervencion)) return error(422, 'DATO_INVALIDO', 'La fecha de intervención no es válida (formato AAAA-MM-DD).')
  if (!RESULTADOS_INTERVENCION.includes(resultado)) return error(422, 'DATO_INVALIDO', `El resultado debe ser uno de: ${RESULTADOS_INTERVENCION.join(', ')}.`)
  if (observaciones !== undefined && typeof observaciones !== 'string') return error(422, 'DATO_INVALIDO', 'Las observaciones deben ser texto.')
  if ((observaciones ?? '').trim().length > 1000) return error(422, 'DATO_INVALIDO', 'Las observaciones no pueden superar los 1000 caracteres.')

  const intervencion = await intervenciones.crear({
    rescate_id: rescate.id, denuncia_id: denuncia.id, fecha_intervencion: fechaIntervencion,
    resultado, observaciones: (observaciones ?? '').trim(), registrado_en: new Date().toISOString(),
  })
  return { resultado: { mensaje: 'La intervención se guardó correctamente.', rescate_id: rescate.id, estado: 'en_terreno', estado_rescate: rescate.estado, intervencion } }
}
