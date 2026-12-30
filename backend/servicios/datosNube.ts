/**
 * @fileoverview Capa de negocio y persistencia en Supabase PostgreSQL + Storage privado (Plan 1 GB).
 * Todo acceso pasa por validaciones de rol, parámetros seguros y límite estricto de 5 fotos por reporte.
 */

import {
  leerEntornoServidor,
  tieneSupabaseConfigurado,
  type MapaEntorno
} from '../config/entorno.ts';
import {
  BUCKET_EVIDENCIAS_REPORTES,
  crearEncabezadosSupabase,
  DIAS_RETENCION_FOTOS_DEFECTO,
  ejecutarLimpiezaFotosAntiguas,
  MAXIMO_FOTOS_POR_REPORTE
} from './repositorioSupabase.ts';
import {
  firmarTokenSesion,
  type CargaSesionUsuario,
  type RolSesion
} from './sesionServidor.ts';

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
  const limpio = dataUrl.trim();
  const match = limpio.match(/^data:(image\/(?:webp|jpeg|png));base64,([\s\S]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  if (!MIME_PERMITIDOS.has(mime)) return null;

  const base64Limpio = match[2].replace(/\s+/g, '');
  if (!base64Limpio || !/^[A-Za-z0-9+/=]+$/.test(base64Limpio)) return null;

  let binario = '';
  try {
    binario = atob(base64Limpio);
  } catch {
    return null;
  }
  if (binario.length === 0 || binario.length > MAX_BYTES_FOTO_COMPRIMIDA) return null;
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    bytes[i] = binario.charCodeAt(i);
  }
  return { mime, bytes };
}

function normalizarMiniaturaSegura(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const limpio = valor.trim();
  if (!limpio) return null;
  if (limpio.startsWith('data:image/') && limpio.length <= 250_000) {
    return limpio;
  }
  return null;
}

