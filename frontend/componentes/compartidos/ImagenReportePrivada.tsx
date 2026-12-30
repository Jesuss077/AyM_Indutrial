import React, { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import type { ImagenReporteDiario } from '../../tipos';
import { cargarBlobUrlFotoPrivada } from '../../servicios/clienteApi';
import { obtenerDataUrlImagenReporte } from '../../servicios/almacenamientoMultimedia';

interface PropiedadesImagenReportePrivada {
  imagen: ImagenReporteDiario;
  alt: string;
  className?: string;
}

/**
 * Muestra una fotografía de reporte diario en cualquier dispositivo:
 * usa la miniatura local si existe y, cuando falta o falla, la descarga
 * de forma autenticada desde `/api/datos/fotos/:id` usando el token Bearer en memoria.
 */
export const ImagenReportePrivada: React.FC<PropiedadesImagenReportePrivada> = ({
  imagen,
  alt,
  className = 'w-full h-full object-cover'
}) => {
  const miniaturaValida =
    imagen.urlMiniatura && imagen.urlMiniatura.startsWith('data:image/')
      ? imagen.urlMiniatura
      : imagen.urlMiniatura && !imagen.urlMiniatura.startsWith('/api/datos/fotos/')
        ? imagen.urlMiniatura
        : '';

  const [srcActual, setSrcActual] = useState<string>(miniaturaValida);
  const [falloCarga, setFalloCarga] = useState(false);

  useEffect(() => {
    let activo = true;
    setFalloCarga(false);

    if (miniaturaValida) {
      setSrcActual(miniaturaValida);
      return () => {
        activo = false;
      };
    }

    setSrcActual('');
    void (async () => {
      const local = await obtenerDataUrlImagenReporte(imagen.id);
      if (activo && local) {
        setSrcActual(local);
        return;
      }
      if (imagen.urlRespaldo?.startsWith('/api/datos/fotos/')) {
        const blobUrl = await cargarBlobUrlFotoPrivada(imagen.urlRespaldo);
        if (activo && blobUrl) {
          setSrcActual(blobUrl);
          return;
        }
      } else if (imagen.urlRespaldo && activo) {
        setSrcActual(imagen.urlRespaldo);
        return;
      }
      if (activo) setFalloCarga(true);
    })();

    return () => {
      activo = false;
    };
  }, [imagen.id, imagen.urlRespaldo, miniaturaValida]);

  const alFallarImagen = () => {
    if (imagen.urlRespaldo?.startsWith('/api/datos/fotos/') && !srcActual.startsWith('blob:')) {
      void cargarBlobUrlFotoPrivada(imagen.urlRespaldo).then((blobUrl) => {
        if (blobUrl) {
          setSrcActual(blobUrl);
        } else {
          setFalloCarga(true);
        }
      });
      return;
    }
    setFalloCarga(true);
  };

  if (!srcActual || falloCarga) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
        <ImageIcon className="w-5 h-5" />
      </div>
    );
  }

  return <img src={srcActual} alt={alt} className={className} onError={alFallarImagen} />;
};
