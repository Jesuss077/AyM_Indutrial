import type { MapaEntorno } from '../../../backend/config/entorno';
import { procesarVerificacionCodigoOtpWeb } from '../../../backend/servicios/correoOtpWeb';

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

  const resultado = await procesarVerificacionCodigoOtpWeb(cuerpo, context.env);
  return Response.json(resultado.body, { status: resultado.status });
}