async function leerErrorSupabaseSeguro(respuesta: Response, respaldo: string): Promise<string> {
  try {
    const texto = await respuesta.text();
    if (!texto) return respaldo;
    const parsed = JSON.parse(texto) as { message?: string; details?: string; error?: string };
    const detalle = parsed.message || parsed.error || parsed.details;
    if (typeof detalle === 'string' && detalle.trim()) {
      return `${respaldo} (${detalle.trim().slice(0, 140)})`;
    }
  } catch {
    // Usar mensaje de respaldo seguro
  }
  return respaldo;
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
      `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?select=*&order=fecha_carga_iso.desc${filtroPropio}`,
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

  // Las imágenes se consultan en orden DESC para que el límite de PostgREST nunca recorte fotos nuevas,
  // y luego se muestran en orden cronológico dentro de cada reporte.
  const imagenesPorRegistro = new Map<string, Record<string, unknown>[]>();
  for (let i = imagenesCrudas.length - 1; i >= 0; i -= 1) {
    const img = imagenesCrudas[i];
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

  const idSolicitado = String(cuerpo.id ?? `log-${idEmpleado}-${fecha}`);
  const datosActualizables = {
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

  // Preservar el `id` existente cuando ya hay un registro para (id_empleado, fecha)
  // para evitar conflictos de clave foránea con `imagenes_reporte`.
  const resExistente = await fetch(
    `${cfg.supabaseUrl}/rest/v1/registros_diarios?select=id&id_empleado=eq.${encodeURIComponent(idEmpleado)}&fecha=eq.${encodeURIComponent(fecha)}&limit=1`,
    { headers: encabezados }
  );
  const existentes = resExistente.ok
    ? ((await resExistente.json().catch(() => [])) as { id: string }[])
    : [];

  if (Array.isArray(existentes) && existentes.length > 0 && existentes[0].id) {
    const idExistente = existentes[0].id;
    const resPatch = await fetch(
      `${cfg.supabaseUrl}/rest/v1/registros_diarios?id=eq.${encodeURIComponent(idExistente)}`,
      {
        method: 'PATCH',
        headers: { ...encabezados, Prefer: 'return=minimal' },
        body: JSON.stringify(datosActualizables)
      }
    );
    if (!resPatch.ok) {
      return {
        status: 502,
        body: {
          ok: false,
          mensaje: await leerErrorSupabaseSeguro(
            resPatch,
            'Error al actualizar registro diario en Supabase.'
          )
        }
      };
    }
    return { status: 200, body: { ok: true, id: idExistente } };
  }

  const resInsert = await fetch(`${cfg.supabaseUrl}/rest/v1/registros_diarios`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'return=representation' },
    body: JSON.stringify({
      id: idSolicitado,
      id_empleado: idEmpleado,
      fecha,
      ...datosActualizables
    })
  });

  if (!resInsert.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(
          resInsert,
          'Error al guardar registro diario en Supabase.'
        )
      }
    };
  }

  const filasCreadas = (await resInsert.json().catch(() => [])) as { id?: string }[];
  const idFinal =
    Array.isArray(filasCreadas) && filasCreadas[0]?.id ? String(filasCreadas[0].id) : idSolicitado;

  return { status: 200, body: { ok: true, id: idFinal } };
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
  const existentes = resConteo.ok ? ((await resConteo.json().catch(() => [])) as { id: string }[]) : [];
  const yaExisteEstaFoto = Array.isArray(existentes) && existentes.some((f) => f.id === idImagen);
  if (!yaExisteEstaFoto && Array.isArray(existentes) && existentes.length >= MAXIMO_FOTOS_POR_REPORTE) {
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
      body: new Blob([new Uint8Array(decodificada.bytes)], { type: decodificada.mime })
    }
  );

  if (!resStorage.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(
          resStorage,
          'No se pudo subir la foto al bucket privado.'
        )
      }
    };
  }

  const cargaMeta = {
    id_registro: idRegistro,
    id_empleado: idEmpleado,
    ruta_storage: rutaStorage,
    url_miniatura: normalizarMiniaturaSegura(cuerpo.urlMiniatura),
    nombre_archivo: typeof cuerpo.nombreArchivo === 'string' ? cuerpo.nombreArchivo : 'evidencia.webp',
    tipo_mime: decodificada.mime,
    ancho: Number(cuerpo.ancho ?? 0),
    alto: Number(cuerpo.alto ?? 0),
    tamano_bytes: decodificada.bytes.byteLength,
    fecha_registro: fecha,
    fecha_carga_iso: new Date().toISOString()
  };

  const resMeta = yaExisteEstaFoto
    ? await fetch(
        `${cfg.supabaseUrl}/rest/v1/imagenes_reporte?id=eq.${encodeURIComponent(idImagen)}`,
        {
          method: 'PATCH',
          headers: { ...encabezados, Prefer: 'return=minimal' },
          body: JSON.stringify(cargaMeta)
        }
      )
    : await fetch(`${cfg.supabaseUrl}/rest/v1/imagenes_reporte`, {
        method: 'POST',
        headers: { ...encabezados, Prefer: 'return=minimal' },
        body: JSON.stringify({ id: idImagen, ...cargaMeta })
      });

  if (!resMeta.ok) {
    // Limpiar archivo huérfano si falló la inserción SQL
    if (!yaExisteEstaFoto) {
      await fetch(`${cfg.supabaseUrl}/storage/v1/object/${BUCKET_EVIDENCIAS_REPORTES}`, {
        method: 'DELETE',
        headers: encabezados,
        body: JSON.stringify({ prefixes: [rutaStorage] })
      }).catch(() => {});
    }
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(
          resMeta,
          'Error al registrar metadatos de fotografía.'
        )
      }
    };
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
  if (!esSegmentoSeguro(idObjetivo)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador de colaborador inválido.' } };
  }

  if (sesion.rol === 'trabajador' && idObjetivo !== sesion.sub) {
    return { status: 403, body: { ok: false, mensaje: 'No puedes editar cuentas de otros colaboradores.' } };
  }
  if (sesion.rol === 'administrador' && cuerpo.rol === 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'No puedes modificar la cuenta principal de Dirección.' } };
  }

  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  // Validar foto de perfil segura (URL local/http/https o data URL de imagen compacta)
  const incluyeFotoPerfil = Object.prototype.hasOwnProperty.call(cuerpo, 'fotoPerfil');
  const fotoCruda = typeof cuerpo.fotoPerfil === 'string' ? cuerpo.fotoPerfil.trim() : '';
  const fotoValida =
    !incluyeFotoPerfil ||
    !fotoCruda ||
    fotoCruda.startsWith('/') ||
    fotoCruda.startsWith('https://') ||
    fotoCruda.startsWith('http://') ||
    (fotoCruda.startsWith('data:image/') && fotoCruda.length <= 600_000);
  if (!fotoValida) {
    return {
      status: 400,
      body: { ok: false, mensaje: 'La fotografía de perfil es demasiado grande o tiene un formato inválido.' }
    };
  }

  // Consultar el registro actual para proteger campos sensibles cuando edita un Trabajador o Admin
  // (y evitar degradar el rol de un Administrador al actualizar su propia foto de perfil).
  const resActual = await fetch(
    `${cfg.supabaseUrl}/rest/v1/empleados?select=id,nombre,usuario,rol,foto_perfil,puesto,telefono,salario_mensual,salario_diario,tarifa_por_hora,multiplicador_hora_extra,salario_base_catorcenal,esta_activo,observaciones&id=eq.${encodeURIComponent(idObjetivo)}&limit=1`,
    { headers: encabezados }
  );
  const filasActuales = resActual.ok
    ? ((await resActual.json().catch(() => [])) as Record<string, unknown>[])
    : [];
  const actual = Array.isArray(filasActuales) && filasActuales.length > 0 ? filasActuales[0] : null;

  if (sesion.rol === 'trabajador') {
    if (!actual) {
      return { status: 404, body: { ok: false, mensaje: 'Cuenta de colaborador no encontrada.' } };
    }
    const resFoto = await fetch(
      `${cfg.supabaseUrl}/rest/v1/empleados?id=eq.${encodeURIComponent(idObjetivo)}`,
      {
        method: 'PATCH',
        headers: { ...encabezados, Prefer: 'return=minimal' },
        body: JSON.stringify({
          foto_perfil: incluyeFotoPerfil ? fotoCruda : String(actual.foto_perfil ?? ''),
          actualizado_en: new Date().toISOString()
        })
      }
    );
    if (!resFoto.ok) {
      return {
        status: 502,
        body: {
          ok: false,
          mensaje: await leerErrorSupabaseSeguro(
            resFoto,
            'No se pudo guardar tu foto de perfil en la nube.'
          )
        }
      };
    }
    return { status: 200, body: { ok: true } };
  }

  if (sesion.rol === 'administrador' && actual?.rol === 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'No puedes modificar la cuenta principal de Dirección.' } };
  }

  const numeroSeguro = (valor: unknown, respaldo: unknown, defecto = 0): number => {
    const candidato = valor !== undefined && valor !== null && valor !== '' ? Number(valor) : Number(respaldo ?? defecto);
    return Number.isFinite(candidato) && candidato >= 0 ? candidato : Number(respaldo ?? defecto) || defecto;
  };

  const rolFinal =
    sesion.rol === 'patron'
      ? String(cuerpo.rol ?? actual?.rol ?? 'trabajador')
      : actual?.rol
        ? String(actual.rol)
        : 'trabajador';

  const contrasenaNueva = typeof cuerpo.contrasena === 'string' ? cuerpo.contrasena.trim() : '';
  const fotoFinal = incluyeFotoPerfil ? fotoCruda : String(actual?.foto_perfil ?? '');
  const telefonoFinal = Object.prototype.hasOwnProperty.call(cuerpo, 'telefono')
    ? typeof cuerpo.telefono === 'string'
      ? cuerpo.telefono
      : null
    : typeof actual?.telefono === 'string'
      ? actual.telefono
      : null;
  const observacionesFinal = Object.prototype.hasOwnProperty.call(cuerpo, 'observaciones')
    ? typeof cuerpo.observaciones === 'string'
      ? cuerpo.observaciones
      : null
    : typeof actual?.observaciones === 'string'
      ? actual.observaciones
      : null;

  const nombreFinal = String(cuerpo.nombre ?? actual?.nombre ?? '').trim();
  const usuarioFinal = String(cuerpo.usuario ?? actual?.usuario ?? '')
    .trim()
    .toLowerCase();
  const puestoFinal = String(cuerpo.puesto ?? actual?.puesto ?? 'Operario Industrial');
  const salarioMensualFinal = numeroSeguro(cuerpo.salarioMensual, actual?.salario_mensual, 0);
  const salarioDiarioFinal = numeroSeguro(cuerpo.salarioDiario, actual?.salario_diario, 0);
  const tarifaHoraFinal = numeroSeguro(cuerpo.tarifaPorHora, actual?.tarifa_por_hora, 0);
  const multiplicadorFinal = numeroSeguro(
    cuerpo.multiplicadorHoraExtra,
    actual?.multiplicador_hora_extra,
    1
  );
  const salarioBaseCatorcenalFinal = numeroSeguro(
    cuerpo.salarioBaseCatorcenal,
    actual?.salario_base_catorcenal,
    0
  );
  const estaActivoFinal = Boolean(cuerpo.estaActivo ?? actual?.esta_activo ?? true);

  // Cuando el colaborador ya existe y no cambia su contraseña, actualizar por PATCH directo
  // garantiza que salarios/datos se guarden siempre sin tocar hash_contrasena.
  if (actual && !contrasenaNueva) {
    const resPatch = await fetch(
      `${cfg.supabaseUrl}/rest/v1/empleados?id=eq.${encodeURIComponent(idObjetivo)}`,
      {
        method: 'PATCH',
        headers: { ...encabezados, Prefer: 'return=representation' },
        body: JSON.stringify({
          nombre: nombreFinal,
          usuario: usuarioFinal,
          rol: rolFinal,
          foto_perfil: fotoFinal,
          puesto: puestoFinal,
          telefono: telefonoFinal,
          salario_mensual: salarioMensualFinal,
          salario_diario: salarioDiarioFinal,
          tarifa_por_hora: tarifaHoraFinal,
          multiplicador_hora_extra: multiplicadorFinal,
          salario_base_catorcenal: salarioBaseCatorcenalFinal,
          esta_activo: estaActivoFinal,
          observaciones: observacionesFinal,
          actualizado_en: new Date().toISOString()
        })
      }
    );
    if (!resPatch.ok) {
      return {
        status: 502,
        body: {
          ok: false,
          mensaje: await leerErrorSupabaseSeguro(
            resPatch,
            'No se pudo actualizar el colaborador en Supabase.'
          )
        }
      };
    }
    const filasActualizadas = (await resPatch.json().catch(() => [])) as Record<string, unknown>[];
    return {
      status: 200,
      body: {
        ok: true,
        ...(Array.isArray(filasActualizadas) && filasActualizadas[0]
          ? { empleado: mapearEmpleadoDesdeSql(filasActualizadas[0]) }
          : {})
      }
    };
  }

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/guardar_empleado_con_clave`, {
    method: 'POST',
    headers: encabezados,
    body: JSON.stringify({
      p_id: idObjetivo,
      p_nombre: nombreFinal,
      p_usuario: usuarioFinal,
      p_contrasena: contrasenaNueva,
      p_rol: rolFinal,
      p_foto_perfil: fotoFinal,
      p_puesto: puestoFinal,
      p_telefono: telefonoFinal,
      p_salario_mensual: salarioMensualFinal,
      p_salario_diario: salarioDiarioFinal,
      p_tarifa_por_hora: tarifaHoraFinal,
      p_multiplicador_hora_extra: multiplicadorFinal,
      p_salario_base_catorcenal: salarioBaseCatorcenalFinal,
      p_esta_activo: estaActivoFinal,
      p_observaciones: observacionesFinal
    })
  });
  if (!res.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(
          res,
          'No se pudo guardar el colaborador en Supabase.'
        )
      }
    };
  }
  return { status: 200, body: { ok: true } };
}

export async function eliminarEmpleadoNube(
  sesion: CargaSesionUsuario,
  idEmpleado: string,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'Solo Dirección puede eliminar colaboradores.' } };
  }
  if (!esSegmentoSeguro(idEmpleado)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador inválido.' } };
  }
  if (idEmpleado === sesion.sub) {
    return { status: 400, body: { ok: false, mensaje: 'No puedes eliminar tu propia cuenta activa.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/empleados?id=eq.${encodeURIComponent(idEmpleado)}`,
    { method: 'DELETE', headers: encabezados }
  );
  if (!res.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(res, 'No se pudo eliminar el colaborador en Supabase.')
      }
    };
  }
  return { status: 200, body: { ok: true } };
}

