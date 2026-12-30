import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ComunicadoAviso,
  DescuentoPlanilla,
  Empleado,
  MonedaPlanilla,
  PlantaTrabajo,
  RegistroAuditoria,
  RegistroDiario,
  TemaAuraMenu
} from './tipos';
import {
  guardarBitacoraAuditoriaAlmacenada,
  guardarDescuentosAlmacenados,
  guardarEmpleadosAlmacenados,
  guardarFeriadosAutorizadosAlmacenados,
  guardarMensajesAlmacenados,
  guardarPagosEfectivoPorPeriodoAlmacenados,
  guardarPlantasAlmacenadas,
  guardarRegistrosDiariosAlmacenados,
  guardarUsuarioActivoAlmacenado,
  obtenerBitacoraAuditoriaAlmacenada,
  obtenerDescuentosAlmacenados,
  obtenerEmpleadosAlmacenados,
  obtenerFeriadosAutorizadosAlmacenados,
  obtenerMensajesAlmacenados,
  obtenerMonedaAlmacenada,
  obtenerPagosEfectivoPorPeriodoAlmacenados,
  obtenerPlantasAlmacenadas,
  obtenerRegistrosDiariosAlmacenados,
  obtenerUsuarioActivoAlmacenado,
  sincronizarSemillaDemoInicial
} from './servicios/almacenamiento';
import { VistaInicioSesion } from './componentes/VistaInicioSesion';
import { BarraNavegacionSuperior } from './componentes/BarraNavegacionSuperior';
import { TableroPatron } from './componentes/TableroPatron';
import { TableroTrabajador } from './componentes/TableroTrabajador';
import { ModalConfirmarSalida } from './componentes/ModalConfirmarSalida';
import { ProveedorToast, usarToast } from './componentes/compartidos/ProveedorToast';
import { FondoAuraDinamico } from './componentes/compartidos/FondoAuraDinamico';
import { PantallaCargaInicial } from './componentes/compartidos/ComponentesEstadoUX';
import { AvisoActualizacionYConexionPwa } from './componentes/compartidos/AvisoActualizacionYConexionPwa';
import {
  desplazarCatorcena,
  obtener14DiasDeCatorcena,
  obtenerCatorcenaActual,
  obtenerFechaHoyIsoLocal
} from './dominio/fechasCatorcena';
import { generarDescansosAutomaticosFaltantes } from './dominio/motorReglasTurnos';
import {
  type CargaSincronizacionNube,
  consultarSaludServidor,
  eliminarDescuentoNube,
  eliminarEmpleadoNube,
  eliminarMensajeNube,
  eliminarPlantaNube,
  establecerTokenSesionEnMemoria,
  guardarAuditoriaNube,
  guardarDescuentoNube,
  guardarEmpleadoNube,
  guardarFeriadosNube,
  guardarMensajeNube,
  guardarPagosEfectivoNube,
  guardarPlantaNube,
  guardarRegistroNube,
  obtenerTokenSesionEnMemoria,
  sincronizarTodoNube,
  subirFotoNube
} from './servicios/clienteApi';
import { obtenerDataUrlImagenReporte } from './servicios/almacenamientoMultimedia';

const INTERVALO_SINCRONIZACION_NUBE_MS = 20_000;

/**
 * Contenido raíz dentro del proveedor de notificaciones Toast para reportar
 * errores de sincronización o carga de fotografías en tiempo real.
 */
