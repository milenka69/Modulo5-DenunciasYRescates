import { useState } from 'react'
import { pedirCaso } from '../../api/http.js'
import '../../styles/gestion.css'

export default function RegistroDenuncia({ usuario, onDenunciaCreada }) {
  const [anonima, setAnonima] = useState(true)
  const [foto, setFoto] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [version, setVersion] = useState(0)
  async function guardar(event) {
    event.preventDefault()
    if (ocupado) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setError('')
    setMensaje(`Denuncia ${data.denuncia.caseId} registrada.`)
    setOcupado(true)
    try {
      let fotografia
      if (foto) {
        if (foto.size > 5 * 1024 * 1024) throw new Error('La fotografía debe pesar como máximo 5 MB.')
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(',')[1])
          reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'))
          reader.readAsDataURL(foto)
        })
        fotografia = { base64 }
      }
      const data = await pedirCaso('/denuncias', { method: 'POST', body: {
        titulo: fields.get('titulo'), tipoAnimal: fields.get('tipoAnimal'), tipo: fields.get('tipo'),
        ubicacion: fields.get('ubicacion'), descripcion: fields.get('descripcion'), fecha_hecho: fields.get('fecha_hecho'),
        anonima, ...(!anonima ? { correo: fields.get('correo') } : {}), animal_id: null, foto: fotografia,
      } })
      setMensaje(`Denuncia ${data.denuncia.caseId} registrada.${data.denuncia.tmpId ? ` Animal sin registro: ${data.denuncia.tmpId}.` : ''}`)
      form.reset()
      setAnonima(true)
      setFoto(null)
      setVersion(v => v + 1)
      onDenunciaCreada?.(data.denuncia)
    } catch (failure) { setError(failure.message) } finally { setOcupado(false) }
  }
  if (usuario.perfil === 'funcionario') return null
  return <section className="gestion-panel">
    <h2>Registrar denuncia</h2>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert" className="gestion-error">{error}</p>}
    <form onSubmit={guardar} className="gestion-form">
      <label>Título<input name="titulo" required maxLength={160} /></label>
      <label>Tipo de denuncia<select name="tipo" required><option value="maltrato">Maltrato</option><option value="abandono">Abandono</option></select></label>
      <label>Especie<select name="tipoAnimal"><option>Perro</option><option>Gato</option><option>Otro</option></select></label>
      <label>Fecha del hecho<input type="date" name="fecha_hecho" required /></label>
      <label>Dirección o referencia precisa<input name="ubicacion" required maxLength={500} placeholder="Calle, numeración o referencia para ubicar al animal" /></label>
      <label>Descripción de los hechos<textarea name="descripcion" rows={4} required maxLength={5000} /></label>
      <label className="gestion-check"><input type="checkbox" checked={anonima} onChange={e => setAnonima(e.target.checked)} /> Denuncia anónima</label>
      {!anonima && <><p>Nombre del denunciante: {usuario.nombre}</p><label>Correo de contacto<input type="email" name="correo" required maxLength={254} /></label></>}
      <label>Fotografía opcional · máximo 5 MB<input key={`foto-${version}`} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={e => setFoto(e.target.files?.[0] || null)} /></label>
      <button disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar denuncia'}</button>
    </form>
  </section>
}
