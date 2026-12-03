import AccionesRescate from '../rescates/AccionesRescate.jsx'
import { useState } from 'react'
import { pedirCaso, urlFoto } from '../../api/http.js'
import { fechaHora, ordenCronologico } from '../../utils/fechas.js'
import BuscarAnimal from '../animales/BuscarAnimal.jsx'
import '../../styles/gestion.css'

export default function DetalleDenuncia({ report, usuario, onUpdated }) {
  const [detalle, setDetalle] = useState(null)
  const [equipos, setEquipos] = useState([])
  const [animalId, setAnimalId] = useState(null)
  const [gestionAnimal, setGestionAnimal] = useState(false)
  const [gestionEquipo, setGestionEquipo] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const funcionario = usuario.perfil === 'funcionario'
  async function cargar() {
    try {
      setError('')
      setDetalle(await pedirCaso(`/denuncias/${report.id}`))
      if (funcionario) setEquipos((await pedirCaso('/equipos?disponible=true')).data)
    } catch (failure) { setError(failure.message) }
  }
  async function modificar(ruta, body) {
    setOcupado(true)
    setError('')
    setMensaje('')
    try {
      await pedirCaso(ruta, { method: 'PATCH', body })
      await cargar()
      setMensaje('Cambio guardado.')
      onUpdated?.()
    } catch (failure) { setError(failure.message) } finally { setOcupado(false) }
  }
  async function asignar(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setOcupado(true)
    setError('')
    try {
      await pedirCaso(`/denuncias/${detalle.internalId}/rescates`, { method: 'POST', body: { equipo_id: Number(fields.get('equipo')), lugar: detalle.location } })
      await cargar()
      setGestionEquipo(false)
      onUpdated?.()
      setMensaje('Equipo asignado.')
    } catch (failure) { setError(failure.message) } finally { setOcupado(false) }
  }
  function cambiarEstado(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    modificar(`/denuncias/${detalle.internalId}/estado`, { estado: fields.get('estado'), motivo: fields.get('motivo') })
  }
  return (
    <details className="consulta-details" onToggle={event => { if (event.currentTarget.open && !detalle) cargar() }}>
      <summary>Ver detalles, rescates e historial</summary>
      {error && <p role="alert" className="gestion-error">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      {detalle && <div className="gestion-panel">
        <dl>
          <dt>Ubicación</dt><dd>{detalle.location}</dd>
          {detalle.denunciante && <><dt>Denunciante</dt><dd>{detalle.denunciante.nombre}</dd><dt>Correo</dt><dd>{detalle.denunciante.correo}</dd></>}
        </dl>
        {detalle.photoUrl && <img className="denuncia-foto" src={urlFoto(detalle.photoUrl)} alt="Fotografía adjunta a la denuncia" />}
        <h4>Historial de avance</h4>
        <ol>{[...detalle.statusHistory].sort(ordenCronologico).map((h, i) => (
          <li key={i}>{h.status} · <time dateTime={h.changedAt}>{fechaHora(h.changedAt)}</time>{h.actor && ` · ${h.actor}`}{h.motivo && ` · ${h.motivo}`}</li>
        ))}</ol>
        <h4>Intentos de rescate</h4>
        {detalle.rescates.length === 0 && <p>Aún no hay rescates asignados.</p>}
        {[...detalle.rescates].sort(ordenCronologico).map(r => <article key={r.id}>
          <strong>Rescate #{r.id} · {r.equipo} · {r.estado}</strong>
          <p>Asignación · {fechaHora(r.fecha_asignacion)}</p>
          <AccionesRescate rescate={r} onUpdated={async () => { await cargar(); onUpdated?.() }} />
          {r.derivado_a && <p>Derivado a {r.derivado_a}</p>}
          {[...r.intervenciones].sort(ordenCronologico).map(i => (
            <p key={i.id}><time dateTime={i.registrado_en}>{fechaHora(i.registrado_en || i.fecha_intervencion)}</time> · {i.resultado} · {i.observaciones || 'Sin observaciones'}</p>
          ))}
        </article>)}
        {funcionario && detalle.estado === 'ingresada' && (
          <button type="button" disabled={ocupado} onClick={() => modificar(`/denuncias/${detalle.internalId}/estado`, { estado: 'en_evaluacion' })}>Evaluar denuncia</button>
        )}
        {funcionario && ['en_evaluacion', 'resuelta', 'cerrada'].includes(detalle.estado) && (
          <form className="gestion-form" onSubmit={cambiarEstado}>
            <label>Acción<select name="estado" required>
              {detalle.estado === 'en_evaluacion' && <option value="descartada">Descartar denuncia</option>}
              {detalle.estado === 'resuelta' && <option value="cerrada">Cerrar denuncia</option>}
              {detalle.estado === 'cerrada' && <option value="en_evaluacion">Reabrir denuncia</option>}
            </select></label>
            <label>Justificación<textarea name="motivo" maxLength={2000} required /></label>
            <button disabled={ocupado}>Guardar estado</button>
          </form>
        )}
        {funcionario && ['en_evaluacion', 'sin_ubicar'].includes(detalle.estado) && <section>
          {detalle.estado === 'sin_ubicar' && <p>Asigna un equipo disponible para crear un nuevo intento. El equipo asignado podrá iniciar la salida a terreno.</p>}
          <button type="button" aria-expanded={gestionEquipo} onClick={() => setGestionEquipo(!gestionEquipo)}>Asignar equipo de rescate</button>
          {gestionEquipo && <form className="gestion-form" onSubmit={asignar}>
            <label>Equipo disponible<select name="equipo" required defaultValue=""><option value="">Selecciona un equipo</option>{equipos.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
            {!equipos.length && <p>No hay equipos disponibles.</p>}
            <button disabled={ocupado || !equipos.length}>Confirmar asignación</button>
          </form>}
        </section>}
        {funcionario && <section>
          <button type="button" aria-expanded={gestionAnimal} onClick={() => setGestionAnimal(!gestionAnimal)}>Gestionar vinculación</button>
          {gestionAnimal && <div>
            <p>Animal vinculado: {detalle.animal_id || `${detalle.tmpId} · Sin registro`}</p>
            <BuscarAnimal onSelect={setAnimalId} />
            <button type="button" disabled={ocupado || !animalId} onClick={() => modificar(`/denuncias/${detalle.internalId}/animal`, { animal_id: animalId })}>Guardar vinculación</button>
            {detalle.vinculaciones.map((v, i) => <p key={i}>{v.animal_id} · {v.actor} · {fechaHora(v.fecha)}</p>)}
          </div>}
        </section>}
      </div>}
    </details>
  )
}
