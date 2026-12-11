import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RegistroOtpPendiente {
  hashCodigo: string;
  sal: string;
  expiraEn: number;
  creadoEn: number;
  intentosFallidos: number;
}

const PUERTO = Number(process.env.PORT) || 3000;
const DURACION_CODIGO_MS = 10 * 60 * 1000;
const COOLDOWN_ENVIO_MS = 30 * 1000;
const MAXIMO_INTENTOS_VERIFICACION = 5;

const codigosPendientesPorCorreo = new Map<string, RegistroOtpPendiente>();

function limpiarCodigosExpirados(): void {
  const ahora = Date.now();
  for (const [correo, registro] of codigosPendientesPorCorreo.entries()) {
    if (registro.expiraEn <= ahora) {
      codigosPendientesPorCorreo.delete(correo);
    }
  }
}

function normalizarCorreo(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

function esCorreoValido(correo: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo);
}

function hashearOtp(codigo: string, sal: string): string {
  return crypto.createHash('sha256').update(`${sal}:${codigo}`).digest('hex');
}

function compararHashesSeguro(hashA: string, hashB: string): boolean {
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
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

function obtenerProveedorCorreoActivo(): {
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

async function iniciarServidor(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/jefe/estado-correo', (_req: Request, res: Response) => {
    const estado = obtenerProveedorCorreoActivo();
    res.json({
      ok: true,
      configurado: estado.configurado,
      proveedor: estado.proveedor
    });
  });

  app.post('/api/jefe/enviar-codigo', async (req: Request, res: Response) => {
    limpiarCodigosExpirados();

    const correo = normalizarCorreo(req.body?.correo);
    const nombreJefe =
      typeof req.body?.nombreJefe === 'string' && req.body.nombreJefe.trim()
        ? req.body.nombreJefe.trim()
        : 'Jefe';

    if (!esCorreoValido(correo)) {
      res.status(400).json({
        ok: false,
        mensaje: 'Ingresa un correo electrónico válido para enviar el código.'
      });
      return;
    }

    const existente = codigosPendientesPorCorreo.get(correo);
    const ahora = Date.now();
    if (existente && ahora - existente.creadoEn < COOLDOWN_ENVIO_MS) {
      const segundosRestantes = Math.ceil(
        (COOLDOWN_ENVIO_MS - (ahora - existente.creadoEn)) / 1000
      );
      res.status(429).json({
        ok: false,
        mensaje: `Espera ${segundosRestantes}s antes de solicitar otro código.`
      });
      return;
    }

    const { configurado, proveedor } = obtenerProveedorCorreoActivo();
    if (!configurado || !proveedor) {
      res.status(503).json({
        ok: false,
        requiereConfiguracionCorreo: true,
        mensaje:
          'El envío de correos aún no está activado en el servidor (falta RESEND_API_KEY o credenciales SMTP en Secretos). Usa uno de tus códigos de emergencia de un solo uso.'
      });
      return;
    }

    const codigoTemporal = String(crypto.randomInt(100000, 1000000));
    const sal = crypto.randomBytes(16).toString('hex');
    const hashCodigo = hashearOtp(codigoTemporal, sal);

    codigosPendientesPorCorreo.set(correo, {
      hashCodigo,
      sal,
      expiraEn: ahora + DURACION_CODIGO_MS,
      creadoEn: ahora,
      intentosFallidos: 0
    });

    const plantilla = construirPlantillaCorreoOtp(nombreJefe, codigoTemporal);

    if (proveedor === 'smtp') {
      try {
        const puerto = Number(process.env.SMTP_PORT) || 587;
        const seguro =
          process.env.SMTP_SECURE === 'true' || puerto === 465;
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

        res.json({
          ok: true,
          mensaje: 'Código enviado correctamente a tu correo.'
        });
        return;
      } catch {
        codigosPendientesPorCorreo.delete(correo);
        res.status(502).json({
          ok: false,
          mensaje:
            'No se pudo entregar el correo vía SMTP. Revisa tus credenciales SMTP en Secretos o usa un código de emergencia.'
        });
        return;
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
        codigosPendientesPorCorreo.delete(correo);

        const esRestriccionSandbox =
          respuestaCorreo.status === 403 ||
          detalle.includes('testing emails') ||
          detalle.includes('verify a domain');

        res.status(502).json({
          ok: false,
          mensaje: esRestriccionSandbox
            ? 'El proveedor Resend bloqueó el envío porque requiere un dominio verificado en RESEND_FROM_EMAIL (o usar el mismo correo de tu cuenta Resend). Usa un código de emergencia o configura SMTP.'
            : 'No se pudo entregar el correo de verificación. Revisa tu RESEND_API_KEY o usa un código de emergencia de un solo uso.'
        });
        return;
      }

      res.json({
        ok: true,
        mensaje: 'Código enviado correctamente a tu correo.'
      });
    } catch {
      codigosPendientesPorCorreo.delete(correo);
      res.status(502).json({
        ok: false,
        mensaje:
          'Error de conexión al enviar el correo. Intenta de nuevo o usa un código de emergencia.'
      });
    }
  });

  app.post('/api/jefe/verificar-codigo', (req: Request, res: Response) => {
    limpiarCodigosExpirados();

    const correo = normalizarCorreo(req.body?.correo);
    const codigo =
      typeof req.body?.codigo === 'string' ? req.body.codigo.replace(/\s+/g, '') : '';

    if (!esCorreoValido(correo) || !/^\d{6}$/.test(codigo)) {
      res.status(400).json({
        ok: false,
        mensaje: 'Ingresa el código de verificación de 6 dígitos.'
      });
      return;
    }

    const registro = codigosPendientesPorCorreo.get(correo);
    if (!registro) {
      res.status(400).json({
        ok: false,
        mensaje: 'No hay un código activo para este correo o ya expiró. Solicita uno nuevo.'
      });
      return;
    }

    if (Date.now() > registro.expiraEn) {
      codigosPendientesPorCorreo.delete(correo);
      res.status(400).json({
        ok: false,
        mensaje: 'El código temporal expiró. Solicita uno nuevo.'
      });
      return;
    }

    if (registro.intentosFallidos >= MAXIMO_INTENTOS_VERIFICACION) {
      codigosPendientesPorCorreo.delete(correo);
      res.status(429).json({
        ok: false,
        mensaje: 'Demasiados intentos fallidos. Solicita un nuevo código temporal.'
      });
      return;
    }

    const hashIngresado = hashearOtp(codigo, registro.sal);
    if (!compararHashesSeguro(hashIngresado, registro.hashCodigo)) {
      registro.intentosFallidos += 1;
      const restantes = MAXIMO_INTENTOS_VERIFICACION - registro.intentosFallidos;
      if (restantes <= 0) {
        codigosPendientesPorCorreo.delete(correo);
      }
      res.status(401).json({
        ok: false,
        mensaje:
          restantes > 0
            ? `Código incorrecto. Te quedan ${restantes} intento${restantes === 1 ? '' : 's'}.`
            : 'Demasiados intentos fallidos. Solicita un nuevo código temporal.'
      });
      return;
    }

    // Código de un solo uso: invalidar inmediatamente tras verificar
    codigosPendientesPorCorreo.delete(correo);
    res.json({ ok: true, verificado: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: crearServidorVite } = await import('vite');
    const vite = await crearServidorVite({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa'
    });
    app.use((_req, res, next) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate'
      );
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      next();
    });
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript');
      res.send(`
const hojasEstilo = new Map();

export function updateStyle(id, contenido) {
  let etiqueta = hojasEstilo.get(id);
  if (!etiqueta) {
    etiqueta = document.createElement('style');
    etiqueta.setAttribute('type', 'text/css');
    etiqueta.setAttribute('data-vite-dev-id', id);
    etiqueta.textContent = contenido;
    document.head.appendChild(etiqueta);
    hojasEstilo.set(id, etiqueta);
  } else {
    etiqueta.textContent = contenido;
  }
}

export function removeStyle(id) {
  const etiqueta = hojasEstilo.get(id);
  if (etiqueta) {
    etiqueta.remove();
    hojasEstilo.delete(id);
  }
}

export function injectQuery(url) {
  return url;
}

export function createHotContext() {
  const ctx = {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {}
  };
  return ctx;
}

export class ErrorOverlay {
  constructor() {}
  close() {}
}
      `.trim());
    });
    app.use(vite.middlewares);
  } else {
    const carpetaDist = path.resolve(__dirname, 'dist');
    app.use(express.static(carpetaDist));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(carpetaDist, 'index.html'));
    });
  }

  app.listen(PUERTO, '0.0.0.0', () => {
    console.log(`Servidor A&M Industrial escuchando en puerto ${PUERTO}`);
  });
}

void iniciarServidor();
