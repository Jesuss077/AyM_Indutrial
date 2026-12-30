import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MonedaPlanilla, PeriodoCatorcenal } from '../../tipos';
import { formatearFechaHumana, formatearMoneda } from '../../dominio/fechasCatorcena';
import { obtenerFeriadoGuatemala } from '../../dominio/feriadosGuatemala';
import {
  Banknote,
  Calendar,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  MinusCircle,
  Power,
  RotateCcw,
  ShieldAlert,
  X
} from 'lucide-react';
import {
  TextoConteoMoneda,
  TextoDecodificado
} from '../compartidos/TextoAnimado';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR
} from '../../dominio/configuracionMotion';

/** Resumen monetario individual por trabajador para liquidación en efectivo */
export interface ResumenPagoTrabajador {
  idEmpleado: string;
  nombre: string;
  fotoPerfil: string;
  diasPagados: number;
  horasExtra: number;
  descuentosPeriodo: number;
  totalNeto: number;
}

/** Mini resumen en tiempo real de la jornada actual para Últimos Movimientos de Planilla */
export interface ResumenMovimientosHoy {
  trabajadoresTotales: number;
  trabajaronHoy: number;
  noTrabajaronHoy: number;
  diasPagadosHoy: number;
  montoSalarioDiasHoy: number;
  horasExtraHoy: number;
  trabajadoresConExtraHoy: number;
  montoHorasExtraHoy: number;
  ultimaActualizacionExtraIso?: string;
  cantidadDescuentosHoy: number;
  montoDescuentosHoy: number;
  ultimoDescuentoIso?: string;
}

function formatearTiempoRelativoCorto(marcaIso?: string): string {
  if (!marcaIso) return '';
  const marcaMs = Date.parse(marcaIso);
  if (!Number.isFinite(marcaMs)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - marcaMs) / 60_000));
  if (diffMin < 1) return 'Hace un momento';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `Hace ${diffHoras} h`;
  return 'Hoy';
}

interface PropiedadesVistaPanelPrincipal {
  periodo: PeriodoCatorcenal;
  esPeriodoActualAutomatico: boolean;
  alRestablecerPeriodoActual: () => void;
  fechaHoyIso: string;
  esFeriadoHoyActivo: boolean;
  alAlternarFeriadoHoy: (activar: boolean) => void;
  cantidadTrabajadores: number;
  totalDiasTrabajados: number;
  totalHorasExtra: number;
  totalPagoRegular: number;
  totalPagoHorasExtra: number;
  totalDescuentos?: number;
  totalPlanilla: number;
  resumenPagosTrabajadores: ResumenPagoTrabajador[];
  resumenMovimientosHoy: ResumenMovimientosHoy;
  idsTrabajadoresPagados: string[];
  alMarcarTrabajadorPagado: (idEmpleado: string) => void;
  alDesmarcarTrabajadorPagado: (idEmpleado: string) => void;
  moneda: MonedaPlanilla;
}

/**
 * Vista Panel de Control (rol Patrón).
 * Presenta período automático, Feriado Hoy, botón llamativo Resumen Planilla,
 * distribución horizontal de planilla, últimos movimientos de hoy y modal de liquidación en efectivo.
 */
