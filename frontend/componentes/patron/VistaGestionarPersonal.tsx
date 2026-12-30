import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Empleado, MonedaPlanilla, RolUsuario } from '../../tipos';
import {
  calcularDiarioDesdeMensual,
  calcularMensualDesdeDiario,
  calcularTarifaHoraDesdeDiario,
  FACTOR_HORA_EXTRA_NORMAL,
  limpiarEntradaDecimal
} from '../../dominio/calculosPlanilla';
import { formatearMoneda } from '../../dominio/fechasCatorcena';
import { ImagenAvatar } from '../ImagenAvatar';
import { ModalVisorFotoPerfil } from '../compartidos/ModalVisorFotoPerfil';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { EstadoVacioIlustrado } from '../compartidos/ComponentesEstadoUX';
import {
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  VARIANTE_CONTENEDOR_STAGGER,
  VARIANTE_ITEM_STAGGER
} from '../../dominio/configuracionMotion';
import {
  Crown,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCog,
  Users,
  X
} from 'lucide-react';

interface PropiedadesVistaGestionarPersonal {
  trabajadores: Empleado[];
  idUsuarioActual?: string;
  moneda: MonedaPlanilla;
  nubeActiva?: boolean;
  alCrearTrabajador: (trabajador: Empleado) => void;
  alActualizarTrabajador: (trabajadorActualizado: Empleado, trabajadorPrevio: Empleado) => void;
  alEliminarTrabajador: (trabajador: Empleado) => void;
}

const FOTO_PERFIL_PREDETERMINADA =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&h=120&fit=crop&crop=face';

const OPCIONES_ROL: {
  id: RolUsuario;
  etiqueta: string;
  Icono: React.FC<{ className?: string }>;
}[] = [
  { id: 'trabajador', etiqueta: 'Trabajador', Icono: User },
  { id: 'administrador', etiqueta: 'Administrador', Icono: ShieldCheck },
  { id: 'patron', etiqueta: 'Jefe', Icono: Crown }
];

/**
 * Vista Gestionar Personal.
 * Permite crear personas con rol Trabajador, Administrador o Jefe,
 * adaptando automáticamente los campos requeridos por cada tipo de cuenta.
 */
