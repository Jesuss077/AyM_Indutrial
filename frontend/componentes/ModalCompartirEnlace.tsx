import React, { useState } from 'react';
import { Check, Copy, Globe, MessageCircle, X } from 'lucide-react';
import { motion } from 'motion/react';
import { ModalAnimado } from './compartidos/ModalAnimado';
import { BotonInstalarPwa } from './compartidos/BotonInstalarPwa';
import { usarToast } from './compartidos/ProveedorToast';

interface PropiedadesModalCompartirEnlace {
  /** Controla la visibilidad del modal para permitir animación de salida */
  estaAbierto?: boolean;
  /** Acción para cerrar la ventana emergente */
  alCerrar: () => void;
}

/**
 * Modal compacto para copiar y compartir el enlace web directo de la aplicación.
 */
export const ModalCompartirEnlace: React.FC<PropiedadesModalCompartirEnlace> = ({
  estaAbierto = true,
  alCerrar
}) => {
  const [fueCopiado, setFueCopiado] = useState(false);
  const { mostrarToast } = usarToast();

  const enlaceDirecto = typeof window !== 'undefined' ? window.location.origin : '';

  const enlaceWhatsApp = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Hola, aquí tienes el enlace directo a la aplicación de A&M Industrial:\n${enlaceDirecto}`
  )}`;

  const alCopiarEnlace = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && enlaceDirecto) {
      navigator.clipboard.writeText(enlaceDirecto);
      setFueCopiado(true);
      mostrarToast({
        tipo: 'exito',
        titulo: 'Enlace copiado',
        descripcion: 'Ya puedes pegarlo y compartirlo con el personal.'
      });
      setTimeout(() => setFueCopiado(false), 2500);
    }
  };

  return (
    <ModalAnimado
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      ariaLabelledBy="titulo-modal-compartir"
      clasesOverlay="bg-black/85 backdrop-blur-sm"
      clasesContenedor="w-full max-w-[330px] sm:max-w-sm"
    >
      <div className="relative w-full bg-slate-900 border border-sky-400/55 rounded-3xl p-4 shadow-[0_20px_50px_-15px_rgba(56,189,248,0.4)] space-y-3 mx-auto text-slate-200 superficie-cristal overflow-hidden">
        <div className="flex items-center justify-between border-b border-sky-500/30 pb-3 bg-gradient-to-r from-sky-500/20 via-emerald-500/10 to-transparent -mx-4 -mt-4 px-4 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/35 to-emerald-500/25 border border-sky-400/65 flex items-center justify-center text-sky-200 shadow-sm">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 id="titulo-modal-compartir" className="font-black text-xs text-white">
                Enlace de la Aplicación
              </h3>
              <p className="text-[10px] text-sky-300 font-semibold">A&M Industrial &bull; Acceso Web</p>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={alCerrar}
            aria-label="Cerrar enlace"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-sky-200 uppercase tracking-wider">
            Enlace Web Directo
          </label>
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-slate-950 via-slate-950 to-sky-950/35 border border-sky-500/35 space-y-2.5">
            <p className="font-mono text-[11px] text-sky-300 break-all select-all leading-snug">
              {enlaceDirecto}
            </p>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={alCopiarEnlace}
                className="min-h-[40px] py-1.5 px-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-black text-[11px] flex items-center justify-center gap-1 shadow-[0_4px_12px_-3px_rgba(56,189,248,0.65)] transition-all cursor-pointer"
              >
                {fueCopiado ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-200" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </motion.button>

              <motion.a
                whileTap={{ scale: 0.96 }}
                href={enlaceWhatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] py-1.5 px-2 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white font-black text-[11px] flex items-center justify-center gap-1 shadow-[0_4px_12px_-3px_rgba(16,185,129,0.5)] transition-all cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </motion.a>
            </div>
          </div>
        </div>

        <BotonInstalarPwa variante="modal" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={alCerrar}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
        >
          Cerrar
        </motion.button>
      </div>
    </ModalAnimado>
  );
};
