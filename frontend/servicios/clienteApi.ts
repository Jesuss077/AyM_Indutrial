/**
 * @fileoverview Cliente HTTP centralizado del frontend hacia el backend (`/api/*`).
 * Concentra salud del servidor, autenticación Bearer en memoria, sincronización Supabase
 * y recuperación OTP del rol Jefe.
 */

import type {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario
} from '../tipos';

export interface RespuestaEstadoSalud {
  ok: boolean;
  entorno: string;
  baseDatosConfigurada?: boolean;
  baseDatosConectada: boolean;
  correoConfigurado: boolean;
  proveedorCorreo: 'smtp' | 'resend' | null;
}

export interface RespuestaLoginNube {
  ok: boolean;
  modoLocal?: boolean;
  token?: string;
  empleado?: Empleado;
  mensaje?: string;
}

export interface CargaSincronizacionNube {
  ok: boolean;
  plantas?: PlantaTrabajo[];
  empleados?: Empleado[];
  registrosDiarios?: RegistroDiario[];
  descuentos?: DescuentoPlanilla[];
  mensajes?: ComunicadoAviso[];
  fechasFeriadoAutorizadas?: string[];
  pagosEfectivo?: Record<string, string[]>;
  registrosAuditoria?: RegistroAuditoria[];
  mensaje?: string;
}

export interface RespuestaEstadoCorreoJefe {
  ok: boolean;
  configurado: boolean;
  proveedor: 'smtp' | 'resend' | null;
}

export interface RespuestaEnvioCodigoJefe {
  ok: boolean;
  tokenVerificacion?: string;
  mensaje?: string;
  requiereConfiguracionCorreo?: boolean;
}

export interface RespuestaVerificacionCodigoJefe {
  ok: boolean;
  verificado?: boolean;
  mensaje?: string;
}

let tokenSesionEnMemoria = '';

export function establecerTokenSesionEnMemoria(token: string): void {
  tokenSesionEnMemoria = token;
}

export function obtenerTokenSesionEnMemoria(): string {
  return tokenSesionEnMemoria;
}

export async function cargarBlobUrlFotoPrivada(rutaApi: string): Promise<string | null> {
  if (!tokenSesionEnMemoria || !rutaApi.startsWith('/api/datos/fotos/')) {
    return null;
  }
  try {
    const respuesta = await fetch(rutaApi, {
      headers: { Authorization: `Bearer ${tokenSesionEnMemoria}` }
    });
    if (!respuesta.ok) return null;
    const blob = await respuesta.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function leerJsonSeguro<T>(respuesta: Response): Promise<T | null> {
  const esJson = respuesta.headers.get('content-type')?.includes('application/json');
  if (!esJson) return null;
  try {
    return (await respuesta.json()) as T;
  } catch {
    return null;
  }
}

export async function consultarSaludServidor(): Promise<RespuestaEstadoSalud | null> {
  try {
    const respuesta = await fetch('/api/salud');
    if (!respuesta.ok) return null;
    return await leerJsonSeguro<RespuestaEstadoSalud>(respuesta);
  } catch {
    return null;
  }
}

export async function iniciarSesionNube(
  usuario: string,
  contrasena: string
): Promise<RespuestaLoginNube> {
  try {
    const respuesta = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, contrasena })
    });
    const datos = await leerJsonSeguro<RespuestaLoginNube>(respuesta);
    return datos ?? { ok: false, modoLocal: true };
  } catch {
    return { ok: false, modoLocal: true };
  }
}

export async function sincronizarTodoNube(
  tokenSesion: string
): Promise<CargaSincronizacionNube | null> {
  if (!tokenSesion) return null;
  try {
    const respuesta = await fetch('/api/datos/sincronizar', {
      headers: { Authorization: `Bearer ${tokenSesion}` }
    });
    if (!respuesta.ok) return null;
    return await leerJsonSeguro<CargaSincronizacionNube>(respuesta);
  } catch {
    return null;
  }
}

