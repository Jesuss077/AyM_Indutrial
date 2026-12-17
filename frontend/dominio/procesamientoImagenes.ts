import { ImagenReporteDiario } from '../tipos';
import { guardarDataUrlImagenReporte } from '../servicios/almacenamientoMultimedia';

/**
 * @fileoverview Decodificación multi-etapa compatible con cámara móvil, capturas de pantalla,
 * imágenes descargadas y archivos de WhatsApp/galería, con redimensionamiento,
 * eliminación de metadatos EXIF/GPS y compresión WebP/JPEG para reportes diarios.
 */

/** Límite máximo estricto de fotografías permitidas por registro diario */
export const MAXIMO_IMAGENES_REPORTE_DIARIO = 5;

/** Tamaño máximo permitido del archivo original antes de comprimir (50 MB) */
export const MAXIMO_BYTES_IMAGEN_CRUDA = 50 * 1024 * 1024;

interface FuenteImagenDecodificada {
  fuente: CanvasImageSource;
  ancho: number;
  alto: number;
  liberar?: () => void;
}

/**
 * Detecta el tipo MIME real a partir de los primeros bytes del archivo (magic bytes),
 * permitiendo corregir archivos enviados o renombrados (por ejemplo, WebP o PNG guardados como .jpg).
 */
function detectarMimeRealImagen(bytes: Uint8Array, archivo: File): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const marca = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (marca === 'avif' || marca === 'avis') return 'image/avif';
    return 'image/heic';
  }

  if (archivo.type && archivo.type.startsWith('image/')) {
    return archivo.type;
  }

  const nombre = (archivo.name || '').toLowerCase();
  if (/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(nombre)) {
    return 'image/jpeg';
  }

  return null;
}

/**
 * Lee los bytes de un File/Blob intentando múltiples APIs del navegador, ya que en algunos
 * dispositivos móviles `archivo.arrayBuffer()` falla con URIs `content://` (WhatsApp, capturas, descargas)
 * mientras `FileReader` o `fetch(ObjectURL)` sí logran leerlo.
 */
async function leerArrayBufferResiliente(blob: Blob): Promise<ArrayBuffer | null> {
  if (typeof blob.arrayBuffer === 'function') {
    try {
      const bufer = await blob.arrayBuffer();
      if (bufer.byteLength > 0) return bufer;
    } catch {
      // Continuar con FileReader
    }
  }

  try {
    const bufer = await new Promise<ArrayBuffer>((resolver, rechazar) => {
      const lector = new FileReader();
      lector.onload = () => {
        if (lector.result instanceof ArrayBuffer) {
          resolver(lector.result);
        } else {
          rechazar(new Error('Resultado no es ArrayBuffer'));
        }
      };
      lector.onerror = () => rechazar(lector.error || new Error('Error FileReader'));
      lector.readAsArrayBuffer(blob);
    });
    if (bufer.byteLength > 0) return bufer;
  } catch {
    // Continuar con fetch(ObjectURL)
  }

  let urlTemp: string | null = null;
  try {
    urlTemp = URL.createObjectURL(blob);
    const respuesta = await fetch(urlTemp);
    const bufer = await respuesta.arrayBuffer();
    if (bufer.byteLength > 0) return bufer;
  } catch {
    // Todos los métodos de lectura binaria fallaron
  } finally {
    if (urlTemp) {
      URL.revokeObjectURL(urlTemp);
    }
  }

  return null;
}

/**
 * Decodifica un Blob/File en HTMLImageElement mediante ObjectURL sin requerir lectura previa en JS.
 */
function cargarImagenDesdeObjectUrl(
  blob: Blob,
  nombreArchivo: string
): Promise<FuenteImagenDecodificada> {
  return new Promise((resolver, rechazar) => {
    const urlObjeto = URL.createObjectURL(blob);
    const imagen = new Image();
    imagen.onload = () => {
      URL.revokeObjectURL(urlObjeto);
      const ancho = imagen.naturalWidth || imagen.width;
      const alto = imagen.naturalHeight || imagen.height;
      if (ancho <= 0 || alto <= 0) {
        rechazar(new Error(`Dimensiones inválidas en "${nombreArchivo}".`));
        return;
      }
      resolver({ fuente: imagen, ancho, alto });
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(urlObjeto);
      rechazar(new Error(`No se pudo decodificar la imagen "${nombreArchivo}".`));
    };
    imagen.src = urlObjeto;
  });
}

/**
 * Respaldo de decodificación mediante FileReader DataURL para WebViews/navegadores móviles
 * (WhatsApp, capturas, descargas) donde Blob ObjectURL o arrayBuffer fallen.
 */
