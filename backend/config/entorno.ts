/**
 * @fileoverview Lectura centralizada y segura de variables de entorno del servidor.
 * Compatible con Node.js/Express (`process.env`), Vercel y Cloudflare Pages (`context.env`).
 * Ninguna credencial privada se expone al navegador.
 */

export type MapaEntorno = Record<string, string | undefined>;

export interface ConfiguracionEntornoServidor {
  puerto: number;
  esProduccion: boolean;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  resendApiKey: string;
  resendFromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFromEmail: string;
  otpSecretExplicito: string;
}

function limpiarValor(valor: unknown): string {
  if (typeof valor !== 'string') return '';
  const limpio = valor.trim();
  return limpio.startsWith('MY_') ? '' : limpio;
}

export function leerEntornoServidor(mapa: MapaEntorno = process.env): ConfiguracionEntornoServidor {
  const puertoSmtp = Number(mapa.SMTP_PORT) || 587;
  return {
    puerto: Number(mapa.PORT) || 3000,
    esProduccion: mapa.NODE_ENV === 'production',
    supabaseUrl: limpiarValor(mapa.SUPABASE_URL).replace(/\/+$/, ''),
    supabaseServiceRoleKey: limpiarValor(mapa.SUPABASE_SERVICE_ROLE_KEY),
    resendApiKey: limpiarValor(mapa.RESEND_API_KEY),
    resendFromEmail:
      limpiarValor(mapa.RESEND_FROM_EMAIL) || 'A&M Industrial <onboarding@resend.dev>',
    smtpHost: limpiarValor(mapa.SMTP_HOST),
    smtpPort: puertoSmtp,
    smtpSecure: mapa.SMTP_SECURE === 'true' || puertoSmtp === 465,
    smtpUser: limpiarValor(mapa.SMTP_USER),
    smtpPass: limpiarValor(mapa.SMTP_PASS),
    smtpFromEmail: limpiarValor(mapa.SMTP_FROM_EMAIL),
    otpSecretExplicito: limpiarValor(mapa.OTP_SECRET)
  };
}

export function tieneSupabaseConfigurado(mapa: MapaEntorno = process.env): boolean {
  const cfg = leerEntornoServidor(mapa);
  return Boolean(cfg.supabaseUrl && cfg.supabaseServiceRoleKey);
}

export function obtenerProveedorCorreoActivo(mapa: MapaEntorno = process.env): {
  configurado: boolean;
  proveedor: 'smtp' | 'resend' | null;
} {
  const cfg = leerEntornoServidor(mapa);
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    return { configurado: true, proveedor: 'smtp' };
  }
  if (cfg.resendApiKey) {
    return { configurado: true, proveedor: 'resend' };
  }
  return { configurado: false, proveedor: null };
}
