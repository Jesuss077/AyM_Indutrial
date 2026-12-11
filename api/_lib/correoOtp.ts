import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export interface SolicitudHttpVercel {
  method?: string;
  body?: unknown;
}

export interface RespuestaHttpVercel {
  status: (codigo: number) => RespuestaHttpVercel;
  json: (cuerpo: unknown) => void;
  setHeader?: (nombre: string, valor: string) => void;
}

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

function hashearOtp(codigo: string, sal: string): string {
  return crypto.createHash('sha256').update(`${sal}:${codigo}`).digest('hex');
}

function compararHexSeguro(hexA: string, hexB: string): boolean {
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function obtenerProveedorCorreoActivo(): {
  configurado: boolean;
  proveedor: 'smtp' | 'resend' | null;
} {
  const smtpHost = process.env.SMTP_HOST?.trim() || '';
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPass = process.env.SMTP_PASS?.trim() || '';
  if (smtpHost && smtpUser && smtpPass && !smtpHost.startsWith('MY_')) {
    return { configurado: true, proveedor: 'smtp' };
  }

  const claveResend = process.env.RESEND_API_KEY?.trim() || '';
  if (claveResend && !claveResend.startsWith('MY_')) {
    return { configurado: true, proveedor: 'resend' };
  }

  return { configurado: false, proveedor: null };
}

function obtenerSecretoFirmaOtp(): string | null {
  const secretoExplicito = process.env.OTP_SECRET?.trim();
  if (secretoExplicito) return secretoExplicito;

  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpPass) return smtpPass;

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey && !resendKey.startsWith('MY_')) return resendKey;

  return null;
}

function firmarTokenOtp(carga: CargaTokenOtp, secreto: string): string {
  const datosBase64 = Buffer.from(JSON.stringify(carga), 'utf8').toString('base64url');
  const firma = crypto
    .createHmac('sha256', secreto)
    .update(datosBase64)
    .digest('base64url');
  return `${datosBase64}.${firma}`;
}

function verificarYFirmarLecturaToken(
  token: string,
  secreto: string
): CargaTokenOtp | null {
  const partes = token.split('.');
  if (partes.length !== 2) return null;
  const [datosBase64, firmaRecibida] = partes;
  if (!datosBase64 || !firmaRecibida) return null;

  const firmaEsperada = crypto
    .createHmac('sha256', secreto)
    .update(datosBase64)
    .digest('base64url');

  const bufRecibida = Buffer.from(firmaRecibida, 'utf8');
  const bufEsperada = Buffer.from(firmaEsperada, 'utf8');
  if (bufRecibida.length !== bufEsperada.length) return null;
  if (!crypto.timingSafeEqual(bufRecibida, bufEsperada)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(datosBase64, 'base64url').toString('utf8')
    ) as Partial<CargaTokenOtp>;
    if (
      typeof parsed.jti !== 'string' ||
      typeof parsed.correo !== 'string' ||
      typeof parsed.hashCodigo !== 'string' ||
      typeof parsed.sal !== 'string' ||
      typeof parsed.expiraEn !== 'number'
    ) {
      return null;
    }
    return parsed as CargaTokenOtp;
  } catch {
    return null;
  }
}

export function extraerCuerpoJson(req: SolicitudHttpVercel): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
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

export async function procesarEnvioCodigoOtp(
  cuerpo: Record<string, unknown>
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
    const segundosRestantes = Math.ceil(
      (COOLDOWN_ENVIO_MS - (ahora - ultimoEnvio)) / 1000
    );
    return {
      status: 429,
      body: {
        ok: false,
        mensaje: `Espera ${segundosRestantes}s antes de solicitar otro código.`
      }
    };
  }

  const { configurado, proveedor } = obtenerProveedorCorreoActivo();
  const secreto = obtenerSecretoFirmaOtp();
  if (!configurado || !proveedor || !secreto) {
    return {
      status: 503,
      body: {
        ok: false,
        requiereConfiguracionCorreo: true,
        mensaje:
          'El envío de correos aún no está activado en el servidor (falta RESEND_API_KEY o credenciales SMTP en Secretos / Variables de Entorno). Usa uno de tus códigos de emergencia de un solo uso.'
      }
    };
  }

  const codigoTemporal = String(crypto.randomInt(100000, 1000000));
  const sal = crypto.randomBytes(16).toString('hex');
  const hashCodigo = hashearOtp(codigoTemporal, sal);
  const carga: CargaTokenOtp = {
    jti: crypto.randomBytes(12).toString('hex'),
    correo,
    hashCodigo,
    sal,
    expiraEn: ahora + DURACION_CODIGO_MS,
    creadoEn: ahora
  };
  const tokenVerificacion = firmarTokenOtp(carga, secreto);
  const plantilla = construirPlantillaCorreoOtp(nombreJefe, codigoTemporal);

  ultimoEnvioPorCorreo.set(correo, ahora);

  if (proveedor === 'smtp') {
    try {
      const puerto = Number(process.env.SMTP_PORT) || 587;
      const seguro = process.env.SMTP_SECURE === 'true' || puerto === 465;
      const transporte = nodemailer.createTransport({
        host: process.env.SMTP_HOST?.trim(),
        port: puerto,
        secure: seguro,
        requireTLS: !seguro && puerto === 587,
        auth: {
          user: process.env.SMTP_USER?.trim(),
          pass: process.env.SMTP_PASS?.trim()
        }
      });

      const remitenteSmtp =
        process.env.SMTP_FROM_EMAIL?.trim() ||
        `A&M Industrial <${process.env.SMTP_USER?.trim()}>`;

      await transporte.sendMail({
        from: remitenteSmtp,
        to: correo,
        subject: plantilla.asunto,
        text: plantilla.texto,
        html: plantilla.html
      });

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
          mensaje:
            'No se pudo entregar el correo vía SMTP. Revisa tus credenciales SMTP o usa un código de emergencia.'
        }
      };
    }
  }

  const claveResend = process.env.RESEND_API_KEY?.trim() || '';
  const remitente =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'A&M Industrial <onboarding@resend.dev>';

  try {
    const respuestaCorreo = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${claveResend}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: remitente,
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
            ? 'El proveedor Resend bloqueó el envío porque requiere un dominio verificado en RESEND_FROM_EMAIL (o usar el mismo correo de tu cuenta Resend). Usa un código de emergencia o configura SMTP.'
            : 'No se pudo entregar el correo de verificación. Revisa tu RESEND_API_KEY o usa un código de emergencia de un solo uso.'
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
        mensaje:
          'Error de conexión al enviar el correo. Intenta de nuevo o usa un código de emergencia.'
      }
    };
  }
}

export function procesarVerificacionCodigoOtp(
  cuerpo: Record<string, unknown>
): { status: number; body: Record<string, unknown> } {
  limpiarRegistrosExpirados();

  const correo = normalizarCorreo(cuerpo.correo);
  const codigo =
    typeof cuerpo.codigo === 'string' ? cuerpo.codigo.replace(/\s+/g, '') : '';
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

  const secreto = obtenerSecretoFirmaOtp();
  if (!tokenVerificacion || !secreto) {
    return {
      status: 400,
      body: {
        ok: false,
        mensaje: 'No hay un código activo para este correo o ya expiró. Solicita uno nuevo.'
      }
    };
  }

  const registro = verificarYFirmarLecturaToken(tokenVerificacion, secreto);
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

  const hashIngresado = hashearOtp(codigo, registro.sal);
  if (!compararHexSeguro(hashIngresado, registro.hashCodigo)) {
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
