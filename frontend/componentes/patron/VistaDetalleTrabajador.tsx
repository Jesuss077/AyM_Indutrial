import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  DescuentoPlanilla,
  Empleado,
  EstadoJornada,
  MonedaPlanilla,
  PeriodoCatorcenal,
  PlantaTrabajo,
  RegistroDiario
} from '../../tipos';
import {
  DIAS_SEMANA_ESPANOL,
  formatearFechaHumana,
  formatearMoneda,
  obtenerFechaHoyIsoLocal
} from '../../dominio/fechasCatorcena';
import {
  calcularEstadisticasPeriodoTrabajador,
  calcularGananciaRegistroDiario,
  calcularTotalDescuentosPeriodoTrabajador
} from '../../dominio/calculosPlanilla';
import {
  calcularDesgloseTurno,
  formatearHora12h,
  obtenerHorarioPorDefectoFecha,
  obtenerHorarioSugeridoHabitual,
  sumarDiasIso
} from '../../dominio/motorReglasTurnos';
import { obtenerFeriadoGuatemala } from '../../dominio/feriadosGuatemala';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalDetalleReporte } from '../compartidos/ModalDetalleReporte';
import { ModalVisorFotoPerfil } from '../compartidos/ModalVisorFotoPerfil';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { TextoConteoMoneda } from '../compartidos/TextoAnimado';
import { SelectorColumnaHora } from '../trabajador/SelectorColumnaHora';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR
} from '../../dominio/configuracionMotion';
import {
  ArrowLeft,
  Banknote,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Factory,
  MapPin,
  X,
  ZoomIn
} from 'lucide-react';

/** Datos estructurados del formulario administrativo al guardar una jornada */
export interface DatosEdicionJornada {
  fecha: string;
  idEmpleado: string;
  planta?: string;
  horaEntrada?: number;
  desplazamientoDiaSalida?: number;
  horaSalida?: number;
  diasPagados?: number;
  resumenTurno?: string;
  horasOrdinarias: number;
  horasExtra: number;
  esFeriado?: boolean;
  estado: EstadoJornada;
  observaciones: string;
}

interface PropiedadesVistaDetalleTrabajador {
  /** Trabajador inspeccionado */
  trabajador: Empleado;
  /** Período catorcenal activo */
  periodo: PeriodoCatorcenal;
  /** Arreglo de 14 fechas ISO del período */
  diasCatorcena: string[];
  /** Todos los registros diarios del sistema */
  registrosDiarios: RegistroDiario[];
  /** Descuentos asignados en planilla */
  descuentos?: DescuentoPlanilla[];
  /** Fechas autorizadas globalmente como feriado por administración */
  fechasFeriadoAutorizadas?: string[];
  /** Catálogo de plantas configuradas por administración */
  plantas?: PlantaTrabajo[];
  /** Moneda activa en interfaz */
  moneda: MonedaPlanilla;
  /** Oculta tarifas salariales, descuentos y montos monetarios (usado para rol Administrador) */
  ocultarMontos?: boolean;
  /** Texto personalizado para el botón de retorno */
  etiquetaVolver?: string;
  /** Regresa al listado general de trabajadores */
  alVolver: () => void;
  /** Persiste los cambios realizados por administración sobre una jornada */
  alGuardarRegistroDia: (datos: DatosEdicionJornada) => void;
  /** Fotografía de perfil en vista previa ampliada */
  fotoPreviaPerfil: { url: string; nombre: string; puesto: string } | null;
  /** Abre el visor ampliado de foto */
  alAbrirFoto: (datos: { url: string; nombre: string; puesto: string }) => void;
  /** Cierra el visor ampliado de foto */
  alCerrarFoto: () => void;
}

const TODAS_LAS_HORAS_DIA = Array.from({ length: 24 }, (_vacio, indice) => indice);

/**
 * Vista de detalle catorcenal de un trabajador individual (rol Patrón).
 * Incluye tabla de 14 días, acceso directo a fotos y descripción del trabajo junto a sus horas extra,
 * resumen de evidencias de la catorcena y ajuste manual de turnos.
 */
