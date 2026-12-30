/**
 * @fileoverview Gestión de tokens Bearer firmados (HMAC-SHA256) con Web Crypto estándar.
 * Funciona idénticamente en Node.js/Express, Cloudflare Pages Functions y Vercel.
 * El secreto se lee desde variables de entorno o usa una clave aleatoria efímera en memoria.
 */

import { leerEntornoServidor, type MapaEntorno } from '../config/entorno.ts';

export type RolSesion = 'patron' | 'administrador' | 'trabajador';

export interface CargaSesionUsuario {
  sub: string;
  usuario: string;
  nombre: string;
  rol: RolSesion;
  exp: number;
}

const DURACION_SESION_MS = 12 * 60 * 60 * 1000;
const codificador = new TextEncoder();
const decodificador = new TextDecoder();

let secretoEfimeroEnMemoria: string | null = null;

function obtenerSecretoSesion(env: MapaEntorno = process.env): string {
  const explicito = typeof env.SESSION_SECRET === 'string' ? env.SESSION_SECRET.trim() : '';
  if (explicito && !explicito.startsWith('MY_')) return explicito;

  const cfg = leerEntornoServidor(env);
  if (cfg.otpSecretExplicito) return cfg.otpSecretExplicito;
  if (cfg.supabaseServiceRoleKey) return cfg.supabaseServiceRoleKey;

  if (!secretoEfimeroEnMemoria) {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    secretoEfimeroEnMemoria = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return secretoEfimeroEnMemoria;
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

function compararConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function firmarHmac(datos: string, secreto: string): Promise<string> {
  const llave = await globalThis.crypto.subtle.importKey(
    'raw',
    codificador.encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const firma = await globalThis.crypto.subtle.sign('HMAC', llave, codificador.encode(datos));
  return bytesABase64Url(new Uint8Array(firma));
}

export async function firmarTokenSesion(
  datosUsuario: Omit<CargaSesionUsuario, 'exp'>,
  env: MapaEntorno = process.env
): Promise<string> {
  const carga: CargaSesionUsuario = {
    ...datosUsuario,
    exp: Date.now() + DURACION_SESION_MS
  };
  const payload = bytesABase64Url(codificador.encode(JSON.stringify(carga)));
  const firma = await firmarHmac(payload, obtenerSecretoSesion(env));
  return `${payload}.${firma}`;
}

export async function verificarTokenSesion(
  token: string,
  env: MapaEntorno = process.env
): Promise<CargaSesionUsuario | null> {
  const partes = token.split('.');
  if (partes.length !== 2 || !partes[0] || !partes[1]) return null;

  const [payload, firmaRecibida] = partes;
  const firmaEsperada = await firmarHmac(payload, obtenerSecretoSesion(env));
  if (!compararConstante(firmaRecibida, firmaEsperada)) return null;

  try {
    const parsed = JSON.parse(decodificador.decode(base64UrlABytes(payload))) as Partial<CargaSesionUsuario>;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.usuario !== 'string' ||
      typeof parsed.nombre !== 'string' ||
      (parsed.rol !== 'patron' && parsed.rol !== 'administrador' && parsed.rol !== 'trabajador') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed as CargaSesionUsuario;
  } catch {
    return null;
  }
}

export function extraerTokenBearerDesdeEncabezado(autorizacion: string | null | undefined): string {
  if (!autorizacion) return '';
  const match = autorizacion.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}
