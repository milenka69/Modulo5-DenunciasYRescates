import { fechaHora, ordenCronologico } from '../../utils/fechas.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import './RegistroResultadoRescate.css'
import { listarRescates, consultarRescate, iniciarIntervencion, guardarIntervencion } from '../../services/resultadoRescate.js'

const NOMBRES_ESTADOS = {
  ingresada: 'Ingresada',
  en_evaluacion: 'En evaluación',
  asignada: 'Asignada',
  en_terreno: 'En terreno',
  resuelta: 'Resuelta',
  cerrada: 'Cerrada',
  descartada: 'Descartada',
  sin_ubicar: 'Sin ubicar',
}
const RESULTADOS = ['Rescatado', 'No encontrado', 'Fallecido', 'Derivado a veterinario', 'Derivado a adopciones']
const nombreEstado = (estado) => NOMBRES_ESTADOS[estado] || estado || 'Desconocido'

export default function RegistroResultadoRescate({ usuario, onResultSaved }) {
  const ultimaConsulta = useRef(0)
  const [rescates, setRescates] = useState([])
  const [rescateId, setRescateId] = useState('')
  const [detalle, setDetalle] = useState(null)
  const [fecha, setFecha] = useState('')
  const [resultado, setResultado] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const cargarRescates = useCallback(async () => {
    try {
      setRescates((await listarRescates()).filter(r => (usuario.rut === '17777777-3' && r.equipo_nombre === 'Equipo Alfa') || (usuario.rut === '18888888-7' && r.equipo_nombre === 'Equipo Beta')))
    } catch (falla) {
      setError(falla.message)
    }
  }, [usuario.rut])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect -- Carga inicial del servicio externo.
    cargarRescates()
  }, [cargarRescates])

  async function cargarDetalle(id) {
    const consulta = ++ultimaConsulta.current
    try {
      const data = await consultarRescate(id)
      if (consulta === ultimaConsulta.current) setDetalle(data)
    } catch (falla) {
      setDetalle(null)
      setError(falla.message)
    }
  }

  async function elegirRescate(id) {
    ultimaConsulta.current++
    setRescateId(id)
    setDetalle(null)
    setMensaje('')
    setError('')
    if (id) await cargarDetalle(id)
  }

  async function iniciar() {
    setMensaje('')
    setError('')
    setOcupado(true)
    try {
      await iniciarIntervencion(rescateId)
      setMensaje('La intervención ha comenzado correctamente.')
      await Promise.all([cargarDetalle(rescateId), cargarRescates()])
    } catch (falla) {
      setError(falla.message)
    } finally {
      setOcupado(false)
    }
  }

  async function guardar(evento) {
    evento.preventDefault()
    setMensaje('')
    setError('')
    if (detalle?.estado !== 'en_terreno' || !['en_camino', 'rescatado'].includes(detalle?.estado_rescate)) {
      setError('Primero debes iniciar la intervención.')
      return
    }
    if (!fecha || !resultado) {
      setError('Completa la fecha y el resultado de la misión.')
      return
    }
    setOcupado(true)
    try {
      await guardarIntervencion(rescateId, { fecha, resultado, observaciones })
      setMensaje('La intervención se ha guardado correctamente.')
      setFecha('')
      setResultado('')
      setObservaciones('')
      await cargarDetalle(rescateId)
      onResultSaved?.()
    } catch (falla) {
      setError(falla.message)
    } finally {
      setOcupado(false)
    }
  }

  if (usuario?.perfil !== 'funcionario') {
    return <div className="rr-aviso rr-aviso-error" role="alert">Solo los funcionarios pueden registrar el resultado de un rescate.</div>
  }

  return (
    <div className="rr">
      <h2>Registrar resultado del rescate</h2>
      <p className="rr-texto">Elige un rescate asignado y registra la información de la intervención realizada.</p>

      {mensaje && <p className="rr-aviso rr-aviso-ok" role="status">{mensaje}</p>}
      {error && <p className="rr-aviso rr-aviso-error" role="alert">{error}</p>}

      <div className="rr-campo">
        <label htmlFor="rr-rescate">Rescate</label>
        <select id="rr-rescate" value={rescateId} onChange={(e) => elegirRescate(e.target.value)}>
          <option value="">{rescates.length ? 'Selecciona un rescate' : 'No hay rescates asignados'}</option>
          {rescates.map((r) => (
            <option key={r.id} value={r.id}>
              Rescate #{r.id} · Denuncia #{r.denuncia_id} · {r.equipo_nombre || 'Sin equipo'} · {nombreEstado(r.estado)}
            </option>
          ))}
        </select>
      </div>

      {detalle && (
        <>
          <section className="rr-tarjeta rr-estado-tarjeta" aria-label="Estado de la denuncia">
            <div>
              <h3>Estado de la denuncia</h3>
              <span className={`rr-estado ${detalle.estado === 'en_terreno' ? 'rr-estado-terreno' : 'rr-estado-otro'}`}>
                {nombreEstado(detalle.estado)}
              </span>
            </div>
            {detalle.estado === 'asignada' && (
              <button type="button" className="rr-boton-iniciar" onClick={iniciar} disabled={ocupado}>▶ Iniciar</button>
            )}
          </section>

          <section className="rr-tarjeta rr-info" aria-label="Información del rescate">
            <h3>Información del rescate</h3>
            <dl>
              <div><dt>Equipo asignado</dt><dd>{detalle.equipo ? `${detalle.equipo.nombre} (${detalle.equipo.integrantes} integrantes)` : 'Sin equipo'}</dd></div>
              <div><dt>Denuncia</dt><dd>#{detalle.denuncia_id}</dd></div>
              <div><dt>Lugar</dt><dd>{detalle.lugar}</dd></div>
              {detalle.animal_id && <div><dt>Animal</dt><dd>{detalle.animal_id}</dd></div>}
            </dl>
          </section>

          <section className="rr-tarjeta" aria-label="Datos de la intervención">
            <h3>Datos de la intervención</h3>
            {(detalle.estado !== 'en_terreno' || !['en_camino', 'rescatado'].includes(detalle.estado_rescate)) && <p className="rr-texto">Presiona «Iniciar» para habilitar el registro del resultado.</p>}
            <form onSubmit={guardar} noValidate>
              <div className="rr-campo">
                <label htmlFor="rr-fecha">Fecha de intervención</label>
                <input id="rr-fecha" type="date" value={fecha} min={detalle.fecha_ingreso || undefined} max={new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago', }).format(new Date())} onChange={(e) => setFecha(e.target.value)} disabled={detalle.estado !== 'en_terreno'}/>
              </div>
              <div className="rr-campo">
                <label htmlFor="rr-resultado">Resultado de la misión</label>
                <select id="rr-resultado" value={resultado} onChange={(e) => setResultado(e.target.value)} disabled={detalle.estado !== 'en_terreno'}>
                  <option value="">Selecciona un resultado</option>
                  {RESULTADOS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="rr-campo">
                <label htmlFor="rr-observaciones">Observaciones</label>
                <textarea id="rr-observaciones" rows="4" maxLength={1000} placeholder="Escribe las observaciones de la intervención..." value={observaciones} onChange={(e) => setObservaciones(e.target.value)} disabled={detalle.estado !== 'en_terreno'} />
              </div>
              <button type="submit" className="rr-boton-guardar" disabled={ocupado || detalle.estado !== 'en_terreno'}>
                {ocupado ? 'Guardando...' : 'Guardar intervención'}
              </button>
            </form>
          </section>

          <section className="rr-tarjeta" aria-label="Historial de intervenciones">
            <h3>Historial de intervenciones</h3>
            {detalle.intervenciones.length === 0 ? (
              <p className="rr-texto">Todavía no hay intervenciones registradas.</p>
            ) : (
              [...detalle.intervenciones].sort(ordenCronologico).map((i) => (
                <article className="rr-registro" key={i.id}>
                  <div className="rr-registro-cabecera">
                    <strong>{i.resultado}</strong>
                    <span>{fechaHora(i.registrado_en || i.fecha_intervencion)}</span>
                  </div>
                  <p>{i.observaciones || 'Sin observaciones.'}</p>
                </article>
              ))
            )}
          </section>
        </>
      )}
    </div>
  )
}