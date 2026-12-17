import {
  CategoriaDescuento,
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  EstadoJornada,
  ImagenReporteDiario,
  MonedaPlanilla,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario,
  RolUsuario,
  TipoAccionAuditoria
} from '../tipos';
import {
  calcularDiarioDesdeMensual,
  calcularMensualDesdeDiario,
  calcularTarifaHoraDesdeDiario,
  FACTOR_HORA_EXTRA_NORMAL
} from '../dominio/calculosPlanilla';
import {
  construirAuditoriaDemo,
  construirDescuentosDemo,
  construirMensajesDemo,
  construirRegistrosDemoCatorcenas,
  VERSION_SEMILLA_DEMO
} from '../dominio/datosDemoIniciales';

/**
 * @fileoverview Capa de persistencia local (`localStorage`) con semillas iniciales,
 * normalización salarial y migración transparente de registros heredados hacia el esquema español (ISO/IEC 25010).
 */

/** Claves preservadas en localStorage para garantizar continuidad sin pérdida de datos */
const CLAVES_ALMACENAMIENTO = {
  EMPLEADOS: 'aym_employees_v2',
  REGISTROS_DIARIOS: 'aym_daily_logs_v2',
  MENSAJES: 'aym_messages_v2',
  MONEDA: 'aym_currency_v2',
  USUARIO_ACTIVO: 'aym_active_user_v2',
  BITACORA_AUDITORIA: 'aym_audit_logs_v1',
  DESCUENTOS: 'aym_discounts_v1',
  FERIADOS_AUTORIZADOS: 'aym_feriados_autorizados_v1',
  PAGOS_EFECTIVO_PERIODO: 'aym_pagos_efectivo_v1',
  PLANTAS: 'aym_plantas_v1',
  SEMILLA_DEMO: 'aym_demo_seed_version_v1'
};

function escribirLocalStorageSeguro(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Silencioso si el almacenamiento local está lleno o restringido por privacidad
  }
}

function removerLocalStorageSeguro(clave: string): void {
  try {
    localStorage.removeItem(clave);
  } catch {
    // Silencioso si el almacenamiento local está restringido por privacidad
  }
}

/** Catálogo predeterminado de plantas / lugares de trabajo */
export const PLANTAS_INICIALES: PlantaTrabajo[] = [
  { id: 'planta-taller', nombre: 'Taller' },
  { id: 'planta-colombina', nombre: 'Colombina' },
  { id: 'planta-ag', nombre: 'AG' },
  { id: 'planta-alianza-masagua', nombre: 'Alianza Masagua' },
  { id: 'planta-alianza-escuintla', nombre: 'Alianza Escuintla' },
  { id: 'planta-disagro', nombre: 'Disagro' }
];

/** Colección base de avatares asignados a los operarios semilla */
const FOTOS_PERFIL_BASE = [
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&h=120&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=120&h=120&fit=crop&crop=face'
];

