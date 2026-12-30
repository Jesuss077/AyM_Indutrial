import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  IdSeccionPatron,
  MonedaPlanilla,
  PeriodoCatorcenal,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario,
  TemaAuraMenu,
  TipoAccionAuditoria
} from '../tipos';
import {
  formatearMoneda,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual,
  obtenerCatorcenaPorDefecto,
  obtenerFechaHoyIsoLocal
} from '../dominio/fechasCatorcena';
import {
  calcularEstadisticasPeriodoTrabajador,
  calcularGananciaRegistroDiario,
  calcularTotalDescuentosPeriodoTrabajador
} from '../dominio/calculosPlanilla';
import {
  guardarPagosEfectivoPorPeriodoAlmacenados,
  obtenerPagosEfectivoPorPeriodoAlmacenados
} from '../servicios/almacenamiento';
import { calcularDesgloseTurno } from '../dominio/motorReglasTurnos';
import { obtenerFeriadoGuatemala } from '../dominio/feriadosGuatemala';
import { ELEMENTOS_MENU_PATRON, NavegacionLateral } from './patron/NavegacionLateral';
import {
  ResumenMovimientosHoy,
  ResumenPagoTrabajador,
  VistaPanelPrincipal
} from './patron/VistaPanelPrincipal';
import { VistaTrabajadores } from './patron/VistaTrabajadores';
import { VistaGestionarPersonal } from './patron/VistaGestionarPersonal';
import {
  DatosEdicionJornada,
  VistaDetalleTrabajador
} from './patron/VistaDetalleTrabajador';
import { VistaHistorial } from './patron/VistaHistorial';
import { VistaDescuentos } from './patron/VistaDescuentos';
import { VistaMensajes } from './patron/VistaMensajes';
import { ModalGestionPlantas } from './patron/ModalGestionPlantas';
import { ModalSeguridadJefe } from './patron/ModalSeguridadJefe';
import {
  eliminarConfigSeguridadJefe,
  tieneSeguridadJefeConfigurada
} from '../dominio/seguridadJefe';
import {
  DireccionEscenario,
  EscenarioSincronizado
} from './compartidos/EscenarioSincronizado';
import { TEMA_POR_SECCION_PATRON } from './compartidos/FondoAuraDinamico';
import { usarToast } from './compartidos/ProveedorToast';
import { usarNavegacionRuedaPc } from '../hooks/usarNavegacionRuedaPc';
import { usarDeslizamientoSeccionesMovil } from '../hooks/usarDeslizamientoSeccionesMovil';

interface PropiedadesTableroPatron {
  /** Administrador autenticado */
  patronActual: Empleado;
  /** Nómina completa de colaboradores */
  empleados: Empleado[];
  /** Registros diarios de todo el equipo */
  registrosDiarios: RegistroDiario[];
  /** Comunicados emitidos */
  mensajes: ComunicadoAviso[];
  /** Bitácora histórica de auditoría */
  registrosAuditoria: RegistroAuditoria[];
  /** Descuentos asignados en planilla */
  descuentos: DescuentoPlanilla[];
  /** Fechas ISO autorizadas como feriado por administración */
  fechasFeriadoAutorizadas: string[];
  /** Pagos en efectivo sincronizados desde la nube */
  pagosEfectivoNube?: Record<string, string[]>;
  /** Catálogo de plantas o lugares de trabajo */
  plantas: PlantaTrabajo[];
  /** Moneda configurada */
  moneda: MonedaPlanilla;
  /** Indica si la sesión usa base de datos en la nube */
  nubeActiva?: boolean;
  /** Actualiza el catálogo de colaboradores */
  alActualizarEmpleados: (empleados: Empleado[]) => void;
  /** Actualiza los registros diarios */
  alActualizarRegistros: (registros: RegistroDiario[]) => void;
  /** Actualiza los mensajes */
  alActualizarMensajes: (mensajes: ComunicadoAviso[]) => void;
  /** Actualiza la bitácora de auditoría */
  alActualizarAuditoria: (auditoria: RegistroAuditoria[]) => void;
  /** Actualiza el catálogo de descuentos */
  alActualizarDescuentos: (descuentos: DescuentoPlanilla[]) => void;
  /** Actualiza las fechas autorizadas de feriado */
  alActualizarFeriadosAutorizados: (fechasIso: string[]) => void;
  /** Sincroniza pagos en efectivo de un período en la nube */
  alActualizarPagosEfectivoPeriodo?: (idPeriodo: string, idsEmpleados: string[]) => void;
  /** Actualiza el catálogo de plantas de trabajo */
  alActualizarPlantas: (plantas: PlantaTrabajo[]) => void;
  /** Estado abierto del cajón lateral deslizable */
  estaCajonAbierto: boolean;
  /** Cierra el cajón lateral */
  alCerrarCajon: () => void;
  /** Notifica el título legible de la sección activa */
  alCambiarEtiquetaSeccion: (etiqueta: string) => void;
  /** Notifica el color del tema asociado al menú activo */
  alCambiarTemaMenu?: (tema: TemaAuraMenu) => void;
  /** Solicita abrir el modal de cierre de sesión */
  alSolicitarSalida: () => void;
}

interface EstadoHistorialPatron {
  centinelaPatron?: boolean;
  appPatron?: boolean;
  seccionActiva?: IdSeccionPatron;
  idTrabajador?: string | null;
  modalAbierto?: 'foto' | null;
}

/**
 * Formatea la fecha y hora local actual en DD/MM/YYYY HH:mm para auditoría de movimientos.
 */