export const VistaDetalleTrabajador: React.FC<PropiedadesVistaDetalleTrabajador> = ({
  trabajador,
  periodo,
  diasCatorcena,
  registrosDiarios,
  descuentos = [],
  fechasFeriadoAutorizadas = [],
  plantas = [],
  moneda,
  ocultarMontos = false,
  etiquetaVolver = 'Volver a Trabajadores',
  alVolver,
  alGuardarRegistroDia,
  fotoPreviaPerfil,
  alAbrirFoto,
  alCerrarFoto
}) => {
  const [jornadaEnEdicion, setJornadaEnEdicion] = useState<{
    fecha: string;
    idEmpleado: string;
    planta: string;
    horaEntrada: number;
    desplazamientoDiaSalida: number;
    horaSalida: number;
    esFeriado: boolean;
    estado: 'laborado' | 'descanso';
    observaciones: string;
  } | null>(null);
  const [panelPlantaAbierto, setPanelPlantaAbierto] = useState(false);
  const [panelHorarioAbierto, setPanelHorarioAbierto] = useState<'entrada' | 'salida' | null>(
    null
  );

  const referenciaCajaObservaciones = useRef<HTMLTextAreaElement | null>(null);

  const [estadoModalReporte, setEstadoModalReporte] = useState<{
    fechaIso: string;
    indiceImagenInicial: number | null;
  } | null>(null);

  useEffect(() => {
    const elemento = referenciaCajaObservaciones.current;
    if (!elemento || !jornadaEnEdicion) return;
    elemento.style.height = 'auto';
    elemento.style.height = `${elemento.scrollHeight}px`;
  }, [jornadaEnEdicion?.observaciones, jornadaEnEdicion?.fecha]);

  const estadisticasTrabajador = calcularEstadisticasPeriodoTrabajador(
    trabajador,
    diasCatorcena,
    registrosDiarios
  );
  const totalDescuentosTrabajador = calcularTotalDescuentosPeriodoTrabajador(
    trabajador.id,
    diasCatorcena,
    descuentos
  );
  const totalNetoAPagar = Math.max(0, estadisticasTrabajador.totalAPagar - totalDescuentosTrabajador);
  const salarioDiario = trabajador.salarioDiario || trabajador.tarifaPorHora * 8;
  const tarifaHoraExtra = Number(
    (trabajador.tarifaPorHora * (trabajador.multiplicadorHoraExtra || 1.0)).toFixed(2)
  );

  const desgloseEdicionTurno = useMemo(() => {
    if (!jornadaEnEdicion || jornadaEnEdicion.estado !== 'laborado') return null;
    return calcularDesgloseTurno(
      jornadaEnEdicion.fecha,
      jornadaEnEdicion.horaEntrada,
      jornadaEnEdicion.desplazamientoDiaSalida,
      jornadaEnEdicion.horaSalida,
      { esFeriado: jornadaEnEdicion.esFeriado }
    );
  }, [jornadaEnEdicion]);

  const horarioHabitualEdicion = useMemo(
    () =>
      jornadaEnEdicion
        ? obtenerHorarioSugeridoHabitual(jornadaEnEdicion.fecha)
        : { horaEntrada: 7, horaSalida: 17 },
    [jornadaEnEdicion?.fecha]
  );

  const fechaHoyIso = obtenerFechaHoyIsoLocal();

  const horasSalidaDisponibles = useMemo(() => {
    if (!jornadaEnEdicion) return [];
    if (jornadaEnEdicion.desplazamientoDiaSalida > 0) {
      return TODAS_LAS_HORAS_DIA;
    }
    return TODAS_LAS_HORAS_DIA.filter((hora) => hora > jornadaEnEdicion.horaEntrada);
  }, [jornadaEnEdicion?.desplazamientoDiaSalida, jornadaEnEdicion?.horaEntrada]);

  const cerrarEditorDia = () => {
    setJornadaEnEdicion(null);
    setPanelPlantaAbierto(false);
    setPanelHorarioAbierto(null);
  };

  const abrirEditorDia = (fechaIso: string, registro?: RegistroDiario) => {
    const feriadoAutorizado = fechasFeriadoAutorizadas.includes(fechaIso);
    const feriadoCalendario = obtenerFeriadoGuatemala(fechaIso);
    const esFeriadoInicial =
      typeof registro?.esFeriado === 'boolean'
        ? registro.esFeriado
        : feriadoAutorizado || Boolean(feriadoCalendario);
    const horarioDefecto = obtenerHorarioPorDefectoFecha(fechaIso, esFeriadoInicial);
    const tieneHorarioExplicito =
      typeof registro?.horaEntrada === 'number' && typeof registro?.horaSalida === 'number';
    const horaEntradaInicial = tieneHorarioExplicito
      ? (registro!.horaEntrada as number)
      : horarioDefecto.horaEntrada;
    const desplazamientoInicial = tieneHorarioExplicito
      ? registro!.desplazamientoDiaSalida ?? 0
      : horarioDefecto.desplazamientoDiaSalida;
    const horaSalidaInicial = tieneHorarioExplicito
      ? (registro!.horaSalida as number)
      : Math.min(22, horarioDefecto.horaSalida + Math.round(registro?.horasExtra ?? 0));

    setPanelPlantaAbierto(false);
    setPanelHorarioAbierto(null);
    setJornadaEnEdicion({
      fecha: fechaIso,
      idEmpleado: trabajador.id,
      planta: registro?.planta ?? '',
      horaEntrada: horaEntradaInicial,
      desplazamientoDiaSalida:
        horaEntradaInicial === 23 && desplazamientoInicial === 0 ? 1 : desplazamientoInicial,
      horaSalida: horaSalidaInicial,
      esFeriado: esFeriadoInicial,
      estado: registro ? (registro.estado === 'laborado' ? 'laborado' : 'descanso') : 'laborado',
      observaciones: registro?.observaciones ?? ''
    });
  };

  const alEnviarEdicionDia = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!jornadaEnEdicion) return;

    if (jornadaEnEdicion.estado !== 'laborado') {
      alGuardarRegistroDia({
        fecha: jornadaEnEdicion.fecha,
        idEmpleado: jornadaEnEdicion.idEmpleado,
        planta: undefined,
        horasOrdinarias: 0,
        horasExtra: 0,
        diasPagados: 0,
        esFeriado: jornadaEnEdicion.esFeriado,
        estado: jornadaEnEdicion.estado,
        observaciones: jornadaEnEdicion.observaciones
      });
      cerrarEditorDia();
      return;
    }

    const desglose = calcularDesgloseTurno(
      jornadaEnEdicion.fecha,
      jornadaEnEdicion.horaEntrada,
      jornadaEnEdicion.desplazamientoDiaSalida,
      jornadaEnEdicion.horaSalida,
      { esFeriado: jornadaEnEdicion.esFeriado }
    );
    if (!desglose.esRangoValido) return;

    alGuardarRegistroDia({
      fecha: jornadaEnEdicion.fecha,
      idEmpleado: jornadaEnEdicion.idEmpleado,
      planta: jornadaEnEdicion.planta.trim() || undefined,
      horaEntrada: jornadaEnEdicion.horaEntrada,
      desplazamientoDiaSalida: jornadaEnEdicion.desplazamientoDiaSalida,
      horaSalida: jornadaEnEdicion.horaSalida,
      diasPagados: desglose.diasPagados,
      resumenTurno: desglose.resumen,
      horasOrdinarias: desglose.horasOrdinariasEquivalentes,
      horasExtra: desglose.horasExtra,
      esFeriado: jornadaEnEdicion.esFeriado,
      estado: 'laborado',
      observaciones: jornadaEnEdicion.observaciones
    });
    cerrarEditorDia();
  };

  const registroReporteActivo = estadoModalReporte
    ? registrosDiarios.find(
        (item) =>
          item.idEmpleado === trabajador.id && item.fecha === estadoModalReporte.fechaIso
      )
    : undefined;

  const fotosExistentesEdicion = jornadaEnEdicion
    ? registrosDiarios.find(
        (item) => item.idEmpleado === trabajador.id && item.fecha === jornadaEnEdicion.fecha
      )?.imagenes || []
    : [];

  return (
    <div className="space-y-3 max-w-xl mx-auto pb-8 select-none">
      {/* Barra superior de retorno */}
      <div className="flex items-center justify-between tarjeta-industrial border border-sky-500/35 rounded-2xl p-2.5 shadow-sm animacion-escalon-1">
        <button
          type="button"
          onClick={alVolver}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-100 hover:text-white bg-white/[0.08] hover:bg-white/[0.14] border border-sky-500/30 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-sky-400" />
          <span>{etiquetaVolver}</span>
        </button>
      </div>

      {/* Tarjeta de perfil y Resumen / Total a Pagar */}
      <div className="tarjeta-industrial border border-sky-500/35 rounded-2xl p-3 sm:p-3.5 space-y-3 shadow-[0_12px_30px_-12px_rgba(56,189,248,0.25)] animacion-escalon-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() =>
              alAbrirFoto({
                url: trabajador.fotoPerfil,
                nombre: trabajador.nombre,
                puesto: trabajador.puesto
              })
            }
            className="relative group cursor-pointer shrink-0 text-left"
            title="Toca para ver la foto completa"
            aria-label={`Ver fotografía de ${trabajador.nombre}`}
          >
            <ImagenAvatar
              origenUrl={trabajador.fotoPerfil}
              textoAlternativo={trabajador.nombre}
              clasesCss="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-indigo-500 shadow-md"
            />
            <span className="absolute -bottom-1 -right-1 bg-slate-900 border border-slate-700 text-indigo-400 p-0.5 rounded-full shadow">
              <ZoomIn className="w-2.5 h-2.5" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate animacion-enfoque-suave">
                {trabajador.nombre}
              </h2>
              {trabajador.rol === 'administrador' && (
                <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[9px] font-black uppercase tracking-wide text-sky-300 leading-none">
                  Admin
                </span>
              )}
            </div>
            {ocultarMontos ? (
              <p className="text-xs font-medium text-sky-200/85 mt-1 truncate">
                {trabajador.puesto}
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs tabular-nums">
                <span className="text-slate-300 whitespace-nowrap">
                  Por día:{' '}
                  <strong className="text-emerald-400 font-extrabold">
                    {formatearMoneda(salarioDiario, moneda)}
                  </strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  &bull;
                </span>
                <span className="text-slate-300 whitespace-nowrap">
                  Hora extra:{' '}
                  <strong className="text-amber-300 font-extrabold">
                    {formatearMoneda(tarifaHoraExtra, moneda)}/h
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {ocultarMontos ? (
          <div className="bg-gradient-to-r from-[#00b894]/90 via-[#10d98b]/85 to-[#06b6d4]/90 border border-emerald-200/75 rounded-xl px-3.5 py-3 flex items-center justify-between gap-3 shadow-[0_10px_24px_-8px_rgba(16,185,129,0.4)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/20 border border-white/35 flex items-center justify-center text-white shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wider font-extrabold text-white block leading-tight">
                  Asistencia y Horas
                </span>
                <span className="block text-[10px] font-semibold text-teal-50/90 truncate mt-0.5">
                  {periodo.etiqueta}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-white/20 border border-white/35 text-white text-xs font-black whitespace-nowrap">
                {estadisticasTrabajador.cantidadDias} d
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-400/25 border border-amber-300/65 text-amber-200 text-xs font-black whitespace-nowrap">
                +{estadisticasTrabajador.horasExtra}h
              </span>
            </div>
          </div>
        ) : (
          <div className="tarjeta-cristal-hero border border-emerald-100/85 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/20 border border-white/35 flex items-center justify-center text-white shrink-0 shadow-inner">
                <Banknote className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span
                  className="text-xs uppercase tracking-wider font-black text-white block leading-tight notranslate"
                  translate="no"
                >
                  Total a Pagar
                </span>
                {totalDescuentosTrabajador > 0 && (
                  <span className="block text-[10.5px] font-extrabold text-red-100 tabular-nums mt-0.5">
                    Desc. -{formatearMoneda(totalDescuentosTrabajador, moneda)}
                  </span>
                )}
              </div>
            </div>

            <span
              className="text-xl sm:text-2xl font-black text-white tabular-nums whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)] notranslate"
              translate="no"
            >
              <TextoConteoMoneda
                monto={totalNetoAPagar}
                moneda={moneda}
                duracionMs={650}
              />
            </span>
          </div>
        )}
      </div>

      {/* Tabla de 14 días ordenada (toca cualquier día para ver fotos y descripción) */}
      <div className="tarjeta-industrial border border-sky-500/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(56,189,248,0.25)]">
        <div className="p-2.5 bg-gradient-to-r from-sky-500/20 via-cyan-500/10 to-transparent border-b border-sky-500/30 flex items-center justify-between gap-2">
          <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-sky-300" />
            <span>14 Días Catorcenales</span>
          </h3>
          <span className="text-[10px] text-sky-200 font-semibold">
            Toca un día para ver detalle
          </span>
        </div>

        <div className="w-full">
          <table className="w-full text-left table-fixed">
            <thead className="bg-black/30 text-[8.5px] sm:text-[9.5px] uppercase tracking-normal sm:tracking-wider font-black text-sky-200/90 border-b border-sky-500/25">
              <tr>
                <th
                  className={`py-2 pl-1.5 pr-0.5 ${
                    ocultarMontos ? 'w-[22%] sm:w-[20%]' : 'w-[20%] sm:w-[18%]'
                  }`}
                >
                  Día
                </th>
                <th
                  className={`py-2 px-0.5 text-center ${
                    ocultarMontos ? 'w-[15%] sm:w-[18%]' : 'w-[12%] sm:w-[15%]'
                  }`}
                >
                  Fecha
                </th>
                <th
                  className={`py-2 px-0.5 text-center ${
                    ocultarMontos ? 'w-[25%] sm:w-[26%]' : 'w-[18%] sm:w-[19%]'
                  }`}
                >
                  <span className="sm:hidden">Ubic.</span>
                  <span className="hidden sm:inline">Ubicación</span>
                </th>
                <th
                  className={`py-2 px-0.5 text-center ${
                    ocultarMontos ? 'w-[22%] sm:w-[20%]' : 'w-[18%] sm:w-[16%]'
                  }`}
                >
                  Estado
                </th>
                <th
                  className={`py-2 px-0.5 text-center ${
                    ocultarMontos ? 'w-[16%] sm:w-[16%] pr-1.5' : 'w-[11%] sm:w-[10%]'
                  }`}
                >
                  Extra
                </th>
                {!ocultarMontos && (
                  <th className="py-2 pl-0.5 pr-1.5 text-right w-[21%] sm:w-[22%]">Total</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {diasCatorcena.map((fechaIso) => {
                const [anio, mes, diaNumero] = fechaIso.split('-');
                const fechaCorta = `${diaNumero}/${mes}`;
                const fechaLegible = `${diaNumero}/${mes}/${anio}`;
                const indiceDia = new Date(
                  Number(anio),
                  Number(mes) - 1,
                  Number(diaNumero)
                ).getDay();
                const nombreDia = DIAS_SEMANA_ESPANOL[indiceDia];

                const registro = registrosDiarios.find(
                  (item) => item.idEmpleado === trabajador.id && item.fecha === fechaIso
                );
                const ganancia = calcularGananciaRegistroDiario(trabajador, registro);
                const horasExtra = ganancia.horasExtra;
                const subtotal = ganancia.subtotal;

                const feriadoCalendarioFila = obtenerFeriadoGuatemala(fechaIso);
                const esFeriadoFila = Boolean(registro?.esFeriado || feriadoCalendarioFila);

                return (
                  <tr
                    key={fechaIso}
                    onClick={() =>
                      setEstadoModalReporte({ fechaIso, indiceImagenInicial: null })
                    }
                    className="bg-transparent hover:bg-white/[0.06] cursor-pointer transition-colors text-[11px]"
                  >
                    <td
                      className="py-2 pl-1.5 pr-0.5 font-bold text-white text-[10px] sm:text-[11px] truncate notranslate"
                      translate="no"
                    >
                      <span className="block truncate">{nombreDia}</span>
                      {esFeriadoFila && (
                        <span className="block text-[8px] font-semibold text-violet-300 leading-tight truncate">
                          Feriado
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-0.5 text-center text-slate-400 font-mono text-[9px] sm:text-[9.5px] tabular-nums whitespace-nowrap">
                      <span className="sm:hidden">{fechaCorta}</span>
                      <span className="hidden sm:inline">{fechaLegible}</span>
                    </td>
                    <td className="py-2 px-0.5 text-center">
                      {registro?.planta ? (
                        <span
                          title={registro.planta}
                          className="inline-flex items-center justify-center w-full max-w-[78px] sm:max-w-[96px] h-[20px] px-1 rounded-md bg-teal-500/15 border border-teal-500/40 text-teal-200 text-[8.5px] sm:text-[9px] font-bold align-middle"
                        >
                          <span className="truncate">{registro.planta}</span>
                        </span>
                      ) : (
                        <span className="text-slate-600 text-[10px]">-</span>
                      )}
                    </td>
                    <td className="py-2 px-0.5 text-center">
                      {registro ? (
                        registro.estado === 'laborado' ? (
                          <span className="inline-flex items-center justify-center gap-0.5 w-full max-w-[74px] sm:max-w-[82px] h-[20px] px-1 rounded-md bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[8.5px] sm:text-[9px] font-bold shadow-[0_0_8px_-3px_rgba(16,185,129,0.75)] whitespace-nowrap align-middle">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                            <span>
                              {ganancia.diasPagados !== 1 && ganancia.diasPagados > 0
                                ? `×${ganancia.diasPagados}`
                                : 'Laboró'}
                            </span>
                          </span>
                        ) : registro.estado === 'descanso' ? (
                          <span className="inline-flex items-center justify-center w-full max-w-[74px] sm:max-w-[82px] h-[20px] px-1 rounded-md bg-red-500/20 border border-red-400/65 text-red-300 text-[8.5px] sm:text-[9px] font-bold shadow-[0_0_8px_-3px_rgba(239,68,68,0.7)] whitespace-nowrap align-middle">
                            Descanso
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center gap-0.5 w-full max-w-[74px] sm:max-w-[82px] h-[20px] px-1 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[8.5px] sm:text-[9px] font-bold whitespace-nowrap align-middle">
                            <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <span>Perm.</span>
                          </span>
                        )
                      ) : fechaIso < fechaHoyIso ? (
                        <span className="inline-flex items-center justify-center w-full max-w-[74px] sm:max-w-[82px] h-[20px] px-1 rounded-md bg-red-500/20 border border-red-400/65 text-red-300 text-[8.5px] sm:text-[9px] font-bold shadow-[0_0_8px_-3px_rgba(239,68,68,0.7)] whitespace-nowrap align-middle">
                          Descanso
                        </span>
                      ) : (
                        <span className="text-slate-600 text-[10px]">-</span>
                      )}
                    </td>
                    <td
                      className={`py-2 px-0.5 text-center font-mono tabular-nums ${
                        ocultarMontos ? 'pr-1.5' : ''
                      }`}
                    >
                      {horasExtra > 0 ? (
                        <span className="inline-flex items-center justify-center w-[34px] h-[20px] rounded bg-amber-500/15 border border-amber-400/40 font-bold text-amber-300 text-[9px] sm:text-[10px] whitespace-nowrap align-middle">
                          +{horasExtra}h
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-[34px] h-[20px] text-slate-600 font-semibold text-[9px] sm:text-[10px] align-middle">
                          0h
                        </span>
                      )}
                    </td>
                    {!ocultarMontos && (
                      <td
                        className="py-2 pl-0.5 pr-2 text-right font-bold text-emerald-400 whitespace-nowrap text-[9.5px] sm:text-[10px] tabular-nums notranslate"
                        translate="no"
                      >
                        {subtotal > 0 ? formatearMoneda(subtotal, moneda) : '-'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="bg-gradient-to-r from-slate-950 via-slate-950 to-emerald-950/35 p-2.5 border-t border-sky-500/30 rounded-b-2xl flex items-center justify-between gap-2 text-xs">
          <div className="text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums">
            <span>
              Días: <strong className="text-white">{estadisticasTrabajador.cantidadDias}</strong>
            </span>
            <span>
              Extra:{' '}
              <strong className="text-amber-400">+{estadisticasTrabajador.horasExtra}h</strong>
            </span>
            {!ocultarMontos && totalDescuentosTrabajador > 0 && (
              <span>
                Desc:{' '}
                <strong className="text-red-400">
                  -{formatearMoneda(totalDescuentosTrabajador, moneda)}
                </strong>
              </span>
            )}
          </div>
          {ocultarMontos ? (
            <span className="text-[10px] font-semibold text-teal-300/90 shrink-0">
              Control operativo
            </span>
          ) : (
            <div className="text-right shrink-0">
              <span
                className="text-sm font-black text-emerald-300 tabular-nums drop-shadow-[0_0_8px_rgba(16,185,129,0.45)] notranslate"
                translate="no"
              >
                <TextoConteoMoneda
                  monto={totalNetoAPagar}
                  moneda={moneda}
                  duracionMs={650}
                />
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Modal foto de perfil ampliada */}
      {fotoPreviaPerfil && (
        <ModalVisorFotoPerfil
          urlFoto={fotoPreviaPerfil.url}
          nombre={fotoPreviaPerfil.nombre}
          subtitulo={fotoPreviaPerfil.puesto}
          pieDescriptivo="Fotografía oficial de operario · A&M Industrial"
          acentoColor="indigo"
          alCerrar={alCerrarFoto}
        />
      )}

      {/* Modal detalle completo del reporte del día (fotos + descripción + horas extra) */}
      {estadoModalReporte && (
        <ModalDetalleReporte
          nombreTrabajador={trabajador.nombre}
          fechaIso={estadoModalReporte.fechaIso}
          registro={
            registroReporteActivo ??
            (estadoModalReporte.fechaIso < fechaHoyIso
              ? {
                  id: `auto-desc-${trabajador.id}-${estadoModalReporte.fechaIso}`,
                  idEmpleado: trabajador.id,
                  fecha: estadoModalReporte.fechaIso,
                  estado: 'descanso',
                  diasPagados: 0,
                  horasOrdinarias: 0,
                  horasExtra: 0,
                  observaciones: 'Descanso automático por falta de registro en el día',
                  rolRegistrador: trabajador.rol,
                  actualizadoEn: ''
                }
              : undefined)
          }
          indiceImagenInicial={estadoModalReporte.indiceImagenInicial}
          alCerrar={() => setEstadoModalReporte(null)}
          alEditarDia={() => {
            const fechaObjetivo = estadoModalReporte.fechaIso;
            setEstadoModalReporte(null);
            abrirEditorDia(fechaObjetivo, registroReporteActivo);
          }}
        />
      )}

      {/* Modal edición de jornada centrado en viewport (100% controles web propios) */}
      <ModalAnimado
        estaAbierto={Boolean(jornadaEnEdicion)}
        alCerrar={cerrarEditorDia}
        etiquetaAria="Ajustar día del trabajador"
        clasesContenedor="bg-slate-900 border border-sky-400/55 rounded-2xl p-4 sm:p-5 w-full max-w-sm space-y-3.5 shadow-[0_20px_50px_-15px_rgba(56,189,248,0.4)] max-h-[90dvh] overflow-y-auto"
      >
        {jornadaEnEdicion && (
          <>
            <div className="flex items-center justify-between border-b border-sky-500/30 pb-3 bg-gradient-to-r from-sky-500/20 via-indigo-500/10 to-transparent -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 px-4 sm:px-5 pt-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/35 to-indigo-500/25 border border-sky-400/65 flex items-center justify-center text-sky-200 shrink-0 shadow-sm">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-black text-white text-sm leading-tight">Ajustar Día</h4>
                  <p className="text-[11px] text-sky-300 font-semibold truncate capitalize mt-0.5">
                    {formatearFechaHumana(jornadaEnEdicion.fecha).formatoLargo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarEditorDia}
                aria-label="Cerrar ajuste"
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fotosExistentesEdicion.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const fechaObjetivo = jornadaEnEdicion.fecha;
                  cerrarEditorDia();
                  setEstadoModalReporte({
                    fechaIso: fechaObjetivo,
                    indiceImagenInicial: null
                  });
                }}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-950/80 to-cyan-950/60 border border-sky-400/55 text-sky-200 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-sky-300" />
                <span>
                  Ver {fotosExistentesEdicion.length} fotografía
                  {fotosExistentesEdicion.length === 1 ? '' : 's'} adjunta
                  {fotosExistentesEdicion.length === 1 ? '' : 's'}
                </span>
              </button>
            )}

            <form onSubmit={alEnviarEdicionDia} className="space-y-3 text-xs">
              {/* Estado web propio: únicamente Laborado o Descanso */}
              <div>
                <span className="block text-sky-200 font-bold mb-1.5">Estado</span>
                <div className="p-1 rounded-xl bg-slate-950 border border-sky-500/35">
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'laborado', etiqueta: 'Laborado' },
                        { id: 'descanso', etiqueta: 'Descanso' }
                      ] as const
                    ).map((opcion) => {
                      const activo = jornadaEnEdicion.estado === opcion.id;
                      return (
                        <button
                          key={opcion.id}
                          type="button"
                          onClick={() => {
                            setPanelPlantaAbierto(false);
                            setPanelHorarioAbierto(null);
                            setJornadaEnEdicion({
                              ...jornadaEnEdicion,
                              estado: opcion.id
                            });
                          }}
                          className={`relative z-10 py-2 px-2 rounded-lg text-xs font-black transition-colors duration-200 cursor-pointer active:scale-95 ${
                            activo
                              ? opcion.id === 'laborado'
                                ? 'text-slate-950'
                                : 'text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {activo && (
                            <motion.span
                              layoutId="estado-dia-patron"
                              transition={RESORTE_INDICADOR}
                              className={`absolute inset-0 -z-10 rounded-lg shadow-md ${
                                opcion.id === 'laborado'
                                  ? 'bg-gradient-to-r from-emerald-400 to-teal-400 shadow-[0_4px_14px_-3px_rgba(16,185,129,0.7)]'
                                  : 'bg-gradient-to-r from-red-500 to-rose-500 shadow-[0_4px_14px_-3px_rgba(239,68,68,0.7)]'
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

              {jornadaEnEdicion.estado === 'laborado' && (
                <div className="space-y-2.5">
                  {/* Selector web propio de Planta / Lugar del Trabajo */}
                  <div className="space-y-2">
                    <span className="text-teal-300 font-bold flex items-center gap-1">
                      <Factory className="w-3.5 h-3.5 text-teal-400" />
                      <span>Lugar del Trabajo / Planta</span>
                    </span>
                    <button
                      type="button"
                      aria-expanded={panelPlantaAbierto}
                      onClick={() => {
                        setPanelHorarioAbierto(null);
                        setPanelPlantaAbierto((previo) => !previo);
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        panelPlantaAbierto
                          ? 'bg-teal-500/30 border-teal-300 text-white'
                          : jornadaEnEdicion.planta
                            ? 'bg-slate-950 border-teal-500/45 text-white hover:border-teal-400'
                            : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-teal-500/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        <span className="font-bold truncate">
                          {jornadaEnEdicion.planta || 'Sin especificar'}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-teal-400 transition-transform duration-200 ${
                          panelPlantaAbierto ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {panelPlantaAbierto && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: CURVA_EASING_SUAVE }}
                        className="p-2 rounded-xl bg-slate-950 border border-teal-500/45 space-y-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setJornadaEnEdicion({
                              ...jornadaEnEdicion,
                              planta: ''
                            });
                            setPanelPlantaAbierto(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                            !jornadaEnEdicion.planta
                              ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          <span>Sin especificar</span>
                          {!jornadaEnEdicion.planta && (
                            <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                          )}
                        </button>

                        <div className="grid grid-cols-2 gap-1.5">
                          {plantas.map((planta) => {
                            const seleccionada = jornadaEnEdicion.planta === planta.nombre;
                            return (
                              <button
                                key={planta.id}
                                type="button"
                                onClick={() => {
                                  setJornadaEnEdicion({
                                    ...jornadaEnEdicion,
                                    planta: planta.nombre
                                  });
                                  setPanelPlantaAbierto(false);
                                }}
                                className={`px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-1 transition-all cursor-pointer ${
                                  seleccionada
                                    ? 'bg-gradient-to-r from-teal-500/30 to-emerald-500/25 border-teal-400 text-white shadow-[0_0_10px_-3px_rgba(20,184,166,0.65)]'
                                    : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-teal-500/50 hover:text-white'
                                }`}
                              >
                                <span className="truncate">{planta.nombre}</span>
                                {seleccionada && (
                                  <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                          {jornadaEnEdicion.planta &&
                            !plantas.some(
                              (item) =>
                                item.nombre.toLowerCase() ===
                                jornadaEnEdicion.planta.toLowerCase()
                            ) && (
                              <button
                                type="button"
                                onClick={() => setPanelPlantaAbierto(false)}
                                className="px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-1 bg-gradient-to-r from-teal-500/30 to-emerald-500/25 border-teal-400 text-white cursor-pointer"
                              >
                                <span className="truncate">{jornadaEnEdicion.planta}</span>
                                <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                              </button>
                            )}
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Selectores web propios de Entrada y Salida */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        aria-expanded={panelHorarioAbierto === 'entrada'}
                        onClick={() => {
                          setPanelPlantaAbierto(false);
                          setPanelHorarioAbierto((previo) =>
                            previo === 'entrada' ? null : 'entrada'
                          );
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                          panelHorarioAbierto === 'entrada'
                            ? 'bg-sky-500/30 border-sky-300 text-white'
                            : 'bg-slate-950 border-sky-500/45 text-white hover:border-sky-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-sky-300 block">
                            Entrada
                          </span>
                          <span className="text-xs sm:text-sm font-black tabular-nums block truncate mt-0.5">
                            {formatearHora12h(jornadaEnEdicion.horaEntrada)}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-sky-400 transition-transform duration-200 ${
                            panelHorarioAbierto === 'entrada' ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        aria-expanded={panelHorarioAbierto === 'salida'}
                        onClick={() => {
                          setPanelPlantaAbierto(false);
                          setPanelHorarioAbierto((previo) =>
                            previo === 'salida' ? null : 'salida'
                          );
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                          panelHorarioAbierto === 'salida'
                            ? 'bg-emerald-500/30 border-emerald-300 text-white'
                            : 'bg-slate-950 border-amber-500/45 text-amber-200 hover:border-amber-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-amber-300 block truncate">
                            Salida (
                            {
                              formatearFechaHumana(
                                sumarDiasIso(
                                  jornadaEnEdicion.fecha,
                                  jornadaEnEdicion.desplazamientoDiaSalida
                                )
                              ).formatoCorto
                            }
                            )
                          </span>
                          <span className="text-xs sm:text-sm font-black tabular-nums text-white block truncate mt-0.5">
                            {formatearHora12h(jornadaEnEdicion.horaSalida)}
                            {jornadaEnEdicion.desplazamientoDiaSalida > 0 ? ' (+1d)' : ''}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-amber-400 transition-transform duration-200 ${
                            panelHorarioAbierto === 'salida' ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {panelHorarioAbierto === 'entrada' && (
                      <SelectorColumnaHora
                        tituloPanel="Hora de Entrada"
                        horasDisponibles={TODAS_LAS_HORAS_DIA}
                        horaSeleccionada={jornadaEnEdicion.horaEntrada}
                        acentoColor="sky"
                        horaCentradoInicial={horarioHabitualEdicion.horaEntrada}
                        horaSugerida={horarioHabitualEdicion.horaEntrada}
                        alSeleccionarHora={(nuevaEntrada) => {
                          const salidaInvalidaMismoDia =
                            jornadaEnEdicion.desplazamientoDiaSalida === 0 &&
                            jornadaEnEdicion.horaSalida <= nuevaEntrada;
                          const nuevoDesplazamiento =
                            nuevaEntrada === 23
                              ? 1
                              : jornadaEnEdicion.desplazamientoDiaSalida;
                          const nuevaHoraSalida =
                            nuevoDesplazamiento === 0 && salidaInvalidaMismoDia
                              ? Math.min(
                                  23,
                                  Math.max(nuevaEntrada + 1, horarioHabitualEdicion.horaSalida)
                                )
                              : jornadaEnEdicion.horaSalida;

                          setJornadaEnEdicion({
                            ...jornadaEnEdicion,
                            horaEntrada: nuevaEntrada,
                            desplazamientoDiaSalida: nuevoDesplazamiento,
                            horaSalida: nuevaHoraSalida
                          });
                          setPanelHorarioAbierto(null);
                        }}
                        alCerrarPanel={() => setPanelHorarioAbierto(null)}
                      />
                    )}

                    {panelHorarioAbierto === 'salida' && (
                      <SelectorColumnaHora
                        tituloPanel="Hora de Salida"
                        horasDisponibles={horasSalidaDisponibles}
                        horaSeleccionada={jornadaEnEdicion.horaSalida}
                        acentoColor="emerald"
                        horaCentradoInicial={
                          jornadaEnEdicion.desplazamientoDiaSalida === 0
                            ? horarioHabitualEdicion.horaSalida
                            : 6
                        }
                        horaSugerida={
                          jornadaEnEdicion.desplazamientoDiaSalida === 0
                            ? horarioHabitualEdicion.horaSalida
                            : undefined
                        }
                        selectorDia={{
                          desplazamiento: jornadaEnEdicion.desplazamientoDiaSalida,
                          etiquetaMismoDia: `Mismo día (${formatearFechaHumana(jornadaEnEdicion.fecha).formatoCorto})`,
                          etiquetaDiaSiguiente: `Día sig. (${formatearFechaHumana(sumarDiasIso(jornadaEnEdicion.fecha, 1)).formatoCorto})`,
                          mismoDiaDeshabilitado: jornadaEnEdicion.horaEntrada === 23,
                          alCambiarDia: (nuevoDesplazamiento) => {
                            const salidaInvalidaMismoDia =
                              nuevoDesplazamiento === 0 &&
                              jornadaEnEdicion.horaSalida <= jornadaEnEdicion.horaEntrada;
                            setJornadaEnEdicion({
                              ...jornadaEnEdicion,
                              desplazamientoDiaSalida: nuevoDesplazamiento,
                              horaSalida: salidaInvalidaMismoDia
                                ? Math.min(
                                    23,
                                    Math.max(
                                      jornadaEnEdicion.horaEntrada + 1,
                                      horarioHabitualEdicion.horaSalida
                                    )
                                  )
                                : jornadaEnEdicion.horaSalida
                            });
                          }
                        }}
                        alSeleccionarHora={(nuevaSalida) => {
                          setJornadaEnEdicion({
                            ...jornadaEnEdicion,
                            horaSalida: nuevaSalida
                          });
                          setPanelHorarioAbierto(null);
                        }}
                        alCerrarPanel={() => setPanelHorarioAbierto(null)}
                      />
                    )}
                  </div>

                  {/* Vista previa exacta de pago según reglas */}
                  {desgloseEdicionTurno && (
                    <div
                      className={`p-2.5 rounded-xl border ${
                        desgloseEdicionTurno.esRangoValido
                          ? 'bg-gradient-to-br from-emerald-500/22 via-slate-900/80 to-sky-500/22 border-emerald-400/65'
                          : 'bg-red-500/25 border-red-400/75 text-red-100'
                      }`}
                    >
                      {desgloseEdicionTurno.esRangoValido ? (
                        <div
                          key={`${desgloseEdicionTurno.diasPagados}-${desgloseEdicionTurno.horasExtra}`}
                          className="space-y-1 animacion-cambio-valor"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sky-100 font-bold">
                              {desgloseEdicionTurno.diasPagados} día
                              {desgloseEdicionTurno.diasPagados === 1 ? '' : 's'}
                              {desgloseEdicionTurno.horasExtra > 0 ? (
                                <span className="text-amber-300">
                                  {' '}
                                  + {desgloseEdicionTurno.horasExtra}h extra
                                </span>
                              ) : (
                                ''
                              )}
                            </span>
                            {!ocultarMontos && (
                              <span className="font-black text-emerald-300 tabular-nums drop-shadow-[0_0_6px_rgba(16,185,129,0.45)]">
                                {formatearMoneda(
                                  desgloseEdicionTurno.diasPagados * salarioDiario +
                                    desgloseEdicionTurno.horasExtra *
                                      (trabajador.tarifaPorHora *
                                        (trabajador.multiplicadorHoraExtra || 1.0)),
                                  moneda
                                )}
                              </span>
                            )}
                          </div>
                          {desgloseEdicionTurno.segmentos.length > 0 && (
                            <div className="pt-1.5 border-t border-emerald-500/20 space-y-1">
                              {desgloseEdicionTurno.segmentos.map((segmento, indice) => (
                                <div
                                  key={`${segmento.etiqueta}-${indice}`}
                                  className="flex items-center justify-between gap-2 text-[10px] leading-snug"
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
                        <span className="font-semibold">{desgloseEdicionTurno.resumen}</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sky-200 font-bold mb-1">
                  Descripción / Observación del Trabajo
                </label>
                <textarea
                  ref={referenciaCajaObservaciones}
                  rows={2}
                  placeholder="Escribe la descripción u observación del trabajo"
                  value={jornadaEnEdicion.observaciones}
                  onChange={(evento) =>
                    setJornadaEnEdicion({
                      ...jornadaEnEdicion,
                      observaciones: evento.target.value
                    })
                  }
                  className="w-full bg-slate-950 border border-sky-500/40 rounded-xl p-2.5 text-white resize-none overflow-hidden leading-snug focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  onClick={cerrarEditorDia}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition-colors"
                >
                  Cancelar
                </motion.button>
                <motion.button
                  type="submit"
                  {...PROPS_PULSO_TACTIL}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white font-black shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] cursor-pointer transition-all"
                >
                  Guardar
                </motion.button>
              </div>
            </form>
          </>
        )}
      </ModalAnimado>
    </div>
  );
};