/** Nómina inicial predeterminada (Jefa General + Administrador demo + Trabajador demo + equipo operativo) */
export const EMPLEADOS_INICIALES: Empleado[] = [
  {
    id: 'emp-anllisom',
    nombre: 'Anllisom',
    usuario: 'anllisom',
    contrasena: '11.11',
    rol: 'patron',
    fotoPerfil: '/assets/aistudio/image_9926d1a0.png',
    puesto: 'Jefa General / A&M Industrial',
    telefono: '+502 5555-1234',
    tarifaPorHora: 0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 0,
    estaActivo: true,
    observaciones: 'Cuenta principal de Jefa General'
  },
  {
    id: 'emp-fredy',
    nombre: 'Fredy Morales',
    usuario: 'fredy',
    contrasena: '123',
    rol: 'administrador',
    fotoPerfil: FOTOS_PERFIL_BASE[6],
    puesto: 'Encargado de Planta / Administrador',
    telefono: '+502 4100-1001',
    salarioMensual: 7200,
    salarioDiario: 300,
    tarifaPorHora: 37.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 3600,
    estaActivo: true,
    observaciones: 'Cuenta de prueba para rol Administrador'
  },
  {
    id: 'emp-chino',
    nombre: 'Carlos "Chino" Ramírez',
    usuario: 'chino',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[0],
    puesto: 'Soldador y Montaje Industrial',
    telefono: '+502 4100-2002',
    salarioMensual: 6000,
    salarioDiario: 250,
    tarifaPorHora: 31.25,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 3000,
    estaActivo: true,
    observaciones: 'Cuenta de prueba para rol Trabajador'
  },
  {
    id: 'emp-1',
    nombre: 'Juan Carlos Gómez',
    usuario: 'juan',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[1],
    puesto: 'Soldador Especialista',
    telefono: '+502 4101-1101',
    salarioMensual: 6600,
    salarioDiario: 275,
    tarifaPorHora: 34.375,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 3300,
    estaActivo: true
  },
  {
    id: 'emp-2',
    nombre: 'Erick Fernando Ramos',
    usuario: 'erick',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[2],
    puesto: 'Mecánico Industrial',
    telefono: '+502 4102-2202',
    tarifaPorHora: 24.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1920,
    estaActivo: true
  },
  {
    id: 'emp-3',
    nombre: 'Benhur Alexander Morales',
    usuario: 'benhur',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[4],
    puesto: 'Tornero Fresador',
    telefono: '+502 4103-3303',
    tarifaPorHora: 23.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1880,
    estaActivo: true
  },
  {
    id: 'emp-4',
    nombre: 'Mario Roberto Pérez',
    usuario: 'mario',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[0],
    puesto: 'Operario de Ensamble',
    telefono: '+502 4104-4404',
    tarifaPorHora: 20.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1600,
    estaActivo: true
  },
  {
    id: 'emp-5',
    nombre: 'Luis Fernando Castillo',
    usuario: 'luis',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[5],
    puesto: 'Operario de Maquinado',
    telefono: '+502 4105-5505',
    tarifaPorHora: 21.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1680,
    estaActivo: true
  },
  {
    id: 'emp-6',
    nombre: 'Ana Sofía Morales',
    usuario: 'ana',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[3],
    puesto: 'Control de Calidad',
    telefono: '+502 4106-6606',
    tarifaPorHora: 25.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 2000,
    estaActivo: true
  },
  {
    id: 'emp-7',
    nombre: 'Carlos Alberto Rivas',
    usuario: 'carlos',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[6],
    puesto: 'Auxiliar de Logística',
    telefono: '+502 4107-7707',
    tarifaPorHora: 19.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1520,
    estaActivo: true
  },
  {
    id: 'emp-8',
    nombre: 'Diego Armando Santos',
    usuario: 'diego',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[7],
    puesto: 'Electricista Industrial',
    telefono: '+502 4108-8808',
    tarifaPorHora: 23.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1840,
    estaActivo: true
  },
  {
    id: 'emp-9',
    nombre: 'José Manuel Hernández',
    usuario: 'jose',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[8],
    puesto: 'Operador de Prensa',
    telefono: '+502 4109-9909',
    tarifaPorHora: 20.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1640,
    estaActivo: true
  },
  {
    id: 'emp-10',
    nombre: 'Héctor Rolando Chávez',
    usuario: 'hector',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[9],
    puesto: 'Pintor Electrostático',
    telefono: '+502 4110-1010',
    tarifaPorHora: 21.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1720,
    estaActivo: true
  },
  {
    id: 'emp-11',
    nombre: 'Roberto Carlos Meza',
    usuario: 'roberto',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[1],
    puesto: 'Auxiliar de Taller',
    telefono: '+502 4111-1111',
    tarifaPorHora: 18.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1480,
    estaActivo: true
  },
  {
    id: 'emp-12',
    nombre: 'Byron Leonel Salazar',
    usuario: 'byron',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[2],
    puesto: 'Mantenimiento Preventivo',
    telefono: '+502 4112-1212',
    tarifaPorHora: 22.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1760,
    estaActivo: true
  },
  {
    id: 'emp-13',
    nombre: 'Walter Antonio Castillo',
    usuario: 'walter',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[4],
    puesto: 'Soldador MIG/TIG',
    telefono: '+502 4113-1313',
    tarifaPorHora: 23.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1840,
    estaActivo: true
  },
  {
    id: 'emp-14',
    nombre: 'Edgar Francisco Ruiz',
    usuario: 'edgar',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[5],
    puesto: 'Cortador CNC',
    telefono: '+502 4114-1414',
    tarifaPorHora: 24.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1960,
    estaActivo: true
  },
  {
    id: 'emp-15',
    nombre: 'Julio César Morales',
    usuario: 'julio',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[6],
    puesto: 'Operador de Montacargas',
    telefono: '+502 4115-1515',
    tarifaPorHora: 21.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1680,
    estaActivo: true
  },
  {
    id: 'emp-16',
    nombre: 'Marlon David Estrada',
    usuario: 'marlon',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[7],
    puesto: 'Operario de Acabados',
    telefono: '+502 4116-1616',
    tarifaPorHora: 19.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1560,
    estaActivo: true
  },
  {
    id: 'emp-17',
    nombre: 'Jorge Luis Navarro',
    usuario: 'jorge',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[8],
    puesto: 'Mecánico de Ajuste',
    telefono: '+502 4117-1717',
    tarifaPorHora: 22.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1760,
    estaActivo: true
  },
  {
    id: 'emp-18',
    nombre: 'Cristian Alexis Alvarado',
    usuario: 'cristian',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[9],
    puesto: 'Ayudante de Estructuras',
    telefono: '+502 4118-1818',
    tarifaPorHora: 18.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1480,
    estaActivo: true
  },
  {
    id: 'emp-19',
    nombre: 'Víctor Hugo Cordero',
    usuario: 'victor',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[0],
    puesto: 'Operador de Plegadora',
    telefono: '+502 4119-1919',
    tarifaPorHora: 22.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1800,
    estaActivo: true
  },
  {
    id: 'emp-20',
    nombre: 'Daniel Eduardo Reyes',
    usuario: 'daniel',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[1],
    puesto: 'Técnico Hidráulico',
    telefono: '+502 4120-2020',
    tarifaPorHora: 23.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1880,
    estaActivo: true
  },
  {
    id: 'emp-21',
    nombre: 'Gustavo Adolfo Pineda',
    usuario: 'gustavo',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[2],
    puesto: 'Soldador de Tubería',
    telefono: '+502 4121-2121',
    tarifaPorHora: 23.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1840,
    estaActivo: true
  },
  {
    id: 'emp-22',
    nombre: 'Marvin Josué Barillas',
    usuario: 'marvin',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[4],
    puesto: 'Operario de Corte',
    telefono: '+502 4122-2222',
    tarifaPorHora: 20.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1600,
    estaActivo: true
  },
  {
    id: 'emp-23',
    nombre: 'Óscar René Calderón',
    usuario: 'oscar',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[5],
    puesto: 'Despachador de Bodega',
    telefono: '+502 4123-2323',
    tarifaPorHora: 19.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1560,
    estaActivo: true
  },
  {
    id: 'emp-24',
    nombre: 'Samuel Isaías Fuentes',
    usuario: 'samuel',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[6],
    puesto: 'Pulidor y Esmerilador',
    telefono: '+502 4124-2424',
    tarifaPorHora: 19.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1520,
    estaActivo: true
  },
  {
    id: 'emp-25',
    nombre: 'Kevin Oswaldo Herrera',
    usuario: 'kevin',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[7],
    puesto: 'Operario de Ensamble',
    telefono: '+502 4125-2525',
    tarifaPorHora: 20.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1600,
    estaActivo: true
  },
  {
    id: 'emp-26',
    nombre: 'Edwin Rolando Guzmán',
    usuario: 'edwin',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[8],
    puesto: 'Chofer de Reparto',
    telefono: '+502 4126-2626',
    tarifaPorHora: 21.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1680,
    estaActivo: true
  },
  {
    id: 'emp-27',
    nombre: 'Fernando José Ortiz',
    usuario: 'fernando',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[9],
    puesto: 'Operario de Granallado',
    telefono: '+502 4127-2727',
    tarifaPorHora: 20.5,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 1640,
    estaActivo: true
  },
  {
    id: 'emp-28',
    nombre: 'Wilson Giovanni Mendoza',
    usuario: 'wilson',
    contrasena: '123',
    rol: 'trabajador',
    fotoPerfil: FOTOS_PERFIL_BASE[0],
    puesto: 'Supervisor de Planta',
    telefono: '+502 4128-2828',
    tarifaPorHora: 26.0,
    multiplicadorHoraExtra: 1.0,
    salarioBaseCatorcenal: 2080,
    estaActivo: true
  }
];

