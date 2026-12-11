import { MonedaPlanilla, PeriodoCatorcenal } from '../tipos';

/**
 * @fileoverview Utilidades puras de fechas, formatos locales y períodos catorcenales de 14 días.
 * Ancladas al calendario oficial de lunes a domingo con avance automático cada 14 días.
 */

/** Nombres completos de los días de la semana en español (índice 0 = Domingo) */
export const DIAS_SEMANA_ESPANOL: readonly string[] = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado'
];

/** Abreviaturas estándar de tres letras para los días de la semana */
export const DIAS_CORTOS_ESPANOL: readonly string[] = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** Nombres completos de los meses del año en español */
export const MESES_ESPANOL: readonly string[] = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

/** Abreviaturas de tres letras para los meses en español */
export const MESES_CORTOS_ESPANOL: readonly string[] = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
];

/** Fecha ancla oficial de inicio de catorcena (Lunes 02 de noviembre de 2026) */
const ANIO_ANCLA = 2026;
const MES_ANCLA = 10; // Noviembre en base 0
const DIA_ANCLA = 2;
const MILISEGUNDOS_POR_DIA = 86_400_000;
const LONGITUD_CATORCENA = 14;

/**
 * Convierte un objeto Date local a cadena ISO YYYY-MM-DD evitando desfases de zona horaria.
 * @param fecha Objeto Date local a serializar.
 * @returns Cadena en formato YYYY-MM-DD.
 */
function convertirAFechaIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Retorna la fecha local vigente del dispositivo en formato ISO YYYY-MM-DD.
 * @param fechaReferencia Fecha opcional para pruebas deterministas.
 * @returns Fecha actual en formato YYYY-MM-DD.
 */
export function obtenerFechaHoyIsoLocal(fechaReferencia: Date = new Date()): string {
  return convertirAFechaIso(fechaReferencia);
}

/**
 * Construye un objeto PeriodoCatorcenal completo a partir de la fecha inicial de un lunes.
 * @param fechaInicio Objeto Date correspondiente al primer día de la catorcena.
 * @returns Estructura PeriodoCatorcenal con rango de 14 días y etiqueta formateada.
 */
export function construirCatorcenaDesdeInicio(fechaInicio: Date): PeriodoCatorcenal {
  const inicioLimpio = new Date(
    fechaInicio.getFullYear(),
    fechaInicio.getMonth(),
    fechaInicio.getDate()
  );
  const fechaFin = new Date(inicioLimpio);
  fechaFin.setDate(fechaFin.getDate() + (LONGITUD_CATORCENA - 1));

  const inicioCadena = convertirAFechaIso(inicioLimpio);
  const finCadena = convertirAFechaIso(fechaFin);

  const diaInicio = String(inicioLimpio.getDate()).padStart(2, '0');
  const mesInicio = MESES_CORTOS_ESPANOL[inicioLimpio.getMonth()];
  const diaFin = String(fechaFin.getDate()).padStart(2, '0');
  const mesFin = MESES_CORTOS_ESPANOL[fechaFin.getMonth()];

  return {
    id: `periodo-${inicioCadena}`,
    fechaInicio: inicioCadena,
    fechaFin: finCadena,
    etiqueta: `${DIAS_SEMANA_ESPANOL[inicioLimpio.getDay()]} ${diaInicio} ${mesInicio} - ${DIAS_SEMANA_ESPANOL[fechaFin.getDay()]} ${diaFin} ${mesFin} ${fechaFin.getFullYear()}`
  };
}

/**
 * Calcula automáticamente el período catorcenal vigente para una fecha de referencia.
 * Al avanzar al día 15, cambia automáticamente al siguiente bloque de 14 días.
 * @param fechaReferencia Fecha a evaluar (por defecto la fecha actual).
 * @returns Período catorcenal activo.
 */
export function obtenerCatorcenaActual(fechaReferencia: Date = new Date()): PeriodoCatorcenal {
  const anclaUtc = Date.UTC(ANIO_ANCLA, MES_ANCLA, DIA_ANCLA);
  const referenciaUtc = Date.UTC(
    fechaReferencia.getFullYear(),
    fechaReferencia.getMonth(),
    fechaReferencia.getDate()
  );

  const diferenciaDias = Math.floor((referenciaUtc - anclaUtc) / MILISEGUNDOS_POR_DIA);
  const indicePeriodo = Math.floor(diferenciaDias / LONGITUD_CATORCENA);

  const fechaInicio = new Date(ANIO_ANCLA, MES_ANCLA, DIA_ANCLA);
  fechaInicio.setDate(fechaInicio.getDate() + indicePeriodo * LONGITUD_CATORCENA);

  return construirCatorcenaDesdeInicio(fechaInicio);
}

