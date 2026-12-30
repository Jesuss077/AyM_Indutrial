import type { MapaEntorno } from '../../../backend/config/entorno';
import {
  ejecutarLimpiezaFotosNube,
  eliminarDescuentoNube,
  eliminarEmpleadoNube,
  eliminarFotoReporteNube,
  eliminarMensajeNube,
  eliminarPlantaNube,
  guardarAuditoriaNube,
  guardarDescuentoNube,
  guardarEmpleadoNube,
  guardarFeriadosNube,
  guardarMensajeNube,
  guardarPagosEfectivoNube,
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

const HEADERS_NO_STORE = { 'Cache-Control': 'no-store' };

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
    return Response.json(
      { ok: false, mensaje: 'Sesión no autorizada o expirada.' },
      { status: 401, headers: HEADERS_NO_STORE }
    );
  }

  const segmentos = Array.isArray(context.params.ruta)
    ? context.params.ruta
    : typeof context.params.ruta === 'string'
      ? context.params.ruta.split('/').filter(Boolean)
      : [];
  const recurso = segmentos[0] ?? '';
  const idRecurso = segmentos[1] ?? '';
  const metodo = context.request.method.toUpperCase();

  if (metodo === 'GET' && recurso === 'sincronizar') {
    const res = await sincronizarDatosNube(sesion, context.env);
    return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
  }

  if (recurso === 'fotos' && idRecurso) {
    if (metodo === 'GET') {
      return obtenerFotoPrivadaNube(sesion, idRecurso, context.env);
    }
    if (metodo === 'DELETE') {
      const res = await eliminarFotoReporteNube(sesion, idRecurso, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
  }

  if (metodo === 'DELETE' && idRecurso) {
    if (recurso === 'descuentos') {
      const res = await eliminarDescuentoNube(sesion, idRecurso, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'empleados') {
      const res = await eliminarEmpleadoNube(sesion, idRecurso, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'mensajes') {
      const res = await eliminarMensajeNube(sesion, idRecurso, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'plantas') {
      const res = await eliminarPlantaNube(sesion, idRecurso, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
  }

  if (metodo === 'POST') {
    const cuerpo = await leerCuerpoJson(context.request);
    if (recurso === 'registros') {
      const res = await guardarRegistroDiarioNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'fotos') {
      const res = await subirFotoReporteNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'limpiar-fotos') {
      const res = await ejecutarLimpiezaFotosNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'descuentos') {
      const res = await guardarDescuentoNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'empleados') {
      const res = await guardarEmpleadoNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'mensajes') {
      const res = await guardarMensajeNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'plantas') {
      const res = await guardarPlantaNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'feriados') {
      const res = await guardarFeriadosNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'pagos-efectivo') {
      const res = await guardarPagosEfectivoNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
    if (recurso === 'auditoria') {
      const res = await guardarAuditoriaNube(sesion, cuerpo, context.env);
      return Response.json(res.body, { status: res.status, headers: HEADERS_NO_STORE });
    }
  }

  return Response.json(
    { ok: false, mensaje: 'Ruta de datos no encontrada.' },
    { status: 404, headers: HEADERS_NO_STORE }
  );
}
