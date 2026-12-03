
## Rutas

| Método | Ruta | Acceso y propósito |
| --- | --- | --- |
| GET | /api/denuncias | Ciudadanos: listado sin identidad ajena. Funcionarios: pendientes de gestion y casos de su equipo |
| POST | /api/denuncias | Vecino/comunitario. Registro |
| GET | /api/denuncias/{id} | Detalle e historial de intentos e intervenciones |
| GET | /api/denuncias/{id}/foto | Fotografía del caso con sesión |
| PATCH | /api/denuncias/{id}/estado | Funcionario. Evaluar, descartar, cerrar y reabrir |
| PATCH | /api/denuncias/{id}/animal | Funcionario con acceso al caso. Vincular/corregir animal incluso con el caso cerrado |
| GET | /api/registro/animales/{animalId} | Consulta al núcleo con el token del usuario |
| GET | /api/equipos | Funcionario. Filtro disponible=true o false |
| POST | /api/denuncias/{id}/rescates | Funcionario. Asignar equipo disponible |
| GET | /api/rescates | Funcionario. Rescates para gestión |
| GET | /api/rescates/{id}/estado | Funcionario. Estado e intervenciones |
| PATCH | /api/rescates/{id}/estado | Funcionario del equipo asignado. Cambios de estado y resultado |

El id de denuncia puede ser numérico o DEN-AAAA-NNNN en las rutas del módulo de denuncias. La asignación de rescates utiliza el ID numérico que el listado devuelve en internalId. Los identificadores del núcleo son cadenas como SIM-000001.

## Registro

```json
{
  "titulo": "Animal en riesgo",
  "tipo": "maltrato",
  "tipoAnimal": "Perro",
  "descripcion": "Descripción de los hechos",
  "ubicacion": "Antofagasta, calle y referencia",
  "fecha_hecho": "2026-12-01",
  "anonima": false,
  "correo": "persona@example.test",
  "animal_id": null
}
```

Tipo admite maltrato o abandono. tipoAnimal admite Perro, Gato u Otro. El nombre procede del núcleo. Correo es obligatorio para denuncias identificadas. En anónimas se ignoran nombre y correo y se conserva una referencia HMAC al autor. El backend cifra nombre y correo de denuncias identificadas con AES-256-GCM. Solo el autor y funcionarios reciben esos datos en el detalle. Otros ciudadanos reciben exclusivamente la proyección pública.

Ubicación es texto de hasta 500 caracteres, título hasta 160 y descripción hasta 5000. Fecha del hecho debe ser una fecha real y no futura según America/Santiago. La fecha de registro se genera en el servidor.

Cuando animal_id es null se genera tmpId como TMP-000001 usando el número interno de la denuncia. El funcionario puede vincularlo despues sin alterar el historial temporal. No se solicita descripción adicional del animal. El animal se consulta en el núcleo y solo se almacena su identificador, sin copiar su ficha ni los RUT de tutor/responsable.

La fotografía opcional viaja como foto con un atributo base64. Se valida la firma del archivo y un tamaño decodificado máximo de 5 MB. Se aceptan JPEG, PNG, WebP y HEIC/HEIF. El detalle devuelve photoUrl y la descarga requiere sesión. HEIC/HEIF se convierte a JPEG para visualizar la imagen directamente en el detalle.

El registro devuelve 201 con mensaje y denuncia, incluyendo id, caseId, estado, fechaRegistro, tmpId y animal_id.

## Consulta y privacidad

GET /api/denuncias admite q, status (nombre visible), tipo (maltrato/abandono), date, sector, responsible (solo funcionario), scope=mine o scope=others, page y limit. Por defecto consulta todas, con page=1 y limit=20; máximo 100. Devuelve items, total, page, limit y pages. El orden es fecha descendente con ID interno como desempate.

El detalle incluye rescates con todas sus intervenciones, statusHistory y vinculaciones. Las respuestas públicas excluyen ownerRutHash, datos cifrados y RUT del autor. Las acciones del autor en la vinculación se muestran como Autor de la denuncia para conservar el anonimato.

