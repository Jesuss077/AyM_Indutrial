/**
 * @fileoverview Definiciones estrictas de tipos del dominio de Planilla Catorcenal (A&M Industrial).
 * Estandarizado completamente en español bajo criterios de mantenibilidad, analizabilidad
 * y trazabilidad de datos conforme a la norma ISO/IEC 25010.
 */

/** Roles de acceso permitidos dentro del sistema */
export type RolUsuario = 'patron' | 'trabajador' | 'administrador';

/** Identificadores de las seis secciones independientes del panel de administración */
export type IdSeccionPatron =
  | 'panel'
  | 'trabajadores'
  | 'gestionar'
  | 'descuentos'
  | 'mensajes'
  | 'historial';

/** Identificadores de las pantallas del portal del trabajador y encargado administrador */
export type IdSeccionTrabajador =
  | 'inicio'
  | 'registrar'
  | 'catorcena'
  | 'equipo_planilla'
  | 'descuentos'
  | 'mensajes';

/** Paletas cromáticas dinámicas del fondo según el color del ícono del menú activo */
export type TemaAuraMenu =
  | 'emerald'
  | 'silver_navy'
  | 'platinum_navy'
  | 'amber'
  | 'orange'
  | 'cobalt'
  | 'crimson'
  | 'violet'
  | 'cyan';

/** Categorías disponibles para deducciones o descuentos aplicados por administración */
export type CategoriaDescuento = 'adelanto' | 'prestamo' | 'herramienta' | 'material' | 'otro';

/**
 * Deducción o descuento asignado por el Patrón a un trabajador dentro de una catorcena.
 */
export interface DescuentoPlanilla {
  /** Identificador único del descuento */
  id: string;
  /** Identificador del trabajador afectado */
  idEmpleado: string;
  /** Fecha de aplicación en formato ISO YYYY-MM-DD */
  fecha: string;
  /** Categoría descriptiva del descuento */
  categoria: CategoriaDescuento;
  /** Motivo o detalle ingresado por el patrón */
  motivo: string;
  /** Monto descontado en Quetzales (Q) */
  monto: number;
  /** Nombre del administrador que registró el descuento */
  asignadoPor: string;
  /** Marca temporal ISO-8601 de creación */
  creadoEn: string;
}

/** Monedas soportadas para visualización salarial y boletas */
export type MonedaPlanilla = 'Q' | '$';

/** Tipos de operación trazables en la bitácora de movimientos */
export type TipoAccionAuditoria = 'creado' | 'actualizado' | 'eliminado';

/**
 * Registro inmutable de auditoría para altas, ediciones y bajas en planilla.
 */
export interface RegistroAuditoria {
  /** Identificador único del movimiento */
  id: string;
  /** Tipo de acción ejecutada */
  accion: TipoAccionAuditoria;
  /** Identificador del trabajador afectado */
  idEmpleado: string;
  /** Nombre completo del trabajador al momento del evento */
  nombreEmpleado: string;
  /** Usuario o administrador que ejecutó el cambio */
  ejecutadoPor: string;
  /** Marca temporal ISO-8601 exacta */
  marcaTemporalIso: string;
  /** Fecha y hora legible para interfaz (DD/MM/YYYY HH:mm) */
  etiquetaFecha: string;
  /** Descripción detallada de los cambios realizados */
  detalles: string;
}

/**
 * Entidad principal de usuario/colaborador dentro del sistema de planilla.
 */
export interface Empleado {
  /** Identificador único del colaborador */
  id: string;
  /** Nombre completo legible */
  nombre: string;
  /** Nombre de usuario único para iniciar sesión */
  usuario: string;
  /** Contraseña de acceso al sistema */
  contrasena: string;
  /** Rol operativo asignado */
  rol: RolUsuario;
  /** URL o DataURL de la fotografía de perfil */
  fotoPerfil: string;
  /** Cargo o especialidad desempeñada */
  puesto: string;
  /** Número telefónico de contacto opcional */
  telefono?: string;
  /** Salario mensual base en Quetzales (Q) */
  salarioMensual?: number;
  /** Salario diario calculado (salarioMensual / 24) */
  salarioDiario?: number;
  /** Tarifa ordinaria por hora (salarioDiario / 8) */
  tarifaPorHora: number;
  /** Multiplicador aplicado a hora extra (1.0 = hora extra normal) */
  multiplicadorHoraExtra: number;
  /** Referencia de salario base catorcenal */
  salarioBaseCatorcenal: number;
  /** Indica si el colaborador está activo en planilla */
  estaActivo: boolean;
  /** Notas administrativas adicionales */
  observaciones?: string;
}

