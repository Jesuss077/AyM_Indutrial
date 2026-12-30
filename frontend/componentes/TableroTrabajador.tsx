import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  EstadoJornada,
  IdSeccionTrabajador,
  ImagenReporteDiario,
  MonedaPlanilla,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario,
  TemaAuraMenu,
  TipoAccionAuditoria
} from '../tipos';
import {
  DIAS_SEMANA_ESPANOL,
  formatearFechaHumana,
  formatearMarcaAuditoria,
  formatearMoneda,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual,
  obtenerFechaHoyIsoLocal
} from '../dominio/fechasCatorcena';
import {
  MAXIMO_IMAGENES_REPORTE_DIARIO,
  procesarFotoPerfilResiliente
} from '../dominio/procesamientoImagenes';
import {
  calcularEstadisticasPeriodoTrabajador,
  calcularGananciaRegistroDiario,
  calcularTotalDescuentosPeriodoTrabajador
} from '../dominio/calculosPlanilla';
import { calcularDesgloseTurno } from '../dominio/motorReglasTurnos';
import { obtenerFeriadoGuatemala } from '../dominio/feriadosGuatemala';
import {
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../dominio/configuracionMotion';
import { FormularioRegistroDiario } from './trabajador/FormularioRegistroDiario';
import {
  ELEMENTOS_MENU_ADMIN_EQUIPO,
  ELEMENTOS_MENU_TRABAJADOR,
  NavegacionLateralTrabajador
} from './trabajador/NavegacionLateralTrabajador';
import { VistaDescuentosTrabajador } from './trabajador/VistaDescuentosTrabajador';
import { VistaInicioTrabajador } from './trabajador/VistaInicioTrabajador';
import { VistaTrabajadores } from './patron/VistaTrabajadores';
import {
  DatosEdicionJornada,
  VistaDetalleTrabajador
} from './patron/VistaDetalleTrabajador';
import { VistaDescuentos } from './patron/VistaDescuentos';
import { VistaMensajes } from './patron/VistaMensajes';
import { EstadoVacioIlustrado } from './compartidos/ComponentesEstadoUX';
import { ModalAnimado } from './compartidos/ModalAnimado';
import { ModalDetalleReporte } from './compartidos/ModalDetalleReporte';
import { ModalVisorFotoPerfil } from './compartidos/ModalVisorFotoPerfil';
import { usarToast } from './compartidos/ProveedorToast';
import { TextoCascadaPalabras } from './compartidos/TextoAnimado';
import {
  DireccionEscenario,
  EscenarioSincronizado
} from './compartidos/EscenarioSincronizado';
import { TEMA_POR_SECCION_TRABAJADOR } from './compartidos/FondoAuraDinamico';
import { usarNavegacionRuedaPc } from '../hooks/usarNavegacionRuedaPc';
import { usarDeslizamientoSeccionesMovil } from '../hooks/usarDeslizamientoSeccionesMovil';
import {
  BadgePercent,
  CheckCircle2,
  Inbox,
  MessageSquare,
  Send
} from 'lucide-react';

interface EstadoHistorialTrabajador {
  centinelaTrabajador?: boolean;
  appTrabajador?: boolean;
  seccionActiva?: IdSeccionTrabajador;
  idTrabajadorEquipo?: string | null;
  modalAbierto?: string | null;
}

interface PropiedadesTableroTrabajador {
  /** Colaborador autenticado en sesión */
  trabajadorActual: Empleado;
  /** Nómina completa disponible (utilizada por rol administrador para consultar planilla y aplicar descuentos) */
  todosLosEmpleados?: Empleado[];
  /** Registros diarios cargados en planilla */
  registrosDiarios: RegistroDiario[];
  /** Avisos publicados por administración */
  mensajes: ComunicadoAviso[];
  /** Descuentos asignados en planilla */
  descuentos: DescuentoPlanilla[];
  /** Bitácora histórica de auditoría */
  registrosAuditoria?: RegistroAuditoria[];
  /** Fechas ISO activadas como día feriado por administración */
  fechasFeriadoAutorizadas: string[];
  /** Catálogo de plantas configuradas por administración */
  plantas: PlantaTrabajo[];
  /** Símbolo de moneda vigente */
  moneda: MonedaPlanilla;
  /** Actualiza datos de perfil del trabajador (ej. foto) */
  alActualizarPerfilTrabajador: (trabajadorActualizado: Empleado) => void;
  /** Guarda el reporte diario del trabajador */
  alGuardarRegistroDiario: (registro: RegistroDiario) => void;
  /** Actualiza el catálogo completo de registros diarios (usado por rol administrador al ajustar horas) */
  alActualizarRegistros?: (registros: RegistroDiario[]) => void;
  /** Actualiza los descuentos en planilla (usado por rol administrador al asignar descuentos) */
  alActualizarDescuentos?: (descuentos: DescuentoPlanilla[]) => void;
  /** Actualiza los comunicados y mensajes (usado por rol administrador al enviar avisos) */
  alActualizarMensajes?: (mensajes: ComunicadoAviso[]) => void;
  /** Registra movimientos realizados por administrador en bitácora de auditoría */
  alActualizarAuditoria?: (auditoria: RegistroAuditoria[]) => void;
  /** Estado abierto del cajón lateral desplegable (≡) */
  estaCajonAbierto: boolean;
  /** Cierra el cajón lateral */
  alCerrarCajon: () => void;
  /** Notifica el título de la pantalla activa a la barra superior */
  alCambiarEtiquetaSeccion: (etiqueta: string) => void;
  /** Notifica el tema cromático asociado al menú activo */
  alCambiarTemaMenu?: (tema: TemaAuraMenu) => void;
  /** Solicita confirmar cierre de sesión */
  alSolicitarSalida: () => void;
}

const ORDEN_SECCIONES_TRABAJADOR: readonly IdSeccionTrabajador[] = [
  'inicio',
  'registrar',
  'catorcena',
  'equipo_planilla',
  'descuentos',
  'mensajes'
];

function leerIdsVistosLocales(clave: string): string[] {
  try {
    const bruto = window.localStorage.getItem(clave);
    if (!bruto) return [];
    const parsed = JSON.parse(bruto);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function guardarIdsVistosLocales(clave: string, ids: string[]): void {
  try {
    window.localStorage.setItem(clave, JSON.stringify(ids));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

/**
 * Portal operativo del Trabajador y del Administrador de Área.
 * Carga cada módulo en pantalla completa independiente (Inicio, Registro, Mi Catorcena, [Gestión de Personal], Descuentos y Mensajes).
 */
export const TableroTrabajador: React.FC<PropiedadesTableroTrabajador> = ({
  trabajadorActual,
  todosLosEmpleados = [],
  registrosDiarios,
  mensajes,
  descuentos,
  registrosAuditoria = [],
  fechasFeriadoAutorizadas,
  plantas,
  moneda,
  alActualizarPerfilTrabajador,
  alGuardarRegistroDiario,
  alActualizarRegistros,
  alActualizarDescuentos,
  alActualizarMensajes,
  alActualizarAuditoria,
  estaCajonAbierto,
  alCerrarCajon,
  alCambiarEtiquetaSeccion,
  alCambiarTemaMenu,
  alSolicitarSalida
}) => {
  const { mostrarToast } = usarToast();
  const [seccionActiva, setSeccionActiva] = useState<IdSeccionTrabajador>('inicio');
  const [subTabDescuentos, setSubTabDescuentos] = useState<'asignar' | 'aplicados'>('asignar');
  const [subTabMensajes, setSubTabMensajes] = useState<'enviar' | 'recibidos'>('enviar');
  const [idTrabajadorEquipoSeleccionado, setIdTrabajadorEquipoSeleccionado] = useState<
    string | null
  >(null);
  const [fotoEquipoPrevia, setFotoEquipoPrevia] = useState<{
    url: string;
    nombre: string;
    puesto: string;
  } | null>(null);
  const referenciaRaizTablero = useRef<HTMLDivElement | null>(null);
  const referenciaContenedorDesplazamiento = useRef<HTMLDivElement | null>(null);

  const esAdministrador = trabajadorActual.rol === 'administrador';
  const trabajadoresEquipo = useMemo(
    () =>
      todosLosEmpleados.filter(
        (colaborador) =>
          colaborador.rol === 'trabajador' || colaborador.rol === 'administrador'
      ),
    [todosLosEmpleados]
  );

  const companerosGestionPersonal = useMemo(
    () => trabajadoresEquipo.filter((colaborador) => colaborador.id !== trabajadorActual.id),
    [trabajadoresEquipo, trabajadorActual.id]
  );

  const trabajadorEquipoSeleccionado = useMemo(
    () =>
      esAdministrador
        ? companerosGestionPersonal.find((item) => item.id === idTrabajadorEquipoSeleccionado) || null
        : null,
    [esAdministrador, companerosGestionPersonal, idTrabajadorEquipoSeleccionado]
  );

  // Estado del formulario diario (bloqueado estrictamente a la fecha local actual)
  const [fechaRegistro, setFechaRegistro] = useState(() => obtenerFechaHoyIsoLocal());
  const [estadoRegistro, setEstadoRegistro] = useState<'laborado' | 'descanso'>('laborado');
  const [plantaRegistro, setPlantaRegistro] = useState('');
  const [horaEntradaRegistro, setHoraEntradaRegistro] = useState<number | null>(null);
  const [desplazamientoDiaSalidaRegistro, setDesplazamientoDiaSalidaRegistro] = useState(0);
  const [horaSalidaRegistro, setHoraSalidaRegistro] = useState<number | null>(null);
  const [observacionesRegistro, setObservacionesRegistro] = useState('');
  const [imagenesRegistro, setImagenesRegistro] = useState<ImagenReporteDiario[]>([]);
  const [mostrarModalExitoGuardado, setMostrarModalExitoGuardado] = useState(false);

  // Modales de foto ampliada e inspección de día
  const [fotoPreviaPerfil, setFotoPreviaPerfil] = useState<string | null>(null);
  const [fechaReporteInspeccionado, setFechaReporteInspeccionado] = useState<string | null>(
    null
  );

  // Seguimiento de descuentos y avisos vistos (al entrar al menú desaparece la gotita indicadora)
  const claveDescuentosVistos = `aym_descuentos_vistos_v1_${trabajadorActual.id}`;
  const claveMensajesVistos = `aym_mensajes_vistos_v1_${trabajadorActual.id}`;
  const [idsDescuentosVistos, setIdsDescuentosVistos] = useState<string[]>(() =>
    leerIdsVistosLocales(claveDescuentosVistos)
  );
  const [idsMensajesVistos, setIdsMensajesVistos] = useState<string[]>(() =>
    leerIdsVistosLocales(claveMensajesVistos)
  );

  useEffect(() => {
    setIdsDescuentosVistos(leerIdsVistosLocales(`aym_descuentos_vistos_v1_${trabajadorActual.id}`));
    setIdsMensajesVistos(leerIdsVistosLocales(`aym_mensajes_vistos_v1_${trabajadorActual.id}`));
  }, [trabajadorActual.id]);

  // Etiqueta superior y tema cromático sincronizados con la pantalla activa
  useEffect(() => {
    alCambiarTemaMenu?.(TEMA_POR_SECCION_TRABAJADOR[seccionActiva]);
    const catalogoCompleto = [...ELEMENTOS_MENU_TRABAJADOR, ...ELEMENTOS_MENU_ADMIN_EQUIPO];
    const configuracion = catalogoCompleto.find((item) => item.id === seccionActiva);
    if (seccionActiva === 'equipo_planilla' && trabajadorEquipoSeleccionado) {
      alCambiarEtiquetaSeccion(`Gestión de Personal · ${trabajadorEquipoSeleccionado.nombre}`);
      return;
    }
    alCambiarEtiquetaSeccion(configuracion?.etiqueta || 'Portal de Trabajador');
  }, [seccionActiva, trabajadorEquipoSeleccionado, alCambiarEtiquetaSeccion, alCambiarTemaMenu]);

  // Reinicia scroll vertical al cambiar de pantalla
  useEffect(() => {
    if (referenciaContenedorDesplazamiento.current) {
      referenciaContenedorDesplazamiento.current.scrollTop = 0;
    }
  }, [seccionActiva, idTrabajadorEquipoSeleccionado]);

  // Sincronización con botón Atrás móvil y confirmación de cierre de sesión
  useEffect(() => {
    const actual = (window.history.state || {}) as EstadoHistorialTrabajador;

    if (!actual.appTrabajador && !actual.centinelaTrabajador) {
      window.history.replaceState(
        { centinelaTrabajador: true } satisfies EstadoHistorialTrabajador,
        ''
      );
      window.history.pushState(
        {
          appTrabajador: true,
          seccionActiva: 'inicio',
          idTrabajadorEquipo: null,
          modalAbierto: null
        } satisfies EstadoHistorialTrabajador,
        ''
      );
    }

    const alRetrocederHistorial = (evento: PopStateEvent) => {
      const estado = (evento.state || {}) as EstadoHistorialTrabajador;

      if (
        estado.centinelaTrabajador ||
        (!estado.appTrabajador && !estado.centinelaTrabajador)
      ) {
        window.history.pushState(
          {
            appTrabajador: true,
            seccionActiva: 'inicio',
            idTrabajadorEquipo: null,
            modalAbierto: null
          } satisfies EstadoHistorialTrabajador,
          ''
        );
        setSeccionActiva('inicio');
        setIdTrabajadorEquipoSeleccionado(null);
        setFotoPreviaPerfil(null);
        setFotoEquipoPrevia(null);
        setFechaReporteInspeccionado(null);
        alSolicitarSalida();
        return;
      }

      if (estado.appTrabajador) {
        const seccionSolicitada = estado.seccionActiva;
        setSeccionActiva(
          seccionSolicitada && ORDEN_SECCIONES_TRABAJADOR.includes(seccionSolicitada)
            ? seccionSolicitada
            : 'inicio'
        );
        setIdTrabajadorEquipoSeleccionado(estado.idTrabajadorEquipo || null);
        if (!estado.modalAbierto) {
          setFotoPreviaPerfil(null);
          setFotoEquipoPrevia(null);
        }
      }
    };

    window.addEventListener('popstate', alRetrocederHistorial);
    return () => {
      window.removeEventListener('popstate', alRetrocederHistorial);
    };
  }, [alSolicitarSalida]);

  const navegarASeccionTrabajador = (nuevaSeccion: IdSeccionTrabajador) => {
    if (nuevaSeccion === 'registrar' && !registroHoyExistente && horaSalidaRegistro === null) {
      setDesplazamientoDiaSalidaRegistro(0);
    }
    setSeccionActiva(nuevaSeccion);
    setIdTrabajadorEquipoSeleccionado(null);
    setFotoEquipoPrevia(null);
    window.history.pushState(
      {
        appTrabajador: true,
        seccionActiva: nuevaSeccion,
        idTrabajadorEquipo: null,
        modalAbierto: null
      } satisfies EstadoHistorialTrabajador,
      ''
    );
  };

  const ordenSeccionesVisible = useMemo(
    () =>
      esAdministrador
        ? ORDEN_SECCIONES_TRABAJADOR
        : ORDEN_SECCIONES_TRABAJADOR.filter((id) => id !== 'equipo_planilla'),
    [esAdministrador]
  );

  usarNavegacionRuedaPc({
    referenciaContenedor: referenciaRaizTablero,
    ordenSecciones: ordenSeccionesVisible,
    seccionActiva,
    alCambiarSeccion: navegarASeccionTrabajador,
    deshabilitado:
      estaCajonAbierto ||
      Boolean(trabajadorEquipoSeleccionado) ||
      Boolean(fotoPreviaPerfil) ||
      Boolean(fotoEquipoPrevia) ||
      Boolean(fechaReporteInspeccionado) ||
      mostrarModalExitoGuardado
  });

  usarDeslizamientoSeccionesMovil({
    referenciaContenedor: referenciaRaizTablero,
    ordenSecciones: ordenSeccionesVisible,
    seccionActiva,
    alCambiarSeccion: navegarASeccionTrabajador,
    deshabilitado:
      estaCajonAbierto ||
      Boolean(trabajadorEquipoSeleccionado) ||
      Boolean(fotoPreviaPerfil) ||
      Boolean(fotoEquipoPrevia) ||
      Boolean(fechaReporteInspeccionado) ||
      mostrarModalExitoGuardado
  });

  const abrirTrabajadorEquipo = (idTrabajador: string) => {
    setSeccionActiva('equipo_planilla');
    setIdTrabajadorEquipoSeleccionado(idTrabajador);
    window.history.pushState(
      {
        appTrabajador: true,
        seccionActiva: 'equipo_planilla',
        idTrabajadorEquipo: idTrabajador,
        modalAbierto: null
      } satisfies EstadoHistorialTrabajador,
      ''
    );
  };

  const volverDesdeTrabajadorEquipo = () => {
    const estado = (window.history.state || {}) as EstadoHistorialTrabajador;
    if (estado.idTrabajadorEquipo) {
      window.history.back();
    } else {
      setIdTrabajadorEquipoSeleccionado(null);
    }
  };

  const abrirFotoTrabajador = (urlFoto: string) => {
    setFotoPreviaPerfil(urlFoto);
    window.history.pushState(
      {
        appTrabajador: true,
        seccionActiva,
        idTrabajadorEquipo: idTrabajadorEquipoSeleccionado,
        modalAbierto: 'foto'
      } satisfies EstadoHistorialTrabajador,
      ''
    );
  };

  const cerrarFotoTrabajador = () => {
    const estado = (window.history.state || {}) as EstadoHistorialTrabajador;
    if (estado.modalAbierto === 'foto') {
      window.history.back();
    } else {
      setFotoPreviaPerfil(null);
    }
  };

  const abrirFotoEquipo = (datos: { url: string; nombre: string; puesto: string }) => {
    setFotoEquipoPrevia(datos);
    window.history.pushState(
      {
        appTrabajador: true,
        seccionActiva,
        idTrabajadorEquipo: idTrabajadorEquipoSeleccionado,
        modalAbierto: 'foto'
      } satisfies EstadoHistorialTrabajador,
      ''
    );
  };

  const cerrarFotoEquipo = () => {
    const estado = (window.history.state || {}) as EstadoHistorialTrabajador;
    if (estado.modalAbierto === 'foto') {
      window.history.back();
    } else {
      setFotoEquipoPrevia(null);
    }
  };

  // Carga de fotografía de perfil (compatible con galería, capturas y WhatsApp)
  const alSubirFotoPerfil = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;

    try {
      const dataUrl = await procesarFotoPerfilResiliente(archivo);
      alActualizarPerfilTrabajador({
        ...trabajadorActual,
        fotoPerfil: dataUrl
      });
      mostrarToast({ tipo: 'exito', titulo: 'Foto de perfil actualizada' });
    } catch (error) {
      mostrarToast({
        tipo: 'error',
        titulo: 'No se pudo cargar la foto',
        descripcion:
          error instanceof Error ? error.message : 'Intenta con otra imagen JPG, PNG o captura.'
      });
    }
  };

  // Registro existente para hoy (si existe, bloquea nuevas marcaciones hasta el día siguiente)
  const registroHoyExistente = useMemo(
    () =>
      registrosDiarios.find(
        (item) => item.idEmpleado === trabajadorActual.id && item.fecha === fechaRegistro
      ),
    [registrosDiarios, trabajadorActual.id, fechaRegistro]
  );

  // Feriado activado por Patrón para el día de hoy
  const esFeriadoAutorizadoHoy = useMemo(
    () => fechasFeriadoAutorizadas.includes(fechaRegistro),
    [fechasFeriadoAutorizadas, fechaRegistro]
  );

  // Mantiene fechaRegistro sincronizada estrictamente al día local actual (al cruzar medianoche habilita el día nuevo)
  useEffect(() => {
    const sincronizarHoy = () => {
      const hoy = obtenerFechaHoyIsoLocal();
      setFechaRegistro((previo) => {
        if (previo !== hoy) {
          setMostrarModalExitoGuardado(false);
          setEstadoRegistro('laborado');
          setPlantaRegistro('');
          setHoraEntradaRegistro(null);
          setDesplazamientoDiaSalidaRegistro(0);
          setHoraSalidaRegistro(null);
          setObservacionesRegistro('');
          setImagenesRegistro([]);
          return hoy;
        }
        return previo;
      });
    };

    const idIntervalo = window.setInterval(sincronizarHoy, 30_000);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        sincronizarHoy();
      }
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  // Limpia borrador cuando cambia de fecha y no hay registro aún
  useEffect(() => {
    if (!registroHoyExistente) {
      setEstadoRegistro('laborado');
      setPlantaRegistro('');
      setHoraEntradaRegistro(null);
      setDesplazamientoDiaSalidaRegistro(0);
      setHoraSalidaRegistro(null);
      setObservacionesRegistro('');
      setImagenesRegistro([]);
    }
  }, [trabajadorActual.id, fechaRegistro, registroHoyExistente]);

  const alGuardarFormularioDiario = (evento: React.FormEvent) => {
    evento.preventDefault();
    const fechaHoyEstricta = obtenerFechaHoyIsoLocal();
    if (fechaRegistro !== fechaHoyEstricta) {
      setFechaRegistro(fechaHoyEstricta);
      return;
    }

    // Bloqueo estricto: si ya se guardó el día de hoy, no se permite volver a marcar hasta mañana
    if (registroHoyExistente) {
      return;
    }

    const observacionesLimpias = observacionesRegistro.trim();
    if (!observacionesLimpias) {
      return;
    }

    if (estadoRegistro === 'laborado' && imagenesRegistro.length === 0) {
      return;
    }

    if (
      estadoRegistro === 'laborado' &&
      (horaEntradaRegistro === null || horaSalidaRegistro === null)
    ) {
      return;
    }

    const feriadoCalendarioHoy = obtenerFeriadoGuatemala(fechaHoyEstricta);
    const esFeriadoHoy = fechasFeriadoAutorizadas.includes(fechaHoyEstricta);
    const desglose =
      estadoRegistro === 'laborado' &&
      horaEntradaRegistro !== null &&
      horaSalidaRegistro !== null
        ? calcularDesgloseTurno(
            fechaHoyEstricta,
            horaEntradaRegistro,
            desplazamientoDiaSalidaRegistro,
            horaSalidaRegistro,
            { esFeriado: esFeriadoHoy }
          )
        : null;
    if (estadoRegistro === 'laborado' && (!desglose || !desglose.esRangoValido)) {
      return;
    }

    const nuevoRegistro: RegistroDiario = {
      id: `registro-${Date.now()}`,
      idEmpleado: trabajadorActual.id,
      fecha: fechaHoyEstricta,
      estado: estadoRegistro as EstadoJornada,
      planta:
        estadoRegistro === 'laborado' ? plantaRegistro.trim() || undefined : undefined,
      horaEntrada:
        estadoRegistro === 'laborado' ? (horaEntradaRegistro ?? undefined) : undefined,
      desplazamientoDiaSalida:
        estadoRegistro === 'laborado' ? desplazamientoDiaSalidaRegistro : undefined,
      horaSalida:
        estadoRegistro === 'laborado' ? (horaSalidaRegistro ?? undefined) : undefined,
      diasPagados:
        estadoRegistro === 'laborado' && desglose ? desglose.diasPagados : 0,
      resumenTurno:
        estadoRegistro === 'laborado' && desglose ? desglose.resumen : undefined,
      horasOrdinarias:
        estadoRegistro === 'laborado' && desglose
          ? desglose.horasOrdinariasEquivalentes
          : 0,
      horasExtra:
        estadoRegistro === 'laborado' && desglose ? desglose.horasExtra : 0,
      esFeriado: esFeriadoHoy,
      nombreFeriado: esFeriadoHoy
        ? feriadoCalendarioHoy?.nombre || 'Feriado / Asueto autorizado'
        : undefined,
      observaciones: observacionesLimpias,
      imagenes:
        estadoRegistro === 'laborado'
          ? imagenesRegistro.slice(0, MAXIMO_IMAGENES_REPORTE_DIARIO)
          : [],
      rolRegistrador: trabajadorActual.rol,
      actualizadoEn: new Date().toISOString()
    };

    alGuardarRegistroDiario(nuevoRegistro);
    setEstadoRegistro('laborado');
    setPlantaRegistro('');
    setHoraEntradaRegistro(null);
    setDesplazamientoDiaSalidaRegistro(0);
    setHoraSalidaRegistro(null);
    setObservacionesRegistro('');
    setImagenesRegistro([]);
    setMostrarModalExitoGuardado(true);
    mostrarToast({ tipo: 'exito', titulo: 'Registro diario guardado correctamente' });
  };

  // Período automático en curso para Inicio y Mi Catorcena
  const periodoAutomaticoInicio = useMemo(() => obtenerCatorcenaActual(), [fechaRegistro]);
  const diasCatorcenaInicio = useMemo(
    () => obtener14DiasDeCatorcena(periodoAutomaticoInicio.fechaInicio),
    [periodoAutomaticoInicio.fechaInicio]
  );
  const estadisticasInicio = useMemo(
    () =>
      calcularEstadisticasPeriodoTrabajador(
        trabajadorActual,
        diasCatorcenaInicio,
        registrosDiarios
      ),
    [trabajadorActual, diasCatorcenaInicio, registrosDiarios]
  );
  const totalDescuentosInicio = useMemo(
    () =>
      calcularTotalDescuentosPeriodoTrabajador(
        trabajadorActual.id,
        diasCatorcenaInicio,
        descuentos
      ),
    [trabajadorActual.id, diasCatorcenaInicio, descuentos]
  );
  const netoInicio = Math.max(0, estadisticasInicio.totalAPagar - totalDescuentosInicio);

  const descuentosDelTrabajador = useMemo(
    () => descuentos.filter((descuento) => descuento.idEmpleado === trabajadorActual.id),
    [descuentos, trabajadorActual.id]
  );

  const descuentosPeriodoActualTrabajador = useMemo(() => {
    const conjuntoDias = new Set(diasCatorcenaInicio);
    return descuentosDelTrabajador.filter((descuento) => conjuntoDias.has(descuento.fecha));
  }, [descuentosDelTrabajador, diasCatorcenaInicio]);

  // Filtrar mensajes dirigidos al trabajador actual o a todo el equipo
  const misMensajes = useMemo(
    () =>
      mensajes.filter(
        (aviso) =>
          aviso.idsDestinatarios === 'todos' ||
          aviso.idsDestinatarios.includes(trabajadorActual.id)
      ),
    [mensajes, trabajadorActual.id]
  );

  // Para rol Administrador: desglose entre mensajes del jefe (recibidos) y mensajes emitidos por administración de área
  const mensajesDelJefe = useMemo(
    () => misMensajes.filter((aviso) => aviso.rolRemitente === 'patron'),
    [misMensajes]
  );

  const mensajesEnviadosAdmin = useMemo(
    () => mensajes.filter((aviso) => aviso.rolRemitente === 'administrador'),
    [mensajes]
  );

  const companerosParaMensajes = useMemo(
    () => trabajadoresEquipo.filter((colaborador) => colaborador.id !== trabajadorActual.id),
    [trabajadoresEquipo, trabajadorActual.id]
  );

  const mensajesBandejaEntrada = esAdministrador ? mensajesDelJefe : misMensajes;

  // Al entrar en Descuentos (o en la pestaña Aplicados para Admin) y Mensajes (o Del Jefe para Admin) se marcan como vistos
  useEffect(() => {
    const debeMarcarDescuentos =
      seccionActiva === 'descuentos' &&
      (!esAdministrador || subTabDescuentos === 'aplicados') &&
      descuentosPeriodoActualTrabajador.length > 0;

    if (debeMarcarDescuentos) {
      setIdsDescuentosVistos((previos) => {
        const conjunto = new Set(previos);
        let huboCambios = false;
        for (const descuento of descuentosPeriodoActualTrabajador) {
          if (!conjunto.has(descuento.id)) {
            conjunto.add(descuento.id);
            huboCambios = true;
          }
        }
        if (!huboCambios) return previos;
        const actualizados = Array.from(conjunto);
        guardarIdsVistosLocales(claveDescuentosVistos, actualizados);
        return actualizados;
      });
    }
  }, [
    seccionActiva,
    esAdministrador,
    subTabDescuentos,
    descuentosPeriodoActualTrabajador,
    claveDescuentosVistos
  ]);

  useEffect(() => {
    const debeMarcarMensajes =
      seccionActiva === 'mensajes' &&
      (!esAdministrador || subTabMensajes === 'recibidos') &&
      mensajesBandejaEntrada.length > 0;

    if (debeMarcarMensajes) {
      setIdsMensajesVistos((previos) => {
        const conjunto = new Set(previos);
        let huboCambios = false;
        for (const aviso of mensajesBandejaEntrada) {
          if (!conjunto.has(aviso.id)) {
            conjunto.add(aviso.id);
            huboCambios = true;
          }
        }
        if (!huboCambios) return previos;
        const actualizados = Array.from(conjunto);
        guardarIdsVistosLocales(claveMensajesVistos, actualizados);
        return actualizados;
      });
    }
  }, [
    seccionActiva,
    esAdministrador,
    subTabMensajes,
    mensajesBandejaEntrada,
    claveMensajesVistos
  ]);

  const descuentosSinVer = useMemo(() => {
    const vistos = new Set(idsDescuentosVistos);
    return descuentosPeriodoActualTrabajador.filter((d) => !vistos.has(d.id));
  }, [descuentosPeriodoActualTrabajador, idsDescuentosVistos]);

  const mensajesSinVer = useMemo(() => {
    const vistos = new Set(idsMensajesVistos);
    return mensajesBandejaEntrada.filter((m) => !vistos.has(m.id));
  }, [mensajesBandejaEntrada, idsMensajesVistos]);

  const obtenerDireccionEscenarioTrabajador = (
    clavePrevia: IdSeccionTrabajador,
    claveSiguiente: IdSeccionTrabajador
  ): DireccionEscenario => {
    const indicePrevio = ORDEN_SECCIONES_TRABAJADOR.indexOf(clavePrevia);
    const indiceSiguiente = ORDEN_SECCIONES_TRABAJADOR.indexOf(claveSiguiente);
    const esModoPc = typeof window !== 'undefined' && window.innerWidth >= 640;
    if (esModoPc) {
      return indiceSiguiente >= indicePrevio ? 'abajo' : 'arriba';
    }
    return indiceSiguiente >= indicePrevio ? 'adelante' : 'atras';
  };

  const agregarRegistroAuditoriaEquipo = useCallback(
    (
      accion: TipoAccionAuditoria,
      idEmpleado: string,
      nombreEmpleado: string,
      detalles: string
    ) => {
      if (!alActualizarAuditoria) return;
      const ahora = new Date();
      const entrada: RegistroAuditoria = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        accion,
        idEmpleado,
        nombreEmpleado,
        ejecutadoPor: `${trabajadorActual.nombre} (Admin)`,
        marcaTemporalIso: ahora.toISOString(),
        etiquetaFecha: formatearMarcaAuditoria(ahora),
        detalles
      };
      alActualizarAuditoria([entrada, ...registrosAuditoria]);
    },
    [alActualizarAuditoria, trabajadorActual.nombre, registrosAuditoria]
  );

  const alGuardarRegistroDiaEquipo = useCallback(
    (datosDia: DatosEdicionJornada) => {
      if (!alActualizarRegistros) return;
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
          planta: datosDia.estado === 'laborado' ? datosDia.planta : undefined,
          horaEntrada: datosDia.estado === 'laborado' ? datosDia.horaEntrada : undefined,
          desplazamientoDiaSalida:
            datosDia.estado === 'laborado' ? datosDia.desplazamientoDiaSalida : undefined,
          horaSalida: datosDia.estado === 'laborado' ? datosDia.horaSalida : undefined,
          diasPagados: datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0,
          resumenTurno: datosDia.estado === 'laborado' ? datosDia.resumenTurno : undefined,
          horasOrdinarias: datosDia.horasOrdinarias,
          horasExtra: datosDia.horasExtra,
          esFeriado: esFeriadoActivo,
          nombreFeriado: nombreFeriadoActivo,
          estado: datosDia.estado,
          observaciones: datosDia.observaciones,
          rolRegistrador: trabajadorActual.rol,
          actualizadoEn: new Date().toISOString()
        };
      } else {
        const nuevoRegistro: RegistroDiario = {
          id: `registro-${Date.now()}`,
          idEmpleado: datosDia.idEmpleado,
          fecha: datosDia.fecha,
          estado: datosDia.estado,
          planta: datosDia.estado === 'laborado' ? datosDia.planta : undefined,
          horaEntrada: datosDia.estado === 'laborado' ? datosDia.horaEntrada : undefined,
          desplazamientoDiaSalida:
            datosDia.estado === 'laborado' ? datosDia.desplazamientoDiaSalida : undefined,
          horaSalida: datosDia.estado === 'laborado' ? datosDia.horaSalida : undefined,
          diasPagados: datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0,
          resumenTurno: datosDia.estado === 'laborado' ? datosDia.resumenTurno : undefined,
          horasOrdinarias: datosDia.horasOrdinarias,
          horasExtra: datosDia.horasExtra,
          esFeriado: esFeriadoActivo,
          nombreFeriado: nombreFeriadoActivo,
          observaciones: datosDia.observaciones,
          rolRegistrador: trabajadorActual.rol,
          actualizadoEn: new Date().toISOString()
        };
        registrosActualizados = [...registrosDiarios, nuevoRegistro];
      }

      alActualizarRegistros(registrosActualizados);

      const trabajadorObjetivo = trabajadoresEquipo.find(
        (item) => item.id === datosDia.idEmpleado
      );
      const textoEstado = datosDia.estado === 'laborado' ? 'Laboró' : 'Descanso';
      const diasPagadosValor =
        datosDia.estado === 'laborado' ? (datosDia.diasPagados ?? 1) : 0;

      agregarRegistroAuditoriaEquipo(
        'actualizado',
        datosDia.idEmpleado,
        trabajadorObjetivo?.nombre || 'Trabajador',
        `Ajuste de horario del ${datosDia.fecha}: ${textoEstado} (${diasPagadosValor}d, +${datosDia.horasExtra}h extra${esFeriadoActivo ? ', feriado' : ''}).`
      );
      mostrarToast({
        tipo: 'exito',
        titulo: 'Horas ajustadas',
        descripcion: `${trabajadorObjetivo?.nombre || 'Trabajador'} · ${textoEstado} (${datosDia.fecha}).`
      });
    },
    [
      alActualizarRegistros,
      registrosDiarios,
      trabajadorActual.rol,
      trabajadoresEquipo,
      agregarRegistroAuditoriaEquipo,
      mostrarToast
    ]
  );

  const alCrearDescuentosEquipo = useCallback(
    (nuevosDescuentos: DescuentoPlanilla[]) => {
      if (!alActualizarDescuentos || nuevosDescuentos.length === 0) return;
      alActualizarDescuentos([...nuevosDescuentos, ...descuentos]);

      if (nuevosDescuentos.length === 1) {
        const unico = nuevosDescuentos[0];
        const trabajadorObjetivo = trabajadoresEquipo.find(
          (item) => item.id === unico.idEmpleado
        );
        agregarRegistroAuditoriaEquipo(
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
            trabajadoresEquipo.find((trab) => trab.id === item.idEmpleado)?.nombre ||
            'Trabajador'
        )
        .slice(0, 3)
        .join(', ');
      const sufijo =
        nuevosDescuentos.length > 3 ? ` y ${nuevosDescuentos.length - 3} más` : '';

      agregarRegistroAuditoriaEquipo(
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
    [
      alActualizarDescuentos,
      descuentos,
      trabajadoresEquipo,
      agregarRegistroAuditoriaEquipo,
      moneda,
      mostrarToast
    ]
  );

  const alEliminarDescuentoEquipo = useCallback(
    (descuentoAEliminar: DescuentoPlanilla) => {
      if (!alActualizarDescuentos) return;
      alActualizarDescuentos(descuentos.filter((item) => item.id !== descuentoAEliminar.id));
      const trabajadorObjetivo = trabajadoresEquipo.find(
        (item) => item.id === descuentoAEliminar.idEmpleado
      );
      agregarRegistroAuditoriaEquipo(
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
    [
      alActualizarDescuentos,
      descuentos,
      trabajadoresEquipo,
      agregarRegistroAuditoriaEquipo,
      moneda,
      mostrarToast
    ]
  );

  const alPublicarAvisoEquipo = useCallback(
    (nuevoAviso: ComunicadoAviso) => {
      if (!alActualizarMensajes) return;
      alActualizarMensajes([nuevoAviso, ...mensajes]);
    },
    [alActualizarMensajes, mensajes]
  );

  const alEliminarAvisoEquipo = useCallback(
    (idAviso: string) => {
      if (!alActualizarMensajes) return;
      alActualizarMensajes(mensajes.filter((aviso) => aviso.id !== idAviso));
    },
    [alActualizarMensajes, mensajes]
  );

  const usaContenedorFijo =
    seccionActiva === 'inicio' ||
    seccionActiva === 'catorcena' ||
    (esAdministrador && (seccionActiva === 'descuentos' || seccionActiva === 'mensajes')) ||
    (seccionActiva === 'equipo_planilla' && !trabajadorEquipoSeleccionado);

  return (
    <div
      ref={referenciaRaizTablero}
      className="flex flex-1 min-h-0 overflow-hidden select-none font-sans"
    >
      <NavegacionLateralTrabajador
        trabajadorActual={trabajadorActual}
        seccionActiva={seccionActiva}
        estaCajonAbierto={estaCajonAbierto}
        alSeleccionarSeccion={navegarASeccionTrabajador}
        alCerrarCajon={alCerrarCajon}
        alSolicitarSalida={alSolicitarSalida}
        alAbrirFotoPerfil={abrirFotoTrabajador}
        alSubirFotoPerfil={alSubirFotoPerfil}
        cantidadDescuentos={descuentosSinVer.length}
        cantidadMensajes={mensajesSinVer.length}
        tieneMensajeUrgente={mensajesSinVer.some((aviso) => aviso.esUrgente)}
        registroHoyCompletado={Boolean(registroHoyExistente)}
      />

      <div
        ref={referenciaContenedorDesplazamiento}
        className={`flex-1 min-w-0 min-h-0 px-2.5 sm:px-6 ${
          usaContenedorFijo
            ? 'pt-2 pb-[64px] sm:pb-3 overflow-hidden flex flex-col'
            : 'pt-3 pb-[84px] sm:pb-16 overflow-y-auto overscroll-contain'
        }`}
      >
        <div
          className={`w-full mx-auto ${
            usaContenedorFijo
              ? seccionActiva === 'catorcena'
                ? 'max-w-3xl flex-1 min-h-0 flex flex-col'
                : 'max-w-2xl flex-1 min-h-0 flex flex-col'
              : 'max-w-4xl'
          }`}
        >
          <EscenarioSincronizado
            claveActiva={
              seccionActiva === 'equipo_planilla' && trabajadorEquipoSeleccionado
                ? `equipo_planilla:${trabajadorEquipoSeleccionado.id}`
                : seccionActiva
            }
            obtenerDireccion={(clavePrevia, claveSiguiente) => {
              const previaId = clavePrevia.split(':')[0] as IdSeccionTrabajador;
              const siguienteId = claveSiguiente.split(':')[0] as IdSeccionTrabajador;
              if (
                previaId === 'equipo_planilla' &&
                siguienteId === 'equipo_planilla' &&
                clavePrevia !== claveSiguiente
              ) {
                return claveSiguiente.includes(':') ? 'adelante' : 'atras';
              }
              return obtenerDireccionEscenarioTrabajador(previaId, siguienteId);
            }}
            clasesCss={usaContenedorFijo ? 'flex-1 min-h-0 flex flex-col' : 'w-full'}
          >
            {(clavePantallaVisible) => {
              if (
                esAdministrador &&
                clavePantallaVisible.startsWith('equipo_planilla:')
              ) {
                const idBuscado = clavePantallaVisible.slice('equipo_planilla:'.length);
                const colaboradorObjetivo = companerosGestionPersonal.find(
                  (item) => item.id === idBuscado
                );
                if (colaboradorObjetivo) {
                  return (
                    <VistaDetalleTrabajador
                      trabajador={colaboradorObjetivo}
                      periodo={periodoAutomaticoInicio}
                      diasCatorcena={diasCatorcenaInicio}
                      registrosDiarios={registrosDiarios}
                      descuentos={descuentos}
                      fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                      plantas={plantas}
                      moneda={moneda}
                      ocultarMontos={true}
                      etiquetaVolver="Volver a Personal"
                      alVolver={volverDesdeTrabajadorEquipo}
                      alGuardarRegistroDia={alGuardarRegistroDiaEquipo}
                      fotoPreviaPerfil={fotoEquipoPrevia}
                      alAbrirFoto={abrirFotoEquipo}
                      alCerrarFoto={cerrarFotoEquipo}
                    />
                  );
                }
              }

              const pantallaVisible = clavePantallaVisible.split(':')[0] as IdSeccionTrabajador;
              return (
              <>
                {/* PANTALLA 0: MENÚ PRINCIPAL (INICIO) */}
                {pantallaVisible === 'inicio' && (
                  <VistaInicioTrabajador
                    trabajadorActual={trabajadorActual}
                    moneda={moneda}
                    periodo={periodoAutomaticoInicio}
                    diasCatorcena={diasCatorcenaInicio}
                    registrosDiarios={registrosDiarios}
                    diasTrabajados={estadisticasInicio.cantidadDias}
                    totalHorasExtra={estadisticasInicio.horasExtra}
                    pagoRegular={estadisticasInicio.pagoRegular}
                    pagoHorasExtra={estadisticasInicio.pagoHorasExtra}
                    netoEstimadoPeriodo={netoInicio}
                    totalDescuentosPeriodo={totalDescuentosInicio}
                    cantidadDescuentosPeriodo={descuentosPeriodoActualTrabajador.length}
                    alAbrirDescuentos={() => {
                      if (esAdministrador) setSubTabDescuentos('aplicados');
                      navegarASeccionTrabajador('descuentos');
                    }}
                    alAbrirCatorcena={() => navegarASeccionTrabajador('catorcena')}
                    alAbrirFotoPerfil={abrirFotoTrabajador}
                    alSubirFotoPerfil={alSubirFotoPerfil}
                  />
                )}

                {/* PANTALLA 1: REGISTRAR DÍA (formulario o bloqueo hasta mañana) */}
                {pantallaVisible === 'registrar' && (
                  <FormularioRegistroDiario
                    fechaRegistro={fechaRegistro}
                    registroGuardadoHoy={
                      mostrarModalExitoGuardado ? undefined : registroHoyExistente
                    }
                    estadoRegistro={estadoRegistro}
                    horaEntradaRegistro={horaEntradaRegistro}
                    desplazamientoDiaSalidaRegistro={desplazamientoDiaSalidaRegistro}
                    horaSalidaRegistro={horaSalidaRegistro}
                    esFeriadoRegistro={esFeriadoAutorizadoHoy}
                    plantas={plantas}
                    plantaRegistro={plantaRegistro}
                    alCambiarPlanta={setPlantaRegistro}
                    observacionesRegistro={observacionesRegistro}
                    imagenesRegistro={imagenesRegistro}
                    alCambiarEstado={setEstadoRegistro}
                    alCambiarHorario={(entrada, desplazamiento, salida) => {
                      setHoraEntradaRegistro(entrada);
                      setDesplazamientoDiaSalidaRegistro(desplazamiento);
                      setHoraSalidaRegistro(salida);
                    }}
                    alCambiarObservaciones={setObservacionesRegistro}
                    alCambiarImagenes={setImagenesRegistro}
                    alEnviarFormulario={alGuardarFormularioDiario}
                    alVolverInicio={() => navegarASeccionTrabajador('inicio')}
                  />
                )}

                {/* PANTALLA 2: MI CATORCENA (visualización fija de 14 días con total en encabezado) */}
                {pantallaVisible === 'catorcena' && (
                  <div
                    data-interfaz-menu="true"
                    className="flex-1 min-h-0 flex flex-col tarjeta-industrial border border-blue-400/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(59,130,246,0.3)]"
                  >
                    {/* Encabezado compacto con período a la izquierda y Total neto a la derecha */}
                    <div className="shrink-0 px-3 py-2 border-b border-blue-400/25 bg-gradient-to-r from-blue-500/20 via-indigo-500/10 to-transparent flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-black text-xs sm:text-sm text-white leading-tight truncate">
                          Detalle de mis 14 días
                        </h4>
                        <p className="text-[10px] sm:text-xs text-blue-300 font-semibold mt-0.5 tabular-nums truncate">
                          {periodoAutomaticoInicio.etiqueta}
                        </p>
                      </div>

                      <div className="shrink-0 text-right px-3 py-1.5 rounded-xl tarjeta-cristal-hero border border-emerald-100/85">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-50 block leading-none">
                          Total
                        </span>
                        <span
                          className="text-sm sm:text-base font-black text-white tabular-nums whitespace-nowrap block mt-0.5 leading-none drop-shadow-sm notranslate"
                          translate="no"
                        >
                          {formatearMoneda(estadisticasInicio.totalAPagar, moneda)}
                        </span>
                      </div>
                    </div>

                    {/* Cabecera fija de columnas */}
                    <div className="shrink-0 grid grid-cols-[20%_12%_18%_18%_11%_21%] sm:grid-cols-[18%_15%_19%_16%_10%_22%] items-center bg-black/30 text-[8.5px] sm:text-[10px] font-black uppercase tracking-normal sm:tracking-wider text-blue-200/90 border-b border-blue-400/20 py-1.5 px-1">
                      <span className="px-0.5">Día</span>
                      <span className="text-center">Fecha</span>
                      <span className="text-center">
                        <span className="sm:hidden">Ubic.</span>
                        <span className="hidden sm:inline">Ubicación</span>
                      </span>
                      <span className="text-center">Estado</span>
                      <span className="text-center">Extra</span>
                      <span className="px-0.5 text-right">Total</span>
                    </div>

                    {/* 14 filas distribuidas de forma fija en una sola pantalla */}
                    <div className="flex-1 min-h-0 grid grid-rows-[repeat(14,minmax(0,1fr))] divide-y divide-slate-800/90 text-slate-300">
                      {diasCatorcenaInicio.map((fechaIso) => {
                        const [anio, mes, diaNumero] = fechaIso.split('-');
                        const fechaCorta = `${diaNumero}/${mes}`;
                        const fechaTexto = `${diaNumero}/${mes}/${anio}`;
                        const indiceDia = new Date(
                          Number(anio),
                          Number(mes) - 1,
                          Number(diaNumero)
                        ).getDay();
                        const nombreDia = DIAS_SEMANA_ESPANOL[indiceDia];

                        const registro = registrosDiarios.find(
                          (item) =>
                            item.idEmpleado === trabajadorActual.id &&
                            item.fecha === fechaIso
                        );
                        const esDescansoAutomatico = !registro && fechaIso < fechaRegistro;
                        const puedeInspeccionar = Boolean(registro) || esDescansoAutomatico;
                        const esLaborado = registro?.estado === 'laborado';
                        const ganancia = calcularGananciaRegistroDiario(
                          trabajadorActual,
                          registro
                        );
                        const horasExtra = ganancia.horasExtra;
                        const subtotal = ganancia.subtotal;

                        return (
                          <div
                            key={fechaIso}
                            role={puedeInspeccionar ? 'button' : undefined}
                            tabIndex={puedeInspeccionar ? 0 : undefined}
                            onClick={() => {
                              if (puedeInspeccionar) setFechaReporteInspeccionado(fechaIso);
                            }}
                            onKeyDown={(evento) => {
                              if (
                                puedeInspeccionar &&
                                (evento.key === 'Enter' || evento.key === ' ')
                              ) {
                                evento.preventDefault();
                                setFechaReporteInspeccionado(fechaIso);
                              }
                            }}
                            className={`grid grid-cols-[20%_12%_18%_18%_11%_21%] sm:grid-cols-[18%_15%_19%_16%_10%_22%] items-center px-1 min-h-0 ${
                              esLaborado ? 'bg-white/[0.04]' : 'bg-black/20 text-slate-400'
                            } ${puedeInspeccionar ? 'hover:bg-blue-500/15 cursor-pointer transition-colors' : ''}`}
                          >
                            <span
                              className="px-0.5 font-bold text-white text-[10px] sm:text-xs truncate notranslate"
                              translate="no"
                            >
                              {nombreDia}
                            </span>

                            <span className="text-center text-slate-400 font-mono text-[9.5px] sm:text-[11px] tabular-nums truncate">
                              <span className="sm:hidden">{fechaCorta}</span>
                              <span className="hidden sm:inline">{fechaTexto}</span>
                            </span>

                            <div className="flex items-center justify-center min-w-0 px-0.5">
                              {registro?.planta ? (
                                <span
                                  title={registro.planta}
                                  className="inline-flex items-center justify-center w-full max-w-[78px] sm:max-w-[96px] h-[20px] sm:h-[22px] px-1 rounded bg-teal-500/15 border border-teal-500/40 text-teal-200 text-[8.5px] sm:text-[10px] font-bold leading-none"
                                >
                                  <span className="truncate">{registro.planta}</span>
                                </span>
                              ) : (
                                <span className="text-slate-600 text-[9px]">-</span>
                              )}
                            </div>

                            <div className="flex items-center justify-center min-w-0 px-0.5">
                              {registro ? (
                                <span
                                  className={`inline-flex items-center justify-center w-full max-w-[74px] sm:max-w-[82px] h-[20px] sm:h-[22px] px-1 rounded border text-[8.5px] sm:text-[10px] font-bold leading-none whitespace-nowrap ${
                                    registro.estado === 'laborado'
                                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 shadow-[0_0_8px_-3px_rgba(16,185,129,0.7)]'
                                      : registro.estado === 'descanso'
                                        ? 'bg-red-500/20 border-red-400/65 text-red-300 shadow-[0_0_8px_-3px_rgba(239,68,68,0.65)]'
                                        : 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                                  }`}
                                >
                                  {registro.estado === 'laborado'
                                    ? ganancia.diasPagados !== 1 && ganancia.diasPagados > 0
                                      ? `×${ganancia.diasPagados}`
                                      : 'Laboró'
                                    : registro.estado === 'descanso'
                                      ? 'Descanso'
                                      : 'Perm.'}
                                </span>
                              ) : esDescansoAutomatico ? (
                                <span className="inline-flex items-center justify-center w-full max-w-[74px] sm:max-w-[82px] h-[20px] sm:h-[22px] px-1 rounded border text-[8.5px] sm:text-[10px] font-bold leading-none whitespace-nowrap bg-red-500/20 border-red-400/65 text-red-300 shadow-[0_0_8px_-3px_rgba(239,68,68,0.65)]">
                                  Descanso
                                </span>
                              ) : (
                                <span className="text-slate-600 text-[9px]">-</span>
                              )}
                            </div>

                            <div className="flex items-center justify-center font-mono tabular-nums min-w-0">
                              {horasExtra > 0 ? (
                                <span className="inline-flex items-center justify-center w-[34px] sm:w-[38px] h-[20px] sm:h-[22px] rounded bg-amber-500/15 border border-amber-400/40 font-bold text-amber-300 text-[9px] sm:text-[10px] leading-none">
                                  +{horasExtra}h
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center w-[34px] sm:w-[38px] h-[20px] sm:h-[22px] text-center text-slate-600 font-semibold text-[9px] sm:text-[10px] leading-none">
                                  0h
                                </span>
                              )}
                            </div>

                            <span
                              className="px-0.5 text-right font-extrabold text-emerald-300 whitespace-nowrap text-[9.5px] sm:text-xs tabular-nums truncate notranslate"
                              translate="no"
                            >
                              {subtotal > 0 ? formatearMoneda(subtotal, moneda) : '-'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PANTALLA 3 (ADMIN): GESTIÓN DE PERSONAL (planilla operativa del equipo y ajuste de horas) */}
                {esAdministrador && pantallaVisible === 'equipo_planilla' && (
                  <VistaTrabajadores
                    trabajadores={companerosGestionPersonal}
                    registrosDiarios={registrosDiarios}
                    diasCatorcena={diasCatorcenaInicio}
                    alSeleccionarTrabajador={abrirTrabajadorEquipo}
                    varianteTema="ambar"
                  />
                )}

                {/* PANTALLA 4: DESCUENTOS (Admin: Asignar + Descuentos Aplicados | Trabajador: Mis Descuentos) */}
                {pantallaVisible === 'descuentos' &&
                  (esAdministrador ? (
                    <div
                      data-interfaz-menu="true"
                      className="w-full flex-1 min-h-0 flex flex-col gap-2.5 max-w-2xl mx-auto"
                    >
                      {/* Selector de 2 desgloses de Descuentos */}
                      <div className="shrink-0 grid grid-cols-2 gap-1.5 p-1 rounded-xl tarjeta-industrial border border-red-400/45 shadow-sm">
                        <button
                          type="button"
                          onClick={() => setSubTabDescuentos('asignar')}
                          className={`relative z-10 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            subTabDescuentos === 'asignar'
                              ? 'text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {subTabDescuentos === 'asignar' && (
                            <motion.span
                              layoutId="subtab-descuentos-admin"
                              transition={RESORTE_INDICADOR}
                              className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-red-500 to-red-600 shadow-[0_4px_12px_-3px_rgba(239,68,68,0.75)]"
                            />
                          )}
                          <BadgePercent className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Asignar Descuentos</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSubTabDescuentos('aplicados')}
                          className={`relative z-10 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            subTabDescuentos === 'aplicados'
                              ? 'text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {subTabDescuentos === 'aplicados' && (
                            <motion.span
                              layoutId="subtab-descuentos-admin"
                              transition={RESORTE_INDICADOR}
                              className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-red-500 to-red-600 shadow-[0_4px_12px_-3px_rgba(239,68,68,0.75)]"
                            />
                          )}
                          <Inbox className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Descuentos Aplicados</span>
                          {descuentosPeriodoActualTrabajador.length > 0 && (
                            <span
                              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center tabular-nums shrink-0 ${
                                descuentosSinVer.length > 0
                                  ? 'bg-red-600 text-white shadow-[0_0_8px_rgba(220,38,38,0.85)]'
                                  : subTabDescuentos === 'aplicados'
                                    ? 'bg-white/20 text-white'
                                    : 'bg-red-500/20 text-red-300 border border-red-400/40'
                              }`}
                            >
                              {descuentosSinVer.length > 0
                                ? descuentosSinVer.length
                                : descuentosPeriodoActualTrabajador.length}
                            </span>
                          )}
                        </button>
                      </div>

                      {subTabDescuentos === 'asignar' ? (
                        <VistaDescuentos
                          trabajadores={trabajadoresEquipo}
                          descuentos={descuentos}
                          periodo={periodoAutomaticoInicio}
                          diasCatorcena={diasCatorcenaInicio}
                          moneda={moneda}
                          patronActual={trabajadorActual}
                          alCrearDescuentos={alCrearDescuentosEquipo}
                          alEliminarDescuento={alEliminarDescuentoEquipo}
                        />
                      ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 pb-2">
                          <VistaDescuentosTrabajador
                            descuentosTrabajador={descuentosDelTrabajador}
                            periodo={periodoAutomaticoInicio}
                            diasCatorcena={diasCatorcenaInicio}
                            idTrabajador={trabajadorActual.id}
                            moneda={moneda}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <VistaDescuentosTrabajador
                      descuentosTrabajador={descuentosDelTrabajador}
                      periodo={periodoAutomaticoInicio}
                      diasCatorcena={diasCatorcenaInicio}
                      idTrabajador={trabajadorActual.id}
                      moneda={moneda}
                    />
                  ))}

                {/* PANTALLA 5: MENSAJES (Admin: Enviar Mensajes + Mensajes del Jefe | Trabajador: Bandeja de entrada) */}
                {pantallaVisible === 'mensajes' &&
                  (esAdministrador ? (
                    <div
                      data-interfaz-menu="true"
                      className="w-full flex-1 min-h-0 flex flex-col gap-2.5 max-w-2xl mx-auto"
                    >
                      {/* Selector de 2 desgloses de Mensajes */}
                      <div className="shrink-0 grid grid-cols-2 gap-1.5 p-1 rounded-xl tarjeta-industrial border border-violet-400/35 shadow-sm">
                        <button
                          type="button"
                          onClick={() => setSubTabMensajes('enviar')}
                          className={`relative z-10 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            subTabMensajes === 'enviar'
                              ? 'text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {subTabMensajes === 'enviar' && (
                            <motion.span
                              layoutId="subtab-mensajes-admin"
                              transition={RESORTE_INDICADOR}
                              className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_4px_12px_-3px_rgba(139,92,246,0.75)]"
                            />
                          )}
                          <Send className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Enviar Mensajes</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSubTabMensajes('recibidos')}
                          className={`relative z-10 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            subTabMensajes === 'recibidos'
                              ? 'text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {subTabMensajes === 'recibidos' && (
                            <motion.span
                              layoutId="subtab-mensajes-admin"
                              transition={RESORTE_INDICADOR}
                              className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_4px_12px_-3px_rgba(139,92,246,0.75)]"
                            />
                          )}
                          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Mensajes del Jefe</span>
                          {mensajesDelJefe.length > 0 && (
                            <span
                              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center tabular-nums shrink-0 ${
                                mensajesSinVer.length > 0
                                  ? 'bg-red-600 text-white shadow-[0_0_8px_rgba(220,38,38,0.85)]'
                                  : subTabMensajes === 'recibidos'
                                    ? 'bg-white/20 text-white'
                                    : 'bg-violet-500/25 text-violet-200 border border-violet-400/40'
                              }`}
                            >
                              {mensajesSinVer.length > 0
                                ? mensajesSinVer.length
                                : mensajesDelJefe.length}
                            </span>
                          )}
                        </button>
                      </div>

                      {subTabMensajes === 'enviar' ? (
                        <VistaMensajes
                          patronActual={trabajadorActual}
                          empleados={todosLosEmpleados}
                          trabajadores={companerosParaMensajes}
                          mensajes={mensajesEnviadosAdmin}
                          alActualizarMensajes={(lista) => alActualizarMensajes?.(lista)}
                          alPublicarAviso={alPublicarAvisoEquipo}
                          alEliminarAviso={alEliminarAvisoEquipo}
                          tituloEncabezado="Mensajes Enviados"
                        />
                      ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 pb-2 space-y-3">
                          <div className="p-3.5 rounded-2xl tarjeta-industrial border border-violet-400/45 shadow-[0_8px_24px_-10px_rgba(139,92,246,0.45)] flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-violet-500/25 border border-violet-300/65 flex items-center justify-center text-violet-200 shrink-0 shadow-sm">
                              <MessageSquare className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-base font-black text-white tracking-tight leading-tight">
                                Mensajes Enviados por el Patrón
                              </h3>
                              <p className="text-xs text-violet-200/90 mt-0.5">
                                Comunicados dirigidos a ti o a todo el personal.
                              </p>
                            </div>
                          </div>

                          {mensajesDelJefe.length > 0 ? (
                            <motion.div
                              variants={VARIANTE_CONTENEDOR_STAGGER}
                              initial="oculto"
                              animate="visible"
                              className="space-y-3"
                            >
                              {mensajesDelJefe.map((aviso) => (
                                <motion.div
                                  key={aviso.id}
                                  variants={VARIANTE_ITEM_STAGGER}
                                  className={`p-4 rounded-2xl border space-y-2 shadow-md ${
                                    aviso.esUrgente
                                      ? 'bg-red-500/22 backdrop-blur-xl border-red-400/85 shadow-[0_10px_28px_-8px_rgba(248,113,113,0.55)]'
                                      : 'tarjeta-industrial border-violet-400/40'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {aviso.esUrgente && (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-gradient-to-r from-red-500 to-rose-500 text-white uppercase animacion-impulso-escala shadow-sm">
                                          Urgente
                                        </span>
                                      )}
                                      <h4 className="font-bold text-white text-sm sm:text-base">
                                        <TextoCascadaPalabras
                                          texto={aviso.titulo}
                                          retrasoEntrePalabrasMs={35}
                                        />
                                      </h4>
                                    </div>
                                    <span className="text-[11px] text-violet-200 font-mono font-semibold shrink-0">
                                      {aviso.fecha}
                                    </span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                                    {aviso.contenido}
                                  </p>
                                  <div className="text-[11px] text-slate-300 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                                    <span>
                                      Enviado por:{' '}
                                      <strong className="text-violet-200">
                                        {aviso.nombreRemitente}
                                      </strong>
                                    </span>
                                    <span className="text-[10px] bg-violet-500/20 border border-violet-400/40 px-2 py-0.5 rounded-md text-violet-200 font-semibold shrink-0">
                                      {aviso.idsDestinatarios === 'todos'
                                        ? 'Para todo el equipo'
                                        : 'Mensaje directo'}
                                    </span>
                                  </div>
                                </motion.div>
                              ))}
                            </motion.div>
                          ) : (
                            <EstadoVacioIlustrado
                              Icono={MessageSquare}
                              titulo="Sin mensajes del jefe"
                              descripcion="No tienes avisos enviados por el patrón en este momento."
                              acento="violet"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div data-interfaz-menu="true" className="space-y-4">
                      <div className="p-3.5 rounded-2xl tarjeta-industrial border border-violet-400/45 shadow-[0_8px_24px_-10px_rgba(139,92,246,0.45)] flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-violet-500/25 border border-violet-300/65 flex items-center justify-center text-violet-200 shrink-0 shadow-sm">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base sm:text-lg font-black text-white tracking-tight leading-tight">
                            Mensajes y Avisos
                          </h3>
                          <p className="text-xs text-violet-200/90 mt-0.5">
                            Mensajes dirigidos a ti o a todo el equipo de trabajo.
                          </p>
                        </div>
                      </div>

                      {misMensajes.length > 0 ? (
                        <motion.div
                          variants={VARIANTE_CONTENEDOR_STAGGER}
                          initial="oculto"
                          animate="visible"
                          className="space-y-3"
                        >
                          {misMensajes.map((aviso) => (
                            <motion.div
                              key={aviso.id}
                              variants={VARIANTE_ITEM_STAGGER}
                              className={`p-4 rounded-2xl border space-y-2 shadow-md ${
                                aviso.esUrgente
                                  ? 'bg-red-500/22 backdrop-blur-xl border-red-400/85 shadow-[0_10px_28px_-8px_rgba(248,113,113,0.55)]'
                                  : 'tarjeta-industrial border-violet-400/40'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {aviso.esUrgente && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-gradient-to-r from-red-500 to-rose-500 text-white uppercase animacion-impulso-escala shadow-sm">
                                      Urgente
                                    </span>
                                  )}
                                  <h4 className="font-bold text-white text-sm sm:text-base">
                                    <TextoCascadaPalabras
                                      texto={aviso.titulo}
                                      retrasoEntrePalabrasMs={35}
                                    />
                                  </h4>
                                </div>
                                <span className="text-[11px] text-violet-300 font-mono font-semibold shrink-0">
                                  {aviso.fecha}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                                {aviso.contenido}
                              </p>
                              <div className="text-[11px] text-slate-300 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                                <span>
                                  Enviado por:{' '}
                                  <strong className="text-violet-300">
                                    {aviso.nombreRemitente}
                                  </strong>
                                  {aviso.rolRemitente === 'administrador' && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-300 text-[9.5px] font-bold uppercase">
                                      Admin
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] bg-violet-500/15 border border-violet-400/30 px-2 py-0.5 rounded-md text-violet-200 font-semibold shrink-0">
                                  {aviso.idsDestinatarios === 'todos'
                                    ? 'Para todo el equipo'
                                    : 'Mensaje personal'}
                                </span>
                              </div>
                            </motion.div>
                          ))}
                        </motion.div>
                      ) : (
                        <EstadoVacioIlustrado
                          Icono={MessageSquare}
                          titulo="Sin mensajes pendientes"
                          descripcion="No tienes mensajes o convocatorias publicadas en este momento."
                          acento="violet"
                        />
                      )}
                    </div>
                  ))}
              </>
              );
            }}
          </EscenarioSincronizado>
        </div>
      </div>

      {/* Modal foto de perfil ampliada */}
      <ModalVisorFotoPerfil
        urlFoto={fotoPreviaPerfil || ''}
        nombre={trabajadorActual.nombre}
        subtitulo={trabajadorActual.puesto}
        pieDescriptivo="Fotografía de tu perfil · A&M Industrial"
        acentoColor="esmeralda"
        alCerrar={cerrarFotoTrabajador}
      />

      {/* Modal de detalle del día guardado (fotos + descripción + horas) */}
      {fechaReporteInspeccionado && (
        <ModalDetalleReporte
          nombreTrabajador={trabajadorActual.nombre}
          fechaIso={fechaReporteInspeccionado}
          registro={
            registrosDiarios.find(
              (item) =>
                item.idEmpleado === trabajadorActual.id &&
                item.fecha === fechaReporteInspeccionado
            ) ??
            (fechaReporteInspeccionado < fechaRegistro
              ? {
                  id: `auto-desc-${trabajadorActual.id}-${fechaReporteInspeccionado}`,
                  idEmpleado: trabajadorActual.id,
                  fecha: fechaReporteInspeccionado,
                  estado: 'descanso',
                  diasPagados: 0,
                  horasOrdinarias: 0,
                  horasExtra: 0,
                  observaciones: 'Descanso automático por falta de registro en el día',
                  rolRegistrador: trabajadorActual.rol,
                  actualizadoEn: ''
                }
              : undefined)
          }
          alCerrar={() => setFechaReporteInspeccionado(null)}
        />
      )}

      {/* Pequeña ventana centrada al guardar registro: sin resumen; al tocar regresa al menú principal */}
      <ModalAnimado
        estaAbierto={mostrarModalExitoGuardado}
        alCerrar={() => {
          setMostrarModalExitoGuardado(false);
          navegarASeccionTrabajador('inicio');
        }}
        etiquetaAria="Registro guardado con éxito"
        clasesContenedor="w-full max-w-xs"
      >
        <motion.div
          onClick={() => {
            setMostrarModalExitoGuardado(false);
            navegarASeccionTrabajador('inicio');
          }}
          {...PROPS_PULSO_TACTIL}
          className="w-full bg-gradient-to-b from-emerald-950/60 via-slate-900 to-slate-950 border border-emerald-400/70 rounded-3xl p-6 shadow-[0_20px_50px_-10px_rgba(16,185,129,0.55)] text-center space-y-3 cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.75, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/35 to-teal-500/25 border border-emerald-400/70 flex items-center justify-center shadow-[0_0_20px_-4px_rgba(16,185,129,0.65)]"
          >
            <CheckCircle2 className="w-8 h-8 text-emerald-300" />
          </motion.div>
          <h3 className="text-base font-black text-white leading-snug">
            Su registro se guardó con éxito
          </h3>
          <p className="text-xs font-bold text-emerald-300">
            Toca para volver al menú principal
          </p>
        </motion.div>
      </ModalAnimado>
    </div>
  );
};
