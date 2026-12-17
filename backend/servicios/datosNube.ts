/**
 * @fileoverview Capa de negocio y persistencia en Supabase PostgreSQL + Storage privado (Plan 1 GB).
 * Todo acceso pasa por validaciones de rol, parámetros seguros y límite estricto de 5 fotos por reporte.
 */

import {
  leerEntornoServidor,
  tieneSupabaseConfigurado,
  type MapaEntorno
} from '../config/entorno';
import {
  BUCKET_EVIDENCIAS_REPORTES,
  crearEncabezadosSupabase,
  DIAS_RETENCION_FOTOS_DEFECTO,
  ejecutarLimpiezaFotosAntiguas,
  MAXIMO_FOTOS_POR_REPORTE
} from './repositorioSupabase';
import {
  firmarTokenSesion,
  type CargaSesionUsuario,
  type RolSesion
} from './sesionServidor';

export interface RespuestaApiJson {
  status: number;
  body: Record<string, unknown>;
}

const MIME_PERMITIDOS = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_BYTES_FOTO_COMPRIMIDA = 2 * 1024 * 1024;

function esSegmentoSeguro(valor: string): boolean {
  return /^[A-Za-z0-9_-]{1,80}$/.test(valor);
}

function esFechaIsoValida(fecha: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha);
}

function construirRutaStorageSegura(
  idEmpleado: string,
  fecha: string,
  idImagen: string,
  tipoMime: string
): string | null {
  if (!esSegmentoSeguro(idEmpleado) || !esFechaIsoValida(fecha) || !esSegmentoSeguro(idImagen)) {
    return null;
  }
  const ext = tipoMime === 'image/png' ? 'png' : tipoMime === 'image/jpeg' ? 'jpg' : 'webp';
  return `${idEmpleado}/${fecha}/${idImagen}.${ext}`;
}

function decodificarDataUrlImagen(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  if (!MIME_PERMITIDOS.has(mime)) return null;

  const binario = atob(match[2]);
  if (binario.length === 0 || binario.length > MAX_BYTES_FOTO_COMPRIMIDA) return null;
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    bytes[i] = binario.charCodeAt(i);
  }
  return { mime, bytes };
}

function mapearEmpleadoDesdeSql(fila: Record<string, unknown>) {
  return {
    id: String(fila.id ?? ''),
    nombre: String(fila.nombre ?? ''),
    usuario: String(fila.usuario ?? ''),
    contrasena: '',
    rol: (fila.rol as RolSesion) || 'trabajador',
    fotoPerfil: String(fila.foto_perfil ?? ''),
    puesto: String(fila.puesto ?? 'Operario Industrial'),
    telefono: typeof fila.telefono === 'string' ? fila.telefono : undefined,
    salarioMensual: Number(fila.salario_mensual ?? 0),
    salarioDiario: Number(fila.salario_diario ?? 0),
    tarifaPorHora: Number(fila.tarifa_por_hora ?? 0),
    multiplicadorHoraExtra: Number(fila.multiplicador_hora_extra ?? 1),
    salarioBaseCatorcenal: Number(fila.salario_base_catorcenal ?? 0),
    estaActivo: Boolean(fila.esta_activo ?? true),
    observaciones: typeof fila.observaciones === 'string' ? fila.observaciones : undefined
  };
}