function generarRegistrosInicialesDinamicos(): RegistroDiario[] {
  return construirRegistrosDemoCatorcenas(EMPLEADOS_INICIALES, PLANTAS_INICIALES);
}

function generarMensajesInicialesDinamicos(): ComunicadoAviso[] {
  return construirMensajesDemo();
}

/**
 * Normaliza la nómina inicial garantizando salario diario y mensual coherentes en memoria.
 */
function obtenerEmpleadosInicialesNormalizados(): Empleado[] {
  return EMPLEADOS_INICIALES.map((empleado) =>
    migrarEmpleadoAlmacenado(empleado as unknown as Record<string, unknown>)
  );
}

/**
 * Normaliza y migra un registro de colaborador heredado o actual al esquema español estricto.
 */
function migrarEmpleadoAlmacenado(crudo: Record<string, unknown>): Empleado {
  const rolCrudo = String(crudo.rol ?? crudo.role ?? 'trabajador');
  const rol: RolUsuario =
    rolCrudo === 'patron'
      ? 'patron'
      : rolCrudo === 'administrador'
        ? 'administrador'
        : 'trabajador';
  const usuario = String(crudo.usuario ?? crudo.username ?? '');

  const salarioMensualCrudo =
    typeof crudo.salarioMensual === 'number'
      ? crudo.salarioMensual
      : typeof crudo.monthlySalary === 'number'
        ? crudo.monthlySalary
        : undefined;
  const salarioDiarioCrudo =
    typeof crudo.salarioDiario === 'number'
      ? crudo.salarioDiario
      : typeof crudo.dailySalary === 'number'
        ? crudo.dailySalary
        : undefined;
  const tarifaHoraCruda =
    typeof crudo.tarifaPorHora === 'number'
      ? crudo.tarifaPorHora
      : typeof crudo.hourlyRate === 'number'
        ? crudo.hourlyRate
        : 0;
  const multiplicadorCrudo =
    typeof crudo.multiplicadorHoraExtra === 'number'
      ? crudo.multiplicadorHoraExtra
      : typeof crudo.overtimeRateMultiplier === 'number'
        ? crudo.overtimeRateMultiplier
        : FACTOR_HORA_EXTRA_NORMAL;

  let salarioMensual = salarioMensualCrudo;
  let salarioDiario = salarioDiarioCrudo;
  let tarifaPorHora = tarifaHoraCruda;

  if (rol === 'patron') {
    salarioMensual = 0;
    salarioDiario = 0;
    tarifaPorHora = 0;
  } else if (!salarioDiario || multiplicadorCrudo !== FACTOR_HORA_EXTRA_NORMAL || usuario === 'juan') {
    if (usuario === 'juan') {
      salarioDiario = 275;
      salarioMensual = 6600;
      tarifaPorHora = 34.375;
    } else if (salarioMensual) {
      salarioDiario = calcularDiarioDesdeMensual(salarioMensual);
      tarifaPorHora = calcularTarifaHoraDesdeDiario(salarioDiario);
    } else if (tarifaPorHora) {
      salarioDiario = Number((tarifaPorHora * 8).toFixed(3));
      salarioMensual = calcularMensualDesdeDiario(salarioDiario);
    } else {
      salarioMensual = 4800;
      salarioDiario = 200;
      tarifaPorHora = 25;
    }
  }

  return {
    id: String(crudo.id ?? `emp-${Date.now()}`),
    nombre: String(crudo.nombre ?? crudo.name ?? 'Trabajador'),
    usuario,
    contrasena: String(crudo.contrasena ?? crudo.password ?? '123'),
    rol,
    fotoPerfil: (() => {
      const crudaFoto = String(crudo.fotoPerfil ?? crudo.avatar ?? FOTOS_PERFIL_BASE[0]);
      return crudaFoto === '/assets/aistudio/image_86d7b4c4.png'
        ? '/assets/aistudio/image_9926d1a0.png'
        : crudaFoto;
    })(),
    puesto: String(crudo.puesto ?? crudo.jobTitle ?? 'Operario Industrial'),
    telefono: typeof (crudo.telefono ?? crudo.phone) === 'string'
      ? String(crudo.telefono ?? crudo.phone)
      : undefined,
    salarioMensual,
    salarioDiario,
    tarifaPorHora,
    multiplicadorHoraExtra: FACTOR_HORA_EXTRA_NORMAL,
    salarioBaseCatorcenal: Number(
      crudo.salarioBaseCatorcenal ?? crudo.baseSalaryCatorcenal ?? (salarioDiario || 0) * 12
    ),
    estaActivo: Boolean(crudo.estaActivo ?? crudo.isActive ?? true),
    observaciones:
      typeof (crudo.observaciones ?? crudo.notes) === 'string'
        ? String(crudo.observaciones ?? crudo.notes)
        : undefined
  };
}

