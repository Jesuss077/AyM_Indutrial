import type { Transition, Variants } from 'motion/react';

/**
 * @fileoverview Configuración centralizada de físicas, curvas Easing y variantes Stagger
 * de Motion para toda la aplicación A&M Industrial.
 * Garantiza coherencia visual y animaciones exclusivas sobre propiedades GPU (`transform`, `opacity`).
 */

/** Curva cúbica principal de aceleración suave y frenado preciso */
export const CURVA_EASING_SUAVE = [0.22, 1, 0.36, 1] as const;

/** Curva rápida para salidas limpias */
export const CURVA_EASING_SALIDA = [0.4, 0, 1, 1] as const;

/** Resorte ágil para interacciones táctiles, interruptores e indicadores compartidos */
export const RESORTE_INDICADOR: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 36,
  mass: 0.85
};

/** Resorte equilibrado para modales, cajones y ventanas emergentes */
export const RESORTE_MODAL: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 29,
  mass: 0.9
};

/** Resorte suave para tarjetas de contenido y cambios de estado */
export const RESORTE_TARJETA: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 28,
  mass: 0.95
};

/** Micro-respuesta táctil estándar en botones móviles y escritorio */
export const PROPS_PULSO_TACTIL = {
  whileTap: { scale: 0.97 }
} as const;

/** Contenedor padre para aparición escalonada (Stagger Animation) */
export const VARIANTE_CONTENEDOR_STAGGER: Variants = {
  oculto: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02
    }
  }
};

/** Elemento hijo en cascada controlada (Offset & Delay) */
export const VARIANTE_ITEM_STAGGER: Variants = {
  oculto: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: CURVA_EASING_SUAVE
    }
  }
};

/** Variantes de fondo oscurecido/desenfocado para Overlay de modales */
export const VARIANTE_OVERLAY_MODAL: Variants = {
  oculto: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.2, ease: CURVA_EASING_SUAVE }
  },
  salida: {
    opacity: 0,
    transition: { duration: 0.16, ease: CURVA_EASING_SALIDA }
  }
};

/** Variantes de tarjeta emergente (Dolly & Scale suave) */
export const VARIANTE_CONTENEDOR_MODAL: Variants = {
  oculto: { opacity: 0, y: 16, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: RESORTE_MODAL
  },
  salida: {
    opacity: 0,
    y: 10,
    scale: 0.97,
    transition: { duration: 0.16, ease: CURVA_EASING_SALIDA }
  }
};

export type DireccionTransicionPagina = 'abajo' | 'arriba' | 'adelante' | 'atras';

/** Genera variantes direccionales para transiciones entre módulos y pestañas */
export function obtenerVariantesPagina(direccion: DireccionTransicionPagina): Variants {
  const desplazamiento = 18;
  const entrada =
    direccion === 'adelante'
      ? { x: desplazamiento, y: 0 }
      : direccion === 'atras'
        ? { x: -desplazamiento, y: 0 }
        : direccion === 'abajo'
          ? { x: 0, y: desplazamiento }
          : { x: 0, y: -desplazamiento };

  const salida =
    direccion === 'adelante'
      ? { x: -12, y: 0 }
      : direccion === 'atras'
        ? { x: 12, y: 0 }
        : direccion === 'abajo'
          ? { x: 0, y: -10 }
          : { x: 0, y: 10 };

  return {
    inicial: {
      opacity: 0,
      ...entrada
    },
    activo: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: {
        duration: 0.26,
        ease: CURVA_EASING_SUAVE
      }
    },
    salida: {
      opacity: 0,
      ...salida,
      transition: {
        duration: 0.14,
        ease: CURVA_EASING_SALIDA
      }
    }
  };
}
