import React from 'react';
import { AnimatePresence, motion, PanInfo } from 'motion/react';
import { Empleado, IdSeccionTrabajador } from '../../tipos';
import { ImagenAvatar } from '../ImagenAvatar';
import {
  BadgePercent,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  Home,
  LogOut,
  MessageSquare,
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

/** Configuración cromática y descriptiva de cada pantalla del portal trabajador */
export interface ConfiguracionElementoMenuTrabajador {
  id: IdSeccionTrabajador;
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

/** Catálogo ordenado de las 5 pantallas independientes del Trabajador */
export const ELEMENTOS_MENU_TRABAJADOR: readonly ConfiguracionElementoMenuTrabajador[] = [
  {
    id: 'inicio',
    etiqueta: 'Inicio',
    etiquetaCorta: 'Inicio',
    descripcion: 'Días, horas extra y total de pago',
    Icono: Home,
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
    id: 'registrar',
    etiqueta: 'Registro',
    etiquetaCorta: 'Registro',
    descripcion: 'Jornada de hoy, horario y evidencia',
    Icono: Clock,
    colorInactivo: 'text-slate-200/90 hover:text-white',
    colorMovilActivo:
      'text-white bg-gradient-to-b from-white/25 via-slate-200/20 to-[#050d24]/95 border-white/80 shadow-[0_0_12px_-3px_rgba(255,255,255,0.45)]',
    clasesRielActivo:
      'bg-gradient-to-br from-white/30 via-slate-200/20 to-[#050d24]/95 border-white/85 text-white shadow-[0_0_14px_-2px_rgba(255,255,255,0.6)]',
    clasesCajonActivo:
      'bg-gradient-to-r from-white/25 via-slate-200/15 to-[#050d24]/90 border-white/75 text-white shadow-[0_0_12px_-3px_rgba(255,255,255,0.45)]',
    clasesCajaIconoActivo:
      'bg-gradient-to-br from-white/40 to-slate-300/25 text-white border border-white/60',
    clasesCajaIconoInactivo: 'bg-white/12 text-slate-200 border border-white/15',
    claseFlechaActiva: 'text-white'
  },
  {
    id: 'catorcena',
    etiqueta: 'Mi Catorcena',
    etiquetaCorta: 'Catorcena',
    descripcion: 'Tabla de 14 días y total neto',
    Icono: Calendar,
    colorInactivo: 'text-blue-400/85 hover:text-blue-300',
    colorMovilActivo: 'text-blue-300 bg-blue-500/15 border-blue-400/55',
    clasesRielActivo:
      'bg-blue-500/20 border-blue-400/80 text-blue-300 shadow-[0_0_14px_-3px_rgba(59,130,246,0.75)]',
    clasesCajonActivo:
      'bg-blue-500/15 border-blue-400/60 text-white shadow-[0_0_12px_-4px_rgba(59,130,246,0.5)]',
    clasesCajaIconoActivo: 'bg-blue-500/25 text-blue-300',
    clasesCajaIconoInactivo: 'bg-blue-500/10 text-blue-400',
    claseFlechaActiva: 'text-blue-300'
  },
  {
    id: 'descuentos',
    etiqueta: 'Descuentos',
    etiquetaCorta: 'Desc.',
    descripcion: 'Deducciones aplicadas por el patrón',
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
    etiqueta: 'Mensajes',
    etiquetaCorta: 'Mensajes',
    descripcion: 'Mensajes y convocatorias del patrón',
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
  }
];

/** Módulo de supervisión de área habilitado únicamente para el rol Administrador */
export const ELEMENTOS_MENU_ADMIN_EQUIPO: readonly ConfiguracionElementoMenuTrabajador[] = [
  {
    id: 'equipo_planilla',
    etiqueta: 'Gestión de Personal',
    etiquetaCorta: 'Personal',
    descripcion: 'Ver planillas de todos y ajustar horas',
    Icono: Users,
    colorInactivo: 'text-amber-400/85 hover:text-amber-300',
    colorMovilActivo: 'text-amber-300 bg-amber-500/15 border-amber-400/55',
    clasesRielActivo:
      'bg-amber-500/20 border-amber-400/80 text-amber-300 shadow-[0_0_14px_-3px_rgba(245,158,11,0.75)]',
    clasesCajonActivo:
      'bg-amber-500/15 border-amber-400/60 text-white shadow-[0_0_12px_-4px_rgba(245,158,11,0.5)]',
    clasesCajaIconoActivo: 'bg-amber-500/25 text-amber-300',
    clasesCajaIconoInactivo: 'bg-amber-500/10 text-amber-400',
    claseFlechaActiva: 'text-amber-300'
  }
];

const COLOR_INDICADOR_RIEL_TRABAJADOR: Record<IdSeccionTrabajador, string> = {
  inicio: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]',
  registrar:
    'bg-gradient-to-b from-white via-slate-200 to-blue-950 shadow-[0_0_10px_rgba(255,255,255,0.95)]',
  catorcena: 'bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.95)]',
  equipo_planilla: 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.95)]',
  descuentos: 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]',
  mensajes: 'bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.95)]'
};

