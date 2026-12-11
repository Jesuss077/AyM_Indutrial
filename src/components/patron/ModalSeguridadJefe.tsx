import React, { useCallback, useEffect, useState } from 'react';
import { Empleado } from '../../tipos';
import {
  ConfiguracionSeguridadJefe,
  contarCodigosEmergenciaDisponibles,
  enmascararCorreo,
  esCorreoAppleIPhone,
  esCorreoValido,
  generarLoteCodigosEmergencia,
  guardarConfigSeguridadJefe,
  normalizarCorreoRecuperacion,
  obtenerConfigSeguridadJefe,
  RegistroCodigoEmergencia
} from '../../utils/seguridadJefe';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X
} from 'lucide-react';
import { motion } from 'motion/react';
import { ModalAnimado } from '../compartidos/ModalAnimado';
import { PROPS_PULSO_TACTIL } from '../../utils/configuracionMotion';
import { usarToast } from '../compartidos/ProveedorToast';

interface PropiedadesModalSeguridadJefe {
  estaAbierto: boolean;
  patronActual: Empleado;
  modoObligatorio: boolean;
  alCerrar: () => void;
  alGuardado?: () => void;
}

/**
 * Modal exclusivo del rol Jefe (`rol === 'patron'`) para configurar:
 * 1) Correo de recuperación (compatible con iPhone / iCloud Mail y cualquier correo personal).
 * 2) Lote de 6 códigos de emergencia de un solo uso (mostrados UNA sola vez para guardar fuera del sistema).
 */
