import { RefObject, useEffect, useRef } from 'react';

interface OpcionesDeslizamientoSeccionesMovil<T extends string> {
  /** Referencia al contenedor principal del tablero */
  referenciaContenedor: RefObject<HTMLElement | null>;
  /** Lista ordenada de secciones navegables de izquierda a derecha */
  ordenSecciones: readonly T[];
  /** Identificador de la sección actualmente visible */
  seccionActiva: T;
  /** Callback para cambiar a la sección anterior o siguiente */
  alCambiarSeccion: (nuevaSeccion: T) => void;
  /** Desactiva temporalmente el deslizamiento (cajón, vistas de detalle, modales) */
  deshabilitado?: boolean;
}

const ANCHO_MAXIMO_MOVIL_PX = 1024;
const MARGEN_BORDE_SISTEMA_PX = 22;
const UMBRAL_DISTANCIA_PX = 65;
const UMBRAL_DISTANCIA_RAPIDA_PX = 42;
const UMBRAL_VELOCIDAD_PX_MS = 0.45;
const RELACION_HORIZONTAL_MINIMA = 1.55;
const DURACION_MAXIMA_GESTO_MS = 700;
const COOLDOWN_CAMBIO_MS = 380;

const SELECTOR_ELEMENTOS_BLOQUEO =
  'input, textarea, select, [contenteditable="true"], [role="dialog"], [aria-modal="true"], [role="menu"], [role="listbox"], [data-sin-swipe="true"]';

function hayVentanaModalAbierta(): boolean {
  return Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]'));
}