/**
 * Convierte estados heredados en inglés ('present' | 'rest' | 'leave' | 'absent') al enum español.
 */
function normalizarEstadoJornada(estadoCrudo: unknown): EstadoJornada {
  const texto = String(estadoCrudo ?? 'laborado');
  if (texto === 'laborado' || texto === 'present') return 'laborado';
  if (texto === 'descanso' || texto === 'rest') return 'descanso';
  if (texto === 'permiso' || texto === 'leave') return 'permiso';
  return 'ausente';
}

/**
 * Migra metadatos de fotografía desde claves heredadas al esquema español ImagenReporteDiario.
 */
function migrarImagenReporte(crudo: Record<string, unknown>): ImagenReporteDiario {
  return {
    id: String(crudo.id ?? `repimg-${Date.now()}`),
    nombreArchivo: String(crudo.nombreArchivo ?? crudo.fileName ?? 'evidencia.webp'),
    tipoMime: String(crudo.tipoMime ?? crudo.mimeType ?? 'image/webp'),
    ancho: Number(crudo.ancho ?? crudo.width ?? 0),
    alto: Number(crudo.alto ?? crudo.height ?? 0),
    tamanoBytes: Number(crudo.tamanoBytes ?? crudo.sizeBytes ?? 0),
    urlMiniatura: String(crudo.urlMiniatura ?? crudo.thumbnailUrl ?? ''),
    urlRespaldo:
      typeof (crudo.urlRespaldo ?? crudo.previewUrl) === 'string'
        ? String(crudo.urlRespaldo ?? crudo.previewUrl)
        : undefined,
    fechaCargaIso: String(crudo.fechaCargaIso ?? crudo.uploadedAt ?? new Date().toISOString())
  };
}

/**
 * Migra un registro diario heredado o actual al esquema español RegistroDiario.
 */
