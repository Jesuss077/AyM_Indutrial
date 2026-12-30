import React from 'react';
import { motion } from 'motion/react';
import { Empleado, MonedaPlanilla, PeriodoCatorcenal, RegistroDiario } from '../../tipos';
import {
  FACTOR_HORA_EXTRA_NORMAL,
  HORAS_JORNADA_ORDINARIA
} from '../../dominio/calculosPlanilla';
import { formatearMoneda, obtenerFechaHoyIsoLocal } from '../../dominio/fechasCatorcena';
import { ImagenAvatar } from '../ImagenAvatar';
import {
  TextoConteoMoneda
} from '../compartidos/TextoAnimado';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL
} from '../../dominio/configuracionMotion';
import { Camera, Wallet } from 'lucide-react';

const INICIALES_DIA_SEMANA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const;

interface PropiedadesVistaInicioTrabajador {
  /** Trabajador autenticado en sesión */
  trabajadorActual: Empleado;
  /** Moneda configurada */
  moneda: MonedaPlanilla;
  /** Período catorcenal automático en curso (solo fecha inicio y fin) */
  periodo: PeriodoCatorcenal;
  /** Los 14 días ISO de la catorcena en curso */
  diasCatorcena: readonly string[];
  /** Registros diarios cargados en planilla */
  registrosDiarios: readonly RegistroDiario[];
  /** Total de días computados en la catorcena */
  diasTrabajados: number;
  /** Total de horas extra acumuladas */
  totalHorasExtra: number;
  /** Monto ganado por días trabajados (salario regular + feriados/dobles) */
  pagoRegular: number;
  /** Monto ganado por horas extra */
  pagoHorasExtra: number;
  /** Total neto estimado a pagar en la catorcena */
  netoEstimadoPeriodo: number;
  /** Total descontado en la catorcena actual */
  totalDescuentosPeriodo: number;
  /** Cantidad de descuentos aplicados en la catorcena actual */
  cantidadDescuentosPeriodo?: number;
  /** Navega al apartado de Descuentos */
  alAbrirDescuentos?: () => void;
  /** Navega al detalle completo de Mi Catorcena */
  alAbrirCatorcena?: () => void;
  /** Abre la fotografía de perfil en grande */
  alAbrirFotoPerfil: (urlFoto: string) => void;
  /** Sube o actualiza la fotografía de perfil del trabajador */
  alSubirFotoPerfil: (evento: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Menú Principal (Inicio) compacto del Trabajador.
 * Muestra el período automático, perfil con Salario Diario y Hora Extra,
 * cuadro destacado de Total Pago, Distribución de Planilla y vista previa del Progreso de Catorcena.
 */
export const VistaInicioTrabajador: React.FC<PropiedadesVistaInicioTrabajador> = ({
  trabajadorActual,
  moneda,
  periodo,
  diasCatorcena,
  registrosDiarios,
  diasTrabajados,
  totalHorasExtra,
  pagoRegular,
  pagoHorasExtra,
  netoEstimadoPeriodo,
  totalDescuentosPeriodo,
  cantidadDescuentosPeriodo = 0,
  alAbrirDescuentos,
  alAbrirCatorcena,
  alAbrirFotoPerfil,
  alSubirFotoPerfil
}) => {
  const esAdministrador = trabajadorActual.rol === 'administrador';

  const tarifaHora = Number.isFinite(trabajadorActual.tarifaPorHora)
    ? trabajadorActual.tarifaPorHora
    : 0;
  const salarioDiario =
    trabajadorActual.salarioDiario || tarifaHora * HORAS_JORNADA_ORDINARIA;
  const valorHoraExtra =
    tarifaHora * (trabajadorActual.multiplicadorHoraExtra || FACTOR_HORA_EXTRA_NORMAL);

  const totalBrutoSinDescuento = pagoRegular + pagoHorasExtra;
  const porcentajeSalarioDias =
    totalBrutoSinDescuento > 0
      ? (pagoRegular / totalBrutoSinDescuento) * 100
      : 0;
  const porcentajeHorasExtra =
    totalBrutoSinDescuento > 0
      ? (pagoHorasExtra / totalBrutoSinDescuento) * 100
      : 0;

  const registrosPorFecha = React.useMemo(() => {
    const mapa = new Map<string, RegistroDiario>();
    for (const registro of registrosDiarios) {
      if (registro.idEmpleado === trabajadorActual.id) {
        mapa.set(registro.fecha, registro);
      }
    }
    return mapa;
  }, [registrosDiarios, trabajadorActual.id]);

  const fechaHoyIso = obtenerFechaHoyIsoLocal();

  const resumenDiasCatorcena = React.useMemo(
    () =>
      diasCatorcena.map((fechaIso) => {
        const [anio, mes, dia] = fechaIso.split('-').map(Number);
        const indiceDia = new Date(anio, mes - 1, dia).getDay();
        const registro = registrosPorFecha.get(fechaIso);
        const trabajo = registro?.estado === 'laborado';
        const esDescanso =
          registro?.estado === 'descanso' || (!registro && fechaIso < fechaHoyIso);
        return {
          fechaIso,
          inicialDia: INICIALES_DIA_SEMANA[indiceDia],
          numeroDia: String(dia).padStart(2, '0'),
          trabajo,
          esDescanso
        };
      }),
    [diasCatorcena, registrosPorFecha, fechaHoyIso]
  );

  const diasLaboradosCount = React.useMemo(
    () => resumenDiasCatorcena.filter((dia) => dia.trabajo).length,
    [resumenDiasCatorcena]
  );

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2.5 max-w-2xl mx-auto select-none overflow-y-auto overscroll-contain pr-0.5"
    >
      {/* Tarjeta de perfil */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: CURVA_EASING_SUAVE }}
        className="shrink-0 tarjeta-industrial border border-white/15 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="relative shrink-0">
            <motion.div whileTap={{ scale: 0.94 }}>
              <ImagenAvatar
                origenUrl={trabajadorActual.fotoPerfil}
                textoAlternativo={trabajadorActual.nombre}
                alPulsar={() => alAbrirFotoPerfil(trabajadorActual.fotoPerfil)}
                clasesCss="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-teal-400/65 shadow cursor-pointer shrink-0"
                titulo="Toca para ampliar foto"
              />
            </motion.div>
            <label
              title="Cambiar foto de perfil"
              aria-label="Cambiar foto de perfil"
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#122638]/90 hover:bg-teal-600 text-teal-300 hover:text-white border border-teal-400/55 flex items-center justify-center cursor-pointer shadow-md transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/*"
                onChange={alSubirFotoPerfil}
                className="hidden"
              />
            </label>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <h2 className="text-xs sm:text-sm font-black text-white leading-tight break-words">
                {trabajadorActual.nombre}
              </h2>
              {esAdministrador && (
                <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-400/15 border border-sky-400/45 text-[9px] font-black uppercase tracking-wide text-sky-300 leading-none">
                  Admin
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-300/90 mt-1 leading-snug break-words">
              {trabajadorActual.puesto}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 shrink-0 min-w-[92px] sm:min-w-[104px]">
          <div className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-right">
            <span className="text-[8.5px] font-bold uppercase tracking-wide text-cyan-200 block leading-none">
              Sal. Diario
            </span>
            <span className="text-xs font-black text-white tabular-nums block mt-0.5 whitespace-nowrap leading-none">
              {formatearMoneda(salarioDiario, moneda)}
            </span>
          </div>

          <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-right">
            <span className="text-[8.5px] font-bold uppercase tracking-wide text-amber-200 block leading-none">
              Hora Extra
            </span>
            <span className="text-xs font-black text-amber-300 tabular-nums block mt-0.5 whitespace-nowrap leading-none">
              {formatearMoneda(valorHoraExtra, moneda)}
            </span>
          </div>
        </div>
      </motion.section>

      {/* Tarjeta principal de Total de Tu Pago en verde esmeralda intenso */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.06, ease: CURVA_EASING_SUAVE }}
        className="shrink-0 rounded-2xl px-4 py-4 sm:py-5 tarjeta-cristal-hero border border-emerald-100/85 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/25 border border-white/50 flex items-center justify-center text-white shrink-0 shadow-inner">
            <Wallet className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
          </div>
          <div className="min-w-0">
            <span className="text-sm sm:text-base font-black uppercase tracking-tight text-white block leading-tight">
              Total de Tu Pago
            </span>
          </div>
        </div>

        <span className="text-2xl sm:text-3xl font-black text-white tabular-nums whitespace-nowrap shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
          <TextoConteoMoneda
            monto={netoEstimadoPeriodo}
            moneda={moneda}
            duracionMs={650}
          />
        </span>
      </motion.section>

      {/* Tarjeta superior: Distribución de Planilla */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.12, ease: CURVA_EASING_SUAVE }}
        className="shrink-0 tarjeta-industrial border border-white/20 rounded-2xl p-3 flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
            Distribución de Planilla
          </h3>
        </div>

        {/* Barra segmentada única de Salario Días vs Horas Extra */}
        <div
          className="w-full h-3 rounded-full bg-white/[0.08] border border-white/10 overflow-hidden flex"
          role="img"
          aria-label={`Distribución de planilla: Salario Días ${formatearMoneda(pagoRegular, moneda)}, Horas Extra ${formatearMoneda(pagoHorasExtra, moneda)}`}
        >
          {totalBrutoSinDescuento > 0 && (
            <>
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: `${porcentajeSalarioDias}%` }}
                transition={{ duration: 0.55, ease: CURVA_EASING_SUAVE }}
                className="h-full bg-gradient-to-r from-teal-400 via-emerald-400 to-emerald-300 shadow-[0_0_10px_rgba(45,212,191,0.4)]"
              />
              {porcentajeHorasExtra > 0 && (
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${porcentajeHorasExtra}%` }}
                  transition={{ duration: 0.55, delay: 0.06, ease: CURVA_EASING_SUAVE }}
                  className={`h-full bg-gradient-to-r from-amber-400 to-orange-400 ${
                    porcentajeSalarioDias > 0 ? 'border-l border-slate-900/60' : ''
                  }`}
                />
              )}
            </>
          )}
        </div>

        {/* Dos mini-tarjetas de montos */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-emerald-500/12 border border-emerald-400/35 rounded-xl px-2.5 py-2 flex flex-col justify-between gap-1 shadow-sm">
            <span className="text-[11px] font-bold text-white truncate">
              Salario Días
            </span>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-sm font-black text-emerald-300 tabular-nums whitespace-nowrap">
                {formatearMoneda(pagoRegular, moneda)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-100/80 tabular-nums whitespace-nowrap">
                {diasTrabajados} d
              </span>
            </div>
          </div>

          <div className="bg-amber-500/12 border border-amber-400/35 rounded-xl px-2.5 py-2 flex flex-col justify-between gap-1 shadow-sm">
            <span className="text-[11px] font-bold text-white truncate">
              Horas Extra
            </span>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-sm font-black text-amber-300 tabular-nums whitespace-nowrap">
                {formatearMoneda(pagoHorasExtra, moneda)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-amber-100/80 tabular-nums whitespace-nowrap">
                +{totalHorasExtra} h
              </span>
            </div>
          </div>
        </div>

        {/* Pie: Total bruto a la izquierda y Descuento a la derecha */}
        <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-200 font-medium">
            Total bruto:{' '}
            <strong className="font-black text-white tabular-nums">
              {formatearMoneda(totalBrutoSinDescuento, moneda)}
            </strong>
          </span>

          {totalDescuentosPeriodo > 0 ? (
            <motion.button
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={alAbrirDescuentos}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-400/65 text-red-100 hover:bg-red-500/30 font-black tabular-nums cursor-pointer transition-colors"
            >
              {cantidadDescuentosPeriodo > 0 && (
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center">
                  {cantidadDescuentosPeriodo}
                </span>
              )}
              <span>Descuento: -{formatearMoneda(totalDescuentosPeriodo, moneda)}</span>
            </motion.button>
          ) : (
            <span className="text-emerald-300 font-bold">Sin descuentos</span>
          )}
        </div>
      </motion.section>

      {/* Tarjeta inferior: Vista previa de Progreso de Catorcena (14 días trabajados vs no trabajados) */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.16, ease: CURVA_EASING_SUAVE }}
        onClick={alAbrirCatorcena}
        role={alAbrirCatorcena ? 'button' : undefined}
        tabIndex={alAbrirCatorcena ? 0 : undefined}
        onKeyDown={
          alAbrirCatorcena
            ? (evento) => {
                if (evento.key === 'Enter' || evento.key === ' ') {
                  evento.preventDefault();
                  alAbrirCatorcena();
                }
              }
            : undefined
        }
        title={alAbrirCatorcena ? 'Toca para ver el detalle completo en Mi Catorcena' : undefined}
        className={`shrink-0 tarjeta-industrial border border-white/20 rounded-2xl p-3 flex flex-col gap-2.5 ${
          alAbrirCatorcena
            ? 'cursor-pointer hover:border-emerald-400/50 transition-colors'
            : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-white leading-none">
                Progreso de Catorcena
              </h3>
              <span className="text-slate-400" aria-hidden="true">
                &middot;
              </span>
              <span className="text-[11px] font-extrabold text-emerald-300 leading-none">
                En curso
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-200/85 truncate tabular-nums mt-1">
              {periodo.etiqueta}
            </p>
          </div>

          <div className="text-right shrink-0">
            <span className="text-sm font-black text-emerald-300 tabular-nums block leading-none">
              {diasLaboradosCount} / 14
            </span>
            <span className="text-[10px] font-semibold text-slate-300/85 block mt-0.5 leading-none">
              días
            </span>
          </div>
        </div>

        {/* Grilla fija de 14 días (2 filas x 7 días: L M M J V S D) */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {resumenDiasCatorcena.map((dia) => (
            <div key={dia.fechaIso} className="flex flex-col items-center">
              <div
                title={
                  dia.trabajo
                    ? 'Día laborado'
                    : dia.esDescanso
                      ? 'Descanso'
                      : 'Pendiente / próximo'
                }
                className={`w-full h-9 sm:h-10 rounded-lg border flex items-center justify-center text-[11px] sm:text-xs font-extrabold transition-all ${
                  dia.trabajo
                    ? 'bg-emerald-500/30 border-emerald-400 text-white shadow-[0_0_16px_-3px_rgba(16,185,129,0.75)]'
                    : dia.esDescanso
                      ? 'bg-red-500/22 border-red-400/60 text-red-200 shadow-[0_0_12px_-4px_rgba(239,68,68,0.55)]'
                      : 'bg-white/[0.06] border-white/15 text-slate-400'
                }`}
              >
                {dia.inicialDia}
              </div>
              <span
                className={`text-[10px] font-bold tabular-nums mt-1 leading-none ${
                  dia.trabajo
                    ? 'text-emerald-300'
                    : dia.esDescanso
                      ? 'text-red-300'
                      : 'text-slate-400'
                }`}
              >
                {dia.numeroDia}
              </span>
            </div>
          ))}
        </div>
      </motion.section>
    </div>
  );
};