function estaEnContenedorConScrollHorizontal(
  objetivo: EventTarget | null,
  limite: HTMLElement
): boolean {
  if (!(objetivo instanceof Element)) return false;

  let nodo: Element | null = objetivo;
  while (nodo && nodo !== limite) {
    if (nodo instanceof HTMLElement && nodo.scrollWidth > nodo.clientWidth + 2) {
      const estilo = window.getComputedStyle(nodo);
      const overflowX = estilo.overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    nodo = nodo.parentElement;
  }

  return false;
}

/**
 * Habilita el cambio de sección principal mediante deslizamiento horizontal táctil en móvil/tablet.
 * Se bloquea automáticamente mientras haya cualquier ventana modal, diálogo, cajón, vista de detalle,
 * campo editable o tabla con desplazamiento horizontal activo.
 */
export function usarDeslizamientoSeccionesMovil<T extends string>({
  referenciaContenedor,
  ordenSecciones,
  seccionActiva,
  alCambiarSeccion,
  deshabilitado = false
}: OpcionesDeslizamientoSeccionesMovil<T>): void {
  const ordenRef = useRef(ordenSecciones);
  const seccionActivaRef = useRef(seccionActiva);
  const alCambiarSeccionRef = useRef(alCambiarSeccion);
  const deshabilitadoRef = useRef(deshabilitado);

  ordenRef.current = ordenSecciones;
  seccionActivaRef.current = seccionActiva;
  alCambiarSeccionRef.current = alCambiarSeccion;
  deshabilitadoRef.current = deshabilitado;

  const ultimoCambioMsRef = useRef(0);

  useEffect(() => {
    const contenedor = referenciaContenedor.current;
    if (!contenedor) return;

    let inicioX = 0;
    let inicioY = 0;
    let inicioMs = 0;
    let gestoActivo = false;
    let esHorizontal = false;
    let cancelado = false;

    const reiniciarGesto = () => {
      gestoActivo = false;
      esHorizontal = false;
      cancelado = false;
    };

    const manejarInicioToque = (evento: TouchEvent) => {
      reiniciarGesto();

      if (window.innerWidth >= ANCHO_MAXIMO_MOVIL_PX) return;
      if (deshabilitadoRef.current) return;
      if (evento.touches.length !== 1) return;
      if (hayVentanaModalAbierta()) return;

      const toque = evento.touches[0];
      const anchoVentana = window.innerWidth;

      // Respetar gestos laterales del sistema operativo (volver atrás en iOS/Android)
      if (
        toque.clientX <= MARGEN_BORDE_SISTEMA_PX ||
        toque.clientX >= anchoVentana - MARGEN_BORDE_SISTEMA_PX
      ) {
        return;
      }

      const objetivo = evento.target;
      if (
        objetivo instanceof Element &&
        objetivo.closest(SELECTOR_ELEMENTOS_BLOQUEO)
      ) {
        return;
      }

      if (estaEnContenedorConScrollHorizontal(objetivo, contenedor)) {
        return;
      }

      inicioX = toque.clientX;
      inicioY = toque.clientY;
      inicioMs = performance.now();
      gestoActivo = true;
    };

    const manejarMovimientoToque = (evento: TouchEvent) => {
      if (!gestoActivo || cancelado) return;

      if (
        evento.touches.length !== 1 ||
        deshabilitadoRef.current ||
        hayVentanaModalAbierta()
      ) {
        cancelado = true;
        return;
      }

      const toque = evento.touches[0];
      const dx = toque.clientX - inicioX;
      const dy = toque.clientY - inicioY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (!esHorizontal) {
        if (absY > 12 && absY > absX * 0.9) {
          // El usuario está haciendo scroll vertical: no interferir
          cancelado = true;
          return;
        }
        if (absX > 18 && absX > absY * 1.35) {
          esHorizontal = true;
        }
      }
    };

    const manejarFinToque = (evento: TouchEvent) => {
      if (!gestoActivo || cancelado || !esHorizontal) {
        reiniciarGesto();
        return;
      }

      const toque = evento.changedTouches[0];
      const ahora = performance.now();
      const duracionMs = Math.max(1, ahora - inicioMs);

      reiniciarGesto();

      if (!toque) return;
      if (window.innerWidth >= ANCHO_MAXIMO_MOVIL_PX) return;
      if (deshabilitadoRef.current) return;
      if (hayVentanaModalAbierta()) return;
      if (ahora - ultimoCambioMsRef.current < COOLDOWN_CAMBIO_MS) return;
      if (duracionMs > DURACION_MAXIMA_GESTO_MS) return;

      const dx = toque.clientX - inicioX;
      const dy = toque.clientY - inicioY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absX < absY * RELACION_HORIZONTAL_MINIMA) return;

      const velocidad = absX / duracionMs;
      const cumpleUmbral =
        absX >= UMBRAL_DISTANCIA_PX ||
        (absX >= UMBRAL_DISTANCIA_RAPIDA_PX && velocidad >= UMBRAL_VELOCIDAD_PX_MS);

      if (!cumpleUmbral) return;

      const lista = ordenRef.current;
      const indiceActual = lista.indexOf(seccionActivaRef.current);
      if (indiceActual === -1) return;

      // Deslizar a la izquierda (dx < 0) avanza a la siguiente sección;
      // deslizar a la derecha (dx > 0) regresa a la sección anterior.
      const paso = dx < 0 ? 1 : -1;
      const indiceDestino = indiceActual + paso;

      if (indiceDestino < 0 || indiceDestino >= lista.length) return;

      ultimoCambioMsRef.current = ahora;
      alCambiarSeccionRef.current(lista[indiceDestino]);
    };

    const manejarCancelacionToque = () => {
      reiniciarGesto();
    };

    contenedor.addEventListener('touchstart', manejarInicioToque, { passive: true });
    contenedor.addEventListener('touchmove', manejarMovimientoToque, { passive: true });
    contenedor.addEventListener('touchend', manejarFinToque, { passive: true });
    contenedor.addEventListener('touchcancel', manejarCancelacionToque, { passive: true });

    return () => {
      contenedor.removeEventListener('touchstart', manejarInicioToque);
      contenedor.removeEventListener('touchmove', manejarMovimientoToque);
      contenedor.removeEventListener('touchend', manejarFinToque);
      contenedor.removeEventListener('touchcancel', manejarCancelacionToque);
    };
  }, [referenciaContenedor]);
}
