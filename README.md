# Módulo 5 — Denuncias y Rescates

Frontend con React y Vite; backend con Node.js y Express. La autenticación utiliza la API externa del núcleo en https://nucleo-tr.onrender.com.

Los usuarios, sus claves y perfiles los administra exclusivamente el núcleo. Este módulo no contiene una base de usuarios ni configura claves de acceso. Para ingresar, usar las cuentas y credenciales proporcionadas por el responsable del núcleo, incluidas sus cuentas de prueba.

## Instalación

Requisitos: Node.js 24 y npm (incluido con Node.js). No se necesita MongoDB para ejecutar el acceso y la página de inicio. Se necesita conexión a Internet para consultar el núcleo.

Clonar o descargar el repositorio y abrir una terminal en su carpeta raíz, donde está este README. Instalar las dependencias de los dos servicios:

```powershell
npm ci --prefix frontend
npm ci --prefix backend
```

## Ejecutar en desarrollo

Abrir dos terminales en la raíz y mantenerlas ejecutándose:

```powershell
# Terminal 1 — backend del módulo, puerto 4000
npm run dev --prefix backend
```

```powershell
# Terminal 2 — frontend, puerto 5173
npm run dev --prefix frontend
```

Abrir http://localhost:5173. La salud del módulo se consulta en http://localhost:4000/api/denuncias/salud; esa ruta no comprueba la disponibilidad del núcleo.

Ingresar con un usuario del núcleo. Los perfiles admitidos son vecino, comunitario y funcionario. Al autenticarse se abre la página de inicio correspondiente al perfil. El menú de usuario permite cerrar sesión.

Vecinos y comunitarios pueden registrar denuncias y consultar sus casos y otros casos de la comunidad. Los rescates aparecen dentro del detalle de cada denuncia. Nombre y correo de una denuncia identificada son visibles para su autor y funcionarios; se excluyen de la consulta de otros ciudadanos. Las denuncias anónimas conservan únicamente una referencia HMAC para reconocer al autor.

Para detener los servicios, presionar Ctrl+C en cada terminal.

## Configuración

Los valores predeterminados permiten ejecutar sin archivos .env. Para cambiarlos, copiar las plantillas solo si todavía no existe una configuración privada:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Sin `MONGODB_URI`, los datos se mantienen solo en memoria durante la ejecución. Para persistir casos, configurar `MONGODB_URI` y reemplazar `REPORT_OWNER_SECRET` por una clave aleatoria privada de al menos 32 caracteres. Mantener la misma clave para que la asociación de propiedad siga funcionando; no usar la clave de ejemplo de `.env.example`.

| Variable | Uso |
| --- | --- |
| NUCLEO_URL | URL base del núcleo externo. Por defecto https://nucleo-tr.onrender.com. |
| FRONTEND_URL | Origen autorizado del frontend. Por defecto http://localhost:5173. |
| PORT | Puerto del backend. Por defecto 4000. |
| VITE_API_URL | Base de la API del módulo. Por defecto /api; Vite redirige al backend en el puerto 4000. |
| MONGODB_URI | Opcional en desarrollo; habilita persistencia de denuncias y rescates. |
| REPORT_OWNER_SECRET | Clave aleatoria privada de al menos 32 caracteres para asociar denuncias con la cuenta del núcleo. En desarrollo sin MongoDB se genera una clave efímera. |
| NODE_ENV | development localmente y production en despliegue. |
| TRUST_PROXY | Mantener 0 localmente. Ver condiciones de despliegue más abajo. |

Nunca subir .env, credenciales ni cadenas privadas de conexión a GitHub. Las variables VITE_ son públicas en el navegador: no colocar secretos en ellas. Reiniciar el servicio después de cambiar su configuración.

## Flujo de autenticación

1. El frontend envía RUT y clave al backend mediante POST /api/auth/sesiones.
2. El backend consulta POST /api/nucleo/sesiones en el núcleo externo. El núcleo comprueba las credenciales y emite el token.
3. El backend conserva ese token y entrega al navegador una cookie de sesión. No guarda la clave.
4. Para validar la sesión, el backend consulta GET /api/nucleo/sesiones/actual con el token del núcleo.
5. DELETE /api/auth/sesiones/actual invalida la sesión del módulo y elimina su cookie.

