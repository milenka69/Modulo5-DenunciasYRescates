import dotenv from 'dotenv'
dotenv.config()
export const port = process.env.PORT || 4000
export const nucleoUrl = (process.env.NUCLEO_URL || 'https://nucleo-tr.onrender.com').replace(/\/$/, '')
export const production = process.env.NODE_ENV === 'production'
export const origin = (process.env.FRONTEND_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/$/, '')
if (production && (!origin.startsWith('https://') || !nucleoUrl.startsWith('https://'))) throw new Error('Produccion requiere HTTPS en FRONTEND_URL y NUCLEO_URL')
