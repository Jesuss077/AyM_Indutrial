import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Empleado, RolUsuario } from '../tipos';
import { ClipboardCheck, Crown, Eye, EyeOff, HardHat, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { TextoMaquinaEscribir } from './compartidos/TextoAnimado';
import { ModalRecuperacionJefe } from './ModalRecuperacionJefe';
import { VentanaCargaValidacion } from './compartidos/VentanaCargaValidacion';
import { BotonInstalarPwa } from './compartidos/BotonInstalarPwa';
import {
  CURVA_EASING_SUAVE,
  PROPS_PULSO_TACTIL,
  RESORTE_INDICADOR,
  RESORTE_TARJETA
} from '../dominio/configuracionMotion';
import { iniciarSesionNube } from '../servicios/clienteApi';

interface PropiedadesVistaInicioSesion {
  /** Nómina disponible para validar credenciales en modo local */
  empleados: Empleado[];
  /** Indica si la base de datos en la nube está conectada en el servidor */
  nubeActiva?: boolean;
  /** Callback ejecutado cuando la autenticación es exitosa */
  alIniciarSesion: (empleado: Empleado, tokenSesion?: string) => void;
  /** Callback exclusivo para restablecer la contraseña de un usuario con rol Jefe */
  alRestablecerContrasenaJefe?: (idJefe: string, nuevaContrasena: string) => void;
}

const OPCIONES_ROL_LOGIN: readonly {
  id: RolUsuario;
  etiqueta: string;
  Icono: React.ComponentType<{ className?: string }>;
  claseIconoInactivo: string;
  claseIconoActivo: string;
  clasePildoraActiva: string;
  claseBotonEnviar: string;
  claseFocoInput: string;
}[] = [
  {
    id: 'patron',
    etiqueta: 'Jefe',
    Icono: Crown,
    claseIconoInactivo: 'text-blue-400 bg-blue-500/15 border-blue-500/30',
    claseIconoActivo: 'text-blue-300 bg-blue-500/25 border-blue-400/70',
    clasePildoraActiva:
      'bg-gradient-to-b from-blue-600/35 to-indigo-700/40 border border-blue-400/75 shadow-[0_6px_18px_-4px_rgba(59,130,246,0.65)]',
    claseBotonEnviar:
      'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-950/60',
    claseFocoInput: 'focus:border-blue-500'
  },
  {
    id: 'administrador',
    etiqueta: 'Admin',
    Icono: ClipboardCheck,
    claseIconoInactivo: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    claseIconoActivo: 'text-emerald-300 bg-emerald-500/25 border-emerald-400/70',
    clasePildoraActiva:
      'bg-gradient-to-b from-emerald-600/35 to-teal-700/40 border border-emerald-400/75 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.65)]',
    claseBotonEnviar:
      'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/60',
    claseFocoInput: 'focus:border-emerald-500'
  },
  {
    id: 'trabajador',
    etiqueta: 'Trabajador',
    Icono: HardHat,
    claseIconoInactivo: 'text-slate-100 bg-slate-800/90 border-slate-600/60',
    claseIconoActivo: 'text-white bg-slate-700/90 border-slate-300/70',
    clasePildoraActiva:
      'bg-gradient-to-b from-slate-700/90 to-slate-800/95 border border-slate-300/70 shadow-[0_6px_18px_-4px_rgba(148,163,184,0.45)]',
    claseBotonEnviar:
      'bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 border border-slate-400/40 shadow-slate-950/60',
    claseFocoInput: 'focus:border-slate-400'
  }
];

/**
 * Pantalla de autenticación unificada con autodetección de los 3 roles
 * (Jefe, Admin y Trabajador), animación de entrada escalonada e indicador deslizante layoutId.
 */
export const VistaInicioSesion: React.FC<PropiedadesVistaInicioSesion> = ({
  empleados,
  nubeActiva = false,
  alIniciarSesion,
  alRestablecerContrasenaJefe
}) => {
  const [rolSeleccionado, setRolSeleccionado] = useState<RolUsuario>('patron');
  const [nombreUsuario, setNombreUsuario] = useState<string>('');
  const [contrasena, setContrasena] = useState<string>('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mensajeError, setMensajeError] = useState<string>('');
  const [mostrarRecuperacionJefe, setMostrarRecuperacionJefe] = useState(false);
  const [estadoValidacion, setEstadoValidacion] = useState<
    'inactivo' | 'validando' | 'confirmado'
  >('inactivo');
  const [rolValidacion, setRolValidacion] = useState<RolUsuario>('patron');
  const temporizadoresRef = useRef<number[]>([]);

  const limpiarTemporizadores = () => {
    for (const id of temporizadoresRef.current) {
      window.clearTimeout(id);
    }
    temporizadoresRef.current = [];
  };

  useEffect(() => {
    return () => {
      limpiarTemporizadores();
    };
  }, []);

  const configRolActivo =
    OPCIONES_ROL_LOGIN.find((opcion) => opcion.id === rolSeleccionado) || OPCIONES_ROL_LOGIN[0];

  const usuarioLimpioInput = nombreUsuario.trim().toLowerCase().replace(/^@/, '');

  const jefeDetectadoPorUsuario = useMemo(() => {
    if (!usuarioLimpioInput) return null;
    return (
      empleados.find(
        (empleado) =>
          empleado.rol === 'patron' &&
          empleado.usuario.toLowerCase() === usuarioLimpioInput
      ) || null
    );
  }, [empleados, usuarioLimpioInput]);

  const alCambiarUsuario = (valor: string) => {
    setNombreUsuario(valor);
    setMensajeError('');
    const textoLimpio = valor.trim().toLowerCase().replace(/^@/, '');
    if (textoLimpio.length >= 1) {
      const coincidencia = empleados.find(
        (empleado) => empleado.usuario.toLowerCase() === textoLimpio
      );
      if (coincidencia && coincidencia.rol !== rolSeleccionado) {
        setRolSeleccionado(coincidencia.rol);
      }
    }
  };

  const alEnviarFormulario = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (estadoValidacion !== 'inactivo') return;
    setMensajeError('');

    const entradaCruda = nombreUsuario.trim();
    if (!entradaCruda) {
      setMensajeError('Por favor ingresa tu usuario.');
      return;
    }

    if (!contrasena.trim()) {
      setMensajeError('Por favor ingresa tu contraseña.');
      return;
    }

    const usuarioLimpio = entradaCruda.toLowerCase().replace(/^@/, '');

    // Coincidencia estricta únicamente por nombre de usuario
    const empleadoEncontrado = empleados.find(
      (empleado) => empleado.usuario.toLowerCase() === usuarioLimpio
    );

    const rolParaVentana = empleadoEncontrado
      ? empleadoEncontrado.rol
      : rolSeleccionado;

    if (empleadoEncontrado && empleadoEncontrado.rol !== rolSeleccionado) {
      setRolSeleccionado(empleadoEncontrado.rol);
    }

    setRolValidacion(rolParaVentana);
    setEstadoValidacion('validando');
    limpiarTemporizadores();

    if (nubeActiva) {
      void iniciarSesionNube(usuarioLimpio, contrasena.trim()).then((respuesta) => {
        if (respuesta.ok && respuesta.empleado && respuesta.token) {
          setRolValidacion(respuesta.empleado.rol);
          setEstadoValidacion('confirmado');
          const idIngreso = window.setTimeout(() => {
            alIniciarSesion(respuesta.empleado!, respuesta.token);
          }, 420);
          temporizadoresRef.current.push(idIngreso);
          return;
        }
        if (!respuesta.modoLocal) {
          setEstadoValidacion('inactivo');
          setMensajeError(
            respuesta.mensaje || 'Usuario o contraseña incorrectos. Verifica tus credenciales.'
          );
          return;
        }
        setEstadoValidacion('inactivo');
        setMensajeError('No se pudo conectar con el servidor de autenticación.');
      });
      return;
    }

    const idValidacion = window.setTimeout(() => {
      if (!empleadoEncontrado) {
        setEstadoValidacion('inactivo');
        setMensajeError(
          `No se encontró ningún usuario registrado con "${entradaCruda}". Verifica tu usuario y contraseña.`
        );
        return;
      }

      if (empleadoEncontrado.contrasena.trim() !== contrasena.trim()) {
        setEstadoValidacion('inactivo');
        setMensajeError('Contraseña incorrecta. Por favor verifica tus credenciales.');
        return;
      }

      setEstadoValidacion('confirmado');
      const idIngreso = window.setTimeout(() => {
        alIniciarSesion(empleadoEncontrado);
      }, 420);
      temporizadoresRef.current.push(idIngreso);
    }, 680);

    temporizadoresRef.current.push(idValidacion);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-950 fondo-aura-industrial flex flex-col justify-center items-center px-4 pt-4 pb-12 sm:py-8 select-none font-sans">
      <div className="w-full max-w-sm space-y-4 -mt-4 sm:mt-0">
        {/* Encabezado de marca con profundidad e ingreso escalonado */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, ease: CURVA_EASING_SUAVE }}
          className="text-center space-y-2.5"
        >
          <motion.div
            whileHover={{ scale: 1.06, rotate: -1 }}
            transition={RESORTE_TARJETA}
            className="inline-flex items-center justify-center drop-shadow-[0_12px_24px_rgba(245,158,11,0.22)]"
          >
            <div
              className="w-20 h-20 sm:w-24 sm:h-24 overflow-hidden flex items-center justify-center"
              style={{
                clipPath:
                  'polygon(50% 0%, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)'
              }}
            >
              <img
                src="/assets/aistudio/image_9926d1a0.png"
                alt="Logo A&M Industrial"
                className="w-full h-full object-cover scale-[1.25] pointer-events-none"
              />
            </div>
          </motion.div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight animacion-flujo-degradado">
              A&M Industrial
            </h1>
            <p className="text-xs text-slate-300 min-h-[1rem]">
              <TextoMaquinaEscribir texto="Sistema de Planilla Catorcenal" velocidadMs={34} />
            </p>
          </div>
        </motion.div>

        {/* Tarjeta de inicio de sesión con superficie cristal */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.36, delay: 0.08, ease: CURVA_EASING_SUAVE }}
          className="superficie-cristal border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4"
        >
          {/* Selector de los 3 roles con píldora compartida layoutId */}
          <div className="p-1 rounded-2xl bg-slate-950/90 border border-slate-800 text-[11px]">
            <div className="relative grid grid-cols-3 gap-1">
              {OPCIONES_ROL_LOGIN.map((opcion) => {
                const IconoRol = opcion.Icono;
                const estaActivo = rolSeleccionado === opcion.id;
                return (
                  <motion.button
                    key={opcion.id}
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => {
                      setRolSeleccionado(opcion.id);
                      setMensajeError('');
                    }}
                    className={`relative z-10 py-2 px-1 rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition-colors duration-200 cursor-pointer ${
                      estaActivo ? 'text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {estaActivo && (
                      <motion.span
                        layoutId="pildora-rol-login"
                        transition={RESORTE_INDICADOR}
                        className={`absolute inset-0 -z-10 rounded-xl ${opcion.clasePildoraActiva}`}
                      />
                    )}
                    <span
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
                        estaActivo ? opcion.claseIconoActivo : opcion.claseIconoInactivo
                      }`}
                    >
                      <IconoRol className="w-4 h-4" />
                    </span>
                    <span className="leading-none truncate max-w-full">{opcion.etiqueta}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <form onSubmit={alEnviarFormulario} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">Usuario</label>
              <input
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                value={nombreUsuario}
                onChange={(evento) => alCambiarUsuario(evento.target.value)}
                placeholder="Ingresa tu usuario"
                className={`w-full min-h-[44px] bg-slate-950/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${configRolActivo.claseFocoInput}`}
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">Contraseña</label>
              <div className="relative">
                <input
                  type={mostrarContrasena ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={contrasena}
                  onChange={(evento) => {
                    setContrasena(evento.target.value);
                    if (mensajeError) setMensajeError('');
                  }}
                  placeholder="Ingresa tu contraseña"
                  className={`w-full min-h-[44px] bg-slate-950/90 border border-slate-700 rounded-xl pl-3.5 pr-11 py-2.5 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors ${configRolActivo.claseFocoInput}`}
                />
                <button
                  type="button"
                  onClick={() => setMostrarContrasena((previo) => !previo)}
                  aria-label={mostrarContrasena ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {mostrarContrasena ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {mensajeError && (
                <motion.div
                  key={mensajeError}
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                  className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/35 text-red-300 text-[11px] flex items-center gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{mensajeError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={estadoValidacion !== 'inactivo'}
              {...PROPS_PULSO_TACTIL}
              className={`w-full min-h-[46px] py-2.5 rounded-xl font-bold text-white flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer disabled:opacity-70 ${configRolActivo.claseBotonEnviar}`}
            >
              <LogIn className="w-4 h-4" />
              {estadoValidacion !== 'inactivo'
                ? 'Validando...'
                : 'Ingresar al Sistema'}
            </motion.button>

            <AnimatePresence>
              {jefeDetectadoPorUsuario && alRestablecerContrasenaJefe && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: CURVA_EASING_SUAVE }}
                  className="text-center pt-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setMostrarRecuperacionJefe(true)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-300 hover:text-blue-200 underline-offset-4 hover:underline cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    ¿Olvidaste tu contraseña?
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </motion.div>

        <BotonInstalarPwa variante="login" />
      </div>

      {alRestablecerContrasenaJefe && (
        <ModalRecuperacionJefe
          estaAbierto={mostrarRecuperacionJefe}
          empleados={empleados}
          usuarioInicial={nombreUsuario}
          jefePreseleccionado={jefeDetectadoPorUsuario}
          alCerrar={() => setMostrarRecuperacionJefe(false)}
          alRestablecerContrasenaJefe={(idJefe, nuevaClave) => {
            alRestablecerContrasenaJefe(idJefe, nuevaClave);
            setContrasena('');
            setMensajeError('');
          }}
        />
      )}

      <VentanaCargaValidacion
        estaAbierto={estadoValidacion !== 'inactivo'}
        estado={estadoValidacion === 'confirmado' ? 'confirmado' : 'validando'}
        rol={rolValidacion}
        usuario={nombreUsuario}
      />
    </div>
  );
};
