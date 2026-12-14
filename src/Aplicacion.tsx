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
} from './utils/almacenamiento';
import { VistaInicioSesion } from './components/VistaInicioSesion';
import { BarraNavegacionSuperior } from './components/BarraNavegacionSuperior';
import { TableroPatron } from './components/TableroPatron';
import { TableroTrabajador } from './components/TableroTrabajador';
import { ModalConfirmarSalida } from './components/ModalConfirmarSalida';
import { ProveedorToast } from './components/compartidos/ProveedorToast';
import { FondoAuraDinamico } from './components/compartidos/FondoAuraDinamico';
import { PantallaCargaInicial } from './components/compartidos/ComponentesEstadoUX';
import { AvisoActualizacionYConexionPwa } from './components/compartidos/AvisoActualizacionYConexionPwa';
import {
  desplazarCatorcena,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual,
  obtenerFechaHoyIsoLocal
} from './utils/fechasCatorcena';
import { generarDescansosAutomaticosFaltantes } from './utils/motorReglasTurnos';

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
  const [datosCargados, setDatosCargados] = useState(false);

  // Fecha local actual para detectar cambio de día y marcar descansos automáticos vencidos
  const [fechaHoyIso, setFechaHoyIso] = useState(() => obtenerFechaHoyIsoLocal());

  // Estado compartido de cajón de navegación lateral (≡) y confirmación de cierre de sesión
  const [estaCajonAbierto, setEstaCajonAbierto] = useState(false);
  const [etiquetaSeccion, setEtiquetaSeccion] = useState('Panel de Control');
  const [temaMenuActivo, setTemaMenuActivo] = useState<TemaAuraMenu>('emerald');
  const [mostrarConfirmacionSalida, setMostrarConfirmacionSalida] = useState(false);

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

  const alIniciarSesion = useCallback((usuario: Empleado) => {
    setUsuarioActual(usuario);
    guardarUsuarioActivoAlmacenado(usuario);
    setEstaCajonAbierto(false);
    setMostrarConfirmacionSalida(false);
    setTemaMenuActivo('emerald');
    setEtiquetaSeccion(
      usuario.rol === 'patron' ? 'Panel de Control' : 'Inicio'
    );
  }, []);

  const alConfirmarSalida = useCallback(() => {
    setMostrarConfirmacionSalida(false);
    setEstaCajonAbierto(false);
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
    [usuarioActual]
  );

  const alActualizarRegistros = useCallback((nuevosRegistros: RegistroDiario[]) => {
    setRegistrosDiarios(nuevosRegistros);
    guardarRegistrosDiariosAlmacenados(nuevosRegistros);
  }, []);

  const alActualizarMensajes = useCallback((nuevosMensajes: ComunicadoAviso[]) => {
    setMensajes(nuevosMensajes);
    guardarMensajesAlmacenados(nuevosMensajes);
  }, []);

  const alActualizarAuditoria = useCallback(
    (nuevaAuditoria: RegistroAuditoria[]) => {
      setRegistrosAuditoria(nuevaAuditoria);
      guardarBitacoraAuditoriaAlmacenada(nuevaAuditoria);
    },
    []
  );

  const alActualizarDescuentos = useCallback((nuevosDescuentos: DescuentoPlanilla[]) => {
    setDescuentos(nuevosDescuentos);
    guardarDescuentosAlmacenados(nuevosDescuentos);
  }, []);

  const alActualizarFeriadosAutorizados = useCallback((fechasIso: string[]) => {
    setFechasFeriadoAutorizadas(fechasIso);
    guardarFeriadosAutorizadosAlmacenados(fechasIso);
  }, []);

  const alActualizarPlantas = useCallback((nuevasPlantas: PlantaTrabajo[]) => {
    setPlantas(nuevasPlantas);
    guardarPlantasAlmacenadas(nuevasPlantas);
  }, []);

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
    },
    [registrosDiarios]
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
