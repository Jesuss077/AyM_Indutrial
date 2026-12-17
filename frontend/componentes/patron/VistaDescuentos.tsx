import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CategoriaDescuento,
  DescuentoPlanilla,
  Empleado,
  MonedaPlanilla,
  PeriodoCatorcenal
} from '../../tipos';
import { limpiarEntradaDecimal } from '../../dominio/calculosPlanilla';
import {
  formatearFechaHumana,
  formatearMoneda,
  obtenerFechaHoyIsoLocal
} from '../../dominio/fechasCatorcena';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';
import {
  BadgePercent,
  Calendar,
  Check,
  ChevronDown,
  Plus,
  Search,
  Trash2,
  X
} from 'lucide-react';

interface PropiedadesVistaDescuentos {
  /** Lista de trabajadores operativos activos */
  trabajadores: Empleado[];
  /** Catálogo completo de descuentos asignados */
  descuentos: DescuentoPlanilla[];
  /** Período catorcenal vigente */
  periodo: PeriodoCatorcenal;
  /** Arreglo de 14 fechas ISO del período */
  diasCatorcena: string[];
  /** Moneda vigente en el sistema */
  moneda: MonedaPlanilla;
  /** Administrador actual que aplica los descuentos */
  patronActual: Empleado;
  /** Callback al crear uno o varios descuentos (uno por trabajador seleccionado) */
  alCrearDescuentos: (descuentos: DescuentoPlanilla[]) => void;
  /** Callback al eliminar un descuento existente */
  alEliminarDescuento: (descuento: DescuentoPlanilla) => void;
}

const ETIQUETAS_CATEGORIA: Record<CategoriaDescuento, string> = {
  adelanto: 'Adelanto',
  prestamo: 'Préstamo',
  herramienta: 'Herramienta',
  material: 'Material',
  otro: 'Otro'
};

const ESTILOS_CATEGORIA_PATRON: Record<
  CategoriaDescuento,
  {
    punto: string;
    insignia: string;
    bordeIzquierdo: string;
    botonActivo: string;
  }
> = {
  adelanto: {
    punto: 'bg-red-400',
    insignia: 'bg-red-500/20 border-red-400/50 text-red-300',
    bordeIzquierdo: 'border-l-red-400',
    botonActivo: 'bg-red-950/35 border-red-400/70 text-red-200'
  },
  prestamo: {
    punto: 'bg-violet-400',
    insignia: 'bg-violet-500/20 border-violet-400/50 text-violet-300',
    bordeIzquierdo: 'border-l-violet-400',
    botonActivo: 'bg-violet-950/35 border-violet-400/70 text-violet-200'
  },
  herramienta: {
    punto: 'bg-amber-400',
    insignia: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    bordeIzquierdo: 'border-l-amber-400',
    botonActivo: 'bg-amber-950/35 border-amber-400/70 text-amber-200'
  },
  material: {
    punto: 'bg-cyan-400',
    insignia: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
    bordeIzquierdo: 'border-l-cyan-400',
    botonActivo: 'bg-cyan-950/35 border-cyan-400/70 text-cyan-200'
  },
  otro: {
    punto: 'bg-indigo-400',
    insignia: 'bg-indigo-500/20 border-indigo-400/50 text-indigo-300',
    bordeIzquierdo: 'border-l-indigo-400',
    botonActivo: 'bg-indigo-950/35 border-indigo-400/70 text-indigo-200'
  }
};

const OPCIONES_CATEGORIA: readonly { valor: CategoriaDescuento; etiqueta: string }[] = [
  { valor: 'adelanto', etiqueta: 'Adelanto' },
  { valor: 'prestamo', etiqueta: 'Préstamo' },
  { valor: 'herramienta', etiqueta: 'Herramienta' },
  { valor: 'material', etiqueta: 'Material' },
  { valor: 'otro', etiqueta: 'Otro' }
];

