import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Empleado, RegistroDiario } from '../../tipos';
import { calcularEstadisticasPeriodoTrabajador } from '../../dominio/calculosPlanilla';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalVisorFotoPerfil } from '../compartidos/ModalVisorFotoPerfil';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';
import { ChevronRight, Search, Users } from 'lucide-react';

interface PropiedadesVistaTrabajadores {
  trabajadores: Empleado[];
  registrosDiarios: RegistroDiario[];
  diasCatorcena: string[];
  alSeleccionarTrabajador: (idTrabajador: string) => void;
  varianteTema?: 'plata_marino' | 'ambar';
}

/**
 * Vista Trabajadores (rol Patrón en plata/azul marino y rol Admin en ámbar/naranja).
 * Mantiene el buscador fijo y una única tabla desplazable internamente con animación Stagger y estado vacío ilustrado.
 */
export const VistaTrabajadores: React.FC<PropiedadesVistaTrabajadores> = ({
  trabajadores,
  registrosDiarios,
  diasCatorcena,
  alSeleccionarTrabajador,
  varianteTema = 'plata_marino'
}) => {
  const esPlataMarino = varianteTema === 'plata_marino';
  const [consultaBusqueda, setConsultaBusqueda] = useState('');
  const [fotoPreviaModal, setFotoPreviaModal] = useState<{
    url: string;
    nombre: string;
    puesto: string;
  } | null>(null);

  const trabajadoresFiltrados = useMemo(
    () =>
      trabajadores.filter(
        (trabajador) =>
          trabajador.nombre.toLowerCase().includes(consultaBusqueda.toLowerCase()) ||
          trabajador.puesto.toLowerCase().includes(consultaBusqueda.toLowerCase()) ||
          trabajador.usuario.toLowerCase().includes(consultaBusqueda.toLowerCase())
      ),
    [trabajadores, consultaBusqueda]
  );

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2 max-w-2xl mx-auto select-none"
    >
      {/* Buscador fijo */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: CURVA_EASING_SUAVE }}
        className="relative shrink-0"
      >
        <Search
          className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
            esPlataMarino ? 'text-slate-300' : 'text-amber-400'
          }`}
        />
        <input
          type="text"
          placeholder="Buscar trabajador por nombre o puesto..."
          value={consultaBusqueda}
          onChange={(evento) => setConsultaBusqueda(evento.target.value)}
          className={`w-full h-[38px] bg-white/[0.06] backdrop-blur-md border rounded-xl pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:outline-none transition-colors ${
            esPlataMarino
              ? 'border-slate-300/40 focus:border-slate-200 shadow-[0_0_16px_-6px_rgba(30,58,138,0.65)]'
              : 'border-amber-500/40 focus:border-amber-400 shadow-[0_0_14px_-6px_rgba(245,158,11,0.45)]'
          }`}
        />
      </motion.div>

      {/* Tabla única con desplazamiento interno */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.04, ease: CURVA_EASING_SUAVE }}
        className={`w-full flex-1 min-h-0 tarjeta-industrial border rounded-2xl overflow-hidden flex flex-col ${
          esPlataMarino
            ? 'border-slate-300/35 shadow-[0_12px_32px_-12px_rgba(30,58,138,0.45)]'
            : 'border-amber-500/35 shadow-[0_12px_32px_-12px_rgba(245,158,11,0.28)]'
        }`}
      >
        <div
          className={`shrink-0 text-[10px] font-black uppercase tracking-wider border-b px-2.5 py-2 flex items-center gap-1.5 ${
            esPlataMarino
              ? 'bg-gradient-to-r from-slate-300/20 via-blue-950/55 to-blue-900/45 text-slate-100 border-slate-300/30'
              : 'bg-gradient-to-r from-amber-500/20 via-white/[0.04] to-orange-500/15 text-amber-200 border-amber-500/30'
          }`}
        >
          <div className="flex-1 min-w-0">TRABAJADOR</div>
          <div className="w-[46px] shrink-0 text-center">DÍAS</div>
          <div className="w-[50px] shrink-0 text-center">EXTRA</div>
          <div className="w-[84px] shrink-0 text-right">DETALLE</div>
        </div>

        {trabajadoresFiltrados.length > 0 ? (
          <motion.div
            variants={VARIANTE_CONTENEDOR_STAGGER}
            initial="oculto"
            animate="visible"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.08]"
          >
            {trabajadoresFiltrados.map((trabajador) => {
              const estadisticas = calcularEstadisticasPeriodoTrabajador(
                trabajador,
                diasCatorcena,
                registrosDiarios
              );

              return (
                <motion.div
                  key={trabajador.id}
                  variants={VARIANTE_ITEM_STAGGER}
                  onClick={() => alSeleccionarTrabajador(trabajador.id)}
                  className={`min-h-[52px] px-2.5 py-1.5 flex items-center gap-1.5 bg-transparent cursor-pointer text-xs transition-colors ${
                    esPlataMarino ? 'hover:bg-blue-900/30' : 'hover:bg-amber-500/15'
                  }`}
                >
                  <div className="flex-1 min-w-0 flex items-center gap-2 pr-1">
                    <motion.button
                      type="button"
                      {...PROPS_PULSO_TACTIL}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        setFotoPreviaModal({
                          url: trabajador.fotoPerfil,
                          nombre: trabajador.nombre,
                          puesto: trabajador.puesto
                        });
                      }}
                      aria-label={`Ver foto de ${trabajador.nombre}`}
                      className={`shrink-0 rounded-full focus:outline-none focus:ring-2 cursor-pointer ${
                        esPlataMarino ? 'focus:ring-slate-300' : 'focus:ring-amber-400'
                      }`}
                    >
                      <ImagenAvatar
                        origenUrl={trabajador.fotoPerfil}
                        textoAlternativo={trabajador.nombre}
                        clasesCss={`w-8 h-8 rounded-full object-cover border-2 ${
                          esPlataMarino ? 'border-slate-300/80' : 'border-amber-400/75'
                        }`}
                      />
                    </motion.button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="font-bold text-white text-xs truncate leading-tight">
                          {trabajador.nombre}
                        </p>
                        {trabajador.rol === 'administrador' && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-400/50 text-[9px] font-black uppercase tracking-wide text-blue-300 leading-none">
                            Admin
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[10px] truncate leading-tight mt-0.5 ${
                          esPlataMarino ? 'text-slate-300/85' : 'text-amber-200/75'
                        }`}
                      >
                        {trabajador.puesto}
                      </p>
                    </div>
                  </div>

                  <div className="w-[46px] shrink-0 text-center tabular-nums">
                    <span className="inline-block w-full text-center font-extrabold text-emerald-300 bg-emerald-500/20 px-1 py-0.5 rounded-md border border-emerald-400/60 text-[10px] shadow-[0_0_8px_-3px_rgba(16,185,129,0.7)] whitespace-nowrap">
                      {estadisticas.cantidadDias} d
                    </span>
                  </div>

                  <div className="w-[50px] shrink-0 text-center font-mono tabular-nums">
                    {estadisticas.horasExtra > 0 ? (
                      <span className="inline-block w-full text-center px-1 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/45 font-extrabold text-amber-300 text-[10px] whitespace-nowrap">
                        +{estadisticas.horasExtra}h
                      </span>
                    ) : (
                      <span className="inline-block w-full text-center px-1 py-0.5 rounded-md bg-slate-800/50 border border-slate-700/50 font-semibold text-slate-500 text-[10px] whitespace-nowrap">
                        0h
                      </span>
                    )}
                  </div>

                  <div className="w-[84px] shrink-0 text-right">
                    <motion.button
                      type="button"
                      {...PROPS_PULSO_TACTIL}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        alSeleccionarTrabajador(trabajador.id);
                      }}
                      className={`inline-flex items-center justify-center gap-0.5 px-2 py-1.5 rounded-lg text-slate-950 border font-black text-[10px] cursor-pointer whitespace-nowrap transition-all ${
                        esPlataMarino
                          ? 'bg-gradient-to-r from-slate-200 to-slate-300 hover:from-white hover:to-slate-200 border-slate-100/80 shadow-[0_4px_14px_-3px_rgba(30,64,175,0.65)]'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300/70 shadow-[0_4px_12px_-3px_rgba(245,158,11,0.65)]'
                      }`}
                    >
                      <span>Ver detalles</span>
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <EstadoVacioIlustrado
            Icono={Users}
            acento={esPlataMarino ? 'silver' : 'amber'}
            titulo={consultaBusqueda ? 'Sin coincidencias' : 'Sin colaboradores asignados'}
            descripcion={
              consultaBusqueda
                ? 'No se encontraron trabajadores con ese nombre, usuario o puesto.'
                : 'No hay otros colaboradores registrados en la planilla.'
            }
            accion={
              consultaBusqueda
                ? {
                    etiqueta: 'Limpiar búsqueda',
                    alPulsar: () => setConsultaBusqueda('')
                  }
                : undefined
            }
          />
        )}
      </motion.div>

      <ModalVisorFotoPerfil
        urlFoto={fotoPreviaModal?.url || ''}
        nombre={fotoPreviaModal?.nombre || ''}
        subtitulo={fotoPreviaModal?.puesto || ''}
        acentoColor="indigo"
        alCerrar={() => setFotoPreviaModal(null)}
      />
    </div>
  );
};
