import React from 'react';
import { AnimatePresence, motion, PanInfo } from 'motion/react';
import { IdSeccionPatron } from '../../tipos';
import {
  BadgePercent,
  ChevronRight,
  Factory,
  History,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  ShieldCheck,
  UserCog,
  Users,
  X
} from 'lucide-react';
import {
  CURVA_EASING_SALIDA,
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  RESORTE_MODAL
} from '../../dominio/configuracionMotion';

/** Configuración cromática y descriptiva de cada módulo administrativo */
export interface ConfiguracionElementoMenu {
  id: IdSeccionPatron;
  etiqueta: string;
  etiquetaCorta: string;
  descripcion: string;
  Icono: React.ComponentType<{ className?: string }>;
  colorInactivo: string;
  colorMovilActivo: string;
  clasesRielActivo: string;
  clasesCajonActivo: string;
  clasesCajaIconoActivo: string;
  clasesCajaIconoInactivo: string;
  claseFlechaActiva: string;
}

/** Catálogo ordenado de los 6 módulos administrativos */
export const ELEMENTOS_MENU_PATRON: readonly ConfiguracionElementoMenu[] = [
  {
    id: 'panel',
    etiqueta: 'Panel de Control',
    etiquetaCorta: 'Panel',
    descripcion: 'Resumen de planilla y gráfica',
    Icono: LayoutDashboard,
    colorInactivo: 'text-emerald-400/80 hover:text-emerald-300',
    colorMovilActivo: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/50',
    clasesRielActivo:
      'bg-emerald-500/20 border-emerald-400/80 text-emerald-300 shadow-[0_0_14px_-3px_rgba(16,185,129,0.7)]',
    clasesCajonActivo:
      'bg-emerald-500/15 border-emerald-400/60 text-white shadow-[0_0_12px_-4px_rgba(16,185,129,0.5)]',
    clasesCajaIconoActivo: 'bg-emerald-500/25 text-emerald-300',
    clasesCajaIconoInactivo: 'bg-emerald-500/10 text-emerald-400',
    claseFlechaActiva: 'text-emerald-300'
  },
  {
    id: 'trabajadores',
    etiqueta: 'Trabajadores',
    etiquetaCorta: 'Equipo',
    descripcion: 'Lista, fotos y detalles catorcenales',
    Icono: Users,
    colorInactivo: 'text-slate-300/90 hover:text-white',
    colorMovilActivo:
      'text-slate-100 bg-gradient-to-b from-slate-300/25 to-blue-900/50 border-slate-300/60',
    clasesRielActivo:
      'bg-gradient-to-br from-slate-300/25 to-blue-900/60 border-slate-300/80 text-slate-100 shadow-[0_0_14px_-3px_rgba(203,213,225,0.65)]',
    clasesCajonActivo:
      'bg-gradient-to-r from-slate-300/20 via-blue-950/60 to-blue-900/45 border-slate-300/65 text-white shadow-[0_0_12px_-4px_rgba(203,213,225,0.5)]',
    clasesCajaIconoActivo:
      'bg-gradient-to-br from-slate-300/30 to-blue-900/60 text-slate-100 border border-slate-300/40',
    clasesCajaIconoInactivo: 'bg-slate-400/15 text-slate-300',
    claseFlechaActiva: 'text-slate-200'
  },
  {
    id: 'gestionar',
    etiqueta: 'Gestionar Personal',
    etiquetaCorta: 'Personal',
    descripcion: 'Agregar, editar sueldos y eliminar',
    Icono: UserCog,
    colorInactivo: 'text-amber-400/85 hover:text-orange-300',
    colorMovilActivo:
      'text-amber-300 bg-gradient-to-b from-amber-500/20 to-orange-500/15 border-amber-400/60',
    clasesRielActivo:
      'bg-gradient-to-br from-amber-500/25 to-orange-500/20 border-amber-400/80 text-amber-300 shadow-[0_0_14px_-3px_rgba(245,158,11,0.75)]',
    clasesCajonActivo:
      'bg-gradient-to-r from-amber-500/20 to-orange-500/15 border-amber-400/65 text-white shadow-[0_0_12px_-4px_rgba(245,158,11,0.5)]',
    clasesCajaIconoActivo: 'bg-gradient-to-br from-amber-500/30 to-orange-500/25 text-amber-300',
    clasesCajaIconoInactivo: 'bg-amber-500/12 text-amber-400',
    claseFlechaActiva: 'text-amber-300'
  },
  {
    id: 'descuentos',
    etiqueta: 'Descuentos',
    etiquetaCorta: 'Desc.',
    descripcion: 'Apartado de deducciones',
    Icono: BadgePercent,
    colorInactivo: 'text-red-400/85 hover:text-red-300',
    colorMovilActivo: 'text-red-300 bg-red-500/15 border-red-400/55',
    clasesRielActivo:
      'bg-red-500/20 border-red-400/80 text-red-300 shadow-[0_0_14px_-3px_rgba(239,68,68,0.75)]',
    clasesCajonActivo:
      'bg-red-500/15 border-red-400/60 text-white shadow-[0_0_12px_-4px_rgba(239,68,68,0.5)]',
    clasesCajaIconoActivo: 'bg-red-500/25 text-red-300',
    clasesCajaIconoInactivo: 'bg-red-500/10 text-red-400',
    claseFlechaActiva: 'text-red-300'
  },
  {
    id: 'mensajes',
    etiqueta: 'Mensajes y Convocatorias',
    etiquetaCorta: 'Avisos',
    descripcion: 'Avisos al equipo de trabajo',
    Icono: MessageSquare,
    colorInactivo: 'text-violet-400/80 hover:text-violet-300',
    colorMovilActivo: 'text-violet-300 bg-violet-500/15 border-violet-400/50',
    clasesRielActivo:
      'bg-violet-500/20 border-violet-400/80 text-violet-300 shadow-[0_0_14px_-3px_rgba(167,139,250,0.7)]',
    clasesCajonActivo:
      'bg-violet-500/15 border-violet-400/60 text-white shadow-[0_0_12px_-4px_rgba(167,139,250,0.5)]',
    clasesCajaIconoActivo: 'bg-violet-500/25 text-violet-300',
    clasesCajaIconoInactivo: 'bg-violet-500/10 text-violet-400',
    claseFlechaActiva: 'text-violet-300'
  },
  {
    id: 'historial',
    etiqueta: 'Historial',
    etiquetaCorta: 'Historial',
    descripcion: 'Catorcenas y registro de movimientos',
    Icono: History,
    colorInactivo: 'text-cyan-400/80 hover:text-cyan-300',
    colorMovilActivo: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/50',
    clasesRielActivo:
      'bg-cyan-500/20 border-cyan-400/80 text-cyan-300 shadow-[0_0_14px_-3px_rgba(34,211,238,0.7)]',
    clasesCajonActivo:
      'bg-cyan-500/15 border-cyan-400/60 text-white shadow-[0_0_12px_-4px_rgba(34,211,238,0.5)]',
    clasesCajaIconoActivo: 'bg-cyan-500/25 text-cyan-300',
    clasesCajaIconoInactivo: 'bg-cyan-500/10 text-cyan-400',
    claseFlechaActiva: 'text-cyan-300'
  }
];

