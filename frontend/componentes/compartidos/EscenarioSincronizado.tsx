import React, { useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DireccionTransicionPagina,
  obtenerVariantesPagina
} from '../../dominio/configuracionMotion';

/** Direcciones semánticas de transición entre módulos o pestañas */
export type DireccionEscenario = DireccionTransicionPagina;

interface PropiedadesEscenarioSincronizado<T extends string> {
  /** Clave única del módulo o vista activa deseada */
  claveActiva: T;
  /** Dirección predeterminada si no se provee resolvedor dinámico */
  direccion?: DireccionEscenario;
  /** Función que calcula la dirección exacta comparando clave previa y clave destino */
  obtenerDireccion?: (clavePrevia: T, claveSiguiente: T) => DireccionEscenario;
  /** Clases CSS opcionales del contenedor */
  clasesCss?: string;
  /** Ejecutado al iniciar la transición de entrada del nuevo módulo */
  alIniciarEntrada?: () => void;
  /** Función renderizadora que recibe la clave actualmente visible */
  children: (claveVisible: T) => React.ReactNode;
}

/**
 * Contenedor de escenario sincronizado impulsado por Motion (`AnimatePresence`).
 * Aplica Page Transitions direccionales suaves (transform + opacity) coordinadas
 * con los menús lateral e inferior sin bloquear el desplazamiento interno ni portales.
 */
export function EscenarioSincronizado<T extends string>({
  claveActiva,
  direccion = 'adelante',
  obtenerDireccion,
  clasesCss = '',
  alIniciarEntrada,
  children
}: PropiedadesEscenarioSincronizado<T>) {
  const referenciaClaveAnterior = useRef<T>(claveActiva);

  const direccionResuelta = useMemo<DireccionEscenario>(() => {
    const previa = referenciaClaveAnterior.current;
    if (previa === claveActiva) return direccion;
    const calculada = obtenerDireccion ? obtenerDireccion(previa, claveActiva) : direccion;
    referenciaClaveAnterior.current = claveActiva;
    return calculada;
  }, [claveActiva, direccion, obtenerDireccion]);

  const variantes = useMemo(
    () => obtenerVariantesPagina(direccionResuelta),
    [direccionResuelta]
  );

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={() => {
        alIniciarEntrada?.();
      }}
    >
      <motion.div
        key={claveActiva}
        variants={variantes}
        initial="inicial"
        animate="activo"
        exit="salida"
        className={clasesCss}
      >
        {children(claveActiva)}
      </motion.div>
    </AnimatePresence>
  );
}
