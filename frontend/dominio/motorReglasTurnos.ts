import { Empleado, RegistroDiario } from '../tipos';
import { DIAS_CORTOS_ESPANOL } from './fechasCatorcena';
import { obtenerFeriadoGuatemala } from './feriadosGuatemala';

/**
 * @fileoverview Motor puro y determinista de reglas empresariales de turnos,
 * horarios flexibles desde hora de entrada, feriados de Guatemala, días dobles y horas extra.
 *
 * Reglas de oro del negocio (A&M Industrial):
 * - Salario por hora ordinaria y hora extra = Salario Diario / 8 (factor 1.0x).
 * - Lunes a Viernes (regla por duración hasta 6:00 PM): 10 horas continuas desde entrada (incl. almuerzo/refacción) = 1 día normal (×1);
 *   5 horas continuas (ej. 7am–12pm) = medio día (0.5d). Pasadas las 10h hasta las 6:00 PM = horas extra normales (1x).
 * - Sábado (regla por duración hasta 6:00 PM): 8 horas continuas desde entrada (incl. almuerzo) = 1 día normal (×1).
 *   Pasadas las 8h hasta las 6:00 PM = horas extra normales (1x).
 * - Domingo (horario fijo desde las 7:00 AM): 7:00 AM–12:00 PM (5h) = 1 día normal (×1);
 *   7:00 AM–4:00 PM (9h) = Turno Doble (×2); pasadas las 9h hasta las 6:00 PM = horas extra normales (1x).
 * - Feriados de Guatemala (Asuetos): Si NO se trabaja = Q 0 (sin goce de salario).
 *   Si se trabaja: 5 horas desde la entrada (ej. 7am–12pm) = 1 día completo (×1);
 *   10 horas desde la entrada (ej. 7am–5pm) = Turno Doble (×2).
 * - Regla Nocturna (desde las 6:00 PM en adelante, todos los días):
 *   Horario flexible desde la entrada nocturna (ej. 6pm–2am, 7pm–3am, 9pm–5am, 11pm–7am).
 *   Al cumplir 8 horas continuas desde las 6:00 PM en adelante = Turno Doble Nocturno (+2 días).
 *   Cualquier hora adicional después de esas 8 horas o salida antes de completar las 8 horas
 *   se paga como hora extra normal (1x), sin multiplicador ×2.
 */

/** Horario estándar asignado según el día de la semana */
export interface HorarioTurno {
  /** Hora entera de entrada (0..23) */
  horaEntrada: number;
  /** Desplazamiento en días hasta la salida (0 = mismo día, 1 = día siguiente) */
  desplazamientoDiaSalida: number;
  /** Hora entera de salida (0..23) */
  horaSalida: number;
}

/** Opciones adicionales para el análisis horario */
export interface OpcionesCalculoTurno {
  /** Fuerza o desactiva explícitamente la regla de Feriado en la fecha de entrada */
  esFeriado?: boolean;
}

/** Detalle individual de un bloque de tiempo calculado por el motor */
export interface SegmentoCalculoTurno {
  /** Descripción legible del bloque horario */
  etiqueta: string;
  /** Días pagados aportados por este bloque (puede incluir 0.5 por medio día) */
  dias: number;
  /** Horas extra aportadas por este bloque */
  horasExtra: number;
}

/** Resultado completo e inmutable del análisis horario */
export interface ResultadoCalculoTurno {
  /** Total de días pagados acumulados (0.5 medio día, 1 normal, 2 doble, 3.5 o 5 en emergencias continuas) */
  diasPagados: number;
  /** Horas ordinarias equivalentes (diasPagados * 8) */
  horasOrdinariasEquivalentes: number;
  /** Total de horas extra normales generadas (1.0x) */
  horasExtra: number;
  /** Resumen textual conciso de los bloques aplicados */
  resumen: string;
  /** Lista ordenada de segmentos horarios evaluados */
  segmentos: SegmentoCalculoTurno[];
  /** Indica si el rango entrada -> salida es cronológicamente válido */
  esRangoValido: boolean;
}