export async function eliminarDescuentoNube(
  sesion: CargaSesionUsuario,
  idDescuento: string,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para eliminar descuentos.' } };
  }
  if (!esSegmentoSeguro(idDescuento)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador inválido.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/descuentos_planilla?id=eq.${encodeURIComponent(idDescuento)}`,
    { method: 'DELETE', headers: encabezados }
  );
  if (!res.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(res, 'No se pudo eliminar el descuento en Supabase.')
      }
    };
  }
  return { status: 200, body: { ok: true } };
}

export async function eliminarMensajeNube(
  sesion: CargaSesionUsuario,
  idMensaje: string,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para eliminar comunicados.' } };
  }
  if (!esSegmentoSeguro(idMensaje)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador inválido.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/comunicados_avisos?id=eq.${encodeURIComponent(idMensaje)}`,
    { method: 'DELETE', headers: encabezados }
  );
  if (!res.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(res, 'No se pudo eliminar el comunicado en Supabase.')
      }
    };
  }
  return { status: 200, body: { ok: true } };
}

export async function eliminarPlantaNube(
  sesion: CargaSesionUsuario,
  idPlanta: string,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron') {
    return { status: 403, body: { ok: false, mensaje: 'Solo Dirección administra plantas de trabajo.' } };
  }
  if (!esSegmentoSeguro(idPlanta)) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador inválido.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/plantas_trabajo?id=eq.${encodeURIComponent(idPlanta)}`,
    { method: 'DELETE', headers: encabezados }
  );
  if (!res.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: await leerErrorSupabaseSeguro(res, 'No se pudo eliminar la planta en Supabase.')
      }
    };
  }
  return { status: 200, body: { ok: true } };
}

export async function guardarFeriadosNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para actualizar feriados.' } };
  }
  const fechas = Array.isArray(cuerpo.fechas)
    ? cuerpo.fechas.map(String).filter(esFechaIsoValida)
    : [];
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const resPrev = await fetch(`${cfg.supabaseUrl}/rest/v1/feriados_autorizados?select=fecha`, {
    headers: encabezados
  });
  const previas = resPrev.ok
    ? ((await resPrev.json().catch(() => [])) as { fecha: string }[]).map((f) => f.fecha)
    : [];

  const setNuevas = new Set(fechas);
  const setPrevias = new Set(previas);
  const porAgregar = fechas.filter((f) => !setPrevias.has(f));
  const porEliminar = previas.filter((f) => !setNuevas.has(f));

  if (porAgregar.length > 0) {
    const resAdd = await fetch(`${cfg.supabaseUrl}/rest/v1/feriados_autorizados`, {
      method: 'POST',
      headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(
        porAgregar.map((fecha) => ({ fecha, autorizado_por: sesion.nombre }))
      )
    });
    if (!resAdd.ok) {
      return {
        status: 502,
        body: { ok: false, mensaje: await leerErrorSupabaseSeguro(resAdd, 'Error guardando feriados.') }
      };
    }
  }

  for (const fecha of porEliminar) {
    await fetch(
      `${cfg.supabaseUrl}/rest/v1/feriados_autorizados?fecha=eq.${encodeURIComponent(fecha)}`,
      { method: 'DELETE', headers: encabezados }
    );
  }

  return { status: 200, body: { ok: true } };
}

export async function guardarPagosEfectivoNube(
  sesion: CargaSesionUsuario,
  cuerpo: Record<string, unknown>,
  env: MapaEntorno = process.env
): Promise<RespuestaApiJson> {
  if (sesion.rol !== 'patron' && sesion.rol !== 'administrador') {
    return { status: 403, body: { ok: false, mensaje: 'Permiso requerido para registrar pagos.' } };
  }
  const idPeriodo = String(cuerpo.idPeriodo ?? '').trim();
  const idsEmpleados = Array.isArray(cuerpo.idsEmpleados)
    ? cuerpo.idsEmpleados.map(String).filter(esSegmentoSeguro)
    : [];
  if (!idPeriodo || idPeriodo.length > 100) {
    return { status: 400, body: { ok: false, mensaje: 'Identificador de período inválido.' } };
  }
  const cfg = leerEntornoServidor(env);
  const encabezados = crearEncabezadosSupabase(env);
  if (!encabezados) return { status: 503, body: { ok: false, mensaje: 'Base de datos no configurada.' } };

  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/pagos_efectivo_periodo`, {
    method: 'POST',
    headers: { ...encabezados, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id_periodo: idPeriodo,
      ids_empleados_json: idsEmpleados,
      actualizado_en: new Date().toISOString()
    })
  });
  if (!res.ok) {
    return {
      status: 502,
      body: { ok: false, mensaje: await leerErrorSupabaseSeguro(res, 'Error guardando pagos en efectivo.') }
    };
  }
  return { status: 200, body: { ok: true } };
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

