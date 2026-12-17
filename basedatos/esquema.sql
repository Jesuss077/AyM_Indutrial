-- ============================================================================
-- A&M Industrial - Esquema Relacional PostgreSQL / Supabase (Plan 1 GB)
-- Ejecutar primero en Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Catálogo de plantas o ubicaciones de trabajo
CREATE TABLE IF NOT EXISTS public.plantas_trabajo (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Colaboradores y cuentas de acceso (Jefe, Administrador, Trabajador)
-- Las contraseñas se almacenan únicamente en hash bcrypt (pgcrypto).
CREATE TABLE IF NOT EXISTS public.empleados (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE,
  hash_contrasena TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('patron', 'administrador', 'trabajador')),
  foto_perfil TEXT NOT NULL DEFAULT '',
  puesto TEXT NOT NULL DEFAULT 'Operario Industrial',
  telefono TEXT,
  salario_mensual NUMERIC(12, 2) NOT NULL DEFAULT 0,
  salario_diario NUMERIC(12, 3) NOT NULL DEFAULT 0,
  tarifa_por_hora NUMERIC(12, 4) NOT NULL DEFAULT 0,
  multiplicador_hora_extra NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  salario_base_catorcenal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  esta_activo BOOLEAN NOT NULL DEFAULT TRUE,
  observaciones TEXT,
  debe_cambiar_contrasena BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_empleados_usuario_lower
  ON public.empleados (LOWER(usuario));

-- 3. Configuración de recuperación exclusiva del rol Jefe (correo + códigos de emergencia SHA-256)
CREATE TABLE IF NOT EXISTS public.seguridad_jefe (
  id_jefe TEXT PRIMARY KEY REFERENCES public.empleados(id) ON DELETE CASCADE,
  correo_recuperacion TEXT NOT NULL,
  codigos_emergencia_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  configurado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Registros diarios de asistencia, turnos, horas y liquidación (permanece en historial años completos)
CREATE TABLE IF NOT EXISTS public.registros_diarios (
  id TEXT PRIMARY KEY,
  id_empleado TEXT NOT NULL REFERENCES public.empleados(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('laborado', 'ausente', 'descanso', 'permiso')),
  planta TEXT,
  hora_entrada SMALLINT CHECK (hora_entrada IS NULL OR (hora_entrada >= 0 AND hora_entrada <= 23)),
  hora_salida SMALLINT CHECK (hora_salida IS NULL OR (hora_salida >= 0 AND hora_salida <= 23)),
  desplazamiento_dia_salida SMALLINT DEFAULT 0,
  dias_pagados NUMERIC(4, 2) DEFAULT 1,
  resumen_turno TEXT,
  horas_ordinarias NUMERIC(6, 2) NOT NULL DEFAULT 0,
  horas_extra NUMERIC(6, 2) NOT NULL DEFAULT 0,
  observaciones TEXT,
  es_feriado BOOLEAN NOT NULL DEFAULT FALSE,
  nombre_feriado TEXT,
  rol_registrador TEXT NOT NULL CHECK (rol_registrador IN ('patron', 'administrador', 'trabajador')),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_registro_empleado_fecha UNIQUE (id_empleado, fecha)
);

CREATE INDEX IF NOT EXISTS idx_registros_diarios_fecha
  ON public.registros_diarios (fecha DESC);

CREATE INDEX IF NOT EXISTS idx_registros_diarios_empleado_fecha
  ON public.registros_diarios (id_empleado, fecha DESC);

-- 5. Metadatos de fotografías de evidencia (máximo 5 por registro diario; rotación mensual para plan 1 GB)
CREATE TABLE IF NOT EXISTS public.imagenes_reporte (
  id TEXT PRIMARY KEY,
  id_registro TEXT NOT NULL REFERENCES public.registros_diarios(id) ON DELETE CASCADE,
  id_empleado TEXT NOT NULL REFERENCES public.empleados(id) ON DELETE CASCADE,
  ruta_storage TEXT NOT NULL,
  url_miniatura TEXT,
  nombre_archivo TEXT NOT NULL,
  tipo_mime TEXT NOT NULL DEFAULT 'image/webp',
  ancho INTEGER NOT NULL DEFAULT 0,
  alto INTEGER NOT NULL DEFAULT 0,
  tamano_bytes INTEGER NOT NULL DEFAULT 0,
  fecha_registro DATE NOT NULL,
  fecha_carga_iso TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_imagenes_reporte_registro
  ON public.imagenes_reporte (id_registro);

CREATE INDEX IF NOT EXISTS idx_imagenes_reporte_fecha_carga
  ON public.imagenes_reporte (fecha_carga_iso ASC);

-- Regla estricta en base de datos: máximo 5 fotografías por jornada diaria
CREATE OR REPLACE FUNCTION public.validar_maximo_5_imagenes_por_reporte()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  cantidad_actual INTEGER;
BEGIN
  SELECT COUNT(*)
    INTO cantidad_actual
    FROM public.imagenes_reporte
   WHERE id_registro = NEW.id_registro;

  IF cantidad_actual >= 5 THEN
    RAISE EXCEPTION 'Cada registro diario permite un máximo de 5 fotografías (Plan 1 GB).'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_maximo_5_imagenes ON public.imagenes_reporte;
CREATE TRIGGER trg_maximo_5_imagenes
  BEFORE INSERT ON public.imagenes_reporte
  FOR EACH ROW
  EXECUTE FUNCTION public.validar_maximo_5_imagenes_por_reporte();

-- 6. Descuentos y adelantos de planilla
CREATE TABLE IF NOT EXISTS public.descuentos_planilla (
  id TEXT PRIMARY KEY,
  id_empleado TEXT NOT NULL REFERENCES public.empleados(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('adelanto', 'prestamo', 'herramienta', 'material', 'otro')),
  motivo TEXT NOT NULL DEFAULT '',
  monto NUMERIC(12, 2) NOT NULL CHECK (monto >= 0),
  asignado_por TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_descuentos_empleado_fecha
  ON public.descuentos_planilla (id_empleado, fecha DESC);

-- 7. Avisos y comunicados internos
CREATE TABLE IF NOT EXISTS public.comunicados_avisos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  contenido TEXT NOT NULL,
  nombre_remitente TEXT NOT NULL,
  rol_remitente TEXT NOT NULL CHECK (rol_remitente IN ('patron', 'administrador', 'trabajador')),
  ids_destinatarios_json JSONB NOT NULL DEFAULT '"todos"'::jsonb,
  fecha DATE NOT NULL,
  es_urgente BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Días feriados autorizados por Dirección
CREATE TABLE IF NOT EXISTS public.feriados_autorizados (
  fecha DATE PRIMARY KEY,
  nombre TEXT,
  autorizado_por TEXT NOT NULL DEFAULT 'Dirección',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Control de pagos entregados en efectivo por período catorcenal
CREATE TABLE IF NOT EXISTS public.pagos_efectivo_periodo (
  id_periodo TEXT PRIMARY KEY,
  ids_empleados_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Bitácora inmutable de auditoría
CREATE TABLE IF NOT EXISTS public.bitacora_auditoria (
  id TEXT PRIMARY KEY,
  accion TEXT NOT NULL CHECK (accion IN ('creado', 'actualizado', 'eliminado')),
  id_empleado TEXT NOT NULL,
  nombre_empleado TEXT NOT NULL,
  ejecutado_por TEXT NOT NULL,
  marca_temporal_iso TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  etiqueta_fecha TEXT NOT NULL,
  detalles TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bitacora_marca_temporal
  ON public.bitacora_auditoria (marca_temporal_iso DESC);

-- ============================================================================
-- Almacenamiento de fotografías (Supabase Storage - Plan 1 GB)
-- Bucket privado: solo el backend autenticado entrega URLs firmadas al Jefe/Admin.
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'evidencias-reportes',
  'evidencias-reportes',
  FALSE,
  2097152, -- Límite de 2 MB por archivo ya comprimido (objetivo ~100 KB en frontend)
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================================================
-- Función de rotación mensual de fotos antiguas (conserva 100% los registros y pagos)
-- Uso desde backend o tarea programada: SELECT * FROM public.limpiar_fotos_antiguas(35);
-- Devuelve las rutas de Storage a eliminar del bucket antes de borrar la fila SQL.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.limpiar_fotos_antiguas(dias_retencion INTEGER DEFAULT 35)
RETURNS TABLE (id_imagen TEXT, ruta_storage TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH eliminadas AS (
    DELETE FROM public.imagenes_reporte
     WHERE fecha_carga_iso < NOW() - make_interval(days => GREATEST(7, dias_retencion))
    RETURNING id, imagenes_reporte.ruta_storage
  )
  SELECT eliminadas.id, eliminadas.ruta_storage
    FROM eliminadas;
END;
$$;

-- ============================================================================
-- Funciones seguras de autenticación (nunca exponen hash_contrasena al cliente)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verificar_login_empleado(
  p_usuario TEXT,
  p_contrasena TEXT
)
RETURNS TABLE (
  id TEXT,
  nombre TEXT,
  usuario TEXT,
  rol TEXT,
  foto_perfil TEXT,
  puesto TEXT,
  telefono TEXT,
  salario_mensual NUMERIC,
  salario_diario NUMERIC,
  tarifa_por_hora NUMERIC,
  multiplicador_hora_extra NUMERIC,
  salario_base_catorcenal NUMERIC,
  esta_activo BOOLEAN,
  observaciones TEXT,
  debe_cambiar_contrasena BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    e.id,
    e.nombre,
    e.usuario,
    e.rol,
    e.foto_perfil,
    e.puesto,
    e.telefono,
    e.salario_mensual,
    e.salario_diario,
    e.tarifa_por_hora,
    e.multiplicador_hora_extra,
    e.salario_base_catorcenal,
    e.esta_activo,
    e.observaciones,
    e.debe_cambiar_contrasena
  FROM public.empleados e
  WHERE LOWER(e.usuario) = LOWER(TRIM(p_usuario))
    AND e.esta_activo = TRUE
    AND e.hash_contrasena = crypt(p_contrasena, e.hash_contrasena)
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.guardar_empleado_con_clave(
  p_id TEXT,
  p_nombre TEXT,
  p_usuario TEXT,
  p_contrasena TEXT,
  p_rol TEXT,
  p_foto_perfil TEXT,
  p_puesto TEXT,
  p_telefono TEXT,
  p_salario_mensual NUMERIC,
  p_salario_diario NUMERIC,
  p_tarifa_por_hora NUMERIC,
  p_multiplicador_hora_extra NUMERIC,
  p_salario_base_catorcenal NUMERIC,
  p_esta_activo BOOLEAN,
  p_observaciones TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.empleados (
    id, nombre, usuario, hash_contrasena, rol, foto_perfil, puesto, telefono,
    salario_mensual, salario_diario, tarifa_por_hora, multiplicador_hora_extra,
    salario_base_catorcenal, esta_activo, observaciones, actualizado_en
  )
  VALUES (
    p_id,
    p_nombre,
    LOWER(TRIM(p_usuario)),
    crypt(COALESCE(NULLIF(TRIM(p_contrasena), ''), '123'), gen_salt('bf')),
    p_rol,
    COALESCE(p_foto_perfil, ''),
    COALESCE(p_puesto, 'Operario Industrial'),
    p_telefono,
    COALESCE(p_salario_mensual, 0),
    COALESCE(p_salario_diario, 0),
    COALESCE(p_tarifa_por_hora, 0),
    COALESCE(p_multiplicador_hora_extra, 1.00),
    COALESCE(p_salario_base_catorcenal, 0),
    COALESCE(p_esta_activo, TRUE),
    p_observaciones,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    usuario = EXCLUDED.usuario,
    hash_contrasena = CASE
      WHEN NULLIF(TRIM(p_contrasena), '') IS NOT NULL
      THEN crypt(TRIM(p_contrasena), gen_salt('bf'))
      ELSE public.empleados.hash_contrasena
    END,
    rol = EXCLUDED.rol,
    foto_perfil = EXCLUDED.foto_perfil,
    puesto = EXCLUDED.puesto,
    telefono = EXCLUDED.telefono,
    salario_mensual = EXCLUDED.salario_mensual,
    salario_diario = EXCLUDED.salario_diario,
    tarifa_por_hora = EXCLUDED.tarifa_por_hora,
    multiplicador_hora_extra = EXCLUDED.multiplicador_hora_extra,
    salario_base_catorcenal = EXCLUDED.salario_base_catorcenal,
    esta_activo = EXCLUDED.esta_activo,
    observaciones = EXCLUDED.observaciones,
    actualizado_en = NOW();
END;
$$;

