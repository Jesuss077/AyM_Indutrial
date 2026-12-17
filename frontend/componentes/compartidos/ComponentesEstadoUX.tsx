import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloudCheck, WifiOff } from 'lucide-react';
import { CURVA_EASING_SUAVE, RESORTE_INDICADOR } from '../../dominio/configuracionMotion';
import { EmblemaHexagonalAnimado } from './VentanaCargaValidacion';

/**
 * Pantalla inicial personalizada breve de A&M Industrial durante la hidratación de datos locales.
 */
export const PantallaCargaInicial: React.FC = () => {
  return (
    <div className="fixed inset-0 bg-slate-950 fondo-aura-industrial flex flex-col items-center justify-center p-6 select-none text-white">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CURVA_EASING_SUAVE }}
        className="flex flex-col items-center gap-4 text-center max-w-xs w-full"
      >
        <EmblemaHexagonalAnimado tamano={96} colorAcento="#fbbf24" />

        <div className="space-y-1">
          <h1 className="text-lg font-black tracking-tight animacion-flujo-degradado">
            A&M Industrial
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            Cargando sistema de planilla...
          </p>
        </div>

        {/* Barra de carga lineal fluida */}
        <div className="w-44 h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            className="w-1/2 h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-400"
          />
        </div>
      </motion.div>
    </div>
  );
};

interface PropiedadesEsqueletoLista {
  filas?: number;
}

/**
 * Cargador tipo Skeleton para listas dinámicas y transiciones de datos.
 */
export const EsqueletoLista: React.FC<PropiedadesEsqueletoLista> = ({ filas = 5 }) => {
  return (
    <div className="p-2.5 space-y-2" aria-busy="true" aria-label="Cargando elementos">
      {Array.from({ length: filas }, (_vacio, indice) => (
        <div
          key={`esqueleto-${indice}`}
          className="h-11 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-7 h-7 rounded-full esqueleto-brillo shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-2.5 w-32 rounded esqueleto-brillo" />
              <div className="h-2 w-20 rounded esqueleto-brillo" />
            </div>
          </div>
          <div className="h-5 w-16 rounded-lg esqueleto-brillo shrink-0" />
        </div>
      ))}
    </div>
  );
};

interface PropiedadesEstadoVacioIlustrado {
  Icono: React.ComponentType<{ className?: string }>;
  titulo: string;
  descripcion: string;
  acento?: 'emerald' | 'silver' | 'sky' | 'blue' | 'red' | 'violet' | 'cyan' | 'amber' | 'orange';
  accion?: {
    etiqueta: string;
    alPulsar: () => void;
  };
}

const COLORES_ESTADO_VACIO = {
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400',
  silver: 'bg-slate-300/15 border-slate-300/40 text-slate-200',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-400',
  blue: 'bg-blue-500/15 border-blue-500/35 text-blue-400',
  red: 'bg-red-500/15 border-red-500/35 text-red-400',
  violet: 'bg-violet-500/15 border-violet-500/35 text-violet-400',
  cyan: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-400',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-400',
  orange: 'bg-orange-500/15 border-orange-500/35 text-orange-400'
};

/**
 * Estado vacío ilustrado reutilizable con entrada suave y acción opcional.
 */
export const EstadoVacioIlustrado: React.FC<PropiedadesEstadoVacioIlustrado> = ({
  Icono,
  titulo,
  descripcion,
  acento = 'sky',
  accion
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.28, ease: CURVA_EASING_SUAVE }}
      className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3"
    >
      <div
        className={`relative w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg ${COLORES_ESTADO_VACIO[acento]}`}
      >
        <Icono className="w-7 h-7" />
      </div>
      <div className="space-y-1 max-w-xs">
        <p className="text-xs sm:text-sm font-bold text-white">{titulo}</p>
        <p className="text-[11px] text-slate-400 leading-relaxed">{descripcion}</p>
      </div>
      {accion && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={accion.alPulsar}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white cursor-pointer transition-colors"
        >
          {accion.etiqueta}
        </motion.button>
      )}
    </motion.div>
  );
};

interface PropiedadesProgresoCargaMultimedia {
  porcentaje: number;
  etiqueta: string;
}

/**
 * Indicador combinado (barra lineal + anillo SVG circular) para compresión y carga de fotografías.
 */
export const ProgresoCargaMultimedia: React.FC<PropiedadesProgresoCargaMultimedia> = ({
  porcentaje,
  etiqueta
}) => {
  const porcentajeSeguro = Math.max(0, Math.min(100, Math.round(porcentaje)));
  const radio = 13;
  const circunferencia = 2 * Math.PI * radio;
  const desplazamiento = circunferencia - (porcentajeSeguro / 100) * circunferencia;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2 }}
      className="rounded-xl bg-slate-900/95 border border-sky-500/45 p-3 space-y-2 shadow-md"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Anillo de progreso circular */}
          <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
            <svg className="w-9 h-9 -rotate-90" viewBox="0 0 34 34" aria-hidden="true">
              <circle
                cx="17"
                cy="17"
                r={radio}
                fill="none"
                stroke="rgba(51, 65, 85, 0.7)"
                strokeWidth="3"
              />
              <motion.circle
                cx="17"
                cy="17"
                r={radio}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={circunferencia}
                animate={{ strokeDashoffset: desplazamiento }}
                transition={{ duration: 0.25, ease: CURVA_EASING_SUAVE }}
              />
            </svg>
            <span className="absolute text-[9px] font-mono font-black text-sky-300 tabular-nums">
              {porcentajeSeguro}%
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{etiqueta}</p>
            <p className="text-[10px] text-slate-400">
              Optimizando resolución y quitando metadatos...
            </p>
          </div>
        </div>
      </div>

      {/* Barra lineal */}
      <div className="w-full h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
          initial={{ width: '0%' }}
          animate={{ width: `${porcentajeSeguro}%` }}
          transition={{ duration: 0.25, ease: CURVA_EASING_SUAVE }}
        />
      </div>
    </motion.div>
  );
};

/**
 * Indicador discreto del estado real de red del navegador (En línea / Sin conexión con respaldo local).
 */
export const IndicadorEstadoConexion: React.FC = () => {
  const [enLinea, setEnLinea] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const actualizarEnLinea = () => setEnLinea(true);
    const actualizarSinConexion = () => setEnLinea(false);

    window.addEventListener('online', actualizarEnLinea);
    window.addEventListener('offline', actualizarSinConexion);
    return () => {
      window.removeEventListener('online', actualizarEnLinea);
      window.removeEventListener('offline', actualizarSinConexion);
    };
  }, []);

  return (
    <AnimatePresence mode="wait">
      {enLinea ? (
        <motion.span
          key="online"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={RESORTE_INDICADOR}
          title="Conexión activa y respaldo local sincronizado"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300 shrink-0"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <CloudCheck className="w-3 h-3 hidden sm:inline" />
          <span className="hidden md:inline">Sincronizado</span>
        </motion.span>
      ) : (
        <motion.span
          key="offline"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={RESORTE_INDICADOR}
          title="Sin conexión a internet: tus datos siguen guardándose localmente"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/45 text-[10px] font-bold text-amber-300 shrink-0"
        >
          <WifiOff className="w-3 h-3" />
          <span className="hidden sm:inline">Local</span>
        </motion.span>
      )}
    </AnimatePresence>
  );
};
