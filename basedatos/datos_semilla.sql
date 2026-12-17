-- ============================================================================
-- A&M Industrial - Datos Semilla Iniciales
-- Ejecutar después de politicas_rls.sql en Supabase SQL Editor.
-- Todas las contraseñas iniciales se guardan cifradas con bcrypt (pgcrypto).
-- ============================================================================

INSERT INTO public.plantas_trabajo (id, nombre)
VALUES
  ('planta-taller', 'Taller'),
  ('planta-colombina', 'Colombina'),
  ('planta-ag', 'AG'),
  ('planta-alianza-masagua', 'Alianza Masagua'),
  ('planta-alianza-escuintla', 'Alianza Escuintla'),
  ('planta-disagro', 'Disagro')
ON CONFLICT (id) DO NOTHING;

-- Cuenta principal de Jefa General y cuentas iniciales de prueba.
-- Nota operativa: al pasar a producción oficial, cambiar contraseñas desde el módulo "Gestionar Personal".
INSERT INTO public.empleados (
  id,
  nombre,
  usuario,
  hash_contrasena,
  rol,
  foto_perfil,
  puesto,
  telefono,
  salario_mensual,
  salario_diario,
  tarifa_por_hora,
  multiplicador_hora_extra,
  salario_base_catorcenal,
  esta_activo,
  observaciones,
  debe_cambiar_contrasena
)
VALUES
  (
    'emp-anllisom',
    'Anllisom',
    'anllisom',
    crypt('11.11', gen_salt('bf')),
    'patron',
    '/assets/aistudio/image_9926d1a0.png',
    'Jefa General / A&M Industrial',
    '+502 5555-1234',
    0,
    0,
    0,
    1.00,
    0,
    TRUE,
    'Cuenta principal de Jefa General',
    TRUE
  ),
  (
    'emp-fredy',
    'Fredy Morales',
    'fredy',
    crypt('123', gen_salt('bf')),
    'administrador',
    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&h=120&fit=crop&crop=face',
    'Encargado de Planta / Administrador',
    '+502 4100-1001',
    7200,
    300,
    37.5,
    1.00,
    3600,
    TRUE,
    'Cuenta de prueba para rol Administrador',
    TRUE
  ),
  (
    'emp-chino',
    'Carlos "Chino" Ramírez',
    'chino',
    crypt('123', gen_salt('bf')),
    'trabajador',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&h=120&fit=crop&crop=face',
    'Soldador y Montaje Industrial',
    '+502 4100-2002',
    6000,
    250,
    31.25,
    1.00,
    3000,
    TRUE,
    'Cuenta de prueba para rol Trabajador',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;
