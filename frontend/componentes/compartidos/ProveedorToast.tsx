import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { RESORTE_INDICADOR } from '../../dominio/configuracionMotion';

export type TipoToast = 'exito' | 'advertencia' | 'error' | 'info';

export interface OpcionesToast {
  tipo: TipoToast;
  titulo: string;
  descripcion?: string;
  duracionMs?: number;
}

interface ElementoToast extends OpcionesToast {
  id: string;
}

interface ContextoToastValor {
  mostrarToast: (opciones: OpcionesToast) => void;
}

const ContextoToast = createContext<ContextoToastValor>({
  mostrarToast: () => {}
});

export function usarToast(): ContextoToastValor {
  return useContext(ContextoToast);
}

const ESTILOS_POR_TIPO: Record<
  TipoToast,
  {
    bordeFondo: string;
    iconoContenedor: string;
    barraProgreso: string;
    Icono: React.ComponentType<{ className?: string }>;
  }
> = {
  exito: {
    bordeFondo: 'bg-slate-900/95 border-emerald-500/60 shadow-[0_12px_30px_-8px_rgba(16,185,129,0.45)]',
    iconoContenedor: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
    barraProgreso: 'bg-emerald-400',
    Icono: CheckCircle2
  },
  advertencia: {
    bordeFondo: 'bg-slate-900/95 border-amber-500/60 shadow-[0_12px_30px_-8px_rgba(245,158,11,0.4)]',
    iconoContenedor: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    barraProgreso: 'bg-amber-400',
    Icono: AlertTriangle
  },
  error: {
    bordeFondo: 'bg-slate-900/95 border-red-500/60 shadow-[0_12px_30px_-8px_rgba(220,38,38,0.45)]',
    iconoContenedor: 'bg-red-500/20 border-red-400/50 text-red-300',
    barraProgreso: 'bg-red-400',
    Icono: XCircle
  },
  info: {
    bordeFondo: 'bg-slate-900/95 border-sky-500/60 shadow-[0_12px_30px_-8px_rgba(56,189,248,0.4)]',
    iconoContenedor: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
    barraProgreso: 'bg-sky-400',
    Icono: Info
  }
};

/**
 * Proveedor global de notificaciones Toast animadas.
 * Soporta entrada/salida fluida por resorte, progreso visual de autocierre y deslizamiento táctil lateral.
 */
export const ProveedorToast: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ElementoToast[]>([]);
  const temporizadoresRef = useRef<Map<string, number>>(new Map());

  const cerrarToast = useCallback((id: string) => {
    const idTimer = temporizadoresRef.current.get(id);
    if (idTimer !== undefined) {
      window.clearTimeout(idTimer);
      temporizadoresRef.current.delete(id);
    }
    setToasts((previos) => previos.filter((item) => item.id !== id));
  }, []);

  const mostrarToast = useCallback(
    (opciones: OpcionesToast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const duracion = opciones.duracionMs ?? 3400;

      setToasts((previos) => [{ ...opciones, id }, ...previos].slice(0, 3));

      const idTimer = window.setTimeout(() => {
        cerrarToast(id);
      }, duracion);
      temporizadoresRef.current.set(id, idTimer);
    },
    [cerrarToast]
  );

  return (
    <ContextoToast.Provider value={{ mostrarToast }}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-live="polite"
            aria-atomic="false"
            className="fixed top-14 inset-x-2 sm:left-auto sm:right-4 sm:w-[340px] z-[95] flex flex-col gap-2 pointer-events-none select-none"
          >
            <AnimatePresence initial={false}>
              {toasts.map((toast) => {
                const estilo = ESTILOS_POR_TIPO[toast.tipo];
                const IconoToast = estilo.Icono;
                const duracionSegundos = (toast.duracionMs ?? 3400) / 1000;

                return (
                  <motion.div
                    key={toast.id}
                    layout
                    initial={{ opacity: 0, y: -16, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 48, scale: 0.94 }}
                    transition={RESORTE_INDICADOR}
                    drag="x"
                    dragConstraints={{ left: -40, right: 120 }}
                    dragElastic={0.4}
                    onDragEnd={(_evento, info) => {
                      if (Math.abs(info.offset.x) > 55) {
                        cerrarToast(toast.id);
                      }
                    }}
                    className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-md p-3 flex items-start gap-2.5 text-xs ${estilo.bordeFondo}`}
                    role="status"
                  >
                    <div
                      className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 ${estilo.iconoContenedor}`}
                    >
                      <IconoToast className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1 pr-1">
                      <p className="font-bold text-white leading-tight">{toast.titulo}</p>
                      {toast.descripcion && (
                        <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                          {toast.descripcion}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => cerrarToast(toast.id)}
                      aria-label="Cerrar notificación"
                      className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <motion.span
                      aria-hidden="true"
                      initial={{ scaleX: 1 }}
                      animate={{ scaleX: 0 }}
                      transition={{ duration: duracionSegundos, ease: 'linear' }}
                      className={`absolute bottom-0 left-0 right-0 h-0.5 origin-left ${estilo.barraProgreso}`}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>,
          document.body
        )}
    </ContextoToast.Provider>
  );
};