export const ModalSeguridadJefe: React.FC<PropiedadesModalSeguridadJefe> = ({
  estaAbierto,
  patronActual,
  modoObligatorio,
  alCerrar,
  alGuardado
}) => {
  const { mostrarToast } = usarToast();

  const [configExistente, setConfigExistente] =
    useState<ConfiguracionSeguridadJefe | null>(null);
  const [correo, setCorreo] = useState('');
  const [codigosPlanosNuevos, setCodigosPlanosNuevos] = useState<string[]>([]);
  const [registrosHashNuevos, setRegistrosHashNuevos] = useState<
    RegistroCodigoEmergencia[]
  >([]);
  const [confirmoRespaldo, setConfirmoRespaldo] = useState(false);
  const [copiadoTodos, setCopiadoTodos] = useState(false);
  const [generandoCodigos, setGenerandoCodigos] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState('');
  const [correoServidorActivo, setCorreoServidorActivo] = useState<boolean | null>(
    null
  );

  const generarNuevosCodigos = useCallback(async () => {
    setGenerandoCodigos(true);
    setErrorFormulario('');
    try {
      const { codigosPlanos, registrosHash } = await generarLoteCodigosEmergencia(6);
      setCodigosPlanosNuevos(codigosPlanos);
      setRegistrosHashNuevos(registrosHash);
      setConfirmoRespaldo(false);
      setCopiadoTodos(false);
    } finally {
      setGenerandoCodigos(false);
    }
  }, []);

  useEffect(() => {
    if (!estaAbierto) return;
    if (patronActual.rol !== 'patron') return;

    const actual = obtenerConfigSeguridadJefe(patronActual.id);
    setConfigExistente(actual);
    setCorreo(actual?.correoRecuperacion || '');
    setErrorFormulario('');
    setCopiadoTodos(false);

    if (!actual || actual.codigosEmergencia.length === 0) {
      void generarNuevosCodigos();
    } else {
      setCodigosPlanosNuevos([]);
      setRegistrosHashNuevos([]);
      setConfirmoRespaldo(true);
    }

    let cancelado = false;
    void fetch('/api/jefe/estado-correo')
      .then((res) => {
        const esJson = res.headers.get('content-type')?.includes('application/json');
        return res.ok && esJson ? res.json() : null;
      })
      .then((datos: { configurado?: boolean } | null) => {
        if (!cancelado) {
          setCorreoServidorActivo(
            datos && typeof datos.configurado === 'boolean' ? datos.configurado : false
          );
        }
      })
      .catch(() => {
        if (!cancelado) setCorreoServidorActivo(false);
      });

    return () => {
      cancelado = true;
    };
  }, [estaAbierto, patronActual.id, patronActual.rol, generarNuevosCodigos]);

  if (patronActual.rol !== 'patron') {
    return null;
  }

  const hayCodigosNuevosPendientes = codigosPlanosNuevos.length > 0;
  const disponiblesActuales = contarCodigosEmergenciaDisponibles(configExistente);
  const esApple = esCorreoAppleIPhone(correo);

  const copiarTodosLosCodigos = async () => {
    if (codigosPlanosNuevos.length === 0) return;
    const texto = [
      'A&M Industrial · Códigos de Emergencia de Jefe (1 solo uso)',
      `Usuario: @${patronActual.usuario}`,
      `Correo vinculado: ${normalizarCorreoRecuperacion(correo) || 'Pendiente'}`,
      '',
      ...codigosPlanosNuevos.map((codigo, idx) => `${idx + 1}. ${codigo}`),
      '',
      'Guarda este archivo fuera del sistema (ej. Notas o Archivos de iPhone).'
    ].join('\n');

    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoTodos(true);
      mostrarToast({
        tipo: 'exito',
        titulo: 'Códigos copiados',
        descripcion: 'Pégalos en Notas de tu iPhone o en un lugar seguro.'
      });
      window.setTimeout(() => setCopiadoTodos(false), 3000);
    } catch {
      mostrarToast({
        tipo: 'advertencia',
        titulo: 'Usa descargar respaldo',
        descripcion: 'Tu navegador bloqueó el portapapeles; descarga el archivo .txt.'
      });
    }
  };

  const descargarRespaldoTxt = () => {
    if (codigosPlanosNuevos.length === 0) return;
    const contenido = [
      'A&M INDUSTRIAL - CÓDIGOS DE EMERGENCIA DE JEFE (UN SOLO USO)',
      '============================================================',
      `Jefe: ${patronActual.nombre} (@${patronActual.usuario})`,
      `Correo de recuperación: ${normalizarCorreoRecuperacion(correo) || 'Sin definir'}`,
      `Generados: ${new Date().toLocaleString()}`,
      '',
      'Cada código funciona UNA sola vez para recuperar acceso si pierdes tu correo:',
      ...codigosPlanosNuevos.map((codigo, idx) => `  [${idx + 1}] ${codigo}`),
      '',
      'IMPORTANTE: Guarda este archivo fuera del sistema (iPhone Archivos / Notas).'
    ].join('\n');

    const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'Codigos_Emergencia_Jefe_AM.txt';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);

    mostrarToast({
      tipo: 'exito',
      titulo: 'Respaldo descargado',
      descripcion: 'Archivo guardado para resguardo en tu iPhone o computadora.'
    });
  };

  const manejarGuardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    setErrorFormulario('');

    const correoLimpio = normalizarCorreoRecuperacion(correo);
    if (!esCorreoValido(correoLimpio)) {
      setErrorFormulario(
        'Ingresa un correo válido (ejemplo: tu_cuenta@icloud.com) para recibir códigos temporales.'
      );
      return;
    }

    const codigosAGuardar =
      registrosHashNuevos.length > 0
        ? registrosHashNuevos
        : configExistente?.codigosEmergencia || [];

    if (codigosAGuardar.length === 0) {
      setErrorFormulario('Genera tus códigos de emergencia antes de continuar.');
      return;
    }

    if (hayCodigosNuevosPendientes && !confirmoRespaldo) {
      setErrorFormulario(
        'Marca la casilla confirmando que ya guardaste tus códigos de emergencia fuera del sistema.'
      );
      return;
    }

    const ahoraIso = new Date().toISOString();
    const nuevaConfig: ConfiguracionSeguridadJefe = {
      idJefe: patronActual.id,
      correoRecuperacion: correoLimpio,
      codigosEmergencia: codigosAGuardar,
      configuradoEn: configExistente?.configuradoEn || ahoraIso,
      actualizadoEn: ahoraIso
    };

    guardarConfigSeguridadJefe(nuevaConfig);
    mostrarToast({
      tipo: 'exito',
      titulo: 'Seguridad de Jefe activada',
      descripcion: hayCodigosNuevosPendientes
        ? 'Correo vinculado y 6 códigos de emergencia protegidos.'
        : 'Correo de recuperación actualizado correctamente.'
    });
    alGuardado?.();
    alCerrar();
  };

  return (
    <ModalAnimado
      estaAbierto={estaAbierto}
      alCerrar={modoObligatorio ? () => {} : alCerrar}
      cerrarAlTocarFondo={!modoObligatorio}
      etiquetaAria="Configuración exclusiva de seguridad y recuperación del Jefe"
      clasesContenedor="w-full max-w-lg max-h-[92vh] overflow-y-auto"
      claseZIndex="z-[70]"
    >
      <div className="bg-slate-900 border border-blue-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 border border-blue-400/50 text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-950/60">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                  {modoObligatorio
                    ? 'Protege tu Cuenta de Jefe'
                    : 'Seguridad y Recuperación (Solo Jefe)'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                {modoObligatorio
                  ? 'Configura tu correo de iPhone y guarda tus códigos de emergencia antes de usar el panel.'
                  : 'Acceso exclusivo del Jefe. Administradores y trabajadores no pueden ver ni usar estas opciones.'}
              </p>
            </div>
          </div>

          {!modoObligatorio && (
            <motion.button
              type="button"
              {...PROPS_PULSO_TACTIL}
              onClick={alCerrar}
              aria-label="Cerrar configuración de seguridad"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </motion.button>
          )}
        </div>

        <form onSubmit={manejarGuardar} className="space-y-4 text-xs">
          {/* Paso 1: Correo exclusivo del Jefe (iPhone / iCloud) */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="correo-recuperacion-jefe"
                className="font-bold text-slate-200 flex items-center gap-1.5"
              >
                <Mail className="w-4 h-4 text-blue-400" />
                Correo de Recuperación (iPhone / Mail)
              </label>
              {esApple && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/40 text-blue-300 text-[10px] font-bold">
                  <Smartphone className="w-3 h-3" />
                  Apple iCloud
                </span>
              )}
            </div>

            <input
              id="correo-recuperacion-jefe"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={correo}
              onChange={(evento) => {
                setCorreo(evento.target.value);
                if (errorFormulario) setErrorFormulario('');
              }}
              placeholder="ejemplo@icloud.com"
              className="w-full min-h-[42px] bg-slate-900 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-sm sm:text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
            />

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Si olvidas tu contraseña, enviaremos un código temporal de 6 dígitos a este correo en tu iPhone.
              {configExistente?.correoRecuperacion && !hayCodigosNuevosPendientes && (
                <>
                  {' '}
                  Correo activo:{' '}
                  <span className="text-slate-200 font-semibold">
                    {enmascararCorreo(configExistente.correoRecuperacion)}
                  </span>
                </>
              )}
            </p>

            {correoServidorActivo === false && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 text-[11px] leading-snug">
                Nota: El envío automático de correos requiere configurar{' '}
                <span className="font-mono font-bold">RESEND_API_KEY</span> o{' '}
                <span className="font-mono font-bold">SMTP</span> en las variables de entorno del servidor (o Vercel). Tus 6 códigos de emergencia funcionan sin conexión desde ahora.
              </div>
            )}
          </div>

          {/* Paso 2: Códigos de emergencia de un solo uso */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-slate-200">
                  Códigos de Emergencia (1 solo uso)
                </span>
              </div>

              {!hayCodigosNuevosPendientes && configExistente && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    disponiblesActuales > 2
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-red-500/15 border-red-500/40 text-red-300'
                  }`}
                >
                  {disponiblesActuales} de {configExistente.codigosEmergencia.length} disponibles
                </span>
              )}
            </div>

            {hayCodigosNuevosPendientes ? (
              <>
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 text-[11px] flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Se muestran <strong>una sola vez</strong>. Guárdalos en Notas de tu iPhone o descárgalos fuera del sistema por si pierdes acceso a tu correo.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {codigosPlanosNuevos.map((codigo, indice) => (
                    <div
                      key={codigo}
                      className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700/90 flex items-center justify-between gap-1.5"
                    >
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                        #{indice + 1}
                      </span>
                      <span className="font-mono font-extrabold text-xs text-white tracking-wider select-all">
                        {codigo}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <motion.button
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={() => void copiarTodosLosCodigos()}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiadoTodos ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiados
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-blue-300" />
                        Copiar todos
                      </>
                    )}
                  </motion.button>

                  <motion.button
                    type="button"
                    {...PROPS_PULSO_TACTIL}
                    onClick={descargarRespaldoTxt}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-300" />
                    Descargar .TXT
                  </motion.button>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmoRespaldo}
                    onChange={(evento) => {
                      setConfirmoRespaldo(evento.target.checked);
                      if (errorFormulario) setErrorFormulario('');
                    }}
                    className="mt-0.5 w-4 h-4 accent-blue-500 rounded cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] text-slate-200 leading-snug">
                    Confirmo que ya guardé estos 6 códigos de un solo uso fuera del sistema (por ejemplo en Notas de iPhone).
                  </span>
                </label>
              </>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Por seguridad no mostramos los códigos anteriores ni existe contraseña maestra visible. Si ya usaste varios o los perdiste, puedes generar 6 códigos nuevos (anulará los anteriores).
                </p>
                <motion.button
                  type="button"
                  {...PROPS_PULSO_TACTIL}
                  disabled={generandoCodigos}
                  onClick={() => void generarNuevosCodigos()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${generandoCodigos ? 'animate-spin' : ''}`} />
                  Regenerar 6 códigos de emergencia nuevos
                </motion.button>
              </div>
            )}
          </div>

          {errorFormulario && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-[11px] flex items-center gap-2">
              <Lock className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorFormulario}</span>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            {!modoObligatorio && (
              <motion.button
                type="button"
                {...PROPS_PULSO_TACTIL}
                onClick={alCerrar}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </motion.button>
            )}
            <motion.button
              type="submit"
              {...PROPS_PULSO_TACTIL}
              disabled={hayCodigosNuevosPendientes && !confirmoRespaldo}
              className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl font-bold text-white inline-flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer ${
                hayCodigosNuevosPendientes && !confirmoRespaldo
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              {modoObligatorio ? 'Guardar y Continuar' : 'Guardar Cambios'}
            </motion.button>
          </div>
        </form>
      </div>
    </ModalAnimado>
  );
};
