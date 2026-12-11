import React, { useEffect, useState } from 'react';
import { Empleado } from '../tipos';
import {
  contarCodigosEmergenciaDisponibles,
  obtenerConfigSeguridadJefe,
  verificarYConsumirCodigoEmergencia
} from '../utils/seguridadJefe';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  X
} from 'lucide-react';
import { motion } from 'motion/react';
import { ModalAnimado } from './compartidos/ModalAnimado';
import { PROPS_PULSO_TACTIL } from '../utils/configuracionMotion';
import { usarToast } from './compartidos/ProveedorToast';

interface PropiedadesModalRecuperacionJefe {
  estaAbierto: boolean;
  empleados: Empleado[];
  usuarioInicial?: string;
  jefePreseleccionado?: Empleado | null;
  alCerrar: () => void;
  alRestablecerContrasenaJefe: (idJefe: string, nuevaContrasena: string) => void;
}

type PasoRecuperacion = 'usuario' | 'verificar' | 'nueva_contrasena';
type MetodoVerificacion = 'correo' | 'emergencia';

/**
 * Flujo de recuperación de contraseña EXCLUSIVO para cuentas de rol Jefe (`rol === 'patron'`).
 * - Bloquea explícitamente cuentas de Administrador o Trabajador.
 * - Permite verificar identidad mediante código temporal enviado al correo del Jefe
 *   o mediante un código de emergencia de un solo uso guardado fuera del sistema.
 */
