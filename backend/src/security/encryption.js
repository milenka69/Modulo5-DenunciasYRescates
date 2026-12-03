import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { assertReportOwnerSecret } from '../utils/reportOwner.js'

function claveDatos() {
  return createHash('sha256').update('m5-datos-personales:' + assertReportOwnerSecret()).digest()
}
export function cifrarDatos(datos) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', claveDatos(), iv)
  const contenido = Buffer.concat([cipher.update(JSON.stringify(datos), 'utf8'), cipher.final()])
  return { version: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), contenido: contenido.toString('base64') }
}
export function descifrarDatos(datos) {
  const decipher = createDecipheriv('aes-256-gcm', claveDatos(), Buffer.from(datos.iv, 'base64'))
  decipher.setAuthTag(Buffer.from(datos.tag, 'base64'))
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(datos.contenido, 'base64')), decipher.final()]).toString('utf8'))
}
