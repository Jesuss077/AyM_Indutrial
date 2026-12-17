import React, { useEffect, useRef } from 'react';
import { Clock, X } from 'lucide-react';
import { formatearHora12h } from '../../dominio/motorReglasTurnos';

interface PropiedadesSelectorColumnaHora {
  /** Título descriptivo del panel desplegable (ej. "Hora de Entrada") */
  tituloPanel: string;
  /** Lista de horas válidas a mostrar (0..23) */
  horasDisponibles: number[];
  /** Hora actualmente seleccionada (0..23) o null */
  horaSeleccionada: number | null;
  /** Color de acento visual ('sky' | 'emerald') */
  acentoColor: 'sky' | 'emerald';
  /** Hora sugerida para centrar inicialmente el scroll si no hay selección */
  horaCentradoInicial?: number;
  /** Hora más habitual a resaltar visualmente como sugerencia (sin seleccionarla automáticamente) */
  horaSugerida?: number;
  /** Callback al elegir una hora */
  alSeleccionarHora: (hora: number) => void;
  /** Callback para cerrar el panel desplegado */
  alCerrarPanel: () => void;
  /** Configuración opcional para alternar Mismo día / Día siguiente (solo Salida) */
  selectorDia?: {
    desplazamiento: number;
    etiquetaMismoDia: string;
    etiquetaDiaSiguiente: string;
    mismoDiaDeshabilitado?: boolean;
    alCambiarDia: (desplazamiento: number) => void;
  };
  /** Mensaje opcional si aún falta seleccionar entrada antes de filtrar salida */
  mensajeSinOpciones?: {
    texto: string;
    textoAccion?: string;
    alEjecutarAccion?: () => void;
  };
}

/**
 * Panel desplegable compacto en página con columna tipo lista de trabajadores
 * para seleccionar una hora válida sin usar el `<select>` nativo del dispositivo.
 */
