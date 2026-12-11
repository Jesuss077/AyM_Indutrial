import { DescuentoPlanilla, Empleado, RegistroDiario } from '../tipos';
import { obtenerDiasPagadosRegistro } from './motorReglasTurnos';

/**
 * @fileoverview Módulo único y consolidado de cálculo salarial y planilla catorcenal.
 * Regla empresarial: Salario Diario = Mensual / 24; Hora Ordinaria y Extra = Diario / 8 (1.0x).
 * Consolida en un solo módulo toda la lógica aritmética salarial para evitar duplicación (ISO/IEC 25010).
 */

/** Base oficial de días para dividir el salario mensual */
export const DIAS_BASE_MENSUAL = 24;

/** Cantidad oficial de horas ordinarias equivalentes por jornada */
export const HORAS_JORNADA_ORDINARIA = 8;

/** Factor oficial para pago de hora extra normal */
export const FACTOR_HORA_EXTRA_NORMAL = 1.0;

/** Desglose salarial derivado para un trabajador en el período catorcenal */
export interface EstadisticasPeriodoTrabajador {
  /** Total de días pagados acumulados (incluye días dobles ×2 y emergencias) */
  cantidadDias: number;
  /** Total de horas ordinarias equivalentes */
  horasOrdinarias: number;
  /** Total de horas extra normales */
  horasExtra: number;
  /** Total devengado por jornadas base y dobles */
  pagoRegular: number;
  /** Total devengado por horas extra */
  pagoHorasExtra: number;
  /** Total neto a recibir en la catorcena */
  totalAPagar: number;
}

/** Ganancias desglosadas de un único registro diario */
export interface GananciaDiaRegistro {
  diasPagados: number;
  horasOrdinarias: number;
  horasExtra: number;
  pagoRegular: number;
  pagoHorasExtra: number;
  subtotal: number;
}

/**
 * Calcula salario diario a partir del salario mensual (/ 24 días).
 * @param salarioMensual Salario mensual en Quetzales.
 * @returns Salario diario redondeado a 3 decimales.
 */
export function calcularDiarioDesdeMensual(salarioMensual: number): number {
  if (!Number.isFinite(salarioMensual) || salarioMensual <= 0) return 0;
  return Number((salarioMensual / DIAS_BASE_MENSUAL).toFixed(3));
}

/**
 * Calcula salario mensual equivalente a partir del salario diario (* 24 días).
 * @param salarioDiario Salario diario en Quetzales.
 * @returns Salario mensual redondeado a 2 decimales.
 */
export function calcularMensualDesdeDiario(salarioDiario: number): number {
  if (!Number.isFinite(salarioDiario) || salarioDiario <= 0) return 0;
  return Number((salarioDiario * DIAS_BASE_MENSUAL).toFixed(2));
}

/**
 * Calcula la tarifa por hora ordinaria y hora extra a partir del salario diario (/ 8 horas).
 * @param salarioDiario Salario diario en Quetzales.
 * @returns Valor por hora con 4 decimales de precisión para evitar drift acumulado.
 */
export function calcularTarifaHoraDesdeDiario(salarioDiario: number): number {
  if (!Number.isFinite(salarioDiario) || salarioDiario <= 0) return 0;
  return Number((salarioDiario / HORAS_JORNADA_ORDINARIA).toFixed(4));
}

/**
 * Limpia y normaliza cadenas numéricas decimales ingresadas por el usuario
 * eliminando caracteres no numéricos y ceros iniciales residuales.
 * @param valorCrudo Cadena ingresada desde un campo de formulario.
 * @returns Cadena decimal limpia y segura para conversión numérica.
 */
export function limpiarEntradaDecimal(valorCrudo: string): string {
  let limpio = valorCrudo.replace(/[^0-9.]/g, '');
  const partes = limpio.split('.');
  if (partes.length > 2) {
    limpio = `${partes[0]}.${partes.slice(1).join('')}`;
  }
  if (limpio.length > 1 && limpio.startsWith('0') && limpio[1] !== '.') {
    limpio = limpio.replace(/^0+/, '');
  }
  return limpio;
}

/**
 * Calcula el pago devengado de un registro diario individual respetando días normales/dobles
 * y horas extra normales (1.0x).
 * @param trabajador Entidad Empleado evaluada.
 * @param registro Registro diario correspondiente a la fecha (opcional).
 * @returns Desglose económico exacto del día.
 */
