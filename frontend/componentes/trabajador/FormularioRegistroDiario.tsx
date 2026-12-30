import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EstadoJornada, ImagenReporteDiario, PlantaTrabajo, RegistroDiario } from '../../tipos';
import { formatearFechaHumana, MESES_ESPANOL } from '../../dominio/fechasCatorcena';
import { obtenerFeriadoGuatemala } from '../../dominio/feriadosGuatemala';
import {
  eliminarDataUrlImagenReporte,
  obtenerDataUrlImagenReporte
} from '../../servicios/almacenamientoMultimedia';
import { cargarBlobUrlFotoPrivada } from '../../servicios/clienteApi';
import { ImagenReportePrivada } from '../compartidos/ImagenReportePrivada';
import {
  calcularDesgloseTurno,
  formatearHora12h,
  obtenerHorarioSugeridoHabitual,
  sumarDiasIso
} from '../../dominio/motorReglasTurnos';
import {
  MAXIMO_IMAGENES_REPORTE_DIARIO,
  procesarArchivoImagenReporte
} from '../../dominio/procesamientoImagenes';
import { TextoDecodificado } from '../compartidos/TextoAnimado';
import { ProgresoCargaMultimedia } from '../compartidos/ComponentesEstadoUX';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR
} from '../../dominio/configuracionMotion';
import { SelectorColumnaHora } from './SelectorColumnaHora';
import {
  AlertTriangle,
  Calendar,
  CalendarHeart,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Factory,
  FileText,
  Home,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Save,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn
} from 'lucide-react';

interface PropiedadesFormularioRegistroDiario {
  /** Fecha local estricta de hoy (YYYY-MM-DD) */
  fechaRegistro: string;
  /** Registro diario ya guardado para el día de hoy (bloquea duplicados hasta mañana) */
  registroGuardadoHoy?: RegistroDiario;
  /** Estado laboral seleccionado ('laborado' | 'descanso') */
  estadoRegistro: 'laborado' | 'descanso';
  /** Hora entera de entrada (0..23) o null si aún no se ha marcado */
  horaEntradaRegistro: number | null;
  /** Días de desplazamiento hacia la salida (0 = hoy, 1 = mañana) */
  desplazamientoDiaSalidaRegistro: number;
  /** Hora entera de salida (0..23) o null si aún no se ha marcado */
  horaSalidaRegistro: number | null;
  /** Indica si administración activó hoy como Feriado / Asueto de Guatemala */
  esFeriadoRegistro: boolean;
  /** Catálogo de plantas configuradas por administración */
  plantas: PlantaTrabajo[];
  /** Planta o lugar de trabajo seleccionado */
  plantaRegistro: string;
  /** Actualiza la planta seleccionada */
  alCambiarPlanta: (planta: string) => void;
  /** Descripción escrita del trabajo realizado */
  observacionesRegistro: string;
  /** Lista de fotografías adjuntas (1..10) */
  imagenesRegistro: ImagenReporteDiario[];
  /** Actualiza el estado del día */
  alCambiarEstado: (estado: 'laborado' | 'descanso') => void;
  /** Actualiza entrada, desplazamiento de día y hora de salida */
  alCambiarHorario: (
    horaEntrada: number | null,
    desplazamientoDia: number,
    horaSalida: number | null
  ) => void;
  /** Actualiza la descripción de actividades */
  alCambiarObservaciones: (observaciones: string) => void;
  /** Actualiza la galería de imágenes adjuntas */
  alCambiarImagenes: (imagenes: ImagenReporteDiario[]) => void;
  /** Envía el formulario validado hacia el almacenamiento */
  alEnviarFormulario: (evento: React.FormEvent) => void;
  /** Regresa al menú principal del trabajador */
  alVolverInicio?: () => void;
}

/**
 * Formulario de registro diario exclusivo del Trabajador (rol trabajador).
 * - Fecha bloqueada estrictamente al día actual (sin ayer ni mañana).
 * - Solicita marcar hora real de entrada y hora real de salida.
 * - Si ya existe registro para hoy, bloquea el formulario hasta el siguiente día.
 */
