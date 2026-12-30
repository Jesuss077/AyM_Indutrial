import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DescuentoPlanilla,
  Empleado,
  MonedaPlanilla,
  PeriodoCatorcenal,
  RegistroAuditoria,
  RegistroDiario,
  TipoAccionAuditoria
} from '../../tipos';
import {
  desplazarCatorcena,
  formatearMoneda,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual
} from '../../dominio/fechasCatorcena';
import {
  calcularEstadisticasPeriodoTrabajador,
  calcularTotalDescuentosPeriodoTrabajador
} from '../../dominio/calculosPlanilla';
import {
  Banknote,
  BarChart3,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Clock,
  Edit3,
  Eye,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { EscenarioSincronizado } from '../compartidos/EscenarioSincronizado';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';

interface PropiedadesVistaHistorial {
  /** Nómina operativa evaluada */
  trabajadores: Empleado[];
  /** Registros diarios acumulados */
  registrosDiarios: RegistroDiario[];
  /** Descuentos registrados en planilla */
  descuentos?: DescuentoPlanilla[];
  /** Bitácora histórica de auditoría */
  registrosAuditoria: RegistroAuditoria[];
  /** Período catorcenal actualmente abierto */
  periodoActivo: PeriodoCatorcenal;
  /** Símbolo monetario vigente */
  moneda: MonedaPlanilla;
  /** Navega al detalle de planilla de un período histórico seleccionado */
  alSeleccionarPeriodo: (periodo: PeriodoCatorcenal) => void;
}

interface ResumenPeriodoHistorial {
  periodo: PeriodoCatorcenal;
  indice: number;
  etiquetaCorta: string;
  pagoTotal: number;
  pagoNetoTotal: number;
  descuentosTotales: number;
  pagoRegularTotal: number;
  pagoHorasExtraTotal: number;
  diasLaboradosTotales: number;
  horasExtraTotales: number;
  trabajadoresConActividad: number;
}

const CANTIDAD_PERIODOS_HISTORICOS = 6;

/**
 * Vista Historial (Opción 6) con identidad visual Cyan luminosa:
 * 1) Planillas Catorcena: gráfica comparativa + tarjetas limpias con total gastado y modal de detalles.
 * 2) Movimientos: bitácora compacta de altas, cambios y bajas con scroll interno.
 */
export const VistaHistorial: React.FC<PropiedadesVistaHistorial> = ({
  trabajadores,
  registrosDiarios,
  descuentos = [],
  registrosAuditoria,
  periodoActivo,
  moneda,
  alSeleccionarPeriodo
}) => {
  const [pestanaHistorial, setPestanaHistorial] = useState<'planillas' | 'movimientos'>(
    'planillas'
  );
  const [filtroAccion, setFiltroAccion] = useState<'todos' | TipoAccionAuditoria>('todos');
  const [resumenEnDetalle, setResumenEnDetalle] = useState<ResumenPeriodoHistorial | null>(
    null
  );
  const [barraActivaId, setBarraActivaId] = useState<string | null>(null);

  const periodoActualAutomatico = obtenerCatorcenaActual();

  const resumenesPeriodos = useMemo<ResumenPeriodoHistorial[]>(() => {
    const listaPeriodos: PeriodoCatorcenal[] = [periodoActualAutomatico];
    let cursorPeriodo = periodoActualAutomatico;
    for (let indice = 0; indice < CANTIDAD_PERIODOS_HISTORICOS - 1; indice += 1) {
      cursorPeriodo = desplazarCatorcena(cursorPeriodo, 'anterior');
      listaPeriodos.push(cursorPeriodo);
    }

    return listaPeriodos.map((periodoItem, indice) => {
      const diasPeriodo = obtener14DiasDeCatorcena(periodoItem.fechaInicio);
      let pagoTotal = 0;
      let pagoNetoTotal = 0;
      let descuentosTotales = 0;
      let pagoRegularTotal = 0;
      let pagoHorasExtraTotal = 0;
      let diasLaboradosTotales = 0;
      let horasExtraTotales = 0;
      let trabajadoresConActividad = 0;

      for (const trabajador of trabajadores) {
        const estadisticas = calcularEstadisticasPeriodoTrabajador(
          trabajador,
          diasPeriodo,
          registrosDiarios
        );
        const descuentosTrabajador = calcularTotalDescuentosPeriodoTrabajador(
          trabajador.id,
          diasPeriodo,
          descuentos
        );

        const tuvoActividad =
          estadisticas.cantidadDias > 0 || estadisticas.horasExtra > 0;
        if (tuvoActividad) {
          trabajadoresConActividad += 1;
        }

        pagoTotal += estadisticas.totalAPagar;
        pagoNetoTotal += Math.max(0, estadisticas.totalAPagar - descuentosTrabajador);
        descuentosTotales += descuentosTrabajador;
        pagoRegularTotal += estadisticas.pagoRegular;
        pagoHorasExtraTotal += estadisticas.pagoHorasExtra;
        diasLaboradosTotales += estadisticas.cantidadDias;
        horasExtraTotales += estadisticas.horasExtra;
      }

      const etiquetaCorta = indice === 0 ? 'Actual' : `-${indice}`;
      return {
        periodo: periodoItem,
        indice,
        etiquetaCorta,
        pagoTotal,
        pagoNetoTotal,
        descuentosTotales,
        pagoRegularTotal,
        pagoHorasExtraTotal,
        diasLaboradosTotales,
        horasExtraTotales,
        trabajadoresConActividad
      };
    });
  }, [periodoActualAutomatico, registrosDiarios, trabajadores, descuentos]);

  const gastoMaximoPeriodo = useMemo(
    () => Math.max(1, ...resumenesPeriodos.map((item) => item.pagoTotal)),
    [resumenesPeriodos]
  );

  const registrosAuditoriaFiltrados =
    filtroAccion === 'todos'
      ? registrosAuditoria
      : registrosAuditoria.filter((entrada) => entrada.accion === filtroAccion);

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-1.5 max-w-2xl mx-auto select-none"
    >
      {/* Cabecera iluminada en tono Cyan representativo de Historial */}
      <div className="shrink-0 tarjeta-industrial border border-cyan-500/30 rounded-xl p-2 shadow-sm space-y-1.5 animacion-escalon-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Calendar className="w-3 h-3 text-cyan-300" />
            </span>
            <span className="animacion-mascara-ascenso-envoltura">
              <span className="animacion-mascara-ascenso">Historial del Sistema</span>
            </span>
          </h2>
          <span className="text-[10px] font-medium text-cyan-300/80 shrink-0 animacion-enfoque-suave">
            Catorcenas y bitácora
          </span>
        </div>

        <div className="p-0.5 bg-black/30 border border-white/[0.08] rounded-lg text-[11px] font-semibold">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setPestanaHistorial('planillas')}
              className={`relative z-10 py-1.5 px-2 rounded-md flex items-center justify-center gap-1 transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                pestanaHistorial === 'planillas'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-cyan-200'
              }`}
            >
              {pestanaHistorial === 'planillas' && (
                <motion.span
                  layoutId="tab-historial-patron"
                  transition={RESORTE_INDICADOR}
                  className="absolute inset-0 -z-10 rounded-md bg-cyan-600 shadow-[0_0_12px_-3px_rgba(8,145,178,0.8)]"
                />
              )}
              <Calendar className="w-3 h-3 shrink-0" />
              <span>Planillas Catorcena</span>
            </button>

            <button
              type="button"
              onClick={() => setPestanaHistorial('movimientos')}
              className={`relative z-10 py-1.5 px-2 rounded-md flex items-center justify-center gap-1 transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                pestanaHistorial === 'movimientos'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-cyan-200'
              }`}
            >
              {pestanaHistorial === 'movimientos' && (
                <motion.span
                  layoutId="tab-historial-patron"
                  transition={RESORTE_INDICADOR}
                  className="absolute inset-0 -z-10 rounded-md bg-cyan-600 shadow-[0_0_12px_-3px_rgba(8,145,178,0.8)]"
                />
              )}
              <ClipboardList className="w-3 h-3 shrink-0" />
              <span>Movimientos ({registrosAuditoria.length})</span>
            </button>
          </div>
        </div>
      </div>

      <EscenarioSincronizado
        claveActiva={pestanaHistorial}
        obtenerDireccion={(_previa, siguiente) =>
          siguiente === 'movimientos' ? 'adelante' : 'atras'
        }
        clasesCss="w-full flex-1 min-h-0 flex flex-col"
      >
        {(pestanaVisible) => {
          const barraSeleccionada =
            resumenesPeriodos.find((item) => item.periodo.id === barraActivaId) || null;

          return (
          <>
            {/* PESTAÑA 1: MINI GRÁFICA + SOLO TOTAL GASTADO POR CATORCENA */}
            {pestanaVisible === 'planillas' && (
              <div className="w-full flex-1 min-h-0 flex flex-col gap-1.5">
                {/* Gráfica ligera de barras comparativas (6 últimas catorcenas) */}
                <div className="shrink-0 tarjeta-industrial border border-cyan-500/25 rounded-xl px-2.5 py-2 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[18px]">
                    <span className="text-[10px] font-bold text-slate-200 flex items-center gap-1">
                      <BarChart3 className="w-3 h-3 text-cyan-400" />
                      Comparativa por Catorcena
                    </span>

                    <AnimatePresence mode="wait">
                      {barraSeleccionada ? (
                        <motion.span
                          key={barraSeleccionada.periodo.id}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="text-[9.5px] font-bold text-cyan-300 tabular-nums px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-500/40"
                        >
                          {barraSeleccionada.etiquetaCorta}:{' '}
                          {formatearMoneda(barraSeleccionada.pagoTotal, moneda)}
                        </motion.span>
                      ) : (
                        <motion.div
                          key="leyenda-grafica"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-2 text-[9px] text-slate-400"
                        >
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Días
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                            Extra
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5 items-end h-11">
                    {[...resumenesPeriodos].reverse().map((item, indice) => {
                      const porcentajeAltura =
                        item.pagoTotal > 0
                          ? Math.max(14, (item.pagoTotal / gastoMaximoPeriodo) * 100)
                          : 8;
                      const proporcionExtra =
                        item.pagoTotal > 0
                          ? (item.pagoHorasExtraTotal / item.pagoTotal) * 100
                          : 0;
                      const estaSeleccionado = item.periodo.id === periodoActivo.id;
                      const estaEnfocado = barraActivaId === item.periodo.id;

                      return (
                        <motion.button
                          key={`barra-${item.periodo.id}`}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onMouseEnter={() => setBarraActivaId(item.periodo.id)}
                          onMouseLeave={() => setBarraActivaId(null)}
                          onClick={() => setResumenEnDetalle(item)}
                          title={`${item.periodo.etiqueta}: ${formatearMoneda(
                            item.pagoTotal,
                            moneda
                          )}`}
                          className="h-full flex flex-col items-center justify-end gap-0.5 cursor-pointer group"
                        >
                          <div className="w-full flex-1 flex items-end justify-center">
                            <motion.div
                              initial={{ height: '8%' }}
                              animate={{
                                height: `${porcentajeAltura}%`,
                                scaleX: estaEnfocado ? 1.08 : 1
                              }}
                              transition={{
                                height: {
                                  duration: 0.55,
                                  delay: indice * 0.045,
                                  ease: CURVA_EASING_SUAVE
                                },
                                scaleX: { duration: 0.16 }
                              }}
                              className={`w-full max-w-[24px] rounded-t-md overflow-hidden flex flex-col justify-end bg-slate-800/80 ${
                                estaSeleccionado || estaEnfocado
                                  ? 'ring-1 ring-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.45)] opacity-100'
                                  : 'opacity-85 group-hover:opacity-100'
                              }`}
                            >
                              {proporcionExtra > 0 && (
                                <div
                                  className="w-full bg-orange-400"
                                  style={{ height: `${proporcionExtra}%` }}
                                />
                              )}
                              <div className="w-full bg-emerald-400 flex-1" />
                            </motion.div>
                          </div>
                          <span
                            className={`text-[8px] font-mono leading-none ${
                              estaSeleccionado || estaEnfocado
                                ? 'text-cyan-300 font-bold'
                                : 'text-slate-400'
                            }`}
                          >
                            {item.etiquetaCorta}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Lista limpia: solo período, total gastado y botón de detalles */}
                <div className="w-full flex-1 min-h-0 tarjeta-industrial border border-cyan-500/25 rounded-2xl overflow-hidden shadow-lg flex flex-col">
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain transform-gpu p-2 space-y-2">
                    {resumenesPeriodos.map((item, indice) => {
                      const esActualAutomatico =
                        item.periodo.id === periodoActualAutomatico.id;
                      const estaSeleccionado = item.periodo.id === periodoActivo.id;

                      return (
                        <div
                          key={item.periodo.id}
                          onClick={() => setResumenEnDetalle(item)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(evento) => {
                            if (evento.key === 'Enter' || evento.key === ' ') {
                              evento.preventDefault();
                              setResumenEnDetalle(item);
                            }
                          }}
                          style={{ animationDelay: `${indice * 35}ms` }}
                          className={`w-full p-3 rounded-xl border text-left cursor-pointer flex items-center justify-between gap-2.5 animacion-elemento-lista active:scale-[0.99] transition-all ${
                            estaSeleccionado
                              ? 'bg-cyan-500/25 border-cyan-300/80 shadow-[0_0_18px_-4px_rgba(34,211,238,0.55)]'
                              : 'bg-white/[0.04] [@media(hover:hover)]:hover:bg-white/[0.08] border-white/[0.1]'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide ${
                                  esActualAutomatico
                                    ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-300/60'
                                    : 'bg-white/10 text-slate-200'
                                }`}
                              >
                                {esActualAutomatico
                                  ? 'En Curso'
                                  : `Catorcena -${item.indice}`}
                              </span>
                            </div>
                            <p className="font-bold text-white text-xs sm:text-sm leading-snug tabular-nums">
                              {item.periodo.etiqueta}
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="text-right">
                              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-300 block">
                                Total Gastado
                              </span>
                              <span className="font-black text-emerald-300 text-sm sm:text-base tabular-nums whitespace-nowrap">
                                {formatearMoneda(item.pagoTotal, moneda)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(evento) => {
                                evento.stopPropagation();
                                setResumenEnDetalle(item);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 border border-cyan-400/50 text-cyan-200 hover:text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detalles</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PESTAÑA 2: REGISTRO COMPACTO DE MOVIMIENTOS CON DESPLAZAMIENTO INTERNO */}
            {pestanaVisible === 'movimientos' && (
              <div className="w-full flex-1 min-h-0 flex flex-col gap-1.5">
                <div className="shrink-0 grid grid-cols-4 gap-1 text-[10px] font-semibold">
                  {[
                    { id: 'todos', etiqueta: 'Todos' },
                    { id: 'creado', etiqueta: 'Agregados' },
                    { id: 'actualizado', etiqueta: 'Modificados' },
                    { id: 'eliminado', etiqueta: 'Eliminados' }
                  ].map((opcion) => (
                    <button
                      key={opcion.id}
                      type="button"
                      onClick={() =>
                        setFiltroAccion(opcion.id as 'todos' | TipoAccionAuditoria)
                      }
                      className={`relative z-10 py-1.5 px-1 rounded-lg border transition-colors cursor-pointer truncate text-center ${
                        filtroAccion === opcion.id
                          ? 'border-cyan-400/70 text-cyan-200'
                          : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      {filtroAccion === opcion.id && (
                        <motion.span
                          layoutId="filtro-auditoria-historial"
                          transition={RESORTE_INDICADOR}
                          className="absolute inset-0 -z-10 rounded-lg bg-cyan-500/20"
                        />
                      )}
                      {opcion.etiqueta}
                    </button>
                  ))}
                </div>

                <div className="w-full flex-1 min-h-0 border border-cyan-500/25 rounded-2xl overflow-hidden shadow-lg flex flex-col tarjeta-industrial">
                  {registrosAuditoriaFiltrados.length > 0 ? (
                    <motion.div
                      variants={VARIANTE_CONTENEDOR_STAGGER}
                      initial="oculto"
                      animate="visible"
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain transform-gpu divide-y divide-white/[0.08]"
                    >
                      {registrosAuditoriaFiltrados.map((entrada) => {
                        const configuracionInsignia =
                          entrada.accion === 'creado'
                            ? {
                                etiqueta: 'Agregado',
                                clases:
                                  'bg-emerald-500/25 text-emerald-100 border-emerald-400/75',
                                Icono: UserPlus
                              }
                            : entrada.accion === 'actualizado'
                              ? {
                                  etiqueta: 'Modificado',
                                  clases:
                                    'bg-amber-500/25 text-amber-100 border-amber-400/75',
                                  Icono: Edit3
                                }
                              : {
                                  etiqueta: 'Eliminado',
                                  clases:
                                    'bg-red-500/28 text-red-100 border-red-400/80',
                                  Icono: Trash2
                                };

                        const IconoAccion = configuracionInsignia.Icono;

                        return (
                          <motion.div
                            key={entrada.id}
                            variants={VARIANTE_ITEM_STAGGER}
                            className="px-2.5 py-2 space-y-0.5 text-xs [@media(hover:hover)]:hover:bg-slate-800/40"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${configuracionInsignia.clases}`}
                                >
                                  <IconoAccion className="w-2.5 h-2.5" />
                                  {configuracionInsignia.etiqueta}
                                </span>
                                <span className="font-bold text-white text-[11px] truncate">
                                  {entrada.nombreEmpleado}
                                </span>
                              </div>
                              <span className="text-[9px] text-cyan-300/80 font-mono tabular-nums shrink-0">
                                {entrada.etiquetaFecha}
                              </span>
                            </div>

                            <p className="text-[10px] text-slate-300 leading-snug">
                              {entrada.detalles}
                            </p>

                            <p className="text-[9px] text-slate-400">
                              Por:{' '}
                              <strong className="text-slate-200">{entrada.ejecutadoPor}</strong>
                            </p>
                          </motion.div>
                        );
                      })}
                    </motion.div>
                  ) : (
                    <EstadoVacioIlustrado
                      Icono={ClipboardList}
                      acento="cyan"
                      titulo="Sin movimientos registrados"
                      descripcion="No hay registros de altas, cambios o bajas en esta categoría."
                      accion={
                        filtroAccion !== 'todos'
                          ? {
                              etiqueta: 'Ver todos los movimientos',
                              alPulsar: () => setFiltroAccion('todos')
                            }
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </>
          );
        }}
      </EscenarioSincronizado>

      {/* Ventana de detalles completos de la catorcena seleccionada */}
      <ModalAnimado
        estaAbierto={Boolean(resumenEnDetalle)}
        alCerrar={() => setResumenEnDetalle(null)}
        etiquetaAria="Detalle de Catorcena"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-cyan-400/55 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-[0_20px_50px_-15px_rgba(34,211,238,0.35)] overflow-hidden"
      >
        {resumenEnDetalle && (
          <>
            {/* Cabecera iluminada Cyan del modal */}
            <div className="flex items-start justify-between gap-2 border-b border-cyan-500/30 pb-3 bg-gradient-to-r from-cyan-500/20 via-sky-500/10 to-transparent -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 px-4 sm:px-5 pt-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/30 to-sky-500/25 border border-cyan-400/60 flex items-center justify-center text-cyan-200 shrink-0 shadow-sm">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-sm font-black text-white leading-tight">
                      Detalle de Catorcena
                    </h4>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        resumenEnDetalle.indice === 0
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {resumenEnDetalle.indice === 0
                        ? 'En Curso'
                        : `Catorcena -${resumenEnDetalle.indice}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-cyan-200/95 font-semibold mt-0.5 truncate">
                    {resumenEnDetalle.periodo.etiqueta}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setResumenEnDetalle(null)}
                aria-label="Cerrar detalle de catorcena"
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bloque principal destacado: Total Gastado */}
            <div className="rounded-xl p-3.5 bg-gradient-to-r from-emerald-600/25 via-emerald-500/15 to-teal-500/20 border border-emerald-400/55 shadow-[0_0_20px_-6px_rgba(16,185,129,0.5)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/25 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
                    <Banknote className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] uppercase tracking-wider font-extrabold text-emerald-200">
                    Total Gastado
                  </span>
                </div>
                <span className="text-xl sm:text-2xl font-black text-white tabular-nums whitespace-nowrap drop-shadow-[0_0_10px_rgba(16,185,129,0.5)]">
                  {formatearMoneda(resumenEnDetalle.pagoTotal, moneda)}
                </span>
              </div>

              {resumenEnDetalle.descuentosTotales > 0 && (
                <div className="mt-2 pt-2 border-t border-emerald-500/25 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-red-300 font-bold">
                    Descuentos: -{formatearMoneda(resumenEnDetalle.descuentosTotales, moneda)}
                  </span>
                  <span className="text-emerald-200 font-bold">
                    Neto: {formatearMoneda(resumenEnDetalle.pagoNetoTotal, moneda)}
                  </span>
                </div>
              )}
            </div>

            {/* Tarjetas detalladas remarcadas con colores por rubro */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* Trabajadores */}
              <div className="col-span-2 rounded-xl p-3 bg-indigo-500/20 border border-indigo-400/65 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Trabajadores</span>
                  </div>
                  <p className="text-[10px] text-slate-300 tabular-nums mt-0.5">
                    De <strong className="text-indigo-200">{trabajadores.length}</strong> en
                    nómina
                  </p>
                </div>
                <p className="text-lg font-black text-white tabular-nums leading-tight">
                  {resumenEnDetalle.trabajadoresConActividad}{' '}
                  <span className="text-xs font-bold text-indigo-300">activos</span>
                </p>
              </div>

              {/* Días Laborados */}
              <div className="rounded-xl p-3 bg-emerald-500/20 border border-emerald-400/65 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Días Laborados</span>
                </div>
                <p className="text-lg font-black text-emerald-300 tabular-nums leading-tight">
                  {resumenEnDetalle.diasLaboradosTotales}{' '}
                  <span className="text-xs font-bold">
                    {resumenEnDetalle.diasLaboradosTotales === 1 ? 'día' : 'días'}
                  </span>
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums">
                  Pago:{' '}
                  <strong className="text-emerald-200">
                    {formatearMoneda(resumenEnDetalle.pagoRegularTotal, moneda)}
                  </strong>
                </p>
              </div>

              {/* Horas Extra */}
              <div className="rounded-xl p-3 bg-amber-500/20 border border-amber-400/65 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Horas Extra</span>
                </div>
                <p className="text-lg font-black text-amber-300 tabular-nums leading-tight">
                  +{resumenEnDetalle.horasExtraTotales}{' '}
                  <span className="text-xs font-bold">hrs</span>
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums">
                  Pago:{' '}
                  <strong className="text-amber-200">
                    {formatearMoneda(resumenEnDetalle.pagoHorasExtraTotal, moneda)}
                  </strong>
                </p>
              </div>
            </div>

            {/* Acciones inferiores */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => setResumenEnDetalle(null)}
                className="min-h-[40px] py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Cerrar
              </motion.button>
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => {
                  const periodoDestino = resumenEnDetalle.periodo;
                  setResumenEnDetalle(null);
                  alSeleccionarPeriodo(periodoDestino);
                }}
                className="min-h-[40px] py-2 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#0095ff] to-[#00b4d8] hover:from-[#0369a1] hover:via-[#0284c7] hover:to-[#0891b2] text-white text-xs font-black shadow-[0_6px_16px_-4px_rgba(34,211,238,0.5)] cursor-pointer transition-all"
              >
                Ver Trabajadores
              </motion.button>
            </div>
          </>
        )}
      </ModalAnimado>
    </div>
  );
};
