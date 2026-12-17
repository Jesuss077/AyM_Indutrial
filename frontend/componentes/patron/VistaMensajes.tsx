import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ComunicadoAviso, Empleado } from '../../tipos';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import { usarToast } from '../compartidos/ProveedorToast';
import { obtenerFechaHoyIsoLocal } from '../../dominio/fechasCatorcena';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';
import { Eye, MessageSquare, Send, Trash2, X } from 'lucide-react';

interface PropiedadesVistaMensajes {
  /** Usuario emisor de comunicados (Patrón o Administrador) */
  patronActual: Empleado;
  /** Lista completa de integrantes del sistema */
  empleados: Empleado[];
  /** Subconjunto de trabajadores operativos destinatarios */
  trabajadores: Empleado[];
  /** Lista vigente de comunicados visibles en este tablero */
  mensajes: ComunicadoAviso[];
  /** Persiste la lista actualizada de avisos */
  alActualizarMensajes: (mensajes: ComunicadoAviso[]) => void;
  /** Callback opcional al publicar un nuevo aviso (útil cuando el tablero muestra un subconjunto filtrado) */
  alPublicarAviso?: (nuevoAviso: ComunicadoAviso) => void;
  /** Callback opcional al eliminar un aviso por ID */
  alEliminarAviso?: (idAviso: string) => void;
  /** Título opcional de la barra superior */
  tituloEncabezado?: string;
}

/**
 * Vista Mensajes y Convocatorias (roles Patrón y Administrador).
 * Encabezado compacto con modal para Nuevo Aviso, contenedor de altura fija
 * que muestra 3 avisos resumidos con desplazamiento interno y visor completo al tocarlos.
 */