function cargarImagenDesdeDataUrl(
  blob: Blob,
  nombreArchivo: string
): Promise<FuenteImagenDecodificada> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => {
      const resultado = lector.result;
      if (typeof resultado !== 'string' || resultado.length < 16) {
        rechazar(new Error(`No se pudo leer la imagen "${nombreArchivo}".`));
        return;
      }
      const imagen = new Image();
      imagen.onload = () => {
        const ancho = imagen.naturalWidth || imagen.width;
        const alto = imagen.naturalHeight || imagen.height;
        if (ancho <= 0 || alto <= 0) {
          rechazar(new Error(`Dimensiones inválidas en "${nombreArchivo}".`));
          return;
        }
        resolver({ fuente: imagen, ancho, alto });
      };
      imagen.onerror = () =>
        rechazar(new Error(`No se pudo decodificar la imagen "${nombreArchivo}".`));
      imagen.src = resultado;
    };
    lector.onerror = () =>
      rechazar(new Error(`No se pudo leer el archivo "${nombreArchivo}".`));
    lector.readAsDataURL(blob);
  });
}

/**
 * Decodificación directa mediante createImageBitmap cuando está disponible en el navegador.
 */
async function cargarImagenDesdeBitmap(
  blob: Blob,
  nombreArchivo: string
): Promise<FuenteImagenDecodificada> {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('createImageBitmap no disponible');
  }
  const bitmap = await createImageBitmap(blob);
  if (bitmap.width <= 0 || bitmap.height <= 0) {
    bitmap.close();
    throw new Error(`Dimensiones inválidas en "${nombreArchivo}".`);
  }
  return {
    fuente: bitmap,
    ancho: bitmap.width,
    alto: bitmap.height,
    liberar: () => bitmap.close()
  };
}

/**
 * Intenta decodificar el Blob probando todas las rutas compatibles con navegadores móviles.
 */
async function intentarDecodificarBlob(
  blob: Blob,
  nombreArchivo: string
): Promise<FuenteImagenDecodificada> {
  try {
    return await cargarImagenDesdeObjectUrl(blob, nombreArchivo);
  } catch {
    // Siguiente estrategia
  }

  try {
    return await cargarImagenDesdeDataUrl(blob, nombreArchivo);
  } catch {
    // Siguiente estrategia
  }

  return await cargarImagenDesdeBitmap(blob, nombreArchivo);
}

/**
 * Redimensiona y re-codifica una fuente gráfica (ImageBitmap o HTMLImageElement)
 * eliminando cualquier metadato EXIF/GPS del archivo origen.
 */
function renderizarDataUrlRedimensionada(
  fuente: CanvasImageSource,
  anchoOrigen: number,
  altoOrigen: number,
  dimensionMaxima: number,
  calidad: number
): { dataUrl: string; ancho: number; alto: number; tipoMime: string } {
  const anchoSeguro = Math.max(1, anchoOrigen || 1);
  const altoSeguro = Math.max(1, altoOrigen || 1);
  const escala = Math.min(1, dimensionMaxima / Math.max(anchoSeguro, altoSeguro));

  const anchoDestino = Math.max(1, Math.round(anchoSeguro * escala));
  const altoDestino = Math.max(1, Math.round(altoSeguro * escala));

  const lienzo = document.createElement('canvas');
  lienzo.width = anchoDestino;
  lienzo.height = altoDestino;

  const contexto = lienzo.getContext('2d');
  if (!contexto) {
    throw new Error('No se pudo inicializar el procesador de imágenes.');
  }

  contexto.drawImage(fuente, 0, 0, anchoDestino, altoDestino);

  let tipoMime = 'image/webp';
  let dataUrl = lienzo.toDataURL('image/webp', calidad);
  if (!dataUrl.startsWith('data:image/webp') || dataUrl.length < 32) {
    tipoMime = 'image/jpeg';
    dataUrl = lienzo.toDataURL('image/jpeg', calidad);
  }
  if (!dataUrl.startsWith('data:image/') || dataUrl.length < 32) {
    throw new Error('No se pudo comprimir la fotografía en este navegador.');
  }

  return { dataUrl, ancho: anchoDestino, alto: altoDestino, tipoMime };
}

/**
 * Estima el tamaño aproximado en bytes a partir de una cadena DataURL Base64.
 */
function estimarBytesDataUrl(cadenaDataUrl: string): number {
  const indiceComa = cadenaDataUrl.indexOf(',');
  if (indiceComa === -1) return cadenaDataUrl.length;
  const base64 = cadenaDataUrl.slice(indiceComa + 1);
  return Math.round((base64.length * 3) / 4);
}

/**
 * Valida, decodifica (cámara, capturas de pantalla, descargas o imágenes de WhatsApp),
 * redimensiona, depura metadatos EXIF/GPS y genera miniatura + imagen WebP/JPEG optimizada.
 * @param archivo Archivo de imagen seleccionado por el trabajador.
 * @returns Promesa resuelta con el objeto ImagenReporteDiario listo para persistencia.
 */
