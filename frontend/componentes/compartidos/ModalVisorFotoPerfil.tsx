import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalAnimado } from './ModalAnimado';
import { CURVA_EASING_SUAVE } from '../../dominio/configuracionMotion';

interface PropiedadesVisorFotoPerfil {
  /** URL de la fotografía a inspeccionar */
  urlFoto: string;
  /** Nombre completo del colaborador */
  nombre: string;
  /** Subtítulo o cargo mostrado bajo el nombre */
  subtitulo: string;
  /** Nota informativa inferior */
  pieDescriptivo?: string;
  /** Color de acento del borde ('indigo' | 'esmeralda') */
  acentoColor?: 'indigo' | 'esmeralda';
  /** Acción para cerrar el modal */
  alCerrar: () => void;
}

/**
 * Modal reutilizable de vista previa de fotografía de perfil (principio Dolly & Zoom + Overlay).
 */
export const ModalVisorFotoPerfil: React.FC<PropiedadesVisorFotoPerfil> = ({
  urlFoto,
  nombre,
  subtitulo,
  pieDescriptivo = 'Fotografía del trabajador · A&M Industrial',
  acentoColor = 'indigo',
  alCerrar
}) => {
  const esEsmeralda = acentoColor === 'esmeralda';
  const claseSubtitulo = esEsmeralda ? 'text-emerald-300 font-semibold' : 'text-sky-300 font-semibold';
  const claseBordeImagen = esEsmeralda ? 'border-emerald-400/70' : 'border-sky-400/70';
  const claseContenedor = esEsmeralda
    ? 'border-emerald-400/55 shadow-[0_20px_50px_-15px_rgba(16,185,129,0.45)]'
    : 'border-sky-400/55 shadow-[0_20px_50px_-15px_rgba(56,189,248,0.45)]';
  const claseCabecera = esEsmeralda
    ? 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent'
    : 'border-sky-500/30 bg-gradient-to-r from-sky-500/20 via-indigo-500/10 to-transparent';

  return (
    <ModalAnimado
      estaAbierto={Boolean(urlFoto)}
      alCerrar={alCerrar}
      etiquetaAria={`Fotografía de ${nombre}`}
      clasesOverlay="bg-black/85 backdrop-blur-sm"
      clasesContenedor="w-full max-w-xs"
    >
      <div className={`relative bg-slate-900 border rounded-3xl p-5 w-full text-center space-y-3 superficie-cristal overflow-hidden ${claseContenedor}`}>
        <div className={`flex items-center justify-between pb-3 border-b -mx-5 -mt-5 px-5 pt-4 ${claseCabecera}`}>
          <div className="text-left min-w-0 pr-2">
            <h4 className="font-black text-white text-sm truncate">{nombre}</h4>
            <p className={`text-[11px] truncate ${claseSubtitulo}`}>{subtitulo}</p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={alCerrar}
            aria-label="Cerrar fotografía"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </motion.button>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.28, ease: CURVA_EASING_SUAVE }}
          className={`p-1.5 rounded-2xl bg-slate-950 border inline-block shadow-inner overflow-hidden ${
            esEsmeralda ? 'border-emerald-500/40' : 'border-sky-500/40'
          }`}
        >
          <ImagenAvatar
            origenUrl={urlFoto}
            textoAlternativo={nombre}
            clasesCss={`w-56 h-56 rounded-xl object-cover border-2 ${claseBordeImagen} shadow-xl mx-auto text-3xl`}
          />
        </motion.div>

        <p className="text-[11px] text-slate-300 font-medium">{pieDescriptivo}</p>
      </div>
    </ModalAnimado>
  );
};
