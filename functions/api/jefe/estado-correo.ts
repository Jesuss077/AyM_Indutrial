import {
  obtenerProveedorCorreoActivo,
  type MapaEntorno
} from '../../../backend/config/entorno';

interface ContextoCloudflare {
  request: Request;
  env: MapaEntorno;
}

export function onRequestGet(context: ContextoCloudflare): Response {
  const estado = obtenerProveedorCorreoActivo(context.env);
  return Response.json({
    ok: true,
    configurado: estado.configurado,
    proveedor: estado.proveedor
  });
}