function migrarRegistroDiarioAlmacenado(crudo: Record<string, unknown>): RegistroDiario {
  const imagenesCrudas = Array.isArray(crudo.imagenes)
    ? crudo.imagenes
    : Array.isArray(crudo.images)
      ? crudo.images
      : undefined;

  return {
    id: String(crudo.id ?? `log-${Date.now()}`),
    idEmpleado: String(crudo.idEmpleado ?? crudo.employeeId ?? ''),
    fecha: String(crudo.fecha ?? crudo.date ?? ''),
    estado: normalizarEstadoJornada(crudo.estado ?? crudo.status),
    planta:
      typeof crudo.planta === 'string' && crudo.planta.trim()
        ? crudo.planta.trim()
        : undefined,
    horaEntrada:
      typeof (crudo.horaEntrada ?? crudo.entryHour) === 'number'
        ? Number(crudo.horaEntrada ?? crudo.entryHour)
        : undefined,
    horaSalida:
      typeof (crudo.horaSalida ?? crudo.exitHour) === 'number'
        ? Number(crudo.horaSalida ?? crudo.exitHour)
        : undefined,
    desplazamientoDiaSalida:
      typeof (crudo.desplazamientoDiaSalida ?? crudo.exitDayOffset) === 'number'
        ? Number(crudo.desplazamientoDiaSalida ?? crudo.exitDayOffset)
        : undefined,
    diasPagados:
      typeof (crudo.diasPagados ?? crudo.paidDays) === 'number'
        ? Number(crudo.diasPagados ?? crudo.paidDays)
        : undefined,
    resumenTurno:
      typeof (crudo.resumenTurno ?? crudo.shiftSummary) === 'string'
        ? String(crudo.resumenTurno ?? crudo.shiftSummary)
        : undefined,
    horasOrdinarias: Number(crudo.horasOrdinarias ?? crudo.normalHours ?? 0),
    horasExtra: Number(crudo.horasExtra ?? crudo.overtimeHours ?? 0),
    esFeriado: typeof crudo.esFeriado === 'boolean' ? crudo.esFeriado : undefined,
    nombreFeriado:
      typeof crudo.nombreFeriado === 'string' ? crudo.nombreFeriado : undefined,
    observaciones:
      typeof (crudo.observaciones ?? crudo.notes) === 'string'
        ? String(crudo.observaciones ?? crudo.notes)
        : undefined,
    imagenes: imagenesCrudas
      ? imagenesCrudas.map((elemento) => migrarImagenReporte(elemento as Record<string, unknown>))
      : undefined,
    rolRegistrador: (() => {
      const valor = String(crudo.rolRegistrador ?? crudo.registeredByRole ?? 'trabajador');
      if (valor === 'patron') return 'patron';
      if (valor === 'administrador') return 'administrador';
      return 'trabajador';
    })(),
    actualizadoEn: String(crudo.actualizadoEn ?? crudo.updatedAt ?? new Date().toISOString())
  };
}

/**
 * Obtiene y normaliza la lista de empleados almacenada en el navegador.
 * Garantiza existencia de la cuenta administrativa principal y consistencia salarial (/24 y /8).
 */
export function obtenerEmpleadosAlmacenados(): Empleado[] {
  const iniciales = obtenerEmpleadosInicialesNormalizados();
  let textoCrudo: string | null = null;
  try {
    textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.EMPLEADOS);
  } catch {
    return iniciales;
  }
  if (!textoCrudo) {
    escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.EMPLEADOS, JSON.stringify(iniciales));
    return iniciales;
  }

  try {
    const listaCruda = JSON.parse(textoCrudo) as Record<string, unknown>[];
    let empleadosMigrados = Array.isArray(listaCruda)
      ? listaCruda.map(migrarEmpleadoAlmacenado)
      : [...iniciales];

    const existeAnllisom = empleadosMigrados.some(
      (empleado) => empleado.usuario.toLowerCase() === 'anllisom'
    );
    if (!existeAnllisom) {
      empleadosMigrados = empleadosMigrados.filter((empleado) => empleado.rol !== 'patron');
      empleadosMigrados.unshift(iniciales[0]);
    }

    escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.EMPLEADOS, JSON.stringify(empleadosMigrados));
    return empleadosMigrados;
  } catch {
    return iniciales;
  }
}

/**
 * Persiste la nómina de empleados en `localStorage`.
 */
export function guardarEmpleadosAlmacenados(empleados: Empleado[]): void {
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.EMPLEADOS, JSON.stringify(empleados));
}

/**
 * Recupera y migra los registros diarios persistidos.
 */
export function obtenerRegistrosDiariosAlmacenados(): RegistroDiario[] {
  let textoCrudo: string | null = null;
  try {
    textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.REGISTROS_DIARIOS);
  } catch {
    return generarRegistrosInicialesDinamicos();
  }
  if (!textoCrudo) {
    const iniciales = generarRegistrosInicialesDinamicos();
    escribirLocalStorageSeguro(
      CLAVES_ALMACENAMIENTO.REGISTROS_DIARIOS,
      JSON.stringify(iniciales)
    );
    return iniciales;
  }
  try {
    const listaCruda = JSON.parse(textoCrudo) as Record<string, unknown>[];
    if (!Array.isArray(listaCruda)) return generarRegistrosInicialesDinamicos();
    return listaCruda.map(migrarRegistroDiarioAlmacenado);
  } catch {
    return generarRegistrosInicialesDinamicos();
  }
}

/**
 * Persiste registros diarios con degradación segura ante cuota llena de `localStorage`.
 */
export function guardarRegistrosDiariosAlmacenados(registros: RegistroDiario[]): void {
  try {
    localStorage.setItem(CLAVES_ALMACENAMIENTO.REGISTROS_DIARIOS, JSON.stringify(registros));
  } catch {
    try {
      const registrosCompactos = registros.map((registro) =>
        registro.imagenes && registro.imagenes.length > 0
          ? {
              ...registro,
              imagenes: registro.imagenes.map(({ urlRespaldo: _omitir, ...resto }) => resto)
            }
          : registro
      );
      localStorage.setItem(
        CLAVES_ALMACENAMIENTO.REGISTROS_DIARIOS,
        JSON.stringify(registrosCompactos)
      );
    } catch {
      // Silencioso si el almacenamiento local del navegador supera su límite
    }
  }
}

