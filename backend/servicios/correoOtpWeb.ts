/**
 * @fileoverview Servicio OTP estándar Web Crypto + Fetch (sin dependencias Node exclusivas).
 * Funciona nativamente en Cloudflare Pages Functions (Plan 2) y cualquier runtime Edge/Web.
 */

import {
  leerEntornoServidor,
  obtenerProveedorCorreoActivo,
  type MapaEntorno
} from '../config/entorno.ts';

interface CargaTokenOtp {
  jti: string;
  correo: string;
  hashCodigo: string;
  sal: string;
  expiraEn: number;
  creadoEn: number;
}

const DURACION_CODIGO_MS = 10 * 60 * 1000;
const COOLDOWN_ENVIO_MS = 30 * 1000;
const MAXIMO_INTENTOS_VERIFICACION = 5;

const ultimoEnvioPorCorreo = new Map<string, number>();
const intentosPorToken = new Map<string, number>();
const tokensConsumidos = new Map<string, number>();

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

function limpiarRegistrosExpirados(): void {
  const ahora = Date.now();
  for (const [correo, creadoEn] of ultimoEnvioPorCorreo.entries()) {
    if (ahora - creadoEn > COOLDOWN_ENVIO_MS) {
      ultimoEnvioPorCorreo.delete(correo);
    }
  }
  for (const [jti, expiraEn] of tokensConsumidos.entries()) {
    if (expiraEn <= ahora) {
      tokensConsumidos.delete(jti);
      intentosPorToken.delete(jti);
    }
  }
}

export function normalizarCorreo(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

export function esCorreoValido(correo: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo);
}

function bytesAHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesABase64Url(bytes: Uint8Array): string {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binario += String.fromCharCode(bytes[i]);
  }
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlABytes(texto: string): Uint8Array {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(base64 + padding);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    bytes[i] = binario.charCodeAt(i);
  }
  return bytes;
}

function compararTextoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) {
    diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diferencia === 0;
}

function generarBytesAleatoriosHex(longitud: number): string {
  const bytes = new Uint8Array(longitud);
  globalThis.crypto.getRandomValues(bytes);
  return bytesAHex(bytes);
}

function generarCodigoOtp6Digitos(): string {
  const arreglo = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arreglo);
  return String(100000 + (arreglo[0] % 900000));
}

async function hashearOtpWeb(codigo: string, sal: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    codificador.encode(`${sal}:${codigo}`)
  );
  return bytesAHex(new Uint8Array(digest));
}

