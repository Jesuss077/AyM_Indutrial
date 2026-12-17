import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  MonedaPlanilla,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario,
  TemaAuraMenu
} from './tipos';
import {
  guardarBitacoraAuditoriaAlmacenada,
  guardarDescuentosAlmacenados,
  guardarEmpleadosAlmacenados,
  guardarFeriadosAutorizadosAlmacenados,
  guardarMensajesAlmacenados,
  guardarPlantasAlmacenadas,
  guardarRegistrosDiariosAlmacenados,
  guardarUsuarioActivoAlmacenado,
  obtenerBitacoraAuditoriaAlmacenada,
  obtenerDescuentosAlmacenados,
  obtenerEmpleadosAlmacenados,
  obtenerFeriadosAutorizadosAlmacenados,
  obtenerMensajesAlmacenados,
  obtenerMonedaAlmacenada,
  obtenerPlantasAlmacenadas,
  obtenerRegistrosDiariosAlmacenados,
  obtenerUsuarioActivoAlmacenado,
  sincronizarSemillaDemoInicial
} from './servicios/almacenamiento';
import { VistaInicioSesion } from './componentes/VistaInicioSesion';
import { BarraNavegacionSuperior } from './componentes/BarraNavegacionSuperior';
import { TableroPatron } from './componentes/TableroPatron';
import { TableroTrabajador } from './componentes/TableroTrabajador';
import { ModalConfirmarSalida } from './componentes/ModalConfirmarSalida';
import { ProveedorToast } from './componentes/compartidos/ProveedorToast';
import { FondoAuraDinamico } from './componentes/compartidos/FondoAuraDinamico';
import { PantallaCargaInicial } from './componentes/compartidos/ComponentesEstadoUX';
import { AvisoActualizacionYConexionPwa } from './componentes/compartidos/AvisoActualizacionYConexionPwa';
import {
  desplazarCatorcena,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual,
  obtenerFechaHoyIsoLocal
} from './dominio/fechasCatorcena';
import { generarDescansosAutomaticosFaltantes } from './dominio/motorReglasTurnos';
import {
  consultarSaludServidor,
  establecerTokenSesionEnMemoria,
  guardarAuditoriaNube,
  guardarDescuentoNube,
  guardarEmpleadoNube,
  guardarMensajeNube,
  guardarPlantaNube,
  guardarRegistroNube,
  sincronizarTodoNube,
  subirFotoNube
} from './servicios/clienteApi';
import { obtenerDataUrlImagenReporte } from './servicios/almacenamientoMultimedia';

/**
 * Componente raíz de la aplicación de Planilla Catorcenal A&M Industrial.
 * Administra la sesión activa, sincronización en almacenamiento local y enrutamiento por rol.
 */
