import { RefObject, useEffect, useRef } from 'react';

interface OpcionesNavegacionRuedaPc<T extends string> {
  /** Referencia al contenedor principal del tablero en PC */
  referenciaContenedor: RefObject<HTMLElement | null>;
  /** Lista ordenada de secciones navegables de arriba hacia abajo */
  ordenSecciones: readonly T[];
  /** Identificador de la sección actualmente visible */
  seccionActiva: T;
  /** Callback para cambiar a la sección anterior o siguiente */
  alCambiarSeccion: (nuevaSeccion: T) => void;
  /** Desactiva temporalmente la navegación por rueda (modales, cajón, vista detalle) */
  deshabilitado?: boolean;
}

const UMBRAL_CAMBIO_PX = 80;
const COOLDOWN_DURO_MS = 380;
const PAUSA_FIN_GESTO_MS = 140;
const MAX_BLOQUEO_INERCIA_MS = 1000;
const UMBRAL_RUIDO_COLA_PX = 8;

/**
 * Habilita la navegación secuencial entre menús mediante la rueda del mouse o panel táctil
 * únicamente en modo PC cuando el cursor se encuentra FUERA de la interfaz del menú activo.
 *
 * Usa envolvente de velocidad suavizada + techo máximo de bloqueo para que:
 * 1) Una sola inercia nunca produzca saltos dobles o triples.
 * 2) Un nuevo deslizamiento intencional nunca quede trabado esperando a que la inercia muera.
 */