function ContenidoAplicacion() {
  const { mostrarToast } = usarToast();

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [registrosDiarios, setRegistrosDiarios] = useState<RegistroDiario[]>([]);
  const [mensajes, setMensajes] = useState<ComunicadoAviso[]>([]);
  const [registrosAuditoria, setRegistrosAuditoria] = useState<RegistroAuditoria[]>([]);
  const [descuentos, setDescuentos] = useState<DescuentoPlanilla[]>([]);
  const [fechasFeriadoAutorizadas, setFechasFeriadoAutorizadas] = useState<string[]>([]);
  const [pagosEfectivoPorPeriodo, setPagosEfectivoPorPeriodo] = useState<
    Record<string, string[]>
  >({});
  const [plantas, setPlantas] = useState<PlantaTrabajo[]>([]);
  const [moneda, setMoneda] = useState<MonedaPlanilla>('Q');
  const [usuarioActual, setUsuarioActual] = useState<Empleado | null>(null);
  const [tokenSesionNube, setTokenSesionNube] = useState<string>('');
  const [nubeActiva, setNubeActiva] = useState(false);
  const [datosCargados, setDatosCargados] = useState(false);

  // Referencias actualizadas para evitar cierres obsoletos durante ediciones rápidas o sincronización
  const empleadosRef = useRef<Empleado[]>([]);
  const registrosRef = useRef<RegistroDiario[]>([]);
  const mensajesRef = useRef<ComunicadoAviso[]>([]);
  const auditoriaRef = useRef<RegistroAuditoria[]>([]);
  const descuentosRef = useRef<DescuentoPlanilla[]>([]);
  const plantasRef = useRef<PlantaTrabajo[]>([]);
  const usuarioActualRef = useRef<Empleado | null>(null);
  const sincronizacionEnCursoRef = useRef(false);
  const mutacionesPendientesRef = useRef(0);
  const ultimaMutacionMsRef = useRef(0);

  useEffect(() => {
    empleadosRef.current = empleados;
  }, [empleados]);
  useEffect(() => {
    registrosRef.current = registrosDiarios;
  }, [registrosDiarios]);
  useEffect(() => {
    mensajesRef.current = mensajes;
  }, [mensajes]);
  useEffect(() => {
    auditoriaRef.current = registrosAuditoria;
  }, [registrosAuditoria]);
  useEffect(() => {
    descuentosRef.current = descuentos;
  }, [descuentos]);
  useEffect(() => {
    plantasRef.current = plantas;
  }, [plantas]);
  useEffect(() => {
    usuarioActualRef.current = usuarioActual;
  }, [usuarioActual]);

  // Fecha local actual para detectar cambio de día y marcar descansos automáticos vencidos
  const [fechaHoyIso, setFechaHoyIso] = useState(() => obtenerFechaHoyIsoLocal());

  // Estado compartido de cajón de navegación lateral (≡) y confirmación de cierre de sesión
  const [estaCajonAbierto, setEstaCajonAbierto] = useState(false);
  const [etiquetaSeccion, setEtiquetaSeccion] = useState('Panel de Control');
  const [temaMenuActivo, setTemaMenuActivo] = useState<TemaAuraMenu>('emerald');
  const [mostrarConfirmacionSalida, setMostrarConfirmacionSalida] = useState(false);
  const [recargandoManualmente, setRecargandoManualmente] = useState(false);

  const registrarInicioMutacion = useCallback(() => {
    mutacionesPendientesRef.current += 1;
    ultimaMutacionMsRef.current = Date.now();
  }, []);

  const registrarFinMutacion = useCallback(() => {
    mutacionesPendientesRef.current = Math.max(0, mutacionesPendientesRef.current - 1);
    ultimaMutacionMsRef.current = Date.now();
  }, []);

  const aplicarCargaNube = useCallback((carga: CargaSincronizacionNube) => {
    if (!carga?.ok) return;

    if (carga.plantas) {
      setPlantas(carga.plantas);
      plantasRef.current = carga.plantas;
      guardarPlantasAlmacenadas(carga.plantas);
    }
    if (carga.empleados) {
      setEmpleados(carga.empleados);
      empleadosRef.current = carga.empleados;
      guardarEmpleadosAlmacenados(carga.empleados);

      const activo = usuarioActualRef.current;
      if (activo) {
        const perfilFresco = carga.empleados.find((c) => c.id === activo.id);
        if (perfilFresco) {
          setUsuarioActual(perfilFresco);
          usuarioActualRef.current = perfilFresco;
        }
      }
    }
    if (carga.registrosDiarios) {
      setRegistrosDiarios(carga.registrosDiarios);
      registrosRef.current = carga.registrosDiarios;
      guardarRegistrosDiariosAlmacenados(carga.registrosDiarios);
    }
    if (carga.descuentos) {
      setDescuentos(carga.descuentos);
      descuentosRef.current = carga.descuentos;
      guardarDescuentosAlmacenados(carga.descuentos);
    }
    if (carga.mensajes) {
      setMensajes(carga.mensajes);
      mensajesRef.current = carga.mensajes;
      guardarMensajesAlmacenados(carga.mensajes);
    }
    if (carga.fechasFeriadoAutorizadas) {
      setFechasFeriadoAutorizadas(carga.fechasFeriadoAutorizadas);
      guardarFeriadosAutorizadosAlmacenados(carga.fechasFeriadoAutorizadas);
    }
    if (carga.pagosEfectivo) {
      setPagosEfectivoPorPeriodo(carga.pagosEfectivo);
      guardarPagosEfectivoPorPeriodoAlmacenados(carga.pagosEfectivo);
    }
    if (carga.registrosAuditoria) {
      setRegistrosAuditoria(carga.registrosAuditoria);
      auditoriaRef.current = carga.registrosAuditoria;
      guardarBitacoraAuditoriaAlmacenada(carga.registrosAuditoria);
    }
  }, []);

  const sincronizarDesdeNube = useCallback(
    async (token: string, forzar = false): Promise<boolean> => {
      if (!token) return false;
      if (sincronizacionEnCursoRef.current) return false;
      if (!forzar) {
        if (mutacionesPendientesRef.current > 0) return false;
        if (Date.now() - ultimaMutacionMsRef.current < 3500) return false;
      }
      sincronizacionEnCursoRef.current = true;
      try {
        const carga = await sincronizarTodoNube(token);
        if (!carga?.ok) return false;
        if (!forzar && mutacionesPendientesRef.current > 0) return false;
        aplicarCargaNube(carga);
        return true;
      } finally {
        sincronizacionEnCursoRef.current = false;
      }
    },
    [aplicarCargaNube]
  );

  const alRecargarManual = useCallback(() => {
    if (recargandoManualmente) return;
    setRecargandoManualmente(true);
    const inicioMs = Date.now();

    void (async () => {
      try {
        let huboSwEnEspera = false;
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          try {
            const registros = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registros.map((reg) => reg.update()));
            huboSwEnEspera = registros.some((reg) => Boolean(reg.waiting));
          } catch {
            // Ignorar si el navegador bloquea la comprobación del Service Worker
          }
        }

        if (tokenSesionNube) {
          const ok = await sincronizarDesdeNube(tokenSesionNube, true);
          const restante = Math.max(0, 450 - (Date.now() - inicioMs));
          if (restante > 0) {
            await new Promise((r) => window.setTimeout(r, restante));
          }
          if (ok) {
            mostrarToast({
              tipo: 'exito',
              titulo: 'Datos actualizados',
              descripcion: huboSwEnEspera
                ? 'Se encontró una nueva versión; toca "Actualizar" abajo.'
                : 'Se sincronizaron los últimos cambios desde la nube.',
              duracionMs: 3200
            });
          } else {
            mostrarToast({
              tipo: 'error',
              titulo: 'No se pudo actualizar',
              descripcion: 'Revisa tu conexión a internet e inténtalo de nuevo.',
              duracionMs: 4200
            });
          }
        } else {
          const restante = Math.max(0, 450 - (Date.now() - inicioMs));
          if (restante > 0) {
            await new Promise((r) => window.setTimeout(r, restante));
          }
          mostrarToast({
            tipo: 'info',
            titulo: 'Datos locales al día',
            descripcion: huboSwEnEspera
              ? 'Hay una nueva versión lista para instalar abajo.'
              : 'No hay sesión en la nube activa en este momento.',
            duracionMs: 3200
          });
        }
      } finally {
        setRecargandoManualmente(false);
      }
    })();
  }, [recargandoManualmente, tokenSesionNube, sincronizarDesdeNube, mostrarToast]);

  useEffect(() => {
    let cancelado = false;
    void consultarSaludServidor().then((salud) => {
      if (!cancelado && salud?.baseDatosConectada) {
        setNubeActiva(true);
        if (!obtenerTokenSesionEnMemoria()) {
          setUsuarioActual(null);
          usuarioActualRef.current = null;
          setTokenSesionNube('');
          guardarUsuarioActivoAlmacenado(null);
        }
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    sincronizarSemillaDemoInicial();
    const empleadosCargados = obtenerEmpleadosAlmacenados();
    const registrosCargados = obtenerRegistrosDiariosAlmacenados();
    const mensajesCargados = obtenerMensajesAlmacenados();
    const auditoriaCargada = obtenerBitacoraAuditoriaAlmacenada();
    const descuentosCargados = obtenerDescuentosAlmacenados();
    const feriadosCargados = obtenerFeriadosAutorizadosAlmacenados();
    const pagosCargados = obtenerPagosEfectivoPorPeriodoAlmacenados();
    const plantasCargadas = obtenerPlantasAlmacenadas();
    const monedaCargada = obtenerMonedaAlmacenada();
    const usuarioGuardado = obtenerUsuarioActivoAlmacenado();

    const hoyIso = obtenerFechaHoyIsoLocal();
    const catorcenaActual = obtenerCatorcenaActual();
    const catorcenaAnterior = desplazarCatorcena(catorcenaActual, 'anterior');
    const fechasAEvaluar = [
      ...obtener14DiasDeCatorcena(catorcenaAnterior.fechaInicio),
      ...obtener14DiasDeCatorcena(catorcenaActual.fechaInicio)
    ];
    const { registrosActualizados, agregados } = generarDescansosAutomaticosFaltantes(
      empleadosCargados,
      registrosCargados,
      fechasAEvaluar,
      hoyIso
    );
    if (agregados > 0) {
      guardarRegistrosDiariosAlmacenados(registrosActualizados);
    }

    let sesionActiva = usuarioGuardado;
    if (sesionActiva) {
      const cuentaActualizada = empleadosCargados.find(
        (colaborador) => colaborador.id === sesionActiva!.id
      );
      if (cuentaActualizada) {
        sesionActiva = cuentaActualizada;
        guardarUsuarioActivoAlmacenado(cuentaActualizada);
      } else {
        sesionActiva = null;
        guardarUsuarioActivoAlmacenado(null);
      }
    }

    setFechaHoyIso(hoyIso);
    setEmpleados(empleadosCargados);
    setRegistrosDiarios(agregados > 0 ? registrosActualizados : registrosCargados);
    setMensajes(mensajesCargados);
    setRegistrosAuditoria(auditoriaCargada);
    setDescuentos(descuentosCargados);
    setFechasFeriadoAutorizadas(feriadosCargados);
    setPagosEfectivoPorPeriodo(pagosCargados);
    setPlantas(plantasCargadas);
    setMoneda(monedaCargada);
    setUsuarioActual(sesionActiva);
    if (sesionActiva) {
      setEtiquetaSeccion(
        sesionActiva.rol === 'patron' ? 'Panel de Control' : 'Inicio'
      );
    }
    setDatosCargados(true);
  }, []);

  // Re-sincronización automática en la nube para replicar fotos y cambios entre PC y teléfono
  useEffect(() => {
    if (!tokenSesionNube) return;

    const alReanudar = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void sincronizarDesdeNube(tokenSesionNube);
      }
    };

    const idIntervalo = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void sincronizarDesdeNube(tokenSesionNube);
      }
    }, INTERVALO_SINCRONIZACION_NUBE_MS);

    document.addEventListener('visibilitychange', alReanudar);
    window.addEventListener('focus', alReanudar);
    window.addEventListener('online', alReanudar);

    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener('visibilitychange', alReanudar);
      window.removeEventListener('focus', alReanudar);
      window.removeEventListener('online', alReanudar);
    };
  }, [tokenSesionNube, sincronizarDesdeNube]);

  // Verifica cruce de medianoche o reactivación de pestaña para actualizar la fecha local actual
  useEffect(() => {
    const verificarCambioDia = () => {
      const hoy = obtenerFechaHoyIsoLocal();
      setFechaHoyIso((previo) => (previo !== hoy ? hoy : previo));
    };

    const idIntervalo = window.setInterval(verificarCambioDia, 30_000);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        verificarCambioDia();
      }
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  // En modo local marca automáticamente descansos faltantes; en modo nube Supabase es la fuente única
  useEffect(() => {
    if (!datosCargados || nubeActiva || tokenSesionNube) return;
    const catorcenaActual = obtenerCatorcenaActual();
    const catorcenaAnterior = desplazarCatorcena(catorcenaActual, 'anterior');
    const fechasAEvaluar = [
      ...obtener14DiasDeCatorcena(catorcenaAnterior.fechaInicio),
      ...obtener14DiasDeCatorcena(catorcenaActual.fechaInicio)
    ];
    const { registrosActualizados, agregados } = generarDescansosAutomaticosFaltantes(
      empleados,
      registrosDiarios,
      fechasAEvaluar,
      fechaHoyIso
    );
    if (agregados > 0) {
      setRegistrosDiarios(registrosActualizados);
      guardarRegistrosDiariosAlmacenados(registrosActualizados);
    }
  }, [datosCargados, nubeActiva, tokenSesionNube, empleados, registrosDiarios, fechaHoyIso]);

  const alIniciarSesion = useCallback(
    (usuario: Empleado, token?: string) => {
      setUsuarioActual(usuario);
      usuarioActualRef.current = usuario;
      guardarUsuarioActivoAlmacenado(token ? null : usuario);
      setEstaCajonAbierto(false);
      setMostrarConfirmacionSalida(false);
      setTemaMenuActivo('emerald');
      setEtiquetaSeccion(
        usuario.rol === 'patron' ? 'Panel de Control' : 'Inicio'
      );

      if (token) {
        establecerTokenSesionEnMemoria(token);
        setTokenSesionNube(token);
        void sincronizarDesdeNube(token, true);
      }
    },
    [sincronizarDesdeNube]
  );

  const alConfirmarSalida = useCallback(() => {
    setMostrarConfirmacionSalida(false);
    setEstaCajonAbierto(false);
    establecerTokenSesionEnMemoria('');
    setTokenSesionNube('');
    setUsuarioActual(null);
    usuarioActualRef.current = null;
    guardarUsuarioActivoAlmacenado(null);
    window.history.replaceState(null, '');
  }, []);

  const alSolicitarSalida = useCallback(() => {
    setMostrarConfirmacionSalida(true);
  }, []);

  const alActualizarEmpleados = useCallback(
    (nuevosEmpleados: Empleado[]) => {
      const previosLista = empleadosRef.current;
      empleadosRef.current = nuevosEmpleados;
      setEmpleados(nuevosEmpleados);
      guardarEmpleadosAlmacenados(nuevosEmpleados);

      const activo = usuarioActualRef.current;
      if (activo) {
        const perfilPropioActualizado = nuevosEmpleados.find(
          (colaborador) => colaborador.id === activo.id
        );
        if (perfilPropioActualizado) {
          setUsuarioActual(perfilPropioActualizado);
          usuarioActualRef.current = perfilPropioActualizado;
          if (!tokenSesionNube) {
            guardarUsuarioActivoAlmacenado(perfilPropioActualizado);
          }
        }
      }

      if (tokenSesionNube) {
        const mapaPrevios = new Map(previosLista.map((e) => [e.id, JSON.stringify(e)]));
        const idsNuevos = new Set(nuevosEmpleados.map((e) => e.id));

        const porGuardar = nuevosEmpleados.filter(
          (emp) => mapaPrevios.get(emp.id) !== JSON.stringify(emp)
        );
        const porEliminar = previosLista.filter((emp) => !idsNuevos.has(emp.id));

        if (porGuardar.length > 0 || porEliminar.length > 0) {
          registrarInicioMutacion();
          let huboErrorNube = false;
          void Promise.all([
            ...porGuardar.map(async (emp) => {
              const res = await guardarEmpleadoNube(tokenSesionNube, emp);
              if (!res.ok) {
                huboErrorNube = true;
                mostrarToast({
                  tipo: 'error',
                  titulo: 'No se guardó el cambio en la nube',
                  descripcion: res.mensaje || `Revisa la conexión (${emp.nombre}).`,
                  duracionMs: 5500
                });
              }
            }),
            ...porEliminar.map(async (emp) => {
              const res = await eliminarEmpleadoNube(tokenSesionNube, emp.id);
              if (!res.ok) {
                huboErrorNube = true;
                mostrarToast({
                  tipo: 'error',
                  titulo: 'No se pudo eliminar en la nube',
                  descripcion: res.mensaje || `Revisa la conexión (${emp.nombre}).`,
                  duracionMs: 5500
                });
              }
            })
          ]).finally(() => {
            registrarFinMutacion();
            if (huboErrorNube) {
              void sincronizarDesdeNube(tokenSesionNube, true);
            }
          });
        }
      }
    },
    [
      tokenSesionNube,
      mostrarToast,
      registrarInicioMutacion,
      registrarFinMutacion,
      sincronizarDesdeNube
    ]
  );

  const alActualizarRegistros = useCallback(
    (nuevosRegistros: RegistroDiario[]) => {
      const previosLista = registrosRef.current;
      registrosRef.current = nuevosRegistros;
      setRegistrosDiarios(nuevosRegistros);
      guardarRegistrosDiariosAlmacenados(nuevosRegistros);

      if (tokenSesionNube) {
        const previos = new Map(previosLista.map((r) => [r.id, r.actualizadoEn]));
        const cambiados = nuevosRegistros.filter(
          (reg) => previos.get(reg.id) !== reg.actualizadoEn
        );
        if (cambiados.length > 0) {
          registrarInicioMutacion();
          void Promise.all(
            cambiados.map(async (reg) => {
              const res = await guardarRegistroNube(tokenSesionNube, reg);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error sincronizando registro diario',
                  descripcion: res.mensaje || `Fecha ${reg.fecha}`,
                  duracionMs: 5500
                });
                return;
              }
              if (res.id && res.id !== reg.id) {
                const idReal = res.id;
                setRegistrosDiarios((prev) => {
                  const ajustados = prev.map((item) =>
                    item.id === reg.id ? { ...item, id: idReal } : item
                  );
                  registrosRef.current = ajustados;
                  guardarRegistrosDiariosAlmacenados(ajustados);
                  return ajustados;
                });
              }
            })
          ).finally(() => {
            registrarFinMutacion();
          });
        }
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarMensajes = useCallback(
    (nuevosMensajes: ComunicadoAviso[]) => {
      const previosLista = mensajesRef.current;
      mensajesRef.current = nuevosMensajes;
      setMensajes(nuevosMensajes);
      guardarMensajesAlmacenados(nuevosMensajes);

      if (tokenSesionNube) {
        const mapaPrevios = new Map(previosLista.map((m) => [m.id, JSON.stringify(m)]));
        const idsNuevos = new Set(nuevosMensajes.map((m) => m.id));
        const porGuardar = nuevosMensajes.filter(
          (m) => mapaPrevios.get(m.id) !== JSON.stringify(m)
        );
        const porEliminar = previosLista.filter((m) => !idsNuevos.has(m.id));

        if (porGuardar.length > 0 || porEliminar.length > 0) {
          registrarInicioMutacion();
          void Promise.all([
            ...porGuardar.map(async (m) => {
              const res = await guardarMensajeNube(tokenSesionNube, m);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error sincronizando comunicado',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            }),
            ...porEliminar.map(async (m) => {
              const res = await eliminarMensajeNube(tokenSesionNube, m.id);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error eliminando comunicado',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            })
          ]).finally(() => {
            registrarFinMutacion();
          });
        }
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarAuditoria = useCallback(
    (nuevaAuditoria: RegistroAuditoria[]) => {
      const previosIds = new Set(auditoriaRef.current.map((a) => a.id));
      auditoriaRef.current = nuevaAuditoria;
      setRegistrosAuditoria(nuevaAuditoria);
      guardarBitacoraAuditoriaAlmacenada(nuevaAuditoria);

      if (tokenSesionNube) {
        const nuevos = nuevaAuditoria.filter((a) => !previosIds.has(a.id));
        for (const entrada of nuevos) {
          void guardarAuditoriaNube(tokenSesionNube, entrada);
        }
      }
    },
    [tokenSesionNube]
  );

  const alActualizarDescuentos = useCallback(
    (nuevosDescuentos: DescuentoPlanilla[]) => {
      const previosLista = descuentosRef.current;
      descuentosRef.current = nuevosDescuentos;
      setDescuentos(nuevosDescuentos);
      guardarDescuentosAlmacenados(nuevosDescuentos);

      if (tokenSesionNube) {
        const mapaPrevios = new Map(previosLista.map((d) => [d.id, JSON.stringify(d)]));
        const idsNuevos = new Set(nuevosDescuentos.map((d) => d.id));
        const porGuardar = nuevosDescuentos.filter(
          (d) => mapaPrevios.get(d.id) !== JSON.stringify(d)
        );
        const porEliminar = previosLista.filter((d) => !idsNuevos.has(d.id));

        if (porGuardar.length > 0 || porEliminar.length > 0) {
          registrarInicioMutacion();
          void Promise.all([
            ...porGuardar.map(async (d) => {
              const res = await guardarDescuentoNube(tokenSesionNube, d);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error sincronizando descuento',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            }),
            ...porEliminar.map(async (d) => {
              const res = await eliminarDescuentoNube(tokenSesionNube, d.id);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error eliminando descuento',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            })
          ]).finally(() => {
            registrarFinMutacion();
          });
        }
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarFeriadosAutorizados = useCallback(
    (fechasIso: string[]) => {
      setFechasFeriadoAutorizadas(fechasIso);
      guardarFeriadosAutorizadosAlmacenados(fechasIso);
      if (tokenSesionNube) {
        registrarInicioMutacion();
        void guardarFeriadosNube(tokenSesionNube, fechasIso)
          .then((res) => {
            if (!res.ok) {
              mostrarToast({
                tipo: 'error',
                titulo: 'Error sincronizando feriados',
                descripcion: res.mensaje,
                duracionMs: 5000
              });
            }
          })
          .finally(() => {
            registrarFinMutacion();
          });
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarPagosEfectivoPeriodo = useCallback(
    (idPeriodo: string, idsEmpleados: string[]) => {
      setPagosEfectivoPorPeriodo((previo) => {
        const actualizado = { ...previo, [idPeriodo]: idsEmpleados };
        guardarPagosEfectivoPorPeriodoAlmacenados(actualizado);
        return actualizado;
      });
      if (tokenSesionNube) {
        registrarInicioMutacion();
        void guardarPagosEfectivoNube(tokenSesionNube, idPeriodo, idsEmpleados)
          .then((res) => {
            if (!res.ok) {
              mostrarToast({
                tipo: 'error',
                titulo: 'Error guardando pago en la nube',
                descripcion: res.mensaje,
                duracionMs: 5000
              });
            }
          })
          .finally(() => {
            registrarFinMutacion();
          });
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarPlantas = useCallback(
    (nuevasPlantas: PlantaTrabajo[]) => {
      const previosLista = plantasRef.current;
      plantasRef.current = nuevasPlantas;
      setPlantas(nuevasPlantas);
      guardarPlantasAlmacenadas(nuevasPlantas);

      if (tokenSesionNube) {
        const mapaPrevios = new Map(previosLista.map((p) => [p.id, JSON.stringify(p)]));
        const idsNuevos = new Set(nuevasPlantas.map((p) => p.id));
        const porGuardar = nuevasPlantas.filter(
          (p) => mapaPrevios.get(p.id) !== JSON.stringify(p)
        );
        const porEliminar = previosLista.filter((p) => !idsNuevos.has(p.id));

        if (porGuardar.length > 0 || porEliminar.length > 0) {
          registrarInicioMutacion();
          void Promise.all([
            ...porGuardar.map(async (p) => {
              const res = await guardarPlantaNube(tokenSesionNube, p);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error sincronizando planta',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            }),
            ...porEliminar.map(async (p) => {
              const res = await eliminarPlantaNube(tokenSesionNube, p.id);
              if (!res.ok) {
                mostrarToast({
                  tipo: 'error',
                  titulo: 'Error eliminando planta',
                  descripcion: res.mensaje,
                  duracionMs: 5000
                });
              }
            })
          ]).finally(() => {
            registrarFinMutacion();
          });
        }
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alGuardarRegistroDiario = useCallback(
    (registro: RegistroDiario) => {
      const previosLista = registrosRef.current;
      const indiceExistente = previosLista.findIndex(
        (item) =>
          item.idEmpleado === registro.idEmpleado && item.fecha === registro.fecha
      );
      const actualizados =
        indiceExistente >= 0
          ? previosLista.map((item, indice) =>
              indice === indiceExistente ? registro : item
            )
          : [registro, ...previosLista];

      registrosRef.current = actualizados;
      setRegistrosDiarios(actualizados);
      guardarRegistrosDiariosAlmacenados(actualizados);

      if (tokenSesionNube) {
        registrarInicioMutacion();
        void (async () => {
          const resRegistro = await guardarRegistroNube(tokenSesionNube, registro);
          if (!resRegistro.ok) {
            mostrarToast({
              tipo: 'error',
              titulo: 'No se subió tu registro a la nube',
              descripcion: resRegistro.mensaje || 'Verifica tu conexión a internet.',
              duracionMs: 6000
            });
            return;
          }

          const idRegistroReal = resRegistro.id || registro.id;
          const urlsConfirmadas = new Map<string, string>();
          let fotosFallidas = 0;
          let primerErrorFoto = '';

          if (registro.imagenes && registro.imagenes.length > 0) {
            for (const img of registro.imagenes) {
              if (img.urlRespaldo?.startsWith('/api/datos/fotos/')) continue;
              const dataUrl =
                (await obtenerDataUrlImagenReporte(img.id)) ||
                img.urlRespaldo ||
                img.urlMiniatura;
              if (!dataUrl || !dataUrl.startsWith('data:image/')) {
                fotosFallidas += 1;
                primerErrorFoto = 'No se encontró la imagen local para subir.';
                continue;
              }
              const resFoto = await subirFotoNube(tokenSesionNube, {
                idRegistro: idRegistroReal,
                idEmpleado: registro.idEmpleado,
                fecha: registro.fecha,
                idImagen: img.id,
                dataUrl,
                urlMiniatura: img.urlMiniatura,
                nombreArchivo: img.nombreArchivo,
                ancho: img.ancho,
                alto: img.alto
              });
              if (resFoto.ok && resFoto.urlPrivada) {
                urlsConfirmadas.set(img.id, resFoto.urlPrivada);
              } else {
                fotosFallidas += 1;
                primerErrorFoto = resFoto.mensaje || 'Error al subir fotografía.';
              }
            }
          }

          // Reflejar el id real de Supabase y las URLs privadas confirmadas en el estado local
          if (idRegistroReal !== registro.id || urlsConfirmadas.size > 0) {
            setRegistrosDiarios((prev) => {
              const sincronizados = prev.map((item) => {
                if (item.idEmpleado !== registro.idEmpleado || item.fecha !== registro.fecha) {
                  return item;
                }
                return {
                  ...item,
                  id: idRegistroReal,
                  imagenes: item.imagenes?.map((img) => {
                    const urlPrivada = urlsConfirmadas.get(img.id);
                    return urlPrivada ? { ...img, urlRespaldo: urlPrivada } : img;
                  })
                };
              });
              registrosRef.current = sincronizados;
              guardarRegistrosDiariosAlmacenados(sincronizados);
              return sincronizados;
            });
          }

          if (fotosFallidas > 0) {
            mostrarToast({
              tipo: 'error',
              titulo: `${fotosFallidas} foto(s) no se subieron a la nube`,
              descripcion: primerErrorFoto || 'Intenta volver a subir la imagen.',
              duracionMs: 6500
            });
          }
        })().finally(() => {
          registrarFinMutacion();
        });
      }
    },
    [tokenSesionNube, mostrarToast, registrarInicioMutacion, registrarFinMutacion]
  );

  const alActualizarPerfilTrabajador = useCallback(
    (trabajadorActualizado: Empleado) => {
      const actualizados = empleadosRef.current.map((colaborador) =>
        colaborador.id === trabajadorActualizado.id ? trabajadorActualizado : colaborador
      );
      alActualizarEmpleados(actualizados);
    },
    [alActualizarEmpleados]
  );

  const alRestablecerContrasenaJefe = useCallback(
    (idJefe: string, nuevaContrasena: string) => {
      const claveLimpia = nuevaContrasena.trim();
      if (!claveLimpia) return;
      const actualizados = empleadosRef.current.map((colaborador) =>
        colaborador.id === idJefe && colaborador.rol === 'patron'
          ? { ...colaborador, contrasena: claveLimpia }
          : colaborador
      );
      empleadosRef.current = actualizados;
      setEmpleados(actualizados);
      guardarEmpleadosAlmacenados(actualizados);
    },
    []
  );

  const esPatron = usuarioActual?.rol === 'patron';

  return (
    <>
      {!datosCargados ? (
        <PantallaCargaInicial />
      ) : !usuarioActual ? (
        <VistaInicioSesion
          empleados={empleados}
          nubeActiva={nubeActiva}
          alIniciarSesion={alIniciarSesion}
          alRestablecerContrasenaJefe={alRestablecerContrasenaJefe}
        />
      ) : (
        <div
          data-tema-menu={temaMenuActivo}
          className="fixed inset-0 h-full w-full overflow-hidden text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white"
        >
          <FondoAuraDinamico tema={temaMenuActivo} />

          <div className="relative z-10 flex flex-col flex-1 min-h-0">
            <BarraNavegacionSuperior
              usuarioActual={usuarioActual}
              mostrarBotonMenu={true}
              estaCajonAbierto={estaCajonAbierto}
              alAlternarCajon={() => setEstaCajonAbierto((previo) => !previo)}
              etiquetaSeccion={etiquetaSeccion}
              alRecargar={alRecargarManual}
              estaRecargando={recargandoManualmente}
            />

            <main className="flex-1 min-h-0 flex flex-col w-full overflow-hidden">
              {esPatron ? (
                <TableroPatron
                  patronActual={usuarioActual}
                  empleados={empleados}
                  registrosDiarios={registrosDiarios}
                  mensajes={mensajes}
                  registrosAuditoria={registrosAuditoria}
                  descuentos={descuentos}
                  fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                  pagosEfectivoNube={pagosEfectivoPorPeriodo}
                  plantas={plantas}
                  moneda={moneda}
                  nubeActiva={nubeActiva}
                  alActualizarEmpleados={alActualizarEmpleados}
                  alActualizarRegistros={alActualizarRegistros}
                  alActualizarMensajes={alActualizarMensajes}
                  alActualizarAuditoria={alActualizarAuditoria}
                  alActualizarDescuentos={alActualizarDescuentos}
                  alActualizarFeriadosAutorizados={alActualizarFeriadosAutorizados}
                  alActualizarPagosEfectivoPeriodo={alActualizarPagosEfectivoPeriodo}
                  alActualizarPlantas={alActualizarPlantas}
                  estaCajonAbierto={estaCajonAbierto}
                  alCerrarCajon={() => setEstaCajonAbierto(false)}
                  alCambiarEtiquetaSeccion={setEtiquetaSeccion}
                  alCambiarTemaMenu={setTemaMenuActivo}
                  alSolicitarSalida={alSolicitarSalida}
                />
              ) : (
                <TableroTrabajador
                  trabajadorActual={usuarioActual}
                  todosLosEmpleados={empleados}
                  registrosDiarios={registrosDiarios}
                  mensajes={mensajes}
                  descuentos={descuentos}
                  registrosAuditoria={registrosAuditoria}
                  fechasFeriadoAutorizadas={fechasFeriadoAutorizadas}
                  plantas={plantas}
                  moneda={moneda}
                  alActualizarPerfilTrabajador={alActualizarPerfilTrabajador}
                  alGuardarRegistroDiario={alGuardarRegistroDiario}
                  alActualizarRegistros={alActualizarRegistros}
                  alActualizarDescuentos={alActualizarDescuentos}
                  alActualizarMensajes={alActualizarMensajes}
                  alActualizarAuditoria={alActualizarAuditoria}
                  estaCajonAbierto={estaCajonAbierto}
                  alCerrarCajon={() => setEstaCajonAbierto(false)}
                  alCambiarEtiquetaSeccion={setEtiquetaSeccion}
                  alCambiarTemaMenu={setTemaMenuActivo}
                  alSolicitarSalida={alSolicitarSalida}
                />
              )}
            </main>
          </div>

          <ModalConfirmarSalida
            estaAbierto={mostrarConfirmacionSalida}
            nombreUsuario={usuarioActual.nombre}
            alCancelar={() => setMostrarConfirmacionSalida(false)}
            alConfirmar={alConfirmarSalida}
          />
        </div>
      )}
      <AvisoActualizacionYConexionPwa />
    </>
  );
}

/**
 * Componente raíz de la aplicación de Planilla Catorcenal A&M Industrial.
 * Administra la sesión activa, sincronización en la nube/local y enrutamiento por rol.
 */
export default function Aplicacion() {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorToast>
        <ContenidoAplicacion />
      </ProveedorToast>
    </MotionConfig>
  );
}
