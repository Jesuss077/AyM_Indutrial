import React, { useEffect, useRef, useState } from 'react';
import { MonedaPlanilla } from '../../tipos';
import { formatearMoneda } from '../../dominio/fechasCatorcena';

/**
 * @fileoverview Componentes tipográficos animados reutilizables para paneles,
 * montos monetarios, encabezados y avisos urgentes.
 */

interface PropiedadesConteoNumerico {
  valor: number;
  duracionMs?: number;
  decimales?: number;
  prefijo?: string;
  sufijo?: string;
  clasesCss?: string;
}

/**
 * Anima cifras numéricas suavemente mediante curva cúbica desacelerada sin salto visual (`tabular-nums`).
 */
export const TextoConteoNumerico: React.FC<PropiedadesConteoNumerico> = ({
  valor,
  duracionMs = 650,
  decimales = 0,
  prefijo = '',
  sufijo = '',
  clasesCss = ''
}) => {
  const [valorMostrado, setValorMostrado] = useState(valor);
  const referenciaValorPrevio = useRef(0);

  useEffect(() => {
    const valorInicial = referenciaValorPrevio.current;
    const valorFinal = Number.isFinite(valor) ? valor : 0;
    if (Math.abs(valorFinal - valorInicial) < 0.0001) {
      setValorMostrado(valorFinal);
      return;
    }

    let idCuadroAnimacion = 0;
    const tiempoInicio = performance.now();

    const avanzarCuadro = (tiempoActual: number) => {
      const transcurrido = tiempoActual - tiempoInicio;
      const progreso = Math.min(1, transcurrido / duracionMs);
      const progresoSuavizado = 1 - Math.pow(1 - progreso, 3);
      const siguienteValor = valorInicial + (valorFinal - valorInicial) * progresoSuavizado;
      setValorMostrado(siguienteValor);

      if (progreso < 1) {
        idCuadroAnimacion = requestAnimationFrame(avanzarCuadro);
      } else {
        referenciaValorPrevio.current = valorFinal;
        setValorMostrado(valorFinal);
      }
    };

    idCuadroAnimacion = requestAnimationFrame(avanzarCuadro);
    return () => cancelAnimationFrame(idCuadroAnimacion);
  }, [valor, duracionMs]);

  const textoFormateado =
    decimales > 0
      ? valorMostrado.toLocaleString('es-GT', {
          minimumFractionDigits: decimales,
          maximumFractionDigits: decimales
        })
      : Math.round(valorMostrado).toString();

  return (
    <span className={`tabular-nums ${clasesCss}`}>
      {prefijo}
      {textoFormateado}
      {sufijo}
    </span>
  );
};

interface PropiedadesConteoMoneda {
  monto: number;
  moneda?: MonedaPlanilla;
  duracionMs?: number;
  clasesCss?: string;
}

/**
 * Anima montos monetarios en Quetzales (Q) o Dólares ($) preservando formato guatemalteco.
 */
export const TextoConteoMoneda: React.FC<PropiedadesConteoMoneda> = ({
  monto,
  moneda = 'Q',
  duracionMs = 700,
  clasesCss = ''
}) => {
  const [montoMostrado, setMontoMostrado] = useState(monto);
  const referenciaMontoPrevio = useRef(0);

  useEffect(() => {
    const montoInicial = referenciaMontoPrevio.current;
    const montoFinal = Number.isFinite(monto) ? monto : 0;
    if (Math.abs(montoFinal - montoInicial) < 0.005) {
      setMontoMostrado(montoFinal);
      return;
    }

    let idCuadroAnimacion = 0;
    const tiempoInicio = performance.now();

    const avanzarCuadro = (tiempoActual: number) => {
      const transcurrido = tiempoActual - tiempoInicio;
      const progreso = Math.min(1, transcurrido / duracionMs);
      const progresoSuavizado = 1 - Math.pow(1 - progreso, 3);
      setMontoMostrado(montoInicial + (montoFinal - montoInicial) * progresoSuavizado);

      if (progreso < 1) {
        idCuadroAnimacion = requestAnimationFrame(avanzarCuadro);
      } else {
        referenciaMontoPrevio.current = montoFinal;
        setMontoMostrado(montoFinal);
      }
    };

    idCuadroAnimacion = requestAnimationFrame(avanzarCuadro);
    return () => cancelAnimationFrame(idCuadroAnimacion);
  }, [monto, duracionMs]);

  return (
    <span className={`tabular-nums notranslate ${clasesCss}`} translate="no">
      {formatearMoneda(montoMostrado, moneda)}
    </span>
  );
};

