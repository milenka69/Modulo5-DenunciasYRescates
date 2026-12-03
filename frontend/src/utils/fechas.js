export function fechaHora(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
}
export function ordenCronologico(a, b) {
  return new Date(a.registrado_en || a.fecha_asignacion || a.changedAt) - new Date(b.registrado_en || b.fecha_asignacion || b.changedAt) || (a.id || 0) - (b.id || 0)
}
