import { Router } from 'express'
import { createReportsController } from '../controllers/denuncias.js'

export function createReportsRouter({ repos, proteger, origen }) {
  const router = Router()
  const controller = createReportsController(repos)
  const acceso = proteger('vecino', 'comunitario', 'funcionario')
  router.get('/', acceso, controller.listarDenuncias)

  router.get('/:id/foto', acceso, controller.obtenerFoto)

  router.get('/:id', acceso, controller.obtenerDetalle)

  router.post('/', origen, proteger('vecino', 'comunitario'), controller.registrarDenuncia)

  router.patch('/:id/estado', origen, proteger('funcionario'), controller.cambiarEstadoDenuncia)

  router.patch('/:id/animal', origen, proteger('funcionario'), controller.vincularAnimal)
  return router
}
