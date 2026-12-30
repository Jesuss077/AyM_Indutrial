import React, { useState } from 'react';
import { motion } from 'motion/react';
import { PlantaTrabajo } from '../../tipos';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { PROPS_PULSO_TACTIL } from '../../dominio/configuracionMotion';
import {
  Check,
  Factory,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X
} from 'lucide-react';

interface PropiedadesModalGestionPlantas {
  /** Controla la visibilidad de la ventana modal */
  estaAbierto: boolean;
  /** Lista actual de plantas configuradas */
  plantas: PlantaTrabajo[];
  /** Cierra la ventana modal */
  alCerrar: () => void;
  /** Crea una nueva planta con el nombre indicado */
  alAgregarPlanta: (nombre: string) => void;
  /** Renombra una planta existente */
  alRenombrarPlanta: (idPlanta: string, nuevoNombre: string) => void;
  /** Elimina una planta del catálogo */
  alEliminarPlanta: (idPlanta: string) => void;
}

/**
 * Ventana modal para gestionar las plantas / lugares de trabajo disponibles
 * para que los trabajadores seleccionen su ubicación al registrar el día.
 */
export const ModalGestionPlantas: React.FC<PropiedadesModalGestionPlantas> = ({
  estaAbierto,
  plantas,
  alCerrar,
  alAgregarPlanta,
  alRenombrarPlanta,
  alEliminarPlanta
}) => {
  const [nombreNuevaPlanta, setNombreNuevaPlanta] = useState('');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [idEnEdicion, setIdEnEdicion] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [idConfirmarEliminar, setIdConfirmarEliminar] = useState<string | null>(null);

  const manejarCerrar = () => {
    setNombreNuevaPlanta('');
    setErrorFormulario(null);
    setIdEnEdicion(null);
    setTextoEdicion('');
    setIdConfirmarEliminar(null);
    alCerrar();
  };

  const manejarAgregar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const limpio = nombreNuevaPlanta.trim();
    if (!limpio) {
      setErrorFormulario('Escribe el nombre de la nueva planta.');
      return;
    }
    const yaExiste = plantas.some(
      (planta) => planta.nombre.trim().toLowerCase() === limpio.toLowerCase()
    );
    if (yaExiste) {
      setErrorFormulario(`La planta "${limpio}" ya existe en la lista.`);
      return;
    }

    alAgregarPlanta(limpio);
    setNombreNuevaPlanta('');
    setErrorFormulario(null);
  };

  const iniciarEdicion = (planta: PlantaTrabajo) => {
    setIdConfirmarEliminar(null);
    setErrorFormulario(null);
    setIdEnEdicion(planta.id);
    setTextoEdicion(planta.nombre);
  };

  const guardarEdicion = (idPlanta: string) => {
    const limpio = textoEdicion.trim();
    if (!limpio) {
      setErrorFormulario('El nombre de la planta no puede quedar vacío.');
      return;
    }
    const duplicada = plantas.some(
      (planta) =>
        planta.id !== idPlanta &&
        planta.nombre.trim().toLowerCase() === limpio.toLowerCase()
    );
    if (duplicada) {
      setErrorFormulario(`Ya existe otra planta con el nombre "${limpio}".`);
      return;
    }

    alRenombrarPlanta(idPlanta, limpio);
    setIdEnEdicion(null);
    setTextoEdicion('');
    setErrorFormulario(null);
  };

  return (
    <ModalAnimado
      estaAbierto={estaAbierto}
      alCerrar={manejarCerrar}
      etiquetaAria="Gestionar plantas de trabajo"
      clasesContenedor="w-full max-w-md max-h-[88dvh] bg-slate-900 border border-teal-400/55 rounded-2xl shadow-[0_20px_55px_-12px_rgba(20,184,166,0.42)] flex flex-col overflow-hidden"
    >
      {/* Cabecera */}
      <div className="shrink-0 px-4 py-3 border-b border-teal-500/35 flex items-center justify-between gap-2 bg-gradient-to-r from-teal-900/60 via-emerald-950/40 to-slate-950">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 border border-teal-300/75 flex items-center justify-center text-white shrink-0 shadow-[0_4px_12px_-3px_rgba(20,184,166,0.7)]">
            <Factory className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-black text-white leading-tight truncate">
            Plantas / Lugares de Trabajo
          </h3>
        </div>

        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={manejarCerrar}
          aria-label="Cerrar gestión de plantas"
          className="text-slate-200 hover:text-white p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 cursor-pointer transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </motion.button>
      </div>

      {/* Formulario rápido para agregar nueva planta */}
      <form
        onSubmit={manejarAgregar}
        className="shrink-0 p-3.5 border-b border-slate-800 bg-slate-950/75 space-y-2"
      >
        <label
          htmlFor="input-nueva-planta"
          className="block text-[11px] font-bold uppercase tracking-wider text-teal-300"
        >
          Agregar Nueva Planta
        </label>
        <div className="flex items-center gap-2">
          <input
            id="input-nueva-planta"
            type="text"
            value={nombreNuevaPlanta}
            onChange={(evento) => {
              setNombreNuevaPlanta(evento.target.value);
              setErrorFormulario(null);
            }}
            placeholder="Nombre de la planta"
            maxLength={50}
            className="flex-1 min-w-0 bg-slate-900 border border-teal-500/50 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-teal-400"
          />
          <motion.button
            type="submit"
            {...PROPS_PULSO_TACTIL}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] border border-emerald-300/70 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] cursor-pointer transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar</span>
          </motion.button>
        </div>

        {errorFormulario && (
          <p className="text-[11px] font-semibold text-red-400">{errorFormulario}</p>
        )}
      </form>

      {/* Lista de plantas actuales con edición de nombre y eliminación */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-0.5">
          <span>Plantas actuales</span>
          <span className="text-teal-300 tabular-nums">
            {plantas.length} {plantas.length === 1 ? 'planta' : 'plantas'}
          </span>
        </div>

        {plantas.length > 0 ? (
          <div className="space-y-1.5">
            {plantas.map((planta) => {
              const estaEditando = idEnEdicion === planta.id;
              const confirmandoEliminar = idConfirmarEliminar === planta.id;

              return (
                <div
                  key={planta.id}
                  className="px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-teal-500/40 flex items-center justify-between gap-2 transition-colors"
                >
                  {estaEditando ? (
                    <div className="flex-1 min-w-0 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={textoEdicion}
                        autoFocus
                        maxLength={50}
                        onChange={(evento) => {
                          setTextoEdicion(evento.target.value);
                          setErrorFormulario(null);
                        }}
                        onKeyDown={(evento) => {
                          if (evento.key === 'Enter') {
                            evento.preventDefault();
                            guardarEdicion(planta.id);
                          } else if (evento.key === 'Escape') {
                            setIdEnEdicion(null);
                            setErrorFormulario(null);
                          }
                        }}
                        className="flex-1 min-w-0 bg-slate-900 border border-teal-400 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => guardarEdicion(planta.id)}
                        title="Guardar nombre"
                        aria-label={`Guardar nombre para ${planta.nombre}`}
                        className="p-2 rounded-lg bg-gradient-to-br from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white border border-emerald-300/70 shadow-[0_4px_12px_-3px_rgba(16,185,129,0.5)] cursor-pointer transition-all"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIdEnEdicion(null);
                          setErrorFormulario(null);
                        }}
                        title="Cancelar edición"
                        aria-label="Cancelar edición"
                        className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 border border-slate-500/70 text-white cursor-pointer transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : confirmandoEliminar ? (
                    <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-red-300 truncate">
                        ¿Eliminar "{planta.nombre}"?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            alEliminarPlanta(planta.id);
                            setIdConfirmarEliminar(null);
                            setErrorFormulario(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 border border-red-300/75 text-white text-[11px] font-bold shadow-[0_4px_12px_-3px_rgba(220,38,38,0.75)] cursor-pointer transition-all"
                        >
                          Sí, eliminar
                        </button>
                        <button
                          type="button"
                          onClick={() => setIdConfirmarEliminar(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 border border-slate-500/60 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 border border-teal-300/75 flex items-center justify-center text-white shrink-0 shadow-[0_3px_10px_-3px_rgba(20,184,166,0.7)]">
                          <MapPin className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold text-white truncate">
                          {planta.nombre}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => iniciarEdicion(planta)}
                          title="Cambiar nombre"
                          aria-label={`Cambiar nombre de ${planta.nombre}`}
                          className="p-2 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 border border-sky-300/75 text-white shadow-[0_4px_12px_-3px_rgba(14,165,233,0.7)] cursor-pointer transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIdEnEdicion(null);
                            setIdConfirmarEliminar(planta.id);
                          }}
                          title="Eliminar planta"
                          aria-label={`Eliminar ${planta.nombre}`}
                          className="p-2 rounded-lg bg-gradient-to-br from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 border border-red-300/75 text-white shadow-[0_4px_12px_-3px_rgba(220,38,38,0.75)] cursor-pointer transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-6 px-4 text-center rounded-xl bg-slate-950/75 border border-dashed border-slate-700 text-xs text-slate-400">
            No hay plantas registradas.
          </div>
        )}
      </div>

      {/* Pie */}
      <div className="shrink-0 px-4 py-2.5 border-t border-slate-800 bg-slate-950/90 flex items-center justify-end">
        <button
          type="button"
          onClick={manejarCerrar}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 border border-slate-500/70 text-xs font-bold text-white cursor-pointer transition-all shadow-sm"
        >
          Listo
        </button>
      </div>
    </ModalAnimado>
  );
};