function formatearMarcaAuditoria(fecha: Date = new Date()): string {
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${horas}:${minutos}`;
}

/**
 * Orquestador principal del panel administrativo (rol Patrón).
 * Coordina los 6 módulos independientes, barra lateral vertical + cajón deslizable (≡),
 * bitácora de movimientos, avance automático de catorcena e interceptación del botón Atrás móvil.
 */
export const TableroPatron: React.FC<PropiedadesTableroPatron> = ({
  patronActual,
  empleados,
  registrosDiarios,
  mensajes,
  registrosAuditoria,
  descuentos,
  fechasFeriadoAutorizadas,
  pagosEfectivoNube,
  plantas,
  moneda,
  nubeActiva = false,
  alActualizarEmpleados,
  alActualizarRegistros,
  alActualizarMensajes,
  alActualizarAuditoria,
  alActualizarDescuentos,
  alActualizarFeriadosAutorizados,
  alActualizarPagosEfectivoPeriodo,
  alActualizarPlantas,
  estaCajonAbierto,
  alCerrarCajon,
  alCambiarEtiquetaSeccion,
  alCambiarTemaMenu,
  alSolicitarSalida
}) => {
  const { mostrarToast } = usarToast();
  const [seccionActiva, setSeccionActiva] = useState<IdSeccionPatron>('panel');
  const [idTrabajadorSeleccionado, setIdTrabajadorSeleccionado] = useState<string | null>(
    null
  );

  const [periodo, setPeriodo] = useState<PeriodoCatorcenal>(() =>
    obtenerCatorcenaPorDefecto()
  );
  const [esPeriodoManual, setEsPeriodoManual] = useState(false);

  const [pagosEfectivoPorPeriodo, setPagosEfectivoPorPeriodo] = useState<
    Record<string, string[]>
  >(() => pagosEfectivoNube ?? obtenerPagosEfectivoPorPeriodoAlmacenados());

  useEffect(() => {
    if (pagosEfectivoNube) {
      setPagosEfectivoPorPeriodo(pagosEfectivoNube);
    }
  }, [pagosEfectivoNube]);
  const [mostrarModalPlantas, setMostrarModalPlantas] = useState(false);
  const [mostrarModalSeguridadJefe, setMostrarModalSeguridadJefe] = useState(false);
  const [seguridadJefeConfigurada, setSeguridadJefeConfigurada] = useState<boolean>(() =>
    tieneSeguridadJefeConfigurada(patronActual.id)
  );
  const [fotoPreviaPerfil, setFotoPreviaPerfil] = useState<{
    url: string;
    nombre: string;
    puesto: string;
  } | null>(null);

  useEffect(() => {
    setSeguridadJefeConfigurada(tieneSeguridadJefeConfigurada(patronActual.id));
  }, [patronActual.id]);

  const referenciaRaizTablero = useRef<HTMLDivElement | null>(null);
  const referenciaContenedorScroll = useRef<HTMLDivElement | null>(null);

  const soloTrabajadores = useMemo(
    () =>
      empleados.filter(
        (colaborador) =>
          colaborador.rol === 'trabajador' || colaborador.rol === 'administrador'
      ),
    [empleados]
  );

  const trabajadorSeleccionado = useMemo(
    () =>
      soloTrabajadores.find((trabajador) => trabajador.id === idTrabajadorSeleccionado) ||
      null,
    [soloTrabajadores, idTrabajadorSeleccionado]
  );

  const claveEscenario = trabajadorSeleccionado
    ? `trabajador:${trabajadorSeleccionado.id}`
    : seccionActiva;

  const obtenerDireccionEscenario = useCallback(
    (clavePrevia: string, claveSiguiente: string): DireccionEscenario => {
      const previaEsTrabajador = clavePrevia.startsWith('trabajador:');
      const siguienteEsTrabajador = claveSiguiente.startsWith('trabajador:');
      if (!previaEsTrabajador && siguienteEsTrabajador) return 'adelante';
      if (previaEsTrabajador && !siguienteEsTrabajador) return 'atras';

      const ordenSecciones = ELEMENTOS_MENU_PATRON.map((item) => item.id);
      const pestanaPrevia = (
        previaEsTrabajador ? 'trabajadores' : clavePrevia
      ) as IdSeccionPatron;
      const pestanaSiguiente = (
        siguienteEsTrabajador ? 'trabajadores' : claveSiguiente
      ) as IdSeccionPatron;

      const indicePrevio = ordenSecciones.indexOf(pestanaPrevia);
      const indiceSiguiente = ordenSecciones.indexOf(pestanaSiguiente);
      return indiceSiguiente >= indicePrevio ? 'abajo' : 'arriba';
    },
    []
  );

  // Etiqueta limpia y tema cromático sincronizados con el menú activo
  useEffect(() => {
    alCambiarTemaMenu?.(TEMA_POR_SECCION_PATRON[seccionActiva]);
    const metadatoActivo = ELEMENTOS_MENU_PATRON.find((item) => item.id === seccionActiva);
    if (trabajadorSeleccionado) {
      alCambiarEtiquetaSeccion(
        `${metadatoActivo?.etiqueta || 'Trabajadores'} · ${trabajadorSeleccionado.nombre}`
      );
    } else if (metadatoActivo) {
      alCambiarEtiquetaSeccion(metadatoActivo.etiqueta);
    }
  }, [seccionActiva, trabajadorSeleccionado, alCambiarEtiquetaSeccion, alCambiarTemaMenu]);

  // Avance automático al detectar cambio de catorcena
  useEffect(() => {
    const verificarPeriodoAutomatico = () => {
      if (esPeriodoManual) return;
      const masReciente = obtenerCatorcenaActual();
      setPeriodo((previo) => (previo.id !== masReciente.id ? masReciente : previo));
    };

    const idIntervalo = window.setInterval(verificarPeriodoAutomatico, 60_000);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        verificarPeriodoAutomatico();
      }
    };

    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [esPeriodoManual]);

  // Centinela de historial móvil (Android Atrás y gesto Atrás iOS)
  useEffect(() => {
    const estadoActual = (window.history.state || {}) as EstadoHistorialPatron;
    if (!estadoActual.appPatron && !estadoActual.centinelaPatron) {
      window.history.replaceState(
        { centinelaPatron: true } satisfies EstadoHistorialPatron,
        ''
      );
      window.history.pushState(
        {
          appPatron: true,
          seccionActiva: 'panel',
          idTrabajador: null,
          modalAbierto: null
        } satisfies EstadoHistorialPatron,
        ''
      );
    }

    const alRetrocederHistorial = (evento: PopStateEvent) => {
      const estado = (evento.state || {}) as EstadoHistorialPatron;

      if (estado.centinelaPatron || (!estado.appPatron && !estado.centinelaPatron)) {
        window.history.pushState(
          {
            appPatron: true,
            seccionActiva: 'panel',
            idTrabajador: null,
            modalAbierto: null
          } satisfies EstadoHistorialPatron,
          ''
        );
        setSeccionActiva('panel');
        setIdTrabajadorSeleccionado(null);
        setFotoPreviaPerfil(null);
        alCerrarCajon();
        alSolicitarSalida();
        return;
      }

      if (estado.appPatron) {
        setSeccionActiva(estado.seccionActiva || 'panel');
        setIdTrabajadorSeleccionado(estado.idTrabajador || null);
        if (!estado.modalAbierto) {
          setFotoPreviaPerfil(null);
        }
      }
    };

    window.addEventListener('popstate', alRetrocederHistorial);
    return () => {
      window.removeEventListener('popstate', alRetrocederHistorial);
    };
  }, [alCerrarCajon, alSolicitarSalida]);

  const agregarRegistroAuditoria = useCallback(
    (
      accion: TipoAccionAuditoria,
      idEmpleado: string,
      nombreEmpleado: string,
      detalles: string
    ) => {
      const ahora = new Date();
      const entrada: RegistroAuditoria = {
        id: `auditoria-${ahora.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
        accion,
        idEmpleado,
        nombreEmpleado,
        ejecutadoPor: patronActual.nombre,
        marcaTemporalIso: ahora.toISOString(),
        etiquetaFecha: formatearMarcaAuditoria(ahora),
        detalles
      };
      alActualizarAuditoria([entrada, ...registrosAuditoria]);
    },
    [registrosAuditoria, patronActual.nombre, alActualizarAuditoria]
  );

  const navegarASeccion = useCallback((seccion: IdSeccionPatron) => {
    setSeccionActiva(seccion);
    setIdTrabajadorSeleccionado(null);
    setFotoPreviaPerfil(null);

    const siguienteEstado: EstadoHistorialPatron = {
      appPatron: true,
      seccionActiva: seccion,
      idTrabajador: null,
      modalAbierto: null
    };

    const estadoActual = (window.history.state || {}) as EstadoHistorialPatron;
    if (
      seccion === 'panel' &&
      estadoActual.seccionActiva === 'panel' &&
      !estadoActual.idTrabajador
    ) {
      window.history.replaceState(siguienteEstado, '');
    } else {
      window.history.pushState(siguienteEstado, '');
    }
  }, []);

  const ordenSeccionesPatron = useMemo(
    () => ELEMENTOS_MENU_PATRON.map((item) => item.id),
    []
  );

  const esModalSeguridadJefeAbierto =
    patronActual.rol === 'patron' &&
    (!seguridadJefeConfigurada || mostrarModalSeguridadJefe);

  usarNavegacionRuedaPc({
    referenciaContenedor: referenciaRaizTablero,
    ordenSecciones: ordenSeccionesPatron,
    seccionActiva,
    alCambiarSeccion: navegarASeccion,
    deshabilitado:
      estaCajonAbierto ||
      Boolean(trabajadorSeleccionado) ||
      mostrarModalPlantas ||
      esModalSeguridadJefeAbierto ||
      Boolean(fotoPreviaPerfil)
  });

  usarDeslizamientoSeccionesMovil({
    referenciaContenedor: referenciaRaizTablero,
    ordenSecciones: ordenSeccionesPatron,
    seccionActiva,
    alCambiarSeccion: navegarASeccion,
    deshabilitado:
      estaCajonAbierto ||
      Boolean(trabajadorSeleccionado) ||
      mostrarModalPlantas ||
      esModalSeguridadJefeAbierto ||
      Boolean(fotoPreviaPerfil)
  });

  const navegarATrabajador = useCallback((idTrabajador: string) => {
    setSeccionActiva('trabajadores');
    setIdTrabajadorSeleccionado(idTrabajador);
    window.history.pushState(
      {
        appPatron: true,
        seccionActiva: 'trabajadores',
        idTrabajador,
        modalAbierto: null
      } satisfies EstadoHistorialPatron,
      ''
    );
  }, []);

  const alVolverDesdeTrabajador = useCallback(() => {
    const estado = (window.history.state || {}) as EstadoHistorialPatron;
    if (estado.idTrabajador) {
      window.history.back();
    } else {
      setIdTrabajadorSeleccionado(null);
    }
  }, []);

  const abrirFotoPrevia = useCallback(
    (datos: { url: string; nombre: string; puesto: string }) => {
      setFotoPreviaPerfil(datos);
      window.history.pushState(
        {
          appPatron: true,
          seccionActiva,
          idTrabajador: idTrabajadorSeleccionado,
          modalAbierto: 'foto'
        } satisfies EstadoHistorialPatron,
        ''
      );
    },
    [seccionActiva, idTrabajadorSeleccionado]
  );

  const cerrarFotoPrevia = useCallback(() => {
    const estado = (window.history.state || {}) as EstadoHistorialPatron;
    if (estado.modalAbierto === 'foto') {
      window.history.back();
    } else {
      setFotoPreviaPerfil(null);
    }
  }, []);

  const restablecerPeriodoActual = useCallback(() => {
    setEsPeriodoManual(false);
    setPeriodo(obtenerCatorcenaActual());
  }, []);

  const seleccionarPeriodoDesdeHistorial = useCallback(
    (periodoSeleccionado: PeriodoCatorcenal) => {
      const actualAutomatico = obtenerCatorcenaActual();
      setEsPeriodoManual(periodoSeleccionado.id !== actualAutomatico.id);
      setPeriodo(periodoSeleccionado);
      navegarASeccion('trabajadores');
    },
    [navegarASeccion]
  );

  // Totales de planilla catorcenal
  const diasCatorcena = useMemo(
    () => obtener14DiasDeCatorcena(periodo.fechaInicio),
    [periodo.fechaInicio]
  );

  const {
    totalPlanilla,
    totalPagoRegular,
    totalPagoHorasExtra,
    totalDiasTrabajados,
    totalHorasExtra,
    totalDescuentosPeriodo,
    resumenPagosTrabajadores
  } = useMemo(() => {
    let planilla = 0;
    let pagoRegular = 0;
    let pagoHorasExtra = 0;
    let diasTrabajados = 0;
    let horasExtra = 0;
    let sumaDescuentos = 0;
    const listaResumen: ResumenPagoTrabajador[] = [];

    for (const trabajador of soloTrabajadores) {
      const estadisticas = calcularEstadisticasPeriodoTrabajador(
        trabajador,
        diasCatorcena,
        registrosDiarios
      );
      const descuentosTrabajador = calcularTotalDescuentosPeriodoTrabajador(
        trabajador.id,
        diasCatorcena,
        descuentos
      );
      planilla += estadisticas.totalAPagar;
      pagoRegular += estadisticas.pagoRegular;
      pagoHorasExtra += estadisticas.pagoHorasExtra;
      diasTrabajados += estadisticas.cantidadDias;
      horasExtra += estadisticas.horasExtra;
      sumaDescuentos += descuentosTrabajador;

      listaResumen.push({
        idEmpleado: trabajador.id,
        nombre: trabajador.nombre,
        fotoPerfil: trabajador.fotoPerfil,
        diasPagados: estadisticas.cantidadDias,
        horasExtra: estadisticas.horasExtra,
        descuentosPeriodo: descuentosTrabajador,
        totalNeto: Math.max(0, estadisticas.totalAPagar - descuentosTrabajador)
      });
    }

    return {
      totalPlanilla: planilla,
      totalPagoRegular: pagoRegular,
      totalPagoHorasExtra: pagoHorasExtra,
      totalDiasTrabajados: diasTrabajados,
      totalHorasExtra: horasExtra,
      totalDescuentosPeriodo: sumaDescuentos,
      resumenPagosTrabajadores: listaResumen
    };
  }, [soloTrabajadores, diasCatorcena, registrosDiarios, descuentos]);

  const idsTrabajadoresPagadosPeriodo = useMemo(
    () => pagosEfectivoPorPeriodo[periodo.id] || [],
    [pagosEfectivoPorPeriodo, periodo.id]
  );

  const alMarcarTrabajadorPagado = useCallback(
    (idEmpleado: string) => {
      const actuales = pagosEfectivoPorPeriodo[periodo.id] || [];
      if (actuales.includes(idEmpleado)) return;
      const nuevosIds = [...actuales, idEmpleado];
      const actualizado = {
        ...pagosEfectivoPorPeriodo,
        [periodo.id]: nuevosIds
      };
      setPagosEfectivoPorPeriodo(actualizado);
      guardarPagosEfectivoPorPeriodoAlmacenados(actualizado);
      alActualizarPagosEfectivoPeriodo?.(periodo.id, nuevosIds);

      const trabajador = soloTrabajadores.find((item) => item.id === idEmpleado);
      const resumenItem = resumenPagosTrabajadores.find(
        (item) => item.idEmpleado === idEmpleado
      );
      if (trabajador) {
        agregarRegistroAuditoria(
          'actualizado',
          trabajador.id,
          trabajador.nombre,
          `Pago en efectivo entregado (${formatearMoneda(resumenItem?.totalNeto ?? 0, moneda)}) · ${periodo.etiqueta}.`
        );
      }
      mostrarToast({
        tipo: 'exito',
        titulo: 'Pago registrado',
        descripcion: `${trabajador?.nombre || 'Trabajador'} marcado como pagado (${formatearMoneda(resumenItem?.totalNeto ?? 0, moneda)}).`
      });
    },
    [
      pagosEfectivoPorPeriodo,
      periodo.id,
      periodo.etiqueta,
      soloTrabajadores,
      resumenPagosTrabajadores,
      moneda,
      alActualizarPagosEfectivoPeriodo,
      agregarRegistroAuditoria,
      mostrarToast
    ]
  );

  const alDesmarcarTrabajadorPagado = useCallback(
    (idEmpleado: string) => {
      const actuales = pagosEfectivoPorPeriodo[periodo.id] || [];
      if (!actuales.includes(idEmpleado)) return;
      const nuevosIds = actuales.filter((id) => id !== idEmpleado);
      const actualizado = {
        ...pagosEfectivoPorPeriodo,
        [periodo.id]: nuevosIds
      };
      setPagosEfectivoPorPeriodo(actualizado);
      guardarPagosEfectivoPorPeriodoAlmacenados(actualizado);
      alActualizarPagosEfectivoPeriodo?.(periodo.id, nuevosIds);
      const trabajador = soloTrabajadores.find((item) => item.id === idEmpleado);
      mostrarToast({
        tipo: 'info',
        titulo: 'Devuelto a pendientes',
        descripcion: trabajador?.nombre || 'Trabajador restaurado.'
      });
    },
    [
      pagosEfectivoPorPeriodo,
      periodo.id,
      alActualizarPagosEfectivoPeriodo,
      soloTrabajadores,
      mostrarToast
    ]
  );

  const fechaHoyIso = obtenerFechaHoyIsoLocal();
  const esFeriadoHoyActivo = fechasFeriadoAutorizadas.includes(fechaHoyIso);

  const resumenMovimientosHoy = useMemo<ResumenMovimientosHoy>(() => {
    const idsTrabajadoresSet = new Set(soloTrabajadores.map((item) => item.id));
    let trabajaronHoy = 0;
    let diasPagadosHoy = 0;
    let montoSalarioDiasHoy = 0;
    let horasExtraHoy = 0;
    let trabajadoresConExtraHoy = 0;
    let montoHorasExtraHoy = 0;
    let ultimaActualizacionExtraIso: string | undefined;

    for (const trabajador of soloTrabajadores) {
      const registroHoy = registrosDiarios.find(
        (item) => item.idEmpleado === trabajador.id && item.fecha === fechaHoyIso
      );
      if (registroHoy && registroHoy.estado === 'laborado') {
        trabajaronHoy += 1;
        const ganancia = calcularGananciaRegistroDiario(trabajador, registroHoy);
        diasPagadosHoy += ganancia.diasPagados;
        montoSalarioDiasHoy += ganancia.pagoRegular;
        horasExtraHoy += ganancia.horasExtra;
        montoHorasExtraHoy += ganancia.pagoHorasExtra;

        if (ganancia.horasExtra > 0) {
          trabajadoresConExtraHoy += 1;
          if (
            !ultimaActualizacionExtraIso ||
            registroHoy.actualizadoEn > ultimaActualizacionExtraIso
          ) {
            ultimaActualizacionExtraIso = registroHoy.actualizadoEn;
          }
        }
      }
    }

    let cantidadDescuentosHoy = 0;
    let montoDescuentosHoy = 0;
    let ultimoDescuentoIso: string | undefined;

    for (const descuento of descuentos) {
      if (descuento.fecha === fechaHoyIso && idsTrabajadoresSet.has(descuento.idEmpleado)) {
        cantidadDescuentosHoy += 1;
        montoDescuentosHoy += Number.isFinite(descuento.monto) ? descuento.monto : 0;
        if (!ultimoDescuentoIso || descuento.creadoEn > ultimoDescuentoIso) {
          ultimoDescuentoIso = descuento.creadoEn;
        }
      }
    }

    return {
      trabajadoresTotales: soloTrabajadores.length,
      trabajaronHoy,
      noTrabajaronHoy: Math.max(0, soloTrabajadores.length - trabajaronHoy),
      diasPagadosHoy,
      montoSalarioDiasHoy,
      horasExtraHoy,
      trabajadoresConExtraHoy,
      montoHorasExtraHoy,
      ultimaActualizacionExtraIso,
      cantidadDescuentosHoy,
      montoDescuentosHoy: Number(montoDescuentosHoy.toFixed(2)),
      ultimoDescuentoIso
    };
  }, [soloTrabajadores, registrosDiarios, descuentos, fechaHoyIso]);

  /**
   * Activa o desactiva el día feriado de hoy para todos los trabajadores,
   * recalculando cualquier jornada ya registrada en la fecha actual.
   */
  const alAlternarFeriadoHoy = useCallback(
    (activar: boolean) => {
      const conjuntoFechas = new Set(fechasFeriadoAutorizadas);
      if (activar) {
        conjuntoFechas.add(fechaHoyIso);
      } else {
        conjuntoFechas.delete(fechaHoyIso);
      }
      alActualizarFeriadosAutorizados(Array.from(conjuntoFechas));

      const feriadoCalendario = obtenerFeriadoGuatemala(fechaHoyIso);
      const nombreFeriado = activar
        ? feriadoCalendario?.nombre || 'Feriado / Asueto autorizado'
        : undefined;

      let huboCambioRegistros = false;
      const registrosRecalculados = registrosDiarios.map((registro) => {
        if (registro.fecha !== fechaHoyIso) return registro;
        huboCambioRegistros = true;

        if (
          registro.estado === 'laborado' &&
          typeof registro.horaEntrada === 'number' &&
          typeof registro.horaSalida === 'number'
        ) {
          const nuevoDesglose = calcularDesgloseTurno(
            registro.fecha,
            registro.horaEntrada,
            registro.desplazamientoDiaSalida ?? 0,
            registro.horaSalida,
            { esFeriado: activar }
          );
          if (nuevoDesglose.esRangoValido) {
            return {
              ...registro,
              esFeriado: activar,
              nombreFeriado,
              diasPagados: nuevoDesglose.diasPagados,
              horasOrdinarias: nuevoDesglose.horasOrdinariasEquivalentes,
              horasExtra: nuevoDesglose.horasExtra,
              resumenTurno: nuevoDesglose.resumen,
              actualizadoEn: new Date().toISOString()
            };
          }
        }

        return {
          ...registro,
          esFeriado: activar,
          nombreFeriado,
          actualizadoEn: new Date().toISOString()
        };
      });

      if (huboCambioRegistros) {
        alActualizarRegistros(registrosRecalculados);
      }

      agregarRegistroAuditoria(
        'actualizado',
        'global-feriado',
        'Todo el Personal',
        activar
          ? `Día Feriado activado globalmente para hoy (${fechaHoyIso}) y replicado a todos los trabajadores.`
          : `Día Feriado desactivado globalmente para hoy (${fechaHoyIso}).`
      );
      mostrarToast({
        tipo: activar ? 'info' : 'advertencia',
        titulo: activar ? 'Día feriado activado hoy' : 'Día feriado desactivado',
        descripcion: activar
          ? 'Aplicado automáticamente a todo el personal.'
          : 'La jornada de hoy vuelve a ser ordinaria.'
      });
    },
    [
      fechasFeriadoAutorizadas,
      fechaHoyIso,
      alActualizarFeriadosAutorizados,
      registrosDiarios,
      alActualizarRegistros,
      agregarRegistroAuditoria,
      mostrarToast
    ]
  );

  const alCrearDescuentos = useCallback(
    (nuevosDescuentos: DescuentoPlanilla[]) => {
      if (nuevosDescuentos.length === 0) return;
      alActualizarDescuentos([...nuevosDescuentos, ...descuentos]);

      if (nuevosDescuentos.length === 1) {
        const unico = nuevosDescuentos[0];
        const trabajadorObjetivo = soloTrabajadores.find(
          (item) => item.id === unico.idEmpleado
        );
        agregarRegistroAuditoria(
          'creado',
          unico.idEmpleado,
          trabajadorObjetivo?.nombre || 'Trabajador',
          `Descuento aplicado (${unico.fecha}): -${formatearMoneda(unico.monto, moneda)} · ${unico.motivo}.`
        );
        mostrarToast({
          tipo: 'exito',
          titulo: 'Descuento aplicado',
          descripcion: `${trabajadorObjetivo?.nombre || 'Trabajador'}: -${formatearMoneda(unico.monto, moneda)}`
        });
        return;
      }

      const referencia = nuevosDescuentos[0];
      const nombres = nuevosDescuentos
        .map(
          (item) =>
            soloTrabajadores.find((trab) => trab.id === item.idEmpleado)?.nombre ||
            'Trabajador'
        )
        .slice(0, 3)
        .join(', ');
      const sufijo =
        nuevosDescuentos.length > 3 ? ` y ${nuevosDescuentos.length - 3} más` : '';

      agregarRegistroAuditoria(
        'creado',
        'lote-descuentos',
        `${nuevosDescuentos.length} trabajadores`,
        `Descuento aplicado (${referencia.fecha}) a ${nombres}${sufijo}: -${formatearMoneda(referencia.monto, moneda)} c/u · ${referencia.motivo}.`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: `Descuento grupal (${nuevosDescuentos.length})`,
        descripcion: `Aplicado -${formatearMoneda(referencia.monto, moneda)} por trabajador.`
      });
    },
    [descuentos, alActualizarDescuentos, soloTrabajadores, agregarRegistroAuditoria, moneda, mostrarToast]
  );

  const alEliminarDescuento = useCallback(
    (descuentoAEliminar: DescuentoPlanilla) => {
      alActualizarDescuentos(descuentos.filter((item) => item.id !== descuentoAEliminar.id));
      const trabajadorObjetivo = soloTrabajadores.find(
        (item) => item.id === descuentoAEliminar.idEmpleado
      );
      agregarRegistroAuditoria(
        'eliminado',
        descuentoAEliminar.idEmpleado,
        trabajadorObjetivo?.nombre || 'Trabajador',
        `Descuento eliminado (${descuentoAEliminar.fecha}): ${formatearMoneda(descuentoAEliminar.monto, moneda)} · ${descuentoAEliminar.motivo}.`
      );
      mostrarToast({
        tipo: 'advertencia',
        titulo: 'Descuento eliminado',
        descripcion: `${trabajadorObjetivo?.nombre || 'Trabajador'} (${formatearMoneda(descuentoAEliminar.monto, moneda)}).`
      });
    },
    [descuentos, alActualizarDescuentos, soloTrabajadores, agregarRegistroAuditoria, moneda, mostrarToast]
  );

  const alGuardarRegistroDia = useCallback(
    (datosDia: DatosEdicionJornada) => {
      const indiceExistente = registrosDiarios.findIndex(
        (item) => item.idEmpleado === datosDia.idEmpleado && item.fecha === datosDia.fecha
      );
      const esFeriadoActivo = Boolean(datosDia.esFeriado);
      const feriadoCalendario = obtenerFeriadoGuatemala(datosDia.fecha);
      const nombreFeriadoActivo = esFeriadoActivo
        ? feriadoCalendario?.nombre || 'Asueto / Feriado Nacional'
        : undefined;

      let registrosActualizados: RegistroDiario[];
      if (indiceExistente >= 0) {
        registrosActualizados = [...registrosDiarios];
        registrosActualizados[indiceExistente] = {
          ...registrosActualizados[indiceExistente],
          planta:
            datosDia.estado === 'laborado' ? datosDia.planta : undefined,
          horaEntrada:
            datosDia.estado === 'laborado' ? datosDia.horaEntrada : undefined,
          desplazamientoDiaSalida:
            datosDia.estado === 'laborado' ? datosDia.desplazamientoDiaSalida : undefined,
          horaSalida: datosDia.estado === 'laborado' ? datosDia.horaSalida : undefined,
          diasPagados:
            datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0,
          resumenTurno:
            datosDia.estado === 'laborado' ? datosDia.resumenTurno : undefined,
          horasOrdinarias: datosDia.horasOrdinarias,
          horasExtra: datosDia.horasExtra,
          esFeriado: esFeriadoActivo,
          nombreFeriado: nombreFeriadoActivo,
          estado: datosDia.estado,
          observaciones: datosDia.observaciones,
          actualizadoEn: new Date().toISOString()
        };
      } else {
        const nuevoRegistro: RegistroDiario = {
          id: `registro-${Date.now()}`,
          idEmpleado: datosDia.idEmpleado,
          fecha: datosDia.fecha,
          estado: datosDia.estado,
          planta:
            datosDia.estado === 'laborado' ? datosDia.planta : undefined,
          horaEntrada:
            datosDia.estado === 'laborado' ? datosDia.horaEntrada : undefined,
          desplazamientoDiaSalida:
            datosDia.estado === 'laborado' ? datosDia.desplazamientoDiaSalida : undefined,
          horaSalida: datosDia.estado === 'laborado' ? datosDia.horaSalida : undefined,
          diasPagados:
            datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0,
          resumenTurno:
            datosDia.estado === 'laborado' ? datosDia.resumenTurno : undefined,
          horasOrdinarias: datosDia.horasOrdinarias,
          horasExtra: datosDia.horasExtra,
          esFeriado: esFeriadoActivo,
          nombreFeriado: nombreFeriadoActivo,
          observaciones: datosDia.observaciones,
          rolRegistrador: 'patron',
          actualizadoEn: new Date().toISOString()
        };
        registrosActualizados = [...registrosDiarios, nuevoRegistro];
      }

      alActualizarRegistros(registrosActualizados);

      const trabajadorObjetivo = soloTrabajadores.find(
        (item) => item.id === datosDia.idEmpleado
      );
      const textoEstado =
        datosDia.estado === 'laborado'
          ? 'Laboró'
          : datosDia.estado === 'descanso'
            ? 'Descanso'
            : datosDia.estado === 'permiso'
              ? 'Permiso'
              : 'Ausente';
      const diasPagadosValor =
        datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0;

      agregarRegistroAuditoria(
        'actualizado',
        datosDia.idEmpleado,
        trabajadorObjetivo?.nombre || 'Trabajador',
        `Ajuste de jornada del ${datosDia.fecha}: ${textoEstado} (${diasPagadosValor}d, +${datosDia.horasExtra}h extra${esFeriadoActivo ? ', feriado' : ''}).`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: 'Jornada ajustada',
        descripcion: `${trabajadorObjetivo?.nombre || 'Trabajador'} · ${textoEstado} (${datosDia.fecha}).`
      });
    },
    [agregarRegistroAuditoria, registrosDiarios, alActualizarRegistros, soloTrabajadores, mostrarToast]
  );

  const alCrearTrabajador = useCallback(
    (nuevoTrabajador: Empleado) => {
      alActualizarEmpleados([...empleados, nuevoTrabajador]);
      const salarioDiario =
        nuevoTrabajador.salarioDiario || nuevoTrabajador.tarifaPorHora * 8;
      const etiquetaRol =
        nuevoTrabajador.rol === 'patron'
          ? 'Jefe'
          : nuevoTrabajador.rol === 'administrador'
            ? 'Administrador'
            : 'Trabajador';

      agregarRegistroAuditoria(
        'creado',
        nuevoTrabajador.id,
        nuevoTrabajador.nombre,
        nuevoTrabajador.rol === 'patron'
          ? `Nuevo Jefe (@${nuevoTrabajador.usuario}) · Acceso administrativo sin registro de días.`
          : `Nuevo ${etiquetaRol} (@${nuevoTrabajador.usuario}) · Puesto: ${nuevoTrabajador.puesto} · Salario diario: ${formatearMoneda(salarioDiario, moneda)} (${formatearMoneda(nuevoTrabajador.tarifaPorHora, moneda)}/h).`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: `${etiquetaRol} registrado`,
        descripcion: `${nuevoTrabajador.nombre} ya puede iniciar sesión como @${nuevoTrabajador.usuario}.`
      });
    },
    [agregarRegistroAuditoria, moneda, empleados, alActualizarEmpleados, mostrarToast]
  );

  const alActualizarTrabajador = useCallback(
    (trabajadorActualizado: Empleado, trabajadorPrevio: Empleado) => {
      const listaCambios: string[] = [];
      const diarioPrevio =
        trabajadorPrevio.salarioDiario ?? trabajadorPrevio.tarifaPorHora * 8;
      const diarioNuevo =
        trabajadorActualizado.salarioDiario ?? trabajadorActualizado.tarifaPorHora * 8;
      const mensualPrevio = trabajadorPrevio.salarioMensual ?? diarioPrevio * 24;
      const mensualNuevo = trabajadorActualizado.salarioMensual ?? diarioNuevo * 24;

      if (trabajadorPrevio.nombre !== trabajadorActualizado.nombre) {
        listaCambios.push(
          `Nombre: "${trabajadorPrevio.nombre}" → "${trabajadorActualizado.nombre}"`
        );
      }
      if (trabajadorPrevio.rol !== trabajadorActualizado.rol) {
        const nombreRol = (rol: Empleado['rol']) =>
          rol === 'patron' ? 'Jefe' : rol === 'administrador' ? 'Administrador' : 'Trabajador';
        listaCambios.push(
          `Rol: ${nombreRol(trabajadorPrevio.rol)} → ${nombreRol(trabajadorActualizado.rol)}`
        );
      }
      if (trabajadorActualizado.rol !== 'patron') {
        if (Math.abs(diarioPrevio - diarioNuevo) > 0.001) {
          listaCambios.push(
            `Salario/día: ${formatearMoneda(diarioPrevio, moneda)} → ${formatearMoneda(diarioNuevo, moneda)}`
          );
        } else if (Math.abs(mensualPrevio - mensualNuevo) > 0.01) {
          listaCambios.push(
            `Salario/mes: ${formatearMoneda(mensualPrevio, moneda)} → ${formatearMoneda(mensualNuevo, moneda)}`
          );
        }
        if (trabajadorPrevio.puesto !== trabajadorActualizado.puesto) {
          listaCambios.push(
            `Puesto: "${trabajadorPrevio.puesto}" → "${trabajadorActualizado.puesto}"`
          );
        }
      }
      if (trabajadorPrevio.contrasena !== trabajadorActualizado.contrasena) {
        listaCambios.push('Contraseña actualizada');
      }

      if (listaCambios.length === 0) {
        return;
      }

      alActualizarEmpleados(
        empleados.map((item) =>
          item.id === trabajadorActualizado.id ? trabajadorActualizado : item
        )
      );

      if (trabajadorPrevio.rol === 'patron' && trabajadorActualizado.rol !== 'patron') {
        eliminarConfigSeguridadJefe(trabajadorActualizado.id);
      }

      agregarRegistroAuditoria(
        'actualizado',
        trabajadorActualizado.id,
        trabajadorActualizado.nombre,
        `Datos modificados: ${listaCambios.join(' · ')}.`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: 'Perfil actualizado',
        descripcion: trabajadorActualizado.nombre
      });
    },
    [agregarRegistroAuditoria, moneda, empleados, alActualizarEmpleados, mostrarToast]
  );

  const alEliminarTrabajador = useCallback(
    (trabajadorAEliminar: Empleado) => {
      alActualizarEmpleados(
        empleados.filter((item) => item.id !== trabajadorAEliminar.id)
      );
      if (trabajadorAEliminar.rol === 'patron') {
        eliminarConfigSeguridadJefe(trabajadorAEliminar.id);
      }
      if (idTrabajadorSeleccionado === trabajadorAEliminar.id) {
        setIdTrabajadorSeleccionado(null);
      }

      const etiquetaRol =
        trabajadorAEliminar.rol === 'patron'
          ? 'Jefe'
          : trabajadorAEliminar.rol === 'administrador'
            ? 'Administrador'
            : 'Trabajador';
      const salarioDiario =
        trabajadorAEliminar.salarioDiario ?? trabajadorAEliminar.tarifaPorHora * 8;
      agregarRegistroAuditoria(
        'eliminado',
        trabajadorAEliminar.id,
        trabajadorAEliminar.nombre,
        trabajadorAEliminar.rol === 'patron'
          ? `Jefe eliminado del sistema (@${trabajadorAEliminar.usuario}).`
          : `${etiquetaRol} eliminado de la planilla (@${trabajadorAEliminar.usuario}) · Puesto: ${trabajadorAEliminar.puesto} · Último salario/día: ${formatearMoneda(salarioDiario, moneda)}.`
      );
      mostrarToast({
        tipo: 'advertencia',
        titulo: `${etiquetaRol} eliminado`,
        descripcion: trabajadorAEliminar.nombre
      });
    },
    [
      agregarRegistroAuditoria,
      moneda,
      empleados,
      alActualizarEmpleados,
      idTrabajadorSeleccionado,
      mostrarToast
    ]
  );

  const alAgregarPlanta = useCallback(
    (nombre: string) => {
      const nueva: PlantaTrabajo = {
        id: `planta-${Date.now()}`,
        nombre: nombre.trim()
      };
      alActualizarPlantas([...plantas, nueva]);
      agregarRegistroAuditoria(
        'creado',
        nueva.id,
        nueva.nombre,
        `Nueva planta de trabajo habilitada: "${nueva.nombre}".`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: 'Planta agregada',
        descripcion: `"${nueva.nombre}" ya aparece disponible para los trabajadores.`
      });
    },
    [plantas, alActualizarPlantas, agregarRegistroAuditoria, mostrarToast]
  );

  const alRenombrarPlanta = useCallback(
    (idPlanta: string, nuevoNombre: string) => {
      const objetivo = plantas.find((item) => item.id === idPlanta);
      if (!objetivo) return;
      const limpio = nuevoNombre.trim();
      if (!limpio || objetivo.nombre === limpio) return;

      alActualizarPlantas(
        plantas.map((item) => (item.id === idPlanta ? { ...item, nombre: limpio } : item))
      );

      let huboCambioRegistros = false;
      const registrosActualizados = registrosDiarios.map((registro) => {
        if (registro.planta === objetivo.nombre) {
          huboCambioRegistros = true;
          return { ...registro, planta: limpio };
        }
        return registro;
      });
      if (huboCambioRegistros) {
        alActualizarRegistros(registrosActualizados);
      }

      agregarRegistroAuditoria(
        'actualizado',
        idPlanta,
        limpio,
        `Planta renombrada: "${objetivo.nombre}" → "${limpio}".`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: 'Nombre actualizado',
        descripcion: `"${objetivo.nombre}" cambió a "${limpio}".`
      });
    },
    [
      plantas,
      alActualizarPlantas,
      registrosDiarios,
      alActualizarRegistros,
      agregarRegistroAuditoria,
      mostrarToast
    ]
  );

  const alEliminarPlanta = useCallback(
    (idPlanta: string) => {
      const objetivo = plantas.find((item) => item.id === idPlanta);
      if (!objetivo) return;
      alActualizarPlantas(plantas.filter((item) => item.id !== idPlanta));
      agregarRegistroAuditoria(
        'eliminado',
        idPlanta,
        objetivo.nombre,
        `Planta eliminada de opciones disponibles: "${objetivo.nombre}".`
      );
      mostrarToast({
        tipo: 'advertencia',
        titulo: 'Planta eliminada',
        descripcion: `"${objetivo.nombre}" ya no aparecerá al marcar el día.`
      });
    },
    [plantas, alActualizarPlantas, agregarRegistroAuditoria, mostrarToast]
  );

  const idActualAutomatico = obtenerCatorcenaActual().id;
  const esPeriodoActualAutomatico = periodo.id === idActualAutomatico;

  return (
    <div
      ref={referenciaRaizTablero}
      className="flex flex-1 min-h-0 overflow-hidden"
    >
      {/* Navegación lateral vertical fija + cajón desplegable al costado (≡) */}
      <NavegacionLateral
        seccionActiva={seccionActiva}
        estaCajonAbierto={estaCajonAbierto}
        alSeleccionarSeccion={navegarASeccion}
        alCerrarCajon={alCerrarCajon}
        alSolicitarSalida={alSolicitarSalida}
        cantidadTrabajadores={soloTrabajadores.length}
        cantidadMensajes={mensajes.length}
        cantidadPlantas={plantas.length}
        alAbrirGestionPlantas={() => setMostrarModalPlantas(true)}
        seguridadConfigurada={seguridadJefeConfigurada}
        alAbrirSeguridadJefe={() => setMostrarModalSeguridadJefe(true)}
      />

      {/* Área principal de contenido con transición direccional sincronizada */}
      <div
        ref={referenciaContenedorScroll}
        className={`flex-1 min-w-0 min-h-0 px-2.5 sm:px-5 ${
          !trabajadorSeleccionado
            ? 'pt-2 pb-[66px] sm:pb-3 overflow-hidden flex flex-col'
            : 'pt-2.5 pb-[76px] sm:py-2.5 overflow-y-auto overscroll-contain'
        }`}
      >
        <EscenarioSincronizado
          claveActiva={claveEscenario}
          obtenerDireccion={obtenerDireccionEscenario}
          alIniciarEntrada={() => {
            if (referenciaContenedorScroll.current) {
              referenciaContenedorScroll.current.scrollTop = 0;
            }
          }}
          clasesCss={!trabajadorSeleccionado ? 'flex-1 min-h-0 flex flex-col' : 'w-full'}
        >
          {(claveVisible) => {
            if (claveVisible.startsWith('trabajador:')) {
              const idBuscado = claveVisible.slice('trabajador:'.length);
              const trabajadorObjetivo = soloTrabajadores.find(
                (item) => item.id === idBuscado
              );
              if (trabajadorObjetivo) {
                return (
                  <VistaDetalleTrabajador
                    trabajador={trabajadorObjetivo}
                    periodo={periodo}
                    diasCatorcena={diasCatorcena}
                    registrosDiarios={registrosDiarios}
                    descuentos={descuentos}
                    fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                    plantas={plantas}
                    moneda={moneda}
                    alVolver={alVolverDesdeTrabajador}
                    alGuardarRegistroDia={alGuardarRegistroDia}
                    fotoPreviaPerfil={fotoPreviaPerfil}
                    alAbrirFoto={abrirFotoPrevia}
                    alCerrarFoto={cerrarFotoPrevia}
                  />
                );
              }
            }

            if (claveVisible === 'panel') {
              return (
                <VistaPanelPrincipal
                  periodo={periodo}
                  esPeriodoActualAutomatico={esPeriodoActualAutomatico}
                  alRestablecerPeriodoActual={restablecerPeriodoActual}
                  fechaHoyIso={fechaHoyIso}
                  esFeriadoHoyActivo={esFeriadoHoyActivo}
                  alAlternarFeriadoHoy={alAlternarFeriadoHoy}
                  cantidadTrabajadores={soloTrabajadores.length}
                  totalDiasTrabajados={totalDiasTrabajados}
                  totalHorasExtra={totalHorasExtra}
                  totalPagoRegular={totalPagoRegular}
                  totalPagoHorasExtra={totalPagoHorasExtra}
                  totalDescuentos={totalDescuentosPeriodo}
                  totalPlanilla={totalPlanilla}
                  resumenPagosTrabajadores={resumenPagosTrabajadores}
                  resumenMovimientosHoy={resumenMovimientosHoy}
                  idsTrabajadoresPagados={idsTrabajadoresPagadosPeriodo}
                  alMarcarTrabajadorPagado={alMarcarTrabajadorPagado}
                  alDesmarcarTrabajadorPagado={alDesmarcarTrabajadorPagado}
                  moneda={moneda}
                />
              );
            }

            if (
              claveVisible === 'trabajadores' ||
              claveVisible.startsWith('trabajador:')
            ) {
              return (
                <VistaTrabajadores
                  trabajadores={soloTrabajadores}
                  registrosDiarios={registrosDiarios}
                  diasCatorcena={diasCatorcena}
                  alSeleccionarTrabajador={navegarATrabajador}
                />
              );
            }

            if (claveVisible === 'gestionar') {
              return (
                <VistaGestionarPersonal
                  trabajadores={empleados}
                  idUsuarioActual={patronActual.id}
                  moneda={moneda}
                  nubeActiva={nubeActiva}
                  alCrearTrabajador={alCrearTrabajador}
                  alActualizarTrabajador={alActualizarTrabajador}
                  alEliminarTrabajador={alEliminarTrabajador}
                />
              );
            }

            if (claveVisible === 'descuentos') {
              return (
                <VistaDescuentos
                  trabajadores={soloTrabajadores}
                  descuentos={descuentos}
                  periodo={periodo}
                  diasCatorcena={diasCatorcena}
                  moneda={moneda}
                  patronActual={patronActual}
                  alCrearDescuentos={alCrearDescuentos}
                  alEliminarDescuento={alEliminarDescuento}
                />
              );
            }

            if (claveVisible === 'mensajes') {
              return (
                <VistaMensajes
                  patronActual={patronActual}
                  empleados={empleados}
                  trabajadores={soloTrabajadores}
                  mensajes={mensajes}
                  alActualizarMensajes={alActualizarMensajes}
                />
              );
            }

            return (
              <VistaHistorial
                trabajadores={soloTrabajadores}
                registrosDiarios={registrosDiarios}
                descuentos={descuentos}
                registrosAuditoria={registrosAuditoria}
                periodoActivo={periodo}
                moneda={moneda}
                alSeleccionarPeriodo={seleccionarPeriodoDesdeHistorial}
              />
            );
          }}
        </EscenarioSincronizado>
      </div>

      {/* Ventana modal para gestionar plantas / lugares de trabajo */}
      <ModalGestionPlantas
        estaAbierto={mostrarModalPlantas}
        plantas={plantas}
        alCerrar={() => setMostrarModalPlantas(false)}
        alAgregarPlanta={alAgregarPlanta}
        alRenombrarPlanta={alRenombrarPlanta}
        alEliminarPlanta={alEliminarPlanta}
      />

      {/* Modal obligatorio de primera vez y gestión exclusiva de seguridad del Jefe */}
      <ModalSeguridadJefe
        estaAbierto={
          patronActual.rol === 'patron' &&
          (!seguridadJefeConfigurada || mostrarModalSeguridadJefe)
        }
        patronActual={patronActual}
        modoObligatorio={!seguridadJefeConfigurada}
        alCerrar={() => setMostrarModalSeguridadJefe(false)}
        alGuardado={() => setSeguridadJefeConfigurada(true)}
      />
    </div>
  );
};