async function enviarMutacionNube(
  ruta: string,
  tokenSesion: string,
  cuerpo: unknown
): Promise<boolean> {
  if (!tokenSesion) return false;
  try {
    const respuesta = await fetch(ruta, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSesion}`
      },
      body: JSON.stringify(cuerpo)
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}

export function guardarRegistroNube(tokenSesion: string, registro: RegistroDiario): Promise<boolean> {
  return enviarMutacionNube('/api/datos/registros', tokenSesion, registro);
}

export function guardarEmpleadoNube(tokenSesion: string, empleado: Empleado): Promise<boolean> {
  return enviarMutacionNube('/api/datos/empleados', tokenSesion, empleado);
}

export function guardarDescuentoNube(
  tokenSesion: string,
  descuento: DescuentoPlanilla
): Promise<boolean> {
  return enviarMutacionNube('/api/datos/descuentos', tokenSesion, descuento);
}

export function guardarMensajeNube(
  tokenSesion: string,
  mensaje: ComunicadoAviso
): Promise<boolean> {
  return enviarMutacionNube('/api/datos/mensajes', tokenSesion, mensaje);
}

export function guardarPlantaNube(tokenSesion: string, planta: PlantaTrabajo): Promise<boolean> {
  return enviarMutacionNube('/api/datos/plantas', tokenSesion, planta);
}

export function guardarAuditoriaNube(
  tokenSesion: string,
  auditoria: RegistroAuditoria
): Promise<boolean> {
  return enviarMutacionNube('/api/datos/auditoria', tokenSesion, auditoria);
}

export async function subirFotoNube(
  tokenSesion: string,
  carga: {
    idRegistro: string;
    idEmpleado: string;
    fecha: string;
    idImagen: string;
    dataUrl: string;
    urlMiniatura: string;
    nombreArchivo: string;
    ancho: number;
    alto: number;
  }
): Promise<{ ok: boolean; urlPrivada?: string }> {
  if (!tokenSesion) return { ok: false };
  try {
    const respuesta = await fetch('/api/datos/fotos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSesion}`
      },
      body: JSON.stringify(carga)
    });
    const datos = await leerJsonSeguro<{ ok?: boolean; urlPrivada?: string }>(respuesta);
    return { ok: Boolean(respuesta.ok && datos?.ok), urlPrivada: datos?.urlPrivada };
  } catch {
    return { ok: false };
  }
}

export async function ejecutarLimpiezaFotosNube(
  tokenSesion: string,
  diasRetencion = 35
): Promise<{ ok: boolean; eliminadas: number }> {
  if (!tokenSesion) return { ok: false, eliminadas: 0 };
  try {
    const respuesta = await fetch('/api/datos/limpiar-fotos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSesion}`
      },
      body: JSON.stringify({ diasRetencion })
    });
    const datos = await leerJsonSeguro<{ ok?: boolean; eliminadas?: number }>(respuesta);
    return { ok: Boolean(respuesta.ok && datos?.ok), eliminadas: Number(datos?.eliminadas ?? 0) };
  } catch {
    return { ok: false, eliminadas: 0 };
  }
}

export async function consultarEstadoCorreoJefe(): Promise<RespuestaEstadoCorreoJefe | null> {
  try {
    const respuesta = await fetch('/api/jefe/estado-correo');
    if (!respuesta.ok) return null;
    return await leerJsonSeguro<RespuestaEstadoCorreoJefe>(respuesta);
  } catch {
    return null;
  }
}

export async function solicitarCodigoCorreoJefe(
  correo: string,
  nombreJefe: string
): Promise<{ statusOk: boolean; esJson: boolean; datos: RespuestaEnvioCodigoJefe }> {
  const respuesta = await fetch('/api/jefe/enviar-codigo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo, nombreJefe })
  });
  const datos = await leerJsonSeguro<RespuestaEnvioCodigoJefe>(respuesta);
  return {
    statusOk: respuesta.ok,
    esJson: datos !== null,
    datos: datos ?? { ok: false }
  };
}

export async function verificarCodigoCorreoJefe(
  correo: string,
  codigo: string,
  tokenVerificacion: string
): Promise<{ statusOk: boolean; datos: RespuestaVerificacionCodigoJefe }> {
  const respuesta = await fetch('/api/jefe/verificar-codigo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo, codigo, tokenVerificacion })
  });
  const datos = await leerJsonSeguro<RespuestaVerificacionCodigoJefe>(respuesta);
  return {
    statusOk: respuesta.ok,
    datos: datos ?? { ok: false }
  };
}
