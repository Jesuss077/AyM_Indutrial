# Base de Datos y Arquitectura de Conexión — A&M Industrial

Este proyecto está organizado en **tres capas independientes** para facilitar el mantenimiento y el relevo de futuros desarrolladores:

1. **`frontend/`** — Aplicación React + Tailwind + PWA que corre en el navegador del Trabajador, Administrador y Jefe.
2. **`backend/` + `functions/` + `api/`** — Lógica de servidor segura, validación de acceso, envío de códigos OTP por correo y conexión con Supabase.
3. **`basedatos/`** — Esquema PostgreSQL, reglas de seguridad (RLS), límite de 5 fotografías y función de rotación mensual para operar dentro del plan gratuito de **1 GB en Supabase**.

---

## Flujo de conexión

```text
[ Celular / PC (frontend/) ]
        │  HTTPS (/api/*)
        ▼
[ Servidor API (functions/ en Cloudflare Pages  |  backend/ en local) ]
        │  SUPABASE_SERVICE_ROLE_KEY (solo servidor, nunca en el navegador)
        ▼
[ Supabase PostgreSQL + Storage privado "evidencias-reportes" (basedatos/) ]
```

---

## Cómo activar la base de datos en Supabase (Plan 1 GB)

1. Crear el proyecto en Supabase con el **correo institucional de la empresa**.
2. Abrir **SQL Editor** en Supabase y ejecutar los archivos de esta carpeta en este orden exacto:
   1. `basedatos/esquema.sql` — Crea las 10 tablas, los índices, el límite de 5 fotos por reporte, el bucket privado `evidencias-reportes` y la función `limpiar_fotos_antiguas(35)`.
   2. `basedatos/politicas_rls.sql` — Bloquea el acceso anónimo directo desde navegadores y restringe los datos al backend (`service_role`).
   3. `basedatos/datos_semilla.sql` — Inserta las plantas iniciales y las cuentas base con contraseñas cifradas mediante `pgcrypto` (`bcrypt`).
3. Copiar en las variables de entorno del servidor (`.env` en local o **Cloudflare Pages > Settings > Environment variables**):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` *(nunca usar prefijo `VITE_`, esta clave solo vive en el backend)*
   - `RESEND_API_KEY` y `RESEND_FROM_EMAIL` *(para recuperación por correo del Jefe)*

---

## Mantenimiento automático del espacio de 1 GB

- El sistema comprime cada foto en el navegador (~100 KB en formato WebP/JPEG) y admite un máximo de **5 fotografías por jornada diaria**.
- Al ejecutar `SELECT * FROM public.limpiar_fotos_antiguas(35);` desde el backend (o tarea programada mensual), se eliminan únicamente los archivos fotográficos con más de 35 días de antigüedad, **conservando intactos todos los registros de asistencia, horas extra, descuentos y pagos catorcenales**.
