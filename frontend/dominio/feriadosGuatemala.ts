/**
 * @fileoverview Catálogo y detección automática de feriados / asuetos oficiales de Guatemala.
 * Incluye asuetos fijos nacionales y cálculo astronómico de Semana Santa (Jueves, Viernes y Sábado Santo).
 */

/** Definición de un día de asueto oficial en Guatemala */
export interface FeriadoGuatemala {
  /** Fecha en formato ISO YYYY-MM-DD */
  fechaIso: string;
  /** Nombre oficial del asueto o festividad */
  nombre: string;
  /** Indica si es fecha fija anual o móvil por Semana Santa */
  tipo: 'fijo' | 'movil';
}

/** Asuetos nacionales con fecha fija en el calendario guatemalteco (MM-DD) */
const ASUETOS_FIJOS_GUATEMALA: ReadonlyArray<{ mesDia: string; nombre: string }> = [
  { mesDia: '01-01', nombre: 'Año Nuevo' },
  { mesDia: '05-01', nombre: 'Día Internacional del Trabajo' },
  { mesDia: '06-30', nombre: 'Día del Ejército' },
  { mesDia: '09-15', nombre: 'Día de la Independencia de Guatemala' },
  { mesDia: '10-20', nombre: 'Conmemoración de la Revolución de 1944' },
  { mesDia: '11-01', nombre: 'Día de Todos los Santos' },
  { mesDia: '12-25', nombre: 'Navidad' }
];

/**
 * Convierte un objeto Date local a cadena ISO YYYY-MM-DD.
 * @param fecha Objeto Date a serializar.
 * @returns Cadena en formato YYYY-MM-DD.
 */
function serializarFechaIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Calcula la fecha del Domingo de Pascua gregoriano para cualquier año (algoritmo de Meeus/Jones/Butcher).
 * @param anio Año calendario de cuatro dígitos.
 * @returns Fecha local correspondiente al Domingo de Resurrección.
 */
export function calcularDomingoPascua(anio: number): Date {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31); // 3 = Marzo, 4 = Abril
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anio, mes - 1, dia);
}

/**
 * Genera el listado completo de asuetos oficiales nacionales de Guatemala para un año dado.
 * @param anio Año calendario a consultar.
 * @returns Lista ordenada de FeriadoGuatemala para ese año.
 */
export function obtenerCatalogoFeriadosAnio(anio: number): FeriadoGuatemala[] {
  const resultado: FeriadoGuatemala[] = ASUETOS_FIJOS_GUATEMALA.map((item) => ({
    fechaIso: `${anio}-${item.mesDia}`,
    nombre: item.nombre,
    tipo: 'fijo'
  }));

  const pascua = calcularDomingoPascua(anio);
  const desplazamientosSemanaSanta: ReadonlyArray<{ diasAntes: number; nombre: string }> = [
    { diasAntes: 3, nombre: 'Jueves Santo (Semana Santa)' },
    { diasAntes: 2, nombre: 'Viernes Santo (Semana Santa)' },
    { diasAntes: 1, nombre: 'Sábado Santo (Semana Santa)' }
  ];

  for (const diaSanto of desplazamientosSemanaSanta) {
    const fecha = new Date(pascua);
    fecha.setDate(fecha.getDate() - diaSanto.diasAntes);
    resultado.push({
      fechaIso: serializarFechaIso(fecha),
      nombre: diaSanto.nombre,
      tipo: 'movil'
    });
  }

  return resultado.sort((primero, segundo) => primero.fechaIso.localeCompare(segundo.fechaIso));
}

/**
 * Verifica si una fecha ISO (YYYY-MM-DD) corresponde a un feriado oficial en Guatemala.
 * @param fechaIso Fecha a validar en formato YYYY-MM-DD.
 * @returns Objeto FeriadoGuatemala si la fecha es asueto nacional, o `null` en caso contrario.
 */
export function obtenerFeriadoGuatemala(fechaIso: string): FeriadoGuatemala | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) return null;
  const anio = Number(fechaIso.slice(0, 4));
  if (!Number.isFinite(anio)) return null;
  const catalogo = obtenerCatalogoFeriadosAnio(anio);
  return catalogo.find((feriado) => feriado.fechaIso === fechaIso) || null;
}