export async function procesarLoginNube(
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (!tieneSupabaseConfigurado(env)) {
    return {
      status: 200,
      body: {
        ok: false,
        modoLocal: true,
        mensaje: 'Supabase no configurado; autenticación gestionada en modo local.'
      }
    };
  }

  const usuario = typeof cuerpo.usuario === 'string' ? cuerpo.usuario.trim().toLowerCase().replace(/^@/, '') : '';
  const contrasena = typeof cuerpo.contrasena === 'string' ? cuerpo.contrasena.trim() : '';

  if (!usuario || !contrasena) {
    return {
      status: 400,
      body: { ok: false, mensaje: 'Ingresa usuario y contraseña válidos.' }
    };
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return { status: 503, body: { ok: false, mensaje: 'Configuración de base de datos incompleta.' } };
  }

  const respuesta = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/verificar_login_empleado`, {
    method: 'POST',
    headers: encabezados,
    body: JSON.stringify({ p_usuario: usuario, p_contrasena: contrasena })
  });

  if (!respuesta.ok) {
    return {
      status: 502,
      body: { ok: false, mensaje: 'Error al consultar credenciales en base de datos.' }
    };
  }

  const filas = (await respuesta.json().catch(() => [])) as Record<string, unknown>[];
  if (!Array.isArray(filas) || filas.length === 0) {
    return {
      status: 401,
      body: { ok: false, mensaje: 'Usuario o contraseña incorrectos.' }
    };
  }

  const empleado = mapearEmpleadoDesdeSql(filas[0]);
  const token = await firmarTokenSesion(
    {
      sub: empleado.id,
      usuario: empleado.usuario,
      nombre: empleado.nombre,
      rol: empleado.rol
    },
    env
  );

  return {
    status: 200,
    body: { ok: true, token, empleado }
  };
}

export async function sincronizarDatosNube(
  sesion: CargaSesionUsuario,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };
  }

  const esSupervisor = sesion.rol === 'patron' || sesion.rol === 'administrador';
  const filtroPropio = esSupervisor ? '' : `&id_empleado=eq.${encodeURIComponent(sesion.sub)}`;

  const [
    resPlantas,
    resEmpleados,
    resRegistros,
    resImagenes,
    resDescuentos,
    resMensajes,
    resFeriados,
    resPagos,
    resAuditoria
  ] = await Promise.all([
    fetch(`${cfg.supabaseUrl}/rest/v1/plantas_trabajo?select=id,nombre&order=nombre.asc`, { headers: encabezados }),
    fetch(
      `${cfg.supabaseUrl}/rest/v1/empleados?select=id,nombre,usuario,rol,foto_perfil,puesto,telefono,salario_mensual,salario_diario,tarifa_por_hora,multiplicador_hora_extra,salario_base_catorcenal,esta_activo,observaciones&order=nombre.asc`,
      { headers: encabezados }
    ),
    fetch(
      `${cfg.supabaseUrl}/rest/v1/registros_diarios?select=*&order=fecha.desc${filtroPropio}`,
      { headers: encabezados }
    ),
    fetch(
      `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?select=*&order=fecha_carga_iso.asc${filtroPropio}`,
      { headers: encabezados }
    ),
    fetch(
      `${cfg.supabaseUrl}/rest/v1/descuentos_planilla?select=*&order=fecha.desc${filtroPropio}`,
      { headers: encabezados }
    ),
    fetch(`${cfg.supabaseUrl}/rest/v1/comunicados_avisos?select=*&order=fecha.desc`, {
      headers: encabezados
    }),
    fetch(`${cfg.supabaseUrl}/rest/v1/feriados_autorizados?select=fecha`, { headers: encabezados }),
    fetch(`${cfg.supabaseUrl}/rest/v1/pagos_efectivo_periodo?select=*`, { headers: encabezados }),
    esSupervisor
      ? fetch(
          `${cfg.supabaseUrl}/rest/v1/bitacora_auditoria?select=*&order=marca_temporal_iso.desc&limit=200`,
          { headers: encabezados }
        )
      : Promise.resolve(null)
  ]);

  if (!resPlantas.ok || !resEmpleados.ok || !resRegistros.ok) {
    return { status: 502, body: { ok: false, mensaje: 'No se pudo sincronizar desde Supabase.' } };
  }

  const plantas = (await resPlantas.json()) as { id: string; nombre: string }[];
  const empleadosCrudos = (await resEmpleados.json()) as Record<string, unknown>[];
  const registrosCrudos = (await resRegistros.json()) as Record<string, unknown>[];
  const imagenesCrudas = resImagenes.ok
    ? ((await resImagenes.json()) as Record<string, unknown>[])
    : [];
  const descuentosCrudos = resDescuentos.ok
    ? ((await resDescuentos.json()) as Record<string, unknown>[])
    : [];
  const mensajesCrudos = resMensajes.ok
    ? ((await resMensajes.json()) as Record<string, unknown>[])
    : [];
  const feriadosCrudos = resFeriados.ok
    ? ((await resFeriados.json()) as { fecha: string }[])
    : [];
  const pagosCrudos = resPagos.ok
    ? ((await resPagos.json()) as { id_periodo: string; ids_empleados_json: string[] }[])
    : [];
  const auditoriaCruda =
    resAuditoria && resAuditoria.ok
      ? ((await resAuditoria.json()) as Record<string, unknown>[])
      : [];

  const imagenesPorRegistro = new Map<string, Record<string, unknown>[]>();
  for (const img of imagenesCrudas) {
    const idReg = String(img.id_registro ?? '');
    const lista = imagenesPorRegistro.get(idReg) ?? [];
    lista.push({
      id: String(img.id ?? ''),
      nombreArchivo: String(img.nombre_archivo ?? 'evidencia.webp'),
      tipoMime: String(img.tipo_mime ?? 'image/webp'),
      ancho: Number(img.ancho ?? 0),
      alto: Number(img.alto ?? 0),
      tamanoBytes: Number(img.tamano_bytes ?? 0),
      urlMiniatura: String(img.url_miniatura ?? ''),
      urlRespaldo: `/api/datos/fotos/${encodeURIComponent(String(img.id ?? ''))}`,
      fechaCargaIso: String(img.fecha_carga_iso ?? new Date().toISOString())
    });
    imagenesPorRegistro.set(idReg, lista);
  }

  const registrosDiarios = registrosCrudos.map((r) => {
    const id = String(r.id ?? '');
    return {
      id,
      idEmpleado: String(r.id_empleado ?? ''),
      fecha: String(r.fecha ?? ''),
      estado: String(r.estado ?? 'laborado'),
      planta: typeof r.planta === 'string' ? r.planta : undefined,
      horaEntrada: typeof r.hora_entrada === 'number' ? r.hora_entrada : undefined,
      horaSalida: typeof r.hora_salida === 'number' ? r.hora_salida : undefined,
      desplazamientoDiaSalida:
        typeof r.desplazamiento_dia_salida === 'number' ? r.desplazamiento_dia_salida : undefined,
      diasPagados: typeof r.dias_pagados === 'number' ? Number(r.dias_pagados) : undefined,
      resumenTurno: typeof r.resumen_turno === 'string' ? r.resumen_turno : undefined,
      horasOrdinarias: Number(r.horas_ordinarias ?? 0),
      horasExtra: Number(r.horas_extra ?? 0),
      observaciones: typeof r.observaciones === 'string' ? r.observaciones : undefined,
      imagenes: imagenesPorRegistro.get(id) ?? [],
      esFeriado: Boolean(r.es_feriado),
      nombreFeriado: typeof r.nombre_feriado === 'string' ? r.nombre_feriado : undefined,
      rolRegistrador: String(r.rol_registrador ?? 'trabajador'),
      actualizadoEn: String(r.actualizado_en ?? new Date().toISOString())
    };
  });

  const descuentos = descuentosCrudos.map((d) => ({
    id: String(d.id ?? ''),
    idEmpleado: String(d.id_empleado ?? ''),
    fecha: String(d.fecha ?? ''),
    categoria: String(d.categoria ?? 'otro'),
    motivo: String(d.motivo ?? ''),
    monto: Number(d.monto ?? 0),
    asignadoPor: String(d.asignado_por ?? 'Administración'),
    creadoEn: String(d.creado_en ?? new Date().toISOString())
  }));

  const mensajes = mensajesCrudos
    .map((m) => ({
      id: String(m.id ?? ''),
      titulo: String(m.titulo ?? ''),
      contenido: String(m.contenido ?? ''),
      nombreRemitente: String(m.nombre_remitente ?? 'Dirección'),
      rolRemitente: String(m.rol_remitente ?? 'patron'),
      idsDestinatarios:
        m.ids_destinatarios_json === 'todos' || Array.isArray(m.ids_destinatarios_json)
          ? (m.ids_destinatarios_json as 'todos' | string[])
          : 'todos',
      fecha: String(m.fecha ?? ''),
      esUrgente: Boolean(m.es_urgente)
    }))
    .filter(
      (m) =>
        esSupervisor ||
        m.idsDestinatarios === 'todos' ||
        (Array.isArray(m.idsDestinatarios) && m.idsDestinatarios.includes(sesion.sub))
    );

  const pagosEfectivo: Record<string, string[]> = {};
  for (const pago of pagosCrudos) {
    if (Array.isArray(pago.ids_empleados_json)) {
      pagosEfectivo[pago.id_periodo] = pago.ids_empleados_json.map(String);
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      plantas,
      empleados: empleadosCrudos.map(mapearEmpleadoDesdeSql),
      registrosDiarios,
      descuentos,
      mensajes,
      fechasFeriadoAutorizadas: feriadosCrudos.map((f) => f.fecha),
      pagosEfectivo,
      registrosAuditoria: auditoriaCruda.map((a) => ({
        id: String(a.id ?? ''),
        accion: String(a.accion ?? 'actualizado'),
        idEmpleado: String(a.id_empleado ?? ''),
        nombreEmpleado: String(a.nombre_empleado ?? ''),
        ejecutadoPor: String(a.ejecutado_por ?? ''),
        marcaTemporalIso: String(a.marca_temporal_iso ?? ''),
        etiquetaFecha: String(a.etiqueta_fecha ?? ''),
        detalles: String(a.detalles ?? '')
      }))
    }
  };
}

export async function guardarRegistroDiarioNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  const idEmpleado = String(cuerpo.idEmpleado ?? '');
  const fecha = String(cuerpo.fecha ?? '');
  if (!esSegmentoSeguro(idEmpleado) || !esFechaIsoValida(fecha)) {
    return { status: 400, body: { ok: false, mensaje: 'Datos de registro diario inválidos.' } };
  }

  if (sesion.rol === 'trabajador' && idEmpleado !== sesion.sub) {
    return {
      status: 403,
      body: { ok: false, mensaje: 'No puedes modificar registros diarios de otro colaborador.' }
    };
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };
  }

  const fila = {
    id: String(cuerpo.id ?? `log-${idEmpleado}-${fecha}`),
    id_empleado: idEmpleado,
    fecha,
    estado: String(cuerpo.estado ?? 'laborado'),
    planta: typeof cuerpo.planta === 'string' ? cuerpo.planta : null,
    hora_entrada: typeof cuerpo.horaEntrada === 'number' ? cuerpo.horaEntrada : null,
    hora_salida: typeof cuerpo.horaSalida === 'number' ? cuerpo.horaSalida : null,
    desplazamiento_dia_salida:
      typeof cuerpo.desplazamientoDiaSalida === 'number' ? cuerpo.desplazamientoDiaSalida : 0,
    dias_pagados: typeof cuerpo.diasPagados === 'number' ? cuerpo.diasPagados : 1,
    resumen_turno: typeof cuerpo.resumenTurno === 'string' ? cuerpo.resumenTurno : null,
    horas_ordinarias: Number(cuerpo.horasOrdinarias ?? 0),
    horas_extra: Number(cuerpo.horasExtra ?? 0),
    observaciones: typeof cuerpo.observaciones === 'string' ? cuerpo.observaciones : null,
    es_feriado: Boolean(cuerpo.esFeriado),
    nombre_feriado: typeof cuerpo.nombreFeriado === 'string' ? cuerpo.nombreFeriado : null,
    rol_registrador: sesion.rol,
    actualizado_en: new Date().toISOString()
  };

  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/registros_diarios?on_conflict=id_empleado,fecha`,
    {
      method: 'POST',
      headers: {
        ...encabezados,
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(fila)
    }
  );

  if (!res.ok) {
    return { status: 502, body: { ok: false, mensaje: 'Error al guardar registro diario en Supabase.' } };
  }

  return { status: 200, body: { ok: true } };
}