/** Duraciones base oficiales (en horas reloj desde la entrada del trabajador) */
export const DURACION_NORMAL_LUNES_VIERNES = 10;
export const DURACION_MEDIO_DIA_LUNES_VIERNES = 5;
export const DURACION_NORMAL_SABADO = 8;
export const DURACION_NORMAL_DOMINGO = 5;
export const DURACION_DOBLE_DOMINGO = 9;
export const DURACION_COMPLETO_FERIADO = 5;
export const DURACION_DOBLE_FERIADO = 10;

/** Ventana horaria diurna/nocturna oficial (nocturno inicia desde 6:00 PM; diurno reinicia 7:00 AM) */
const HORA_INICIO_TEMPRANO_DIA = 4;
const HORA_REINICIO_CONTINUO_DIA = 7;
const HORA_FIN_VENTANA_DIURNA = 18;
const DURACION_NOCTURNA_DOBLE = 8;
const MAXIMO_DESPLAZAMIENTO_DIAS = 3;

/**
 * Formatea una hora entera (0..23) en reloj de 12 horas legible (ej. "7:00 AM", "3:00 PM").
 * @param hora24 Hora en formato 24h.
 * @returns Cadena formateada en formato AM/PM.
 */
export function formatearHora12h(hora24: number): string {
  const normalizada = ((Math.round(hora24) % 24) + 24) % 24;
  if (normalizada === 0) return '12:00 AM';
  if (normalizada === 12) return '12:00 PM';
  if (normalizada < 12) return `${normalizada}:00 AM`;
  return `${normalizada - 12}:00 PM`;
}

/**
 * Obtiene el índice del día de la semana (0 = Domingo, 1..5 = Lun..Vie, 6 = Sábado) para una fecha ISO.
 * @param fechaIso Fecha en formato YYYY-MM-DD.
 * @returns Número entero entre 0 y 6.
 */
export function obtenerDiaSemanaDesdeIso(fechaIso: string): number {
  const [anio, mes, dia] = String(fechaIso || '').split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  return Number.isNaN(fecha.getTime()) ? 1 : fecha.getDay();
}

/**
 * Suma una cantidad entera de días a una fecha ISO YYYY-MM-DD sin errores de zona horaria.
 * @param fechaIso Fecha origen YYYY-MM-DD.
 * @param diasDesplazamiento Días a sumar (puede ser 0 o positivo).
 * @returns Nueva fecha en formato ISO YYYY-MM-DD.
 */
export function sumarDiasIso(fechaIso: string, diasDesplazamiento: number): string {
  const [anio, mes, dia] = String(fechaIso || '').split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  if (Number.isNaN(fecha.getTime())) {
    return fechaIso;
  }
  const desplazamientoSeguro = Number.isFinite(diasDesplazamiento) ? Math.trunc(diasDesplazamiento) : 0;
  fecha.setDate(fecha.getDate() + desplazamientoSeguro);
  const anioResultado = fecha.getFullYear();
  const mesResultado = String(fecha.getMonth() + 1).padStart(2, '0');
  const diaResultado = String(fecha.getDate()).padStart(2, '0');
  return `${anioResultado}-${mesResultado}-${diaResultado}`;
}

/**
 * Retorna la cantidad de horas requeridas para completar 1 día normal según tipo de día o feriado.
 * @param fechaIso Fecha a evaluar en formato YYYY-MM-DD.
 * @param esFeriado Si se aplica regla de asueto nacional.
 * @returns Cantidad de horas reloj requeridas para el turno base (10, 8 o 5).
 */
export function obtenerDuracionBaseTurno(fechaIso: string, esFeriado = false): number {
  if (esFeriado) return DURACION_COMPLETO_FERIADO;
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);
  if (diaSemana === 0) return DURACION_NORMAL_DOMINGO;
  if (diaSemana === 6) return DURACION_NORMAL_SABADO;
  return DURACION_NORMAL_LUNES_VIERNES;
}

/**
 * Calcula una salida sugerida dentro de la ventana diurna (tope 6:00 PM) sumando `duracionHoras` desde `horaEntrada`.
 * @param horaEntrada Hora de entrada deseada (0..23).
 * @param duracionHoras Duración deseada del bloque en horas.
 * @returns HorarioTurno dentro del mismo día o día siguiente si supera medianoche.
 */