/**
 * Genera el período por defecto utilizando la fecha actual del sistema.
 * @returns Período catorcenal en curso.
 */
export function obtenerCatorcenaPorDefecto(): PeriodoCatorcenal {
  return obtenerCatorcenaActual(new Date());
}

/**
 * Dada una fecha de inicio YYYY-MM-DD, retorna los 14 días consecutivos en formato ISO.
 * @param fechaInicioIso Fecha de arranque del bloque catorcenal.
 * @returns Arreglo ordenado de 14 cadenas YYYY-MM-DD.
 */
export function obtener14DiasDeCatorcena(fechaInicioIso: string): string[] {
  const partes = fechaInicioIso.split('-').map(Number);
  const [anio, mes, dia] = partes;
  const esValida =
    partes.length === 3 &&
    Number.isFinite(anio) &&
    Number.isFinite(mes) &&
    Number.isFinite(dia);
  const cursor = esValida ? new Date(anio, mes - 1, dia) : new Date();
  if (Number.isNaN(cursor.getTime())) {
    return [];
  }
  const listaDias: string[] = [];

  for (let indice = 0; indice < LONGITUD_CATORCENA; indice++) {
    listaDias.push(convertirAFechaIso(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return listaDias;
}

/**
 * Formatea una fecha ISO YYYY-MM-DD para lectura humana en español.
 * @param fechaIso Fecha en formato YYYY-MM-DD.
 * @returns Objeto con nombre del día, formato largo y formato corto.
 */
export function formatearFechaHumana(fechaIso: string): {
  nombreDia: string;
  formatoLargo: string;
  formatoCorto: string;
} {
  const partes = String(fechaIso || '').split('-').map(Number);
  const [anio, mes, dia] = partes;
  const fecha =
    partes.length === 3 &&
    Number.isFinite(anio) &&
    Number.isFinite(mes) &&
    Number.isFinite(dia)
      ? new Date(anio, mes - 1, dia)
      : new Date(NaN);

  if (Number.isNaN(fecha.getTime())) {
    const respaldo = fechaIso || '-';
    return {
      nombreDia: '',
      formatoCorto: respaldo,
      formatoLargo: respaldo
    };
  }

  const nombreDia = DIAS_SEMANA_ESPANOL[fecha.getDay()] || '';
  const mesCorto = MESES_CORTOS_ESPANOL[fecha.getMonth()] || '';
  return {
    nombreDia,
    formatoCorto: `${nombreDia} ${dia}`,
    formatoLargo: `${nombreDia} ${dia} de ${mesCorto}`
  };
}

/**
 * Desplaza un período catorcenal exactamente 14 días hacia atrás o adelante.
 * @param catorcenaActual Período base desde el cual desplazarse.
 * @param direccion Dirección del desplazamiento ('anterior' o 'siguiente').
 * @returns Nuevo objeto PeriodoCatorcenal desplazado.
 */
export function desplazarCatorcena(
  catorcenaActual: PeriodoCatorcenal,
  direccion: 'anterior' | 'siguiente'
): PeriodoCatorcenal {
  const [anio, mes, dia] = catorcenaActual.fechaInicio.split('-').map(Number);
  const fechaInicio = new Date(anio, mes - 1, dia);
  fechaInicio.setDate(
    fechaInicio.getDate() + (direccion === 'siguiente' ? LONGITUD_CATORCENA : -LONGITUD_CATORCENA)
  );
  return construirCatorcenaDesdeInicio(fechaInicio);
}

/**
 * Formatea montos monetarios con separadores guatemaltecos y dos decimales.
 * @param monto Valor numérico a formatear.
 * @param moneda Símbolo monetario ('Q' por defecto).
 * @returns Cadena monetaria formateada (ej. "Q 937.50").
 */
export function formatearMoneda(monto: number, moneda: MonedaPlanilla = 'Q'): string {
  const montoSeguro = Number.isFinite(monto) ? monto : 0;
  const textoFormateado = montoSeguro.toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `${moneda} ${textoFormateado}`;
}

/**
 * Formatea la fecha y hora local actual en DD/MM/YYYY HH:mm para auditoría de movimientos.
 */
export function formatearMarcaAuditoria(fecha: Date = new Date()): string {
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${anio} ${horas}:${minutos}`;
}