interface PropiedadesNavegacionLateralTrabajador {
  trabajadorActual: Empleado;
  seccionActiva: IdSeccionTrabajador;
  estaCajonAbierto: boolean;
  alSeleccionarSeccion: (seccion: IdSeccionTrabajador) => void;
  alCerrarCajon: () => void;
  alSolicitarSalida: () => void;
  alAbrirFotoPerfil: (urlFoto: string) => void;
  alSubirFotoPerfil: (evento: React.ChangeEvent<HTMLInputElement>) => void;
  cantidadDescuentos: number;
  cantidadMensajes: number;
  tieneMensajeUrgente: boolean;
  registroHoyCompletado: boolean;
}

/**
 * Navegación multi-dispositivo para las 5 pantallas independientes del Portal del Trabajador:
 * barra inferior ergonómica en móvil, riel lateral en desktop y cajón swipeable (≡).
 */
export const NavegacionLateralTrabajador: React.FC<PropiedadesNavegacionLateralTrabajador> = ({
  trabajadorActual,
  seccionActiva,
  estaCajonAbierto,
  alSeleccionarSeccion,
  alCerrarCajon,
  alSolicitarSalida,
  alAbrirFotoPerfil,
  alSubirFotoPerfil,
  cantidadDescuentos,
  cantidadMensajes,
  tieneMensajeUrgente,
  registroHoyCompletado
}) => {
  const esAdministrador = trabajadorActual.rol === 'administrador';
  const elementosVisibles = esAdministrador
    ? [
        ELEMENTOS_MENU_TRABAJADOR[0],
        ELEMENTOS_MENU_TRABAJADOR[1],
        ELEMENTOS_MENU_TRABAJADOR[2],
        ...ELEMENTOS_MENU_ADMIN_EQUIPO,
        ELEMENTOS_MENU_TRABAJADOR[3],
        ELEMENTOS_MENU_TRABAJADOR[4]
      ]
    : ELEMENTOS_MENU_TRABAJADOR;

  const seleccionarModulo = (idSeccion: IdSeccionTrabajador) => {
    alSeleccionarSeccion(idSeccion);
    alCerrarCajon();
  };

  const indiceActivo = Math.max(
    0,
    elementosVisibles.findIndex((elemento) => elemento.id === seccionActiva)
  );

  const manejarSwipeCajon = (_evento: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -450) {
      alCerrarCajon();
    }
  };

  return (
    <>
      {/* Riel vertical compacto en tablet y escritorio */}
      <aside
        aria-label={
          esAdministrador
            ? 'Menú vertical rápido del administrador'
            : 'Menú vertical rápido del trabajador'
        }
        className="hidden sm:flex pista-riel-navegacion relative w-14 lg:w-[70px] self-stretch mb-3 shrink-0 superficie-cristal border-r border-b border-white/12 rounded-br-2xl flex-col items-center py-2.5 lg:py-3 px-1.5 lg:px-2 select-none shadow-lg"
      >
        <div className="relative w-full flex flex-col items-center gap-2 lg:gap-2.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-1 lg:-left-1.5 top-0 w-1 h-10 lg:h-[50px] flex items-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translate3d(0, calc(${indiceActivo} * var(--paso-riel)), 0)` }}
          >
            <span
              className={`w-1 h-5 lg:h-6 rounded-full transition-colors duration-300 ${COLOR_INDICADOR_RIEL_TRABAJADOR[seccionActiva]}`}
            />
          </span>

        {elementosVisibles.map((elemento) => {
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
              {elemento.id === 'registrar' && registroHoyCompletado && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-900" />
              )}
              <AnimatePresence>
                {elemento.id === 'descuentos' && cantidadDescuentos > 0 && (
                  <motion.span
                    key="gotita-riel-descuentos"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    aria-label={`${cantidadDescuentos} descuento(s) sin ver`}
                    className="pointer-events-none absolute -top-2.5 -right-2 w-6 h-7 flex items-center justify-center drop-shadow-[0_2px_8px_rgba(220,38,38,0.85)]"
                  >
                    <svg viewBox="0 0 28 34" className="w-full h-full" aria-hidden="true">
                      <path
                        d="M14 33 C14 33 26 20 26 12 C26 5.4 20.6 1 14 1 C7.4 1 2 5.4 2 12 C2 20 14 33 14 33 Z"
                        fill="#dc2626"
                      />
                    </svg>
                    <span className="absolute top-[3px] inset-x-0 text-center text-[10px] font-black text-white leading-none tabular-nums">
                      {cantidadDescuentos}
                    </span>
                  </motion.span>
                )}
                {elemento.id === 'mensajes' && cantidadMensajes > 0 && (
                  <motion.span
                    key="gotita-riel-mensajes"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    aria-label={`${cantidadMensajes} aviso(s) sin leer`}
                    className={`pointer-events-none absolute -top-2.5 -right-2 w-6 h-7 flex items-center justify-center ${
                      tieneMensajeUrgente
                        ? 'drop-shadow-[0_2px_8px_rgba(220,38,38,0.9)]'
                        : 'drop-shadow-[0_2px_8px_rgba(139,92,246,0.85)]'
                    }`}
                  >
                    <svg viewBox="0 0 28 34" className="w-full h-full" aria-hidden="true">
                      <path
                        d="M14 33 C14 33 26 20 26 12 C26 5.4 20.6 1 14 1 C7.4 1 2 5.4 2 12 C2 20 14 33 14 33 Z"
                        fill={tieneMensajeUrgente ? '#dc2626' : '#8b5cf6'}
                      />
                    </svg>
                    <span className="absolute top-[3px] inset-x-0 text-center text-[10px] font-black text-white leading-none tabular-nums">
                      {cantidadMensajes}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
        </div>
      </aside>

      {/* Barra inferior ergonómica Mobile First (< 640px, altura compacta en zona del pulgar) */}
      <nav
        aria-label="Navegación inferior móvil"
        className={`sm:hidden fixed bottom-0 inset-x-0 z-30 h-[58px] superficie-cristal border-t border-white/12 flex items-center justify-around shadow-[0_-8px_24px_-6px_rgba(6,10,26,0.85)] select-none ${
          esAdministrador ? 'px-1' : 'px-1.5'
        }`}
      >
        {elementosVisibles.map((elemento) => {
          const IconoModulo = elemento.Icono;
          const estaActivo = seccionActiva === elemento.id;
          const etiquetaMovil = elemento.etiquetaCorta;
          return (
            <motion.button
              key={elemento.id}
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={() => seleccionarModulo(elemento.id)}
              aria-label={elemento.etiqueta}
              aria-current={estaActivo ? 'page' : undefined}
              className={`relative flex-1 min-w-0 min-h-[44px] py-1 ${
                esAdministrador ? 'px-0.5' : 'px-1'
              } rounded-xl flex flex-col items-center justify-center gap-0.5 border transition-colors cursor-pointer ${
                estaActivo
                  ? elemento.colorMovilActivo
                  : `border-transparent ${elemento.colorInactivo}`
              }`}
            >
              {estaActivo && (
                <motion.span
                  layoutId="indicador-nav-movil-trabajador"
                  transition={RESORTE_INDICADOR}
                  className={`absolute top-0.5 ${
                    esAdministrador ? 'w-4' : 'w-6'
                  } h-0.5 rounded-full ${COLOR_INDICADOR_RIEL_TRABAJADOR[elemento.id]}`}
                />
              )}
              <div className="relative">
                <IconoModulo className="w-4 h-4" />
                {elemento.id === 'registrar' && registroHoyCompletado && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-400 border border-slate-900" />
                )}
                <AnimatePresence>
                  {elemento.id === 'descuentos' && cantidadDescuentos > 0 && (
                    <motion.span
                      key="gotita-movil-descuentos"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      aria-label={`${cantidadDescuentos} descuento(s) sin ver`}
                      className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-0.5 w-7 h-8 flex items-center justify-center drop-shadow-[0_3px_10px_rgba(220,38,38,0.85)] z-20"
                    >
                      <svg viewBox="0 0 28 34" className="w-full h-full" aria-hidden="true">
                        <path
                          d="M14 33 C14 33 26 20 26 12 C26 5.4 20.6 1 14 1 C7.4 1 2 5.4 2 12 C2 20 14 33 14 33 Z"
                          fill="#dc2626"
                        />
                      </svg>
                      <span className="absolute top-[5px] inset-x-0 text-center text-[12px] font-black text-white leading-none tabular-nums">
                        {cantidadDescuentos}
                      </span>
                    </motion.span>
                  )}
                  {elemento.id === 'mensajes' && cantidadMensajes > 0 && (
                    <motion.span
                      key="gotita-movil-mensajes"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      aria-label={`${cantidadMensajes} aviso(s) sin leer`}
                      className={`pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-0.5 w-7 h-8 flex items-center justify-center z-20 ${
                        tieneMensajeUrgente
                          ? 'drop-shadow-[0_3px_10px_rgba(220,38,38,0.9)]'
                          : 'drop-shadow-[0_3px_10px_rgba(139,92,246,0.85)]'
                      }`}
                    >
                      <svg viewBox="0 0 28 34" className="w-full h-full" aria-hidden="true">
                        <path
                          d="M14 33 C14 33 26 20 26 12 C26 5.4 20.6 1 14 1 C7.4 1 2 5.4 2 12 C2 20 14 33 14 33 Z"
                          fill={tieneMensajeUrgente ? '#dc2626' : '#8b5cf6'}
                        />
                      </svg>
                      <span className="absolute top-[5px] inset-x-0 text-center text-[12px] font-black text-white leading-none tabular-nums">
                        {cantidadMensajes}
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <span
                className={`${
                  esAdministrador ? 'text-[8px]' : 'text-[9px]'
                } font-bold truncate max-w-full leading-none`}
              >
                {etiquetaMovil}
              </span>
            </motion.button>
          );
        })}
      </nav>

      {/* Cajón lateral expandido al pulsar el menú (≡) con gesto Swipe */}
      <AnimatePresence>
        {estaCajonAbierto && (
          <div
            className="fixed inset-0 z-50 flex"
            role="dialog"
            aria-modal="true"
            aria-label="Menú lateral del trabajador"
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
              className="relative z-10 w-72 max-w-[84vw] bg-[#121a31]/95 backdrop-blur-xl border-r border-white/12 h-full flex flex-col shadow-2xl overflow-hidden touch-pan-y"
            >
              <div className="h-12 px-3.5 border-b border-white/10 flex items-center justify-between shrink-0 bg-white/[0.03]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-white tracking-tight truncate">
                    {esAdministrador ? 'Menú · Administrador' : 'Menú del Trabajador'}
                  </span>
                  {esAdministrador && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[9px] font-black uppercase text-sky-300 leading-none">
                      Admin
                    </span>
                  )}
                </div>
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

              {/* Tarjeta compacta de perfil dentro del menú lateral */}
              <div className="p-3 border-b border-white/10 bg-white/[0.03] flex items-center gap-3 shrink-0">
                <div className="relative shrink-0">
                  <ImagenAvatar
                    origenUrl={trabajadorActual.fotoPerfil}
                    textoAlternativo={trabajadorActual.nombre}
                    alPulsar={() => alAbrirFotoPerfil(trabajadorActual.fotoPerfil)}
                    clasesCss="w-12 h-12 rounded-xl object-cover border-2 border-emerald-500 cursor-pointer"
                    titulo="Toca para ver tu foto"
                  />
                  <label
                    title="Cambiar foto de perfil"
                    className="absolute -bottom-1 -right-1 p-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer shadow"
                  >
                    <Camera className="w-3 h-3" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={alSubirFotoPerfil}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {trabajadorActual.nombre}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {trabajadorActual.puesto}
                  </p>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                {elementosVisibles.map((elemento, indice) => {
                  const IconoModulo = elemento.Icono;
                  const estaActivo = seccionActiva === elemento.id;
                  const descripcionItem =
                    esAdministrador && elemento.id === 'descuentos'
                      ? 'Asignar al equipo y ver aplicados'
                      : esAdministrador && elemento.id === 'mensajes'
                        ? 'Enviar avisos y ver los del jefe'
                        : elemento.descripcion;
                  const etiquetaConteo =
                    elemento.id === 'descuentos'
                      ? `${cantidadDescuentos}`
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
                      className={`w-full min-h-[48px] px-2.5 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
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
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-bold truncate block leading-tight">
                              {elemento.etiqueta}
                            </span>
                            {elemento.id === 'equipo_planilla' && (
                              <span className="shrink-0 px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[8.5px] font-black uppercase text-amber-300 leading-none">
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-tight">
                            {descripcionItem}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-1.5">
                        {elemento.id === 'registrar' && registroHoyCompletado && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            Listo
                          </span>
                        )}
                        {etiquetaConteo !== null && (
                          <span
                            className={
                              elemento.id === 'descuentos' && cantidadDescuentos > 0
                                ? 'min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums shadow-[0_0_8px_rgba(220,38,38,0.85)]'
                                : elemento.id === 'mensajes' && cantidadMensajes > 0
                                  ? 'min-w-[20px] h-5 px-1.5 rounded-full bg-violet-500/30 border border-violet-400/50 text-violet-200 text-[10px] font-bold flex items-center justify-center tabular-nums'
                                  : 'text-[11px] font-mono font-semibold text-slate-400 tabular-nums'
                            }
                          >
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
              </div>

              <div className="shrink-0 p-3 border-t border-white/10 bg-white/[0.02] flex items-center justify-end">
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