export async function subirFotoReporteNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  const idRegistro = String(cuerpo.idRegistro ?? '');
  const idEmpleado = String(cuerpo.idEmpleado ?? '');
  const fecha = String(cuerpo.fecha ?? '');
  const idImagen = String(cuerpo.idImagen ?? `repimg-${Date.now()}`);
  const dataUrl = typeof cuerpo.dataUrl === 'string' ? cuerpo.dataUrl : '';

  if (sesion.rol === 'trabajador' && idEmpleado !== sesion.sub) {
    return { status: 403, body: { ok: false, mensaje: 'Solo puedes subir fotos en tu propio reporte.' } };
  }

  const decodificada = decodificarDataUrlImagen(dataUrl);
  if (!decodificada) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'Fotografía inválida o supera 2 MB comprimida (formatos: WebP, JPEG, PNG).'
      }
    };
  }

  const rutaStorage = construirRutaStorageSegura(idEmpleado, fecha, idImagen, decodificada.mime);
  if (!rutaStorage || !esSegmentoSeguro(idRegistro)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificadores de fotografía inválidos.' } };
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };
  }

  const resConteo = await fetch(
    `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?select=id&id_registro=eq.${encodeURIComponent(idRegistro)}`,
    { headers: encabezados }
  );
  const existentes = resConteo.ok ? ((await resConteo.json()) as { id: string }[]) : [];
  if (Array.isArray(existentes) && existentes.length >= MAXIMO_FOTOS_POR_REPORTE) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: `Cada reporte permite un máximo de ${MAXIMO_FOTOS_POR_REPORTE} fotografías (Plan 1 GB).`
      }
    };
  }

  const resStorage = await fetch(
    `${cfg.supabaseUrl}/storage/v1/object/${BUCKET_EVIDENCIAS_REPORTES}/${rutaStorage}`,
    {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseServiceRoleKey,
        Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`,
        'Content-Type': decodificada.mime,
        'x-upsert': 'true'
      },
      body: new Blob([decodificada.bytes.buffer as ArrayBuffer], { type: decodificada.mime })
    }
  );

  if (!resStorage.ok) {
    return { status: 502, body: { ok: false, mensaje: 'No se pudo subir la foto al bucket privado.' } };
  }

  const resMeta = await fetch(`${cfg.supabaseUrl}/rest/v1/imagenes_reporte`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: idImagen,
      id_registro: idRegistro,
      id_empleado: idEmpleado,
      ruta_storage: rutaStorage,
      url_miniatura: typeof cuerpo.urlMiniatura === 'string' ? cuerpo.urlMiniatura : null,
      nombre_archivo: typeof cuerpo.nombreArchivo === 'string' ? cuerpo.nombreArchivo : 'evidencia.webp',
      tipo_mime: decodificada.mime,
      ancho: Number(cuerpo.ancho ?? 0),
      alto: Number(cuerpo.alto ?? 0),
      tamano_bytes: decodificada.bytes.byteLength,
      fecha_registro: fecha,
      fecha_carga_iso: new Date().toISOString()
    })
  });

  if (!resMeta.ok) {
    return { status: 502, body: { ok: false, mensaje: 'Error al registrar metadatos de fotografía.' } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      id: idImagen,
      urlPrivada: `/api/datos/fotos/${encodeURIComponent(idImagen)}`
    }
  };
}

export async function obtenerFotoPrivadaNube(
  sesion: CargaSesionUsuario,
  idImagen: string,
  env: MapaEntorno = process.env
): Promise<Response> {
  if (!esSegmentoSeguro(idImagen)) {
    return Response.json({ ok: false, mensaje: 'Identificador inválido.' }, { status: 400 });
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return Response.json({ ok: false, mensaje: 'Storage no configurado.' }, { status: 503 });
  }

  const resMeta = await fetch(
    `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?select=id_empleado,ruta_storage,tipo_mime&id=eq.${encodeURIComponent(idImagen)}&limit=1`,
    { headers: encabezados }
  );
  if (!resMeta.ok) {
    return Response.json({ ok: false, mensaje: 'Error consultando fotografía.' }, { status: 502 });
  }

  const filas = (await resMeta.json()) as {
    id_empleado: string;
    ruta_storage: string;
    tipo_mime: string;
  }[];
  if (!Array.isArray(filas) || filas.length === 0) {
    return Response.json({ ok: false, mensaje: 'Fotografía no encontrada.' }, { status: 404 });
  }

  const meta = filas[0];
  const autorizado =
    sesion.rol === 'patron' ||
    sesion.rol === 'administrador' ||
    meta.id_empleado === sesion.sub;
  if (!autorizado) {
    return Response.json({ ok: false, mensaje: 'Acceso denegado a esta fotografía.' }, { status: 403 });
  }

  if (meta.ruta_storage.includes('..')) {
    return Response.json({ ok: false, mensaje: 'Ruta de almacenamiento inválida.' }, { status: 400 });
  }

  const resArchivo = await fetch(
    `${cfg.supabaseUrl}/storage/v1/object/${BUCKET_EVIDENCIAS_REPORTES}/${meta.ruta_storage}`,
    {
      headers: {
        apikey: cfg.supabaseServiceRoleKey,
        Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`
      }
    }
  );
  if (!resArchivo.ok) {
    return Response.json({ ok: false, mensaje: 'Fotografía expirada o eliminada.' }, { status: 404 });
  }

  const bytes = await resArchivo.arrayBuffer();
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': meta.tipo_mime || 'image/webp',
      'Cache-Control': 'private, max-age=3600'
    }
  });
}