## Estados y equipos

- ingresada pasa a en_evaluacion mediante funcionario.
- en_evaluacion pasa a descartada con justificación o a asignada al asignar un equipo.
- sin_ubicar pasa a asignada mediante un nuevo rescate. El intento fallido conserva su estado final.
- Iniciar el rescate cambia pendiente a en_camino y la denuncia a en_terreno.
- Rescatado mantiene al equipo ocupado y a la denuncia en_terreno.
- Fallido pasa la denuncia a sin_ubicar y libera el equipo.
- Derivado pasa la denuncia a resuelta y libera el equipo. Los destinos son consultorio_veterinario o adopciones.
- resuelta pasa a cerrada con justificación; cualquier funcionario puede cerrar.
- cerrada pasa a en_evaluacion con justificación de reapertura.
- descartada es final.

El cierre queda en statusHistory con fecha, nombre del funcionario, RUT interno para auditoría y motivo. El RUT no se publica. No se puede cambiar un intento derivado o fallido. Fallecido es una observación de resultado y sigue las etapas normales de rescate y derivación.

Equipo Alfa contiene inicialmente al funcionario 17777777-3 y Equipo Beta al 18888888-7. Cualquier funcionario puede evaluar, asignar, descartar, cerrar y reabrir. Únicamente el miembro del equipo puede actualizar su rescate.

PATCH de denuncia usa estado y motivo. PATCH de rescate admite estado en_camino, rescatado, fallido o derivado; para derivado se requiere derivado_a. El formulario de intervenciones conserva compatibilidad con estado=en_terreno, fechaIntervencion, resultado y observaciones. Los resultados son Rescatado, No encontrado, Fallecido, Derivado a veterinario y Derivado a adopciones. Al registrar captura y derivación en una misma intervención puede pasar de en_camino directamente a derivado.

## Errores y verificación

Formato común: error con codigo y mensaje. Estados HTTP usados: 400 para JSON o consulta inválidos, 401 para sesión inválida, 403 para permisos, 404 para recurso inexistente, 409 para conflicto/transición, 413 para cuerpo excesivo, 422 para campos inválidos y 502/503 para respuestas inválidas o indisponibilidad del núcleo.

Las pruebas automatizadas incluyen cifrado, privacidad entre usuarios, validación de fotografía, evaluación, asignación, permisos Alfa/Beta, fallo, reintento con otro equipo, derivación, liberación, cierre auditado y vinculación posterior al cierre. seedDemo.js conserva los ejemplos reales en MongoDB local. La revisión visual en navegador queda pendiente cuando el host de automatización no está disponible.

## Visibilidad y usabilidad

Los ciudadanos ven los detalles, los intentos y el avance, pero la consulta y gestion del registro de animales quedan reservadas a funcionarios. Todo funcionario accede a ingresada, en_evaluacion y sin_ubicar para evaluar/asignar. El resto del seguimiento requiere una asignacion actual o historica a su equipo. Esta comprobacion incluye listado, detalle, imagen y rutas de rescates. El boton Evaluar denuncia solo aparece en ingresada.

El detalle muestra imagen inline y omite el campo Privacidad. Gestionar vinculacion y Asignar equipo abren controles plegados. El formulario de nueva denuncia ocupa la vista principal hasta cerrarlo o enviarlo correctamente. Las horas se presentan en America/Santiago, HH:mm, sin segundos. Los intentos y las intervenciones se ordenan cronologicamente.

El listado permite combinar Estado denuncia (parámetro status, nombre visible) y Estado rescate (rescueStatus: pendiente, en_camino, rescatado, derivado o fallido). Estado rescate corresponde al último intento de la denuncia, por su ID incremental; un intento fallido anterior no hace coincidir una denuncia que ya tiene otro intento activo. Ambos filtros se aplican antes de paginar y respetan los permisos del usuario. Limpiar restablece ambos estados y el resto de filtros.
