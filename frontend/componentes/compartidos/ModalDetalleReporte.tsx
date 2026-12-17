import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ImagenReporteDiario, RegistroDiario } from '../../tipos';
import { obtenerDataUrlImagenReporte } from '../../servicios/almacenamientoMultimedia';
import { cargarBlobUrlFotoPrivada } from '../../servicios/clienteApi';
import { formatearFechaHumana } from '../../dominio/fechasCatorcena';
import {
  calcularDesgloseTurno,
  formatearHora12h,
  obtenerDiasPagadosRegistro,
  SegmentoCalculoTurno
} from '../../dominio/motorReglasTurnos';
import { MAXIMO_IMAGENES_REPORTE_DIARIO } from '../../dominio/procesamientoImagenes';
import { obtenerFeriadoGuatemala } from '../../dominio/feriadosGuatemala';
import {
  CURVA_EASING_SUAVE,
  RESORTE_MODAL,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER,
  VARIANTE_OVERLAY_MODAL
} from '../../dominio/configuracionMotion';
import { ModalAnimado } from './ModalAnimado';
import {
  Calendar,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  FileText,
  ImageIcon,
  Layers,
  MapPin,
  Sparkles,
  Sun,
  X,
  ZoomIn
} from 'lucide-react';

interface PropiedadesModalDetalleReporte {
  /** Nombre del colaborador dueño de la jornada */
  nombreTrabajador: string;
  /** Fecha del registro inspeccionado (YYYY-MM-DD) */
  fechaIso: string;
  /** Registro diario correspondiente */
  registro: RegistroDiario | undefined;
  /** Índice inicial para abrir el visor ampliado directamente */
  indiceImagenInicial?: number | null;
  /** Cierra el modal de detalle */
  alCerrar: () => void;
  /** Permite abrir el editor administrativo de jornada (solo rol Patrón) */
  alEditarDia?: () => void;
}

/**
 * Modal compartido para inspeccionar el reporte diario completo centrado en el viewport:
 * botones/tarjetas coloridas de Entrada y Salida, Días y Horas Extra, desglose de reglas
 * separado por líneas, descripción y galería con gesto Swipe y Dolly & Zoom.
 */