«Recordar sesión» conserva la cookie hasta la expiración comunicada por el núcleo. Sin marcarlo se usa una cookie de sesión del navegador; algunos navegadores pueden restaurarla al recuperar ventanas.

## Solución de problemas

- Si faltan dependencias, ejecutar los dos comandos npm ci y comprobar node --version.
- Si un puerto está ocupado, detener la otra instancia antes de iniciar.
- Usar localhost:5173: el origen debe coincidir con FRONTEND_URL. 127.0.0.1 representa otro origen.
- Si falla la conexión, comprobar que ambos servicios estén activos, que haya Internet y que la URL del núcleo sea accesible. El servicio externo puede tardar en responder al activarse; reintentar después.
- Si las credenciales se rechazan, verificar la cuenta con el responsable del núcleo. No hay usuarios ni claves alternativos en este módulo.
- Si se configura MONGODB_URI, MongoDB debe estar disponible para iniciar. Dejarla vacía para usar almacenamiento temporal en memoria.
- Los casos guardados en memoria se pierden al reiniciar. Para persistencia, configurar MONGODB_URI y REPORT_OWNER_SECRET.

## Organizacion del proyecto

`backend/src/server.js` inicia el servidor y MongoDB. `backend/src/app.js` compone Express, rutas y repositorios. Las pruebas importan la aplicacion sin iniciar un puerto fijo.

| Carpeta | Contenido |
| --- | --- |
| backend/src/routes/ | Rutas de autenticacion, denuncias y rescates |
| backend/src/controllers/ | Operaciones HTTP de denuncias |
| backend/src/services/ | Reglas de rescates, sesiones, filtros y proyecciones de denuncias |
| backend/src/middleware/ | Validacion de sesion y origen |
| backend/src/models/ | Esquemas MongoDB de denuncias, rescates, intervenciones y contadores |
| backend/src/repositories/ | Acceso a MongoDB y repositorios de memoria para pruebas |
| backend/src/integrations/ | Comunicacion con el nucleo y su registro de animales |
| backend/src/security/ | Cifrado de datos personales |
| backend/src/utils/ | Permisos, propiedad, estados, bloqueos y fotografias |
| backend/src/scripts/ | Preparacion y actualizacion de registros locales |
| backend/test/ | Pruebas del backend integrado |
| frontend/src/pages/ | Pagina de inicio autenticada |
| frontend/src/components/sesion/ | Formulario de acceso |
| frontend/src/components/layout/ | Encabezado, perfil, tema y fondo compartidos |
| frontend/src/components/denuncias/ | Registro, consulta y detalle de denuncias |
| frontend/src/components/rescates/ | Acciones y resultados de rescates |
| frontend/src/components/animales/ | Consulta del registro animal |
| frontend/src/api/http.js | Transporte HTTP compartido y URL de fotografias |
| frontend/src/services/ | Clientes de autenticacion, consulta y resultados |
| frontend/src/utils/ | Validacion de RUT y formato de fechas |
| frontend/src/styles/ | Estilos compartidos de gestion |
| frontend/test/ | Pruebas del frontend |

Los comandos de inicio se ejecutan desde la raiz mediante npm --prefix. La configuracion de VS Code apunta al frontend en localhost:5173.

## Seguridad y despliegue

- Límite de 30 intentos por IP y 10 por RUT en 15 minutos; respuesta 429 con Retry-After al excederlos.
- Mensajes genéricos para credenciales rechazadas, sin revelar si existe una cuenta. El módulo no controla las diferencias de tiempo de respuesta del núcleo externo.
- Token conservado en el servidor; identificador aleatorio de sesión en cookie HttpOnly, SameSite=Strict y, en producción, Secure con prefijo __Host-.
- Comprobación de Origin y encabezado propio en operaciones que modifican la sesión o registran denuncias para proteger contra CSRF. CORS autoriza un único origen.
- El middleware requiereSesion valida el token con el núcleo y comprueba perfiles en el backend. La API de consultas exige sesión y aplica el filtro de propiedad en el backend.
- Producción exige HTTPS para el frontend, el núcleo y las peticiones de autenticación. Las respuestas de autenticación incluyen Cache-Control: no-store y, en producción, HSTS.

