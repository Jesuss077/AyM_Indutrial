import type { MapaEntorno } from '../../../backend/config/entorno';
import {
  ejecutarLimpiezaFotosNube,
  eliminarFotoReporteNube,
  guardarAuditoriaNube,
  guardarDescuentoNube,
  guardarEmpleadoNube,
  guardarMensajeNube,
  guardarPlantaNube,
  guardarRegistroDiarioNube,
  obtenerFotoPrivadaNube,
  sincronizarDatosNube,
  subirFotoReporteNube
} from '../../../backend/servicios/datosNube';
import {
  extraerTokenBearerDesdeEncabezado,
  verificarTokenSesion
} from '../../../backend/servicios/sesionServidor';

interface ContextoCloudflareRuta {
  request: Request;
  env: MapaEntorno;
  params: { ruta?: string | string[] };
}

async function leerCuerpoJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = (await request.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function onRequest(context: ContextoCloudflareRuta): Promise<Response> {
  const token = extraerTokenBearerDesdeEncabezado(context.request.headers.get('authorization'));
  const sesion = token ? await verificarTokenSesion(token, context.env) : null;
  if (!sesion) {
    return Response.json({ ok: false, mensaje: 'Sesión no autorizada o expirada.' }, { status: 401 });
  }

  const segmentos = Array.isArray(context.params.ruta)
    ? context.params.ruta
    : typeof context.params.ruta === 'string'
      ? context.params.ruta.split('/').filter(Boolean)
      : [];
  const recurso = segmentos[0] ?? '';
  const metodo = context.request.method.toUpperCase();

  if (metodo === 'GET' && recurso === 'sincronizar') {
    const res = await sincronizarDatosNube(sesion, context.env);
    return Response.json(res.body, { status: res.status });
  }

  if (recurso === 'fotos' && segmentos[1]) {
    if (metodo === 'GET') {
      return obtenerFotoPrivadaNube(sesion, segmentos[1], context.env);
    }
    if (metodo === 'DELETE') {
      const res = await eliminarFotoReporteNube(sesion, segmentos[1], context.env);
      return Response.json(res.body, { status: res.status });
    }
  }

  if (metodo === 'POST') {
    const cuerpo = await leerCuerpoJson(context.request);
    if (recurso === 'registros') {
      const res = await guardarRegistroDiarioNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'fotos') {
      const res = await subirFotoReporteNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'limpiar-fotos') {
      const res = await ejecutarLimpiezaFotosNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'descuentos') {
      const res = await guardarDescuentoNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'empleados') {
      const res = await guardarEmpleadoNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'mensajes') {
      const res = await guardarMensajeNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'plantas') {
      const res = await guardarPlantaNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
    if (recurso === 'auditoria') {
      const res = await guardarAuditoriaNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status });
    }
  }

  return Response.json({ ok: false, mensaje: 'Ruta de datos no encontrada.' }, { status: 404 });
}
