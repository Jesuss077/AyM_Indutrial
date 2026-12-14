import {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  EstadoJornada,
  ImagenReporteDiario,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario
} from '../tipos';
import {
  formatearMarcaAuditoria,
  obtener14DiasDeCatorcena,
  obtenerFechaHoyIsoLocal
} from './fechasCatorcena';
import { calcularDesgloseTurno, obtenerDiaSemanaDesdeIso } from './motorReglasTurnos';

/** Identificador de versión de semilla demo para actualizar navegadores con caché vieja una sola vez */
export const VERSION_SEMILLA_DEMO = '2026-12-demo-v4';

/** Inicio fijo de la quincena/catorcena de prueba por defecto (Lunes 14 Dic - Domingo 27 Dic 2026) */
const FECHA_INICIO_CATORCENA_DEMO = '2026-12-14';

interface PlantillaImagenDemo {
  clave: string;
  nombreArchivo: string;
  tipoMime: string;
  url: string;
  tamanoBytes: number;
}

const CATALOGO_IMAGENES_DEMO: readonly PlantillaImagenDemo[] = [
  {
    clave: 'soldadura',
    nombreArchivo: 'soldadura_estructura.jpg',
    tipoMime: 'image/jpeg',
    url: '/assets/demo/soldadura_estructura.jpg',
    tamanoBytes: 223000
  },
  {
    clave: 'tablero',
    nombreArchivo: 'tablero_electrico.jpg',
    tipoMime: 'image/jpeg',
    url: '/assets/demo/tablero_electrico.jpg',
    tamanoBytes: 186000
  },
  {
    clave: 'torno',
    nombreArchivo: 'torno_mecanizado.jpg',
    tipoMime: 'image/jpeg',
    url: '/assets/demo/torno_mecanizado.jpg',
    tamanoBytes: 194000
  },
  {
    clave: 'montaje',
    nombreArchivo: 'montaje_planta.jpg',
    tipoMime: 'image/jpeg',
    url: '/assets/demo/montaje_planta.jpg',
    tamanoBytes: 204000
  },
  {
    clave: 'calidad',
    nombreArchivo: 'control_calidad.svg',
    tipoMime: 'image/svg+xml',
    url: '/assets/demo/control_calidad.svg',
    tamanoBytes: 4200
  },
  {
    clave: 'seguridad',
    nombreArchivo: 'seguridad_industrial.svg',
    tipoMime: 'image/svg+xml',
    url: '/assets/demo/seguridad_industrial.svg',
    tamanoBytes: 3800
  }
];

const OBSERVACIONES_LABORADO_DEMO: readonly string[] = [
  'Fabricación y soldadura de estructura metálica principal en nave industrial.',
  'Mantenimiento preventivo de tablero eléctrico y revisión de contactores trifásicos.',
  'Maquinado en torno CNC de ejes y acoples de acero inoxidable.',
  'Montaje de tubería hidráulica, soportes y prueba de presión en línea.',
  'Armado de vigas y refuerzos estructurales con soldadura MIG/TIG.',
  'Inspección de soldadura, esmerilado fino y aplicación de pintura anticorrosiva.',
  'Ajuste mecánico de prensa, cambio de rodamientos y lubricación general.',
  'Instalación de canalización eléctrica y etiquetado de circuitos de control.'
];

function crearImagenDemo(
  idRegistro: string,
  indiceCatalogo: number,
  fechaIso: string
): ImagenReporteDiario {
  const plantilla =
    CATALOGO_IMAGENES_DEMO[
      ((indiceCatalogo % CATALOGO_IMAGENES_DEMO.length) + CATALOGO_IMAGENES_DEMO.length) %
        CATALOGO_IMAGENES_DEMO.length
    ];
  return {
    id: `demo-img-${idRegistro}-${plantilla.clave}-${indiceCatalogo}`,
    nombreArchivo: plantilla.nombreArchivo,
    tipoMime: plantilla.tipoMime,
    ancho: 960,
    alto: 720,
    tamanoBytes: plantilla.tamanoBytes,
    urlMiniatura: plantilla.url,
    urlRespaldo: plantilla.url,
    fechaCargaIso: `${fechaIso}T17:30:00.000Z`
  };
}

interface PerfilTurnoSeed {
  estado: EstadoJornada;
  horaEntrada?: number;
  horaSalida?: number;
  desplazamientoDiaSalida?: number;
  observaciones: string;
}

