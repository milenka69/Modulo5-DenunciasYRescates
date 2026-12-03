import { useState } from 'react'
import ConsultaDenuncias from '../components/denuncias/ConsultaDenuncias.jsx'
import './PaginaInicio.css'
import RegistroDenuncia from '../components/denuncias/RegistroDenuncia.jsx'
import RegistroResultadoRescate from '../components/rescates/RegistroResultadoRescate.jsx'

export default function PaginaInicio({ usuario, error }) {
  const esFuncionario = usuario.perfil === 'funcionario'
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [mostrarResultado, setMostrarResultado] = useState(false)
  const [consultaVersion, setConsultaVersion] = useState(0)
  const manejarDenunciaCreada = () => { setConsultaVersion(version => version + 1); setMostrarFormulario(false) }

  return (
    <main id="inicio" className="pagina-inicio" tabIndex={-1}>
      {!mostrarFormulario && <section className="inicio-bienvenida" aria-labelledby="titulo-inicio">
        <div>
          <p className="inicio-etiqueta">TU ESPACIO DE AYUDA</p>
          <h1 id="titulo-inicio">Hola, {usuario.nombre}</h1>
          <p className="inicio-descripcion">{esFuncionario
            ? 'Un espacio para acompañar cada denuncia y coordinar la ayuda que los animales necesitan.'
            : 'Ayudar comienza contigo. Desde aquí podrás informar situaciones y acompañar tus solicitudes.'}</p>
          <span className="inicio-perfil">{esFuncionario ? 'Funcionario' : usuario.perfil === 'comunitario' ? 'Comunitario' : 'Vecino'}</span>
        </div>

        {!esFuncionario && (
          <div className="inicio-accion">
            <button
              type="button"
              className="inicio-boton"
              onClick={() => setMostrarFormulario(!mostrarFormulario)}
            >
              <span aria-hidden="true">{mostrarFormulario ? '✕' : '＋'}</span>{' '}
              {mostrarFormulario ? 'Cerrar formulario' : 'Registrar denuncia'}
            </button>
          </div>
        )}

        {esFuncionario && (
          <div className="inicio-accion">
            <button
              type="button"
              className="inicio-boton"
              onClick={() => setMostrarResultado(!mostrarResultado)}
            >
              <span aria-hidden="true">{mostrarResultado ? '✕' : '✔'}</span>{' '}
              {mostrarResultado ? 'Cerrar formulario' : 'Registrar resultado de rescate'}
            </button>
          </div>
        )}
      </section>}

      {error && <p className="inicio-error" role="alert">{error}</p>}

      {!esFuncionario && mostrarFormulario && (
        <section className="inicio-formulario" aria-label="Formulario de registro de denuncia">
          <button type="button" className="inicio-boton" onClick={() => setMostrarFormulario(false)}>Cerrar formulario</button>
          <RegistroDenuncia usuario={usuario} onDenunciaCreada={manejarDenunciaCreada} />
        </section>
      )}

      {esFuncionario && mostrarResultado && (
        <section className="inicio-formulario" aria-label="Formulario de resultado del rescate">
          <RegistroResultadoRescate usuario={usuario} onResultSaved={manejarDenunciaCreada} />
        </section>
      )}

      {!mostrarFormulario && <section className="inicio-contenido" aria-labelledby="titulo-actividad">
        <div className="inicio-seccion-titulo">
          <h2 id="titulo-actividad">{esFuncionario ? 'Panel de gestión' : 'Mis solicitudes'}</h2>
          <span>Denuncias y rescates</span>
        </div>
        <ConsultaDenuncias usuario={usuario} refreshKey={consultaVersion} />
      </section>}
    </main>
  )
}