export async function eliminarFotoReporteNube(
  sesion: CargaSesionUsuario,
  idImagen: string,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (!esSegmentoSeguro(idImagen)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador inválido.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) {
    return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };
  }

  const resMeta = await fetch(
    `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?select=id_empleado,ruta_storage&id=eq.${encodeURIComponent(idImagen)}&limit=1`,
    { headers: encabezados }
  );
  const filas = resMeta.ok
    ? ((await resMeta.json()) as { id_empleado: string; ruta_storage: string }[])
    : [];
  if (!Array.isArray(filas) || filas.length === 0) {
    return { status: 200, body: { ok: true } };
  }

  const meta = filas[0];
  if (sesion.rol === 'trabajador' && meta.id_empleado !== sesion.sub) {
    return { status: 403, body: { ok: false, mensaje: 'No puedes eliminar fotos de otro colaborador.' } };
  }

  if (!meta.ruta_storage.includes('..')) {
    await fetch(`${cfg.supabaseUrl}/storage/v1/object/${BUCKET_EVIDENCIAS_REPORTES}`, {
      method: 'DELETE',
      headers: encabezados,
      body: JSON.stringify({ prefixes: [meta.ruta_storage] })
    });
  }

  await fetch(
    `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?id=eq.${encodeURIComponent(idImagen)}`,
    { method: 'DELETE', headers: encabezados }
  );

  return { status: 200, body: { ok: true } };
}

export async function ejecutarLimpiezaFotosNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return {
      status: 403,
      body: { ok: false, mensaje: 'Solo Dirección o Administración puede ejecutar limpieza mensual.' }
    };
  }
  const dias = typeof cuerpo.diasRetencion === 'number' ? cuerpo.diasRetencion : DIAS_RETENCION_FOTOS_DEFECTO;
  const resultado = await ejecutarLimpiezaFotosAntiguas(env, dias);
  return {
    status: resultado.ok ? 200 : 502,
    body: resultado
  };
}

export async function guardarDescuentoNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para gestionar descuentos.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/descuentos_planilla`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: String(cuerpo.id ?? `desc-${Date.now()}`),
      id_empleado: String(cuerpo.idEmpleado ?? ''),
      fecha: String(cuerpo.fecha ?? ''),
      categoria: String(cuerpo.categoria ?? 'otro'),
      motivo: String(cuerpo.motivo ?? ''),
      monto: Number(cuerpo.monto ?? 0),
      asignado_por: String(cuerpo.asignadoPor ?? sesion.nombre),
      creado_en: String(cuerpo.creadoEn ?? new Date().toISOString())
    })
  });
  return { status: res.ok ? 200 : 502, body: { ok: res.ok } };
}

export async function guardarEmpleadoNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  const idObjetivo = String(cuerpo.id ?? '');
  if (sesion.rol === 'trabajador' && idObjetivo !== sesion.sub) {
    return { status: 403, body: { ok: false, mensaje: 'No puedes editar cuentas de otros colaboradores.' } };
  }
  if (sesion.rol === 'administrador' && cuerpo.rol === 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'No puedes modificar la cuenta principal de Dirección.' } };
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/guardar_empleado_con_clave`, {
    method: 'POST',
    headers: encabezados,
    body: JSON.stringify({
      p_id: idObjetivo,
      p_nombre: String(cuerpo.nombre ?? ''),
      p_usuario: String(cuerpo.usuario ?? ''),
      p_contrasena: typeof cuerpo.contrasena === 'string' ? cuerpo.contrasena : '',
      p_rol: sesion.rol === 'patron' ? String(cuerpo.rol ?? 'trabajador') : 'trabajador',
      p_foto_perfil: String(cuerpo.fotoPerfil ?? ''),
      p_puesto: String(cuerpo.puesto ?? 'Operario Industrial'),
      p_telefono: typeof cuerpo.telefono === 'string' ? cuerpo.telefono : null,
      p_salario_mensual: Number(cuerpo.salarioMensual ?? 0),
      p_salario_diario: Number(cuerpo.salarioDiario ?? 0),
      p_tarifa_por_hora: Number(cuerpo.tarifaPorHora ?? 0),
      p_multiplicador_hora_extra: Number(cuerpo.multiplicadorHoraExtra ?? 1),
      p_salario_base_catorcenal: Number(cuerpo.salarioBaseCatorcenal ?? 0),
      p_esta_activo: Boolean(cuerpo.estaActivo ?? true),
      p_observaciones: typeof cuerpo.observaciones === 'string' ? cuerpo.observaciones : null
    })
  });
  return { status: res.ok ? 200 : 502, body: { ok: res.ok } };
}