export const ModalRecuperacionJefe: React.FC<PropiedadesModalRecuperacionJefe> = ({
  estaAbierto,
  empleados,
  usuarioInicial = '',
  jefePreseleccionado = null,
  alCerrar,
  alRestablecerContrasenaJefe
}) => {
  const { mostrarToast } = usarToast();

  const [paso, setPaso] = useState<PasoRecuperacion>('usuario');
  const [metodo, setMetodo] = useState<MetodoVerificacion>('correo');
  const [usuarioInput, setUsuarioInput] = useState('');
  const [jefeObjetivo, setJefeObjetivo] = useState<Empleado | null>(null);
  const [correoVinculado, setCorreoVinculado] = useState('');
  const [emergenciaDisponibles, setEmergenciaDisponibles] = useState(0);

  const [codigoCorreoEnviado, setCodigoCorreoEnviado] = useState(false);
  const [tokenVerificacionCorreo, setTokenVerificacionCorreo] = useState('');
  const [codigoTemporalInput, setCodigoTemporalInput] = useState('');
  const [codigoEmergenciaInput, setCodigoEmergenciaInput] = useState('');
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);
  const [verificandoCodigo, setVerificandoCodigo] = useState(false);
  const [correoServidorNoConfigurado, setCorreoServidorNoConfigurado] =
    useState(false);

  const [nuevaContrasena, setNuevaContrasena] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeInfo, setMensajeInfo] = useState('');

  useEffect(() => {
    if (!estaAbierto) return;
    setMetodo('correo');
    setUsuarioInput(usuarioInicial.replace(/^@/, ''));
    setCodigoCorreoEnviado(false);
    setTokenVerificacionCorreo('');
    setCodigoTemporalInput('');
    setCodigoEmergenciaInput('');
    setEnviandoCorreo(false);
    setVerificandoCodigo(false);
    setCorreoServidorNoConfigurado(false);
    setNuevaContrasena('');
    setConfirmarContrasena('');
    setMostrarNueva(false);
    setMensajeInfo('');

    let cancelado = false;
    void fetch('/api/jefe/estado-correo')
      .then((res) => {
        const esJson = res.headers.get('content-type')?.includes('application/json');
        return res.ok && esJson ? res.json() : null;
      })
      .then((datos: { configurado?: boolean } | null) => {
        if (!cancelado && (!datos || datos.configurado === false)) {
          setCorreoServidorNoConfigurado(true);
        }
      })
      .catch(() => {
        if (!cancelado) setCorreoServidorNoConfigurado(true);
      });

    if (jefePreseleccionado && jefePreseleccionado.rol === 'patron') {
      const config = obtenerConfigSeguridadJefe(jefePreseleccionado.id);
      if (config && (config.correoRecuperacion || config.codigosEmergencia.length > 0)) {
        setJefeObjetivo(jefePreseleccionado);
        setCorreoVinculado(config.correoRecuperacion || '');
        setEmergenciaDisponibles(contarCodigosEmergenciaDisponibles(config));
        if (!config.correoRecuperacion) {
          setMetodo('emergencia');
        }
        setMensajeError('');
        setPaso('verificar');
        return () => {
          cancelado = true;
        };
      }
      setJefeObjetivo(null);
      setCorreoVinculado('');
      setEmergenciaDisponibles(0);
      setMensajeError(
        'Esta cuenta de Jefe aún no ha configurado su correo de recuperación ni códigos de emergencia.'
      );
      setPaso('usuario');
      return () => {
        cancelado = true;
      };
    }

    setPaso('usuario');
    setJefeObjetivo(null);
    setCorreoVinculado('');
    setEmergenciaDisponibles(0);
    setMensajeError('');
    return () => {
      cancelado = true;
    };
  }, [estaAbierto, usuarioInicial, jefePreseleccionado]);

  const validarUsuarioJefe = (evento: React.FormEvent) => {
    evento.preventDefault();
    setMensajeError('');
    setMensajeInfo('');

    const limpio = usuarioInput.trim().toLowerCase().replace(/^@/, '');
    if (!limpio) {
      setMensajeError('Ingresa el usuario de la cuenta de Jefe.');
      return;
    }

    const encontrado = empleados.find(
      (item) => item.usuario.toLowerCase() === limpio
    );

    if (!encontrado) {
      setMensajeError(`No se encontró ningún usuario con "@${limpio}".`);
      return;
    }

    if (encontrado.rol !== 'patron') {
      setMensajeError(
        'La recuperación automática es exclusiva del rol Jefe. Administradores y trabajadores deben solicitar su contraseña directamente al Jefe.'
      );
      return;
    }

    const config = obtenerConfigSeguridadJefe(encontrado.id);
    if (!config || (!config.correoRecuperacion && config.codigosEmergencia.length === 0)) {
      setMensajeError(
        'Esta cuenta de Jefe aún no ha configurado correo de recuperación ni códigos de emergencia.'
      );
      return;
    }

    setJefeObjetivo(encontrado);
    setCorreoVinculado(config.correoRecuperacion || '');
    setEmergenciaDisponibles(contarCodigosEmergenciaDisponibles(config));
    if (!config.correoRecuperacion) {
      setMetodo('emergencia');
    }
    setPaso('verificar');
  };

  const solicitarCodigoCorreo = async () => {
    if (!jefeObjetivo || !correoVinculado) return;
    setEnviandoCorreo(true);
    setMensajeError('');
    setMensajeInfo('');
    setCorreoServidorNoConfigurado(false);

    try {
      const respuesta = await fetch('/api/jefe/enviar-codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: correoVinculado,
          nombreJefe: jefeObjetivo.nombre
        })
      });

      const esJson = respuesta.headers.get('content-type')?.includes('application/json');
      const datos = esJson
        ? ((await respuesta.json().catch(() => ({}))) as {
            ok?: boolean;
            tokenVerificacion?: string;
            mensaje?: string;
            requiereConfiguracionCorreo?: boolean;
          })
        : {};

      if (!respuesta.ok || !datos.ok) {
        if (datos.requiereConfiguracionCorreo || !esJson) {
          setCorreoServidorNoConfigurado(true);
        }
        setMensajeError(
          datos.mensaje || 'No se pudo enviar el código de verificación al correo.'
        );
        return;
      }

      setTokenVerificacionCorreo(datos.tokenVerificacion || '');
      setCodigoCorreoEnviado(true);
      setMensajeInfo(
        `Código temporal enviado al correo privado vinculado a @${jefeObjetivo.usuario}. Revisa Mail en tu iPhone (vence en 10 minutos).`
      );
    } catch {
      setMensajeError(
        'Error de conexión al solicitar el código. Puedes usar un código de emergencia.'
      );
    } finally {
      setEnviandoCorreo(false);
    }
  };

  const verificarCodigoTemporalCorreo = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!correoVinculado) return;
    setMensajeError('');

    const limpio = codigoTemporalInput.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(limpio)) {
      setMensajeError('Ingresa el código de 6 dígitos recibido en tu correo.');
      return;
    }

    setVerificandoCodigo(true);
    try {
      const respuesta = await fetch('/api/jefe/verificar-codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          correo: correoVinculado,
          codigo: limpio,
          tokenVerificacion: tokenVerificacionCorreo
        })
      });

      const esJson = respuesta.headers.get('content-type')?.includes('application/json');
      const datos = esJson
        ? ((await respuesta.json().catch(() => ({}))) as {
            ok?: boolean;
            verificado?: boolean;
            mensaje?: string;
          })
        : {};

      if (!respuesta.ok || !datos.verificado) {
        setMensajeError(
          datos.mensaje || 'El código ingresado es incorrecto o ya expiró.'
        );
        return;
      }

      setTokenVerificacionCorreo('');
      setPaso('nueva_contrasena');
      setMensajeError('');
      setMensajeInfo('');
    } catch {
      setMensajeError('Error de conexión al verificar el código temporal.');
    } finally {
      setVerificandoCodigo(false);
    }
  };

  const verificarCodigoEmergencia = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!jefeObjetivo) return;
    setMensajeError('');
    setVerificandoCodigo(true);

    try {
      const resultado = await verificarYConsumirCodigoEmergencia(
        jefeObjetivo.id,
        codigoEmergenciaInput
      );

      if (!resultado.valido) {
        setMensajeError(resultado.mensaje || 'Código de emergencia inválido.');
        return;
      }

      setEmergenciaDisponibles(resultado.restantes);
      mostrarToast({
        tipo: 'info',
        titulo: 'Código de emergencia verificado',
        descripcion: `Código consumido. Quedan ${resultado.restantes} código${resultado.restantes === 1 ? '' : 's'} disponible${resultado.restantes === 1 ? '' : 's'}.`
      });
      setPaso('nueva_contrasena');
      setMensajeError('');
      setMensajeInfo('');
    } finally {
      setVerificandoCodigo(false);
    }
  };

  const guardarNuevaContrasena = (evento: React.FormEvent) => {
    evento.preventDefault();
    setMensajeError('');

    if (!jefeObjetivo || jefeObjetivo.rol !== 'patron') return;

    const claveLimpia = nuevaContrasena.trim();
    if (claveLimpia.length < 4) {
      setMensajeError('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }

    if (claveLimpia !== confirmarContrasena.trim()) {
      setMensajeError('Las contraseñas no coinciden. Verifícalas.');
      return;
    }

    alRestablecerContrasenaJefe(jefeObjetivo.id, claveLimpia);
    mostrarToast({
      tipo: 'exito',
      titulo: 'Contraseña restablecida',
      descripcion: `Ya puedes iniciar sesión como Jefe (@${jefeObjetivo.usuario}).`
    });
    alCerrar();
  };

  return (
    <ModalAnimado
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      etiquetaAria="Recuperación exclusiva de contraseña de Jefe"
      clasesContenedor="w-full max-w-md max-h-[92vh] overflow-y-auto"
      claseZIndex="z-[70]"
    >
      <div className="bg-slate-900 border border-blue-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 border border-blue-400/50 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                Recuperar Acceso de Jefe
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                Exclusivo para el titular Jefe · Sin acceso para Administrador
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            {...PROPS_PULSO_TACTIL}
            onClick={alCerrar}
            aria-label="Cerrar recuperación"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        {/* Paso 1: Identificar cuenta de Jefe */}
        {paso === 'usuario' && (
          <form onSubmit={validarUsuarioJefe} className="space-y-3.5 text-xs">
            <div>
              <label
                htmlFor="usuario-recuperacion-jefe"
                className="block text-slate-300 font-semibold mb-1.5"
              >
                Usuario de Jefe
              </label>
              <input
                id="usuario-recuperacion-jefe"
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                value={usuarioInput}
                onChange={(evento) => {
                  setUsuarioInput(evento.target.value);
                  if (mensajeError) setMensajeError('');
                }}
                placeholder="Ej. patron"
                className="w-full min-h-[42px] bg-slate-950/90 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>

            {mensajeError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-[11px] flex items-start gap-2">
                <Lock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{mensajeError}</span>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={alCerrar}
                className="flex-1 min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition-colors"
              >
                Cancelar
              </motion.button>
              <motion.button
                type="submit"
                {...PROPS_PULSO_TACTIL}
                className="flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold cursor-pointer transition-colors"
              >
                Continuar
              </motion.button>
            </div>
          </form>
        )}

        {/* Paso 2: Verificación por Correo (OTP 6 dígitos) o Código de Emergencia */}
        {paso === 'verificar' && jefeObjetivo && (
          <div className="space-y-3.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-white truncate">
                  {jefeObjetivo.nombre} (@{jefeObjetivo.usuario})
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {correoVinculado
                    ? 'Correo privado vinculado (oculto por seguridad)'
                    : 'Sin correo vinculado · usa código de emergencia'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPaso('usuario');
                  setMensajeError('');
                  setMensajeInfo('');
                }}
                className="text-[11px] font-bold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Cambiar
              </button>
            </div>

            {/* Selector de método */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                disabled={!correoVinculado}
                onClick={() => {
                  setMetodo('correo');
                  setMensajeError('');
                }}
                className={`py-2 px-2 rounded-lg font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                  metodo === 'correo'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Código al Correo
              </button>
              <button
                type="button"
                onClick={() => {
                  setMetodo('emergencia');
                  setMensajeError('');
                }}
                className={`py-2 px-2 rounded-lg font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  metodo === 'emergencia'
                    ? 'bg-amber-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Emergencia ({emergenciaDisponibles})
              </button>
            </div>

            {metodo === 'correo' ? (
              <form onSubmit={verificarCodigoTemporalCorreo} className="space-y-3">
                {correoServidorNoConfigurado && !mensajeError && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-[11px] space-y-2">
                    <p className="leading-snug">
                      El envío de correos aún no está activado en el servidor (falta configurar{' '}
                      <span className="font-mono font-bold">RESEND_API_KEY</span> o{' '}
                      <span className="font-mono font-bold">SMTP</span> en Secretos o Variables de Entorno). Puedes recuperar tu cuenta ahora mismo con un código de emergencia.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMetodo('emergencia');
                        setMensajeError('');
                      }}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      Usar Código de Emergencia ({emergenciaDisponibles})
                    </button>
                  </div>
                )}

                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  disabled={enviandoCorreo || correoServidorNoConfigurado}
                  onClick={() => void solicitarCodigoCorreo()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 disabled:opacity-45 disabled:cursor-not-allowed border border-blue-400/50 text-blue-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {enviandoCorreo
                    ? 'Enviando a tu iPhone...'
                    : correoServidorNoConfigurado
                      ? 'Correo no activado en el servidor'
                      : codigoCorreoEnviado
                        ? 'Reenviar código temporal'
                        : 'Enviar código temporal al correo'}
                </motion.button>

                {mensajeInfo && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-[11px]">
                    {mensajeInfo}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="codigo-temporal-correo"
                    className="block text-slate-300 font-semibold mb-1.5"
                  >
                    Código temporal de 6 dígitos
                  </label>
                  <input
                    id="codigo-temporal-correo"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={codigoTemporalInput}
                    onChange={(evento) => {
                      setCodigoTemporalInput(evento.target.value.replace(/\D/g, ''));
                      if (mensajeError) setMensajeError('');
                    }}
                    placeholder="000000"
                    className="w-full min-h-[44px] bg-slate-950/90 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-center font-mono text-base tracking-[0.35em] font-extrabold text-white placeholder-slate-600 focus:outline-none transition-colors"
                  />
                </div>

                {mensajeError && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-[11px] space-y-2">
                    <div className="flex items-start gap-2">
                      <Lock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{mensajeError}</span>
                    </div>
                    {correoServidorNoConfigurado && (
                      <button
                        type="button"
                        onClick={() => {
                          setMetodo('emergencia');
                          setMensajeError('');
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold text-[11px] cursor-pointer"
                      >
                        Cambiar a Código de Emergencia
                      </button>
                    )}
                  </div>
                )}

                <motion.button
                  type="submit"
                  {...PROPS_PULSO_TACTIL}
                  disabled={verificandoCodigo || codigoTemporalInput.length < 6}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-bold cursor-pointer transition-colors"
                >
                  {verificandoCodigo ? 'Verificando...' : 'Verificar Código'}
                </motion.button>
              </form>
            ) : (
              <form onSubmit={verificarCodigoEmergencia} className="space-y-3">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Ingresa uno de los códigos de emergencia de un solo uso que guardaste fuera del sistema (ej. Notas de iPhone). Se invalidará inmediatamente al usarlo.
                </p>

                <div>
                  <label
                    htmlFor="codigo-emergencia-jefe"
                    className="block text-slate-300 font-semibold mb-1.5"
                  >
                    Código de Emergencia
                  </label>
                  <input
                    id="codigo-emergencia-jefe"
                    type="text"
                    required
                    autoCapitalize="characters"
                    autoCorrect="off"
                    value={codigoEmergenciaInput}
                    onChange={(evento) => {
                      setCodigoEmergenciaInput(evento.target.value.toUpperCase());
                      if (mensajeError) setMensajeError('');
                    }}
                    placeholder="AYM-XXXX-XXXX"
                    className="w-full min-h-[44px] bg-slate-950/90 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2 text-center font-mono text-sm tracking-widest font-extrabold text-white placeholder-slate-600 focus:outline-none transition-colors"
                  />
                </div>

                {mensajeError && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-[11px] flex items-start gap-2">
                    <Lock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{mensajeError}</span>
                  </div>
                )}

                <motion.button
                  type="submit"
                  {...PROPS_PULSO_TACTIL}
                  disabled={verificandoCodigo || emergenciaDisponibles === 0}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white font-bold cursor-pointer transition-colors"
                >
                  {verificandoCodigo
                    ? 'Validando...'
                    : 'Validar Código de Emergencia'}
                </motion.button>
              </form>
            )}
          </div>
        )}

        {/* Paso 3: Establecer nueva contraseña */}
        {paso === 'nueva_contrasena' && jefeObjetivo && (
          <form onSubmit={guardarNuevaContrasena} className="space-y-3.5 text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Identidad verificada para <strong>{jefeObjetivo.nombre}</strong>. Define tu nueva contraseña.
              </span>
            </div>

            <div>
              <label
                htmlFor="nueva-contrasena-jefe"
                className="block text-slate-300 font-semibold mb-1.5"
              >
                Nueva contraseña
              </label>
              <div className="relative">
                <input
                  id="nueva-contrasena-jefe"
                  type={mostrarNueva ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={nuevaContrasena}
                  onChange={(evento) => {
                    setNuevaContrasena(evento.target.value);
                    if (mensajeError) setMensajeError('');
                  }}
                  placeholder="Mínimo 4 caracteres"
                  className="w-full min-h-[42px] bg-slate-950/90 border border-slate-700 focus:border-blue-500 rounded-xl pl-3.5 pr-10 py-2 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setMostrarNueva((previo) => !previo)}
                  aria-label={mostrarNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {mostrarNueva ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirmar-contrasena-jefe"
                className="block text-slate-300 font-semibold mb-1.5"
              >
                Confirmar nueva contraseña
              </label>
              <input
                id="confirmar-contrasena-jefe"
                type={mostrarNueva ? 'text' : 'password'}
                required
                minLength={4}
                value={confirmarContrasena}
                onChange={(evento) => {
                  setConfirmarContrasena(evento.target.value);
                  if (mensajeError) setMensajeError('');
                }}
                placeholder="Repite la nueva contraseña"
                className="w-full min-h-[42px] bg-slate-950/90 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>

            {mensajeError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-[11px] flex items-start gap-2">
                <Lock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{mensajeError}</span>
              </div>
            )}

            <motion.button
              type="submit"
              {...PROPS_PULSO_TACTIL}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold cursor-pointer transition-colors"
            >
              Guardar Nueva Contraseña
            </motion.button>
          </form>
        )}
      </div>
    </ModalAnimado>
  );
};