export const ModalDetalleReporte: React.FC<PropiedadesModalDetalleReporte> = ({
  nombreTrabajador,
  fechaIso,
  registro,
  indiceImagenInicial = null,
  alCerrar,
  alEditarDia
}) => {
  const imagenes: ImagenReporteDiario[] = registro?.imagenes || [];
  const [indiceVisorAmpliado, setIndiceVisorAmpliado] = useState<number | null>(indiceImagenInicial);
  const [urlAltaResolucion, setUrlAltaResolucion] = useState<string | null>(null);
  const [direccionFoto, setDireccionFoto] = useState<1 | -1>(1);
  const [zoomAmpliado, setZoomAmpliado] = useState(false);

  useEffect(() => {
    setIndiceVisorAmpliado(indiceImagenInicial);
    setZoomAmpliado(false);
  }, [indiceImagenInicial, fechaIso]);

  useEffect(() => {
    let componenteActivo = true;
    let blobUrlCreada: string | null = null;
    setZoomAmpliado(false);
    if (indiceVisorAmpliado === null || !imagenes[indiceVisorAmpliado]) {
      setUrlAltaResolucion(null);
      return;
    }

    const imagenObjetivo = imagenes[indiceVisorAmpliado];
    const esRutaPrivadaApi = Boolean(
      imagenObjetivo.urlRespaldo?.startsWith('/api/datos/fotos/')
    );
    setUrlAltaResolucion(
      esRutaPrivadaApi
        ? imagenObjetivo.urlMiniatura
        : imagenObjetivo.urlRespaldo || imagenObjetivo.urlMiniatura
    );

    if (esRutaPrivadaApi && imagenObjetivo.urlRespaldo) {
      void cargarBlobUrlFotoPrivada(imagenObjetivo.urlRespaldo).then((blobUrl) => {
        if (!blobUrl) return;
        if (!componenteActivo) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        blobUrlCreada = blobUrl;
        setUrlAltaResolucion(blobUrl);
      });
    }

    obtenerDataUrlImagenReporte(imagenObjetivo.id).then((urlGuardada) => {
      if (componenteActivo && urlGuardada) {
        setUrlAltaResolucion(urlGuardada);
      }
    });

    return () => {
      componenteActivo = false;
      if (blobUrlCreada) {
        URL.revokeObjectURL(blobUrlCreada);
      }
    };
  }, [indiceVisorAmpliado, imagenes]);

  const fechaHumana = formatearFechaHumana(fechaIso);
  const esLaborado = registro?.estado === 'laborado';
  const diasPagados = registro ? obtenerDiasPagadosRegistro(registro) : 0;
  const horasExtra = esLaborado ? registro?.horasExtra || 0 : 0;
  const descripcion = registro?.observaciones?.trim() || '';
  const tieneHorarioExplicito =
    esLaborado &&
    typeof registro?.horaEntrada === 'number' &&
    typeof registro?.horaSalida === 'number';
  const feriadoCalendario = obtenerFeriadoGuatemala(fechaIso);
  const esFeriadoRegistro = Boolean(registro?.esFeriado);
  const nombreFeriadoVisible =
    registro?.nombreFeriado || feriadoCalendario?.nombre || 'Feriado Nacional';

  const insigniaEstado = !registro
    ? { etiqueta: 'Sin registro', clasesCss: 'bg-slate-800 text-slate-300 border-slate-700' }
    : registro.estado === 'laborado'
      ? {
          etiqueta: 'Laboró',
          clasesCss: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60'
        }
      : registro.estado === 'descanso'
        ? {
            etiqueta: 'Descanso',
            clasesCss: 'bg-red-500/20 text-red-300 border-red-400/65'
          }
        : registro.estado === 'permiso'
          ? { etiqueta: 'Permiso', clasesCss: 'bg-amber-500/20 text-amber-300 border-amber-400/60' }
          : { etiqueta: 'Ausente', clasesCss: 'bg-red-500/20 text-red-300 border-red-400/60' };

  const segmentosReglas = useMemo<SegmentoCalculoTurno[]>(() => {
    if (!esLaborado) return [];
    if (tieneHorarioExplicito) {
      const resultado = calcularDesgloseTurno(
        fechaIso,
        registro!.horaEntrada as number,
        registro!.desplazamientoDiaSalida ?? 0,
        registro!.horaSalida as number,
        { esFeriado: registro?.esFeriado }
      );
      if (resultado.esRangoValido && resultado.segmentos.length > 0) {
        return resultado.segmentos;
      }
    }
    if (registro?.resumenTurno) {
      return registro.resumenTurno
        .split(/\n| · /)
        .map((parte) => parte.trim())
        .filter(Boolean)
        .map((parte) => ({
          etiqueta: parte,
          dias: 0,
          horasExtra: 0
        }));
    }
    return [];
  }, [esLaborado, tieneHorarioExplicito, fechaIso, registro]);

  const irAFotoAnterior = () => {
    if (indiceVisorAmpliado === null || imagenes.length === 0) return;
    setDireccionFoto(-1);
    setIndiceVisorAmpliado((indiceVisorAmpliado - 1 + imagenes.length) % imagenes.length);
  };

  const irAFotoSiguiente = () => {
    if (indiceVisorAmpliado === null || imagenes.length === 0) return;
    setDireccionFoto(1);
    setIndiceVisorAmpliado((indiceVisorAmpliado + 1) % imagenes.length);
  };

  return (
    <>
      <ModalAnimado
        estaAbierto={true}
        alCerrar={alCerrar}
        etiquetaAria={`Reporte diario de ${nombreTrabajador}`}
        clasesOverlay="bg-black/85 backdrop-blur-sm"
        clasesContenedor="w-full max-w-lg"
      >
        <div className="bg-slate-900 border border-sky-500/50 rounded-2xl w-full max-h-[88dvh] flex flex-col shadow-[0_20px_55px_-12px_rgba(56,189,248,0.38)] overflow-hidden text-xs superficie-cristal">
          {/* Cabecera iluminada */}
          <div className="shrink-0 px-4 py-3 border-b border-sky-500/30 flex items-start justify-between gap-2 bg-gradient-to-r from-sky-500/20 via-indigo-500/10 to-slate-950/85">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/30 to-cyan-500/20 border border-sky-400/60 flex items-center justify-center text-sky-200 shrink-0 mt-0.5 shadow-sm">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-sky-300">
                    {fechaHumana.formatoLargo}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${insigniaEstado.clasesCss}`}
                  >
                    {insigniaEstado.etiqueta}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                  {nombreTrabajador}
                </h3>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={alCerrar}
              aria-label="Cerrar detalle del reporte"
              className="p-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-slate-700/60 text-slate-300 hover:text-white cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>

          {/* Contenido desplazable con Stagger sutil */}
          <motion.div
            variants={VARIANTE_CONTENEDOR_STAGGER}
            initial="oculto"
            animate="visible"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3.5"
          >
            {/* Bloque colorido: Entrada y Salida + Días + Hora Extra */}
            <motion.div variants={VARIANTE_ITEM_STAGGER} className="space-y-2">
              <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-600/25 via-sky-500/20 to-cyan-500/20 border border-sky-400/65 flex items-center justify-between gap-2 shadow-[0_0_18px_-6px_rgba(56,189,248,0.5)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/30 border border-sky-400/60 flex items-center justify-center text-sky-200 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-200 block leading-none">
                      Entrada y Salida
                    </span>
                    <span className="text-xs sm:text-sm font-black text-white tabular-nums block mt-1">
                      {tieneHorarioExplicito ? (
                        <>
                          {formatearHora12h(registro!.horaEntrada!)} &rarr;{' '}
                          {formatearHora12h(registro!.horaSalida!)}
                          {(registro!.desplazamientoDiaSalida ?? 0) > 0 && (
                            <span className="ml-1.5 text-[10px] font-bold text-cyan-300">
                              (+{registro!.desplazamientoDiaSalida} día)
                            </span>
                          )}
                        </>
                      ) : esLaborado ? (
                        'Horario estándar registrado'
                      ) : (
                        'Sin horario laboral'
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {registro?.planta && (
                <div className="px-3 py-2.5 rounded-xl bg-gradient-to-r from-teal-950/60 via-slate-900 to-emerald-950/35 border border-teal-500/45 flex items-center justify-between gap-2 shadow-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/50 flex items-center justify-center text-teal-300 shrink-0">
                      <MapPin className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-teal-300 block leading-none">
                        Lugar del Trabajo
                      </span>
                      <span className="text-xs sm:text-sm font-black text-white truncate block mt-0.5 leading-tight">
                        {registro.planta}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    diasPagados > 0
                      ? 'bg-gradient-to-br from-emerald-600/30 to-teal-700/20 border-emerald-400/65 shadow-[0_0_16px_-6px_rgba(16,185,129,0.55)]'
                      : 'bg-emerald-950/15 border-emerald-500/25'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Sun
                      className={`w-4 h-4 shrink-0 ${
                        diasPagados > 0 ? 'text-emerald-300' : 'text-emerald-500/50'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-bold uppercase ${
                        diasPagados > 0 ? 'text-emerald-200' : 'text-emerald-300/60'
                      }`}
                    >
                      Jornada
                    </span>
                  </div>
                  <span
                    className={`text-sm sm:text-base font-black tabular-nums whitespace-nowrap ${
                      diasPagados > 0 ? 'text-white' : 'text-emerald-300/50'
                    }`}
                  >
                    {diasPagados > 0
                      ? `${diasPagados} ${diasPagados === 1 ? 'día' : 'días'}`
                      : '0 días'}
                  </span>
                </div>

                <div
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    horasExtra > 0
                      ? 'bg-gradient-to-br from-amber-500/30 to-orange-600/20 border-amber-400/70 shadow-[0_0_16px_-6px_rgba(245,158,11,0.55)]'
                      : 'bg-amber-950/15 border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles
                      className={`w-4 h-4 shrink-0 ${
                        horasExtra > 0 ? 'text-amber-300' : 'text-amber-400/60'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-bold uppercase ${
                        horasExtra > 0 ? 'text-amber-200' : 'text-amber-300/70'
                      }`}
                    >
                      Extra
                    </span>
                  </div>
                  <span
                    className={`text-sm sm:text-base font-black tabular-nums whitespace-nowrap ${
                      horasExtra > 0 ? 'text-amber-200' : 'text-amber-300/60'
                    }`}
                  >
                    {horasExtra > 0 ? `${horasExtra}h extra` : '0h extra'}
                  </span>
                </div>
              </div>
            </motion.div>

            {esFeriadoRegistro && (
              <motion.div
                variants={VARIANTE_ITEM_STAGGER}
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-violet-950/65 to-indigo-950/45 border border-violet-400/60 flex items-center gap-2 text-[11px] text-violet-200 shadow-sm"
              >
                <CalendarHeart className="w-4 h-4 text-violet-300 shrink-0" />
                <span className="font-semibold truncate">{nombreFeriadoVisible}</span>
              </motion.div>
            )}

            {/* Distribución del turno separada por línea */}
            {segmentosReglas.length > 0 && (
              <motion.div
                variants={VARIANTE_ITEM_STAGGER}
                className="rounded-xl bg-sky-950/20 border border-sky-500/40 overflow-hidden"
              >
                <div className="px-3 py-2 bg-gradient-to-r from-sky-500/20 to-cyan-500/10 border-b border-sky-500/30 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-200">
                    Distribución del Turno
                  </span>
                </div>
                <div className="divide-y divide-sky-500/20">
                  {segmentosReglas.map((segmento, indice) => {
                    const aportaDias = segmento.dias > 0;
                    const aportaExtra = segmento.horasExtra > 0;

                    return (
                      <div
                        key={`${segmento.etiqueta}-${indice}`}
                        className="px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              aportaDias
                                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.85)]'
                                : aportaExtra
                                  ? 'bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.85)]'
                                  : 'bg-sky-400'
                            }`}
                          />
                          <span className="text-[11px] sm:text-xs font-medium text-slate-100 leading-snug">
                            {segmento.etiqueta}
                          </span>
                        </div>

                        {aportaDias && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-[10px] font-extrabold tabular-nums whitespace-nowrap shrink-0">
                            {segmento.dias === 1
                              ? 'Día normal'
                              : segmento.dias === 0.5
                                ? 'Medio día'
                                : `+${segmento.dias} días`}
                          </span>
                        )}
                        {!aportaDias && aportaExtra && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/60 text-amber-200 text-[10px] font-extrabold tabular-nums whitespace-nowrap shrink-0">
                            +{segmento.horasExtra}h extra
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Descripción del trabajo realizado */}
            <motion.div variants={VARIANTE_ITEM_STAGGER} className="space-y-1.5">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center shrink-0">
                  <FileText className="w-3 h-3 text-emerald-300" />
                </span>
                <span>Descripción del Trabajo Realizado</span>
              </h4>
              <div className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/35 text-xs leading-relaxed">
                {descripcion ? (
                  <p className="text-slate-100 whitespace-pre-wrap break-words">{descripcion}</p>
                ) : (
                  <p className="text-emerald-200/55 italic">
                    No se registró descripción escrita para esta jornada.
                  </p>
                )}
              </div>
            </motion.div>

            {/* Fotografías del reporte diario */}
            <motion.div variants={VARIANTE_ITEM_STAGGER} className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-sky-200 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-sky-500/20 border border-sky-400/45 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-3 h-3 text-sky-300" />
                  </span>
                  <span>Evidencia Fotográfica</span>
                </h4>
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/50 text-[10px] font-mono font-bold text-sky-200 tabular-nums">
                  {imagenes.length} / {MAXIMO_IMAGENES_REPORTE_DIARIO} fotos
                </span>
              </div>

              {imagenes.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {imagenes.map((imagen, indice) => (
                    <motion.button
                      key={imagen.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: Math.min(indice, 8) * 0.03, duration: 0.22 }}
                      onClick={() => setIndiceVisorAmpliado(indice)}
                      className="group relative aspect-square rounded-xl overflow-hidden bg-slate-950 border border-sky-500/45 hover:border-sky-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-400"
                      title={`Ampliar foto ${indice + 1}`}
                    >
                      <img
                        src={imagen.urlMiniatura || imagen.urlRespaldo}
                        alt={`Evidencia ${indice + 1} de ${nombreTrabajador}`}
                        className="w-full h-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-105"
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[9px] font-bold">
                        {indice + 1}
                      </span>
                      <span className="absolute bottom-1 right-1 p-1 rounded-md bg-black/75 text-sky-300 opacity-90">
                        <ZoomIn className="w-3 h-3" />
                      </span>
                    </motion.button>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-sky-950/15 border border-dashed border-sky-500/35 text-center text-sky-200/55 text-xs">
                  El trabajador no adjuntó fotografías en este día.
                </div>
              )}
            </motion.div>
          </motion.div>

          {/* Pie del modal */}
          <div className="shrink-0 px-4 py-3 border-t border-sky-500/25 bg-slate-950/80 flex items-center justify-between gap-2">
            {alEditarDia ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={alEditarDia}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black inline-flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.65)] cursor-pointer transition-all"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Ajustar Horas / Nota</span>
              </motion.button>
            ) : (
              <span className="text-[11px] text-sky-200/80 font-medium">
                {registro?.rolRegistrador === 'patron'
                  ? 'Editado por administración'
                  : 'Reportado por el trabajador'}
              </span>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={alCerrar}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/70 text-white font-bold cursor-pointer transition-colors"
            >
              Cerrar
            </motion.button>
          </div>
        </div>
      </ModalAnimado>

      {/* Visor ampliado a pantalla completa con Swipe lateral + Dolly & Zoom */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {indiceVisorAmpliado !== null && imagenes[indiceVisorAmpliado] && (
              <motion.div
                key="visor-galeria-overlay"
                variants={VARIANTE_OVERLAY_MODAL}
                initial="oculto"
                animate="visible"
                exit="salida"
                className="fixed inset-0 z-[70] bg-black/95 flex flex-col items-center justify-between p-3 sm:p-6 select-none"
                onClick={() => setIndiceVisorAmpliado(null)}
              >
                <div
                  className="w-full max-w-3xl flex items-center justify-between text-white text-xs"
                  onClick={(evento) => evento.stopPropagation()}
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">
                      Foto {indiceVisorAmpliado + 1} de {imagenes.length} &bull;{' '}
                      {fechaHumana.formatoLargo}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {imagenes[indiceVisorAmpliado].nombreArchivo}
                      {imagenes.length > 1 ? ' · Desliza para cambiar' : ''}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setIndiceVisorAmpliado(null)}
                    aria-label="Cerrar visor de foto"
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </motion.button>
                </div>

                <div
                  className="relative flex-1 w-full max-w-3xl flex items-center justify-center my-3 min-h-0 overflow-hidden"
                  onClick={(evento) => evento.stopPropagation()}
                >
                  {imagenes.length > 1 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={irAFotoAnterior}
                      aria-label="Foto anterior"
                      className="absolute left-1 sm:left-3 z-20 p-2.5 rounded-full bg-black/75 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </motion.button>
                  )}

                  <AnimatePresence mode="wait" custom={direccionFoto}>
                    <motion.img
                      key={imagenes[indiceVisorAmpliado].id}
                      src={urlAltaResolucion || imagenes[indiceVisorAmpliado].urlMiniatura}
                      alt={`Foto ampliada ${indiceVisorAmpliado + 1}`}
                      initial={{ opacity: 0, x: direccionFoto * 45, scale: 0.92 }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        scale: zoomAmpliado ? 1.28 : 1
                      }}
                      exit={{ opacity: 0, x: direccionFoto * -45, scale: 0.94 }}
                      transition={{ duration: 0.25, ease: CURVA_EASING_SUAVE }}
                      drag={imagenes.length > 1 && !zoomAmpliado ? 'x' : false}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.28}
                      onDragEnd={(_e, info) => {
                        if (info.offset.x < -55) {
                          irAFotoSiguiente();
                        } else if (info.offset.x > 55) {
                          irAFotoAnterior();
                        }
                      }}
                      onDoubleClick={() => setZoomAmpliado((prev) => !prev)}
                      onClick={() => setZoomAmpliado((prev) => !prev)}
                      className="max-h-full max-w-full object-contain rounded-xl border border-slate-800 shadow-2xl cursor-zoom-in touch-pan-y"
                    />
                  </AnimatePresence>

                  {imagenes.length > 1 && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={irAFotoSiguiente}
                      aria-label="Foto siguiente"
                      className="absolute right-1 sm:right-3 z-20 p-2.5 rounded-full bg-black/75 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </motion.button>
                  )}
                </div>

                {descripcion && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={RESORTE_MODAL}
                    className="w-full max-w-3xl p-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-xs text-slate-200 max-h-24 overflow-y-auto"
                    onClick={(evento) => evento.stopPropagation()}
                  >
                    {horasExtra > 0 && (
                      <span className="font-bold text-amber-300 mr-1.5">
                        +{horasExtra}h extra &bull;
                      </span>
                    )}
                    {descripcion}
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