export function construirHorarioPorDuracion(
  horaEntrada: number,
  duracionHoras: number
): HorarioTurno {
  const entradaSegura = Math.max(0, Math.min(23, Math.round(horaEntrada)));
  const finAbsoluto = entradaSegura + Math.max(1, Math.round(duracionHoras));
  if (finAbsoluto <= 23) {
    return {
      horaEntrada: entradaSegura,
      desplazamientoDiaSalida: 0,
      horaSalida: finAbsoluto
    };
  }
  return {
    horaEntrada: entradaSegura,
    desplazamientoDiaSalida: Math.floor(finAbsoluto / 24),
    horaSalida: finAbsoluto % 24
  };
}

/**
 * Retorna el horario estándar por defecto según el día de la semana de `fechaIso` y si aplica feriado.
 * @param fechaIso Fecha de inicio de jornada en formato YYYY-MM-DD.
 * @param esFeriado Indica si la fecha corresponde a un feriado trabajado (por defecto consulta calendario).
 * @returns HorarioTurno base correspondiente al día.
 */
export function obtenerHorarioPorDefectoFecha(
  fechaIso: string,
  esFeriado?: boolean
): HorarioTurno {
  const feriadoActivo =
    typeof esFeriado === 'boolean' ? esFeriado : Boolean(obtenerFeriadoGuatemala(fechaIso));
  if (feriadoActivo) {
    // Feriado base: 7:00 AM a 12:00 PM (5h = 1 día completo)
    return { horaEntrada: 7, desplazamientoDiaSalida: 0, horaSalida: 12 };
  }
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);
  if (diaSemana === 6) {
    // Sábado normal: 7:00 AM a 3:00 PM (8h reloj)
    return { horaEntrada: 7, desplazamientoDiaSalida: 0, horaSalida: 15 };
  }
  if (diaSemana === 0) {
    // Domingo normal: 7:00 AM a 12:00 PM (5h reloj = 1 día)
    return { horaEntrada: 7, desplazamientoDiaSalida: 0, horaSalida: 12 };
  }
  // Lunes a Viernes normal: 7:00 AM a 5:00 PM (10h reloj)
  return { horaEntrada: 7, desplazamientoDiaSalida: 0, horaSalida: 17 };
}

/**
 * Retorna la sugerencia de horario más habitual (Entrada y Salida mismo día)
 * según el día de la semana de `fechaIso` para resaltar en el selector de horas:
 * - Lunes a Viernes: 7:00 AM a 5:00 PM (17)
 * - Sábado: 7:00 AM a 3:00 PM (15)
 * - Domingo: 7:00 AM a 4:00 PM (16)
 */
export function obtenerHorarioSugeridoHabitual(fechaIso: string): {
  horaEntrada: number;
  horaSalida: number;
} {
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);
  if (diaSemana === 6) {
    return { horaEntrada: 7, horaSalida: 15 };
  }
  if (diaSemana === 0) {
    return { horaEntrada: 7, horaSalida: 16 };
  }
  return { horaEntrada: 7, horaSalida: 17 };
}

/**
 * Evalúa un bloque diurno continuo `[inicioLocal, finLocal]` (dentro de `[horaEntrada..18:00]`)
 * aplicando la regla oficial de duración según feriado, Lunes–Viernes, Sábado o Domingo.
 */