export const VistaPanelPrincipal: React.FC<PropiedadesVistaPanelPrincipal> = ({
  periodo,
  esPeriodoActualAutomatico,
  alRestablecerPeriodoActual,
  fechaHoyIso,
  esFeriadoHoyActivo,
  alAlternarFeriadoHoy,
  cantidadTrabajadores,
  totalDiasTrabajados,
  totalHorasExtra,
  totalPagoRegular,
  totalPagoHorasExtra,
  totalDescuentos = 0,
  totalPlanilla,
  resumenPagosTrabajadores,
  resumenMovimientosHoy,
  idsTrabajadoresPagados,
  alMarcarTrabajadorPagado,
  alDesmarcarTrabajadorPagado,
  moneda
}) => {
  const [mostrarConfirmacionFeriado, setMostrarConfirmacionFeriado] = useState(false);
  const [mostrarResumenPagos, setMostrarResumenPagos] = useState(false);
  const [pestanaResumen, setPestanaResumen] = useState<'pendientes' | 'pagados'>('pendientes');
  const [trabajadorAConfirmarPago, setTrabajadorAConfirmarPago] =
    useState<ResumenPagoTrabajador | null>(null);

  const totalPlanillaNeta = useMemo(
    () => resumenPagosTrabajadores.reduce((acum, item) => acum + item.totalNeto, 0),
    [resumenPagosTrabajadores]
  );
  const totalBrutoDistribucion = totalPagoRegular + totalPagoHorasExtra;
  const porcentajeDias =
    totalBrutoDistribucion > 0 ? (totalPagoRegular / totalBrutoDistribucion) * 100 : 0;
  const porcentajeExtra =
    totalBrutoDistribucion > 0 ? (totalPagoHorasExtra / totalBrutoDistribucion) * 100 : 0;

  const radioDonut = 46;
  const circunferenciaDonut = 2 * Math.PI * radioDonut;
  const longitudArcoDias = (porcentajeDias / 100) * circunferenciaDonut;
  const longitudArcoExtra = (porcentajeExtra / 100) * circunferenciaDonut;

  const conjuntoPagados = useMemo(
    () => new Set(idsTrabajadoresPagados),
    [idsTrabajadoresPagados]
  );

  const { trabajadoresPendientes, trabajadoresPagados, totalPendienteEfectivo, cantidadSinSaldo } =
    useMemo(() => {
      const conSaldo = resumenPagosTrabajadores.filter((item) => item.totalNeto > 0);
      const pendientes = conSaldo
        .filter((item) => !conjuntoPagados.has(item.idEmpleado))
        .sort((a, b) => b.totalNeto - a.totalNeto);
      const pagados = conSaldo
        .filter((item) => conjuntoPagados.has(item.idEmpleado))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

      const sumaPendiente = pendientes.reduce((acum, item) => acum + item.totalNeto, 0);
      return {
        trabajadoresPendientes: pendientes,
        trabajadoresPagados: pagados,
        totalPendienteEfectivo: sumaPendiente,
        cantidadSinSaldo: resumenPagosTrabajadores.length - conSaldo.length
      };
    }, [resumenPagosTrabajadores, conjuntoPagados]);

  const feriadoCalendarioHoy = obtenerFeriadoGuatemala(fechaHoyIso);
  const fechaHoyHumana = formatearFechaHumana(fechaHoyIso);
  const textoTiempoExtra = formatearTiempoRelativoCorto(
    resumenMovimientosHoy.ultimaActualizacionExtraIso
  );
  const textoTiempoDescuento = formatearTiempoRelativoCorto(
    resumenMovimientosHoy.ultimoDescuentoIso
  );

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2 max-w-2xl mx-auto select-none overflow-y-auto overscroll-contain"
    >
      {/* Barra automática del período vigente */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: CURVA_EASING_SUAVE }}
        className="shrink-0 tarjeta-industrial border border-white/20 rounded-2xl px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/50 flex items-center justify-center shrink-0">
            <Calendar className="w-3.5 h-3.5 text-teal-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Período Automático
              </span>
              <span className="text-slate-500" aria-hidden="true">
                &middot;
              </span>
              <span className="text-[10px] text-emerald-300 font-bold">
                {esPeriodoActualAutomatico ? 'En curso' : 'Histórico'}
              </span>
            </div>
            <p className="text-xs font-extrabold text-white truncate tabular-nums mt-0.5">
              <TextoDecodificado texto={periodo.etiqueta} duracionMs={440} />
            </p>
          </div>
        </div>

        {!esPeriodoActualAutomatico && (
          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            onClick={alRestablecerPeriodoActual}
            title="Volver al período actual"
            aria-label="Volver al período actual"
            className="h-8 px-2.5 rounded-lg bg-teal-500/25 hover:bg-teal-500 text-teal-200 hover:text-slate-950 border border-teal-400/55 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Actual</span>
          </motion.button>
        )}
      </motion.section>

      {/* Arquitectura ejecutiva de Día Feriado Oficial con botón dedicado */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.04, ease: CURVA_EASING_SUAVE }}
        className="shrink-0"
      >
        <div
          className={`w-full rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-3 transition-all ${
            esFeriadoHoyActivo
              ? 'bg-gradient-to-r from-[#2e1065]/95 via-[#4c1d95]/85 to-[#312e81]/95 backdrop-blur-xl border-violet-400/80 shadow-[0_12px_30px_-8px_rgba(139,92,246,0.6)]'
              : 'tarjeta-industrial border-white/20'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-all ${
                esFeriadoHoyActivo
                  ? 'bg-violet-500 border-violet-300 text-white shadow-[0_0_16px_-2px_rgba(167,139,250,0.85)]'
                  : 'bg-violet-500/18 border-violet-400/45 text-violet-300'
              }`}
            >
              <CalendarHeart className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
                  Día Feriado
                </span>
                <span className="text-slate-400 text-xs" aria-hidden="true">
                  &middot;
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-200 tabular-nums">
                  {fechaHoyHumana.formatoCorto}
                </span>
                <span className="text-slate-400 text-xs" aria-hidden="true">
                  &middot;
                </span>
                <span
                  className={`text-[11px] font-extrabold ${
                    esFeriadoHoyActivo ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {esFeriadoHoyActivo ? 'Activo (Pago ×2)' : 'Inactivo'}
                </span>
              </div>
              <p
                className={`text-[11px] truncate mt-0.5 ${
                  esFeriadoHoyActivo
                    ? 'text-violet-100 font-medium'
                    : feriadoCalendarioHoy
                      ? 'text-violet-200 font-semibold'
                      : 'text-slate-300/90'
                }`}
              >
                {esFeriadoHoyActivo
                  ? 'Aplicado hoy a toda la planilla de trabajo'
                  : feriadoCalendarioHoy
                    ? `Sugerido hoy: ${feriadoCalendarioHoy.nombre}`
                    : 'Asueto global con pago doble para todo el personal'}
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            aria-pressed={esFeriadoHoyActivo}
            onClick={() => setMostrarConfirmacionFeriado(true)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold tracking-wide border flex items-center gap-1.5 shrink-0 cursor-pointer transition-all whitespace-nowrap ${
              esFeriadoHoyActivo
                ? 'bg-white/15 hover:bg-red-500/90 text-white border-white/35 hover:border-red-300/80 shadow-sm'
                : 'bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-400 hover:to-indigo-400 text-white border-violet-300/60 shadow-[0_6px_18px_-4px_rgba(139,92,246,0.8)]'
            }`}
          >
            <Power className="w-3.5 h-3.5 shrink-0" />
            <span>{esFeriadoHoyActivo ? 'Desactivar' : 'Activar'}</span>
          </motion.button>
        </div>
      </motion.section>

      {/* Botón principal: Resumen Planilla en verde esmeralda intenso */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.08, ease: CURVA_EASING_SUAVE }}
        className="shrink-0"
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.008 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            setPestanaResumen('pendientes');
            setMostrarResumenPagos(true);
          }}
          className="w-full rounded-2xl px-4 py-3.5 tarjeta-cristal-hero hover:brightness-110 border border-emerald-100/85 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/35 flex items-center justify-center text-white shrink-0 shadow-inner">
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-sm sm:text-base font-black text-white tracking-tight block leading-tight">
                Resumen Planilla
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-emerald-50 block mt-0.5 truncate">
                {cantidadTrabajadores}{' '}
                {cantidadTrabajadores === 1 ? 'trabajador' : 'trabajadores'} · Pago en efectivo
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-lg sm:text-xl font-black text-white tabular-nums whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
              <TextoConteoMoneda monto={totalPlanillaNeta} moneda={moneda} duracionMs={720} />
            </span>
            <span className="w-8 h-8 rounded-xl bg-white/20 border border-white/35 flex items-center justify-center text-white group-hover:translate-x-0.5 transition-transform">
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>
        </motion.button>
      </motion.section>

      {/* Tarjeta 1: Distribución de Planilla con anillo ejecutivo + tarjetas de porcentaje */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.12, ease: CURVA_EASING_SUAVE }}
        className="flex-1 min-h-[206px] tarjeta-industrial border border-white/20 rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2.5"
      >
        <div className="shrink-0 flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
            Distribución de Planilla
          </h3>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-between gap-3 sm:gap-5">
          {/* Gráfico circular (Donut) */}
          <div className="relative w-[124px] h-[124px] sm:w-[144px] sm:h-[144px] shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 120 120"
              className="w-full h-full -rotate-90 overflow-visible"
              role="img"
              aria-label={`Salario Días ${porcentajeDias.toFixed(1)}%, Horas Extra ${porcentajeExtra.toFixed(1)}%`}
            >
              <defs>
                <filter id="brillo-esmeralda-donut" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="2.8" floodColor="#2dd4bf" floodOpacity="0.45" />
                </filter>
                <filter id="brillo-ambar-donut" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="2.6" floodColor="#fbbf24" floodOpacity="0.55" />
                </filter>
              </defs>

              {/* Pista base */}
              <circle
                cx="60"
                cy="60"
                r={radioDonut}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="12"
              />

              {/* Arco Salario Días */}
              {longitudArcoDias > 0 && (
                <motion.circle
                  cx="60"
                  cy="60"
                  r={radioDonut}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="12"
                  strokeLinecap={porcentajeExtra > 0 ? 'butt' : 'round'}
                  filter="url(#brillo-esmeralda-donut)"
                  initial={{ strokeDasharray: `0 ${circunferenciaDonut}` }}
                  animate={{ strokeDasharray: `${longitudArcoDias} ${circunferenciaDonut}` }}
                  transition={{ duration: 0.7, ease: CURVA_EASING_SUAVE }}
                />
              )}

              {/* Arco Horas Extra */}
              {longitudArcoExtra > 0 && (
                <motion.circle
                  cx="60"
                  cy="60"
                  r={radioDonut}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDashoffset={-longitudArcoDias}
                  filter="url(#brillo-ambar-donut)"
                  initial={{ strokeDasharray: `0 ${circunferenciaDonut}` }}
                  animate={{ strokeDasharray: `${longitudArcoExtra} ${circunferenciaDonut}` }}
                  transition={{ duration: 0.7, delay: 0.1, ease: CURVA_EASING_SUAVE }}
                />
              )}
            </svg>

            {/* Centro del anillo: BRUTO + total */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
              <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-200 leading-none">
                Bruto
              </span>
              <span className="text-sm sm:text-base font-black text-white tabular-nums mt-1 leading-none whitespace-nowrap drop-shadow-sm">
                {formatearMoneda(totalPlanilla, moneda)}
              </span>
            </div>
          </div>

          {/* Dos tarjetas apiladas a la derecha */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
            {/* Tarjeta Salario Días */}
            <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 px-3 py-2 sm:py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                  Salario Días
                </span>
                <span className="text-[11px] sm:text-xs font-black text-emerald-300 tabular-nums shrink-0">
                  {porcentajeDias.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1.5 mt-1">
                <span className="text-sm sm:text-base font-black text-emerald-300 tabular-nums whitespace-nowrap">
                  {formatearMoneda(totalPagoRegular, moneda)}
                </span>
                <span className="text-[10px] font-semibold text-emerald-100/80 tabular-nums shrink-0">
                  {totalDiasTrabajados} d
                </span>
              </div>
            </div>

            {/* Tarjeta Horas Extra */}
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/35 px-3 py-2 sm:py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-white truncate">
                  Horas Extra
                </span>
                <span className="text-[11px] sm:text-xs font-black text-amber-300 tabular-nums shrink-0">
                  {porcentajeExtra.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1.5 mt-1">
                <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums whitespace-nowrap">
                  {formatearMoneda(totalPagoHorasExtra, moneda)}
                </span>
                <span className="text-[10px] font-semibold text-amber-100/80 tabular-nums shrink-0">
                  +{totalHorasExtra} h
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Pie de distribución */}
        <div className="shrink-0 border-t border-white/15 pt-2 flex items-center justify-between gap-2 text-[11px] text-slate-200">
          <span className="tabular-nums">
            Total bruto:{' '}
            <strong className="text-white font-black">
              {formatearMoneda(totalPlanilla, moneda)}
            </strong>
          </span>
          {totalDescuentos > 0 ? (
            <span className="text-red-300 font-extrabold tabular-nums">
              Desc: -{formatearMoneda(totalDescuentos, moneda)}
            </span>
          ) : (
            <span className="text-emerald-300 font-bold">Sin descuentos</span>
          )}
        </div>
      </motion.section>

      {/* Tarjeta 2: Últimos Movimientos de Planilla (mini resumen de hoy) */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.16, ease: CURVA_EASING_SUAVE }}
        className="shrink-0 tarjeta-industrial border border-white/20 rounded-2xl p-3 sm:p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
            Últimos Movimientos de Planilla
          </h3>
          <span className="text-[11px] font-extrabold text-emerald-300">Hoy</span>
        </div>

        <div className="space-y-2">
          {/* Movimiento 1: Horas extra realizadas hoy */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-300 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {resumenMovimientosHoy.horasExtraHoy > 0
                    ? `Registro de +${resumenMovimientosHoy.horasExtraHoy}h extra`
                    : 'Sin horas extra hoy'}
                </p>
                <p className="text-[10px] text-slate-300/80 truncate mt-0.5 leading-tight">
                  {resumenMovimientosHoy.horasExtraHoy > 0
                    ? `De ${resumenMovimientosHoy.trabajadoresConExtraHoy} ${
                        resumenMovimientosHoy.trabajadoresConExtraHoy === 1
                          ? 'trabajador'
                          : 'trabajadores'
                      }${textoTiempoExtra ? ` · ${textoTiempoExtra}` : ''}`
                    : `De ${resumenMovimientosHoy.trabajaronHoy} ${
                        resumenMovimientosHoy.trabajaronHoy === 1
                          ? 'trabajador que laboró'
                          : 'trabajadores que laboraron'
                      } hoy`}
                </p>
              </div>
            </div>
            <span className="text-xs sm:text-sm font-black text-amber-300 tabular-nums whitespace-nowrap shrink-0">
              {formatearMoneda(resumenMovimientosHoy.montoHorasExtraHoy, moneda)}
            </span>
          </div>

          {/* Movimiento 2: Descuentos aplicados hoy */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-red-500/20 border border-red-400/45 text-red-300 flex items-center justify-center shrink-0">
                <MinusCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {resumenMovimientosHoy.cantidadDescuentosHoy > 0
                    ? resumenMovimientosHoy.cantidadDescuentosHoy === 1
                      ? 'Descuento aplicado'
                      : `${resumenMovimientosHoy.cantidadDescuentosHoy} descuentos aplicados`
                    : 'Sin descuentos hoy'}
                </p>
                <p className="text-[10px] text-slate-300/80 truncate mt-0.5 leading-tight">
                  {resumenMovimientosHoy.cantidadDescuentosHoy > 0
                    ? textoTiempoDescuento || 'Aplicado hoy'
                    : 'Ninguna deducción hoy'}
                </p>
              </div>
            </div>
            <span
              className={`text-xs sm:text-sm font-black tabular-nums whitespace-nowrap shrink-0 ${
                resumenMovimientosHoy.montoDescuentosHoy > 0
                  ? 'text-red-300'
                  : 'text-slate-400'
              }`}
            >
              {resumenMovimientosHoy.montoDescuentosHoy > 0
                ? `-${formatearMoneda(resumenMovimientosHoy.montoDescuentosHoy, moneda)}`
                : formatearMoneda(0, moneda)}
            </span>
          </div>

          {/* Movimiento 3: Trabajadores que laboraron hoy vs total */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 flex items-center justify-center shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  Cálculo Salario Días ({resumenMovimientosHoy.diasPagadosHoy} d)
                </p>
                <p className="text-[10px] text-slate-300/80 truncate mt-0.5 leading-tight">
                  {resumenMovimientosHoy.trabajaronHoy}{' '}
                  {resumenMovimientosHoy.trabajaronHoy === 1
                    ? 'persona trabajó'
                    : 'personas trabajaron'}
                  {resumenMovimientosHoy.noTrabajaronHoy > 0
                    ? ` · ${resumenMovimientosHoy.noTrabajaronHoy} sin laborar`
                    : ` de ${resumenMovimientosHoy.trabajadoresTotales}`}
                </p>
              </div>
            </div>
            <span className="text-xs sm:text-sm font-black text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
              {formatearMoneda(resumenMovimientosHoy.montoSalarioDiasHoy, moneda)}
            </span>
          </div>
        </div>
      </motion.section>

      {/* Modal Resumen de Pago en Efectivo (domina verde esmeralda + rojo intenso para quitar pagados) */}
      <ModalAnimado
        estaAbierto={mostrarResumenPagos}
        alCerrar={() => setMostrarResumenPagos(false)}
        etiquetaAria="Resumen de pago en efectivo"
        clasesContenedor="w-full max-w-md max-h-[88dvh] bg-[#10192e]/95 backdrop-blur-xl border border-teal-300/40 rounded-2xl shadow-[0_20px_55px_-12px_rgba(13,148,136,0.45)] flex flex-col overflow-hidden"
      >
        <div className="shrink-0 px-4 py-3 border-b border-emerald-500/35 flex items-center justify-between gap-2 bg-gradient-to-r from-emerald-500/25 via-teal-500/15 to-slate-950/90">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/35 to-teal-500/25 border border-emerald-400/70 flex items-center justify-center text-emerald-200 shrink-0 shadow-[0_0_12px_-3px_rgba(16,185,129,0.6)]">
              <Banknote className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-black text-white leading-tight truncate">
                Resumen de Pago en Efectivo
              </h4>
              <p className="text-[10px] text-emerald-300/95 font-semibold truncate mt-0.5">
                {periodo.etiqueta}
              </p>
            </div>
          </div>
          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            onClick={() => setMostrarResumenPagos(false)}
            aria-label="Cerrar resumen"
            className="text-slate-300 hover:text-white p-1.5 rounded-lg bg-slate-900/70 hover:bg-slate-800 border border-slate-700/60 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        {/* Indicadores totales con fuerte presencia verde esmeralda */}
        <div className="shrink-0 px-4 pt-3 pb-2 grid grid-cols-2 gap-2 bg-gradient-to-b from-emerald-950/20 to-transparent">
          <div className="px-3 py-2 rounded-xl bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/40 border border-emerald-500/35 shadow-sm">
            <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80 block">
              Total Planilla
            </span>
            <span className="text-sm font-black text-white tabular-nums mt-0.5 block">
              {formatearMoneda(totalPlanillaNeta, moneda)}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-gradient-to-br from-emerald-500/25 via-emerald-600/15 to-teal-600/20 border border-emerald-400/70 shadow-[0_0_18px_-5px_rgba(16,185,129,0.6)]">
            <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-200 block">
              Pendiente Efectivo
            </span>
            <span className="text-sm font-black text-emerald-300 tabular-nums mt-0.5 block drop-shadow-[0_0_8px_rgba(52,211,153,0.45)]">
              {formatearMoneda(totalPendienteEfectivo, moneda)}
            </span>
          </div>
        </div>

        {/* Pestañas Pendientes / Pagados con indicador compartido layoutId */}
        {trabajadoresPagados.length > 0 && (
          <div className="shrink-0 px-4 pb-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPestanaResumen('pendientes')}
              className={`relative flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer z-10 ${
                pestanaResumen === 'pendientes'
                  ? 'text-slate-950'
                  : 'bg-slate-950 border border-emerald-500/30 text-emerald-200/80 hover:text-white'
              }`}
            >
              {pestanaResumen === 'pendientes' && (
                <motion.span
                  layoutId="tab-resumen-pagos"
                  transition={RESORTE_INDICADOR}
                  className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-emerald-400 to-teal-400 shadow-[0_4px_12px_-3px_rgba(16,185,129,0.65)]"
                />
              )}
              Por pagar ({trabajadoresPendientes.length})
            </button>
            <button
              type="button"
              onClick={() => setPestanaResumen('pagados')}
              className={`relative flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer z-10 ${
                pestanaResumen === 'pagados'
                  ? 'text-slate-950'
                  : 'bg-slate-950 border border-sky-500/30 text-sky-200/80 hover:text-white'
              }`}
            >
              {pestanaResumen === 'pagados' && (
                <motion.span
                  layoutId="tab-resumen-pagos"
                  transition={RESORTE_INDICADOR}
                  className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-400 shadow-[0_4px_12px_-3px_rgba(56,189,248,0.65)]"
                />
              )}
              Pagados ({trabajadoresPagados.length})
            </button>
          </div>
        )}

        {/* Lista desplazable de trabajadores */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-2">
          {pestanaResumen === 'pendientes' ? (
            trabajadoresPendientes.length > 0 ? (
              <>
                <AnimatePresence initial={false}>
                  {trabajadoresPendientes.map((item) => (
                    <motion.div
                      layout
                      key={item.idEmpleado}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.16 } }}
                      transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                      className="px-3 py-2 min-h-[50px] rounded-xl bg-gradient-to-r from-slate-950 via-slate-950 to-emerald-950/30 border border-emerald-500/30 hover:border-emerald-400/60 flex items-center justify-between gap-2.5 transition-colors shadow-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ImagenAvatar
                          origenUrl={item.fotoPerfil}
                          textoAlternativo={item.nombre}
                          clasesCss="w-9 h-9 rounded-full object-cover border-2 border-emerald-400/70 shrink-0"
                        />
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.nombre}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="min-w-[88px] text-right px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-sm font-black text-emerald-300 tabular-nums whitespace-nowrap">
                          {formatearMoneda(item.totalNeto, moneda)}
                        </span>
                        <motion.button
                          type="button"
                          {...PROPS_PULSO_TACTIL}
                          onClick={() => setTrabajadorAConfirmarPago(item)}
                          title="Quitar · Trabajador pagado"
                          aria-label={`Marcar a ${item.nombre} como trabajador pagado`}
                          className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 border border-red-300/65 text-white flex items-center justify-center shadow-[0_4px_14px_-3px_rgba(220,38,38,0.8)] transition-all cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4 stroke-[2.5]" />
                        </motion.button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {cantidadSinSaldo > 0 && (
                  <p className="text-[10px] text-center text-emerald-300/65 pt-1">
                    {cantidadSinSaldo} trabajador{cantidadSinSaldo === 1 ? '' : 'es'} con Q 0.00 en este período.
                  </p>
                )}
              </>
            ) : (
              <div className="py-8 px-4 text-center rounded-xl bg-emerald-500/18 border border-emerald-400/60 space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <p className="text-xs font-bold text-white">
                  {trabajadoresPagados.length > 0
                    ? 'Todos los trabajadores con saldo ya fueron pagados'
                    : 'Sin montos pendientes en esta catorcena'}
                </p>
                <p className="text-[11px] text-emerald-200/75">
                  {trabajadoresPagados.length > 0
                    ? 'Puedes consultar el listado en la pestaña "Pagados".'
                    : 'Cuando los colaboradores acumulen días u horas extra aparecerán aquí.'}
                </p>
              </div>
            )
          ) : (
            <AnimatePresence initial={false}>
              {trabajadoresPagados.map((item) => (
                <motion.div
                  layout
                  key={item.idEmpleado}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.16 } }}
                  transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                  className="px-3 py-2 min-h-[50px] rounded-xl bg-gradient-to-r from-emerald-950/50 via-slate-950 to-teal-950/35 border border-emerald-400/45 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <ImagenAvatar
                      origenUrl={item.fotoPerfil}
                      textoAlternativo={item.nombre}
                      clasesCss="w-9 h-9 rounded-full object-cover border-2 border-emerald-400/75 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">
                        {item.nombre}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-emerald-300 mt-0.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        Trabajador pagado
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-emerald-300/85 tabular-nums line-through whitespace-nowrap">
                      {formatearMoneda(item.totalNeto, moneda)}
                    </span>
                    <motion.button
                      type="button"
                      {...PROPS_PULSO_TACTIL}
                      onClick={() => alDesmarcarTrabajadorPagado(item.idEmpleado)}
                      title="Volver a pendientes"
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500 border border-sky-400/50 text-sky-200 hover:text-slate-950 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </motion.button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </ModalAnimado>

      {/* Modal de confirmación "Trabajador pagado" */}
      <ModalAnimado
        estaAbierto={Boolean(trabajadorAConfirmarPago)}
        alCerrar={() => setTrabajadorAConfirmarPago(null)}
        etiquetaAria="Confirmar pago en efectivo"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-emerald-400/60 rounded-2xl p-5 space-y-4 shadow-[0_20px_50px_-15px_rgba(16,185,129,0.45)] overflow-hidden"
      >
        {trabajadorAConfirmarPago && (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-emerald-500/30 pb-3 bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent -mx-5 -mt-5 px-5 pt-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <ImagenAvatar
                  origenUrl={trabajadorAConfirmarPago.fotoPerfil}
                  textoAlternativo={trabajadorAConfirmarPago.nombre}
                  clasesCss="w-10 h-10 rounded-full object-cover border-2 border-emerald-400/80 shrink-0 shadow-sm"
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-black text-white leading-tight">
                    Trabajador pagado
                  </h4>
                  <p className="text-[11px] text-emerald-300 font-semibold mt-0.5 truncate">
                    {trabajadorAConfirmarPago.nombre}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrabajadorAConfirmarPago(null)}
                aria-label="Cerrar confirmación"
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-950/50 via-slate-950 to-teal-950/35 border border-emerald-500/45 text-xs text-slate-200 space-y-1.5 leading-relaxed">
              <p>
                ¿Confirmas que ya entregaste{' '}
                <strong className="text-emerald-300 font-black tabular-nums">
                  {formatearMoneda(trabajadorAConfirmarPago.totalNeto, moneda)}
                </strong>{' '}
                en efectivo a <strong className="text-white">{trabajadorAConfirmarPago.nombre}</strong>?
              </p>
              <p className="text-[11px] text-emerald-200/80">
                Se quitará de la lista pendiente de pago de esta catorcena.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => setTrabajadorAConfirmarPago(null)}
                className="min-h-[42px] py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancelar
              </motion.button>
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => {
                  alMarcarTrabajadorPagado(trabajadorAConfirmarPago.idEmpleado);
                  setTrabajadorAConfirmarPago(null);
                }}
                className="min-h-[42px] py-2.5 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white text-xs font-black shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] cursor-pointer transition-all"
              >
                Trabajador pagado
              </motion.button>
            </div>
          </>
        )}
      </ModalAnimado>

      {/* Modal de confirmación para activar o desactivar el Día Feriado Hoy */}
      <ModalAnimado
        estaAbierto={mostrarConfirmacionFeriado}
        alCerrar={() => setMostrarConfirmacionFeriado(false)}
        etiquetaAria="Confirmación de día feriado"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-violet-400/55 rounded-2xl p-5 space-y-4 shadow-[0_20px_50px_-15px_rgba(139,92,246,0.4)] overflow-hidden"
      >
        <div className="flex items-start justify-between gap-2 border-b border-violet-500/30 pb-3 bg-gradient-to-r from-violet-500/20 via-indigo-500/10 to-transparent -mx-5 -mt-5 px-5 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/35 to-indigo-500/25 border border-violet-400/65 flex items-center justify-center text-violet-200 shrink-0 shadow-sm">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black text-white leading-tight">
                {esFeriadoHoyActivo
                  ? '¿Desactivar día feriado hoy?'
                  : '¿Activar día feriado hoy?'}
              </h4>
              <p className="text-[11px] text-violet-300 font-semibold mt-0.5 capitalize">
                {fechaHoyHumana.formatoLargo}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMostrarConfirmacionFeriado(false)}
            aria-label="Cerrar confirmación"
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-gradient-to-br from-violet-950/45 via-slate-950 to-indigo-950/30 border border-violet-500/40 text-xs text-slate-200 space-y-1.5 leading-relaxed">
          {esFeriadoHoyActivo ? (
            <p>
              Al desactivarlo, hoy volverá a calcularse como jornada ordinaria normal para todos
              los trabajadores (incluyendo registros ya guardados hoy).
            </p>
          ) : (
            <>
              <p>
                Al confirmar, el día de hoy quedará marcado como{' '}
                <strong className="text-violet-300">Feriado / Asueto autorizado</strong> y se
                replicará automáticamente para <strong className="text-white">todos los trabajadores</strong>.
              </p>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            onClick={() => setMostrarConfirmacionFeriado(false)}
            className="min-h-[42px] py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition-colors"
          >
            Cancelar
          </motion.button>
          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            onClick={() => {
              alAlternarFeriadoHoy(!esFeriadoHoyActivo);
              setMostrarConfirmacionFeriado(false);
            }}
            className={`min-h-[42px] py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer transition-all ${
              esFeriadoHoyActivo
                ? 'bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 shadow-[0_6px_16px_-4px_rgba(220,38,38,0.65)]'
                : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-[0_6px_16px_-4px_rgba(139,92,246,0.65)]'
            }`}
          >
            {esFeriadoHoyActivo ? 'Sí, desactivar' : 'Sí, activar hoy'}
          </motion.button>
        </div>
      </ModalAnimado>
    </div>
  );
};
