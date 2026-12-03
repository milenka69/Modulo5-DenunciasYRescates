export function validarFoto(foto) {
  if (foto === undefined || foto === null) return null
  if (typeof foto?.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(foto.base64)) throw Object.assign(new Error('La fotografía no es válida.'), { status: 422 })
  const bytes = Buffer.from(foto.base64, 'base64')
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || bytes.toString('base64') !== foto.base64) throw Object.assign(new Error('La fotografía debe pesar como máximo 5 MB.'), { status: 422 })
  let mime
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) mime = 'image/jpeg'
  else if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) mime = 'image/png'
  else if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') mime = 'image/webp'
  else if (bytes.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(bytes.toString('ascii', 8, 12))) mime = 'image/heic'
  else throw Object.assign(new Error('Usa una foto JPEG, PNG, WebP o HEIC/HEIF.'), { status: 422 })
  return { mime, base64: foto.base64 }
}
