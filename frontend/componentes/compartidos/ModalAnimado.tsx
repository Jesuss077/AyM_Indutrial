import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  VARIANTE_CONTENEDOR_MODAL,
  VARIANTE_OVERLAY_MODAL
} from '../../dominio/configuracionMotion';

interface PropiedadesModalAnimado {
  /** Controla la visibilidad del modal para animar entrada y salida */
  estaAbierto: boolean;
  /** Cierra el modal al tocar el fondo o presionar Escape */
  alCerrar: () => void;
  /** Etiqueta accesible para lectores de pantalla */
  etiquetaAria?: string;
  /** Etiqueta de referencia de título */
  ariaLabelledBy?: string;
  /** Clases CSS opcionales del fondo oscurecido */
  clasesOverlay?: string;
  /** Clases CSS opcionales del contenedor de tarjeta */
  clasesContenedor?: string;
  /** Nivel z-index para modales apilados */
  claseZIndex?: string;
  /** Impide cerrar al tocar el fondo si la operación requiere decisión explícita */
  cerrarAlTocarFondo?: boolean;
  children: React.ReactNode;
}

/**
 * Contenedor modal centrado mediante Portal (`document.body`) con Overlay desenfocado,
 * entrada/salida animada por resorte en Motion y soporte automático de tecla Escape.
 */
export const ModalAnimado: React.FC<PropiedadesModalAnimado> = ({
  estaAbierto,
  alCerrar,
  etiquetaAria,
  ariaLabelledBy,
  clasesOverlay = 'bg-black/80 backdrop-blur-sm',
  clasesContenedor = 'w-full max-w-md',
  claseZIndex = 'z-50',
  cerrarAlTocarFondo = true,
  children
}) => {
  useEffect(() => {
    if (!estaAbierto) return;
    const alPresionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        alCerrar();
      }
    };
    window.addEventListener('keydown', alPresionarTecla);
    return () => window.removeEventListener('keydown', alPresionarTecla);
  }, [estaAbierto, alCerrar]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {estaAbierto && (
        <motion.div
          key="modal-overlay"
          variants={VARIANTE_OVERLAY_MODAL}
          initial="oculto"
          animate="visible"
          exit="salida"
          className={`fixed inset-0 ${claseZIndex} flex items-center justify-center p-3 sm:p-4 select-none ${clasesOverlay}`}
          role="dialog"
          aria-modal="true"
          aria-label={etiquetaAria}
          aria-labelledby={ariaLabelledBy}
          onClick={() => {
            if (cerrarAlTocarFondo) {
              alCerrar();
            }
          }}
        >
          <motion.div
            key="modal-tarjeta"
            variants={VARIANTE_CONTENEDOR_MODAL}
            initial="oculto"
            animate="visible"
            exit="salida"
            className={clasesContenedor}
            onClick={(evento) => evento.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