function seleccionarTurnoChino(fechaIso: string, indiceDia: number, esCatorcenaActual: boolean): PerfilTurnoSeed {
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);

  if (diaSemana === 0) {
    // Domingo: alterna descanso en semana 1 y turno doble dominical en semana 2
    if (indiceDia < 7) {
      return {
        estado: 'descanso',
        observaciones: 'Día de descanso semanal asignado.'
      };
    }
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 16,
      desplazamientoDiaSalida: 0,
      observaciones: 'Turno doble de domingo en montaje urgente de estructura y refuerzos.'
    };
  }

  if (diaSemana === 6) {
    if (!esCatorcenaActual && indiceDia === 5) {
      return {
        estado: 'laborado',
        horaEntrada: 7,
        horaSalida: 17,
        desplazamientoDiaSalida: 0,
        observaciones: 'Sábado con 2h extra terminando soldadura de soportes en planta.'
      };
    }
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 15,
      desplazamientoDiaSalida: 0,
      observaciones: 'Jornada ordinaria de sábado en taller y limpieza de área.'
    };
  }

  // Miércoles de la catorcena actual: turno largo con continuación nocturna
  if (esCatorcenaActual && diaSemana === 3 && indiceDia < 7) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 2,
      desplazamientoDiaSalida: 1,
      observaciones:
        'Jornada continua diurna + turno nocturno de emergencia por montaje de línea.'
    };
  }

  // Jueves de semana 2 en catorcena anterior: permiso autorizado
  if (!esCatorcenaActual && indiceDia === 10) {
    return {
      estado: 'permiso',
      observaciones: 'Permiso autorizado por cita médica y trámite personal.'
    };
  }

  if (diaSemana === 2 || diaSemana === 4) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 19,
      desplazamientoDiaSalida: 0,
      observaciones: 'Turno ordinario + 2h extra en soldadura de marcos y plataforma.'
    };
  }

  if (diaSemana === 5 && indiceDia >= 7) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 20,
      desplazamientoDiaSalida: 0,
      observaciones: 'Cierre de entrega semanal con 3h extra y verificación de calidad.'
    };
  }

  return {
    estado: 'laborado',
    horaEntrada: 7,
    horaSalida: 17,
    desplazamientoDiaSalida: 0,
    observaciones: 'Jornada normal completa de soldadura y armado estructural.'
  };
}

function seleccionarTurnoFredy(fechaIso: string, indiceDia: number, esCatorcenaActual: boolean): PerfilTurnoSeed {
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);

  if (diaSemana === 0) {
    if (indiceDia < 7) {
      return {
        estado: 'descanso',
        observaciones: 'Descanso dominical programado.'
      };
    }
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 12,
      desplazamientoDiaSalida: 0,
      observaciones: 'Supervisión de mantenimiento dominical en planta.'
    };
  }

  if (diaSemana === 6) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 15,
      desplazamientoDiaSalida: 0,
      observaciones: 'Revisión de avances semanales y control de asistencia en plantas.'
    };
  }

  if (!esCatorcenaActual && indiceDia === 8) {
    return {
      estado: 'descanso',
      observaciones: 'Descanso compensatorio autorizado por supervisión nocturna.'
    };
  }

  if (diaSemana === 1 || diaSemana === 3) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 19,
      desplazamientoDiaSalida: 0,
      observaciones: 'Supervisión de planta y cierre de reportes de jornada (+2h extra).'
    };
  }

  return {
    estado: 'laborado',
    horaEntrada: 7,
    horaSalida: 17,
    desplazamientoDiaSalida: 0,
    observaciones: 'Coordinación operativa, asignación de personal y control de avances.'
  };
}

