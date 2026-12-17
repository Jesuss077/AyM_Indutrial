/**
 * @fileoverview Módulo criptográfico y de persistencia para recuperación exclusiva del rol Jefe.
 * - Solo el Jefe (`rol === 'patron'`) puede configurar correo (iCloud/iPhone) y códigos de emergencia.
 * - No almacena ninguna contraseña maestra visible ni códigos de emergencia en texto plano:
 *   únicamente persiste hashes SHA-256 de códigos de un solo uso.
 * - Ningún Administrador o Trabajador tiene acceso a estas credenciales ni a la recuperación del Jefe.
 */

export interface RegistroCodigoEmergencia {
  id: string;
  hash: string;
  usado: boolean;
  usadoEn?: string;
}

export interface ConfiguracionSeguridadJefe {
  idJefe: string;
  correoRecuperacion: string;
  codigosEmergencia: RegistroCodigoEmergencia[];
  configuradoEn: string;
  actualizadoEn: string;
}

const CLAVE_SEGURIDAD_JEFE = 'aym_seguridad_jefe_v1';
const ALFABETO_CODIGO_EMERGENCIA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function leerMapaSeguridad(): Record<string, ConfiguracionSeguridadJefe> {
  try {
    const bruto = window.localStorage.getItem(CLAVE_SEGURIDAD_JEFE);
    if (!bruto) return {};
    const parsed = JSON.parse(bruto) as Record<string, ConfiguracionSeguridadJefe>;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function guardarMapaSeguridad(mapa: Record<string, ConfiguracionSeguridadJefe>): void {
  try {
    window.localStorage.setItem(CLAVE_SEGURIDAD_JEFE, JSON.stringify(mapa));
  } catch {
    // Silencioso si el almacenamiento local del navegador supera su límite o está bloqueado
  }
}

export function normalizarCorreoRecuperacion(correo: string): string {
  return correo.trim().toLowerCase();
}

export function esCorreoValido(correo: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizarCorreoRecuperacion(correo));
}

export function esCorreoAppleIPhone(correo: string): boolean {
  const limpio = normalizarCorreoRecuperacion(correo);
  return (
    limpio.endsWith('@icloud.com') ||
    limpio.endsWith('@me.com') ||
    limpio.endsWith('@mac.com')
  );
}

export function enmascararCorreo(correo: string): string {
  const limpio = normalizarCorreoRecuperacion(correo);
  const partes = limpio.split('@');
  if (partes.length !== 2) return '***';
  const [usuario, dominio] = partes;
  if (usuario.length <= 2) {
    return `${usuario[0] || '*'}***@${dominio}`;
  }
  return `${usuario[0]}***${usuario[usuario.length - 1]}@${dominio}`;
}

function normalizarCodigoEmergenciaParaHash(codigo: string): string {
  const limpio = codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (limpio.length === 8) {
    return `AYM${limpio}`;
  }
  return limpio;
}

export async function hashearTextoSha256(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const digest = await window.crypto.subtle.digest('SHA-256', datos);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function generarCaracterSeguro(): string {
  const arreglo = new Uint32Array(1);
  window.crypto.getRandomValues(arreglo);
  return ALFABETO_CODIGO_EMERGENCIA[arreglo[0] % ALFABETO_CODIGO_EMERGENCIA.length];
}

function construirCodigoEmergenciaLegible(): string {
  const bloque1 = Array.from({ length: 4 }, generarCaracterSeguro).join('');
  const bloque2 = Array.from({ length: 4 }, generarCaracterSeguro).join('');
  return `AYM-${bloque1}-${bloque2}`;
}

/**
 * Genera un lote de códigos de emergencia de un solo uso y devuelve los códigos planos
 * (para mostrar UNA sola vez al Jefe y guardarlos fuera del sistema) junto a sus hashes SHA-256.
 */
export async function generarLoteCodigosEmergencia(cantidad = 6): Promise<{
  codigosPlanos: string[];
  registrosHash: RegistroCodigoEmergencia[];
}> {
  const codigosPlanos: string[] = [];
  const registrosHash: RegistroCodigoEmergencia[] = [];
  const generados = new Set<string>();

  while (codigosPlanos.length < cantidad) {
    const codigo = construirCodigoEmergenciaLegible();
    if (generados.has(codigo)) continue;
    generados.add(codigo);
    const hash = await hashearTextoSha256(normalizarCodigoEmergenciaParaHash(codigo));
    codigosPlanos.push(codigo);
    registrosHash.push({
      id: `emg-${Date.now()}-${codigosPlanos.length}`,
      hash,
      usado: false
    });
  }

  return { codigosPlanos, registrosHash };
}

export function obtenerConfigSeguridadJefe(
  idJefe: string
): ConfiguracionSeguridadJefe | null {
  const mapa = leerMapaSeguridad();
  return mapa[idJefe] || null;
}

export function guardarConfigSeguridadJefe(config: ConfiguracionSeguridadJefe): void {
  const mapa = leerMapaSeguridad();
  mapa[config.idJefe] = config;
  guardarMapaSeguridad(mapa);
}

export function eliminarConfigSeguridadJefe(idJefe: string): void {
  const mapa = leerMapaSeguridad();
  if (!(idJefe in mapa)) return;
  delete mapa[idJefe];
  guardarMapaSeguridad(mapa);
}

export function contarCodigosEmergenciaDisponibles(
  config: ConfiguracionSeguridadJefe | null
): number {
  if (!config) return 0;
  return config.codigosEmergencia.filter((item) => !item.usado).length;
}

export function tieneSeguridadJefeConfigurada(idJefe: string): boolean {
  const config = obtenerConfigSeguridadJefe(idJefe);
  if (!config) return false;
  return (
    esCorreoValido(config.correoRecuperacion) &&
    config.codigosEmergencia.length > 0
  );
}

/**
 * Verifica un código de emergencia de un solo uso contra los hashes SHA-256 guardados.
 * Si coincide con un código activo, lo marca como usado inmediatamente e impide reutilizarlo.
 */
export async function verificarYConsumirCodigoEmergencia(
  idJefe: string,
  codigoIngresado: string
): Promise<{ valido: boolean; restantes: number; mensaje?: string }> {
  const config = obtenerConfigSeguridadJefe(idJefe);
  if (!config) {
    return {
      valido: false,
      restantes: 0,
      mensaje: 'Esta cuenta de Jefe aún no tiene códigos de emergencia configurados.'
    };
  }

  const normalizado = normalizarCodigoEmergenciaParaHash(codigoIngresado);
  if (!normalizado || normalizado.length < 10) {
    return {
      valido: false,
      restantes: contarCodigosEmergenciaDisponibles(config),
      mensaje: 'Ingresa el código completo con el formato AYM-XXXX-XXXX.'
    };
  }

  const hashIngresado = await hashearTextoSha256(normalizado);
  const indice = config.codigosEmergencia.findIndex(
    (item) => !item.usado && item.hash === hashIngresado
  );

  if (indice < 0) {
    const fueUsadoAntes = config.codigosEmergencia.some(
      (item) => item.usado && item.hash === hashIngresado
    );
    return {
      valido: false,
      restantes: contarCodigosEmergenciaDisponibles(config),
      mensaje: fueUsadoAntes
        ? 'Ese código de emergencia ya fue utilizado anteriormente (es de un solo uso).'
        : 'Código de emergencia inválido. Verifica los caracteres e inténtalo de nuevo.'
    };
  }

  const marca = new Date().toISOString();
  const actualizados = config.codigosEmergencia.map((item, idx) =>
    idx === indice ? { ...item, usado: true, usadoEn: marca } : item
  );

  const nuevaConfig: ConfiguracionSeguridadJefe = {
    ...config,
    codigosEmergencia: actualizados,
    actualizadoEn: marca
  };
  guardarConfigSeguridadJefe(nuevaConfig);

  return {
    valido: true,
    restantes: contarCodigosEmergenciaDisponibles(nuevaConfig)
  };
}
