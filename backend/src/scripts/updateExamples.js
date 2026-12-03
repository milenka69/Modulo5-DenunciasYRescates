import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { cifrarDatos } from '../security/encryption.js'
import { descifrarDatos } from '../security/encryption.js'
dotenv.config()
await mongoose.connect(process.env.MONGODB_URI)
try {
  const casos = [
    { anterior: 'DEMO Caso identificado cerrado', titulo: 'Perro encontrado sin tutor en avenida Argentina', ubicacion: 'Avenida Argentina 1840, acceso norte del edificio', descripcion: 'Perro de tamaño mediano encontrado junto al acceso del edificio. Fue atendido y trasladado para revisión veterinaria.' },
    { anterior: 'DEMO Caso anónimo sin ubicar', titulo: 'Perro sin resguardo en calle Sucre', ubicacion: 'Calle Sucre 742, esquina con pasaje de acceso', descripcion: 'Se observó un perro buscando refugio junto a la esquina. Al llegar el equipo no pudo localizarlo.' },
    { anterior: 'DEMO Caso anónimo en terreno', titulo: 'Perro que requiere atención en pasaje Los Pinos', ubicacion: 'Pasaje Los Pinos 216, casa 4, frente al portón', descripcion: 'Perro con dificultad para desplazarse cerca del portón de acceso. El equipo está realizando la intervención.' },
  ]
  for (const caso of casos) {
    const collection = mongoose.connection.collection('denuncias')
    const d = await collection.findOne({ titulo: { $in: [caso.anterior, caso.titulo] } })
    if (!d) continue
    const statusHistory = (d.statusHistory || []).map(h => ({ ...h, ...(/fictic|demo|prueba/i.test(h.motivo || '') ? { motivo: 'Se confirmó la atención veterinaria y el seguimiento del caso.' } : {}) }))
    const datosPersonales = d.datosPersonales && cifrarDatos({ ...descifrarDatos(d.datosPersonales), correo: 'contacto@example.test' })
    await collection.updateOne({ _id: d._id }, { $set: { titulo: caso.titulo, ubicacion: caso.ubicacion, sector: caso.ubicacion, descripcion: caso.descripcion, statusHistory, ...(datosPersonales ? { datosPersonales } : {}) } })
    await mongoose.connection.collection('rescates').updateMany({ denuncia_id: d.id }, { $set: { lugar: caso.ubicacion } })
  }
  console.log('Ubicaciones y textos visibles actualizados.')
} finally { await mongoose.disconnect() }
