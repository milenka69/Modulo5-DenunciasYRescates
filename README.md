# Módulo 5 — Denuncias y Rescates

Elementos utilizados:
- React
- Vite
- Node.Js
- Express

Link Despliegue: https://modulo5-denunciasyrescates.onrender.com/
SHA del Commit: ee9ad2def041a9c004c6539b4252a289636bb08d
Link del Video: https://youtu.be/J-1H8uo_zMo 
Link de Presentación: https://canva.link/cnaebiofgllg8wf

## Instalación

Se requiere tener Node.js y npm instalados para poder hacer funcionar el módulo.
instalar de la siguiente forma:

```powershell
winget install OpenJS.NodeJS.LTS
```
comprobar instalación:

```powershell
node -v
npm -v
```

Clonar o descargar zip del repositorio y abrir otra terminal en la carpeta raíz y ejecutar los siguientes para poder descargar las dependencias:

```powershell
npm ci --prefix frontend
npm ci --prefix backend
```

Abrir otro terminal en la raíz y mantenerlas ejecutadas:
```powershell
# Terminal 1 — backend
npm run dev --prefix backend 


# Terminal 2 — frontend
npm run dev --prefix frontend
#Abrir http://localhost:5173
```
Para detener, presionar ctrl + c


## Usuarios de pruebas para el Módulo

|Funcionario|17777777-3|
|Vecino|11111111-1|
|Comunitario|13333333-9|

Los vecinos junto a los comunitarios pueden registrar denuncias y consultar los casos en general, mientras que el funcionario puede ser capaz de evaluar la denuncia, vincular con un animal registrado, asignar equipo, registrar un resultado y consultar casos. En las consultas cada caso posee sus detalles donde se puede visualizar nombre y correo, si es que la denuncia no es anónima, Y solo se muestra a funcionarios y autor.

## Verificación

```powershell
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
npm run lint --prefix frontend
```

Las pruebas automatizadas simulan respuestas HTTP del núcleo de forma aislada. No crean cuentas ni consultan credenciales reales. Para comprobar el acceso completo, iniciar ambos servicios e ingresar con una cuenta proporcionada por el núcleo externo.


## Tabla de historias de usuario

|ID|HISTORIAS|ENCARGADO|ESTADO|
|HU-01|Como vecino o usuario comunitario, quiero registrar una denuncia de maltrato o abandono animal con control de acceso por perfil, para reportar el caso al municipio |makarenajelvez-alt|Funciona|
|HU-03|Como vecino, quiero consultar el estado de mi denuncia con su número, para saber si ya fue atendida|BryanInacap|Funciona|
|HU-05|Como funcionario, quiero asignar un equipo de rescate a una denuncia, para que alguien se haga cargo del caso |kirkinator67Jeff|Funciona|
|HU-06|Como integrante del equipo de rescate, quiero registrar el resultado de mi intervención, para dejar constancia del estado del animal. |milenka69|Funciona|
|HU-08|Como funcionario, quiero vincular el animal rescatado con su registro o tutor, para identificarlo. |SebastianSV69|Funciona|