export async function guardarMensajeNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para publicar comunicados.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/comunicados_avisos`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: String(cuerpo.id ?? `msg-${Date.now()}`),
      titulo: String(cuerpo.titulo ?? ''),
      contenido: String(cuerpo.contenido ?? ''),
      nombre_remitente: String(cuerpo.nombreRemitente ?? sesion.nombre),
      rol_remitente: sesion.rol,
      ids_destinatarios_json: cuerpo.idsDestinatarios ?? 'todos',
      fecha: String(cuerpo.fecha ?? new Date().toISOString().slice(0, 10)),
      es_urgente: Boolean(cuerpo.esUrgente)
    })
  });
  return { status: res.ok ? 200 : 502, body: { ok: res.ok } };
}

export async function guardarPlantaNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'Solo Dirección administra plantas de trabajo.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/plantas_trabajo`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: String(cuerpo.id ?? `planta-${Date.now()}`),
      nombre: String(cuerpo.nombre ?? '').trim()
    })
  });
  return { status: res.ok ? 200 : 502, body: { ok: res.ok } };
}

export async function guardarAuditoriaNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para registrar auditoría.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/bitacora_auditoria`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: String(cuerpo.id ?? `audit-${Date.now()}`),
      accion: String(cuerpo.accion ?? 'actualizado'),
      id_empleado: String(cuerpo.idEmpleado ?? ''),
      nombre_empleado: String(cuerpo.nombreEmpleado ?? ''),
      ejecutado_por: String(cuerpo.ejecutadoPor ?? sesion.nombre),
      marca_temporal_iso: String(cuerpo.marcaTemporalIso ?? new Date().toISOString()),
      etiqueta_fecha: String(cuerpo.etiquetaFecha ?? ''),
      detalles: String(cuerpo.detalles ?? '')
    })
  });
  return { status: res.ok ? 200 : 502, body: { ok: res.ok } };
}

