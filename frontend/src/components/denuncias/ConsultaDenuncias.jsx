import { useEffect, useState } from 'react'
import { fetchReports } from '../../services/reports.js'
import './ConsultaDenuncias.css'
import DetalleDenuncia from './DetalleDenuncia.jsx'

const pageSize = 20
const caseTypes = [
  { value: 'all', label: 'Todas las denuncias' },
  { value: 'mine', label: 'Mis denuncias' },
]
const statuses = [
  'Ingresada',
  'En evaluación',
  'Asignada',
  'En terreno',
  'Resuelta',
  'Cerrada',
  'Sin ubicar',
  'Descartada',
]

const rescueStatuses = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_camino', label: 'En camino' },
  { value: 'rescatado', label: 'Rescatado' },
  { value: 'derivado', label: 'Derivado' },
  { value: 'fallido', label: 'Fallido' },
]

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date)
}

export default function ConsultaDenuncias({ usuario, refreshKey = 0 }) {
  const esFuncionario = usuario.perfil === 'funcionario'
  const [activeType, setActiveType] = useState(esFuncionario ? 'queue' : 'all')
  const [filters, setFilters] = useState({
    q: '',
    status: '',
    rescueStatus: '',
    date: '',
    sector: '',
    responsible: '', tipo: '',
  })
  const [appliedFilters, setAppliedFilters] = useState({})
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ items: [], total: 0, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    // eslint-disable-next-line react/set-state-in-effect -- Sincroniza la carga de una consulta externa.
    setLoading(true)
    setError('')

    fetchReports({
      ...appliedFilters,
      scope: activeType === 'all' ? '' : activeType,
      page,
      limit: pageSize,
    }, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult(data) })
      .catch((failure) => {
        if (controller.signal.aborted) return
        setResult({ items: [], total: 0, pages: 0 })
        setError(failure instanceof Error ? failure.message : 'No se pudieron consultar los casos.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [activeType, appliedFilters, page, retry, refreshKey])

  function updateFilter(event) {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function submitFilters(event) {
    event.preventDefault()
    setPage(1)
    setAppliedFilters({ ...filters })
  }

  function clearFilters() {
    setFilters({ tipo: '', q: '', status: '', rescueStatus: '', date: '', sector: '', responsible: '' })
    setAppliedFilters({})
    setPage(1)
  }

  function selectType(type) {
    setActiveType(type)
    setPage(1)
  }

  return (
    <section className="consulta-denuncias" aria-labelledby="consulta-title">
      <div className="consulta-heading">
        <div>
          <p className="consulta-eyebrow">{esFuncionario ? 'GESTIÓN' : 'SEGUIMIENTO PERSONAL'}</p>
          <h2 id="consulta-title">{esFuncionario ? 'Casos registrados' : 'Denuncias de la comunidad'}</h2>
        </div>
        <span className="consulta-total" aria-live="polite">
          {loading ? 'Consultando…' : `${result.total} ${result.total === 1 ? 'resultado' : 'resultados'}`}
        </span>
      </div>

      <p className="consulta-intro">
        {esFuncionario
          ? 'Consulta los casos disponibles para el perfil funcionario.'
          : 'La sesión del núcleo se usa para mostrar solo los casos asociados a tu cuenta.'}
      </p>

      <div className="consulta-tabs" role="tablist" aria-label="Tipo de caso">
        {(esFuncionario ? [{ value: 'queue', label: 'Evaluar y asignar' }, { value: 'assigned', label: 'Casos de mi equipo' }] : caseTypes).map(({ value, label }) => (
          <button
            key={value}
            id={`tab-${value.toLowerCase()}`}
            className={activeType === value ? 'is-active' : ''}
            type="button"
            role="tab"
            aria-selected={activeType === value}
            aria-controls="panel-casos"
            onClick={() => selectType(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div id="panel-casos" role="tabpanel" aria-labelledby={`tab-${activeType}`}>
        <form className="consulta-filters" onSubmit={submitFilters}>
          <label className="consulta-wide">
            <span>Buscar por ID o palabra clave</span>
            <input
              name="q"
              type="search"
              value={filters.q}
              onChange={updateFilter}
              placeholder="DEN-2026-0001 o palabra clave"
            />
          </label>
          <label><span>Tipo de denuncia</span><select name="tipo" value={filters.tipo || ""} onChange={updateFilter}><option value="">Todos</option><option value="maltrato">Maltrato</option><option value="abandono">Abandono</option></select></label>
          <label>
            <span>Estado denuncia</span>
            <select name="status" value={filters.status} onChange={updateFilter}>
              <option value="">Todos</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label>
            <span>Estado rescate</span>
            <select name="rescueStatus" value={filters.rescueStatus} onChange={updateFilter}>
              <option value="">Todos</option>
              {rescueStatuses.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            <span>Fecha</span>
            <input name="date" type="date" value={filters.date} onChange={updateFilter} />
          </label>
          <label>
            <span>Sector</span>
            <input name="sector" type="search" value={filters.sector} onChange={updateFilter} />
          </label>
          <div className="consulta-footer">
          {esFuncionario && (
            <label>
              <span>Responsable</span>
              <input name="responsible" type="search" value={filters.responsible} onChange={updateFilter} />
            </label>
          )}
          <div className="consulta-filter-actions">
            <button type="submit">Buscar</button>
            <button className="consulta-clear" type="button" onClick={clearFilters}>Limpiar</button>
          </div>
          </div>
        </form>

        {error ? (
          <div className="consulta-message consulta-error" role="alert">
            <h3>No se pudieron consultar los casos</h3>
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Reintentar</button>
          </div>
        ) : loading ? (
          <p className="consulta-message" role="status">Cargando denuncias…</p>
        ) : result.items.length > 0 ? (
          <div className="consulta-list">
            {result.items.map((report) => (
              <article className="consulta-card" key={report.id}>
                <div className="consulta-card-heading">
                  <div>
                    <span className="consulta-case-id">{report.id}</span>
                    <h3>{report.title}</h3>
                  </div>
                  <span className="consulta-status">{report.status}</span>
                </div>
                <div className="consulta-meta">
                  <span>{report.animal}</span>
                  <span>{formatDate(report.date)}</span>
                  <span>Sector: {report.sector}</span>
                </div>
                <p className="consulta-description">{report.description}</p>
                <DetalleDenuncia key={refreshKey} report={report} usuario={usuario} onUpdated={() => setRetry(v => v + 1)} />
              </article>
            ))}
          </div>
        ) : (
          <div className="consulta-message">
            <h3>No hay denuncias para mostrar</h3>
            <p>{esFuncionario
              ? 'No existen casos que coincidan con los filtros seleccionados.'
              : 'No encontramos denuncias que coincidan con los filtros.'}</p>
          </div>
        )}

        {!loading && !error && result.pages > 1 && (
          <nav className="consulta-pagination" aria-label="Paginación de denuncias">
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>
              Anterior
            </button>
            <span>Página {page} de {result.pages}</span>
            <button type="button" disabled={page === result.pages} onClick={() => setPage((current) => current + 1)}>
              Siguiente
            </button>
          </nav>
        )}
      </div>
    </section>
  )
}
