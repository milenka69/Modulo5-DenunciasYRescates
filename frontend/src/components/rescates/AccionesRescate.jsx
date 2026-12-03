import { useState } from 'react'
import { pedirCaso } from '../../api/http.js'

export default function AccionesRescate({ rescate, onUpdated }) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [destino, setDestino] = useState('consultorio_veterinario')

  async function cambiar(estado) {
    setOcupado(true)
    setError('')
    try {
      await pedirCaso(`/rescates/${rescate.id}/estado`, {
        method: 'PATCH',
        body: { estado, ...(estado === 'derivado' ? { derivado_a: destino } : {}) },
      })
      await onUpdated()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setOcupado(false)
    }
  }

  if (!rescate.puedeActualizar || !['pendiente', 'en_camino', 'rescatado'].includes(rescate.estado)) return null

  return (
    <section className="gestion-estado-rescate" aria-label={`Acciones del rescate ${rescate.id}`}>
      {error && <p className="gestion-error" role="alert">{error}</p>}
      <div className="gestion-acciones">
        {rescate.estado === 'pendiente' && (
          <button type="button" disabled={ocupado} onClick={() => cambiar('en_camino')}>Iniciar salida a terreno</button>
        )}
        {rescate.estado === 'en_camino' && <>
          <button type="button" disabled={ocupado} onClick={() => cambiar('fallido')}>Marcar animal sin ubicar</button>
          <button type="button" disabled={ocupado} onClick={() => cambiar('rescatado')}>Registrar animal rescatado</button>
        </>}
      </div>
      {rescate.estado === 'rescatado' && <div className="gestion-form">
        <label>Destino de la derivación
          <select value={destino} onChange={event => setDestino(event.target.value)} disabled={ocupado}>
            <option value="consultorio_veterinario">Consultorio veterinario</option>
            <option value="adopciones">Adopciones</option>
          </select>
        </label>
        <button type="button" disabled={ocupado} onClick={() => cambiar('derivado')}>Confirmar derivación y resolver denuncia</button>
      </div>}
    </section>
  )
}