interface PropiedadesNavegacionLateral {
  seccionActiva: IdSeccionPatron;
  estaCajonAbierto: boolean;
  alSeleccionarSeccion: (seccion: IdSeccionPatron) => void;
  alCerrarCajon: () => void;
  alSolicitarSalida: () => void;
  cantidadTrabajadores: number;
  cantidadMensajes: number;
  cantidadPlantas: number;
  alAbrirGestionPlantas: () => void;
  seguridadConfigurada?: boolean;
  alAbrirSeguridadJefe?: () => void;
}

const COLOR_INDICADOR_RIEL: Record<IdSeccionPatron, string> = {
  panel: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]',
  trabajadores: 'bg-gradient-to-b from-slate-200 to-blue-700 shadow-[0_0_10px_rgba(203,213,225,0.95)]',
  gestionar: 'bg-gradient-to-b from-amber-400 to-orange-500 shadow-[0_0_10px_rgba(245,158,11,0.95)]',
  descuentos: 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]',
  mensajes: 'bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.95)]',
  historial: 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
};

/**
 * Navegación multi-dispositivo del Patrón:
 * - Móvil (< 640px): barra inferior ergonómica fija en zona del pulgar con indicador layoutId.
 * - Tablet/Desktop (>= 640px): riel vertical lateral animado con indicador luminoso.
 * - Cajón desplegable (≡) con gesto touch Swipe para cerrar.
 */