export const VistaGestionarPersonal: React.FC<PropiedadesVistaGestionarPersonal> = ({
  trabajadores,
  idUsuarioActual,
  moneda,
  nubeActiva = false,
  alCrearTrabajador,
  alActualizarTrabajador,
  alEliminarTrabajador
}) => {
  const [consultaBusqueda, setConsultaBusqueda] = useState('');
  const [mostrarModalAgregar, setMostrarModalAgregar] = useState(false);

  // Estado de formulario para nuevo integrante
  const [rolNuevoIntegrante, setRolNuevoIntegrante] = useState<RolUsuario>('trabajador');
  const [nombreNuevoTrabajador, setNombreNuevoTrabajador] = useState('');
  const [usuarioNuevoTrabajador, setUsuarioNuevoTrabajador] = useState('');
  const [contrasenaNuevoTrabajador, setContrasenaNuevoTrabajador] = useState('123');
  const [mostrarContrasenaNuevo, setMostrarContrasenaNuevo] = useState(false);
  const [puestoNuevoTrabajador, setPuestoNuevoTrabajador] = useState('Operario Industrial');
  const [salarioDiarioNuevo, setSalarioDiarioNuevo] = useState('275');
  const [salarioMensualNuevo, setSalarioMensualNuevo] = useState('6600');
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  // Estado de modal de edición
  const [trabajadorEnEdicion, setTrabajadorEnEdicion] = useState<Empleado | null>(null);
  const [edicionRol, setEdicionRol] = useState<RolUsuario>('trabajador');
  const [edicionNombreTexto, setEdicionNombreTexto] = useState('');
  const [edicionMensualTexto, setEdicionMensualTexto] = useState('');
  const [edicionDiarioTexto, setEdicionDiarioTexto] = useState('');
  const [edicionContrasenaTexto, setEdicionContrasenaTexto] = useState('');
  const [mostrarContrasenaEdicion, setMostrarContrasenaEdicion] = useState(false);
  const [edicionPuestoTexto, setEdicionPuestoTexto] = useState('');
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

  // Estado de confirmación de baja y visor de foto
  const [trabajadorPorEliminar, setTrabajadorPorEliminar] = useState<Empleado | null>(null);
  const [fotoPreviaModal, setFotoPreviaModal] = useState<{
    url: string;
    nombre: string;
    puesto: string;
  } | null>(null);

  const conteosPersonal = useMemo(() => {
    const enPlanilla = trabajadores.filter((item) => item.rol !== 'patron').length;
    const administradores = trabajadores.filter((item) => item.rol === 'administrador').length;
    const jefes = trabajadores.filter((item) => item.rol === 'patron').length;
    return { enPlanilla, administradores, jefes };
  }, [trabajadores]);

  const trabajadoresFiltrados = useMemo(() => {
    const prioridadRol: Record<RolUsuario, number> = {
      patron: 0,
      administrador: 1,
      trabajador: 2
    };
    const busqueda = consultaBusqueda.toLowerCase();

    return trabajadores
      .filter(
        (trabajador) =>
          trabajador.nombre.toLowerCase().includes(busqueda) ||
          trabajador.puesto.toLowerCase().includes(busqueda) ||
          trabajador.usuario.toLowerCase().includes(busqueda) ||
          (trabajador.rol === 'patron' && 'jefe'.includes(busqueda)) ||
          (trabajador.rol === 'administrador' && 'administrador'.includes(busqueda))
      )
      .sort((a, b) => prioridadRol[a.rol] - prioridadRol[b.rol]);
  }, [trabajadores, consultaBusqueda]);

  const alCambiarMensualCrear = (valorCrudo: string) => {
    const limpio = limpiarEntradaDecimal(valorCrudo);
    setSalarioMensualNuevo(limpio);
    if (limpio !== '' && !isNaN(Number(limpio))) {
      setSalarioDiarioNuevo(String(calcularDiarioDesdeMensual(parseFloat(limpio))));
    } else {
      setSalarioDiarioNuevo('');
    }
  };

  const alCambiarDiarioCrear = (valorCrudo: string) => {
    const limpio = limpiarEntradaDecimal(valorCrudo);
    setSalarioDiarioNuevo(limpio);
    if (limpio !== '' && !isNaN(Number(limpio))) {
      setSalarioMensualNuevo(String(calcularMensualDesdeDiario(parseFloat(limpio))));
    } else {
      setSalarioMensualNuevo('');
    }
  };

  const esCuentaFundadoraAjena = (colaborador: Empleado) =>
    colaborador.usuario.toLowerCase() === 'anllisom' && colaborador.id !== idUsuarioActual;

  const esUltimoJefeDelSistema = (colaborador: Empleado) =>
    colaborador.rol === 'patron' && conteosPersonal.jefes <= 1;

  const esCuentaPrincipalBloqueada = (colaborador: Empleado) =>
    colaborador.id === idUsuarioActual ||
    colaborador.usuario.toLowerCase() === 'anllisom' ||
    esUltimoJefeDelSistema(colaborador);

  const abrirModalNuevo = () => {
    setErrorFormulario(null);
    setRolNuevoIntegrante('trabajador');
    setNombreNuevoTrabajador('');
    setUsuarioNuevoTrabajador('');
    setContrasenaNuevoTrabajador('123');
    setMostrarContrasenaNuevo(false);
    setPuestoNuevoTrabajador('Operario Industrial');
    setSalarioDiarioNuevo('275');
    setSalarioMensualNuevo('6600');
    setMostrarModalAgregar(true);
  };

  const alEnviarCreacion = (evento: React.FormEvent) => {
    evento.preventDefault();
    const nombreLimpio = nombreNuevoTrabajador.trim();
    const usuarioLimpio = usuarioNuevoTrabajador.trim().toLowerCase().replace(/^@/, '');
    const contrasenaLimpia = contrasenaNuevoTrabajador.trim();

    if (!nombreLimpio || !usuarioLimpio) {
      setErrorFormulario('Ingresa el nombre completo y usuario de acceso.');
      return;
    }
    if (!contrasenaLimpia) {
      setErrorFormulario('Ingresa una contraseña de acceso.');
      return;
    }
    if (trabajadores.some((trabajador) => trabajador.usuario.toLowerCase() === usuarioLimpio)) {
      setErrorFormulario(`El usuario "${usuarioLimpio}" ya existe. Usa otro identificador.`);
      return;
    }

    const esJefe = rolNuevoIntegrante === 'patron';
    const diarioIngresado = parseFloat(salarioDiarioNuevo);
    const mensualIngresado = parseFloat(salarioMensualNuevo);
    const salarioDiario = esJefe
      ? 0
      : Number.isFinite(diarioIngresado) && diarioIngresado > 0
        ? diarioIngresado
        : Number.isFinite(mensualIngresado) && mensualIngresado > 0
          ? calcularDiarioDesdeMensual(mensualIngresado)
          : 0;

    if (!esJefe && salarioDiario <= 0) {
      setErrorFormulario('Ingresa un salario diario o mensual válido mayor a 0.');
      return;
    }

    const salarioMensual = esJefe
      ? 0
      : Number.isFinite(mensualIngresado) && mensualIngresado > 0
        ? mensualIngresado
        : calcularMensualDesdeDiario(salarioDiario);
    const tarifaHora = esJefe ? 0 : calcularTarifaHoraDesdeDiario(salarioDiario);

    const nuevoTrabajador: Empleado = {
      id: `${esJefe ? 'patron' : 'emp'}-${Date.now()}`,
      nombre: nombreLimpio,
      usuario: usuarioLimpio,
      contrasena: contrasenaLimpia,
      rol: rolNuevoIntegrante,
      fotoPerfil: FOTO_PERFIL_PREDETERMINADA,
      puesto: esJefe
        ? 'Jefe / Administración'
        : puestoNuevoTrabajador.trim() || 'Operario Industrial',
      telefono: '',
      salarioMensual: esJefe ? 0 : Number(salarioMensual.toFixed(2)),
      salarioDiario: esJefe ? 0 : Number(salarioDiario.toFixed(3)),
      tarifaPorHora: tarifaHora,
      multiplicadorHoraExtra: FACTOR_HORA_EXTRA_NORMAL,
      salarioBaseCatorcenal: esJefe ? 0 : Number((salarioDiario * 12).toFixed(2)),
      estaActivo: true
    };

    alCrearTrabajador(nuevoTrabajador);
    setErrorFormulario(null);
    setMostrarModalAgregar(false);
    setNombreNuevoTrabajador('');
    setUsuarioNuevoTrabajador('');
    setContrasenaNuevoTrabajador('123');
    setMostrarContrasenaNuevo(false);
    setRolNuevoIntegrante('trabajador');
  };

  const alAbrirEdicion = (trabajador: Empleado) => {
    if (esCuentaFundadoraAjena(trabajador)) return;
    const valorDiario =
      trabajador.rol === 'patron'
        ? 0
        : trabajador.salarioDiario ?? Number((trabajador.tarifaPorHora * 8).toFixed(2));
    const valorMensual =
      trabajador.rol === 'patron'
        ? 0
        : trabajador.salarioMensual ?? calcularMensualDesdeDiario(valorDiario);
    setErrorEdicion(null);
    setEdicionRol(trabajador.rol);
    setEdicionNombreTexto(trabajador.nombre);
    setEdicionMensualTexto(valorMensual ? String(valorMensual) : '');
    setEdicionDiarioTexto(valorDiario ? String(valorDiario) : '');
    setEdicionContrasenaTexto(trabajador.contrasena);
    setMostrarContrasenaEdicion(false);
    setEdicionPuestoTexto(trabajador.puesto);
    setTrabajadorEnEdicion(trabajador);
  };

  const alCambiarMensualEdicion = (valorCrudo: string) => {
    const limpio = limpiarEntradaDecimal(valorCrudo);
    setEdicionMensualTexto(limpio);
    if (limpio !== '' && !isNaN(Number(limpio))) {
      setEdicionDiarioTexto(String(calcularDiarioDesdeMensual(parseFloat(limpio))));
    } else {
      setEdicionDiarioTexto('');
    }
  };

  const alCambiarDiarioEdicion = (valorCrudo: string) => {
    const limpio = limpiarEntradaDecimal(valorCrudo);
    setEdicionDiarioTexto(limpio);
    if (limpio !== '' && !isNaN(Number(limpio))) {
      setEdicionMensualTexto(String(calcularMensualDesdeDiario(parseFloat(limpio))));
    } else {
      setEdicionMensualTexto('');
    }
  };

  const huboCambiosEnEdicion = useMemo(() => {
    if (!trabajadorEnEdicion) return false;

    const nombreModificado =
      (edicionNombreTexto.trim() || trabajadorEnEdicion.nombre) !== trabajadorEnEdicion.nombre;
    const rolModificado = edicionRol !== trabajadorEnEdicion.rol;
    const contrasenaModificada =
      (edicionContrasenaTexto.trim() || trabajadorEnEdicion.contrasena) !==
      trabajadorEnEdicion.contrasena;

    if (edicionRol === 'patron') {
      return nombreModificado || rolModificado || contrasenaModificada;
    }

    const diarioInicial =
      trabajadorEnEdicion.salarioDiario ??
      Number((trabajadorEnEdicion.tarifaPorHora * 8).toFixed(2));
    const mensualInicial =
      trabajadorEnEdicion.salarioMensual ?? calcularMensualDesdeDiario(diarioInicial);

    const numeroDiario =
      parseFloat(edicionDiarioTexto) ||
      (parseFloat(edicionMensualTexto)
        ? calcularDiarioDesdeMensual(parseFloat(edicionMensualTexto))
        : 0);
    const numeroMensual =
      parseFloat(edicionMensualTexto) || calcularMensualDesdeDiario(numeroDiario);

    const puestoModificado =
      (edicionPuestoTexto.trim() || trabajadorEnEdicion.puesto) !==
      trabajadorEnEdicion.puesto;
    const salarioDiarioModificado = Math.abs(numeroDiario - diarioInicial) > 0.001;
    const salarioMensualModificado = Math.abs(numeroMensual - mensualInicial) > 0.01;

    return (
      nombreModificado ||
      rolModificado ||
      contrasenaModificada ||
      puestoModificado ||
      salarioDiarioModificado ||
      salarioMensualModificado
    );
  }, [
    trabajadorEnEdicion,
    edicionNombreTexto,
    edicionRol,
    edicionContrasenaTexto,
    edicionPuestoTexto,
    edicionDiarioTexto,
    edicionMensualTexto
  ]);

  const alEnviarEdicion = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!trabajadorEnEdicion) return;
    if (esCuentaFundadoraAjena(trabajadorEnEdicion)) return;

    const nombreLimpio = edicionNombreTexto.trim();
    const contrasenaLimpia = edicionContrasenaTexto.trim();
    if (!nombreLimpio) {
      setErrorEdicion('El nombre completo no puede quedar vacío.');
      return;
    }
    if (!contrasenaLimpia && !nubeActiva) {
      setErrorEdicion('La contraseña de acceso no puede quedar vacía.');
      return;
    }

    if (
      trabajadorEnEdicion.rol === 'patron' &&
      edicionRol !== 'patron' &&
      conteosPersonal.jefes <= 1
    ) {
      setErrorEdicion('Debe permanecer al menos una cuenta de Jefe activa en el sistema.');
      return;
    }

    if (!huboCambiosEnEdicion) {
      setTrabajadorEnEdicion(null);
      return;
    }

    const esJefe = edicionRol === 'patron';
    const diarioIngresado = parseFloat(edicionDiarioTexto);
    const mensualIngresado = parseFloat(edicionMensualTexto);
    const numeroDiario = esJefe
      ? 0
      : Number.isFinite(diarioIngresado) && diarioIngresado > 0
        ? diarioIngresado
        : Number.isFinite(mensualIngresado) && mensualIngresado > 0
          ? calcularDiarioDesdeMensual(mensualIngresado)
          : 0;

    if (!esJefe && numeroDiario <= 0) {
      setErrorEdicion('Ingresa un salario diario o mensual válido mayor a 0.');
      return;
    }

    const numeroMensual = esJefe
      ? 0
      : Number.isFinite(mensualIngresado) && mensualIngresado > 0
        ? mensualIngresado
        : calcularMensualDesdeDiario(numeroDiario);
    const numeroTarifaHora = esJefe ? 0 : calcularTarifaHoraDesdeDiario(numeroDiario);

    const actualizado: Empleado = {
      ...trabajadorEnEdicion,
      nombre: nombreLimpio,
      rol: edicionRol,
      contrasena: contrasenaLimpia,
      puesto: esJefe
        ? 'Jefe / Administración'
        : edicionPuestoTexto.trim() === 'Jefe / Administración' || !edicionPuestoTexto.trim()
          ? 'Operario Industrial'
          : edicionPuestoTexto.trim(),
      salarioMensual: esJefe ? 0 : Number(numeroMensual.toFixed(2)),
      salarioDiario: esJefe ? 0 : Number(numeroDiario.toFixed(3)),
      tarifaPorHora: numeroTarifaHora,
      multiplicadorHoraExtra: FACTOR_HORA_EXTRA_NORMAL,
      salarioBaseCatorcenal: esJefe ? 0 : Number((numeroDiario * 12).toFixed(2))
    };

    alActualizarTrabajador(actualizado, trabajadorEnEdicion);
    setErrorEdicion(null);
    setTrabajadorEnEdicion(null);
  };

  const vistaPreviaDiariaCrear = parseFloat(salarioDiarioNuevo) || 0;
  const vistaPreviaHoraCrear = calcularTarifaHoraDesdeDiario(vistaPreviaDiariaCrear);

  const vistaPreviaDiariaEdicion = parseFloat(edicionDiarioTexto) || 0;
  const vistaPreviaHoraEdicion = calcularTarifaHoraDesdeDiario(vistaPreviaDiariaEdicion);

  return (
    <div
      data-interfaz-menu="true"
      className="w-full flex-1 min-h-0 flex flex-col gap-2 max-w-2xl mx-auto select-none"
    >
      {/* Cabecera amarillo con anaranjado y acción principal verde */}
      <div className="shrink-0 tarjeta-industrial border border-amber-500/45 rounded-xl px-3 py-2 shadow-sm flex items-center justify-between gap-2 animacion-escalon-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-500/25 to-orange-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
              <UserCog className="w-3.5 h-3.5 text-amber-300" />
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              Gestionar Personal
            </h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap mt-1 tabular-nums">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/55 text-[10px] font-black text-amber-200 leading-none">
              <Users className="w-2.5 h-2.5 text-amber-300 shrink-0" />
              <span>{conteosPersonal.enPlanilla} en planilla</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/55 text-[10px] font-black text-sky-200 leading-none">
              <ShieldCheck className="w-2.5 h-2.5 text-sky-300 shrink-0" />
              <span>
                {conteosPersonal.administradores} administrador
                {conteosPersonal.administradores === 1 ? '' : 'es'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/55 text-[10px] font-black text-indigo-200 leading-none">
              <Crown className="w-2.5 h-2.5 text-indigo-300 shrink-0" />
              <span>
                {conteosPersonal.jefes} jefe{conteosPersonal.jefes === 1 ? '' : 's'}
              </span>
            </span>
          </div>
        </div>

        <motion.button
          type="button"
          {...PROPS_PULSO_TACTIL}
          onClick={abrirModalNuevo}
          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white font-black text-xs flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] cursor-pointer shrink-0 transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Agregar Nuevo</span>
        </motion.button>
      </div>

      <div className="relative shrink-0">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-amber-400" />
        <input
          type="text"
          placeholder="Buscar por nombre, usuario, puesto o rol..."
          value={consultaBusqueda}
          onChange={(evento) => setConsultaBusqueda(evento.target.value)}
          className="w-full h-[36px] bg-white/[0.06] backdrop-blur-md border border-amber-500/40 rounded-xl pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400 transition-colors"
        />
      </div>

      <div className="w-full flex-1 min-h-0 border border-amber-500/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(245,158,11,0.22)] flex flex-col tarjeta-industrial">
        {trabajadoresFiltrados.length > 0 ? (
          <motion.div
            variants={VARIANTE_CONTENEDOR_STAGGER}
            initial="oculto"
            animate="visible"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.08] px-2.5 py-1"
          >
            {trabajadoresFiltrados.map((trabajador) => {
              const esJefe = trabajador.rol === 'patron';
              const esAdmin = trabajador.rol === 'administrador';
              const valorDiario = trabajador.salarioDiario || trabajador.tarifaPorHora * 8;
              const protegido = esCuentaPrincipalBloqueada(trabajador);
              const edicionBloqueada = esCuentaFundadoraAjena(trabajador);

              return (
                <motion.div
                  key={trabajador.id}
                  variants={VARIANTE_ITEM_STAGGER}
                  className="py-2.5 px-1.5 flex items-center justify-between gap-2 text-xs bg-transparent hover:bg-amber-500/10 transition-colors rounded-lg"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() =>
                        setFotoPreviaModal({
                          url: trabajador.fotoPerfil,
                          nombre: trabajador.nombre,
                          puesto: trabajador.puesto
                        })
                      }
                      aria-label={`Ver foto de ${trabajador.nombre}`}
                      className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
                    >
                      <ImagenAvatar
                        origenUrl={trabajador.fotoPerfil}
                        textoAlternativo={trabajador.nombre}
                        clasesCss={`w-9 h-9 rounded-full object-cover border-2 ${
                          esJefe
                            ? 'border-indigo-400/80'
                            : esAdmin
                              ? 'border-sky-400/80'
                              : 'border-amber-400/75'
                        }`}
                      />
                    </motion.button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="font-bold text-white text-xs truncate leading-tight">
                          {trabajador.nombre}
                        </p>
                        {esJefe && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-indigo-500/25 border border-indigo-400/55 text-[9px] font-black uppercase tracking-wide text-indigo-200 leading-none">
                            Jefe
                          </span>
                        )}
                        {esAdmin && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/55 text-[9px] font-black uppercase tracking-wide text-sky-200 leading-none">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1 text-[10px] tabular-nums">
                        <span className="text-sky-300 font-medium truncate min-w-0">
                          @{trabajador.usuario}
                        </span>
                        {esJefe ? (
                          <span className="min-w-[90px] text-center px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/40 text-indigo-200 font-bold whitespace-nowrap shrink-0">
                            Solo Jefatura
                          </span>
                        ) : (
                          <span className="min-w-[90px] text-center px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold whitespace-nowrap shrink-0">
                            {formatearMoneda(valorDiario, moneda)}/día
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      disabled={edicionBloqueada}
                      {...(edicionBloqueada ? {} : PROPS_PULSO_TACTIL)}
                      onClick={() => alAbrirEdicion(trabajador)}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
                        edicionBloqueada
                          ? 'bg-slate-800/70 border-slate-700 text-slate-500 cursor-not-allowed shadow-sm'
                          : 'bg-gradient-to-br from-[#ea580c] via-[#f59e0b] to-[#d97706] hover:from-[#f97316] hover:to-[#f59e0b] border-amber-300/65 text-white font-black shadow-[0_0_9px_-2px_rgba(251,191,36,0.4)] hover:shadow-[0_0_12px_-1px_rgba(251,191,36,0.55)] cursor-pointer'
                      }`}
                      title={
                        edicionBloqueada
                          ? 'Solo la cuenta principal anllisom puede editar sus propios datos'
                          : 'Modificar datos'
                      }
                      aria-label={`Editar a ${trabajador.nombre}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </motion.button>
                    <motion.button
                      type="button"
                      disabled={protegido}
                      {...(protegido ? {} : PROPS_PULSO_TACTIL)}
                      onClick={() => setTrabajadorPorEliminar(trabajador)}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
                        protegido
                          ? 'bg-slate-800/70 border-slate-700 text-slate-500 cursor-not-allowed shadow-sm'
                          : 'bg-gradient-to-br from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 border-red-300/65 text-white shadow-[0_0_9px_-2px_rgba(248,113,113,0.4)] hover:shadow-[0_0_12px_-1px_rgba(248,113,113,0.55)] cursor-pointer'
                      }`}
                      title={
                        protegido
                          ? 'La cuenta principal, activa o único Jefe no puede eliminarse'
                          : 'Eliminar cuenta'
                      }
                      aria-label={`Eliminar a ${trabajador.nombre}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <EstadoVacioIlustrado
            Icono={Users}
            acento="amber"
            titulo="Sin personal coincidente"
            descripcion={
              consultaBusqueda.trim()
                ? `No encontramos integrantes que coincidan con "${consultaBusqueda}".`
                : 'Aún no hay personal registrado.'
            }
            accion={
              consultaBusqueda.trim()
                ? {
                    etiqueta: 'Limpiar búsqueda',
                    alPulsar: () => setConsultaBusqueda('')
                  }
                : undefined
            }
          />
        )}
      </div>

      {/* Modal: Agregar Nuevo Integrante */}
      <ModalAnimado
        estaAbierto={mostrarModalAgregar}
        alCerrar={() => setMostrarModalAgregar(false)}
        etiquetaAria="Agregar Nuevo Integrante"
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-emerald-500/50 rounded-2xl p-4 space-y-3 shadow-[0_20px_50px_-15px_rgba(16,185,129,0.3)] text-xs max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-emerald-500/25 pb-2.5 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-transparent -mx-4 -mt-4 px-4 pt-3.5 rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/25 border border-emerald-400/60 flex items-center justify-center shadow-sm">
              <Plus className="w-4 h-4 text-emerald-300" />
            </span>
            <div>
              <h4 className="font-bold text-white text-sm leading-tight">
                Agregar Nuevo Integrante
              </h4>
              <p className="text-[10px] text-emerald-300/90 font-medium">
                {rolNuevoIntegrante === 'patron'
                  ? 'Acceso de jefatura sin registro diario'
                  : rolNuevoIntegrante === 'administrador'
                    ? 'Trabajador en planilla con rol administrador'
                    : 'Alta inmediata en planilla operativa'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMostrarModalAgregar(false)}
            aria-label="Cerrar formulario"
            className="text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg p-1.5 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={alEnviarCreacion} className="space-y-2.5">
          {errorFormulario && (
            <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs font-medium">
              {errorFormulario}
            </div>
          )}

          {/* Selector web de Rol: Trabajador | Administrador | Jefe */}
          <div>
            <span className="block text-emerald-200 font-bold mb-1">Tipo de Cuenta *</span>
            <div className="p-1 rounded-xl bg-slate-950 border border-emerald-500/30">
              <div className="grid grid-cols-3 gap-1">
                {OPCIONES_ROL.map((opcion) => {
                  const activo = rolNuevoIntegrante === opcion.id;
                  const Icono = opcion.Icono;
                  return (
                    <button
                      key={opcion.id}
                      type="button"
                      onClick={() => {
                        setErrorFormulario(null);
                        setRolNuevoIntegrante(opcion.id);
                      }}
                      className={`relative z-10 py-2 px-1 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        activo
                          ? opcion.id === 'patron'
                            ? 'text-white'
                            : 'text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {activo && (
                        <motion.span
                          layoutId="rol-nuevo-integrante"
                          transition={RESORTE_INDICADOR}
                          className={`absolute inset-0 -z-10 rounded-lg shadow-md ${
                            opcion.id === 'trabajador'
                              ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                              : opcion.id === 'administrador'
                                ? 'bg-gradient-to-r from-sky-400 to-cyan-400'
                                : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                          }`}
                        />
                      )}
                      <Icono className="w-3 h-3 shrink-0" />
                      <span className="truncate">{opcion.etiqueta}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {rolNuevoIntegrante === 'administrador' && (
            <div className="px-2.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/65 text-[11px] text-sky-100 leading-snug">
              Registra su día normalmente en planilla; sus opciones avanzadas se habilitarán en el
              tercer rol.
            </div>
          )}

          {rolNuevoIntegrante === 'patron' && (
            <div className="px-2.5 py-2 rounded-xl bg-indigo-500/20 border border-indigo-400/65 text-[11px] text-indigo-100 leading-snug">
              Cuenta de Jefe: solo necesita nombre, usuario y contraseña. No registra asistencia ni
              entra en planilla.
            </div>
          )}

          <div>
            <label className="block text-sky-200 font-bold mb-1">Nombre Completo *</label>
            <input
              type="text"
              required
              placeholder="Ingresa el nombre completo"
              value={nombreNuevoTrabajador}
              onChange={(evento) => setNombreNuevoTrabajador(evento.target.value)}
              className="w-full bg-sky-950/20 border border-sky-500/40 rounded-lg px-2.5 py-2 text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sky-200 font-bold mb-1">Usuario *</label>
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Nombre de usuario"
                value={usuarioNuevoTrabajador}
                onChange={(evento) => setUsuarioNuevoTrabajador(evento.target.value)}
                className="w-full bg-sky-950/20 border border-sky-500/40 rounded-lg px-2.5 py-2 text-sky-100 placeholder-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-amber-200 font-bold mb-1">Contraseña *</label>
              <div className="relative">
                <input
                  type={mostrarContrasenaNuevo ? 'text' : 'password'}
                  required
                  value={contrasenaNuevoTrabajador}
                  onChange={(evento) => setContrasenaNuevoTrabajador(evento.target.value)}
                  className="w-full bg-amber-950/20 border border-amber-500/40 rounded-lg pl-2.5 pr-9 py-2 text-amber-200 font-mono font-bold focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setMostrarContrasenaNuevo((previo) => !previo)}
                  aria-label={
                    mostrarContrasenaNuevo ? 'Ocultar contraseña' : 'Ver contraseña'
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-amber-300/80 hover:text-amber-200 flex items-center justify-center cursor-pointer transition-colors"
                >
                  {mostrarContrasenaNuevo ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {rolNuevoIntegrante !== 'patron' && (
            <>
              <div>
                <label className="block text-violet-200 font-bold mb-1">Puesto / Cargo</label>
                <input
                  type="text"
                  placeholder="Puesto o cargo en planta"
                  value={puestoNuevoTrabajador}
                  onChange={(evento) => setPuestoNuevoTrabajador(evento.target.value)}
                  className="w-full bg-violet-950/20 border border-violet-500/40 rounded-lg px-2.5 py-2 text-white placeholder-slate-400 focus:outline-none focus:border-violet-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-emerald-950/15 border border-emerald-500/35">
                <div>
                  <label className="block text-emerald-200 font-bold mb-1">
                    Salario / Mes ({moneda})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="6600"
                    value={salarioMensualNuevo}
                    onChange={(evento) => alCambiarMensualCrear(evento.target.value)}
                    className="w-full bg-slate-950/90 border border-emerald-500/35 rounded-lg px-2.5 py-2 text-white font-bold tabular-nums focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-emerald-200 font-bold mb-1">
                    Salario / Día ({moneda})
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="275"
                    value={salarioDiarioNuevo}
                    onChange={(evento) => alCambiarDiarioCrear(evento.target.value)}
                    className="w-full bg-slate-950/90 border border-emerald-500/45 rounded-lg px-2.5 py-2 font-black text-emerald-300 tabular-nums focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-950/45 to-orange-950/35 border border-amber-500/45 flex items-center justify-between text-xs tabular-nums">
                <span className="text-amber-200 font-bold">Tarifa Hora Extra:</span>
                <strong className="text-amber-300 font-black">
                  {formatearMoneda(vistaPreviaHoraCrear, moneda)}/h
                </strong>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-emerald-500/20">
            <motion.button
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={() => setMostrarModalAgregar(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
            >
              Cancelar
            </motion.button>
            <motion.button
              type="submit"
              {...PROPS_PULSO_TACTIL}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#00c47c] via-[#10d98b] to-[#00b894] hover:from-[#10e093] hover:via-[#34e39e] hover:to-[#00c8a3] text-white font-black shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] cursor-pointer"
            >
              {rolNuevoIntegrante === 'patron'
                ? 'Guardar Jefe'
                : rolNuevoIntegrante === 'administrador'
                  ? 'Guardar Admin'
                  : 'Guardar Trabajador'}
            </motion.button>
          </div>
        </form>
      </ModalAnimado>

      {/* Modal: Modificar datos según rol */}
      <ModalAnimado
        estaAbierto={Boolean(trabajadorEnEdicion)}
        alCerrar={() => setTrabajadorEnEdicion(null)}
        etiquetaAria={trabajadorEnEdicion ? `Editar ${trabajadorEnEdicion.nombre}` : 'Editar usuario'}
        clasesContenedor="w-full max-w-sm bg-slate-900 border border-amber-500/50 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-[0_20px_50px_-15px_rgba(245,158,11,0.32)] max-h-[90dvh] overflow-y-auto"
      >
        {trabajadorEnEdicion && (
          <>
            <div className="flex items-center justify-between border-b border-amber-500/25 pb-2.5 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 px-4 sm:px-5 pt-3.5 rounded-t-2xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-500/25 border border-amber-400/60 flex items-center justify-center shrink-0 shadow-sm">
                  <Edit2 className="w-4 h-4 text-amber-300" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-bold text-white text-sm truncate leading-tight">
                    Editar {trabajadorEnEdicion.nombre}
                  </h4>
                  <p className="text-[10px] text-amber-300/90 font-medium truncate">
                    @{trabajadorEnEdicion.usuario} ·{' '}
                    {edicionRol === 'patron'
                      ? 'Cuenta de Jefatura'
                      : edicionRol === 'administrador'
                        ? 'Administrador en planilla'
                        : 'Actualiza acceso, salario o puesto'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrabajadorEnEdicion(null)}
                aria-label="Cerrar edición"
                className="text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-lg p-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={alEnviarEdicion} className="space-y-3 text-xs">
              {errorEdicion && (
                <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs font-medium">
                  {errorEdicion}
                </div>
              )}

              <div>
                <label className="block text-sky-200 font-bold mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={edicionNombreTexto}
                  onChange={(evento) => {
                    setErrorEdicion(null);
                    setEdicionNombreTexto(evento.target.value);
                  }}
                  className="w-full bg-sky-950/20 border border-sky-500/40 rounded-lg p-2 text-white focus:outline-none focus:border-sky-400 transition-colors"
                />
              </div>

              {!esCuentaPrincipalBloqueada(trabajadorEnEdicion) && (
                <div>
                  <span className="block text-amber-200 font-bold mb-1">Tipo de Cuenta</span>
                  <div className="p-1 rounded-xl bg-slate-950 border border-amber-500/30">
                    <div className="grid grid-cols-3 gap-1">
                      {OPCIONES_ROL.map((opcion) => {
                        const activo = edicionRol === opcion.id;
                        const Icono = opcion.Icono;
                        return (
                          <button
                            key={opcion.id}
                            type="button"
                            onClick={() => setEdicionRol(opcion.id)}
                            className={`relative z-10 py-1.5 px-1 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                              activo
                                ? opcion.id === 'patron'
                                  ? 'text-white'
                                  : 'text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {activo && (
                              <motion.span
                                layoutId="rol-edicion-integrante"
                                transition={RESORTE_INDICADOR}
                                className={`absolute inset-0 -z-10 rounded-lg shadow-md ${
                                  opcion.id === 'trabajador'
                                    ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                                    : opcion.id === 'administrador'
                                      ? 'bg-gradient-to-r from-sky-400 to-cyan-400'
                                      : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                                }`}
                              />
                            )}
                            <Icono className="w-3 h-3 shrink-0" />
                            <span className="truncate">{opcion.etiqueta}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="text-amber-200 font-bold mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Contraseña de Acceso
                </label>
                <div className="flex items-center bg-amber-950/20 border border-amber-500/45 focus-within:border-amber-400 rounded-lg overflow-hidden transition-colors">
                  <span className="px-2.5 py-2 bg-amber-500/20 border-r border-amber-500/35 text-amber-300 flex items-center justify-center shrink-0">
                    <KeyRound className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type={mostrarContrasenaEdicion ? 'text' : 'password'}
                    required={!nubeActiva}
                    placeholder={
                      nubeActiva ? 'Dejar vacío para mantener contraseña actual' : undefined
                    }
                    value={edicionContrasenaTexto}
                    onChange={(evento) => {
                      setErrorEdicion(null);
                      setEdicionContrasenaTexto(evento.target.value);
                    }}
                    className="w-full bg-transparent px-2.5 py-2 text-amber-100 placeholder:text-amber-200/45 placeholder:font-sans placeholder:font-normal font-mono font-bold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarContrasenaEdicion((previo) => !previo)}
                    aria-label={
                      mostrarContrasenaEdicion ? 'Ocultar contraseña' : 'Ver contraseña'
                    }
                    className="px-2.5 py-2 text-amber-300/80 hover:text-amber-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    {mostrarContrasenaEdicion ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {edicionRol !== 'patron' && (
                <>
                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-emerald-950/15 border border-emerald-500/35">
                    <div>
                      <label className="block text-emerald-200 font-bold mb-1">
                        Salario / Mes ({moneda})
                      </label>
                      <div className="flex items-center bg-slate-950/90 border border-emerald-500/35 focus-within:border-emerald-400 rounded-lg overflow-hidden">
                        <span className="px-2 py-2 bg-emerald-500/15 border-r border-emerald-500/30 text-emerald-300 font-bold shrink-0">
                          {moneda}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={edicionMensualTexto}
                          onChange={(evento) => alCambiarMensualEdicion(evento.target.value)}
                          className="w-full bg-transparent px-2 py-2 text-white font-bold tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-emerald-200 font-bold mb-1">
                        Salario / Día ({moneda})
                      </label>
                      <div className="flex items-center bg-slate-950/90 border border-emerald-500/45 focus-within:border-emerald-400 rounded-lg overflow-hidden">
                        <span className="px-2 py-2 bg-emerald-500/20 border-r border-emerald-500/35 text-emerald-300 font-black shrink-0">
                          {moneda}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={edicionDiarioTexto}
                          onChange={(evento) => alCambiarDiarioEdicion(evento.target.value)}
                          className="w-full bg-transparent px-2 py-2 text-emerald-300 font-black tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-950/45 to-orange-950/35 border border-amber-500/45 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-amber-200 font-bold">Hora Extra:</span>
                    <strong className="text-amber-300 font-black">
                      {formatearMoneda(vistaPreviaHoraEdicion, moneda)}/h
                    </strong>
                  </div>

                  <div>
                    <label className="text-violet-200 font-bold mb-1 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-violet-400" />
                      Puesto / Cargo
                    </label>
                    <input
                      type="text"
                      value={edicionPuestoTexto}
                      onChange={(evento) => setEdicionPuestoTexto(evento.target.value)}
                      className="w-full bg-violet-950/20 border border-violet-500/40 rounded-lg p-2 text-white focus:outline-none focus:border-violet-400 transition-colors"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-500/20">
                <span
                  className={`text-[10px] font-semibold ${
                    huboCambiosEnEdicion ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {huboCambiosEnEdicion ? 'Cambios listos para guardar' : 'Sin cambios nuevos'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <motion.button
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => setTrabajadorEnEdicion(null)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    Cancelar
                  </motion.button>
                  <motion.button
                    type="submit"
                    {...(huboCambiosEnEdicion ? PROPS_PULSO_TACTIL : {})}
                    disabled={!huboCambiosEnEdicion}
                    title={
                      huboCambiosEnEdicion
                        ? 'Guardar cambios'
                        : 'No hay modificaciones para guardar'
                    }
                    className={`min-h-[38px] px-4 py-1.5 rounded-lg font-black transition-all ${
                      huboCambiosEnEdicion
                        ? 'bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#d97706] hover:from-[#f97316] hover:to-[#f59e0b] text-white shadow-[0_6px_16px_-4px_rgba(245,158,11,0.5)] cursor-pointer'
                        : 'bg-slate-800/80 border border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Guardar Cambios
                  </motion.button>
                </div>
              </div>
            </form>
          </>
        )}
      </ModalAnimado>

      {/* Modal: Confirmar eliminación */}
      <ModalAnimado
        estaAbierto={Boolean(trabajadorPorEliminar)}
        alCerrar={() => setTrabajadorPorEliminar(null)}
        etiquetaAria="Confirmar eliminación de cuenta"
        clasesContenedor="w-full max-w-xs bg-slate-900 border border-red-500/50 rounded-2xl p-5 space-y-4 shadow-[0_20px_50px_-15px_rgba(239,68,68,0.35)]"
      >
        {trabajadorPorEliminar && (
          <>
            <div className="flex items-center gap-2.5 border-b border-red-500/25 pb-2.5 bg-gradient-to-r from-red-500/15 to-transparent -mx-5 -mt-5 px-5 pt-4 rounded-t-2xl">
              <span className="w-8 h-8 rounded-xl bg-red-500/20 border border-red-400/55 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-red-300" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white leading-tight">
                  Eliminar{' '}
                  {trabajadorPorEliminar.rol === 'patron'
                    ? 'Jefe'
                    : trabajadorPorEliminar.rol === 'administrador'
                      ? 'Administrador'
                      : 'Trabajador'}
                </h4>
                <p className="text-[10px] text-red-300/90 font-medium">
                  Acción administrativa de baja
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-red-500/20 border border-red-400/65">
              <ImagenAvatar
                origenUrl={trabajadorPorEliminar.fotoPerfil}
                textoAlternativo={trabajadorPorEliminar.nombre}
                clasesCss="w-9 h-9 rounded-full object-cover border border-red-400/60 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {trabajadorPorEliminar.nombre}
                </p>
                <p className="text-[10px] text-red-200/80 truncate">
                  {trabajadorPorEliminar.puesto}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              ¿Deseas eliminar a <strong className="text-white">{trabajadorPorEliminar.nombre}</strong>{' '}
              de A&amp;M Industrial? Quedará guardado en el historial de movimientos.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => setTrabajadorPorEliminar(null)}
                className="min-h-[40px] py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </motion.button>
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={() => {
                  if (!esCuentaPrincipalBloqueada(trabajadorPorEliminar)) {
                    alEliminarTrabajador(trabajadorPorEliminar);
                  }
                  setTrabajadorPorEliminar(null);
                }}
                className="min-h-[40px] py-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-bold shadow-[0_6px_16px_-4px_rgba(239,68,68,0.6)] cursor-pointer"
              >
                Eliminar
              </motion.button>
            </div>
          </>
        )}
      </ModalAnimado>

      <ModalVisorFotoPerfil
        urlFoto={fotoPreviaModal?.url || ''}
        nombre={fotoPreviaModal?.nombre || ''}
        subtitulo={fotoPreviaModal?.puesto || ''}
        acentoColor="esmeralda"
        alCerrar={() => setFotoPreviaModal(null)}
      />
    </div>
  );
};