### Render: frontend y backend en el mismo servicio

El comando de construcción instala ambos proyectos y compila React. Express sirve únicamente `frontend/dist` junto con `/api`. No se necesita ejecutar Vite en producción. Si falta la compilación, producción no arranca para evitar publicar una API sin interfaz.

En el servicio de Render existente, configurar:

| Ajuste | Valor |
| --- | --- |
| Root Directory | Vacío (raíz del repositorio) |
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/denuncias/salud` |
| NODE_VERSION | `24` |
| NODE_ENV | `production` |
| TRUST_PROXY | `1` (proxy TLS de Render) |
| VITE_API_URL | `/api` |
| NUCLEO_URL | `https://nucleo-tr.onrender.com` |
| MONGODB_URI | Conexión privada a MongoDB accesible desde Render |
| REPORT_OWNER_SECRET | Conservar la clave privada existente; al menos 32 caracteres |

Quitar `FRONTEND_URL=http://localhost:5173` del entorno de Render: se usa automáticamente `RENDER_EXTERNAL_URL`. Si se usa un dominio propio, configurar `FRONTEND_URL` con ese origen HTTPS exacto, sin ruta. No cambiar la clave existente: protege la propiedad de las denuncias y el cifrado de datos guardados.

El archivo `render.yaml` permite configurar un Blueprint. Agregarlo al repositorio no modifica por sí solo un servicio creado manualmente: actualizar sus ajustes en el panel y volver a desplegar. Conservar el servicio actual.

MongoDB y el núcleo siguen siendo servicios externos; MongoDB debe aceptar conexiones desde Render. Los casos y fotografías permanecen en MongoDB. El servidor utiliza el puerto asignado por Render mediante `PORT`.

La carpeta `.vscode` contiene únicamente ajustes opcionales de depuración local para Visual Studio Code. No se compila ni participa en Render. Su configuración compartida no contiene claves.

Las sesiones y contadores están en memoria, con un máximo de 10.000 entradas cada uno. Reiniciar el backend cierra las sesiones y reinicia los límites. Para múltiples instancias se requiere un almacén compartido con expiración y operaciones atómicas. Cerrar sesión en el módulo no revoca otras sesiones ni tokens del núcleo; esa capacidad depende de su API.

## Persistencia de casos

Mongoose conecta con MONGODB_URI. Se guardan denuncias, fotografías de hasta 5 MB, rescates e intervenciones. Las fotografías permanecen en MongoDB y se sirven mediante una ruta autenticada; no dependen del disco temporal de Render. Se aceptan JPEG, PNG, WebP y HEIC/HEIF con comprobación de firma. HEIC/HEIF se convierte a JPEG para mostrarse directamente en el detalle. El núcleo conserva el registro de animales; este módulo guarda su animalId.

Para crear o reutilizar tres casos ficticios persistentes, iniciar ambos servicios y ejecutar desde la raíz:

```powershell
node backend/src/scripts/seedDemo.js
```

Antes de ejecutarlo, proporcionar `NUCLEO_SEED_PASSWORD` mediante el entorno local con la clave autorizada por el responsable del núcleo. No guardar esa clave en el código. El script opera exclusivamente contra localhost:4000 y utiliza cuentas de prueba del núcleo. Conserva y reutiliza los casos existentes. Incluye un caso cerrado con fotografía y animal vinculado, uno sin ubicar y otro en terreno. El servicio del núcleo puede necesitar activarse antes de ejecutar el script.

Los cambios simultáneos de una denuncia se serializan en esta instancia; los índices únicos de MongoDB impiden dos rescates activos para un equipo o denuncia. Las actualizaciones entre colecciones tienen compensación ante errores de escritura. La ejecución en varias instancias o la recuperación después de una caída abrupta entre escrituras requiere transacciones MongoDB o un mecanismo persistente de recuperación adicional.

## Verificación

```powershell
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
npm run lint --prefix frontend
```

Las pruebas automatizadas simulan respuestas HTTP del núcleo de forma aislada. No crean cuentas ni consultan credenciales reales. Para comprobar el acceso completo, iniciar ambos servicios e ingresar con una cuenta proporcionada por el núcleo externo.
