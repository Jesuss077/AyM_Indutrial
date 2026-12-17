import type { MapaEntorno } from '../../../backend/config/entorno';
import { procesarLoginNube } from '../../../backend/servicios/datosNube';

interface ContextoCloudflare {
  request: Request;
  env: MapaEntorno;
}

export async function onRequestPost(context: ContextoCloudflare): Promise<Response> {
  let cuerpo: Record<string, unknown> = {};
  try {
    const parsed = (await context.request.json()) as unknown;
    if (parsed && typeof parsed === 'object') {
      cuerpo = parsed as Record<string, unknown>;
    }
  } catch {
    cuerpo = {};
  }

  const resultado = await procesarLoginNube(cuerpo, context.env);
  return Response.json(resultado.body, { status: resultado.status });
}