/**
 * Recupera y migra comunicados o avisos guardados.
 */
export function obtenerMensajesAlmacenados(): ComunicadoAviso[] {
  let textoCrudo: string | null = null;
  try {
    textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.MENSAJES);
  } catch {
    return generarMensajesInicialesDinamicos();
  }
  if (!textoCrudo) {
    const iniciales = generarMensajesInicialesDinamicos();
    escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.MENSAJES, JSON.stringify(iniciales));
    return iniciales;
  }
  try {
    const listaCruda = JSON.parse(textoCrudo) as Record<string, unknown>[];
    if (!Array.isArray(listaCruda)) return generarMensajesInicialesDinamicos();
    return listaCruda.map((crudo) => {
      const destino = crudo.idsDestinatarios ?? crudo.targetEmployeeIds;
      const destinoNormalizado: 'todos' | string[] =
        destino === 'todos' || destino === 'all'
          ? 'todos'
          : Array.isArray(destino)
            ? destino.map(String)
            : 'todos';
      return {
        id: String(crudo.id ?? `msg-${Date.now()}`),
        titulo: String(crudo.titulo ?? crudo.title ?? ''),
        contenido: String(crudo.contenido ?? crudo.content ?? ''),
        nombreRemitente: String(crudo.nombreRemitente ?? crudo.senderName ?? 'Administración'),
        rolRemitente: (() => {
          const valor = String(crudo.rolRemitente ?? crudo.senderRole ?? 'patron');
          if (valor === 'patron') return 'patron';
          if (valor === 'administrador') return 'administrador';
          return 'trabajador';
        })(),
        idsDestinatarios: destinoNormalizado,
        fecha: String(crudo.fecha ?? crudo.date ?? ''),
        esUrgente: Boolean(crudo.esUrgente ?? crudo.isUrgent ?? false)
      };
    });
  } catch {
    return generarMensajesInicialesDinamicos();
  }
}

/**
 * Persiste los avisos publicados.
 */
export function guardarMensajesAlmacenados(mensajes: ComunicadoAviso[]): void {
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.MENSAJES, JSON.stringify(mensajes));
}

/**
 * Obtiene la preferencia de moneda del sistema ('Q' por defecto).
 */
export function obtenerMonedaAlmacenada(): MonedaPlanilla {
  try {
    const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.MONEDA);
    return textoCrudo === '$' || textoCrudo === 'Q' ? textoCrudo : 'Q';
  } catch {
    return 'Q';
  }
}

/**
 * Guarda la preferencia de moneda del sistema.
 */
export function guardarMonedaAlmacenada(moneda: MonedaPlanilla): void {
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.MONEDA, moneda);
}

/**
 * Recupera la sesión de usuario activa desde `localStorage` aplicándole migración de esquema.
 */
export function obtenerUsuarioActivoAlmacenado(): Empleado | null {
  try {
    const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.USUARIO_ACTIVO);
    if (!textoCrudo) return null;
    const parsed = JSON.parse(textoCrudo) as Record<string, unknown>;
    return migrarEmpleadoAlmacenado(parsed);
  } catch {
    return null;
  }
}

/**
 * Persiste o limpia la sesión del usuario activo.
 */
export function guardarUsuarioActivoAlmacenado(usuario: Empleado | null): void {
  if (!usuario) {
    removerLocalStorageSeguro(CLAVES_ALMACENAMIENTO.USUARIO_ACTIVO);
  } else {
    escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.USUARIO_ACTIVO, JSON.stringify(usuario));
  }
}

/**
 * Convierte acciones heredadas de auditoría hacia sus valores en español.
 */
function normalizarAccionAuditoria(accionCruda: unknown): TipoAccionAuditoria {
  const texto = String(accionCruda ?? 'actualizado');
  if (texto === 'creado' || texto === 'created') return 'creado';
  if (texto === 'eliminado' || texto === 'deleted') return 'eliminado';
  return 'actualizado';
}

/**
 * Recupera y migra los movimientos trazables de la bitácora de auditoría.
 */
export function obtenerBitacoraAuditoriaAlmacenada(): RegistroAuditoria[] {
  const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.BITACORA_AUDITORIA);
  if (!textoCrudo) return [];
  try {
    const listaCruda = JSON.parse(textoCrudo) as Record<string, unknown>[];
    if (!Array.isArray(listaCruda)) return [];
    return listaCruda.map((crudo) => ({
      id: String(crudo.id ?? `audit-${Date.now()}`),
      accion: normalizarAccionAuditoria(crudo.accion ?? crudo.action),
      idEmpleado: String(crudo.idEmpleado ?? crudo.employeeId ?? ''),
      nombreEmpleado: String(crudo.nombreEmpleado ?? crudo.employeeName ?? ''),
      ejecutadoPor: String(crudo.ejecutadoPor ?? crudo.performedBy ?? ''),
      marcaTemporalIso: String(
        crudo.marcaTemporalIso ?? crudo.timestamp ?? new Date().toISOString()
      ),
      etiquetaFecha: String(crudo.etiquetaFecha ?? crudo.dateLabel ?? ''),
      detalles: String(crudo.detalles ?? crudo.details ?? '')
    }));
  } catch {
    return [];
  }
}