async function firmarDatosHmac(datosBase64: string, secreto: string): Promise<string> {
  const llave = await globalThis.crypto.subtle.importKey(
    'raw',
    codificador.encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const firma = await globalThis.crypto.subtle.sign('HMAC', llave, codificador.encode(datosBase64));
  return bytesABase64Url(new Uint8Array(firma));
}

function obtenerSecretoFirmaOtp(mapa: MapaEntorno): string | null {
  const cfg = leerEntornoServidor(mapa);
  if (cfg.otpSecretExplicito) return cfg.otpSecretExplicito;
  if (cfg.smtpPass) return cfg.smtpPass;
  if (cfg.resendApiKey) return cfg.resendApiKey;
  return null;
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function construirPlantillaCorreoOtp(
  nombreJefe: string,
  codigoTemporal: string
): { asunto: string; html: string; texto: string } {
  return {
    asunto: 'Código de verificación de Jefe · A&M Industrial',
    texto: `Hola ${nombreJefe}, tu código temporal de recuperación de Jefe en A&M Industrial es: ${codigoTemporal}. Vence en 10 minutos.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
        <h2 style="margin: 0 0 8px; font-size: 18px; color: #38bdf8;">A&amp;M Industrial · Recuperación de Jefe</h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #cbd5e1;">
          Hola <strong>${escaparHtml(nombreJefe)}</strong>, recibimos una solicitud para restablecer la contraseña de tu cuenta de Jefe.
        </p>
        <div style="background: #020617; border: 1px solid #38bdf8; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 16px;">
          <span style="display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; margin-bottom: 6px;">Código temporal (1 solo uso)</span>
          <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #ffffff; font-family: monospace;">${codigoTemporal}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          Este código vence en 10 minutos. Si no solicitaste este cambio, ignora este correo.
        </p>
      </div>
    `
  };
}

export async function procesarEnvioCodigoOtpWeb(
  cuerpo: Record<string, unknown>,
  env: MapaEntorno
): Promise<{ status: number; body: Record<string, unknown> }> {
  limpiarRegistrosExpirados();

  const correo = normalizarCorreo(cuerpo.correo);
  const nombreJefe =
    typeof cuerpo.nombreJefe === 'string' && cuerpo.nombreJefe.trim()
      ? cuerpo.nombreJefe.trim()
      : 'Jefe';

  if (!esCorreoValido(correo)) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'Ingresa un correo electrónico válido para enviar el código.'
      }
    };
  }

  const ahora = Date.now();
  const ultimoEnvio = ultimoEnvioPorCorreo.get(correo);
  if (ultimoEnvio && ahora - ultimoEnvio < COOLDOWN_ENVIO_MS) {
    const segundosRestantes = Math.ceil((COOLDOWN_ENVIO_MS - (ahora - ultimoEnvio)) / 1000);
    return {
      status: 429,
      body: {
        ok: false,
        mensaje: `Espera ${segundosRestantes}s antes de solicitar otro código.`
      }
    };
  }

  const { resendApiKey, resendFromEmail } = leerEntornoServidor(env);
  const estado = obtenerProveedorCorreoActivo(env);
  const secreto = obtenerSecretoFirmaOtp(env);

  if (!estado.configurado || !resendApiKey || !secreto) {
    return {
      status: 503,
      body: {
        ok: false,
        requiereConfiguracionCorreo: true,
        mensaje:
          'El envío de correos aún no está activado en el servidor (falta RESEND_API_KEY en Variables de Entorno). Usa uno de tus códigos de emergencia de un solo uso.'
      }
    };
  }

  const codigoTemporal = generarCodigoOtp6Digitos();
  const sal = generarBytesAleatoriosHex(16);
  const hashCodigo = await hashearOtpWeb(codigoTemporal, sal);
  const carga: CargaTokenOtp = {
    jti: generarBytesAleatoriosHex(12),
    correo,
    hashCodigo,
    sal,
    expiraEn: ahora + DURACION_CODIGO_MS,
    creadoEn: ahora
  };

  const datosBase64 = bytesABase64Url(codificador.encode(JSON.stringify(carga)));
  const firma = await firmarDatosHmac(datosBase64, secreto);
  const tokenVerificacion = `${datosBase64}.${firma}`;
  const plantilla = construirPlantillaCorreoOtp(nombreJefe, codigoTemporal);

  ultimoEnvioPorCorreo.set(correo, ahora);

  try {
    const respuestaCorreo = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [correo],
        subject: plantilla.asunto,
        text: plantilla.texto,
        html: plantilla.html
      })
    });

    if (!respuestaCorreo.ok) {
      const cuerpoError = (await respuestaCorreo.json().catch(() => ({}))) as {
        message?: string;
      };
      const detalle = (cuerpoError.message || '').toLowerCase();
      ultimoEnvioPorCorreo.delete(correo);

      const esRestriccionSandbox =
        respuestaCorreo.status === 403 ||
        detalle.includes('testing emails') ||
        detalle.includes('verify a domain');

      return {
        status: 502,
        body: {
          ok: false,
          mensaje: esRestriccionSandbox
            ? 'El proveedor Resend bloqueó el envío porque requiere un dominio verificado en RESEND_FROM_EMAIL (o usar el mismo correo de tu cuenta Resend). Usa un código de emergencia.'
            : 'No se pudo entregar el correo de verificación. Revisa tu RESEND_API_KEY o usa un código de emergencia.'
        }
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        tokenVerificacion,
        mensaje: 'Código enviado correctamente a tu correo.'
      }
    };
  } catch {
    ultimoEnvioPorCorreo.delete(correo);
    return {
      status: 502,
      body: {
        ok: false,
        mensaje: 'Error de conexión al enviar el correo. Intenta de nuevo o usa un código de emergencia.'
      }
    };
  }
}