interface PropiedadesCascadaPalabras {
  texto: string;
  retrasoEntrePalabrasMs?: number;
  clasesCss?: string;
}

/**
 * Muestra cada palabra de un título en cascada escalonada suave.
 */
export const TextoCascadaPalabras: React.FC<PropiedadesCascadaPalabras> = ({
  texto,
  retrasoEntrePalabrasMs = 45,
  clasesCss = ''
}) => {
  const palabras = texto.split(' ');
  return (
    <span className={clasesCss}>
      {palabras.map((palabra, indice) => (
        <span
          key={`${palabra}-${indice}`}
          className="animacion-cascada-palabra"
          style={{ animationDelay: `${indice * retrasoEntrePalabrasMs}ms` }}
        >
          {palabra}
          {indice < palabras.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
};

interface PropiedadesTextoDecodificado {
  texto: string;
  duracionMs?: number;
  clasesCss?: string;
}

const CARACTERES_DECODIFICACION = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Decodificación técnica progresiva ideal para fechas, códigos y etiquetas de período.
 */
export const TextoDecodificado: React.FC<PropiedadesTextoDecodificado> = ({
  texto,
  duracionMs = 420,
  clasesCss = ''
}) => {
  const [textoRenderizado, setTextoRenderizado] = useState(texto);

  useEffect(() => {
    let idCuadroAnimacion = 0;
    const tiempoInicio = performance.now();
    const caracteres = texto.split('');

    const actualizarCuadro = (tiempoActual: number) => {
      const progreso = Math.min(1, (tiempoActual - tiempoInicio) / duracionMs);
      const cantidadRevelada = Math.floor(progreso * caracteres.length);

      const siguienteTexto = caracteres
        .map((caracter, indice) => {
          if (
            caracter === ' ' ||
            caracter === '/' ||
            caracter === '-' ||
            caracter === ':' ||
            caracter === '·'
          ) {
            return caracter;
          }
          if (indice < cantidadRevelada || progreso >= 1) return caracter;
          return CARACTERES_DECODIFICACION[
            Math.floor(Math.random() * CARACTERES_DECODIFICACION.length)
          ];
        })
        .join('');

      setTextoRenderizado(siguienteTexto);
      if (progreso < 1) {
        idCuadroAnimacion = requestAnimationFrame(actualizarCuadro);
      } else {
        setTextoRenderizado(texto);
      }
    };

    idCuadroAnimacion = requestAnimationFrame(actualizarCuadro);
    return () => cancelAnimationFrame(idCuadroAnimacion);
  }, [texto, duracionMs]);

  return <span className={clasesCss}>{textoRenderizado}</span>;
};

interface PropiedadesMaquinaEscribir {
  texto: string;
  velocidadMs?: number;
  mostrarCursor?: boolean;
  clasesCss?: string;
}

/**
 * Efecto máquina de escribir limpio para subtítulos cortos de bienvenida.
 */
export const TextoMaquinaEscribir: React.FC<PropiedadesMaquinaEscribir> = ({
  texto,
  velocidadMs = 38,
  mostrarCursor = true,
  clasesCss = ''
}) => {
  const [cantidadVisible, setCantidadVisible] = useState(0);

  useEffect(() => {
    setCantidadVisible(0);
    let indice = 0;
    const idIntervalo = window.setInterval(() => {
      indice += 1;
      setCantidadVisible(indice);
      if (indice >= texto.length) {
        window.clearInterval(idIntervalo);
      }
    }, velocidadMs);

    return () => window.clearInterval(idIntervalo);
  }, [texto, velocidadMs]);

  return (
    <span className={clasesCss}>
      {texto.slice(0, cantidadVisible)}
      {mostrarCursor && cantidadVisible < texto.length && (
        <span className="animacion-cursor-escritura" aria-hidden="true" />
      )}
    </span>
  );
};