/**
 * Vista Descuentos (rol Patrón).
 * Permite buscar y seleccionar mediante sugerencias al trabajador o trabajadores específicos,
 * elegir la categoría dentro de la propia interfaz web, ingresar monto y motivo,
 * y descontar directamente de la catorcena vigente (reiniciándose cada catorcena).
 */
export const VistaDescuentos: React.FC<PropiedadesVistaDescuentos> = ({
  trabajadores,
  descuentos,
  periodo,
  diasCatorcena,
  moneda,
  patronActual,
  alCrearDescuentos,
  alEliminarDescuento
}) => {
  const [consultaBusqueda, setConsultaBusqueda] = useState('');
  const [mostrarModalNuevo, setMostrarModalNuevo] = useState(false);

  // Estado del modal de asignación (búsqueda y selección directa por trabajador/área)
  const [busquedaTrabajador, setBusquedaTrabajador] = useState('');
  const [idsSeleccionados, setIdsSeleccionados] = useState<string[]>([]);
  const [fechaDescuento, setFechaDescuento] = useState(() => obtenerFechaHoyIsoLocal());
  const [categoriaDescuento, setCategoriaDescuento] = useState<CategoriaDescuento>('adelanto');
  const [menuCategoriaAbierto, setMenuCategoriaAbierto] = useState(false);
  const [montoTexto, setMontoTexto] = useState('');
  const [motivoDescuento, setMotivoDescuento] = useState('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const [descuentoDetalle, setDescuentoDetalle] = useState<DescuentoPlanilla | null>(null);
  const [descuentoPorEliminar, setDescuentoPorEliminar] = useState<DescuentoPlanilla | null>(null);

  const conjuntoDiasPeriodo = useMemo(() => new Set(diasCatorcena), [diasCatorcena]);

  const descuentosPeriodo = useMemo(() => {
    return descuentos
      .filter((item) => conjuntoDiasPeriodo.has(item.fecha))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn));
  }, [descuentos, conjuntoDiasPeriodo]);

  const descuentosFiltrados = useMemo(() => {
    const filtro = consultaBusqueda.trim().toLowerCase();
    if (!filtro) return descuentosPeriodo;
    return descuentosPeriodo.filter((item) => {
      const empleado = trabajadores.find((trab) => trab.id === item.idEmpleado);
      const nombre = empleado?.nombre.toLowerCase() || '';
      const categoria = ETIQUETAS_CATEGORIA[item.categoria].toLowerCase();
      return (
        nombre.includes(filtro) ||
        item.motivo.toLowerCase().includes(filtro) ||
        categoria.includes(filtro)
      );
    });
  }, [descuentosPeriodo, consultaBusqueda, trabajadores]);

  const trabajadoresSugeridos = useMemo(() => {
    const filtro = busquedaTrabajador.trim().toLowerCase();
    if (!filtro) return trabajadores;
    return trabajadores.filter(
      (trab) =>
        trab.nombre.toLowerCase().includes(filtro) ||
        trab.puesto.toLowerCase().includes(filtro) ||
        trab.usuario.toLowerCase().includes(filtro)
    );
  }, [trabajadores, busquedaTrabajador]);

  const trabajadoresSeleccionadosObj = useMemo(
    () => trabajadores.filter((trab) => idsSeleccionados.includes(trab.id)),
    [trabajadores, idsSeleccionados]
  );

  const totalDescontadoPeriodo = useMemo(
    () =>
      descuentosPeriodo.reduce(
        (suma, item) => suma + (Number.isFinite(item.monto) && item.monto > 0 ? item.monto : 0),
        0
      ),
    [descuentosPeriodo]
  );

  const abrirModalNuevoDescuento = () => {
    setErrorFormulario(null);
    setBusquedaTrabajador('');
    setIdsSeleccionados([]);
    setFechaDescuento(obtenerFechaHoyIsoLocal());
    setCategoriaDescuento('adelanto');
    setMenuCategoriaAbierto(false);
    setMontoTexto('');
    setMotivoDescuento('');
    setMostrarModalNuevo(true);
  };

  const alternarTrabajadorSeleccionado = (idTrabajador: string) => {
    setErrorFormulario(null);
    setIdsSeleccionados((previos) =>
      previos.includes(idTrabajador)
        ? previos.filter((id) => id !== idTrabajador)
        : [...previos, idTrabajador]
    );
  };

  const alEnviarNuevoDescuento = (evento: React.FormEvent) => {
    evento.preventDefault();

    if (idsSeleccionados.length === 0) {
      setErrorFormulario('Busca y selecciona al menos un trabajador para aplicar el descuento.');
      return;
    }

    const montoNumerico = parseFloat(montoTexto);
    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      setErrorFormulario('Ingresa un monto válido mayor a 0.');
      return;
    }

    if (!motivoDescuento.trim()) {
      setErrorFormulario('Escribe la descripción o motivo del descuento.');
      return;
    }

    const ahoraIso = new Date().toISOString();
    const marcaTiempo = Date.now();
    const fechaAplicacion = fechaDescuento || obtenerFechaHoyIsoLocal();
    const montoRedondeado = Number(montoNumerico.toFixed(2));
    const motivoLimpio = motivoDescuento.trim();

    const nuevosDescuentos: DescuentoPlanilla[] = idsSeleccionados.map((idEmpleado, indice) => ({
      id: `desc-${marcaTiempo}-${indice}-${Math.random().toString(36).slice(2, 6)}`,
      idEmpleado,
      fecha: fechaAplicacion,
      categoria: categoriaDescuento,
      motivo: motivoLimpio,
      monto: montoRedondeado,
      asignadoPor: patronActual.nombre,
      creadoEn: ahoraIso
    }));

    alCrearDescuentos(nuevosDescuentos);
    setMostrarModalNuevo(false);
    setMenuCategoriaAbierto(false);
    setErrorFormulario(null);
  };

  const cantidadObjetivo = idsSeleccionados.length;
  const montoVistaPrevia = parseFloat(montoTexto);

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2 max-w-2xl mx-auto select-none"
    >
      {/* Cabecera resumen de descuentos de la catorcena en tono rojo claro */}
      <div className="shrink-0 tarjeta-industrial border border-red-400/50 rounded-xl px-3 py-2 shadow-sm flex items-center justify-between gap-2 animacion-escalon-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-6 h-6 rounded-lg bg-red-500/25 border border-red-400/55 flex items-center justify-center shrink-0">
              <BadgePercent className="w-3.5 h-3.5 text-red-200" />
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              Descuentos de Catorcena
            </h2>
          </div>
          <p className="text-[11px] text-red-100/90 truncate mt-0.5 tabular-nums">
            {periodo.etiqueta} &middot; Total:{' '}
            <strong className="text-red-200 font-black">
              -{formatearMoneda(totalDescontadoPeriodo, moneda)}
            </strong>
          </p>
        </div>

        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={abrirModalNuevoDescuento}
          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(239,68,68,0.65)] cursor-pointer shrink-0 transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Aplicar Descuento</span>
        </motion.button>
      </div>

      {/* Buscador fijo */}
      <div className="relative shrink-0">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-red-300" />
        <input
          type="text"
          placeholder="Buscar por trabajador, motivo o categoría..."
          value={consultaBusqueda}
          onChange={(evento) => setConsultaBusqueda(evento.target.value)}
          className="w-full h-[36px] bg-white/[0.08] backdrop-blur-md border border-red-400/45 rounded-xl pl-9 pr-3 text-xs text-white placeholder-slate-300 focus:outline-none focus:border-red-300 transition-colors"
        />
      </div>

      {/* Listado con desplazamiento interno */}
      <div className="w-full flex-1 min-h-0 border border-red-400/40 rounded-2xl overflow-hidden shadow-lg flex flex-col tarjeta-industrial">
        {descuentosFiltrados.length > 0 ? (
          <motion.div
            variants={VARIANTE_CONTENEDOR_STAGGER}
            initial="oculto"
            animate="visible"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5"
          >
            {descuentosFiltrados.map((item) => {
              const trabajador = trabajadores.find((trab) => trab.id === item.idEmpleado);
              const [anio, mes, dia] = item.fecha.split('-');
              const fechaLegible = anio && mes && dia ? `${dia}/${mes}/${anio}` : item.fecha;
              const estiloCat = ESTILOS_CATEGORIA_PATRON[item.categoria];

              return (
                <motion.div
                  key={item.id}
                  variants={VARIANTE_ITEM_STAGGER}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => setDescuentoDetalle(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(evento) => {
                    if (evento.key === 'Enter' || evento.key === ' ') {
                      evento.preventDefault();
                      setDescuentoDetalle(item);
                    }
                  }}
                  className={`p-2.5 rounded-xl bg-white/[0.04] hover:bg-red-500/15 border border-white/[0.08] border-l-[3px] ${estiloCat.bordeIzquierdo} hover:border-red-400/50 flex items-center justify-between gap-2.5 text-xs cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {trabajador && (
                      <ImagenAvatar
                        origenUrl={trabajador.fotoPerfil}
                        textoAlternativo={trabajador.nombre}
                        clasesCss="w-8 h-8 rounded-full object-cover border-2 border-red-400/60 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white truncate">
                          {trabajador?.nombre || 'Trabajador eliminado'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${estiloCat.insignia}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${estiloCat.punto}`} />
                          {ETIQUETAS_CATEGORIA[item.categoria]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 truncate mt-0.5">{item.motivo}</p>
                      <p className="text-[10px] text-red-200/75 font-mono mt-0.5 inline-flex items-center gap-1">
                        <Calendar className="w-2.5 h-2.5 text-sky-400" />
                        <span>{fechaLegible}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-black text-red-300 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                      -{formatearMoneda(item.monto, moneda)}
                    </span>
                    <motion.button
                      type="button"
                      {...PROPS_PULSO_TACTIL}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        setDescuentoPorEliminar(item);
                      }}
                      title="Eliminar descuento"
                      aria-label={`Eliminar descuento de ${trabajador?.nombre || 'trabajador'}`}
                      className="w-8 h-8 rounded-lg bg-red-600/20 hover:bg-red-600 border border-red-500/40 text-red-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <EstadoVacioIlustrado
            Icono={BadgePercent}
            acento="red"
            titulo={
              consultaBusqueda.trim()
                ? 'Sin descuentos que coincidan'
                : 'No hay descuentos en esta catorcena'
            }
            descripcion={
              consultaBusqueda.trim()
                ? `No se encontraron resultados para "${consultaBusqueda}".`
                : 'Al asignar un descuento a uno o más trabajadores, aparecerá en su perfil y se restará directo de su pago total.'
            }
            accion={
              consultaBusqueda.trim()
                ? {
                    etiqueta: 'Limpiar búsqueda',
                    alPulsar: () => setConsultaBusqueda('')
                  }
                : {
                    etiqueta: 'Aplicar Descuento',
                    alPulsar: abrirModalNuevoDescuento
                  }
            }
          />
        )}
      </div>

      {/* Modal: Aplicar Nuevo Descuento */}
      <ModalAnimado
        estaAbierto={mostrarModalNuevo}
        alCerrar={() => {
          setMenuCategoriaAbierto(false);
          setMostrarModalNuevo(false);
        }}
        etiquetaAria="Asignar Descuento"
        clasesContenedor="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-slate-900 border border-red-500/50 rounded-2xl p-4 space-y-3 shadow-[0_20px_50px_-15px_rgba(220,38,38,0.35)] text-xs"
      >
        <div
          onClick={() => {
            if (menuCategoriaAbierto) {
              setMenuCategoriaAbierto(false);
            }
          }}
        >
          <div className="flex items-center justify-between border-b border-red-500/25 pb-2.5 mb-3 bg-gradient-to-r from-red-500/15 via-orange-500/10 to-transparent -mx-4 -mt-4 px-4 pt-3.5 rounded-t-2xl">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500/30 to-red-700/25 border border-red-400/60 flex items-center justify-center shadow-sm">
                <BadgePercent className="w-4 h-4 text-red-300" />
              </span>
              <div>
                <h4 className="font-bold text-white text-sm leading-tight">Asignar Descuento</h4>
                <p className="text-[10px] text-red-300/90 font-medium">
                  Deducción directa en planilla actual
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuCategoriaAbierto(false);
                setMostrarModalNuevo(false);
              }}
              aria-label="Cerrar formulario de descuento"
              className="text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg p-1.5 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={alEnviarNuevoDescuento} className="space-y-3">
            <AnimatePresence>
              {errorFormulario && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="p-2 rounded-xl bg-red-500/15 border border-red-400/45 text-red-200 text-xs font-medium"
                >
                  {errorFormulario}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Selección directa mediante buscador y sugerencias */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-red-200 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-400" />
                  ¿A quién aplicar el descuento? *
                </label>
                {idsSeleccionados.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIdsSeleccionados([])}
                    className="text-[10px] text-red-300 hover:text-red-200 font-bold cursor-pointer px-1.5 py-0.5 rounded bg-red-500/15 border border-red-500/35"
                  >
                    Limpiar ({idsSeleccionados.length})
                  </button>
                )}
              </div>

              <div className="space-y-2 bg-gradient-to-b from-red-950/20 to-slate-950 border border-red-500/35 rounded-xl p-2.5">
                {/* Chips de trabajadores seleccionados */}
                <AnimatePresence initial={false}>
                  {trabajadoresSeleccionadosObj.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex flex-wrap gap-1.5 pb-1.5 border-b border-red-500/20 overflow-hidden"
                    >
                      {trabajadoresSeleccionadosObj.map((trab) => (
                        <motion.span
                          layout
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.85 }}
                          transition={RESORTE_INDICADOR}
                          key={trab.id}
                          className="inline-flex items-center gap-1 pl-1 pr-1.5 py-0.5 rounded-lg bg-gradient-to-r from-red-500/25 to-red-700/20 border border-red-400/60 text-red-100 text-[10px] font-bold"
                        >
                          <ImagenAvatar
                            origenUrl={trab.fotoPerfil}
                            textoAlternativo={trab.nombre}
                            clasesCss="w-4 h-4 rounded-full object-cover border border-red-400/60"
                          />
                          <span className="truncate max-w-[120px]">{trab.nombre}</span>
                          <button
                            type="button"
                            onClick={() => alternarTrabajadorSeleccionado(trab.id)}
                            aria-label={`Quitar a ${trab.nombre}`}
                            className="text-red-300 hover:text-white cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </motion.span>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Buscador instantáneo de trabajador */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-red-400" />
                  <input
                    type="text"
                    value={busquedaTrabajador}
                    onChange={(evento) => setBusquedaTrabajador(evento.target.value)}
                    placeholder="Buscar usuario o elegir en sugerencias..."
                    className="w-full h-8 bg-slate-900/95 border border-red-500/35 rounded-lg pl-8 pr-7 text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-red-400 transition-colors"
                  />
                  {busquedaTrabajador && (
                    <button
                      type="button"
                      onClick={() => setBusquedaTrabajador('')}
                      aria-label="Limpiar búsqueda de trabajador"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Lista de sugerencias interactivas */}
                <div>
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-300/90">
                      {busquedaTrabajador.trim()
                        ? `Coincidencias (${trabajadoresSugeridos.length})`
                        : 'Sugerencias de personal'}
                    </span>
                    <span className="text-[10px] text-sky-300/80 font-medium">Toca para elegir</span>
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                    {trabajadoresSugeridos.map((trabajador) => {
                      const marcado = idsSeleccionados.includes(trabajador.id);
                      return (
                        <motion.button
                          key={trabajador.id}
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={() => alternarTrabajadorSeleccionado(trabajador.id)}
                          className={`w-full px-2 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            marcado
                              ? 'bg-gradient-to-r from-red-500/20 to-red-700/15 border-red-400/75 text-white shadow-sm'
                              : 'bg-slate-900/80 border-slate-800 hover:border-red-500/40 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ImagenAvatar
                              origenUrl={trabajador.fotoPerfil}
                              textoAlternativo={trabajador.nombre}
                              clasesCss={`w-6 h-6 rounded-full object-cover border shrink-0 ${
                                marcado ? 'border-red-400' : 'border-sky-500/40'
                              }`}
                            />
                            <div className="min-w-0">
                              <span className="text-[11px] font-bold block truncate leading-tight">
                                {trabajador.nombre}
                              </span>
                              <span
                                className={`text-[9.5px] block truncate leading-tight ${
                                  marcado ? 'text-red-200' : 'text-sky-300/75'
                                }`}
                              >
                                {trabajador.puesto} &bull; @{trabajador.usuario}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              marcado
                                ? 'bg-red-500 border-red-300 text-white font-black'
                                : 'bg-slate-950 border-slate-600 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        </motion.button>
                      );
                    })}

                    {trabajadoresSugeridos.length === 0 && (
                      <p className="text-[11px] text-slate-400 text-center py-3">
                        No se encontraron trabajadores con "{busquedaTrabajador}".
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-red-200 font-bold mb-1">
                  Monto a Descontar ({moneda}) *
                </label>
                <div className="flex items-center h-9 bg-red-950/25 border border-red-500/45 focus-within:border-red-400 rounded-lg overflow-hidden transition-colors">
                  <span className="h-full px-2.5 bg-red-500/20 border-r border-red-500/35 text-red-300 font-black flex items-center justify-center text-xs shrink-0">
                    -{moneda}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="150.00"
                    value={montoTexto}
                    onChange={(evento) => setMontoTexto(limpiarEntradaDecimal(evento.target.value))}
                    className="w-full h-full bg-transparent px-2.5 text-red-200 placeholder-red-400/40 font-black tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              {/* Selector web propio con AnimatePresence y color de categoría */}
              <div className="relative" onClick={(evento) => evento.stopPropagation()}>
                <label className="block text-violet-200 font-bold mb-1">Categoría</label>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={menuCategoriaAbierto}
                  onClick={() => setMenuCategoriaAbierto((previo) => !previo)}
                  className={`w-full h-9 border rounded-lg px-2.5 font-bold flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    ESTILOS_CATEGORIA_PATRON[categoriaDescuento].botonActivo
                  } ${menuCategoriaAbierto ? 'ring-1 ring-red-400/50' : ''}`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${ESTILOS_CATEGORIA_PATRON[categoriaDescuento].punto}`}
                    />
                    <span className="truncate">{ETIQUETAS_CATEGORIA[categoriaDescuento]}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      menuCategoriaAbierto ? 'rotate-180 text-white' : 'opacity-80'
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {menuCategoriaAbierto && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ duration: 0.16, ease: CURVA_EASING_SUAVE }}
                      role="listbox"
                      aria-label="Seleccionar categoría del descuento"
                      className="absolute left-0 right-0 top-full mt-1 z-30 bg-slate-950 border border-red-500/50 rounded-xl shadow-2xl overflow-hidden divide-y divide-slate-800/80"
                    >
                      {OPCIONES_CATEGORIA.map((opcion) => {
                        const activa = categoriaDescuento === opcion.valor;
                        const estiloOpc = ESTILOS_CATEGORIA_PATRON[opcion.valor];
                        return (
                          <button
                            key={opcion.valor}
                            type="button"
                            role="option"
                            aria-selected={activa}
                            onClick={() => {
                              setCategoriaDescuento(opcion.valor);
                              setMenuCategoriaAbierto(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              activa
                                ? `${estiloOpc.botonActivo} font-bold`
                                : 'text-slate-200 hover:bg-slate-900'
                            }`}
                          >
                            <span className="flex items-center gap-2 whitespace-nowrap">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${estiloOpc.punto}`} />
                              <span>{opcion.etiqueta}</span>
                            </span>
                            <span
                              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                activa ? 'border-white/70 bg-white/15' : 'border-slate-600'
                              }`}
                            >
                              {activa && <span className={`w-1.5 h-1.5 rounded-full ${estiloOpc.punto}`} />}
                            </span>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div>
              <label className="block text-sky-200 font-bold mb-1">
                Fecha de Aplicación
              </label>
              <input
                type="date"
                required
                value={fechaDescuento}
                onChange={(evento) => setFechaDescuento(evento.target.value)}
                className="w-full bg-sky-950/20 border border-sky-500/40 rounded-lg px-2.5 py-2 text-sky-100 font-mono focus:outline-none focus:border-sky-400"
              />
              {fechaDescuento && !conjuntoDiasPeriodo.has(fechaDescuento) && (
                <p className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-[10.5px] text-amber-200 leading-snug">
                  Esta fecha pertenece a otra catorcena; el descuento se guardará en ese período y no aparecerá en el listado actual.
                </p>
              )}
            </div>

            <div>
              <label className="block text-red-200 font-bold mb-1">
                Descripción / Motivo del Descuento *
              </label>
              <textarea
                rows={2}
                required
                placeholder="Ej: Adelanto en efectivo solicitado, reposición de material..."
                value={motivoDescuento}
                onChange={(evento) => setMotivoDescuento(evento.target.value)}
                className="w-full bg-red-950/15 border border-red-500/35 rounded-lg px-2.5 py-2 text-white placeholder-slate-400 resize-none focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-red-500/20">
              <span className="px-2 py-1 rounded-lg bg-red-500/15 border border-red-500/35 text-[10px] font-bold text-red-200 leading-tight">
                {cantidadObjetivo > 0 && Number.isFinite(montoVistaPrevia) && montoVistaPrevia > 0
                  ? `-${formatearMoneda(montoVistaPrevia, moneda)} c/u`
                  : 'Se resta del pago total'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  onClick={() => {
                    setMenuCategoriaAbierto(false);
                    setMostrarModalNuevo(false);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                >
                  Cancelar
                </motion.button>
                <motion.button
                  type="submit"
                  {...PROPS_PULSO_TACTIL}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-bold shadow-[0_6px_16px_-4px_rgba(220,38,38,0.6)] cursor-pointer"
                >
                  {cantidadObjetivo > 1
                    ? `Aplicar a ${cantidadObjetivo}`
                    : cantidadObjetivo === 1
                      ? 'Aplicar a 1 Trabajador'
                      : 'Guardar Descuento'}
                </motion.button>
              </div>
            </div>
          </form>
        </div>
      </ModalAnimado>

      {/* Modal detalle completo del descuento (rol Patrón) */}
      <ModalAnimado
        estaAbierto={Boolean(descuentoDetalle)}
        alCerrar={() => setDescuentoDetalle(null)}
        etiquetaAria="Detalle del Descuento"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-red-500/50 rounded-2xl p-4 space-y-3 shadow-2xl text-xs"
      >
        {descuentoDetalle &&
          (() => {
            const trabajador = trabajadores.find(
              (trab) => trab.id === descuentoDetalle.idEmpleado
            );
            const fechaHumana = formatearFechaHumana(descuentoDetalle.fecha);
            const estiloDetalle = ESTILOS_CATEGORIA_PATRON[descuentoDetalle.categoria];
            const fechaCreacion = new Date(descuentoDetalle.creadoEn);
            const horaRegistro = Number.isNaN(fechaCreacion.getTime())
              ? '-'
              : fechaCreacion.toLocaleString('es-GT', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

            return (
              <>
                <div className="flex items-center justify-between border-b border-red-500/25 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-red-500/20 border border-red-400/50 flex items-center justify-center">
                      <BadgePercent className="w-4 h-4 text-red-300" />
                    </span>
                    <h4 className="font-bold text-white text-sm">Detalle del Descuento</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDescuentoDetalle(null)}
                    aria-label="Cerrar detalle de descuento"
                    className="text-slate-400 hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-red-950/45 via-slate-950 to-red-950/35 border border-red-500/40 rounded-xl p-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {trabajador && (
                      <ImagenAvatar
                        origenUrl={trabajador.fotoPerfil}
                        textoAlternativo={trabajador.nombre}
                        clasesCss="w-9 h-9 rounded-full object-cover border-2 border-red-400/60 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {trabajador?.nombre || 'Trabajador eliminado'}
                      </p>
                      <p className="text-[10px] text-red-200/80 truncate">
                        {trabajador?.puesto || 'Personal operativo'}
                      </p>
                    </div>
                  </div>
                  <span className="text-base font-black text-red-300 tabular-nums whitespace-nowrap">
                    -{formatearMoneda(descuentoDetalle.monto, moneda)}
                  </span>
                </div>

                <div className="space-y-2 bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Categoría</span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg font-bold border ${estiloDetalle.insignia}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${estiloDetalle.punto}`} />
                      {ETIQUETAS_CATEGORIA[descuentoDetalle.categoria]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Fecha aplicada</span>
                    <span className="text-sky-200 font-semibold capitalize">
                      {fechaHumana.formatoLargo}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Asignado por</span>
                    <span className="text-emerald-300 font-semibold">
                      {descuentoDetalle.asignadoPor}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Registrado</span>
                    <span className="text-slate-400 font-mono text-[10px]">{horaRegistro}</span>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Motivo / Descripción
                  </span>
                  <p className="text-xs text-white leading-relaxed">{descuentoDetalle.motivo}</p>
                </div>

                <div className="flex justify-between items-center gap-2 pt-1">
                  <motion.button
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => {
                      const objetivo = descuentoDetalle;
                      setDescuentoDetalle(null);
                      setDescuentoPorEliminar(objetivo);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600 border border-red-500/40 text-red-300 hover:text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => setDescuentoDetalle(null)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer"
                  >
                    Cerrar
                  </motion.button>
                </div>
              </>
            );
          })()}
      </ModalAnimado>

      {/* Modal confirmar eliminación de descuento */}
      <ModalAnimado
        estaAbierto={Boolean(descuentoPorEliminar)}
        alCerrar={() => setDescuentoPorEliminar(null)}
        etiquetaAria="Confirmar eliminación de descuento"
        clasesContenedor="w-full max-w-xs bg-slate-900 border border-red-500/55 rounded-2xl p-5 space-y-4 shadow-[0_20px_50px_-15px_rgba(220,38,38,0.4)] overflow-hidden"
      >
        {descuentoPorEliminar && (
          <>
            <div className="flex items-center gap-2.5 border-b border-red-500/25 pb-2.5 bg-gradient-to-r from-red-500/20 to-transparent -mx-5 -mt-5 px-5 pt-4 rounded-t-2xl">
              <span className="w-8 h-8 rounded-xl bg-red-500/25 border border-red-400/60 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-red-200" />
              </span>
              <div>
                <h4 className="text-sm font-black text-white leading-tight">
                  Eliminar Descuento
                </h4>
                <p className="text-[10px] text-red-300/90 font-medium">
                  Se retirará de la planilla
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-xs text-slate-200 leading-relaxed space-y-1">
              <p>
                ¿Deseas eliminar el descuento de{' '}
                <strong className="text-red-300 font-black tabular-nums">
                  {formatearMoneda(descuentoPorEliminar.monto, moneda)}
                </strong>
                ?
              </p>
              <p className="text-[11px] text-red-200/80 truncate">
                {descuentoPorEliminar.motivo}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => setDescuentoPorEliminar(null)}
                className="min-h-[40px] py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </motion.button>
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => {
                  alEliminarDescuento(descuentoPorEliminar);
                  setDescuentoPorEliminar(null);
                }}
                className="min-h-[40px] py-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-bold shadow-[0_6px_16px_-4px_rgba(220,38,38,0.65)] cursor-pointer"
              >
                Eliminar
              </motion.button>
            </div>
          </>
        )}
      </ModalAnimado>
    </div>
  );
};
