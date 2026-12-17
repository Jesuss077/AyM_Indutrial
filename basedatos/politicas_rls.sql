-- ============================================================================
-- A&M Industrial - Políticas de Seguridad (Row Level Security / RLS)
-- Ejecutar después de esquema.sql en Supabase SQL Editor.
--
-- Arquitectura de seguridad:
--   El navegador (frontend) NO se conecta directo a tablas con clave pública.
--   Todas las operaciones pasan por el backend (/api/* en Cloudflare Pages / Express)
--   utilizando SUPABASE_SERVICE_ROLE_KEY exclusivamente en servidor.
-- ============================================================================

ALTER TABLE public.plantas_trabajo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empleados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seguridad_jefe ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registros_diarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imagenes_reporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.descuentos_planilla ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comunicados_avisos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feriados_autorizados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos_efectivo_periodo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitacora_auditoria ENABLE ROW LEVEL SECURITY;

-- Bloquear acceso directo anónimo desde navegador a todas las tablas de negocio.
-- Únicamente service_role (usado por el backend) opera sobre estas tablas.
DO $$
DECLARE
  nombre_tabla TEXT;
BEGIN
  FOREACH nombre_tabla IN ARRAY ARRAY[
    'plantas_trabajo',
    'empleados',
    'seguridad_jefe',
    'registros_diarios',
    'imagenes_reporte',
    'descuentos_planilla',
    'comunicados_avisos',
    'feriados_autorizados',
    'pagos_efectivo_periodo',
    'bitacora_auditoria'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS solo_backend_service_role ON public.%I;', nombre_tabla);
    EXECUTE format(
      'CREATE POLICY solo_backend_service_role ON public.%I FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);',
      nombre_tabla
    );
  END LOOP;
END;
$$;

-- Políticas privadas sobre Storage (bucket evidencias-reportes):
-- Ningún archivo es público en internet; el backend genera URLs firmadas temporales.
DROP POLICY IF EXISTS storage_evidencias_solo_backend ON storage.objects;
CREATE POLICY storage_evidencias_solo_backend
  ON storage.objects
  FOR ALL
  TO service_role
  USING (bucket_id = 'evidencias-reportes')
  WITH CHECK (bucket_id = 'evidencias-reportes');
