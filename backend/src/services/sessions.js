import { production } from '../config.js'
const name = production ? '__Host-m5' : 'm5'
export const sessions = new Map()
export const attempts = new Map()
export const fail = (res, status, codigo, mensaje) => res.status(status).json({ error: { codigo, mensaje } })
export const idOf = req => (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(name + '='))?.slice(name.length + 1)
export function cookie(res, id = '', maxAge) { res.cookie(name, id, { httpOnly: true, secure: production, sameSite: 'strict', path: '/', ...(maxAge !== undefined ? { maxAge } : {}) }) }
setInterval(() => {
  for (const [k,v] of sessions) if (v.expires <= Date.now()) sessions.delete(k)
  for (const [k,v] of attempts) if (v.reset <= Date.now()) attempts.delete(k)
}, 60000).unref()