function seleccionarTurnoTrabajadorGeneral(
  fechaIso: string,
  indiceEmpleado: number,
  indiceDia: number
): PerfilTurnoSeed {
  const diaSemana = obtenerDiaSemanaDesdeIso(fechaIso);
  const semilla = indiceEmpleado * 11 + indiceDia * 5;

  if (diaSemana === 0) {
    if (semilla % 7 === 0) {
      return {
        estado: 'laborado',
        horaEntrada: 7,
        horaSalida: 16,
        desplazamientoDiaSalida: 0,
        observaciones: 'Turno doble dominical por paro programado en planta.'
      };
    }
    if (semilla % 5 === 0) {
      return {
        estado: 'laborado',
        horaEntrada: 7,
        horaSalida: 12,
        desplazamientoDiaSalida: 0,
        observaciones: 'Apoyo de medio día dominical en mantenimiento preventivo.'
      };
    }
    return {
      estado: 'descanso',
      observaciones: 'Descanso dominical.'
    };
  }

  if (diaSemana === 6) {
    if (semilla % 6 === 0) {
      return {
        estado: 'descanso',
        observaciones: 'Descanso semanal rotativo.'
      };
    }
    if (semilla % 4 === 0) {
      return {
        estado: 'laborado',
        horaEntrada: 7,
        horaSalida: 17,
        desplazamientoDiaSalida: 0,
        observaciones: 'Sábado extendido (+2h extra) en montaje y pruebas finales.'
      };
    }
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 15,
      desplazamientoDiaSalida: 0,
      observaciones: 'Jornada ordinaria de sábado.'
    };
  }

  if (semilla % 23 === 0) {
    return {
      estado: 'permiso',
      observaciones: 'Permiso autorizado por diligencia personal.'
    };
  }

  if (semilla % 19 === 0) {
    return {
      estado: 'descanso',
      observaciones: 'Descanso programado entre semana.'
    };
  }

  if (semilla % 17 === 0) {
    return {
      estado: 'laborado',
      horaEntrada: 18,
      horaSalida: 2,
      desplazamientoDiaSalida: 1,
      observaciones: 'Turno doble nocturno (6:00 PM a 2:00 AM) por mantenimiento sin parada.'
    };
  }

  if (semilla % 13 === 0) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 12,
      desplazamientoDiaSalida: 0,
      observaciones: 'Medio día laborado en taller.'
    };
  }

  if (semilla % 5 === 0) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 20,
      desplazamientoDiaSalida: 0,
      observaciones:
        OBSERVACIONES_LABORADO_DEMO[semilla % OBSERVACIONES_LABORADO_DEMO.length] +
        ' (+3h extra).'
    };
  }

  if (semilla % 3 === 0) {
    return {
      estado: 'laborado',
      horaEntrada: 7,
      horaSalida: 19,
      desplazamientoDiaSalida: 0,
      observaciones:
        OBSERVACIONES_LABORADO_DEMO[semilla % OBSERVACIONES_LABORADO_DEMO.length] +
        ' (+2h extra).'
    };
  }

  return {
    estado: 'laborado',
    horaEntrada: 7,
    horaSalida: 17,
    desplazamientoDiaSalida: 0,
    observaciones: OBSERVACIONES_LABORADO_DEMO[semilla % OBSERVACIONES_LABORADO_DEMO.length]
  };
}

/**
 * Construye registros diarios por defecto únicamente para la catorcena de prueba
 * (`2026-12-14` al `2026-12-27`, Lunes 14 Dic – Domingo 27 Dic 2026), sin generar
 * automáticamente registros en otras catorcenas pasadas o futuras.
 * Deja libre el día de hoy (`hoyIso`) para que `chino` y `fredy` puedan probar **Registrar**.
 */
