import React, { useEffect, useState } from 'react';

/** Propiedades del componente ImagenAvatar */
interface PropiedadesImagenAvatar {
  /** Ruta o URL de la fotografía a mostrar */
  origenUrl: string;
  /** Texto alternativo y fuente para iniciales de respaldo */
  textoAlternativo: string;
  /** Clases CSS de tamaño y presentación */
  clasesCss?: string;
  /** Manejador opcional de pulsación sobre la imagen */
  alPulsar?: () => void;
  /** Texto informativo al posicionar el cursor */
  titulo?: string;
}

/**
 * Componente de avatar resiliente que muestra automáticamente las iniciales del colaborador
 * cuando la imagen externa falla al cargar (cumplimiento de fiabilidad e integridad visual).
 * @param propiedades Configuración visual e interactiva del avatar.
 */
export const ImagenAvatar: React.FC<PropiedadesImagenAvatar> = ({
  origenUrl,
  textoAlternativo,
  clasesCss = 'w-8 h-8 rounded-full object-cover',
  alPulsar,
  titulo
}) => {
  const [tieneErrorCarga, setTieneErrorCarga] = useState(false);

  useEffect(() => {
    setTieneErrorCarga(false);
  }, [origenUrl]);

  const iniciales =
    textoAlternativo
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('') || 'AM';

  if (tieneErrorCarga || !origenUrl) {
    return (
      <div
        onClick={alPulsar}
        title={titulo}
        aria-label={textoAlternativo}
        className={`${clasesCss} flex items-center justify-center bg-slate-800 text-slate-200 font-bold text-xs border border-slate-700 shrink-0 select-none`}
      >
        {iniciales}
      </div>
    );
  }

  return (
    <img
      src={origenUrl}
      alt={textoAlternativo}
      title={titulo}
      onClick={alPulsar}
      onError={() => setTieneErrorCarga(true)}
      className={clasesCss}
    />
  );
};