/**
 * Guarda la bitácora completa de movimientos administrativos.
 */
export function guardarBitacoraAuditoriaAlmacenada(registros: RegistroAuditoria[]): void {
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.BITACORA_AUDITORIA,
    JSON.stringify(registros)
  );
}

/**
 * Normaliza la categoría de un descuento almacenado.
 */
function normalizarCategoriaDescuento(categoriaCruda: unknown): CategoriaDescuento {
  const texto = String(categoriaCruda ?? 'otro');
  if (texto === 'ausencia' || texto === 'material') {
    return 'material';
  }
  if (texto === 'adelanto' || texto === 'prestamo' || texto === 'herramienta') {
    return texto;
  }
  return 'otro';
}

/**
 * Recupera la lista de descuentos aplicados en planilla.
 */
export function obtenerDescuentosAlmacenados(): DescuentoPlanilla[] {
  try {
    const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.DESCUENTOS);
    if (!textoCrudo) return [];
    const listaCruda = JSON.parse(textoCrudo) as Record<string, unknown>[];
    if (!Array.isArray(listaCruda)) return [];
    return listaCruda.map((crudo) => ({
      id: String(crudo.id ?? `desc-${Date.now()}`),
      idEmpleado: String(crudo.idEmpleado ?? ''),
      fecha: String(crudo.fecha ?? ''),
      categoria: normalizarCategoriaDescuento(crudo.categoria),
      motivo: String(crudo.motivo ?? ''),
      monto: Number(crudo.monto ?? 0) || 0,
      asignadoPor: String(crudo.asignadoPor ?? 'Administración'),
      creadoEn: String(crudo.creadoEn ?? new Date().toISOString())
    }));
  } catch {
    return [];
  }
}

/**
 * Persiste el catálogo de descuentos en `localStorage`.
 */
export function guardarDescuentosAlmacenados(descuentos: DescuentoPlanilla[]): void {
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.DESCUENTOS, JSON.stringify(descuentos));
}

/**
 * Recupera las fechas ISO marcadas explícitamente como Feriado / Asueto por el Patrón.
 */
export function obtenerFeriadosAutorizadosAlmacenados(): string[] {
  try {
    const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.FERIADOS_AUTORIZADOS);
    if (!textoCrudo) return [];
    const lista = JSON.parse(textoCrudo) as unknown[];
    return Array.isArray(lista) ? lista.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Persiste las fechas ISO autorizadas como Feriado / Asueto por el Patrón.
 */
export function guardarFeriadosAutorizadosAlmacenados(fechasIso: string[]): void {
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.FERIADOS_AUTORIZADOS,
    JSON.stringify(fechasIso)
  );
}

/**
 * Recupera el mapa de trabajadores marcados como pagados en efectivo por período catorcenal.
 */
export function obtenerPagosEfectivoPorPeriodoAlmacenados(): Record<string, string[]> {
  try {
    const textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.PAGOS_EFECTIVO_PERIODO);
    if (!textoCrudo) return {};
    const objeto = JSON.parse(textoCrudo) as Record<string, unknown>;
    if (!objeto || typeof objeto !== 'object' || Array.isArray(objeto)) return {};
    const limpio: Record<string, string[]> = {};
    for (const [idPeriodo, lista] of Object.entries(objeto)) {
      if (Array.isArray(lista)) {
        limpio[idPeriodo] = lista.map(String);
      }
    }
    return limpio;
  } catch {
    return {};
  }
}

/**
 * Persiste el mapa de trabajadores marcados como pagados en efectivo por período catorcenal.
 */
export function guardarPagosEfectivoPorPeriodoAlmacenados(
  pagosPorPeriodo: Record<string, string[]>
): void {
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.PAGOS_EFECTIVO_PERIODO,
    JSON.stringify(pagosPorPeriodo)
  );
}

/**
 * Recupera el catálogo de plantas o lugares de trabajo configurados por el Patrón.
 */
export function obtenerPlantasAlmacenadas(): PlantaTrabajo[] {
  let textoCrudo: string | null = null;
  try {
    textoCrudo = localStorage.getItem(CLAVES_ALMACENAMIENTO.PLANTAS);
  } catch {
    return PLANTAS_INICIALES;
  }
  if (!textoCrudo) {
    escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.PLANTAS, JSON.stringify(PLANTAS_INICIALES));
    return PLANTAS_INICIALES;
  }
  try {
    const listaCruda = JSON.parse(textoCrudo) as unknown[];
    if (!Array.isArray(listaCruda)) return PLANTAS_INICIALES;
    const limpias: PlantaTrabajo[] = [];
    const nombresVistos = new Set<string>();
    for (let indice = 0; indice < listaCruda.length; indice += 1) {
      const elemento = listaCruda[indice];
      if (elemento && typeof elemento === 'object') {
        const crudo = elemento as Record<string, unknown>;
        const nombre = String(crudo.nombre ?? '').trim();
        const clave = nombre.toLowerCase();
        if (nombre && !nombresVistos.has(clave)) {
          nombresVistos.add(clave);
          limpias.push({
            id: String(crudo.id ?? `planta-${indice}-${Date.now()}`),
            nombre
          });
        }
      } else if (typeof elemento === 'string') {
        const nombre = elemento.trim();
        const clave = nombre.toLowerCase();
        if (nombre && !nombresVistos.has(clave)) {
          nombresVistos.add(clave);
          limpias.push({
            id: `planta-${indice}-${Date.now()}`,
            nombre
          });
        }
      }
    }
    return limpias;
  } catch {
    return PLANTAS_INICIALES;
  }
}

