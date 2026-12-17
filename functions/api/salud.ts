import {
  obtenerProveedorCorreoActivo,
  tieneSupabaseConfigurado,
  type MapaEntorno
} from '../../backend/config/entorno';
import { verificarConexionSupabase } from '../../backend/servicios/repositorioSupabase';

interface ContextoCloudflare {
  request: Request;
  env: MapaEntorno;
}

export async function onRequestGet(context: ContextoCloudflare): Promise<Response> {
  const estadoCorreo = obtenerProveedorCorreoActivo(context.env);
  const baseDatosConfigurada = tieneSupabaseConfigurado(context.env);
  const baseDatosConectada = baseDatosConfigurada
    ? await verificarConexionSupabase(context.env)
    : false;

  return Response.json({
    ok: true,
    entorno: 'cloudflare-pages',
    baseDatosConfigurada,
    baseDatosConectada,
    correoConfigurado: estadoCorreo.configurado,
    proveedorCorreo: estadoCorreo.proveedor
  });
}
