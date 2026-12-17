/**
 * @fileoverview Adaptador de almacenamiento multimedia en navegador (IndexedDB)
 * para persistir fotografías comprimidas de reportes diarios sin saturar localStorage.
 */

const NOMBRE_BASE_DATOS = 'aym_report_media_v1';
const NOMBRE_ALMACEN_FOTOS = 'report_images';

/**
 * Abre de forma segura la conexión con IndexedDB creando el almacén de fotografías si no existe.
 * @returns Promesa resuelta con la instancia activa de IDBDatabase.
 */
function abrirBaseDatosMultimedia(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      rechazar(new Error('IndexedDB no disponible en este navegador'));
      return;
    }

    const solicitud = window.indexedDB.open(NOMBRE_BASE_DATOS, 1);
    solicitud.onupgradeneeded = () => {
      const baseDatos = solicitud.result;
      if (!baseDatos.objectStoreNames.contains(NOMBRE_ALMACEN_FOTOS)) {
        baseDatos.createObjectStore(NOMBRE_ALMACEN_FOTOS);
      }
    };
    solicitud.onsuccess = () => resolver(solicitud.result);
    solicitud.onerror = () =>
      rechazar(solicitud.error || new Error('Error abriendo IndexedDB multimedia'));
  });
}

/**
 * Almacena la fotografía procesada en formato DataURL dentro de IndexedDB.
 * @param idImagen Identificador único de la fotografía.
 * @param cadenaDataUrl Contenido comprimido en DataURL.
 * @returns `true` si se persistió correctamente; `false` como respaldo seguro.
 */
export async function guardarDataUrlImagenReporte(
  idImagen: string,
  cadenaDataUrl: string
): Promise<boolean> {
  try {
    const baseDatos = await abrirBaseDatosMultimedia();
    await new Promise<void>((resolver, rechazar) => {
      const transaccion = baseDatos.transaction(NOMBRE_ALMACEN_FOTOS, 'readwrite');
      transaccion.objectStore(NOMBRE_ALMACEN_FOTOS).put(cadenaDataUrl, idImagen);
      transaccion.oncomplete = () => resolver();
      transaccion.onerror = () => rechazar(transaccion.error);
    });
    baseDatos.close();
    return true;
  } catch {
    return false;
  }
}

/**
 * Recupera la versión de alta resolución de una fotografía desde IndexedDB.
 * @param idImagen Identificador de la fotografía solicitada.
 * @returns DataURL almacenada o `null` si no existe.
 */
export async function obtenerDataUrlImagenReporte(idImagen: string): Promise<string | null> {
  try {
    const baseDatos = await abrirBaseDatosMultimedia();
    const resultado = await new Promise<string | null>((resolver, rechazar) => {
      const transaccion = baseDatos.transaction(NOMBRE_ALMACEN_FOTOS, 'readonly');
      const solicitud = transaccion.objectStore(NOMBRE_ALMACEN_FOTOS).get(idImagen);
      solicitud.onsuccess = () => {
        resolver(typeof solicitud.result === 'string' ? solicitud.result : null);
      };
      solicitud.onerror = () => rechazar(solicitud.error);
    });
    baseDatos.close();
    return resultado;
  } catch {
    return null;
  }
}

/**
 * Elimina de IndexedDB una fotografía removida por el trabajador.
 * @param idImagen Identificador de la fotografía a depurar.
 */
export async function eliminarDataUrlImagenReporte(idImagen: string): Promise<void> {
  try {
    const baseDatos = await abrirBaseDatosMultimedia();
    await new Promise<void>((resolver, rechazar) => {
      const transaccion = baseDatos.transaction(NOMBRE_ALMACEN_FOTOS, 'readwrite');
      transaccion.objectStore(NOMBRE_ALMACEN_FOTOS).delete(idImagen);
      transaccion.oncomplete = () => resolver();
      transaccion.onerror = () => rechazar(transaccion.error);
    });
    baseDatos.close();
  } catch {
    // Manejo silencioso si IndexedDB no está disponible
  }
}