/**
 * Persiste el catálogo de plantas o lugares de trabajo en `localStorage`.
 */
export function guardarPlantasAlmacenadas(plantas: PlantaTrabajo[]): void {
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.PLANTAS, JSON.stringify(plantas));
}

/**
 * Garantiza una única actualización automática en navegadores que ya habían abierto la app antes
 * de incluir las cuentas demo (`chino`, `fredy`) y las dos catorcenas completas de ejemplo.
 */
export function sincronizarSemillaDemoInicial(): void {
  let versionGuardada: string | null = null;
  try {
    versionGuardada = localStorage.getItem(CLAVES_ALMACENAMIENTO.SEMILLA_DEMO);
  } catch {
    return;
  }
  if (versionGuardada === VERSION_SEMILLA_DEMO) {
    return;
  }

  const plantasActuales = obtenerPlantasAlmacenadas();
  const inicialesNormalizados = obtenerEmpleadosInicialesNormalizados();
  const empleadosActuales = obtenerEmpleadosAlmacenados();

  const empleadosCombinados = [...empleadosActuales];
  for (const cuentaDemo of inicialesNormalizados) {
    const yaExiste = empleadosCombinados.some(
      (item) => item.usuario.toLowerCase() === cuentaDemo.usuario.toLowerCase()
    );
    if (!yaExiste) {
      const indiceInsercion = Math.min(1, empleadosCombinados.length);
      empleadosCombinados.splice(indiceInsercion, 0, cuentaDemo);
    }
  }
  guardarEmpleadosAlmacenados(empleadosCombinados);

  const registrosExistentes = obtenerRegistrosDiariosAlmacenados();
  const soloSemillaHeredada =
    registrosExistentes.length === 0 ||
    registrosExistentes.every(
      (item) =>
        item.id.startsWith('log-') ||
        item.id.startsWith('auto-desc-') ||
        item.id.startsWith('demo-')
    );

  const registrosDemo = construirRegistrosDemoCatorcenas(empleadosCombinados, plantasActuales);
  if (soloSemillaHeredada) {
    guardarRegistrosDiariosAlmacenados(registrosDemo);
  } else {
    const llavesExistentes = new Set(
      registrosExistentes.map((item) => `${item.idEmpleado}::${item.fecha}`)
    );
    const faltantes = registrosDemo.filter(
      (item) => !llavesExistentes.has(`${item.idEmpleado}::${item.fecha}`)
    );
    if (faltantes.length > 0) {
      guardarRegistrosDiariosAlmacenados([...registrosExistentes, ...faltantes]);
    }
  }

  const mensajesActuales = obtenerMensajesAlmacenados();
  const mensajesHeredados =
    mensajesActuales.length === 0 ||
    mensajesActuales.every((m) => m.id === 'msg-1' || m.id === 'msg-2' || m.id.startsWith('demo-'));
  if (mensajesHeredados) {
    guardarMensajesAlmacenados(construirMensajesDemo());
  }

  const descuentosActuales = obtenerDescuentosAlmacenados();
  if (descuentosActuales.length === 0) {
    guardarDescuentosAlmacenados(construirDescuentosDemo());
  }

  const auditoriaActual = obtenerBitacoraAuditoriaAlmacenada();
  if (auditoriaActual.length === 0) {
    guardarBitacoraAuditoriaAlmacenada(construirAuditoriaDemo());
  }

  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.SEMILLA_DEMO, VERSION_SEMILLA_DEMO);
}

/**
 * Restablece todos los conjuntos de datos locales a sus valores iniciales de fábrica.
 */
export function restablecerTodosLosDatosPorDefecto(): void {
  const empleadosNormalizados = obtenerEmpleadosInicialesNormalizados();
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.EMPLEADOS,
    JSON.stringify(empleadosNormalizados)
  );
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.PLANTAS, JSON.stringify(PLANTAS_INICIALES));
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.REGISTROS_DIARIOS,
    JSON.stringify(construirRegistrosDemoCatorcenas(empleadosNormalizados, PLANTAS_INICIALES))
  );
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.MENSAJES,
    JSON.stringify(construirMensajesDemo())
  );
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.MONEDA, 'Q');
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.BITACORA_AUDITORIA,
    JSON.stringify(construirAuditoriaDemo())
  );
  escribirLocalStorageSeguro(
    CLAVES_ALMACENAMIENTO.DESCUENTOS,
    JSON.stringify(construirDescuentosDemo())
  );
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.FERIADOS_AUTORIZADOS, JSON.stringify([]));
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.PAGOS_EFECTIVO_PERIODO, JSON.stringify({}));
  escribirLocalStorageSeguro(CLAVES_ALMACENAMIENTO.SEMILLA_DEMO, VERSION_SEMILLA_DEMO);
}
