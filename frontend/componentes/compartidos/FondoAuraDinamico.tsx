import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IdSeccionPatron, IdSeccionTrabajador, TemaAuraMenu } from '../../tipos';

export const TEMA_POR_SECCION_PATRON: Record<IdSeccionPatron, TemaAuraMenu> = {
  panel: 'emerald',
  trabajadores: 'silver_navy',
  gestionar: 'amber',
  descuentos: 'crimson',
  mensajes: 'violet',
  historial: 'cyan'
};

export const TEMA_POR_SECCION_TRABAJADOR: Record<IdSeccionTrabajador, TemaAuraMenu> = {
  inicio: 'emerald',
  registrar: 'platinum_navy',
  catorcena: 'cobalt',
  equipo_planilla: 'amber',
  descuentos: 'crimson',
  mensajes: 'violet'
};

interface ConfiguracionAuraVisual {
  fondoBase: string;
  gradienteAurora: string;
}

export const CONFIGURACION_AURAS_MENU: Record<TemaAuraMenu, ConfiguracionAuraVisual> = {
  emerald: {
    fondoBase: '#0f2b27',
    gradienteAurora:
      'radial-gradient(circle at 14% 12%, rgba(52, 211, 153, 0.34), transparent 44%), ' +
      'radial-gradient(circle at 74% 28%, rgba(16, 185, 129, 0.42), transparent 52%), ' +
      'radial-gradient(circle at 86% 62%, rgba(45, 212, 191, 0.28), transparent 46%), ' +
      'radial-gradient(circle at 18% 84%, rgba(110, 231, 183, 0.2), transparent 46%)'
  },
  silver_navy: {
    fondoBase: '#08132d',
    gradienteAurora:
      'radial-gradient(circle at 16% 12%, rgba(226, 232, 240, 0.24), transparent 42%), ' +
      'radial-gradient(circle at 76% 28%, rgba(30, 58, 138, 0.46), transparent 52%), ' +
      'radial-gradient(circle at 22% 84%, rgba(23, 37, 84, 0.44), transparent 46%), ' +
      'radial-gradient(circle at 88% 82%, rgba(148, 163, 184, 0.2), transparent 44%)'
  },
  platinum_navy: {
    fondoBase: '#040919',
    gradienteAurora:
      'radial-gradient(circle at 14% 10%, rgba(255, 255, 255, 0.3), transparent 44%), ' +
      'radial-gradient(circle at 76% 26%, rgba(226, 232, 240, 0.26), transparent 50%), ' +
      'radial-gradient(circle at 20% 82%, rgba(15, 23, 42, 0.65), transparent 48%), ' +
      'radial-gradient(circle at 86% 84%, rgba(203, 213, 225, 0.22), transparent 46%)'
  },
  amber: {
    fondoBase: '#1b1408',
    gradienteAurora:
      'radial-gradient(circle at 18% 12%, rgba(251, 191, 36, 0.3), transparent 42%), ' +
      'radial-gradient(circle at 76% 28%, rgba(249, 115, 22, 0.34), transparent 50%), ' +
      'radial-gradient(circle at 22% 84%, rgba(245, 158, 11, 0.26), transparent 46%), ' +
      'radial-gradient(circle at 88% 82%, rgba(234, 88, 12, 0.22), transparent 44%)'
  },
  orange: {
    fondoBase: '#1e1008',
    gradienteAurora:
      'radial-gradient(circle at 16% 12%, rgba(251, 146, 60, 0.28), transparent 42%), ' +
      'radial-gradient(circle at 76% 28%, rgba(249, 115, 22, 0.35), transparent 50%), ' +
      'radial-gradient(circle at 20% 84%, rgba(234, 88, 12, 0.26), transparent 46%), ' +
      'radial-gradient(circle at 88% 82%, rgba(194, 65, 12, 0.22), transparent 44%)'
  },
  cobalt: {
    fondoBase: '#08122b',
    gradienteAurora:
      'radial-gradient(circle at 16% 12%, rgba(96, 165, 250, 0.28), transparent 42%), ' +
      'radial-gradient(circle at 76% 30%, rgba(37, 99, 235, 0.36), transparent 50%), ' +
      'radial-gradient(circle at 24% 84%, rgba(59, 130, 246, 0.28), transparent 46%), ' +
      'radial-gradient(circle at 88% 82%, rgba(79, 70, 229, 0.24), transparent 44%)'
  },
  crimson: {
    fondoBase: '#2e1114',
    gradienteAurora:
      'radial-gradient(circle at 14% 12%, rgba(248, 113, 113, 0.34), transparent 44%), ' +
      'radial-gradient(circle at 74% 28%, rgba(239, 68, 68, 0.42), transparent 52%), ' +
      'radial-gradient(circle at 86% 62%, rgba(220, 38, 38, 0.3), transparent 48%), ' +
      'radial-gradient(circle at 18% 84%, rgba(248, 113, 113, 0.26), transparent 48%)'
  },
  violet: {
    fondoBase: '#130e26',
    gradienteAurora:
      'radial-gradient(circle at 16% 12%, rgba(167, 139, 250, 0.26), transparent 42%), ' +
      'radial-gradient(circle at 76% 28%, rgba(139, 92, 246, 0.35), transparent 50%), ' +
      'radial-gradient(circle at 22% 84%, rgba(124, 58, 237, 0.26), transparent 46%), ' +
      'radial-gradient(circle at 88% 82%, rgba(99, 102, 241, 0.22), transparent 42%)'
  },
  cyan: {
    fondoBase: '#071824',
    gradienteAurora:
      'radial-gradient(circle at 18% 14%, rgba(34, 211, 238, 0.28), transparent 42%), ' +
      'radial-gradient(circle at 78% 28%, rgba(6, 182, 212, 0.34), transparent 50%), ' +
      'radial-gradient(circle at 22% 82%, rgba(8, 145, 178, 0.26), transparent 46%), ' +
      'radial-gradient(circle at 86% 85%, rgba(20, 184, 166, 0.2), transparent 42%)'
  }
};

interface PropiedadesFondoAuraDinamico {
  tema: TemaAuraMenu;
}

/**
 * Capa de ambiente cromático dinámico que transiciona suavemente el contraste del fondo
 * según el color del ícono del menú activo en cualquier rol.
 */
export const FondoAuraDinamico: React.FC<PropiedadesFondoAuraDinamico> = ({ tema }) => {
  const configuracion = CONFIGURACION_AURAS_MENU[tema];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-500 ease-out"
      style={{ backgroundColor: configuracion.fondoBase }}
    >
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={tema}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="absolute inset-0 will-change-[opacity]"
          style={{ backgroundImage: configuracion.gradienteAurora }}
        />
      </AnimatePresence>
    </div>
  );
};
