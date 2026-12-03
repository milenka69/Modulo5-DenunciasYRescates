import convert from 'heic-convert'
import { validarFoto } from './photoValidation.js'

export async function fotoVisible(foto) {
  if (!foto || foto.mime !== 'image/heic') return foto
  try {
    const jpeg = await convert({ buffer: Buffer.from(foto.base64, 'base64'), format: 'JPEG', quality: 0.85 })
    return validarFoto({ base64: Buffer.from(jpeg).toString('base64') })
  } catch {
    throw Object.assign(new Error('No se pudo procesar la fotografía HEIC. Selecciona otra imagen o una copia JPEG.'), { status: 422 })
  }
}
