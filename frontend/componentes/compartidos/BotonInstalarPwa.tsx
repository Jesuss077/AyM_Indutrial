import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { motion } from 'motion/react';
import { usarInstalacionPwa } from '../../hooks/usarInstalacionPwa';
import { ModalAnimado } from './ModalAnimado';
import { PROPS_PULSO_TACTIL } from '../../dominio/configuracionMotion';

interface PropiedadesBotonInstalarPwa {
  variante?: 'encabezado' | 'login' | 'modal';
}

/**
 * Botón nativo de instalación PWA:
 * - Se oculta automáticamente cuando la aplicación ya corre instalada (`standalone`).
 * - En Android / Escritorio abre el diálogo nativo de instalación.
 * - En iOS Safari muestra una guía visual breve (Compartir -> Agregar a inicio).
 */
export const BotonInstalarPwa: React.FC<PropiedadesBotonInstalarPwa> = ({
  variante = 'encabezado',
}) => {
  const { esInstalable, estaInstalada, esIOS, instalarApp } = usarInstalacionPwa();
  const [mostrarGuiaInstalacion, setMostrarGuiaInstalacion] = useState(false);

  if (estaInstalada) {
    return null;
  }

  if (!esInstalable && !esIOS && variante !== 'modal') {
    return null;
  }

  const manejarClic = () => {
    if (esInstalable) {
      void instalarApp();
      return;
    }
    setMostrarGuiaInstalacion(true);
  };

  const renderizarBoton = () => {
    if (variante === 'encabezado') {
      return (
        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={manejarClic}
          aria-label={esInstalable ? 'Instalar aplicación' : 'Cómo instalar en iPhone'}
          className="h-9 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Instalar</span>
        </motion.button>
      );
    }

    if (variante === 'login') {
      return (
        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={manejarClic}
          className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800/90 border border-sky-400/40 text-sky-200 hover:text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
        >
          {esInstalable ? (
            <Download className="w-4 h-4 text-sky-300 shrink-0" />
          ) : (
            <Smartphone className="w-4 h-4 text-sky-300 shrink-0" />
          )}
          <span>
            {esInstalable
              ? 'Instalar aplicación en este teléfono'
              : 'Instalar en pantalla de inicio (iPhone)'}
          </span>
        </motion.button>
      );
    }

    return (
      <motion.button
        type="button"
        {...PROPS_PULSO_TACTIL}
        onClick={manejarClic}
        className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 hover:text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        {esInstalable ? (
          <Download className="w-4 h-4 text-sky-300 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 text-sky-300 shrink-0" />
        )}
        <span>
          {esInstalable
            ? 'Instalar App en este dispositivo'
            : esIOS
              ? 'Instalar en iPhone / iPad'
              : 'Cómo instalar sin barra del navegador'}
        </span>
      </motion.button>
    );
  };

  return (
    <>
      {renderizarBoton()}

      <ModalAnimado
        estaAbierto={mostrarGuiaInstalacion}
        alCerrar={() => setMostrarGuiaInstalacion(false)}
        etiquetaAria="Instrucciones para instalar la aplicación"
        clasesContenedor="w-full max-w-sm"
        claseZIndex="z-[80]"
      >
        <div className="bg-slate-900 border border-sky-400/45 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3.5 text-slate-200">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-300 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  {esIOS ? 'Instalar en iPhone / iPad' : 'Instalar en tu Teléfono'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Abre a pantalla completa sin barras del navegador
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMostrarGuiaInstalacion(false)}
              aria-label="Cerrar instrucciones"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {esIOS ? (
            <ol className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <Share className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  1. En <strong>Safari</strong> o <strong>Chrome</strong> de iPhone, toca el botón{' '}
                  <strong>Compartir</strong> (o el menú <strong>•••</strong> abajo a la derecha).
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  2. Elige <strong>Agregar a inicio</strong> (o{' '}
                  <em>Añadir a pantalla de inicio</em>) y confirma con{' '}
                  <strong>Agregar</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <Smartphone className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  1. Abre el menú de <strong>Chrome (⋮)</strong> arriba a la derecha.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <Download className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  2. Selecciona <strong>Instalar aplicación</strong> o{' '}
                  <strong>Agregar a la pantalla principal</strong>.
                </span>
              </li>
            </ol>
          )}

          <button
            type="button"
            onClick={() => setMostrarGuiaInstalacion(false)}
            className="w-full min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Entendido
          </button>
        </div>
      </ModalAnimado>
    </>
  );
};
