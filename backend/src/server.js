import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { app } from './app.js'
import { port } from './config.js'
import { assertReportOwnerSecret } from './utils/reportOwner.js'
import { prepararDenunciasMongo } from './repositories/denunciasMongo.js'
import { prepararMongo } from './repositories/rescatesMongo.js'

export async function iniciar() {
  if (process.env.MONGODB_URI) {
    assertReportOwnerSecret()
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
    await prepararDenunciasMongo()
    await prepararMongo()
    console.log('MongoDB conectado')
  } else if (!process.env.REPORT_OWNER_SECRET && process.env.NODE_ENV !== 'production') {
    process.env.REPORT_OWNER_SECRET = randomBytes(32).toString('hex')
  }
  assertReportOwnerSecret()
  app.listen(port, () => console.log(`API del módulo 5 en http://localhost:${port}`))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) iniciar().catch((err) => {
  console.error('No se pudo iniciar la API. Revisa MONGODB_URI, REPORT_OWNER_SECRET y la disponibilidad de MongoDB.', err.message);
  process.exitCode = 1
})