export const SelectorColumnaHora: React.FC<PropiedadesSelectorColumnaHora> = ({
  tituloPanel,
  horasDisponibles,
  horaSeleccionada,
  acentoColor,
  horaCentradoInicial = 7,
  horaSugerida,
  alSeleccionarHora,
  alCerrarPanel,
  selectorDia,
  mensajeSinOpciones
}) => {
  const referenciaLista = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const contenedor = referenciaLista.current;
    if (!contenedor || horasDisponibles.length === 0) return;

    const horaPorDefectoScroll =
      horaSugerida !== undefined && horasDisponibles.includes(horaSugerida)
        ? horaSugerida
        : horasDisponibles.includes(horaCentradoInicial)
          ? horaCentradoInicial
          : horasDisponibles[0];

    const horaObjetivo =
      horaSeleccionada !== null && horasDisponibles.includes(horaSeleccionada)
        ? horaSeleccionada
        : horaPorDefectoScroll;

    const idFrame = window.requestAnimationFrame(() => {
      const botonObjetivo = contenedor.querySelector<HTMLButtonElement>(
        `[data-hora="${horaObjetivo}"]`
      );
      if (!botonObjetivo) return;

      const rectContenedor = contenedor.getBoundingClientRect();
      const rectBoton = botonObjetivo.getBoundingClientRect();
      const desplazamientoCalculado =
        contenedor.scrollTop +
        (rectBoton.top - rectContenedor.top) -
        contenedor.clientHeight / 2 +
        rectBoton.height / 2;

      contenedor.scrollTo({
        top: Math.max(0, desplazamientoCalculado),
        behavior: 'auto'
      });
    });

    return () => window.cancelAnimationFrame(idFrame);
  }, [horasDisponibles, horaSeleccionada, horaCentradoInicial, horaSugerida]);

  const esAcentoSky = acentoColor === 'sky';
  const clasesFilaActiva = esAcentoSky
    ? 'bg-sky-600/35 border-sky-400 text-white shadow-[0_0_12px_-4px_rgba(56,189,248,0.5)]'
    : 'bg-emerald-600/35 border-emerald-400 text-white shadow-[0_0_12px_-4px_rgba(16,185,129,0.5)]';
  const clasesEtiquetaSugerida = esAcentoSky
    ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
    : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300';
  const clasesPuntoActivo = esAcentoSky
    ? 'bg-sky-400 border-sky-200 shadow-[0_0_8px_rgba(56,189,248,0.9)]'
    : 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.9)]';

  return (
    <div
      className={`bg-slate-900 border rounded-xl p-2.5 space-y-2 animacion-escalon-1 overflow-hidden ${
        esAcentoSky
          ? 'border-sky-400/50 shadow-[0_8px_24px_-8px_rgba(56,189,248,0.4)]'
          : 'border-emerald-400/50 shadow-[0_8px_24px_-8px_rgba(16,185,129,0.4)]'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 pb-2 -mx-2.5 -mt-2.5 px-2.5 pt-2.5 border-b ${
          esAcentoSky
            ? 'border-sky-500/30 bg-gradient-to-r from-sky-500/20 via-cyan-500/10 to-transparent'
            : 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent'
        }`}
      >
        <span className="text-[11px] font-black uppercase text-white flex items-center gap-1.5">
          <Clock
            className={`w-3.5 h-3.5 ${esAcentoSky ? 'text-sky-300' : 'text-emerald-300'}`}
          />
          <span>{tituloPanel}</span>
        </span>
        <button
          type="button"
          onClick={alCerrarPanel}
          aria-label={`Cerrar ${tituloPanel}`}
          className="p-1 rounded-lg bg-slate-950/80 border border-slate-700/70 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {selectorDia && (
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
          <button
            type="button"
            disabled={selectorDia.mismoDiaDeshabilitado}
            onClick={() => selectorDia.alCambiarDia(0)}
            className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold transition-colors truncate ${
              selectorDia.mismoDiaDeshabilitado
                ? 'text-slate-600 cursor-not-allowed'
                : selectorDia.desplazamiento === 0
                  ? 'bg-slate-800 text-sky-300 cursor-pointer'
                  : 'text-slate-400 hover:text-slate-200 cursor-pointer'
            }`}
          >
            {selectorDia.etiquetaMismoDia}
          </button>
          <button
            type="button"
            onClick={() => selectorDia.alCambiarDia(1)}
            className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold transition-colors cursor-pointer truncate ${
              selectorDia.desplazamiento === 1
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {selectorDia.etiquetaDiaSiguiente}
          </button>
        </div>
      )}

      {mensajeSinOpciones ? (
        <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-center space-y-2">
          <p className="text-[11px] text-amber-200 font-semibold">
            {mensajeSinOpciones.texto}
          </p>
          {mensajeSinOpciones.textoAccion && mensajeSinOpciones.alEjecutarAccion && (
            <button
              type="button"
              onClick={mensajeSinOpciones.alEjecutarAccion}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
            >
              {mensajeSinOpciones.textoAccion}
            </button>
          )}
        </div>
      ) : (
        <div
          ref={referenciaLista}
          role="listbox"
          aria-label={tituloPanel}
          className="relative h-44 overflow-y-auto overscroll-contain rounded-lg bg-slate-950 border border-slate-800 p-1.5 space-y-1"
        >
          {horasDisponibles.map((hora) => {
            const estaActiva = horaSeleccionada === hora;
            const esSugerida = horaSugerida === hora;
            return (
              <button
                key={`opcion-hora-${tituloPanel}-${hora}`}
                type="button"
                role="option"
                aria-selected={estaActiva}
                data-hora={hora}
                onClick={() => alSeleccionarHora(hora)}
                className={`w-full px-3 py-2 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer active:scale-[0.99] ${
                  estaActiva
                    ? clasesFilaActiva
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold tabular-nums">
                    {formatearHora12h(hora)}
                  </span>
                  {esSugerida && (
                    <span
                      className={`text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${clasesEtiquetaSugerida}`}
                    >
                      Habitual
                    </span>
                  )}
                </div>
                <span
                  className={`w-3 h-3 rounded-full border shrink-0 transition-all ${
                    estaActiva
                      ? clasesPuntoActivo
                      : 'bg-slate-950 border-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