export function construirRegistrosDemoCatorcenas(
  empleados: readonly Empleado[],
  plantas: readonly PlantaTrabajo[]
): RegistroDiario[] {
  const hoyIso = obtenerFechaHoyIsoLocal();
  const diasCatorcenaDemo = obtener14DiasDeCatorcena(FECHA_INICIO_CATORCENA_DEMO);

  const bloques: Array<{ esActual: boolean; dias: string[] }> = [
    { esActual: true, dias: diasCatorcenaDemo }
  ];

  const nombresPlantas =
    plantas.length > 0 ? plantas.map((item) => item.nombre) : ['Taller', 'Colombina', 'AG'];

  const personalOperativo = empleados.filter(
    (colaborador) =>
      colaborador.estaActivo &&
      (colaborador.rol === 'trabajador' || colaborador.rol === 'administrador')
  );

  const registros: RegistroDiario[] = [];

  for (const bloque of bloques) {
    for (let indiceDia = 0; indiceDia < bloque.dias.length; indiceDia += 1) {
      const fechaIso = bloque.dias[indiceDia];

      for (let indiceEmp = 0; indiceEmp < personalOperativo.length; indiceEmp += 1) {
        const empleado = personalOperativo[indiceEmp];
        const esCuentaPruebaEditableHoy =
          empleado.id === 'emp-chino' || empleado.id === 'emp-fredy';

        // Dejar libre HOY para chino, fredy y algunos compañeros para probar el formulario "Registrar"
        if (fechaIso === hoyIso && (esCuentaPruebaEditableHoy || indiceEmp % 5 === 0)) {
          continue;
        }

        let perfil: PerfilTurnoSeed;
        if (empleado.id === 'emp-chino') {
          perfil = seleccionarTurnoChino(fechaIso, indiceDia, bloque.esActual);
        } else if (empleado.id === 'emp-fredy') {
          perfil = seleccionarTurnoFredy(fechaIso, indiceDia, bloque.esActual);
        } else {
          perfil = seleccionarTurnoTrabajadorGeneral(fechaIso, indiceEmp, indiceDia);
        }

        const idRegistro = `demo-${empleado.id}-${fechaIso}`;

        if (perfil.estado !== 'laborado') {
          registros.push({
            id: idRegistro,
            idEmpleado: empleado.id,
            fecha: fechaIso,
            estado: perfil.estado,
            diasPagados: 0,
            horasOrdinarias: 0,
            horasExtra: 0,
            observaciones: perfil.observaciones,
            rolRegistrador: empleado.rol,
            actualizadoEn: `${fechaIso}T12:00:00.000Z`
          });
          continue;
        }

        const horaEntrada = perfil.horaEntrada ?? 7;
        const horaSalida = perfil.horaSalida ?? 17;
        const desplazamientoDiaSalida = perfil.desplazamientoDiaSalida ?? 0;

        const desglose = calcularDesgloseTurno(
          fechaIso,
          horaEntrada,
          desplazamientoDiaSalida,
          horaSalida
        );

        const plantaAsignada =
          nombresPlantas[(indiceEmp * 3 + indiceDia) % nombresPlantas.length];

        let imagenes: ImagenReporteDiario[] | undefined;
        const debeLlevarFotoChino =
          empleado.id === 'emp-chino' && (indiceDia % 2 === 0 || indiceDia === bloque.dias.length - 1);
        const debeLlevarFotoFredy =
          empleado.id === 'emp-fredy' && indiceDia % 3 === 0;
        const debeLlevarFotoEquipo =
          !esCuentaPruebaEditableHoy &&
          indiceEmp < 10 &&
          (indiceEmp + indiceDia) % 4 === 0;

        if (debeLlevarFotoChino) {
          const baseIdx = indiceDia;
          imagenes =
            indiceDia % 4 === 0
              ? [
                  crearImagenDemo(idRegistro, baseIdx, fechaIso),
                  crearImagenDemo(idRegistro, baseIdx + 4, fechaIso)
                ]
              : [crearImagenDemo(idRegistro, baseIdx, fechaIso)];
        } else if (debeLlevarFotoFredy) {
          imagenes = [
            crearImagenDemo(idRegistro, indiceDia + 1, fechaIso),
            crearImagenDemo(idRegistro, 5, fechaIso)
          ];
        } else if (debeLlevarFotoEquipo) {
          imagenes = [crearImagenDemo(idRegistro, indiceEmp + indiceDia, fechaIso)];
        }

        registros.push({
          id: idRegistro,
          idEmpleado: empleado.id,
          fecha: fechaIso,
          estado: 'laborado',
          planta: plantaAsignada,
          horaEntrada,
          horaSalida,
          desplazamientoDiaSalida,
          diasPagados: desglose.diasPagados,
          resumenTurno: desglose.resumen,
          horasOrdinarias: desglose.horasOrdinariasEquivalentes,
          horasExtra: desglose.horasExtra,
          observaciones: perfil.observaciones,
          imagenes,
          rolRegistrador: empleado.rol,
          actualizadoEn: `${fechaIso}T18:15:00.000Z`
        });
      }
    }
  }

  return registros;
}

/**
 * Construye comunicados y avisos iniciales fechados únicamente en la catorcena de prueba (14–27 Dic).
 */