function evaluarBloqueDiurno(
  etiquetaDia: string,
  diaSemana: number,
  esFeriadoDia: boolean,
  inicioLocal: number,
  finLocal: number,
  segmentos: SegmentoCalculoTurno[]
): { dias: number; horasExtra: number } {
  const duracionLocal = finLocal - inicioLocal;
  if (duracionLocal <= 0) {
    return { dias: 0, horasExtra: 0 };
  }

  let dias = 0;
  let horasExtra = 0;

  if (esFeriadoDia) {
    // Feriado Guatemala trabajado:
    // - 10h desde entrada (ej. 7am-5pm) => Turno doble (×2)
    // - 5h desde entrada (ej. 7am-12pm) => Día completo (×1)
    if (duracionLocal >= DURACION_DOBLE_FERIADO) {
      const finBloqueDoble = inicioLocal + DURACION_DOBLE_FERIADO;
      dias += 2;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueDoble)}`,
        dias: 2,
        horasExtra: 0
      });
      const extraPosterior = finLocal - finBloqueDoble;
      if (extraPosterior > 0) {
        horasExtra += extraPosterior;
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(finBloqueDoble)} a ${formatearHora12h(finLocal)}`,
          dias: 0,
          horasExtra: extraPosterior
        });
      }
    } else if (duracionLocal >= DURACION_COMPLETO_FERIADO) {
      const finBloqueCompleto = inicioLocal + DURACION_COMPLETO_FERIADO;
      dias += 1;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueCompleto)}`,
        dias: 1,
        horasExtra: 0
      });
      const extraPosterior = finLocal - finBloqueCompleto;
      if (extraPosterior > 0) {
        horasExtra += extraPosterior;
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(finBloqueCompleto)} a ${formatearHora12h(finLocal)}`,
          dias: 0,
          horasExtra: extraPosterior
        });
      }
    } else {
      horasExtra += duracionLocal;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finLocal)}`,
        dias: 0,
        horasExtra: duracionLocal
      });
    }
    return { dias, horasExtra };
  }

  if (diaSemana >= 1 && diaSemana <= 5) {
    // Lunes a Viernes: 10h reloj desde entrada = 1 día normal; 5h reloj (ej. 7am-12pm) = medio día (0.5d).
    if (duracionLocal >= DURACION_NORMAL_LUNES_VIERNES) {
      const finBloqueNormal = inicioLocal + DURACION_NORMAL_LUNES_VIERNES;
      dias += 1;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueNormal)}`,
        dias: 1,
        horasExtra: 0
      });
      const extraPosterior = finLocal - finBloqueNormal;
      if (extraPosterior > 0) {
        horasExtra += extraPosterior;
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(finBloqueNormal)} a ${formatearHora12h(finLocal)}`,
          dias: 0,
          horasExtra: extraPosterior
        });
      }
    } else if (duracionLocal >= DURACION_MEDIO_DIA_LUNES_VIERNES) {
      const finMedioDia = inicioLocal + DURACION_MEDIO_DIA_LUNES_VIERNES;
      dias += 0.5;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finMedioDia)}`,
        dias: 0.5,
        horasExtra: 0
      });
      if (finLocal > finMedioDia) {
        // Hora de almuerzo fija (12:00 PM a 1:00 PM) no se contabiliza como hora extra
        const horasAlmuerzo = Math.max(
          0,
          Math.min(finLocal, 13) - Math.max(finMedioDia, 12)
        );
        const extraPosterior = Math.max(0, finLocal - finMedioDia - horasAlmuerzo);
        if (extraPosterior > 0) {
          horasExtra += extraPosterior;
          const etiquetaTramoExtra =
            horasAlmuerzo > 0 && finMedioDia === 12
              ? `${etiquetaDia} ${formatearHora12h(13)} a ${formatearHora12h(finLocal)}`
              : `${etiquetaDia} ${formatearHora12h(finMedioDia)} a ${formatearHora12h(finLocal)}`;
          segmentos.push({
            etiqueta: etiquetaTramoExtra,
            dias: 0,
            horasExtra: extraPosterior
          });
        }
      }
    } else {
      horasExtra += duracionLocal;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finLocal)}`,
        dias: 0,
        horasExtra: duracionLocal
      });
    }
    return { dias, horasExtra };
  }

  if (diaSemana === 6) {
    // Sábado: regla = 8h reloj desde entrada (incl. almuerzo) = 1 día normal; en adelante horas extra
    if (duracionLocal >= DURACION_NORMAL_SABADO) {
      const finBloqueNormal = inicioLocal + DURACION_NORMAL_SABADO;
      dias += 1;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueNormal)}`,
        dias: 1,
        horasExtra: 0
      });
      const extraPosterior = finLocal - finBloqueNormal;
      if (extraPosterior > 0) {
        horasExtra += extraPosterior;
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(finBloqueNormal)} a ${formatearHora12h(finLocal)}`,
          dias: 0,
          horasExtra: extraPosterior
        });
      }
    } else {
      horasExtra += duracionLocal;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finLocal)}`,
        dias: 0,
        horasExtra: duracionLocal
      });
    }
    return { dias, horasExtra };
  }

  // Domingo:
  // - 9h desde entrada => Turno doble (×2) y pasado de 9h => horas extra normales
  // - 5h desde entrada => Turno normal mediodía (×1)
  if (duracionLocal >= DURACION_DOBLE_DOMINGO) {
    const finBloqueDoble = inicioLocal + DURACION_DOBLE_DOMINGO;
    dias += 2;
    segmentos.push({
      etiqueta: `Dom ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueDoble)}`,
      dias: 2,
      horasExtra: 0
    });
    const extraDomingo = finLocal - finBloqueDoble;
    if (extraDomingo > 0) {
      horasExtra += extraDomingo;
      segmentos.push({
        etiqueta: `Dom ${formatearHora12h(finBloqueDoble)} a ${formatearHora12h(finLocal)}`,
        dias: 0,
        horasExtra: extraDomingo
      });
    }
  } else if (duracionLocal >= DURACION_NORMAL_DOMINGO) {
    const finBloqueNormal = inicioLocal + DURACION_NORMAL_DOMINGO;
    dias += 1;
    segmentos.push({
      etiqueta: `Dom ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finBloqueNormal)}`,
      dias: 1,
      horasExtra: 0
    });
    const extraDomingo = finLocal - finBloqueNormal;
    if (extraDomingo > 0) {
      horasExtra += extraDomingo;
      segmentos.push({
        etiqueta: `Dom ${formatearHora12h(finBloqueNormal)} a ${formatearHora12h(finLocal)}`,
        dias: 0,
        horasExtra: extraDomingo
      });
    }
  } else {
    horasExtra += duracionLocal;
    segmentos.push({
      etiqueta: `Dom ${formatearHora12h(inicioLocal)} a ${formatearHora12h(finLocal)}`,
      dias: 0,
      horasExtra: duracionLocal
    });
  }

  return { dias, horasExtra };
}