export function usarNavegacionRuedaPc<T extends string>({
  referenciaContenedor,
  ordenSecciones,
  seccionActiva,
  alCambiarSeccion,
  deshabilitado = false
}: OpcionesNavegacionRuedaPc<T>): void {
  const ordenRef = useRef(ordenSecciones);
  const seccionActivaRef = useRef(seccionActiva);
  const alCambiarSeccionRef = useRef(alCambiarSeccion);
  const deshabilitadoRef = useRef(deshabilitado);

  ordenRef.current = ordenSecciones;
  seccionActivaRef.current = seccionActiva;
  alCambiarSeccionRef.current = alCambiarSeccion;
  deshabilitadoRef.current = deshabilitado;

  const acumuladoDeltaRef = useRef(0);
  const ultimaDireccionRef = useRef<1 | -1 | 0>(0);
  const ultimoEventoMsRef = useRef(0);
  const ultimoPasoMsRef = useRef(0);
  const bloqueadoInerciaRef = useRef(false);
  const velocidadSuavizadaRef = useRef(0);
  const minVelocidadColaRef = useRef(Infinity);

  useEffect(() => {
    const contenedor = referenciaContenedor.current;
    if (!contenedor) return;

    const manejarRueda = (evento: WheelEvent) => {
      if (deshabilitadoRef.current) return;

      // Exclusivo para modo PC (escritorio/laptop con puntero fino y ancho >= sm)
      if (window.innerWidth < 640) return;
      if (
        typeof window.matchMedia === 'function' &&
        !window.matchMedia('(any-pointer: fine)').matches
      ) {
        return;
      }

      // Ignorar gestos de zoom (Ctrl/Meta/Alt) o desplazamientos horizontales
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;

      const factorModo =
        evento.deltaMode === 1 ? 36 : evento.deltaMode === 2 ? 400 : 1;
      const deltaY = evento.deltaY * factorModo;
      const deltaX = evento.deltaX * factorModo;

      if (!Number.isFinite(deltaY) || deltaY === 0) return;
      if (Math.abs(deltaX) > Math.abs(deltaY)) return;

      // Si hay algún modal o diálogo activo, no cambiar de menú desde el fondo
      if (document.querySelector('[role="dialog"]')) return;

      // Si el cursor está dentro de la interfaz del menú (o menú desplegable), mantener scroll interno normal
      const objetivo = evento.target;
      if (
        objetivo instanceof Element &&
        objetivo.closest('[data-interfaz-menu="true"], [role="menu"], [role="listbox"]')
      ) {
        return;
      }

      // Evitar desplazamiento residual en contenedores externos mientras el cursor está afuera
      evento.preventDefault();

      const ahora = performance.now();
      const dt = ahora - ultimoEventoMsRef.current;
      ultimoEventoMsRef.current = ahora;

      const magnitud = Math.abs(deltaY);
      const direccionActual: 1 | -1 = deltaY > 0 ? 1 : -1;

      if (dt > PAUSA_FIN_GESTO_MS) {
        acumuladoDeltaRef.current = 0;
        bloqueadoInerciaRef.current = false;
        velocidadSuavizadaRef.current = magnitud;
        minVelocidadColaRef.current = Infinity;
      } else {
        velocidadSuavizadaRef.current =
          velocidadSuavizadaRef.current * 0.65 + magnitud * 0.35;
      }

      const tiempoDesdePaso = ahora - ultimoPasoMsRef.current;

      // Cooldown duro sincronizado con la transición para impedir rebotes inmediatos
      if (tiempoDesdePaso < COOLDOWN_DURO_MS) {
        if (tiempoDesdePaso > 140 && velocidadSuavizadaRef.current < minVelocidadColaRef.current) {
          minVelocidadColaRef.current = velocidadSuavizadaRef.current;
        }
        acumuladoDeltaRef.current = 0;
        return;
      }

      if (bloqueadoInerciaRef.current) {
        if (velocidadSuavizadaRef.current < minVelocidadColaRef.current) {
          minVelocidadColaRef.current = velocidadSuavizadaRef.current;
        }

        const esReversa =
          ultimaDireccionRef.current !== 0 &&
          direccionActual !== ultimaDireccionRef.current &&
          magnitud >= 16;

        const esAceleracionNuevoGesto =
          velocidadSuavizadaRef.current >=
          Math.max(20, minVelocidadColaRef.current * 1.75);

        const expiroTechoBloqueo = tiempoDesdePaso >= MAX_BLOQUEO_INERCIA_MS;

        if (!esReversa && !esAceleracionNuevoGesto && !expiroTechoBloqueo) {
          acumuladoDeltaRef.current = 0;
          return;
        }

        bloqueadoInerciaRef.current = false;
        minVelocidadColaRef.current = Infinity;
      }

      if (
        ultimaDireccionRef.current !== 0 &&
        ultimaDireccionRef.current !== direccionActual
      ) {
        acumuladoDeltaRef.current = 0;
      }
      ultimaDireccionRef.current = direccionActual;

      // Filtrar micro-inercia residual para que nunca se acumule sola hasta cambiar menú
      if (magnitud <= UMBRAL_RUIDO_COLA_PX) {
        acumuladoDeltaRef.current *= 0.6;
        return;
      }

      acumuladoDeltaRef.current += deltaY;

      if (Math.abs(acumuladoDeltaRef.current) < UMBRAL_CAMBIO_PX) {
        return;
      }

      acumuladoDeltaRef.current = 0;

      const lista = ordenRef.current;
      const indiceActual = lista.indexOf(seccionActivaRef.current);
      if (indiceActual === -1) return;

      const indiceSiguiente = indiceActual + direccionActual;
      if (indiceSiguiente < 0 || indiceSiguiente >= lista.length) {
        bloqueadoInerciaRef.current = true;
        ultimoPasoMsRef.current = ahora;
        minVelocidadColaRef.current = velocidadSuavizadaRef.current;
        return;
      }

      bloqueadoInerciaRef.current = true;
      ultimoPasoMsRef.current = ahora;
      minVelocidadColaRef.current = velocidadSuavizadaRef.current;
      alCambiarSeccionRef.current(lista[indiceSiguiente]);
    };

    contenedor.addEventListener('wheel', manejarRueda, { passive: false });
    return () => {
      contenedor.removeEventListener('wheel', manejarRueda);
    };
  }, [referenciaContenedor]);
}