export default function Aplicacion() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [registrosDiarios, setRegistrosDiarios] = useState<RegistroDiario[]>([]);
  const [mensajes, setMensajes] = useState<ComunicadoAviso[]>([]);
  const [registrosAuditoria, setRegistrosAuditoria] = useState<RegistroAuditoria[]>([]);
  const [descuentos, setDescuentos] = useState<DescuentoPlanilla[]>([]);
  const [fechasFeriadoAutorizadas, setFechasFeriadoAutorizadas] = useState<string[]>([]);
  const [plantas, setPlantas] = useState<PlantaTrabajo[]>([]);
  const [moneda, setMoneda] = useState<MonedaPlanilla>('Q');
  const [usuarioActual, setUsuarioActual] = useState<Empleado | null>(null);
  const [tokenSesionNube, setTokenSesionNube] = useState<string>('');
  const [nubeActiva, setNubeActiva] = useState(false);
  const [datosCargados, setDatosCargados] = useState(false);

  // Fecha local actual para detectar cambio de día y marcar descansos automáticos vencidos
  const [fechaHoyIso, setFechaHoyIso] = useState(() => obtenerFechaHoyIsoLocal());

  // Estado compartido de cajón de navegación lateral (≡) y confirmación de cierre de sesión
  const [estaCajonAbierto, setEstaCajonAbierto] = useState(false);
  const [etiquetaSeccion, setEtiquetaSeccion] = useState('Panel de Control');
  const [temaMenuActivo, setTemaMenuActivo] = useState<TemaAuraMenu>('emerald');
  const [mostrarConfirmacionSalida, setMostrarConfirmacionSalida] = useState(false);

  useEffect(() => {
    let cancelado = false;
    void consultarSaludServidor().then((salud) => {
      if (!cancelado && salud?.baseDatosConectada) {
        setNubeActiva(true);
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    sincronizarSemillaDemoInicial();
    const empleadosCargados = obtenerEmpleadosAlmacenados();
    const registrosCargados = obtenerRegistrosDiariosAlmacenados();
    const mensajesCargados = obtenerMensajesAlmacenados();
    const auditoriaCargada = obtenerBitacoraAuditoriaAlmacenada();
    const descuentosCargados = obtenerDescuentosAlmacenados();
    const feriadosCargados = obtenerFeriadosAutorizadosAlmacenados();
    const plantasCargadas = obtenerPlantasAlmacenadas();
    const monedaCargada = obtenerMonedaAlmacenada();
    const usuarioGuardado = obtenerUsuarioActivoAlmacenado();

    const hoyIso = obtenerFechaHoyIsoLocal();
    const catorcenaActual = obtenerCatorcenaActual();
    const catorcenaAnterior = desplazarCatorcena(catorcenaActual, 'anterior');
    const fechasAEvaluar = [
      ...obtener14DiasDeCatorcena(catorcenaAnterior.fechaInicio),
      ...obtener14DiasDeCatorcena(catorcenaActual.fechaInicio)
    ];
    const { registrosActualizados, agregados } = generarDescansosAutomaticosFaltantes(
      empleadosCargados,
      registrosCargados,
      fechasAEvaluar,
      hoyIso
    );
    if (agregados > 0) {
      guardarRegistrosDiariosAlmacenados(registrosActualizados);
    }

    let sesionActiva = usuarioGuardado;
    if (sesionActiva) {
      const cuentaActualizada = empleadosCargados.find(
        (colaborador) => colaborador.id === sesionActiva!.id
      );
      if (cuentaActualizada) {
        sesionActiva = cuentaActualizada;
        guardarUsuarioActivoAlmacenado(cuentaActualizada);
      } else {
        sesionActiva = null;
        guardarUsuarioActivoAlmacenado(null);
      }
    }

    setFechaHoyIso(hoyIso);
    setEmpleados(empleadosCargados);
    setRegistrosDiarios(agregados > 0 ? registrosActualizados : registrosCargados);
    setMensajes(mensajesCargados);
    setRegistrosAuditoria(auditoriaCargada);
    setDescuentos(descuentosCargados);
    setFechasFeriadoAutorizadas(feriadosCargados);
    setPlantas(plantasCargadas);
    setMoneda(monedaCargada);
    setUsuarioActual(sesionActiva);
    if (sesionActiva) {
      setEtiquetaSeccion(
        sesionActiva.rol === 'patron' ? 'Panel de Control' : 'Inicio'
      );
    }
    setDatosCargados(true);
  }, []);

  // Verifica cruce de medianoche o reactivación de pestaña para actualizar la fecha local actual
  useEffect(() => {
    const verificarCambioDia = () => {
      const hoy = obtenerFechaHoyIsoLocal();
      setFechaHoyIso((previo) => (previo !== hoy ? hoy : previo));
    };

    const idIntervalo = window.setInterval(verificarCambioDia, 30_000);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        verificarCambioDia();
      }
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  // Marca automáticamente como descanso cualquier día vencido sin registro al cambiar fecha o personal
  useEffect(() => {
    if (!datosCargados) return;
    const catorcenaActual = obtenerCatorcenaActual();
    const catorcenaAnterior = desplazarCatorcena(catorcenaActual, 'anterior');
    const fechasAEvaluar = [
      ...obtener14DiasDeCatorcena(catorcenaAnterior.fechaInicio),
      ...obtener14DiasDeCatorcena(catorcenaActual.fechaInicio)
    ];
    const { registrosActualizados, agregados } = generarDescansosAutomaticosFaltantes(
      empleados,
      registrosDiarios,
      fechasAEvaluar,
      fechaHoyIso
    );
    if (agregados > 0) {
      setRegistrosDiarios(registrosActualizados);
      guardarRegistrosDiariosAlmacenados(registrosActualizados);
    }
  }, [datosCargados, empleados, registrosDiarios, fechaHoyIso]);

  const alIniciarSesion = useCallback((usuario: Empleado, token?: string) => {
    setUsuarioActual(usuario);
    guardarUsuarioActivoAlmacenado(usuario);
    setEstaCajonAbierto(false);
    setMostrarConfirmacionSalida(false);
    setTemaMenuActivo('emerald');
    setEtiquetaSeccion(
      usuario.rol === 'patron' ? 'Panel de Control' : 'Inicio'
    );

    if (token) {
      establecerTokenSesionEnMemoria(token);
      setTokenSesionNube(token);
      void sincronizarTodoNube(token).then((carga) => {
        if (!carga?.ok) return;
        if (carga.plantas) {
          setPlantas(carga.plantas);
          guardarPlantasAlmacenadas(carga.plantas);
        }
        if (carga.empleados) {
          setEmpleados(carga.empleados);
          guardarEmpleadosAlmacenados(carga.empleados);
        }
        if (carga.registrosDiarios) {
          setRegistrosDiarios(carga.registrosDiarios);
          guardarRegistrosDiariosAlmacenados(carga.registrosDiarios);
        }
        if (carga.descuentos) {
          setDescuentos(carga.descuentos);
          guardarDescuentosAlmacenados(carga.descuentos);
        }
        if (carga.mensajes) {
          setMensajes(carga.mensajes);
          guardarMensajesAlmacenados(carga.mensajes);
        }
        if (carga.fechasFeriadoAutorizadas) {
          setFechasFeriadoAutorizadas(carga.fechasFeriadoAutorizadas);
          guardarFeriadosAutorizadosAlmacenados(carga.fechasFeriadoAutorizadas);
        }
        if (carga.registrosAuditoria) {
          setRegistrosAuditoria(carga.registrosAuditoria);
          guardarBitacoraAuditoriaAlmacenada(carga.registrosAuditoria);
        }
      });
    }
  }, []);

  const alConfirmarSalida = useCallback(() => {
    setMostrarConfirmacionSalida(false);
    setEstaCajonAbierto(false);
    establecerTokenSesionEnMemoria('');
    setTokenSesionNube('');
    setUsuarioActual(null);
    guardarUsuarioActivoAlmacenado(null);
    window.history.replaceState(null, '');
  }, []);

  const alSolicitarSalida = useCallback(() => {
    setMostrarConfirmacionSalida(true);
  }, []);

  const alActualizarEmpleados = useCallback(
    (nuevosEmpleados: Empleado[]) => {
      setEmpleados(nuevosEmpleados);
      guardarEmpleadosAlmacenados(nuevosEmpleados);
      if (tokenSesionNube) {
        const nuevosIds = new Map(empleados.map((e) => [e.id, JSON.stringify(e)]));
        for (const emp of nuevosEmpleados) {
          if (nuevosIds.get(emp.id) !== JSON.stringify(emp)) {
            void guardarEmpleadoNube(tokenSesionNube, emp);
          }
        }
      }
      if (usuarioActual) {
        const perfilPropioActualizado = nuevosEmpleados.find(
          (colaborador) => colaborador.id === usuarioActual.id
        );
        if (perfilPropioActualizado) {
          setUsuarioActual(perfilPropioActualizado);
          guardarUsuarioActivoAlmacenado(perfilPropioActualizado);
        }
      }
    },
    [empleados, tokenSesionNube, usuarioActual]
  );

  const alActualizarRegistros = useCallback(
    (nuevosRegistros: RegistroDiario[]) => {
      setRegistrosDiarios(nuevosRegistros);
      guardarRegistrosDiariosAlmacenados(nuevosRegistros);
      if (tokenSesionNube) {
        const previos = new Map(registrosDiarios.map((r) => [r.id, r.actualizadoEn]));
        for (const reg of nuevosRegistros) {
          if (previos.get(reg.id) !== reg.actualizadoEn) {
            void guardarRegistroNube(tokenSesionNube, reg);
          }
        }
      }
    },
    [registrosDiarios, tokenSesionNube]
  );

  const alActualizarMensajes = useCallback(
    (nuevosMensajes: ComunicadoAviso[]) => {
      setMensajes(nuevosMensajes);
      guardarMensajesAlmacenados(nuevosMensajes);
      if (tokenSesionNube && nuevosMensajes[0]) {
        void guardarMensajeNube(tokenSesionNube, nuevosMensajes[0]);
      }
    },
    [tokenSesionNube]
  );

  const alActualizarAuditoria = useCallback(
    (nuevaAuditoria: RegistroAuditoria[]) => {
      setRegistrosAuditoria(nuevaAuditoria);
      guardarBitacoraAuditoriaAlmacenada(nuevaAuditoria);
      if (tokenSesionNube && nuevaAuditoria[0]) {
        void guardarAuditoriaNube(tokenSesionNube, nuevaAuditoria[0]);
      }
    },
    [tokenSesionNube]
  );

  const alActualizarDescuentos = useCallback(
    (nuevosDescuentos: DescuentoPlanilla[]) => {
      setDescuentos(nuevosDescuentos);
      guardarDescuentosAlmacenados(nuevosDescuentos);
      if (tokenSesionNube) {
        const previos = new Set(descuentos.map((d) => d.id));
        for (const desc of nuevosDescuentos) {
          if (!previos.has(desc.id)) {
            void guardarDescuentoNube(tokenSesionNube, desc);
          }
        }
      }
    },
    [descuentos, tokenSesionNube]
  );

  const alActualizarFeriadosAutorizados = useCallback((fechasIso: string[]) => {
    setFechasFeriadoAutorizadas(fechasIso);
    guardarFeriadosAutorizadosAlmacenados(fechasIso);
  }, []);

  const alActualizarPlantas = useCallback(
    (nuevasPlantas: PlantaTrabajo[]) => {
      setPlantas(nuevasPlantas);
      guardarPlantasAlmacenadas(nuevasPlantas);
      if (tokenSesionNube) {
        const prev = new Set(plantas.map((p) => p.id));
        for (const pl of nuevasPlantas) {
          if (!prev.has(pl.id)) {
            void guardarPlantaNube(tokenSesionNube, pl);
          }
        }
      }
    },
    [plantas, tokenSesionNube]
  );

  const alGuardarRegistroDiario = useCallback(
    (registro: RegistroDiario) => {
      const indiceExistente = registrosDiarios.findIndex(
        (item) =>
          item.idEmpleado === registro.idEmpleado && item.fecha === registro.fecha
      );
      const actualizados =
        indiceExistente >= 0
          ? registrosDiarios.map((item, indice) =>
              indice === indiceExistente ? registro : item
            )
          : [registro, ...registrosDiarios];

      setRegistrosDiarios(actualizados);
      guardarRegistrosDiariosAlmacenados(actualizados);

      if (tokenSesionNube) {
        void guardarRegistroNube(tokenSesionNube, registro).then(async (guardado) => {
          if (!guardado || !registro.imagenes || registro.imagenes.length === 0) return;
          for (const img of registro.imagenes) {
            if (img.urlRespaldo?.startsWith('/api/datos/fotos/')) continue;
            const dataUrl =
              (await obtenerDataUrlImagenReporte(img.id)) ||
              img.urlRespaldo ||
              img.urlMiniatura;
            if (!dataUrl.startsWith('data:image/')) continue;
            await subirFotoNube(tokenSesionNube, {
              idRegistro: registro.id,
              idEmpleado: registro.idEmpleado,
              fecha: registro.fecha,
              idImagen: img.id,
              dataUrl,
              urlMiniatura: img.urlMiniatura,
              nombreArchivo: img.nombreArchivo,
              ancho: img.ancho,
              alto: img.alto
            });
          }
        });
      }
    },
    [registrosDiarios, tokenSesionNube]
  );

  const alActualizarPerfilTrabajador = useCallback(
    (trabajadorActualizado: Empleado) => {
      const actualizados = empleados.map((colaborador) =>
        colaborador.id === trabajadorActualizado.id ? trabajadorActualizado : colaborador
      );
      alActualizarEmpleados(actualizados);
    },
    [empleados, alActualizarEmpleados]
  );

  const alRestablecerContrasenaJefe = useCallback(
    (idJefe: string, nuevaContrasena: string) => {
      const claveLimpia = nuevaContrasena.trim();
      if (!claveLimpia) return;
      const actualizados = empleados.map((colaborador) =>
        colaborador.id === idJefe && colaborador.rol === 'patron'
          ? { ...colaborador, contrasena: claveLimpia }
          : colaborador
      );
      setEmpleados(actualizados);
      guardarEmpleadosAlmacenados(actualizados);
    },
    [empleados]
  );

  const esPatron = usuarioActual?.rol === 'patron';

  return (
    <MotionConfig reducedMotion="user">
      <ProveedorToast>
        {!datosCargados ? (
          <PantallaCargaInicial />
        ) : !usuarioActual ? (
          <VistaInicioSesion
            empleados={empleados}
            nubeActiva={nubeActiva}
            alIniciarSesion={alIniciarSesion}
            alRestablecerContrasenaJefe={alRestablecerContrasenaJefe}
          />
        ) : (
          <div
            data-tema-menu={temaMenuActivo}
            className="fixed inset-0 h-full w-full overflow-hidden text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white"
          >
            <FondoAuraDinamico tema={temaMenuActivo} />

            <div className="relative z-10 flex flex-col flex-1 min-h-0">
              <BarraNavegacionSuperior
                usuarioActual={usuarioActual}
                mostrarBotonMenu={true}
                estaCajonAbierto={estaCajonAbierto}
                alAlternarCajon={() => setEstaCajonAbierto((previo) => !previo)}
                etiquetaSeccion={etiquetaSeccion}
              />

              <main className="flex-1 min-h-0 flex flex-col w-full overflow-hidden">
                {esPatron ? (
                  <TableroPatron
                    patronActual={usuarioActual}
                    empleados={empleados}
                    registrosDiarios={registrosDiarios}
                    mensajes={mensajes}
                    registrosAuditoria={registrosAuditoria}
                    descuentos={descuentos}
                    fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                    plantas={plantas}
                    moneda={moneda}
                    alActualizarEmpleados={alActualizarEmpleados}
                    alActualizarRegistros={alActualizarRegistros}
                    alActualizarMensajes={alActualizarMensajes}
                    alActualizarAuditoria={alActualizarAuditoria}
                    alActualizarDescuentos={alActualizarDescuentos}
                    alActualizarFeriadosAutorizados={alActualizarFeriadosAutorizados}
                    alActualizarPlantas={alActualizarPlantas}
                    estaCajonAbierto={estaCajonAbierto}
                    alCerrarCajon={() => setEstaCajonAbierto(false)}
                    alCambiarEtiquetaSeccion={setEtiquetaSeccion}
                    alCambiarTemaMenu={setTemaMenuActivo}
                    alSolicitarSalida={alSolicitarSalida}
                  />
                ) : (
                  <TableroTrabajador
                    trabajadorActual={usuarioActual}
                    todosLosEmpleados={empleados}
                    registrosDiarios={registrosDiarios}
                    mensajes={mensajes}
                    descuentos={descuentos}
                    registrosAuditoria={registrosAuditoria}
                    fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                    plantas={plantas}
                    moneda={moneda}
                    alActualizarPerfilTrabajador={alActualizarPerfilTrabajador}
                    alGuardarRegistroDiario={alGuardarRegistroDiario}
                    alActualizarRegistros={alActualizarRegistros}
                    alActualizarDescuentos={alActualizarDescuentos}
                    alActualizarMensajes={alActualizarMensajes}
                    alActualizarAuditoria={alActualizarAuditoria}
                    estaCajonAbierto={estaCajonAbierto}
                    alCerrarCajon={() => setEstaCajonAbierto(false)}
                    alCambiarEtiquetaSeccion={setEtiquetaSeccion}
                    alCambiarTemaMenu={setTemaMenuActivo}
                    alSolicitarSalida={alSolicitarSalida}
                  />
                )}
              </main>
            </div>

            <ModalConfirmarSalida
              estaAbierto={mostrarConfirmacionSalida}
              nombreUsuario={usuarioActual.nombre}
              alCancelar={() => setMostrarConfirmacionSalida(false)}
              alConfirmar={alConfirmarSalida}
            />
          </div>
        )}
        <AvisoActualizacionYConexionPwa />
      </ProveedorToast>
    </MotionConfig>
  );
}
