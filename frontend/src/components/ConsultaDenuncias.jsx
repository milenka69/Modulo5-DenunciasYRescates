import { useEffect, useState } from 'react'
import { fetchReports } from '../services/reports.js'
import './ConsultaDenuncias.css'

const pageSize = 20
const caseTypes = [
  { value: 'Denuncia', label: 'Denuncias' },
  { value: 'Rescate', label: 'Rescates' },
]
const statuses = [
  'Ingresada',
  'Asignada',
  'En terreno',
  'Resuelta',
  'Cerrada',
  'Sin ubicar',
  'Descartada',
  'Pendiente',
  'En camino',
  'Rescatado',
  'Fallido',
  'Cancelado',
  'Completado',
]

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date)
}

function formatStatusDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export default function ConsultaDenuncias({ usuario, refreshKey = 0 }) {
  const esFuncionario = usuario.perfil === 'funcionario'
  const [activeType, setActiveType] = useState('Denuncia')
  const [filters, setFilters] = useState({
    q: '',
    status: '',
    date: '',
    sector: '',
    responsible: '',
  })
  const [appliedFilters, setAppliedFilters] = useState({})
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ items: [], total: 0, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    fetchReports({
      ...appliedFilters,
      type: activeType,
      page,
      limit: pageSize,
    }, { signal: controller.signal })
      .then(setResult)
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
    setFilters({ q: '', status: '', date: '', sector: '', responsible: '' })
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
          <h2 id="consulta-title">{esFuncionario ? 'Casos registrados' : 'Mis casos'}</h2>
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
        {caseTypes.map(({ value, label }) => (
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

      <div id="panel-casos" role="tabpanel" aria-labelledby={`tab-${activeType.toLowerCase()}`}>
        <form className="consulta-filters" onSubmit={submitFilters}>
          <label className="consulta-wide">
            <span>Buscar por ID o palabra clave</span>
            <input
              name="q"
              type="search"
              value={filters.q}
              onChange={updateFilter}
              placeholder={activeType === 'Denuncia' ? 'DEN-2026-0001 o animal' : 'RES-2026-0001 o animal'}
            />
          </label>
          <label>
            <span>Estado</span>
            <select name="status" value={filters.status} onChange={updateFilter}>
              <option value="">Todos</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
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
        </form>

        {error ? (
          <div className="consulta-message consulta-error" role="alert">
            <h3>No se pudieron consultar los casos</h3>
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Reintentar</button>
          </div>
        ) : loading ? (
          <p className="consulta-message" role="status">Cargando {activeType.toLowerCase()}…</p>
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
                <details className="consulta-details">
                  <summary>Ver detalles e historial</summary>
                  <dl>
                    <div><dt>Ubicación</dt><dd>{report.location}</dd></div>
                    <div><dt>Responsable</dt><dd>{report.responsible || 'Sin asignar'}</dd></div>
                  </dl>
                  {report.statusHistory?.length > 0 && (
                    <ol className="consulta-history">
                      {report.statusHistory.map((entry, index) => (
                        <li key={`${entry.status}-${entry.changedAt}-${index}`}>
                          <strong>{entry.status}</strong>
                          <time dateTime={entry.changedAt}>{formatStatusDate(entry.changedAt)}</time>
                        </li>
                      ))}
                    </ol>
                  )}
                </details>
              </article>
            ))}
          </div>
        ) : (
          <div className="consulta-message">
            <h3>No hay {activeType.toLowerCase()} para mostrar</h3>
            <p>{esFuncionario
              ? 'No existen casos que coincidan con los filtros seleccionados.'
              : 'No encontramos casos asociados a tu sesión que coincidan con los filtros.'}</p>
          </div>
        )}

        {!loading && !error && result.pages > 1 && (
          <nav className="consulta-pagination" aria-label={`Paginación de ${activeType.toLowerCase()}`}>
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