/**
 * Calcula días pagados (×1, ×2, ×3, ×5...), horas extra y desglose exacto
 * a partir de una fecha de inicio, un rango continuo Entrada -> Salida y estado de feriado.
 * @param fechaInicioIso Fecha de entrada en formato YYYY-MM-DD.
 * @param horaEntrada Hora entera de entrada (0..23).
 * @param desplazamientoDiaSalida Días transcurridos hasta la salida (0 = mismo día, 1 = día siguiente).
 * @param horaSalida Hora entera de salida (0..23).
 * @param opciones Configuración opcional (ej. marcar explícitamente si el día es feriado).
 * @returns Objeto ResultadoCalculoTurno con días pagados, horas extra y desglose.
 */
export function calcularDesgloseTurno(
  fechaInicioIso: string,
  horaEntrada: number,
  desplazamientoDiaSalida: number,
  horaSalida: number,
  opciones: OpcionesCalculoTurno = {}
): ResultadoCalculoTurno {
  if (
    !Number.isFinite(horaEntrada) ||
    !Number.isFinite(desplazamientoDiaSalida) ||
    !Number.isFinite(horaSalida)
  ) {
    return {
      diasPagados: 0,
      horasOrdinariasEquivalentes: 0,
      horasExtra: 0,
      resumen: 'Selecciona una hora de entrada y salida válidas.',
      segmentos: [],
      esRangoValido: false
    };
  }

  const entradaSegura = Math.max(0, Math.min(23, Math.round(horaEntrada)));
  const desplazamientoSeguro = Math.max(
    0,
    Math.min(MAXIMO_DESPLAZAMIENTO_DIAS, Math.round(desplazamientoDiaSalida))
  );
  const salidaSegura = Math.max(0, Math.min(23, Math.round(horaSalida)));

  const horaAbsolutaInicio = entradaSegura;
  const horaAbsolutaFin = desplazamientoSeguro * 24 + salidaSegura;

  if (horaAbsolutaFin <= horaAbsolutaInicio) {
    return {
      diasPagados: 0,
      horasOrdinariasEquivalentes: 0,
      horasExtra: 0,
      resumen:
        salidaSegura === 0 && desplazamientoSeguro === 0
          ? 'Para salir a medianoche (12:00 AM) o madrugada, cambia Salida a "Día sig.".'
          : 'La hora de salida debe ser posterior a la hora de entrada.',
      segmentos: [],
      esRangoValido: false
    };
  }

  let diasPagados = 0;
  let horasExtra = 0;
  const segmentos: SegmentoCalculoTurno[] = [];

  const indiceMaximoDia = Math.floor(horaAbsolutaFin / 24);

  for (let indiceDia = 0; indiceDia <= indiceMaximoDia; indiceDia++) {
    const fechaCorriente = sumarDiasIso(fechaInicioIso, indiceDia);
    const diaSemana = obtenerDiaSemanaDesdeIso(fechaCorriente);
    const etiquetaDia = DIAS_CORTOS_ESPANOL[diaSemana] || '';

    const esFeriadoDia =
      indiceDia === 0 && typeof opciones.esFeriado === 'boolean'
        ? opciones.esFeriado
        : Boolean(obtenerFeriadoGuatemala(fechaCorriente));

    let cubrirBloqueCompletoMadrugada = false;

    // Si en el día inicial se entra de madrugada (0:00..3:00 AM):
    // - Si trabaja solo el turno nocturno/madrugada (>= 8h terminando antes de mediodía), cuenta como Turno Doble Nocturno (+2d).
    // - Caso contrario, las horas previas a las 7:00 AM se pagan como horas extra normales (1x).
    if (indiceDia === 0 && entradaSegura < HORA_INICIO_TEMPRANO_DIA) {
      if (
        horaAbsolutaFin >= entradaSegura + DURACION_NOCTURNA_DOBLE &&
        horaAbsolutaFin <= 11
      ) {
        cubrirBloqueCompletoMadrugada = true;
        const finDobleMadrugada = entradaSegura + DURACION_NOCTURNA_DOBLE;
        diasPagados += 2;
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(entradaSegura)} a ${formatearHora12h(finDobleMadrugada)}`,
          dias: 2,
          horasExtra: 0
        });
        const extraPostMadrugada = horaAbsolutaFin - finDobleMadrugada;
        if (extraPostMadrugada > 0) {
          horasExtra += extraPostMadrugada;
          segmentos.push({
            etiqueta: `${etiquetaDia} ${formatearHora12h(finDobleMadrugada)} a ${formatearHora12h(horaAbsolutaFin)}`,
            dias: 0,
            horasExtra: extraPostMadrugada
          });
        }
      } else {
        const finMadrugada = Math.min(horaAbsolutaFin, HORA_REINICIO_CONTINUO_DIA);
        const horasMadrugada = Math.max(0, finMadrugada - entradaSegura);
        if (horasMadrugada > 0) {
          horasExtra += horasMadrugada;
          segmentos.push({
            etiqueta: `${etiquetaDia} ${formatearHora12h(entradaSegura)} a ${formatearHora12h(finMadrugada)}`,
            dias: 0,
            horasExtra: horasMadrugada
          });
        }
      }
    }

    // 1. Ventana diurna del día evaluado:
    //    - Día inicial con entrada >= 4:00 AM: inicia en horaEntrada hasta las 6:00 PM (18:00).
    //    - Días siguientes de continuación o entrada < 4:00 AM: inicia a las 7:00 AM hasta las 6:00 PM (18:00).
    const cantidadSegmentosAntesDiurno = segmentos.length;
    let terminoDiurnoEnFinVentana = false;

    if (!cubrirBloqueCompletoMadrugada) {
      const inicioDiurnoDia =
        indiceDia === 0 && entradaSegura >= HORA_INICIO_TEMPRANO_DIA
          ? entradaSegura
          : indiceDia * 24 + HORA_REINICIO_CONTINUO_DIA;
      const finDiurnoDia = indiceDia * 24 + HORA_FIN_VENTANA_DIURNA;

      const inicioEfectivo = Math.max(horaAbsolutaInicio, inicioDiurnoDia);
      const finEfectivo = Math.min(horaAbsolutaFin, finDiurnoDia);

      if (finEfectivo > inicioEfectivo) {
        const inicioLocal = inicioEfectivo - indiceDia * 24;
        const finLocal = finEfectivo - indiceDia * 24;
        terminoDiurnoEnFinVentana = finLocal === HORA_FIN_VENTANA_DIURNA;

        const resultadoDiurno = evaluarBloqueDiurno(
          etiquetaDia,
          diaSemana,
          esFeriadoDia,
          inicioLocal,
          finLocal,
          segmentos
        );
        diasPagados += resultadoDiurno.dias;
        horasExtra += resultadoDiurno.horasExtra;
      }
    }

    // 2. Ventana nocturna desde las 6:00 PM en adelante hasta las 7:00 AM del día siguiente: [18:00, 07:00+24]
    //    - Al completar 8h continuas desde el inicio nocturno (ej. 6pm–2am, 7pm–3am, 9pm–5am, 11pm–7am) => Turno Doble (+2 días).
    //    - Horas posteriores a esas 8h (hasta 7:00 AM) o salidas antes de completar 8h => horas extra normales (1x).
    //    - Si NO se cumple el turno doble nocturno y el bloque diurno terminó con horas extra a las 6:00 PM
    //      (ej. 5:00 PM a 6:00 PM + 6:00 PM a 7:00 PM), se unifican en un solo tramo continuo (5:00 PM a 7:00 PM, +2h extra).
    const inicioVentanaNocturna = indiceDia * 24 + HORA_FIN_VENTANA_DIURNA;
    const finVentanaNocturna = (indiceDia + 1) * 24 + HORA_REINICIO_CONTINUO_DIA;
    const inicioNocturno = Math.max(horaAbsolutaInicio, inicioVentanaNocturna);
    const finNocturno = Math.min(horaAbsolutaFin, finVentanaNocturna);
    const duracionNocturna = Math.max(0, finNocturno - inicioNocturno);

    if (duracionNocturna >= DURACION_NOCTURNA_DOBLE) {
      const finDobleNocturno = inicioNocturno + DURACION_NOCTURNA_DOBLE;
      const inicioLocalNocturno = inicioNocturno - indiceDia * 24;
      const finLocalDoble = finDobleNocturno - indiceDia * 24;

      diasPagados += 2;
      segmentos.push({
        etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocalNocturno)} a ${formatearHora12h(finLocalDoble % 24)}`,
        dias: 2,
        horasExtra: 0
      });

      const horasExtraPostNocturno = finNocturno - finDobleNocturno;
      if (horasExtraPostNocturno > 0) {
        const fechaSiguiente = sumarDiasIso(fechaInicioIso, indiceDia + 1);
        const etiquetaDiaSig =
          DIAS_CORTOS_ESPANOL[obtenerDiaSemanaDesdeIso(fechaSiguiente)] || '';
        const finLocalNocturno = finNocturno - indiceDia * 24;
        horasExtra += horasExtraPostNocturno;
        segmentos.push({
          etiqueta: `${etiquetaDiaSig} ${formatearHora12h(finLocalDoble % 24)} a ${formatearHora12h(finLocalNocturno % 24)}`,
          dias: 0,
          horasExtra: horasExtraPostNocturno
        });
      }
    } else if (duracionNocturna > 0) {
      const inicioLocalNocturno = inicioNocturno - indiceDia * 24;
      const finLocalNocturno = finNocturno - indiceDia * 24;
      horasExtra += duracionNocturna;

      const sufijoFinDiurno = ` a ${formatearHora12h(HORA_FIN_VENTANA_DIURNA)}`;
      const ultimoSegmento =
        segmentos.length > cantidadSegmentosAntesDiurno
          ? segmentos[segmentos.length - 1]
          : undefined;

      if (
        terminoDiurnoEnFinVentana &&
        inicioLocalNocturno === HORA_FIN_VENTANA_DIURNA &&
        ultimoSegmento &&
        ultimoSegmento.dias === 0 &&
        ultimoSegmento.horasExtra > 0 &&
        ultimoSegmento.etiqueta.endsWith(sufijoFinDiurno)
      ) {
        const inicioTramoPrevio = ultimoSegmento.etiqueta.slice(
          0,
          -sufijoFinDiurno.length
        );
        ultimoSegmento.etiqueta = `${inicioTramoPrevio} a ${formatearHora12h(finLocalNocturno % 24)}`;
        ultimoSegmento.horasExtra += duracionNocturna;
      } else {
        segmentos.push({
          etiqueta: `${etiquetaDia} ${formatearHora12h(inicioLocalNocturno)} a ${formatearHora12h(finLocalNocturno % 24)}`,
          dias: 0,
          horasExtra: duracionNocturna
        });
      }
    }
  }

  const partesResumen = segmentos.map((segmento) =>
    segmento.dias > 0
      ? `${segmento.etiqueta} (${segmento.dias === 1 ? 'Día normal' : segmento.dias === 0.5 ? 'Medio día' : `+${segmento.dias} días`})`
      : `${segmento.etiqueta} (+${segmento.horasExtra}h extra)`
  );

  return {
    diasPagados,
    horasOrdinariasEquivalentes: diasPagados * 8,
    horasExtra,
    resumen: partesResumen.join('\n'),
    segmentos,
    esRangoValido: true
  };
}

