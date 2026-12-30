/**
 * @fileoverview Conector server-side hacia Supabase PostgreSQL + Storage (Plan 1 GB).
 * Solo se ejecuta desde el backend usando SUPABASE_SERVICE_ROLE_KEY (nunca en navegador).
 * Compatible con Node.js/Express y Cloudflare Pages Functions (usa fetch estándar).
 */

import {
  leerEntornoServidor,
  tieneSupabaseConfigurado,
  type MapaEntorno
} from '../config/entorno.ts';

export const BUCKET_EVIDENCIAS_REPORTES = 'evidencias-reportes';
export const MAXIMO_FOTOS_POR_REPORTE = 5;
export const DIAS_RETENCION_FOTOS_DEFECTO = 35;

interface FilaLimpiezaFoto {
  id_imagen: string;
  ruta_storage: string;
}

export function crearEncabezadosSupabase(env: MapaEntorno = process.env): Record<string, string> | null {
  const cfg = leerEntornoServidor(env);
  if (!cfg.supabaseUrl || !cfg.supabaseServiceRoleKey) {
    return null;
  }
  return {
    apikey: cfg.supabaseServiceRoleKey,
    Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`,
    'Content-Type': 'application/json'
  };
}

export async function verificarConexionSupabase(env: MapaEntorno = process.env): Promise<boolean> {
  if (!tieneSupabaseConfigurado(env)) return false;
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return false;

  try {
    const respuesta = await fetch(`${cfg.supabaseUrl}/rest/v1/plantas_trabajo?select=id&limit=1`, {
      method: 'GET',
      headers: encabezados
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}

export async function ejecutarLimpiezaFotosAntiguas(
  env: MapaEntorno = process.env,
  diasRetencion = DIAS_RETENCION_FOTOS_DEFECTO
): Promise<{ ok: boolean; eliminadas: number; mensaje?: string }> {
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return {
      ok: false,
      eliminadas: 0,
      mensaje: 'Supabase aún no está configurado en variables de entorno.'
    };
  }

  const diasSeguros = Math.max(7, Math.floor(diasRetencion));

  const resRpc = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/limpiar_fotos_antiguas`, {
    method: 'POST',
    headers: encabezados,
    body: JSON.stringify({ dias_retencion: diasSeguros })
  });

  if (!resRpc.ok) {
    return {
      ok: false,
      eliminadas: 0,
      mensaje: 'No se pudo ejecutar limpiar_fotos_antiguas en PostgreSQL.'
    };
  }

  const filas = (await resRpc.json().catch(() => [])) as FilaLimpiezaFoto[];
  const rutas = Array.isArray(filas)
    ? filas.map((f) => f.ruta_storage).filter((r) => typeof r === 'string' && r.length > 0)
    : [];

  if (rutas.length > 0) {
    await fetch(`${cfg.supabaseUrl}/storage/v1/object/${BUCKET_EVIDENCIAS_REPORTES}`, {
      method: 'DELETE',
      headers: encabezados,
      body: JSON.stringify({ prefixes: rutas })
    });
  }

  return { ok: true, eliminadas: rutas.length };
}
