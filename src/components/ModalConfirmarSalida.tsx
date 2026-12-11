import React from 'react';
import { LogOut, X } from 'lucide-react';
import { motion } from 'motion/react';
import { ModalAnimado } from './compartidos/ModalAnimado';

interface PropiedadesModalConfirmarSalida {
  /** Controla la visibilidad del diálogo */
  estaAbierto: boolean;
  /** Nombre visible de la sesión activa */
  nombreUsuario: string;
  /** Cancela el cierre de sesión */
  alCancelar: () => void;
  /** Confirma el cierre de sesión */
  alConfirmar: () => void;
}

/**
 * Diálogo modal accesible de confirmación de cierre de sesión con entrada animada por resorte.
 */
export const ModalConfirmarSalida: React.FC<PropiedadesModalConfirmarSalida> = ({
  estaAbierto,
  nombreUsuario,
  alCancelar,
  alConfirmar
}) => {
  return (
    <ModalAnimado
      estaAbierto={estaAbierto}
      alCerrar={alCancelar}
      ariaLabelledBy="titulo-modal-cierre-sesion"
      clasesOverlay="bg-black/80 backdrop-blur-sm"
      clasesContenedor="w-full max-w-xs"
    >
      <div className="w-full bg-slate-900 border border-red-500/55 rounded-2xl p-5 shadow-[0_20px_50px_-15px_rgba(220,38,38,0.4)] space-y-4 text-slate-100 superficie-cristal overflow-hidden">
        <div className="flex items-start justify-between gap-2 border-b border-red-500/30 pb-3 bg-gradient-to-r from-red-500/20 via-red-600/10 to-transparent -mx-5 -mt-5 px-5 pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500/35 to-red-700/25 border border-red-400/65 flex items-center justify-center text-red-200 shrink-0 shadow-sm">
              <LogOut className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="titulo-modal-cierre-sesion" className="text-sm font-black text-white leading-tight">
                ¿Quieres cerrar sesión?
              </h3>
              <p className="text-[11px] text-red-300 font-semibold mt-0.5 truncate">
                Sesión activa: {nombreUsuario}
              </p>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={alCancelar}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        <div className="p-3 rounded-xl bg-gradient-to-br from-red-950/35 via-slate-950 to-slate-950 border border-red-500/30">
          <p className="text-xs text-slate-200 leading-relaxed">
            Si confirmas, regresarás a la pantalla de inicio de sesión para ingresar usuario y
            contraseña.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={alCancelar}
            className="min-h-[42px] py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
          >
            Cancelar
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={alConfirmar}
            className="min-h-[42px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-black text-xs shadow-[0_6px_16px_-4px_rgba(220,38,38,0.7)] transition-all cursor-pointer"
          >
            Sí, cerrar sesión
          </motion.button>
        </div>
      </div>
    </ModalAnimado>
  );
};
