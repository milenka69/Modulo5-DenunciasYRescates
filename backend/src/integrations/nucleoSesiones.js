import { nucleoUrl } from '../config.js'

export async function nucleus(method,token,body) {
  const response = await fetch(nucleoUrl + '/api/nucleo/sesiones' + (method === 'GET' ? '/actual' : ''), {
    method, headers: { 'Content-Type':'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000), redirect:'error'
  })
  return { response, data: await response.json() }
}
