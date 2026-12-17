import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { RolUsuario } from '../../tipos';
import {
  CURVA_EASING_SALIDA,
  CURVA_EASING_SUAVE,
  RESORTE_MODAL
} from '../../dominio/configuracionMotion';

interface PropiedadesEmblemaHexagonalAnimado {
  /** Tamano del contenedor cuadrado en pixeles */
  tamano?: number;
  /** Color de acento sincronizado con el rol */
  colorAcento?: string;
  /** Indica si la validacion ya concluyo con exito */
  confirmado?: boolean;
}

const VERTICES_HEXAGONO_EXTERIOR = [
  { cx: 70, cy: 6 },
  { cx: 125.4, cy: 38 },
  { cx: 125.4, cy: 102 },
  { cx: 70, cy: 134 },
  { cx: 14.6, cy: 102 },
  { cx: 14.6, cy: 38 }
];

/**
 * Animacion hexagonal multicapa de A&M Industrial:
 * - Anillo hexagonal exterior segmentado girando en sentido horario
 * - Marco hexagonal intermedio girando en sentido antihorario
 * - Haz orbital continuo recorriendo los 6 lados para comunicar carga/validacion sin texto
 * - Destello de confirmacion verde al validar correctamente
 */
export const EmblemaHexagonalAnimado: React.FC<PropiedadesEmblemaHexagonalAnimado> = ({
  tamano = 136,
  colorAcento = '#fbbf24',
  confirmado = false
}) => {
  const idDegradadoTrazo = useId();
  const idDegradadoOrbita = useId();

  const puntosExterior = '70,6 125.4,38 125.4,102 70,134 14.6,102 14.6,38';
  const puntosMedio = '70,14 118.5,42 118.5,98 70,126 21.5,98 21.5,42';
  const puntosInterior = '70,22 111.6,46 111.6,94 70,118 28.4,94 28.4,46';

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: tamano, height: tamano }}
    >
      {/* Resplandor ambiental sincronizado */}
      <motion.div
        animate={{
          opacity: confirmado ? [0.55, 0.85, 0.65] : [0.28, 0.62, 0.28],
          scale: confirmado ? [0.95, 1.08, 1] : [0.9, 1.05, 0.9]
        }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-2 rounded-full blur-2xl pointer-events-none"
        style={{
          background: confirmado
            ? 'radial-gradient(circle, rgba(16,185,129,0.5) 0%, rgba(245,158,11,0.22) 60%, transparent 100%)'
            : 'radial-gradient(circle, rgba(245,158,11,0.42) 0%, rgba(234,88,12,0.25) 55%, transparent 100%)'
        }}
      />

      {/* Anillo 1: Hexagono exterior con vertices iluminados girando horario */}
      <motion.svg
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full pointer-events-none"
        animate={{ rotate: 360 }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={idDegradadoOrbita} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={confirmado ? '#34d399' : '#fbbf24'} stopOpacity="0.95" />
            <stop offset="50%" stopColor={confirmado ? '#10b981' : colorAcento} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <polygon
          points={puntosExterior}
          fill="none"
          stroke={`url(#${idDegradadoOrbita})`}
          strokeWidth="2.2"
          strokeDasharray="34 18 14 18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {VERTICES_HEXAGONO_EXTERIOR.map((vertice, indice) => (
          <circle
            key={indice}
            cx={vertice.cx}
            cy={vertice.cy}
            r={indice % 2 === 0 ? 2.4 : 1.7}
            fill={confirmado ? '#6ee7b7' : '#fcd34d'}
            opacity={indice % 2 === 0 ? 0.95 : 0.65}
          />
        ))}
      </motion.svg>

      {/* Anillo 2: Hexagono intermedio girando en sentido antihorario */}
      <motion.svg
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full pointer-events-none"
        animate={{ rotate: -360 }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'linear' }}
        aria-hidden="true"
      >
        <polygon
          points={puntosMedio}
          fill="none"
          stroke={confirmado ? '#34d399' : colorAcento}
          strokeOpacity={0.5}
          strokeWidth="1.8"
          strokeDasharray="24 16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.svg>

      {/* Anillo 3: Haz luminoso de validacion recorriendo rapido los 6 lados */}
      <svg
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={idDegradadoTrazo} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="50%" stopColor="#f97316" />
            <stop offset="100%" stopColor={confirmado ? '#34d399' : '#ef4444'} />
          </linearGradient>
        </defs>

        <polygon
          points={puntosInterior}
          fill="none"
          stroke="rgba(148, 163, 184, 0.22)"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />

        <motion.polygon
          points={puntosInterior}
          fill="none"
          stroke={`url(#${idDegradadoTrazo})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="95 200"
          animate={
            confirmado
              ? { strokeDasharray: '320 0', strokeDashoffset: 0 }
              : { strokeDashoffset: [0, -295] }
          }
          transition={
            confirmado
              ? { duration: 0.32, ease: CURVA_EASING_SUAVE }
              : { duration: 1.05, repeat: Infinity, ease: 'linear' }
          }
        />
      </svg>

      {/* Logotipo hexagonal A&M Industrial en el centro con latido suave */}
      <motion.div
        animate={
          confirmado
            ? { scale: [1, 1.08, 1] }
            : { scale: [0.95, 1.02, 0.95] }
        }
        transition={
          confirmado
            ? { duration: 0.36, ease: CURVA_EASING_SUAVE }
            : { duration: 1.35, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative w-[58%] h-[58%] shadow-2xl overflow-hidden flex items-center justify-center"
        style={{
          clipPath: 'polygon(50% 0%, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)'
        }}
      >
        <img
          src="/assets/aistudio/image_9926d1a0.png"
          alt="Logo A&M Industrial"
          className="w-full h-full object-cover scale-[1.25] pointer-events-none"
        />
      </motion.div>
    </div>
  );
};

interface PropiedadesVentanaCargaValidacion {
  /** Controla si la ventana flotante esta abierta */
  estaAbierto: boolean;
  /** Etapa actual de validacion */
  estado: 'validando' | 'confirmado';
  /** Rol detectado o seleccionado al validar */
  rol: RolUsuario;
  /** Usuario ingresado (solo para accesibilidad interna) */
  usuario?: string;
}

const COLOR_ACENTO_ROL: Record<RolUsuario, { acento: string; barra: string }> = {
  patron: {
    acento: '#60a5fa',
    barra: 'from-amber-400 via-orange-500 to-blue-400'
  },
  administrador: {
    acento: '#34d399',
    barra: 'from-amber-400 via-orange-500 to-emerald-400'
  },
  trabajador: {
    acento: '#e2e8f0',
    barra: 'from-amber-400 via-orange-500 to-slate-200'
  }
};

/**
 * Ventana flotante puramente visual (sin texto) sobre el inicio de sesion
 * con hexagono giratorio multicapa y barra de carga animada.
 */
export const VentanaCargaValidacion: React.FC<PropiedadesVentanaCargaValidacion> = ({
  estaAbierto,
  estado,
  rol
}) => {
  if (typeof document === 'undefined') return null;

  const confirmado = estado === 'confirmado';
  const estilos = COLOR_ACENTO_ROL[rol];

  return createPortal(
    <AnimatePresence>
      {estaAbierto && (
        <motion.div
          key="overlay-validacion-acceso"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: CURVA_EASING_SALIDA } }}
          transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
          role="dialog"
          aria-modal="true"
          aria-live="polite"
          aria-label="Validando acceso"
          className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 select-none"
        >
          <motion.div
            key="ventana-validacion-acceso"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.94,
              y: 8,
              transition: { duration: 0.16, ease: CURVA_EASING_SALIDA }
            }}
            transition={RESORTE_MODAL}
            className="w-[228px] bg-slate-900/95 border border-slate-700/80 rounded-3xl p-6 shadow-2xl flex flex-col items-center justify-center gap-5"
          >
            <EmblemaHexagonalAnimado
              tamano={144}
              colorAcento={estilos.acento}
              confirmado={confirmado}
            />

            {/* Indicador visual continuo de progreso sin palabras */}
            <div className="w-full space-y-2">
              <div className="w-full h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <motion.div
                  className={`h-full rounded-full bg-gradient-to-r ${estilos.barra}`}
                  initial={{ x: '-70%', width: '55%' }}
                  animate={
                    confirmado
                      ? { x: '0%', width: '100%' }
                      : { x: ['-70%', '125%'], width: '55%' }
                  }
                  transition={
                    confirmado
                      ? { duration: 0.28, ease: CURVA_EASING_SUAVE }
                      : { duration: 0.95, repeat: Infinity, ease: 'easeInOut' }
                  }
                />
              </div>

              {/* Puntos de carga sincronizados en cascada */}
              <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                {[0, 1, 2].map((indice) => (
                  <motion.span
                    key={indice}
                    animate={
                      confirmado
                        ? { opacity: 1, scale: 1 }
                        : { opacity: [0.3, 1, 0.3], scale: [0.85, 1.15, 0.85] }
                    }
                    transition={
                      confirmado
                        ? { duration: 0.2 }
                        : {
                            duration: 0.9,
                            repeat: Infinity,
                            delay: indice * 0.16,
                            ease: 'easeInOut'
                          }
                    }
                    className={`w-1.5 h-1.5 rotate-45 ${
                      confirmado ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