/**
 * Obtiene la cantidad de días pagados de un registro diario existente
 * manteniendo compatibilidad con registros históricos sin propiedad `diasPagados`.
 * @param registro Subconjunto requerido del registro diario.
 * @returns Número de días pagados aplicables.
 */
export function obtenerDiasPagadosRegistro(
  registro: Pick<RegistroDiario, 'estado' | 'diasPagados' | 'horasOrdinarias'>
): number {
  if (registro.estado !== 'laborado') return 0;
  if (
    typeof registro.diasPagados === 'number' &&
    Number.isFinite(registro.diasPagados) &&
    registro.diasPagados >= 0
  ) {
    return registro.diasPagados;
  }
  const horasOrd = Number.isFinite(registro.horasOrdinarias) ? registro.horasOrdinarias : 0;
  if (horasOrd <= 0) return 0;
  return Number((horasOrd / 8).toFixed(2));
}

/**
 * Detecta automáticamente días pasados (`fechaIso < fechaHoyIso`) sin registro
 * para cada trabajador o administrador activo y los marca por defecto como `'descanso'`.
 * Nunca modifica registros existentes ni marca el día actual o días futuros.
 */
export function generarDescansosAutomaticosFaltantes(
  empleados: readonly Empleado[],
  registrosDiarios: readonly RegistroDiario[],
  fechasAEvaluar: readonly string[],
  fechaHoyIso: string
): { registrosActualizados: RegistroDiario[]; agregados: number } {
  const fechasPasadas = fechasAEvaluar.filter((fechaIso) => fechaIso < fechaHoyIso);
  if (fechasPasadas.length === 0) {
    return { registrosActualizados: [...registrosDiarios], agregados: 0 };
  }

  const personalActivo = empleados.filter(
    (colaborador) =>
      colaborador.estaActivo &&
      (colaborador.rol === 'trabajador' || colaborador.rol === 'administrador')
  );
  if (personalActivo.length === 0) {
    return { registrosActualizados: [...registrosDiarios], agregados: 0 };
  }

  const llavesExistentes = new Set<string>();
  for (const registro of registrosDiarios) {
    llavesExistentes.add(`${registro.idEmpleado}::${registro.fecha}`);
  }

  const marcaTemporal = new Date().toISOString();
  const nuevosDescansos: RegistroDiario[] = [];

  for (const colaborador of personalActivo) {
    for (const fechaIso of fechasPasadas) {
      const llave = `${colaborador.id}::${fechaIso}`;
      if (!llavesExistentes.has(llave)) {
        llavesExistentes.add(llave);
        nuevosDescansos.push({
          id: `auto-desc-${colaborador.id}-${fechaIso}`,
          idEmpleado: colaborador.id,
          fecha: fechaIso,
          estado: 'descanso',
          diasPagados: 0,
          horasOrdinarias: 0,
          horasExtra: 0,
          observaciones: 'Descanso automático por falta de registro en el día',
          rolRegistrador: colaborador.rol,
          actualizadoEn: marcaTemporal
        });
      }
    }
  }

  if (nuevosDescansos.length === 0) {
    return { registrosActualizados: [...registrosDiarios], agregados: 0 };
  }

  return {
    registrosActualizados: [...registrosDiarios, ...nuevosDescansos],
    agregados: nuevosDescansos.length
  };
}