export function construirMensajesDemo(): ComunicadoAviso[] {
  const dias = obtener14DiasDeCatorcena(FECHA_INICIO_CATORCENA_DEMO);
  const fechaInicio = dias[0] || FECHA_INICIO_CATORCENA_DEMO;
  const fechaMartes = dias[1] || fechaInicio;
  const fechaMiercoles = dias[2] || fechaInicio;

  return [
    {
      id: 'demo-msg-1',
      titulo: '📢 Convocatoria: Revisión General de Catorcena',
      contenido:
        'Todo el personal de A&M Industrial debe registrar sus horarios y evidencia fotográfica antes del cierre de catorcena. Recuerden indicar correctamente la planta asignada.',
      nombreRemitente: 'Anllisom',
      rolRemitente: 'patron',
      idsDestinatarios: 'todos',
      fecha: fechaInicio,
      esUrgente: false
    },
    {
      id: 'demo-msg-2',
      titulo: '⚠️ Turno Extra Autorizado en Soldadura y Montaje',
      contenido:
        'Para Carlos "Chino", Juan Carlos y Walter Antonio: quedan autorizadas 2 horas extra para finalizar estructuras metálicas en Colombina y Taller.',
      nombreRemitente: 'Anllisom',
      rolRemitente: 'patron',
      idsDestinatarios: ['emp-chino', 'emp-1', 'emp-13'],
      fecha: fechaMartes,
      esUrgente: true
    },
    {
      id: 'demo-msg-3',
      titulo: '🛠️ Equipo de Protección y Reporte Fotográfico',
      contenido:
        'Por favor adjuntar al menos 1 fotografía clara del avance diario o tablero intervenido al cerrar turno.',
      nombreRemitente: 'Fredy Morales',
      rolRemitente: 'administrador',
      idsDestinatarios: 'todos',
      fecha: fechaMiercoles,
      esUrgente: false
    }
  ];
}

/**
 * Construye deducciones de ejemplo únicamente dentro de la catorcena de prueba (14–27 Dic).
 */
export function construirDescuentosDemo(): DescuentoPlanilla[] {
  const dias = obtener14DiasDeCatorcena(FECHA_INICIO_CATORCENA_DEMO);
  const fechaUno = dias[1] || FECHA_INICIO_CATORCENA_DEMO;
  const fechaDos = dias[3] || fechaUno;

  return [
    {
      id: 'demo-desc-1',
      idEmpleado: 'emp-chino',
      fecha: fechaUno,
      categoria: 'adelanto',
      motivo: 'Adelanto en efectivo de quincena (autorizado)',
      monto: 150,
      asignadoPor: 'Fredy Morales',
      creadoEn: `${fechaUno}T14:20:00.000Z`
    },
    {
      id: 'demo-desc-2',
      idEmpleado: 'emp-2',
      fecha: fechaDos,
      categoria: 'herramienta',
      motivo: 'Reposición de careta y par de guantes de carnaza',
      monto: 85,
      asignadoPor: 'Anllisom',
      creadoEn: `${fechaDos}T16:10:00.000Z`
    },
    {
      id: 'demo-desc-3',
      idEmpleado: 'emp-4',
      fecha: fechaDos,
      categoria: 'prestamo',
      motivo: 'Abono 1/2 de préstamo personal de taller',
      monto: 200,
      asignadoPor: 'Fredy Morales',
      creadoEn: `${fechaDos}T17:00:00.000Z`
    }
  ];
}

/**
 * Construye entradas iniciales de auditoría para la sección Historial del Jefe.
 */
export function construirAuditoriaDemo(): RegistroAuditoria[] {
  const ahora = new Date();
  const haceDosHoras = new Date(ahora.getTime() - 2 * 60 * 60 * 1000);
  const ayer = new Date(ahora.getTime() - 24 * 60 * 60 * 1000);

  return [
    {
      id: 'demo-audit-1',
      accion: 'creado',
      idEmpleado: 'emp-chino',
      nombreEmpleado: 'Carlos "Chino" Ramírez',
      ejecutadoPor: 'Fredy Morales (Admin)',
      marcaTemporalIso: ayer.toISOString(),
      etiquetaFecha: formatearMarcaAuditoria(ayer),
      detalles: 'Registró adelanto en efectivo de Q 150.00 en la catorcena vigente.'
    },
    {
      id: 'demo-audit-2',
      accion: 'actualizado',
      idEmpleado: 'emp-1',
      nombreEmpleado: 'Juan Carlos Gómez',
      ejecutadoPor: 'Anllisom (Jefe)',
      marcaTemporalIso: haceDosHoras.toISOString(),
      etiquetaFecha: formatearMarcaAuditoria(haceDosHoras),
      detalles: 'Validó horas extra autorizadas en planta Colombina (+2h extra).'
    }
  ];
}
