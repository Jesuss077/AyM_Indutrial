import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Empleado } from '../tipos';
import { Menu, RefreshCw, Smartphone, X } from 'lucide-react';
import { ModalCompartirEnlace } from './ModalCompartirEnlace';
import { ImagenAvatar } from './ImagenAvatar';
import { BotonInstalarPwa } from './compartidos/BotonInstalarPwa';
import { CURVA_EASING_SUAVE, PROPS_PULSO_TACTIL } from '../dominio/configuracionMotion';

interface PropiedadesBarraNavegacionSuperior {
  /** Usuario con sesión iniciada actualmente */
  usuarioActual: Empleado;
  /** Muestra el botón de menú lateral (≡) */
  mostrarBotonMenu?: boolean;
  /** Estado abierto/cerrado del cajón de navegación */
  estaCajonAbierto?: boolean;
  /** Alterna el estado del cajón lateral */
  alAlternarCajon?: () => void;
  /** Etiqueta de la sección activa mostrada debajo del título principal */
  etiquetaSeccion?: string;
  /** Acción manual para sincronizar datos y buscar actualizaciones de la app */
  alRecargar?: () => void;
  /** Indica si la recarga/sincronización manual está en curso */
  estaRecargando?: boolean;
}

/**
 * Barra superior única de navegación de A&M Industrial.
 * Mantiene una sola identidad de marca, recarga rápida y acceso para compartir en teléfono.
 */
export const BarraNavegacionSuperior: React.FC<PropiedadesBarraNavegacionSuperior> = ({
  usuarioActual,
  mostrarBotonMenu = false,
  estaCajonAbierto = false,
  alAlternarCajon,
  etiquetaSeccion,
  alRecargar,
  estaRecargando = false
}) => {
  const [mostrarModalEnlace, setMostrarModalEnlace] = useState(false);

  return (
    <>
      <header className="superficie-cristal border-b border-white/12 sticky top-0 z-40 px-2 sm:px-4 h-12 flex items-center shrink-0 shadow-md">
        <div className="w-full flex items-center justify-between gap-2">
          {/* Izquierda: Botón de menú lateral (≡) + Identidad A&M Industrial */}
          <div className="flex items-center gap-2 min-w-0">
            {mostrarBotonMenu && alAlternarCajon && (
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={alAlternarCajon}
                aria-label={estaCajonAbierto ? 'Cerrar menú lateral' : 'Abrir menú lateral'}
                aria-expanded={estaCajonAbierto}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={estaCajonAbierto ? 'cerrar' : 'abrir'}
                    initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                    transition={{ duration: 0.14, ease: CURVA_EASING_SUAVE }}
                    className="flex items-center justify-center"
                  >
                    {estaCajonAbierto ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <motion.div
                whileHover={{ scale: 1.06 }}
                transition={{ duration: 0.2 }}
                className="w-8 h-8 overflow-hidden shrink-0 flex items-center justify-center drop-shadow-md"
                style={{
                  clipPath:
                    'polygon(50% 0%, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)'
                }}
              >
                <img
                  src="/assets/aistudio/image_9926d1a0.png"
                  alt="Logo A&M Industrial"
                  className="w-full h-full object-cover scale-[1.25] pointer-events-none"
                />
              </motion.div>
              <div className="min-w-0">
                <h1 className="font-black text-sm tracking-tight truncate leading-tight animacion-flujo-degradado">
                  A&M Industrial
                </h1>
                {etiquetaSeccion && (
                  <div className="overflow-hidden leading-tight">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={etiquetaSeccion}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                        className="text-[11px] font-medium text-sky-300/90 truncate leading-tight"
                      >
                        {etiquetaSeccion}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Derecha: Botón recargar cambios + instalar PWA + compartir enlace (+ usuario en escritorio) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {alRecargar && (
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                disabled={estaRecargando}
                onClick={alRecargar}
                aria-label="Actualizar y recargar cambios"
                title="Actualizar datos y buscar nueva versión"
                className="h-9 w-9 sm:w-auto sm:px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-sky-300 hover:text-sky-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-wait"
              >
                <RefreshCw
                  className={`w-4 h-4 shrink-0 ${estaRecargando ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Actualizar</span>
              </motion.button>
            )}

            <BotonInstalarPwa variante="encabezado" />

            <motion.button
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={() => setMostrarModalEnlace(true)}
              aria-label="Obtener enlace directo o instalar"
              className="h-9 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-emerald-300 hover:text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Enlace</span>
            </motion.button>

            <div className="hidden sm:flex items-center gap-1.5 bg-white/[0.07] border border-white/15 rounded-lg px-2 py-1">
              <ImagenAvatar
                origenUrl={usuarioActual.fotoPerfil}
                textoAlternativo={usuarioActual.nombre}
                clasesCss="w-5 h-5 rounded-full object-cover border border-white/25 shrink-0"
              />
              <span className="font-semibold text-slate-100 max-w-[90px] sm:max-w-[130px] truncate text-xs">
                {usuarioActual.nombre}
              </span>
            </div>
          </div>
        </div>
      </header>

      <ModalCompartirEnlace
        estaAbierto={mostrarModalEnlace}
        alCerrar={() => setMostrarModalEnlace(false)}
      />
    </>
  );
};
