import { useState } from 'react'
import { pedirCaso } from '../../api/http.js'

export default function BuscarAnimal({ onSelect }) {
  const [id, setId] = useState('')
  const [animal, setAnimal] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function buscar() {
    setOcupado(true)
    setError('')
    setAnimal(null)
    onSelect(null)
    try {
      const encontrado = await pedirCaso(`/registro/animales/${encodeURIComponent(id.trim().toUpperCase())}`)
      setAnimal(encontrado)
      onSelect(encontrado.animalId)
    } catch (failure) { setError(failure.message) } finally { setOcupado(false) }
  }
  return <fieldset className="gestion-animal">
    <legend>Registro del animal</legend>
    <label>animalId del núcleo
      <input disabled={ocupado} placeholder="SIM-000001" value={id} maxLength={40} onChange={e => { setId(e.target.value); setAnimal(null); onSelect(null) }} />
    </label>
    <div className="gestion-acciones">
      <button type="button" disabled={ocupado || !id.trim()} onClick={buscar}>{ocupado ? 'Consultando…' : 'Buscar animal'}</button>
      <button type="button" disabled={ocupado} onClick={() => { setId(''); setAnimal(null); setError(''); onSelect(null) }}>Continuar sin registro</button>
    </div>
    {animal && <p role="status">{animal.animalId} · {animal.nombre} · {animal.especie} · {animal.estado}</p>}
    {error && <p className="gestion-error" role="alert">{error}</p>}
    {!animal && <p>Al registrar sin animal vinculado se generará un tmpId, por ejemplo TMP-000001.</p>}
  </fieldset>
}