/** Estados posibles para una jornada laboral diaria */
export type EstadoJornada = 'laborado' | 'ausente' | 'descanso' | 'permiso';

/**
 * Planta o ubicación operativa de trabajo administrada por el Patrón.
 */
export interface PlantaTrabajo {
  /** Identificador único de la planta */
  id: string;
  /** Nombre visible de la planta o lugar de trabajo */
  nombre: string;
}

/**
 * Metadatos y miniaturas optimizadas de una fotografía adjunta al reporte diario.
 */
export interface ImagenReporteDiario {
  /** Identificador único de la fotografía (usado como clave en IndexedDB) */
  id: string;
  /** Nombre original del archivo cargado */
  nombreArchivo: string;
  /** Tipo MIME resultante tras optimización (WebP o JPEG) */
  tipoMime: string;
  /** Ancho en píxeles de la versión optimizada */
  ancho: number;
  /** Alto en píxeles de la versión optimizada */
  alto: number;
  /** Tamaño aproximado en bytes */
  tamanoBytes: number;
  /** Miniatura comprimida en formato DataURL para carga inmediata */
  urlMiniatura: string;
  /** Respaldo comprimido en memoria cuando IndexedDB no esté disponible */
  urlRespaldo?: string;
  /** Marca temporal ISO-8601 de carga */
  fechaCargaIso: string;
}

/**
 * Registro diario de asistencia, turnos, horas extra y evidencia fotográfica.
 */
export interface RegistroDiario {
  /** Identificador único del registro diario */
  id: string;
  /** Identificador del trabajador propietario del registro */
  idEmpleado: string;
  /** Fecha de inicio de jornada en formato ISO YYYY-MM-DD */
  fecha: string;
  /** Estado laboral del día */
  estado: EstadoJornada;
  /** Planta o lugar donde trabajó el colaborador en esta jornada */
  planta?: string;
  /** Hora entera de entrada (0..23), por defecto 7 (7:00 AM) */
  horaEntrada?: number;
  /** Hora entera de salida (0..23), ej. 17 (5:00 PM) */
  horaSalida?: number;
  /** Días de desplazamiento hacia la salida (0 = mismo día, 1 = día siguiente) */
  desplazamientoDiaSalida?: number;
  /** Días pagados computados (1 normal, 2 doble domingo/nocturno, 3 o 5 en emergencias continuas) */
  diasPagados?: number;
  /** Desglose textual automático generado por el motor de turnos */
  resumenTurno?: string;
  /** Horas ordinarias equivalentes (diasPagados * 8) */
  horasOrdinarias: number;
  /** Total de horas extra acumuladas en la jornada */
  horasExtra: number;
  /** Descripción escrita del trabajo realizado */
  observaciones?: string;
  /** Galería de fotografías de evidencia (máximo 5, optimizado para plan 1 GB) */
  imagenes?: ImagenReporteDiario[];
  /** Indica si la fecha se liquidó bajo regla de Feriado / Asueto de Guatemala */
  esFeriado?: boolean;
  /** Nombre descriptivo del feriado o asueto (opcional) */
  nombreFeriado?: string;
  /** Rol que registró o modificó por última vez la jornada */
  rolRegistrador: RolUsuario;
  /** Marca temporal ISO-8601 de la última modificación */
  actualizadoEn: string;
}

/**
 * Aviso o convocatoria emitida por administración hacia uno o todos los trabajadores.
 */
export interface ComunicadoAviso {
  /** Identificador único del comunicado */
  id: string;
  /** Título breve del aviso */
  titulo: string;
  /** Cuerpo descriptivo del mensaje */
  contenido: string;
  /** Nombre visible del remitente */
  nombreRemitente: string;
  /** Rol del remitente */
  rolRemitente: RolUsuario;
  /** Destinatarios: todos los operarios o lista específica de IDs */
  idsDestinatarios: 'todos' | string[];
  /** Fecha de publicación en formato YYYY-MM-DD */
  fecha: string;
  /** Marca visual para avisos de atención inmediata */
  esUrgente?: boolean;
}

/**
 * Bloque oficial de 14 días consecutivos (Lunes a Domingo).
 */
export interface PeriodoCatorcenal {
  /** Identificador estable del período (ej. periodo-2026-11-02) */
  id: string;
  /** Fecha inicial (Lunes) en formato YYYY-MM-DD */
  fechaInicio: string;
  /** Fecha final (Domingo +13 días) en formato YYYY-MM-DD */
  fechaFin: string;
  /** Etiqueta legible para encabezados y boletas */
  etiqueta: string;
}