export function calcularGananciaRegistroDiario(
  trabajador: Empleado,
  registro?: RegistroDiario
): GananciaDiaRegistro {
  if (!registro || registro.estado !== 'laborado') {
    return {
      diasPagados: 0,
      horasOrdinarias: 0,
      horasExtra: 0,
      pagoRegular: 0,
      pagoHorasExtra: 0,
      subtotal: 0
    };
  }

  const tarifaHora =
    Number.isFinite(trabajador.tarifaPorHora) && trabajador.tarifaPorHora > 0
      ? trabajador.tarifaPorHora
      : 0;
  const salarioDiario =
    Number.isFinite(trabajador.salarioDiario) && (trabajador.salarioDiario ?? 0) > 0
      ? (trabajador.salarioDiario as number)
      : tarifaHora * HORAS_JORNADA_ORDINARIA;
  const multiplicadorExtra =
    Number.isFinite(trabajador.multiplicadorHoraExtra) && trabajador.multiplicadorHoraExtra > 0
      ? trabajador.multiplicadorHoraExtra
      : FACTOR_HORA_EXTRA_NORMAL;
  const tarifaHoraExtra = tarifaHora * multiplicadorExtra;

  const diasPagados = Math.max(0, obtenerDiasPagadosRegistro(registro));
  const horasOrdinarias = Math.max(
    0,
    Number.isFinite(registro.horasOrdinarias)
      ? registro.horasOrdinarias
      : diasPagados * HORAS_JORNADA_ORDINARIA
  );
  const horasExtra = Math.max(
    0,
    Number.isFinite(registro.horasExtra) ? registro.horasExtra : 0
  );

  // Si horasOrdinarias equivale exactamente a diasPagados * 8, usar salarioDiario evita deriva de decimales
  const pagoRegular =
    Math.abs(horasOrdinarias - diasPagados * HORAS_JORNADA_ORDINARIA) < 0.01
      ? diasPagados * salarioDiario
      : horasOrdinarias * tarifaHora;
  const pagoHorasExtra = horasExtra * tarifaHoraExtra;
  const subtotal = Math.max(0, pagoRegular + pagoHorasExtra);

  return {
    diasPagados,
    horasOrdinarias,
    horasExtra,
    pagoRegular,
    pagoHorasExtra,
    subtotal
  };
}

/**
 * Calcula el resumen devengado por un operario en una lista específica de 14 días catorcenales.
 * @param trabajador Colaborador evaluado.
 * @param diasCatorcena Arreglo de 14 fechas ISO del período.
 * @param registrosDiarios Colección completa de registros diarios disponibles.
 * @returns EstadisticasPeriodoTrabajador consolidadas para el período.
 */
export function calcularEstadisticasPeriodoTrabajador(
  trabajador: Empleado,
  diasCatorcena: readonly string[],
  registrosDiarios: readonly RegistroDiario[]
): EstadisticasPeriodoTrabajador {
  let cantidadDias = 0;
  let horasOrdinarias = 0;
  let horasExtra = 0;
  let pagoRegular = 0;
  let pagoHorasExtra = 0;

  for (const fechaIso of diasCatorcena) {
    const registro = registrosDiarios.find(
      (elemento) => elemento.idEmpleado === trabajador.id && elemento.fecha === fechaIso
    );
    if (registro && registro.estado === 'laborado') {
      const gananciaDia = calcularGananciaRegistroDiario(trabajador, registro);
      cantidadDias += gananciaDia.diasPagados;
      horasOrdinarias += gananciaDia.horasOrdinarias;
      horasExtra += gananciaDia.horasExtra;
      pagoRegular += gananciaDia.pagoRegular;
      pagoHorasExtra += gananciaDia.pagoHorasExtra;
    }
  }

  const totalAPagar = pagoRegular + pagoHorasExtra;

  return {
    cantidadDias,
    horasOrdinarias,
    horasExtra,
    pagoRegular,
    pagoHorasExtra,
    totalAPagar
  };
}

/**
 * Suma el monto total de descuentos asignados por administración a un trabajador
 * dentro de los 14 días de una catorcena.
 * @param idEmpleado Identificador del trabajador evaluado.
 * @param diasCatorcena Arreglo de 14 fechas ISO del período.
 * @param descuentos Catálogo completo de descuentos registrados.
 * @returns Total acumulado de deducciones en Quetzales.
 */
export function calcularTotalDescuentosPeriodoTrabajador(
  idEmpleado: string,
  diasCatorcena: readonly string[],
  descuentos: readonly DescuentoPlanilla[]
): number {
  const conjuntoDias = new Set(diasCatorcena);
  let totalDescuentos = 0;
  for (const descuento of descuentos) {
    if (descuento.idEmpleado === idEmpleado && conjuntoDias.has(descuento.fecha)) {
      const montoSeguro =
        Number.isFinite(descuento.monto) && descuento.monto > 0 ? descuento.monto : 0;
      totalDescuentos += montoSeguro;
    }
  }
  return Number(totalDescuentos.toFixed(2));
}