export async function procesarVerificacionCodigoOtpWeb(
  cuerpo: Record<string, unknown>,
  env: MapaEntorno
): Promise<{ status: number; body: Record<string, unknown> }> {
  limpiarRegistrosExpirados();

  const correo = normalizarCorreo(cuerpo.correo);
  const codigo = typeof cuerpo.codigo === 'string' ? cuerpo.codigo.replace(/\s+/g, '') : '';
  const tokenVerificacion =
    typeof cuerpo.tokenVerificacion === 'string' ? cuerpo.tokenVerificacion.trim() : '';

  if (!esCorreoValido(correo) || !/^\d{6}$/.test(codigo)) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'Ingresa el código de verificación de 6 dígitos.'
      }
    };
  }

  const secreto = obtenerSecretoFirmaOtp(env);
  if (!tokenVerificacion || !secreto) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'No hay un código activo para este correo o ya expiró. Solicita uno nuevo.'
      }
    };
  }

  const partes = tokenVerificacion.split('.');
  if (partes.length !== 2 || !partes[0] || !partes[1]) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'La solicitud de código no es válida. Solicita uno nuevo.'
      }
    };
  }

  const [datosBase64, firmaRecibida] = partes;
  const firmaEsperada = await firmarDatosHmac(datosBase64, secreto);
  if (!compararTextoConstante(firmaRecibida, firmaEsperada)) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'La solicitud de código no es válida. Solicita uno nuevo.'
      }
    };
  }

  let registro: CargaTokenOtp | null = null;
  try {
    const parsed = JSON.parse(decodificador.decode(base64UrlABytes(datosBase64))) as Partial<CargaTokenOtp>;
    if (
      typeof parsed.jti === 'string' &&
      typeof parsed.correo === 'string' &&
      typeof parsed.hashCodigo === 'string' &&
      typeof parsed.sal === 'string' &&
      typeof parsed.expiraEn === 'number'
    ) {
      registro = parsed as CargaTokenOtp;
    }
  } catch {
    registro = null;
  }

  if (!registro || registro.correo !== correo) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'La solicitud de código no es válida. Solicita uno nuevo.'
      }
    };
  }

  if (Date.now() > registro.expiraEn) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'El código temporal expiró. Solicita uno nuevo.'
      }
    };
  }

  if (tokensConsumidos.has(registro.jti)) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'Este código temporal ya fue utilizado o invalidado. Solicita uno nuevo.'
      }
    };
  }

  const intentosPrevios = intentosPorToken.get(registro.jti) || 0;
  if (intentosPrevios >= MAXIMO_INTENTOS_VERIFICACION) {
    tokensConsumidos.set(registro.jti, registro.expiraEn);
    return {
      status: 429,
      body: {
        ok: false,
        mensaje: 'Demasiados intentos fallidos. Solicita un nuevo código temporal.'
      }
    };
  }

  const hashIngresado = await hashearOtpWeb(codigo, registro.sal);
  if (!compararTextoConstante(hashIngresado, registro.hashCodigo)) {
    const intentosActuales = intentosPrevios + 1;
    intentosPorToken.set(registro.jti, intentosActuales);
    const restantes = MAXIMO_INTENTOS_VERIFICACION - intentosActuales;
    if (restantes <= 0) {
      tokensConsumidos.set(registro.jti, registro.expiraEn);
    }
    return {
      status: 401,
      body: {
        ok: false,
        mensaje:
          restantes > 0
            ? `Código incorrecto. Te quedan ${restantes} intento${restantes === 1 ? '' : 's'}.`
            : 'Demasiados intentos fallidos. Solicita un nuevo código temporal.'
      }
    };
  }

  tokensConsumidos.set(registro.jti, registro.expiraEn);
  return {
    status: 200,
    body: {
      ok: true,
      verificado: true
    }
  };
}
