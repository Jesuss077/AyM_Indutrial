import React, { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Supervisa actualizaciones de versión desplegadas y estado de red sin interrumpir formularios activos.
 */
export const AvisoActualizacionYConexionPwa: React.FC = () => {
  const [enLinea, setEnLinea] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const {
    needRefresh: [requiereActualizar, setRequiereActualizar],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const alConectar = () => setEnLinea(true);
    const alDesconectar = () => setEnLinea(false);

    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);

    return () => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-[66px] sm:bottom-4 inset-x-3 sm:inset-x-auto sm:right-4 z-[60] flex flex-col items-end gap-2">
      <AnimatePresence>
        {!enLinea && (
          <motion.div
            key="aviso-sin-conexion"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-amber-600/95 border border-amber-300/40 px-3 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Sin conexión · Datos locales activos</span>
          </motion.div>
        )}

        {requiereActualizar && (
          <motion.div
            key="aviso-nueva-version"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="pointer-events-auto w-full sm:w-80 rounded-2xl bg-slate-900/95 border border-sky-400/50 p-3 shadow-2xl backdrop-blur-md flex items-center justify-between gap-2.5 text-xs"
          >
            <div className="min-w-0">
              <p className="font-extrabold text-white truncate">
                Nueva versión disponible
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                Actualiza cuando termines tu registro
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void updateServiceWorker(true)}
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Actualizar
              </button>
              <button
                type="button"
                onClick={() => setRequiereActualizar(false)}
                aria-label="Posponer actualización"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
