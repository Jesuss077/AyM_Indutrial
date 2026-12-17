import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CategoriaDescuento,
  DescuentoPlanilla,
  MonedaPlanilla,
  PeriodoCatorcenal
} from '../../tipos';
import { formatearFechaHumana, formatearMoneda } from '../../dominio/fechasCatorcena';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import {
  PROPS_PULSO_TACTIL,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';
import {
  BadgePercent,
  Calendar,
  ChevronRight,
  Clock,
  FileText,
  UserCheck,
  X
} from 'lucide-react';

interface PropiedadesVistaDescuentosTrabajador {
  /** Descuentos pertenecientes únicamente al trabajador en sesión */
  descuentosTrabajador: DescuentoPlanilla[];
  /** Período catorcenal automático en curso */
  periodo: PeriodoCatorcenal;
  /** Arreglo de 14 fechas ISO del período activo */
  diasCatorcena: string[];
  /** Identificador del trabajador */
  idTrabajador: string;
  /** Moneda vigente */
  moneda: MonedaPlanilla;
}

const TITULOS_POR_CATEGORIA: Record<CategoriaDescuento, string> = {
  adelanto: 'Descuento por Adelanto',
  prestamo: 'Descuento por Préstamo',
  herramienta: 'Descuento por Herramienta',
  material: 'Descuento por Material',
  otro: 'Descuento por Otro Motivo'
};

const ESTILOS_CATEGORIA: Record<
  CategoriaDescuento,
  {
    etiqueta: string;
    insignia: string;
    bordeTarjeta: string;
    cajaIcono: string;
  }
> = {
  adelanto: {
    etiqueta: 'Adelanto',
    insignia: 'bg-red-500/20 border-red-400/50 text-red-300',
    bordeTarjeta: 'border-red-500/45 hover:border-red-400/80',
    cajaIcono: 'bg-red-500/20 border-red-400/50 text-red-300'
  },
  prestamo: {
    etiqueta: 'Préstamo',
    insignia: 'bg-violet-500/20 border-violet-400/50 text-violet-300',
    bordeTarjeta: 'border-violet-500/45 hover:border-violet-400/80',
    cajaIcono: 'bg-violet-500/20 border-violet-400/50 text-violet-300'
  },
  herramienta: {
    etiqueta: 'Herramienta',
    insignia: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    bordeTarjeta: 'border-amber-500/45 hover:border-amber-400/80',
    cajaIcono: 'bg-amber-500/20 border-amber-400/50 text-amber-300'
  },
  material: {
    etiqueta: 'Material',
    insignia: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
    bordeTarjeta: 'border-cyan-500/45 hover:border-cyan-400/80',
    cajaIcono: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
  },
  otro: {
    etiqueta: 'Otro',
    insignia: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-300',
    bordeTarjeta: 'border-indigo-500/45 hover:border-indigo-400/80',
    cajaIcono: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-300'
  }
};

/**
 * Pantalla dedicada de Descuentos del Trabajador.
 * Muestra el encabezado informativo de reinicio por catorcena, estado vacío o tarjetas
 * en tono rojo carmesí con distintivo cromático por categoría.
 */
export const VistaDescuentosTrabajador: React.FC<PropiedadesVistaDescuentosTrabajador> = ({
  descuentosTrabajador,
  periodo,
  diasCatorcena,
  moneda
}) => {
  const [descuentoSeleccionado, setDescuentoSeleccionado] = useState<DescuentoPlanilla | null>(
    null
  );

  const conjuntoDiasCatorcena = useMemo(() => new Set(diasCatorcena), [diasCatorcena]);

  const descuentosCatorcenaActiva = useMemo(
    () =>
      descuentosTrabajador
        .filter((descuento) => conjuntoDiasCatorcena.has(descuento.fecha))
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn)),
    [descuentosTrabajador, conjuntoDiasCatorcena]
  );

  return (
    <div data-interfaz-menu="true" className="space-y-4">
      {/* Encabezado informativo con acento rojo claro */}
      <div className="rounded-2xl tarjeta-industrial border border-red-400/45 p-3.5 shadow-sm">
        <h3 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-red-500/25 border border-red-400/55 flex items-center justify-center shrink-0">
            <BadgePercent className="w-4 h-4 text-red-200" />
          </span>
          <span>Mis Descuentos Asignados</span>
        </h3>
        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
          Aquí caerán los descuentos aplicados en esta catorcena y se reinician automáticamente cada
          catorcena.
        </p>
      </div>

      {/* Estado vacío o listado compacto de descuentos por categoría */}
      {descuentosCatorcenaActiva.length === 0 ? (
        <div className="pt-2">
          <div className="tarjeta-industrial border border-red-400/40 rounded-3xl max-w-[305px] sm:max-w-sm mx-auto w-full overflow-hidden">
            <EstadoVacioIlustrado
              Icono={BadgePercent}
              acento="red"
              titulo="Sin descuentos asignados"
              descripcion="No tienes descuentos registrados durante la catorcena actual."
            />
          </div>
        </div>
      ) : (
        <motion.div
          variants={VARIANTE_CONTENEDOR_STAGGER}
          initial="oculto"
          animate="visible"
          className="max-w-[305px] sm:max-w-sm mx-auto w-full space-y-2.5"
        >
          {descuentosCatorcenaActiva.map((descuento) => {
            const [anio, mes, dia] = descuento.fecha.split('-');
            const fechaLegible = anio && mes && dia ? `${dia}/${mes}/${anio}` : descuento.fecha;
            const estiloCat = ESTILOS_CATEGORIA[descuento.categoria];

            return (
              <motion.button
                key={descuento.id}
                type="button"
                variants={VARIANTE_ITEM_STAGGER}
                whileTap={{ scale: 0.98 }}
                onClick={() => setDescuentoSeleccionado(descuento)}
                className={`w-full text-left px-3 py-2.5 rounded-2xl tarjeta-industrial hover:bg-red-500/15 border ${estiloCat.bordeTarjeta} flex items-center justify-between gap-2.5 transition-colors cursor-pointer shadow-[0_6px_18px_-10px_rgba(220,38,38,0.5)]`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${estiloCat.cajaIcono}`}
                  >
                    <BadgePercent className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
                        {TITULOS_POR_CATEGORIA[descuento.categoria]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${estiloCat.insignia}`}
                      >
                        {estiloCat.etiqueta}
                      </span>
                      <span className="text-[10.5px] text-red-200/80 truncate">
                        {fechaLegible}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-black text-red-300 tabular-nums whitespace-nowrap">
                    -{formatearMoneda(descuento.monto, moneda)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-red-300/80 shrink-0" />
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      )}

      {/* Modal con detalle completo al seleccionar un descuento */}
      <ModalAnimado
        estaAbierto={Boolean(descuentoSeleccionado)}
        alCerrar={() => setDescuentoSeleccionado(null)}
        etiquetaAria="Detalle del descuento"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-red-500/50 rounded-3xl p-5 space-y-4 shadow-2xl"
      >
        {descuentoSeleccionado &&
          (() => {
            const fechaHumana = formatearFechaHumana(descuentoSeleccionado.fecha);
            const estiloDetalle = ESTILOS_CATEGORIA[descuentoSeleccionado.categoria];
            const horaRegistro = new Date(descuentoSeleccionado.creadoEn).toLocaleString(
              'es-GT',
              {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              }
            );

            return (
              <>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-red-500/20 border border-red-400/50 flex items-center justify-center">
                      <BadgePercent className="w-4 h-4 text-red-300" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-sm leading-tight">
                        Detalle del Descuento
                      </h4>
                      <span className="text-[10px] text-red-300/85 font-medium">
                        {periodo.etiqueta}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDescuentoSeleccionado(null)}
                    aria-label="Cerrar detalle de descuento"
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Monto destacado */}
                <div className="bg-gradient-to-br from-red-950/50 via-slate-950 to-red-950/35 border border-red-500/45 rounded-2xl p-4 text-center space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-300 block">
                    Descontado de Tu Pago Total
                  </span>
                  <span className="text-3xl font-black text-red-300 tabular-nums block">
                    -{formatearMoneda(descuentoSeleccionado.monto, moneda)}
                  </span>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${estiloDetalle.insignia}`}
                  >
                    {TITULOS_POR_CATEGORIA[descuentoSeleccionado.categoria]}
                  </span>
                </div>

                {/* Por qué / Descripción completa */}
                <div className="bg-slate-950 border border-red-500/30 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                    <FileText className="w-3.5 h-3.5 text-red-400" />
                    <span>Por qué del descuento</span>
                  </div>
                  <p className="text-xs sm:text-sm text-white leading-relaxed">
                    {descuentoSeleccionado.motivo}
                  </p>
                </div>

                {/* Metadatos del descuento */}
                <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-sky-400" />
                      Fecha
                    </span>
                    <span className="text-white font-semibold capitalize">
                      {fechaHumana.formatoLargo}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 inline-flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Asignado por
                    </span>
                    <span className="text-slate-200 font-semibold">
                      {descuentoSeleccionado.asignadoPor}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-red-400" />
                      Registrado el
                    </span>
                    <span className="text-slate-300 font-mono text-[11px]">{horaRegistro}</span>
                  </div>
                </div>

                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  onClick={() => setDescuentoSeleccionado(null)}
                  className="min-h-[42px] w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer transition-colors"
                >
                  Cerrar
                </motion.button>
              </>
            );
          })()}
      </ModalAnimado>
    </div>
  );
};