export const FormularioRegistroDiario: React.FC<PropiedadesFormularioRegistroDiario> = ({
  fechaRegistro,
  registroGuardadoHoy,
  estadoRegistro,
  horaEntradaRegistro,
  desplazamientoDiaSalidaRegistro,
  horaSalidaRegistro,
  esFeriadoRegistro,
  plantas,
  plantaRegistro,
  alCambiarPlanta,
  observacionesRegistro,
  imagenesRegistro,
  alCambiarEstado,
  alCambiarHorario,
  alCambiarObservaciones,
  alCambiarImagenes,
  alEnviarFormulario,
  alVolverInicio
}) => {
  const referenciaSelectorArchivo = useRef<HTMLInputElement | null>(null);
  const referenciaCampoDescripcion = useRef<HTMLTextAreaElement | null>(null);
  const [procesandoImagenes, setProcesandoImagenes] = useState(false);
  const [progresoImagenes, setProgresoImagenes] = useState<{
    porcentaje: number;
    etiqueta: string;
  } | null>(null);
  const [avisoImagenes, setAvisoImagenes] = useState<string | null>(null);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const [fotoEnZoom, setFotoEnZoom] = useState<{ url: string; nombre: string } | null>(
    null
  );
  const [panelPlantaAbierto, setPanelPlantaAbierto] = useState(false);
  const [panelHorarioAbierto, setPanelHorarioAbierto] = useState<
    'entrada' | 'salida' | null
  >(null);

  // Ajusta automáticamente el alto del campo de descripción desde 2 líneas iniciales según el contenido
  useEffect(() => {
    const elementoCampo = referenciaCampoDescripcion.current;
    if (!elementoCampo) return;
    elementoCampo.style.height = 'auto';
    elementoCampo.style.height = `${elementoCampo.scrollHeight}px`;
  }, [observacionesRegistro]);

  const feriadoCalendario = useMemo(
    () => obtenerFeriadoGuatemala(fechaRegistro),
    [fechaRegistro]
  );

  const horarioHabitual = useMemo(
    () => obtenerHorarioSugeridoHabitual(fechaRegistro),
    [fechaRegistro]
  );

  const horarioCompletoMarcado =
    horaEntradaRegistro !== null && horaSalidaRegistro !== null;

  const resultadoTurno = useMemo(() => {
    if (!horarioCompletoMarcado) return null;
    return calcularDesgloseTurno(
      fechaRegistro,
      horaEntradaRegistro,
      desplazamientoDiaSalidaRegistro,
      horaSalidaRegistro,
      { esFeriado: esFeriadoRegistro }
    );
  }, [
    horarioCompletoMarcado,
    fechaRegistro,
    horaEntradaRegistro,
    desplazamientoDiaSalidaRegistro,
    horaSalidaRegistro,
    esFeriadoRegistro
  ]);

  const todasLasHorasDia = useMemo(
    () => Array.from({ length: 24 }, (_vacio, indice) => indice),
    []
  );

  const horasSalidaDisponibles = useMemo(() => {
    if (desplazamientoDiaSalidaRegistro > 0) {
      return todasLasHorasDia;
    }
    if (horaEntradaRegistro === null) {
      return [];
    }
    return todasLasHorasDia.filter((hora) => hora > horaEntradaRegistro);
  }, [desplazamientoDiaSalidaRegistro, horaEntradaRegistro, todasLasHorasDia]);

  const alAlternarPanelHorario = (objetivo: 'entrada' | 'salida') => {
    if (panelHorarioAbierto === objetivo) {
      setPanelHorarioAbierto(null);
      return;
    }
    if (objetivo === 'salida') {
      if (horaEntradaRegistro === 23) {
        if (desplazamientoDiaSalidaRegistro === 0) {
          alCambiarHorario(horaEntradaRegistro, 1, horaSalidaRegistro);
        }
      } else if (horaSalidaRegistro === null && desplazamientoDiaSalidaRegistro !== 0) {
        alCambiarHorario(horaEntradaRegistro, 0, null);
      }
    }
    setPanelHorarioAbierto(objetivo);
  };

  const espaciosDisponibles = Math.max(
    0,
    MAXIMO_IMAGENES_REPORTE_DIARIO - imagenesRegistro.length
  );
  const alcanzoLimiteFotos = imagenesRegistro.length >= MAXIMO_IMAGENES_REPORTE_DIARIO;

  const alSeleccionarImagenes = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const entradaArchivo = evento.target;
    const listaArchivos = entradaArchivo.files;
    if (!listaArchivos || listaArchivos.length === 0) return;

    const archivos = Array.from(listaArchivos);

    if (espaciosDisponibles <= 0) {
      entradaArchivo.value = '';
      setAvisoImagenes(
        `Ya alcanzaste el límite máximo de ${MAXIMO_IMAGENES_REPORTE_DIARIO} imágenes para este día.`
      );
      return;
    }

    let archivosPorProcesar = archivos;
    let cantidadOmitidos = 0;
    if (archivos.length > espaciosDisponibles) {
      archivosPorProcesar = archivos.slice(0, espaciosDisponibles);
      cantidadOmitidos = archivos.length - espaciosDisponibles;
    }

    setProcesandoImagenes(true);
    setAvisoImagenes(null);
    setErrorValidacion(null);
    setProgresoImagenes({
      porcentaje: 12,
      etiqueta: `Preparando ${archivosPorProcesar.length} fotografía${archivosPorProcesar.length === 1 ? '' : 's'}...`
    });

    try {
      const procesadas: ImagenReporteDiario[] = [];
      const erroresProcesamiento: string[] = [];

      for (let indice = 0; indice < archivosPorProcesar.length; indice += 1) {
        const archivo = archivosPorProcesar[indice];
        const porcentajeActual = Math.round(
          ((indice + 0.5) / archivosPorProcesar.length) * 100
        );
        setProgresoImagenes({
          porcentaje: porcentajeActual,
          etiqueta: `Procesando imagen ${indice + 1} de ${archivosPorProcesar.length}`
        });
        try {
          const objetoImagen = await procesarArchivoImagenReporte(archivo);
          procesadas.push(objetoImagen);
        } catch (errorCapturado) {
          erroresProcesamiento.push(
            errorCapturado instanceof Error
              ? errorCapturado.message
              : `No se pudo procesar "${archivo.name}".`
          );
        }
        setProgresoImagenes({
          porcentaje: Math.round(((indice + 1) / archivosPorProcesar.length) * 100),
          etiqueta: `Procesando imagen ${indice + 1} de ${archivosPorProcesar.length}`
        });
      }

      if (procesadas.length > 0) {
        alCambiarImagenes(
          [...imagenesRegistro, ...procesadas].slice(0, MAXIMO_IMAGENES_REPORTE_DIARIO)
        );
      }

      if (cantidadOmitidos > 0 || erroresProcesamiento.length > 0) {
        const mensajesAviso: string[] = [];
        if (cantidadOmitidos > 0) {
          mensajesAviso.push(
            `El límite es de ${MAXIMO_IMAGENES_REPORTE_DIARIO} imágenes por día; se omitieron ${cantidadOmitidos} archivo(s) adicional(es).`
          );
        }
        if (erroresProcesamiento.length > 0) {
          mensajesAviso.push(erroresProcesamiento[0]);
        }
        setAvisoImagenes(mensajesAviso.join(' '));
      }
    } finally {
      entradaArchivo.value = '';
      setProcesandoImagenes(false);
      setProgresoImagenes(null);
    }
  };

  const alQuitarImagen = (idImagen: string) => {
    alCambiarImagenes(imagenesRegistro.filter((imagen) => imagen.id !== idImagen));
    setAvisoImagenes(null);
    void eliminarDataUrlImagenReporte(idImagen);
  };

  const alAbrirZoomImagen = async (imagen: ImagenReporteDiario) => {
    const esRutaPrivadaApi = Boolean(imagen.urlRespaldo?.startsWith('/api/datos/fotos/'));
    const imagenInicial = esRutaPrivadaApi
      ? imagen.urlMiniatura
      : imagen.urlRespaldo || imagen.urlMiniatura;
    setFotoEnZoom({ url: imagenInicial, nombre: imagen.nombreArchivo });
    const imagenCompleta = await obtenerDataUrlImagenReporte(imagen.id);
    if (imagenCompleta) {
      setFotoEnZoom({ url: imagenCompleta, nombre: imagen.nombreArchivo });
      return;
    }
    if (esRutaPrivadaApi && imagen.urlRespaldo) {
      const blobUrl = await cargarBlobUrlFotoPrivada(imagen.urlRespaldo);
      if (blobUrl) {
        setFotoEnZoom({ url: blobUrl, nombre: imagen.nombreArchivo });
      }
    }
  };

  const alValidarYEnviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const tieneDescripcion = observacionesRegistro.trim().length > 0;
    const tieneFotografias = imagenesRegistro.length > 0;

    if (estadoRegistro === 'descanso') {
      if (!tieneDescripcion) {
        setErrorValidacion(
          'Debes escribir una descripción o motivo de descanso para guardar.'
        );
        return;
      }
      setErrorValidacion(null);
      alEnviarFormulario(evento);
      return;
    }

    if (plantas.length > 0 && !plantaRegistro.trim()) {
      setErrorValidacion(
        'Debes seleccionar el lugar del trabajo (planta) donde laboraste hoy.'
      );
      return;
    }

    if (horaEntradaRegistro === null || horaSalidaRegistro === null) {
      setErrorValidacion(
        'Debes marcar tanto tu hora de entrada como tu hora de salida reales para registrar la jornada.'
      );
      return;
    }
    if (!resultadoTurno || !resultadoTurno.esRangoValido) {
      setErrorValidacion('La hora de salida debe ser posterior a la hora de entrada.');
      return;
    }

    if (!tieneDescripcion && !tieneFotografias) {
      setErrorValidacion(
        'La descripción del trabajo realizado y al menos 1 fotografía son obligatorias para guardar tu registro diario.'
      );
      return;
    }
    if (!tieneDescripcion) {
      setErrorValidacion(
        'Debes escribir la descripción del trabajo realizado (no puede quedar vacía).'
      );
      return;
    }
    if (!tieneFotografias) {
      setErrorValidacion(
        'Debes adjuntar al menos 1 fotografía de tu jornada (no puede quedar vacío).'
      );
      return;
    }

    setErrorValidacion(null);
    alEnviarFormulario(evento);
  };

  const [anioTexto, mesTexto, diaTexto] = fechaRegistro.split('-');
  const fechaNumericaVisible = `${diaTexto}/${mesTexto}/${anioTexto}`;
  const fechaHoyHumana = formatearFechaHumana(fechaRegistro);
  const fechaMananaHumana = formatearFechaHumana(sumarDiasIso(fechaRegistro, 1));
  const nombreMesHoy = (MESES_ESPANOL[Number(mesTexto) - 1] || '').toLowerCase();
  const fechaLargaCompletaHoy = `${fechaHoyHumana.nombreDia} ${Number(diaTexto)} de ${nombreMesHoy}`;

  // Ventana de bloqueo cuando el usuario vuelve a entrar a Registrar Día el mismo día
  if (registroGuardadoHoy) {
    return (
      <div className="min-h-[65dvh] flex items-center justify-center py-4">
        <div
          data-interfaz-menu="true"
          className="w-full max-w-md tarjeta-industrial border border-emerald-400/60 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(16,185,129,0.45)] text-center space-y-5 animacion-impulso-escala"
        >
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 border border-emerald-400/70 flex items-center justify-center shadow-[0_0_20px_-4px_rgba(16,185,129,0.65)]">
            <ShieldCheck className="w-9 h-9 text-emerald-300" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-black text-emerald-200 uppercase tracking-wider">
              <Lock className="w-3.5 h-3.5" />
              <span>Registro Bloqueado</span>
            </span>

            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Ya se guardó tu registro de hoy
            </h3>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              No es posible volver a marcar registro el día de hoy.{' '}
              <strong className="text-emerald-300">
                Hasta el día de mañana se habilitará nuevamente esta opción.
              </strong>
            </p>
          </div>

          {alVolverInicio && (
            <button
              type="button"
              onClick={alVolverInicio}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white font-black text-sm inline-flex items-center justify-center gap-2 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] transition-all cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Volver al Menú Principal</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-interfaz-menu="true"
      className="tarjeta-industrial border border-slate-200/45 rounded-3xl p-5 sm:p-7 shadow-[0_16px_38px_-12px_rgba(248,250,252,0.22)] space-y-5 overflow-hidden"
    >
      <div className="border-b border-slate-200/30 pb-4 bg-gradient-to-r from-white/20 via-slate-300/12 to-[#050d24]/70 -mx-5 sm:-mx-7 -mt-5 sm:-mt-7 px-5 sm:px-7 pt-5">
        <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-white/35 to-slate-300/20 border border-white/65 flex items-center justify-center text-white shrink-0 shadow-sm">
            <Calendar className="w-4 h-4" />
          </div>
          <span className="animacion-mascara-ascenso-envoltura">
            <span className="animacion-mascara-ascenso">Registro Diario de Trabajo</span>
          </span>
        </h3>
      </div>

      <form onSubmit={alValidarYEnviar} noValidate className="space-y-5">
        {/* Fecha de la jornada actual */}
        <div>
          <label className="block text-xs font-bold text-slate-100 uppercase mb-1.5">
            Fecha de la Jornada
          </label>
          <div className="w-full bg-white/[0.08] backdrop-blur-md border border-slate-200/45 rounded-xl px-4 py-3 shadow-sm">
            <p className="text-sm font-black text-white">{fechaLargaCompletaHoy}</p>
            <p className="text-[11px] font-mono text-slate-200 font-semibold tabular-nums mt-0.5">
              <TextoDecodificado texto={fechaNumericaVisible} duracionMs={400} />
            </p>
          </div>
        </div>

        {/* Estado del día con layoutId spring pill: únicamente Laborado o Descanso */}
        <div>
          <label className="block text-xs font-bold text-emerald-200 uppercase mb-1.5">
            Estado del Día
          </label>
          <div className="p-1 rounded-xl bg-black/30 border border-slate-200/30">
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'laborado', etiqueta: 'Laborado' },
                  { id: 'descanso', etiqueta: 'Descanso' }
                ] as { id: Extract<EstadoJornada, 'laborado' | 'descanso'>; etiqueta: string }[]
              ).map((opcion) => {
                const activo = estadoRegistro === opcion.id;
                return (
                  <button
                    key={opcion.id}
                    type="button"
                    onClick={() => {
                      setErrorValidacion(null);
                      alCambiarEstado(opcion.id);
                    }}
                    className={`relative z-10 p-2.5 rounded-lg text-xs font-black transition-colors duration-200 cursor-pointer active:scale-95 ${
                      activo
                        ? 'text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {activo && (
                      <motion.span
                        layoutId="estado-dia-trabajador"
                        transition={RESORTE_INDICADOR}
                        className={`absolute inset-0 -z-10 rounded-lg shadow-md ${
                          opcion.id === 'laborado'
                            ? 'bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] shadow-[0_4px_12px_-3px_rgba(16,185,129,0.5)]'
                            : 'bg-gradient-to-r from-[#ef4444] via-[#f43f5e] to-[#e11d48] shadow-[0_4px_12px_-3px_rgba(239,68,68,0.5)]'
                        }`}
                      />
                    )}
                    {opcion.etiqueta}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Feriado y horario únicamente cuando el día es Laborado */}
        {estadoRegistro === 'laborado' && (
          <>
            {/* Aviso informativo de Día Feriado / Asueto activado por Patrón (solo lectura para trabajador) */}
            {esFeriadoRegistro && (
              <div className="rounded-2xl bg-violet-500/22 border border-violet-400/70 p-3.5 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-500 border border-violet-300 text-white flex items-center justify-center shrink-0">
                  <CalendarHeart className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-white">
                        Feriado / Asueto Activado por Administración
                      </span>
                      {feriadoCalendario && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/40 border border-violet-300/70 text-white font-bold">
                          {feriadoCalendario.nombre}
                        </span>
                      )}
                    </div>
                  </div>
              </div>
            )}

            {/* Selección obligatoria de Planta / Lugar del Trabajo */}
            <div
              className={`space-y-2.5 p-4 rounded-2xl bg-white/[0.04] border transition-colors duration-200 ${
                plantaRegistro
                  ? 'border-teal-400/55 shadow-[0_8px_24px_-12px_rgba(20,184,166,0.45)]'
                  : 'border-slate-700/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-teal-300 flex items-center gap-1.5">
                  <Factory className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span>Lugar del Trabajo *</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                    plantaRegistro
                      ? 'bg-teal-500/20 border-teal-400/60 text-teal-200'
                      : 'bg-slate-800/90 border-slate-600/70 text-slate-300'
                  }`}
                >
                  {plantaRegistro ? (
                    <>
                      <Check className="w-2.5 h-2.5 text-teal-300 shrink-0" />
                      <span>Listo</span>
                    </>
                  ) : (
                    'Pendiente'
                  )}
                </span>
              </div>

              <button
                type="button"
                aria-expanded={panelPlantaAbierto}
                onClick={() => {
                  setPanelHorarioAbierto(null);
                  setPanelPlantaAbierto((previo) => !previo);
                }}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all duration-200 cursor-pointer active:scale-[0.99] ${
                  panelPlantaAbierto
                    ? 'bg-teal-500/30 border-teal-300 text-white shadow-[0_0_18px_-4px_rgba(45,212,191,0.7)] ring-1 ring-teal-300/50'
                    : plantaRegistro
                      ? 'bg-gradient-to-r from-teal-500/25 via-teal-500/15 to-emerald-500/15 border-teal-400/80 text-white shadow-[0_6px_18px_-6px_rgba(20,184,166,0.55)] hover:border-teal-300'
                      : 'bg-slate-900/75 border-dashed border-teal-400/55 text-slate-200 hover:bg-slate-800/80 hover:border-teal-300/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                      plantaRegistro
                        ? 'bg-teal-400/25 border-teal-300/70 text-teal-200'
                        : 'bg-slate-800/90 border-teal-400/35 text-teal-300'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-teal-300/90 flex items-center gap-1 leading-none">
                      <span>Planta / Ubicación</span>
                      {plantaRegistro && <Check className="w-3 h-3 text-teal-300 shrink-0" />}
                    </span>
                    <span
                      className={`text-sm font-black block truncate mt-1 leading-tight ${
                        plantaRegistro ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {plantaRegistro || 'Elegir planta'}
                    </span>
                  </div>
                </div>
                <span
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                    plantaRegistro || panelPlantaAbierto
                      ? 'bg-teal-400/20 border-teal-300/50 text-teal-200'
                      : 'bg-white/[0.06] border-white/15 text-teal-300'
                  }`}
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      panelPlantaAbierto ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {panelPlantaAbierto && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: CURVA_EASING_SUAVE }}
                  className="p-2.5 rounded-xl bg-slate-900/95 border border-teal-500/40 space-y-2"
                >
                  {plantas.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {plantas.map((planta) => {
                        const seleccionada = plantaRegistro === planta.nombre;
                        return (
                          <button
                            key={planta.id}
                            type="button"
                            onClick={() => {
                              setErrorValidacion(null);
                              alCambiarPlanta(planta.nombre);
                              setPanelPlantaAbierto(false);
                            }}
                            className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-1.5 transition-all cursor-pointer ${
                              seleccionada
                                ? 'bg-gradient-to-r from-teal-500/30 to-emerald-500/25 border-teal-400 text-white shadow-[0_0_12px_-3px_rgba(20,184,166,0.65)]'
                                : 'bg-slate-950/90 border-slate-800 text-slate-200 hover:border-teal-500/50 hover:text-white'
                            }`}
                          >
                            <span className="truncate">{planta.nombre}</span>
                            {seleccionada && (
                              <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 text-center py-2">
                      Administración aún no ha configurado plantas disponibles.
                    </p>
                  )}
                </motion.div>
              )}
            </div>

            <div
              className={`space-y-4 p-4 rounded-2xl bg-white/[0.04] border transition-colors duration-200 animacion-escalon-1 ${
                horarioCompletoMarcado
                  ? 'border-sky-400/55 shadow-[0_8px_24px_-12px_rgba(56,189,248,0.45)]'
                  : 'border-slate-700/80'
              }`}
            >
            {/* Botones desplegables Entrada y Salida */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-sky-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>Horario de Entrada y Salida *</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border tabular-nums transition-colors ${
                    horarioCompletoMarcado
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-800/90 border-slate-600/70 text-slate-300'
                  }`}
                >
                  {horarioCompletoMarcado ? (
                    <>
                      <Check className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                      <span>Listo</span>
                    </>
                  ) : (
                    `${(horaEntradaRegistro !== null ? 1 : 0) + (horaSalidaRegistro !== null ? 1 : 0)}/2`
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  aria-expanded={panelHorarioAbierto === 'entrada'}
                  onClick={() => alAlternarPanelHorario('entrada')}
                  className={`p-3 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                    panelHorarioAbierto === 'entrada'
                      ? 'bg-sky-500/30 border-sky-300 text-white shadow-[0_0_16px_-4px_rgba(56,189,248,0.7)] ring-1 ring-sky-300/50'
                      : horaEntradaRegistro !== null
                        ? 'bg-gradient-to-br from-sky-500/25 to-cyan-500/15 border-sky-400/80 text-white shadow-[0_6px_16px_-6px_rgba(56,189,248,0.55)] hover:border-sky-300'
                        : 'bg-slate-900/75 border-dashed border-sky-400/55 text-slate-200 hover:bg-slate-800/80 hover:border-sky-300/80'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-sky-300/95 flex items-center gap-1 leading-none">
                      <span>Entrada</span>
                      {horaEntradaRegistro !== null && (
                        <Check className="w-3 h-3 text-sky-300 shrink-0" />
                      )}
                    </span>
                    <span
                      className={`text-[13px] font-black tabular-nums block whitespace-nowrap mt-1 leading-tight ${
                        horaEntradaRegistro !== null ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {horaEntradaRegistro !== null
                        ? formatearHora12h(horaEntradaRegistro)
                        : 'Elegir hora'}
                    </span>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      horaEntradaRegistro !== null || panelHorarioAbierto === 'entrada'
                        ? 'bg-sky-400/20 border-sky-300/50 text-sky-200'
                        : 'bg-white/[0.06] border-white/15 text-sky-300'
                    }`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        panelHorarioAbierto === 'entrada' ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  aria-expanded={panelHorarioAbierto === 'salida'}
                  onClick={() => alAlternarPanelHorario('salida')}
                  className={`p-3 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                    panelHorarioAbierto === 'salida'
                      ? 'bg-emerald-500/30 border-emerald-300 text-white shadow-[0_0_16px_-4px_rgba(52,211,153,0.7)] ring-1 ring-emerald-300/50'
                      : horaSalidaRegistro !== null
                        ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/15 border-emerald-400/80 text-white shadow-[0_6px_16px_-6px_rgba(16,185,129,0.55)] hover:border-emerald-300'
                        : 'bg-slate-900/75 border-dashed border-emerald-400/55 text-slate-200 hover:bg-slate-800/80 hover:border-emerald-300/80'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-emerald-300/95 flex items-center gap-1 leading-none">
                      <span>Salida</span>
                      {horaSalidaRegistro !== null && (
                        <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                      )}
                    </span>
                    <span
                      className={`text-[13px] font-black tabular-nums block whitespace-nowrap mt-1 leading-tight ${
                        horaSalidaRegistro !== null ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {horaSalidaRegistro !== null
                        ? `${formatearHora12h(horaSalidaRegistro)}${
                            desplazamientoDiaSalidaRegistro > 0 ? ' (+1d)' : ''
                          }`
                        : 'Elegir hora'}
                    </span>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      horaSalidaRegistro !== null || panelHorarioAbierto === 'salida'
                        ? 'bg-emerald-400/20 border-emerald-300/50 text-emerald-200'
                        : 'bg-white/[0.06] border-white/15 text-emerald-300'
                    }`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        panelHorarioAbierto === 'salida' ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Lista desplegable en página para Entrada */}
              {panelHorarioAbierto === 'entrada' && (
                <SelectorColumnaHora
                  tituloPanel="Hora de Entrada"
                  horasDisponibles={todasLasHorasDia}
                  horaSeleccionada={horaEntradaRegistro}
                  acentoColor="sky"
                  horaCentradoInicial={horarioHabitual.horaEntrada}
                  horaSugerida={horarioHabitual.horaEntrada}
                  alSeleccionarHora={(nuevaEntrada) => {
                    setErrorValidacion(null);
                    const salidaInvalidaMismoDia =
                      desplazamientoDiaSalidaRegistro === 0 &&
                      horaSalidaRegistro !== null &&
                      horaSalidaRegistro <= nuevaEntrada;
                    const nuevoDesplazamiento =
                      nuevaEntrada === 23
                        ? 1
                        : horaSalidaRegistro === null || salidaInvalidaMismoDia
                          ? 0
                          : desplazamientoDiaSalidaRegistro;
                    alCambiarHorario(
                      nuevaEntrada,
                      nuevoDesplazamiento,
                      salidaInvalidaMismoDia ? null : horaSalidaRegistro
                    );
                    setPanelHorarioAbierto(null);
                  }}
                  alCerrarPanel={() => setPanelHorarioAbierto(null)}
                />
              )}

              {/* Lista desplegable en página para Salida (filtrada > hora de entrada) */}
              {panelHorarioAbierto === 'salida' && (
                <SelectorColumnaHora
                  tituloPanel="Hora de Salida"
                  horasDisponibles={horasSalidaDisponibles}
                  horaSeleccionada={horaSalidaRegistro}
                  acentoColor="emerald"
                  horaCentradoInicial={
                    desplazamientoDiaSalidaRegistro === 0 ? horarioHabitual.horaSalida : 6
                  }
                  horaSugerida={
                    desplazamientoDiaSalidaRegistro === 0
                      ? horarioHabitual.horaSalida
                      : undefined
                  }
                  selectorDia={{
                    desplazamiento: desplazamientoDiaSalidaRegistro,
                    etiquetaMismoDia: `Hoy (${fechaHoyHumana.formatoCorto})`,
                    etiquetaDiaSiguiente: `Mañana (${fechaMananaHumana.formatoCorto})`,
                    mismoDiaDeshabilitado: horaEntradaRegistro === 23,
                    alCambiarDia: (nuevoDesplazamiento) => {
                      setErrorValidacion(null);
                      const salidaInvalidaMismoDia =
                        nuevoDesplazamiento === 0 &&
                        horaEntradaRegistro !== null &&
                        horaSalidaRegistro !== null &&
                        horaSalidaRegistro <= horaEntradaRegistro;
                      alCambiarHorario(
                        horaEntradaRegistro,
                        nuevoDesplazamiento,
                        salidaInvalidaMismoDia ? null : horaSalidaRegistro
                      );
                    }
                  }}
                  mensajeSinOpciones={
                    horaEntradaRegistro === null
                      ? {
                          texto:
                            'Primero marca tu hora de entrada para mostrar las horas de salida disponibles.',
                          textoAccion: 'Marcar Entrada',
                          alEjecutarAccion: () => setPanelHorarioAbierto('entrada')
                        }
                      : undefined
                  }
                  alSeleccionarHora={(nuevaSalida) => {
                    setErrorValidacion(null);
                    alCambiarHorario(
                      horaEntradaRegistro,
                      desplazamientoDiaSalidaRegistro,
                      nuevaSalida
                    );
                    setPanelHorarioAbierto(null);
                  }}
                  alCerrarPanel={() => setPanelHorarioAbierto(null)}
                />
              )}

              {/* Resumen directo de días y horas calculadas (solo cuando ambos horarios están asignados) */}
              {horarioCompletoMarcado && (
                <div
                  className={`p-2.5 rounded-xl border text-xs ${
                    resultadoTurno?.esRangoValido
                      ? 'bg-gradient-to-r from-emerald-500/22 via-slate-900/80 to-sky-500/22 border-emerald-400/65'
                      : 'bg-red-500/25 border-red-400/75'
                  }`}
                >
                  {resultadoTurno && resultadoTurno.esRangoValido ? (
                    <div
                      key={`${resultadoTurno.diasPagados}-${resultadoTurno.horasExtra}-${esFeriadoRegistro}`}
                      className="space-y-1.5 animacion-cambio-valor"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-sky-100">
                          {formatearHora12h(horaEntradaRegistro!)} &rarr;{' '}
                          {formatearHora12h(horaSalidaRegistro!)}
                          {desplazamientoDiaSalidaRegistro > 0 ? ' (Día sig.)' : ''}
                        </span>
                        <span className="font-black text-emerald-300 tabular-nums">
                          {resultadoTurno.diasPagados === 0.5
                            ? 'Medio día (0.5)'
                            : `${resultadoTurno.diasPagados} día${resultadoTurno.diasPagados === 1 ? '' : 's'}`}
                          {resultadoTurno.horasExtra > 0 && (
                            <span className="text-amber-300">
                              {' '}
                              + {resultadoTurno.horasExtra}h extra
                            </span>
                          )}
                        </span>
                      </div>
                      {resultadoTurno.segmentos.length > 0 && (
                        <div className="pt-1.5 border-t border-emerald-500/20 space-y-1">
                          {resultadoTurno.segmentos.map((segmento, indice) => (
                            <div
                              key={`${segmento.etiqueta}-${indice}`}
                              className="flex items-center justify-between gap-2 text-[11px] leading-snug"
                            >
                              <span className="text-slate-200">{segmento.etiqueta}</span>
                              <span
                                className={`font-bold tabular-nums shrink-0 ${
                                  segmento.dias > 0 ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {segmento.dias > 0
                                  ? segmento.dias === 1
                                    ? 'Día normal'
                                    : segmento.dias === 0.5
                                      ? 'Medio día'
                                      : `+${segmento.dias} días`
                                  : `+${segmento.horasExtra}h extra`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-red-200 font-semibold">
                      {resultadoTurno?.resumen}
                    </span>
                  )}
                </div>
              )}
            </div>
            </div>
          </>
        )}

        {/* Descripción obligatoria (en Descanso es el único campo requerido) */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="descripcion-diaria-trabajador"
              className="text-xs font-bold text-emerald-200 uppercase flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {estadoRegistro === 'descanso'
                  ? 'Descripción / Motivo del Descanso'
                  : 'Descripción del Trabajo Realizado'}
              </span>
            </label>
            {!observacionesRegistro.trim() && (
              <span className="text-[10px] font-black text-red-400 uppercase">
                * Obligatorio
              </span>
            )}
          </div>
          <textarea
            ref={referenciaCampoDescripcion}
            id="descripcion-diaria-trabajador"
            rows={2}
            required
            placeholder={
              estadoRegistro === 'descanso'
                ? 'Escribe una breve descripción de tu día de descanso...'
                : 'Describe las actividades de hoy (campo obligatorio)...'
            }
            value={observacionesRegistro}
            onChange={(evento) => {
              setErrorValidacion(null);
              alCambiarObservaciones(evento.target.value);
            }}
            className="w-full bg-slate-950 border border-emerald-500/40 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 resize-none overflow-hidden leading-snug"
          />
        </div>

        {/* Evidencia fotográfica obligatoria únicamente cuando se labora */}
        {estadoRegistro === 'laborado' && (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-950 to-sky-950/30 border border-sky-500/40 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold text-sky-200 uppercase flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span>Fotografías del Trabajo *</span>
              </label>

              <span
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold tabular-nums ${
                  alcanzoLimiteFotos
                    ? 'bg-amber-500/25 border-amber-400/75 text-amber-100'
                    : imagenesRegistro.length === 0
                      ? 'bg-red-500/30 border-red-400/80 text-red-100'
                      : 'bg-sky-500/25 border-sky-300/75 text-sky-100'
                }`}
              >
                {imagenesRegistro.length} / {MAXIMO_IMAGENES_REPORTE_DIARIO} fotos
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={referenciaSelectorArchivo}
                type="file"
                accept="image/*"
                multiple
                onChange={alSeleccionarImagenes}
                className="hidden"
              />

              <button
                type="button"
                disabled={alcanzoLimiteFotos || procesandoImagenes}
                onClick={() => referenciaSelectorArchivo.current?.click()}
                className={`w-full py-2.5 px-4 rounded-xl border text-xs flex items-center justify-center gap-2 transition-all ${
                  alcanzoLimiteFotos
                    ? 'bg-slate-900 border-slate-800 text-slate-500 font-bold cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#0284c7] via-[#0095ff] to-[#00b4d8] hover:from-[#0369a1] hover:via-[#0284c7] hover:to-[#0891b2] border-sky-300/65 text-white font-black shadow-[0_6px_16px_-4px_rgba(56,189,248,0.5)] cursor-pointer'
                }`}
              >
                {procesandoImagenes ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Procesando y comprimiendo fotos...</span>
                  </>
                ) : alcanzoLimiteFotos ? (
                  <span>Límite de {MAXIMO_IMAGENES_REPORTE_DIARIO} imágenes alcanzado</span>
                ) : (
                  <>
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      Agregar Imágenes ({espaciosDisponibles} disponible
                      {espaciosDisponibles === 1 ? '' : 's'})
                    </span>
                  </>
                )}
              </button>
            </div>

            <AnimatePresence>
              {progresoImagenes && (
                <ProgresoCargaMultimedia
                  porcentaje={progresoImagenes.porcentaje}
                  etiqueta={progresoImagenes.etiqueta}
                />
              )}
            </AnimatePresence>

            {avisoImagenes && (
              <div className="p-2.5 rounded-xl bg-amber-500/22 border border-amber-400/70 text-amber-100 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{avisoImagenes}</span>
              </div>
            )}

            {imagenesRegistro.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                {imagenesRegistro.map((imagen, indice) => (
                  <motion.div
                    key={imagen.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                    className="relative aspect-square rounded-xl bg-slate-900 border border-slate-700 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => alAbrirZoomImagen(imagen)}
                      className="w-full h-full cursor-pointer block focus:outline-none"
                      title="Toca para ampliar"
                    >
                      <ImagenReportePrivada
                        imagen={imagen}
                        alt={`Foto ${indice + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-white font-mono text-[9px] font-bold pointer-events-none">
                      {indice + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => alAbrirZoomImagen(imagen)}
                      aria-label={`Ampliar foto ${indice + 1}`}
                      className="absolute bottom-1 left-1 p-1 rounded-md bg-black/80 text-sky-300 cursor-pointer"
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => alQuitarImagen(imagen.id)}
                      aria-label={`Quitar foto ${indice + 1}`}
                      className="absolute top-1 right-1 p-1 rounded-md bg-red-600 hover:bg-red-500 text-white shadow cursor-pointer"
                      title="Quitar imagen"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}

        <AnimatePresence>
          {errorValidacion && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="p-3 rounded-xl bg-red-500/25 border border-red-400/75 text-red-100 text-xs font-semibold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <span>{errorValidacion}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="submit"
          {...(procesandoImagenes ? {} : PROPS_PULSO_TACTIL)}
          disabled={procesandoImagenes}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.55)] transition-all cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Guardar Mi Registro Diario</span>
        </motion.button>
      </form>

      {/* Visor rápido de fotografía individual con acercamiento Dolly & Zoom */}
      <ModalAnimado
        estaAbierto={Boolean(fotoEnZoom)}
        alCerrar={() => setFotoEnZoom(null)}
        etiquetaAria={fotoEnZoom?.nombre || 'Vista previa de fotografía'}
        clasesOverlay="bg-black/90 backdrop-blur-sm"
        clasesContenedor="w-full max-w-xl bg-slate-900 border border-sky-400/55 rounded-2xl p-3 space-y-2.5 shadow-[0_20px_50px_-15px_rgba(56,189,248,0.45)] overflow-hidden"
      >
        {fotoEnZoom && (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-sky-500/30 pb-2.5 bg-gradient-to-r from-sky-500/20 via-cyan-500/10 to-transparent -mx-3 -mt-3 px-3 pt-3">
              <span className="text-xs font-black text-white truncate">
                {fotoEnZoom.nombre}
              </span>
              <button
                type="button"
                onClick={() => setFotoEnZoom(null)}
                aria-label="Cerrar vista previa"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <motion.img
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: CURVA_EASING_SUAVE }}
              src={fotoEnZoom.url}
              alt={fotoEnZoom.nombre}
              className="w-full max-h-[70dvh] object-contain rounded-xl bg-slate-950 border border-sky-500/25"
            />
          </>
        )}
      </ModalAnimado>
    </div>
  );
};