export async function procesarArchivoImagenReporte(archivo: File): Promise<ImagenReporteDiario> {
  const nombreSeguro = archivo.name || 'evidencia.jpg';

  if (archivo.size > MAXIMO_BYTES_IMAGEN_CRUDA) {
    throw new Error(`"${nombreSeguro}" supera el tamaño máximo permitido de 50 MB.`);
  }

  let fuenteDecodificada: FuenteImagenDecodificada | null = null;
  let mimeDetectado: string | null = null;

  // 1) Decodificación directa sobre el File original (evita errores de arrayBuffer en móviles/content://)
  try {
    fuenteDecodificada = await intentarDecodificarBlob(archivo, nombreSeguro);
  } catch {
    // 2) Respaldo leyendo bytes y corrigiendo MIME real (ej. WebP/PNG guardado como .jpg o sin extensión)
    const buferCompleto = await leerArrayBufferResiliente(archivo);
    if (buferCompleto && buferCompleto.byteLength > 0) {
      const cabecera = new Uint8Array(buferCompleto, 0, Math.min(16, buferCompleto.byteLength));
      mimeDetectado = detectarMimeRealImagen(cabecera, archivo);
      const tipoParaBlob = mimeDetectado || 'image/jpeg';
      const blobCorregido = new Blob([buferCompleto], { type: tipoParaBlob });
      try {
        fuenteDecodificada = await intentarDecodificarBlob(blobCorregido, nombreSeguro);
      } catch {
        fuenteDecodificada = null;
      }
    }
  }

  if (!fuenteDecodificada) {
    if (mimeDetectado === 'image/heic') {
      throw new Error(
        `La foto "${nombreSeguro}" está en formato HEIC (iPhone), que este navegador no puede abrir directamente. Toma una captura de pantalla de esa foto o súbela en JPG/PNG.`
      );
    }
    throw new Error(
      `No se pudo procesar "${nombreSeguro}". Asegúrate de seleccionar una imagen válida (JPG, PNG, WebP o captura de pantalla).`
    );
  }

  let completa: { dataUrl: string; ancho: number; alto: number; tipoMime: string };
  let miniatura: { dataUrl: string; ancho: number; alto: number; tipoMime: string };

  try {
    completa = renderizarDataUrlRedimensionada(
      fuenteDecodificada.fuente,
      fuenteDecodificada.ancho,
      fuenteDecodificada.alto,
      1280,
      0.78
    );
    miniatura = renderizarDataUrlRedimensionada(
      fuenteDecodificada.fuente,
      fuenteDecodificada.ancho,
      fuenteDecodificada.alto,
      240,
      0.65
    );
  } finally {
    fuenteDecodificada.liberar?.();
  }

  const idImagen = `repimg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const guardadoEnIndexedDb = await guardarDataUrlImagenReporte(idImagen, completa.dataUrl);

  return {
    id: idImagen,
    nombreArchivo: nombreSeguro,
    tipoMime: completa.tipoMime,
    ancho: completa.ancho,
    alto: completa.alto,
    tamanoBytes: estimarBytesDataUrl(completa.dataUrl),
    urlMiniatura: miniatura.dataUrl,
    urlRespaldo: guardadoEnIndexedDb ? undefined : completa.dataUrl,
    fechaCargaIso: new Date().toISOString()
  };
}

/**
 * Decodifica y optimiza una fotografía de perfil a formato ligero compatible con almacenamiento local,
 * aceptando capturas, descargas, cámara y fotos guardadas de WhatsApp.
 */
export async function procesarFotoPerfilResiliente(archivo: File): Promise<string> {
  const nombreSeguro = archivo.name || 'perfil.jpg';

  if (archivo.size > MAXIMO_BYTES_IMAGEN_CRUDA) {
    throw new Error(`"${nombreSeguro}" supera el tamaño máximo permitido de 50 MB.`);
  }

  let fuenteDecodificada: FuenteImagenDecodificada | null = null;
  let mimeDetectado: string | null = null;

  try {
    fuenteDecodificada = await intentarDecodificarBlob(archivo, nombreSeguro);
  } catch {
    const buferCompleto = await leerArrayBufferResiliente(archivo);
    if (buferCompleto && buferCompleto.byteLength > 0) {
      const cabecera = new Uint8Array(buferCompleto, 0, Math.min(16, buferCompleto.byteLength));
      mimeDetectado = detectarMimeRealImagen(cabecera, archivo);
      const tipoParaBlob = mimeDetectado || 'image/jpeg';
      const blobCorregido = new Blob([buferCompleto], { type: tipoParaBlob });
      try {
        fuenteDecodificada = await intentarDecodificarBlob(blobCorregido, nombreSeguro);
      } catch {
        fuenteDecodificada = null;
      }
    }
  }

  if (!fuenteDecodificada) {
    if (mimeDetectado === 'image/heic') {
      throw new Error(
        `La foto "${nombreSeguro}" está en formato HEIC (iPhone). Toma una captura de pantalla o usa JPG/PNG.`
      );
    }
    throw new Error(`No se pudo cargar la foto "${nombreSeguro}". Prueba con JPG, PNG o captura.`);
  }

  try {
    const optimizada = renderizarDataUrlRedimensionada(
      fuenteDecodificada.fuente,
      fuenteDecodificada.ancho,
      fuenteDecodificada.alto,
      400,
      0.82
    );
    return optimizada.dataUrl;
  } finally {
    fuenteDecodificada.liberar?.();
  }
}