export const NavegacionLateral: React.FC<PropiedadesNavegacionLateral> = ({
  seccionActiva,
  estaCajonAbierto,
  alSeleccionarSeccion,
  alCerrarCajon,
  alSolicitarSalida,
  cantidadTrabajadores,
  cantidadMensajes,
  cantidadPlantas,
  alAbrirGestionPlantas,
  seguridadConfigurada = true,
  alAbrirSeguridadJefe
}) => {

  const seleccionarModulo = (idSeccion: IdSeccionPatron) => {
    alSeleccionarSeccion(idSeccion);
    alCerrarCajon();
  };

  const indiceActivo = Math.max(
    0,
    ELEMENTOS_MENU_PATRON.findIndex((elemento) => elemento.id === seccionActiva)
  );

  const manejarSwipeCajon = (_evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -450) {
      alCerrarCajon();
    }
  };

  return (
    <>
      {/* Riel vertical en tablet y escritorio */}
      <aside
        aria-label="Menú vertical rápido"
        className="hidden sm:flex pista-riel-navegacion relative w-14 lg:w-[70px] self-stretch mb-3 shrink-0 superficie-cristal border-r border-b border-white/12 rounded-br-2xl flex-col items-center py-2.5 lg:py-3 px-1.5 lg:px-2 select-none shadow-lg"
      >
        <div className="relative w-full flex flex-col items-center gap-2 lg:gap-2.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-1 lg:-left-1.5 top-0 w-1 h-10 lg:h-[50px] flex items-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translate3d(0, calc(${indiceActivo} * var(--paso-riel)), 0)` }}
          >
            <span
              className={`w-1 h-5 lg:h-6 rounded-full transition-colors duration-300 ${COLOR_INDICADOR_RIEL[seccionActiva]}`}
            />
          </span>

        {ELEMENTOS_MENU_PATRON.map((elemento) => {
          const IconoModulo = elemento.Icono;
          const estaActivo = seccionActiva === elemento.id;
          return (
            <motion.button
              key={elemento.id}
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={() => seleccionarModulo(elemento.id)}
              title={elemento.etiqueta}
              aria-label={elemento.etiqueta}
              aria-current={estaActivo ? 'page' : undefined}
              className={`relative w-10 h-10 lg:w-[50px] lg:h-[50px] rounded-xl lg:rounded-2xl border flex items-center justify-center transition-colors duration-200 cursor-pointer ${
                estaActivo
                  ? elemento.clasesRielActivo
                  : `bg-white/[0.05] border-white/10 ${elemento.colorInactivo} hover:border-white/25`
              }`}
            >
              <IconoModulo className="w-4 h-4 lg:w-5 lg:h-5" />
              {elemento.id === 'mensajes' && cantidadMensajes > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] lg:min-w-[18px] h-3.5 lg:h-[18px] px-1 rounded-full bg-violet-500 text-white text-[9px] lg:text-[10px] font-bold flex items-center justify-center tabular-nums shadow-[0_0_8px_rgba(139,92,246,0.8)]">
                  {cantidadMensajes}
                </span>
              )}
            </motion.button>
          );
        })}
        </div>
      </aside>

      {/* Barra inferior ergonómica Mobile First (< 640px, altura compacta en zona del pulgar) */}
      <nav
        aria-label="Navegación inferior móvil"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 h-[58px] superficie-cristal border-t border-white/12 px-1 flex items-center justify-around shadow-[0_-8px_24px_-6px_rgba(6,10,26,0.85)] select-none"
      >
        {ELEMENTOS_MENU_PATRON.map((elemento) => {
          const IconoModulo = elemento.Icono;
          const estaActivo = seccionActiva === elemento.id;
          return (
            <motion.button
              key={elemento.id}
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={() => seleccionarModulo(elemento.id)}
              aria-label={elemento.etiqueta}
              aria-current={estaActivo ? 'page' : undefined}
              className={`relative flex-1 min-w-0 min-h-[44px] py-1 px-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 border transition-colors cursor-pointer ${
                estaActivo
                  ? `${elemento.colorMovilActivo}`
                  : `border-transparent ${elemento.colorInactivo}`
              }`}
            >
              {estaActivo && (
                <motion.span
                  layoutId="indicador-nav-movil-patron"
                  transition={RESORTE_INDICADOR}
                  className={`absolute top-0.5 w-5 h-0.5 rounded-full ${COLOR_INDICADOR_RIEL[elemento.id]}`}
                />
              )}
              <div className="relative">
                <IconoModulo className="w-4 h-4" />
                {elemento.id === 'mensajes' && cantidadMensajes > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[14px] h-3.5 px-0.5 rounded-full bg-violet-500 text-white text-[8px] font-black flex items-center justify-center tabular-nums">
                    {cantidadMensajes}
                  </span>
                )}
              </div>
              <span className="text-[9px] font-bold truncate max-w-full leading-none">
                {elemento.etiquetaCorta}
              </span>
            </motion.button>
          );
        })}
      </nav>

      {/* Cajón lateral expandido al pulsar el menú (≡) con soporte Swipe */}
      <AnimatePresence>
        {estaCajonAbierto && (
          <div
            className="fixed inset-0 z-50 flex"
            role="dialog"
            aria-modal="true"
            aria-label="Menú lateral de módulos"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={alCerrarCajon}
            />

            <motion.nav
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={RESORTE_MODAL}
              drag="x"
              dragConstraints={{ left: -280, right: 0 }}
              dragElastic={0.08}
              onDragEnd={manejarSwipeCajon}
              className="relative z-10 w-72 max-w-[82vw] bg-[#121a31]/95 backdrop-blur-xl border-r border-white/12 h-full flex flex-col shadow-2xl overflow-hidden touch-pan-y"
            >
              <div className="h-12 px-3.5 border-b border-white/10 flex items-center justify-between shrink-0 bg-white/[0.03]">
                <span className="text-sm font-bold text-white tracking-tight">
                  Módulos de Planilla
                </span>
                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  onClick={alCerrarCajon}
                  aria-label="Cerrar menú"
                  className="w-8 h-8 rounded-lg bg-white/[0.07] border border-white/15 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                {ELEMENTOS_MENU_PATRON.map((elemento, indice) => {
                  const IconoModulo = elemento.Icono;
                  const estaActivo = seccionActiva === elemento.id;
                  const etiquetaConteo =
                    elemento.id === 'trabajadores' || elemento.id === 'gestionar'
                      ? `${cantidadTrabajadores}`
                      : elemento.id === 'mensajes'
                        ? `${cantidadMensajes}`
                        : null;

                  return (
                    <motion.button
                      key={elemento.id}
                      type="button"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8, transition: { duration: 0.12, ease: CURVA_EASING_SALIDA } }}
                      transition={{ delay: indice * 0.03, duration: 0.22, ease: CURVA_EASING_SUAVE }}
                      {...PROPS_PULSO_TACTIL}
                      onClick={() => seleccionarModulo(elemento.id)}
                      aria-current={estaActivo ? 'page' : undefined}
                      className={`w-full min-h-[46px] px-2.5 py-2 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                        estaActivo
                          ? elemento.clasesCajonActivo
                          : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            estaActivo
                              ? elemento.clasesCajaIconoActivo
                              : elemento.clasesCajaIconoInactivo
                          }`}
                        >
                          <IconoModulo className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold truncate block leading-tight">
                            {elemento.etiqueta}
                          </span>
                          <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                            {elemento.descripcion}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-1.5">
                        {etiquetaConteo !== null && (
                          <span className="text-[11px] font-mono font-semibold text-slate-300 tabular-nums">
                            {etiquetaConteo}
                          </span>
                        )}
                        <ChevronRight
                          className={`w-3.5 h-3.5 ${
                            estaActivo ? elemento.claseFlechaActiva : 'text-slate-500'
                          }`}
                        />
                      </div>
                    </motion.button>
                  );
                })}

                {/* Botón secundario debajo de Historial para gestionar plantas / lugares de trabajo */}
                <div className="pt-2 mt-2 border-t border-slate-800/80">
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8, transition: { duration: 0.12, ease: CURVA_EASING_SALIDA } }}
                    transition={{ delay: ELEMENTOS_MENU_PATRON.length * 0.03, duration: 0.22, ease: CURVA_EASING_SUAVE }}
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => {
                      alCerrarCajon();
                      alAbrirGestionPlantas();
                    }}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-teal-400/65 bg-teal-500/20 hover:bg-teal-500/30 hover:border-teal-300 text-slate-100 flex items-center justify-between text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 border border-teal-300/75 text-white flex items-center justify-center shrink-0 shadow-[0_3px_10px_-3px_rgba(20,184,166,0.65)]">
                        <Factory className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold truncate block leading-tight text-teal-200">
                          Plantas de Trabajo
                        </span>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                          Agregar, editar o eliminar
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-1.5">
                      <span className="text-[11px] font-mono font-semibold text-teal-300 tabular-nums">
                        {cantidadPlantas}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-teal-300" />
                    </div>
                  </motion.button>

                  {alAbrirSeguridadJefe && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8, transition: { duration: 0.12, ease: CURVA_EASING_SALIDA } }}
                      transition={{ delay: (ELEMENTOS_MENU_PATRON.length + 1) * 0.03, duration: 0.22, ease: CURVA_EASING_SUAVE }}
                      {...PROPS_PULSO_TACTIL}
                      onClick={() => {
                        alCerrarCajon();
                        alAbrirSeguridadJefe();
                      }}
                      className="w-full min-h-[44px] mt-1.5 px-2.5 py-2 rounded-xl border border-blue-400/65 bg-blue-500/20 hover:bg-blue-500/30 hover:border-blue-300 text-slate-100 flex items-center justify-between text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 border border-blue-400/75 text-white flex items-center justify-center shrink-0 shadow-[0_3px_10px_-3px_rgba(59,130,246,0.65)]">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold truncate block leading-tight text-blue-200">
                            Seguridad de Jefe
                          </span>
                          <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                            Correo iPhone y códigos
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-1.5">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                            seguridadConfigurada
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                              : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                          }`}
                        >
                          {seguridadConfigurada ? 'Activa' : 'Pendiente'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-blue-300" />
                      </div>
                    </motion.button>
                  )}
                </div>
              </div>

              <div className="shrink-0 p-3 border-t border-white/10 bg-white/[0.02]">

                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  onClick={() => {
                    alCerrarCajon();
                    alSolicitarSalida();
                  }}
                  className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </motion.button>
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