export const VistaMensajes: React.FC<PropiedadesVistaMensajes> = ({
  patronActual,
  empleados,
  trabajadores,
  mensajes,
  alActualizarMensajes,
  alPublicarAviso,
  alEliminarAviso,
  tituloEncabezado = 'Avisos Publicados'
}) => {
  const [mostrarModalNuevoAviso, setMostrarModalNuevoAviso] = useState(false);
  const [mensajeSeleccionado, setMensajeSeleccionado] = useState<ComunicadoAviso | null>(null);

  const [tituloAviso, setTituloAviso] = useState('');
  const [contenidoAviso, setContenidoAviso] = useState('');
  const [tipoDestinatario, setTipoDestinatario] = useState<'todos' | 'especificos'>('todos');
  const [idsDestinatariosSeleccionados, setIdsDestinatariosSeleccionados] = useState<string[]>([]);
  const [esAvisoUrgente, setEsAvisoUrgente] = useState(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const { mostrarToast } = usarToast();

  const abrirModalNuevoAviso = () => {
    setErrorValidacion(null);
    const idsVigentes = new Set(trabajadores.map((t) => t.id));
    setIdsDestinatariosSeleccionados((previos) =>
      previos.filter((id) => idsVigentes.has(id))
    );
    setMostrarModalNuevoAviso(true);
  };

  const cerrarModalNuevoAviso = () => {
    setErrorValidacion(null);
    setMostrarModalNuevoAviso(false);
  };

  const alEnviarAviso = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!tituloAviso.trim() || !contenidoAviso.trim()) {
      setErrorValidacion('Completa el título y contenido del aviso.');
      return;
    }

    const idsVigentes = new Set(trabajadores.map((t) => t.id));
    const destinatariosLimpios = idsDestinatariosSeleccionados.filter((id) =>
      idsVigentes.has(id)
    );

    if (tipoDestinatario === 'especificos' && destinatariosLimpios.length === 0) {
      setErrorValidacion('Selecciona al menos un trabajador destinatario.');
      return;
    }

    const nuevoComunicado: ComunicadoAviso = {
      id: `aviso-${Date.now()}`,
      titulo: tituloAviso.trim(),
      contenido: contenidoAviso.trim(),
      nombreRemitente: patronActual.nombre,
      rolRemitente: patronActual.rol,
      idsDestinatarios:
        tipoDestinatario === 'todos' ? 'todos' : destinatariosLimpios,
      fecha: obtenerFechaHoyIsoLocal(),
      esUrgente: esAvisoUrgente
    };

    if (alPublicarAviso) {
      alPublicarAviso(nuevoComunicado);
    } else {
      alActualizarMensajes([nuevoComunicado, ...mensajes]);
    }
    mostrarToast({
      tipo: 'exito',
      titulo: esAvisoUrgente ? 'Aviso urgente publicado' : 'Aviso publicado',
      descripcion:
        tipoDestinatario === 'todos'
          ? `Enviado a todo el equipo (${trabajadores.length})`
          : `Enviado a ${destinatariosLimpios.length} trabajador(es)`
    });
    setErrorValidacion(null);
    setMostrarModalNuevoAviso(false);
    setTituloAviso('');
    setContenidoAviso('');
    setTipoDestinatario('todos');
    setIdsDestinatariosSeleccionados([]);
    setEsAvisoUrgente(false);
  };

  const alEliminarMensaje = (idAviso: string) => {
    if (alEliminarAviso) {
      alEliminarAviso(idAviso);
    } else {
      alActualizarMensajes(mensajes.filter((aviso) => aviso.id !== idAviso));
    }
    if (mensajeSeleccionado?.id === idAviso) {
      setMensajeSeleccionado(null);
    }
    mostrarToast({
      tipo: 'info',
      titulo: 'Aviso eliminado',
      descripcion: 'El comunicado fue retirado del tablero.'
    });
  };

  const obtenerResumenDestinatarios = (aviso: ComunicadoAviso): string => {
    if (aviso.idsDestinatarios === 'todos') {
      return `Todos los operarios (${trabajadores.length})`;
    }
    if (Array.isArray(aviso.idsDestinatarios)) {
      if (aviso.idsDestinatarios.length === 0) return 'Sin destinatarios';
      return aviso.idsDestinatarios
        .map(
          (id) =>
            empleados.find((colaborador) => colaborador.id === id)?.nombre ||
            'Ex-colaborador'
        )
        .join(', ');
    }
    return '';
  };

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2 max-w-2xl mx-auto select-none"
    >
      {/* Barra superior compacta + botón Nuevo Aviso */}
      <div className="shrink-0 h-[44px] tarjeta-industrial border border-violet-500/45 rounded-xl px-3 shadow-[0_6px_18px_-6px_rgba(139,92,246,0.45)] flex items-center justify-between gap-2 animacion-escalon-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs sm:text-sm font-black text-white truncate">
            {tituloEncabezado}
          </h2>
          <span className="px-1.5 py-0.5 rounded-md bg-violet-500/25 border border-violet-400/55 text-[10px] font-mono text-violet-200 font-black tabular-nums shrink-0">
            {mensajes.length}
          </span>
        </div>

        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={abrirModalNuevoAviso}
          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white border border-violet-300/45 font-bold text-xs flex items-center gap-1.5 shadow-[0_4px_14px_-3px_rgba(139,92,246,0.8)] cursor-pointer shrink-0 transition-all"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Nuevo Aviso</span>
        </motion.button>
      </div>

      {/* Contenedor delimitado a 3 avisos visibles proporcionales al alto con desplazamiento interno vertical */}
      <div className="w-full flex-1 min-h-0 border border-violet-500/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(139,92,246,0.28)] flex flex-col tarjeta-industrial">
        {mensajes.length > 0 ? (
          <motion.div
            variants={VARIANTE_CONTENEDOR_STAGGER}
            initial="oculto"
            animate="visible"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain transform-gpu p-2.5 flex flex-col gap-2"
          >
            {mensajes.map((aviso) => {
              const esParaTodos = aviso.idsDestinatarios === 'todos';
              const nombresDestino = obtenerResumenDestinatarios(aviso);

              return (
                <motion.div
                  key={aviso.id}
                  variants={VARIANTE_ITEM_STAGGER}
                  whileTap={{ scale: 0.985 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => setMensajeSeleccionado(aviso)}
                  onKeyDown={(evento) => {
                    if (evento.key === 'Enter' || evento.key === ' ') {
                      evento.preventDefault();
                      setMensajeSeleccionado(aviso);
                    }
                  }}
                  className={`shrink-0 h-[calc((100%-16px)/3)] min-h-[120px] p-2.5 sm:p-3 rounded-xl border flex flex-col justify-between text-xs cursor-pointer transition-colors ${
                    aviso.esUrgente
                      ? 'bg-red-950/50 border-red-500/60 [@media(hover:hover)]:hover:border-red-400'
                      : 'bg-white/[0.04] border-white/[0.1] [@media(hover:hover)]:hover:border-violet-400/70'
                  }`}
                >
                  <div className="space-y-1 min-h-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-xs truncate">
                        {aviso.titulo}
                      </span>
                      <span className="text-[10px] text-violet-300/80 font-mono shrink-0 tabular-nums">
                        {aviso.fecha}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-300 leading-snug line-clamp-3">
                      {aviso.contenido}
                    </p>
                  </div>

                  <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-400 truncate min-w-0">
                      Destino:{' '}
                      <strong className={esParaTodos ? 'text-violet-300' : 'text-emerald-400'}>
                        {nombresDestino}
                      </strong>
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 text-violet-300 font-semibold">
                        <Eye className="w-3 h-3" />
                        <span>Ver</span>
                      </span>
                      <motion.button
                        type="button"
                        {...PROPS_PULSO_TACTIL}
                        onClick={(evento) => {
                          evento.stopPropagation();
                          alEliminarMensaje(aviso.id);
                        }}
                        className="text-red-400 hover:text-red-300 font-semibold cursor-pointer p-1"
                        aria-label={`Eliminar aviso ${aviso.titulo}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <EstadoVacioIlustrado
            Icono={MessageSquare}
            acento="violet"
            titulo="No hay avisos publicados"
            descripcion="Envía comunicados generales o urgentes a todo el personal o a trabajadores específicos."
            accion={{
              etiqueta: 'Nuevo Aviso',
              alPulsar: abrirModalNuevoAviso
            }}
          />
        )}
      </div>

      {/* Modal: Ver Mensaje Completo */}
      <ModalAnimado
        estaAbierto={Boolean(mensajeSeleccionado)}
        alCerrar={() => setMensajeSeleccionado(null)}
        etiquetaAria={mensajeSeleccionado?.titulo || 'Detalle del aviso'}
        clasesContenedor={`w-full max-w-md bg-slate-900 rounded-2xl p-4 sm:p-5 space-y-3 border text-xs overflow-hidden ${
          mensajeSeleccionado?.esUrgente
            ? 'border-red-500/60 shadow-[0_20px_50px_-15px_rgba(220,38,38,0.4)]'
            : 'border-violet-400/55 shadow-[0_20px_50px_-15px_rgba(139,92,246,0.4)]'
        }`}
      >
        {mensajeSeleccionado && (
          <>
            <div
              className={`flex items-start justify-between gap-2 border-b pb-3 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 px-4 sm:px-5 pt-4 ${
                mensajeSeleccionado.esUrgente
                  ? 'border-red-500/35 bg-gradient-to-r from-red-500/20 via-red-600/10 to-transparent'
                  : 'border-violet-500/30 bg-gradient-to-r from-violet-500/20 via-indigo-500/10 to-transparent'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 shadow-sm ${
                    mensajeSeleccionado.esUrgente
                      ? 'bg-gradient-to-br from-red-500/35 to-red-700/25 border-red-400/65 text-red-200'
                      : 'bg-gradient-to-br from-violet-500/35 to-indigo-500/25 border-violet-400/65 text-violet-200'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {mensajeSeleccionado.esUrgente && (
                      <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-red-600 to-red-700 text-white text-[9px] font-black uppercase tracking-wider shadow-sm">
                        Urgente
                      </span>
                    )}
                    <span className="text-[11px] text-violet-300 font-mono font-semibold tabular-nums">
                      {mensajeSeleccionado.fecha}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-white mt-1 leading-snug">
                    {mensajeSeleccionado.titulo}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMensajeSeleccionado(null)}
                aria-label="Cerrar mensaje completo"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto bg-gradient-to-br from-slate-950 via-slate-950 to-violet-950/25 border border-violet-500/30 rounded-xl p-3">
              <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-wrap">
                {mensajeSeleccionado.contenido}
              </p>
            </div>

            <div className="space-y-1 text-[11px] bg-gradient-to-br from-violet-950/35 via-slate-950 to-indigo-950/25 border border-violet-500/30 rounded-xl p-2.5">
              <p className="text-slate-300">
                Enviado por:{' '}
                <strong className="text-white">{mensajeSeleccionado.nombreRemitente}</strong>
              </p>
              <p className="text-slate-300 leading-relaxed">
                Destinatarios:{' '}
                <strong
                  className={
                    mensajeSeleccionado.idsDestinatarios === 'todos'
                      ? 'text-violet-300'
                      : 'text-emerald-300'
                  }
                >
                  {obtenerResumenDestinatarios(mensajeSeleccionado)}
                </strong>
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => alEliminarMensaje(mensajeSeleccionado.id)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white border border-red-400/50 font-bold flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(220,38,38,0.7)] cursor-pointer transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar</span>
              </motion.button>

              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => setMensajeSeleccionado(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-colors"
              >
                Cerrar
              </motion.button>
            </div>
          </>
        )}
      </ModalAnimado>

      {/* Modal: Nuevo Aviso */}
      <ModalAnimado
        estaAbierto={mostrarModalNuevoAviso}
        alCerrar={cerrarModalNuevoAviso}
        etiquetaAria="Publicar Nuevo Aviso"
        clasesContenedor="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-slate-900 border border-violet-400/55 rounded-2xl p-4 space-y-3 shadow-[0_20px_50px_-15px_rgba(139,92,246,0.45)] text-xs"
      >
        <div className="flex items-center justify-between border-b border-violet-500/30 pb-3 bg-gradient-to-r from-violet-500/20 via-indigo-500/10 to-transparent -mx-4 -mt-4 px-4 pt-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500/35 to-indigo-500/25 border border-violet-400/65 flex items-center justify-center text-violet-200 shrink-0 shadow-sm">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-black text-white text-sm leading-tight">Publicar Nuevo Aviso</h4>
              <p className="text-[10px] text-violet-300 font-semibold mt-0.5">
                Comunicado oficial para personal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cerrarModalNuevoAviso}
            aria-label="Cerrar formulario de aviso"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={alEnviarAviso} className="space-y-3">
          <AnimatePresence>
            {errorValidacion && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/45 text-red-200 text-xs font-semibold"
              >
                {errorValidacion}
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className="block text-violet-200 font-bold mb-1">Título del Mensaje</label>
            <input
              type="text"
              required
              placeholder="Ej: Convocatoria para turno de fin de semana"
              value={tituloAviso}
              onChange={(evento) => setTituloAviso(evento.target.value)}
              className="w-full bg-slate-950 border border-violet-500/40 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <div>
            <label className="block text-violet-200 font-bold mb-1">
              Contenido del Aviso
            </label>
            <textarea
              required
              rows={3}
              placeholder="Escribe el mensaje para los operarios..."
              value={contenidoAviso}
              onChange={(evento) => setContenidoAviso(evento.target.value)}
              className="w-full bg-slate-950 border border-violet-500/40 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-violet-200 font-bold">
              ¿A quiénes deseas enviar este mensaje?
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-violet-500/35 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setTipoDestinatario('todos');
                  setErrorValidacion(null);
                }}
                className={`relative z-10 py-2 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  tipoDestinatario === 'todos'
                    ? 'text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tipoDestinatario === 'todos' && (
                  <motion.span
                    layoutId="destinatario-aviso-patron"
                    transition={RESORTE_INDICADOR}
                    className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_4px_12px_-3px_rgba(139,92,246,0.7)]"
                  />
                )}
                <span>A todos ({trabajadores.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTipoDestinatario('especificos')}
                className={`relative z-10 py-2 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  tipoDestinatario === 'especificos'
                    ? 'text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tipoDestinatario === 'especificos' && (
                  <motion.span
                    layoutId="destinatario-aviso-patron"
                    transition={RESORTE_INDICADOR}
                    className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_4px_12px_-3px_rgba(139,92,246,0.7)]"
                  />
                )}
                <span>Específicos ({idsDestinatariosSeleccionados.length})</span>
              </button>
            </div>
          </div>

          <AnimatePresence>
            {tipoDestinatario === 'especificos' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: CURVA_EASING_SUAVE }}
                className="overflow-hidden"
              >
                <div className="p-2.5 bg-slate-950 border border-violet-500/35 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 border-b border-violet-500/25 pb-1.5">
                    <span>Selecciona a los operarios:</span>
                    <div className="space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIdsDestinatariosSeleccionados(
                            trabajadores.map((trabajador) => trabajador.id)
                          );
                          setErrorValidacion(null);
                        }}
                        className="text-violet-300 hover:underline font-bold cursor-pointer"
                      >
                        Todos
                      </button>
                      <span>&bull;</span>
                      <button
                        type="button"
                        onClick={() => setIdsDestinatariosSeleccionados([])}
                        className="text-slate-400 hover:underline cursor-pointer"
                      >
                        Ninguno
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {trabajadores.map((trabajador) => {
                      const estaMarcado = idsDestinatariosSeleccionados.includes(trabajador.id);
                      return (
                        <label
                          key={trabajador.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border transition-colors cursor-pointer text-xs ${
                            estaMarcado
                              ? 'bg-gradient-to-r from-violet-950/75 to-indigo-950/60 border-violet-400/70 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={estaMarcado}
                            onChange={() => {
                              setErrorValidacion(null);
                              if (estaMarcado) {
                                setIdsDestinatariosSeleccionados(
                                  idsDestinatariosSeleccionados.filter(
                                    (id) => id !== trabajador.id
                                  )
                                );
                              } else {
                                setIdsDestinatariosSeleccionados([
                                  ...idsDestinatariosSeleccionados,
                                  trabajador.id
                                ]);
                              }
                            }}
                            className="rounded border-slate-700 text-violet-500 focus:ring-0"
                          />
                          <ImagenAvatar
                            origenUrl={trabajador.fotoPerfil}
                            textoAlternativo={trabajador.nombre}
                            clasesCss="w-5 h-5 rounded-full object-cover shrink-0"
                          />
                          <span className="font-semibold truncate">{trabajador.nombre}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <label
            className={`flex items-center gap-2 text-xs p-2.5 rounded-xl border transition-colors cursor-pointer ${
              esAvisoUrgente
                ? 'bg-red-950/50 border-red-500/60 text-red-200 font-bold'
                : 'bg-slate-950 border-red-500/25 text-slate-300 hover:border-red-500/45'
            }`}
          >
            <input
              type="checkbox"
              checked={esAvisoUrgente}
              onChange={(evento) => setEsAvisoUrgente(evento.target.checked)}
              className="rounded border-slate-700 text-red-600 focus:ring-0"
            />
            <span>Marcar aviso como urgente</span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <motion.button
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={cerrarModalNuevoAviso}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition-colors"
            >
              Cancelar
            </motion.button>
            <motion.button
              type="submit"
              {...PROPS_PULSO_TACTIL}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black shadow-[0_6px_16px_-4px_rgba(139,92,246,0.75)] cursor-pointer transition-all"
            >
              Publicar Mensaje
            </motion.button>
          </div>
        </form>
      </ModalAnimado>
    </div>
  );
};
