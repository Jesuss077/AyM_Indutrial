import { useEffect, useState } from 'react';

interface EventoAntesDeInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let eventoInstalacionDiferidoGlobal: EventoAntesDeInstalar | null = null;
const oyentesCambioInstalacion = new Set<() => void>();
let oyentesGlobalesRegistrados = false;

function notificarCambioInstalacion(): void {
  oyentesCambioInstalacion.forEach((oyente) => oyente());
}

function registrarOyentesGlobalesPwa(): void {
  if (oyentesGlobalesRegistrados || typeof window === 'undefined') return;
  oyentesGlobalesRegistrados = true;

  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    eventoInstalacionDiferidoGlobal = evento as EventoAntesDeInstalar;
    notificarCambioInstalacion();
  });

  window.addEventListener('appinstalled', () => {
    eventoInstalacionDiferidoGlobal = null;
    notificarCambioInstalacion();
  });
}

function detectarModoStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectarDispositivoIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const agente = window.navigator.userAgent.toLowerCase();
  const esTouchMac =
    agente.includes('macintosh') &&
    typeof document !== 'undefined' &&
    'ontouchend' in document;
  return /iphone|ipad|ipod/.test(agente) || esTouchMac;
}

export function usarInstalacionPwa() {
  const [eventoDiferido, setEventoDiferido] =
    useState<EventoAntesDeInstalar | null>(() => eventoInstalacionDiferidoGlobal);
  const [estaInstalada, setEstaInstalada] = useState<boolean>(() =>
    detectarModoStandalone()
  );
  const [esIOS] = useState<boolean>(() => detectarDispositivoIOS());

  useEffect(() => {
    registrarOyentesGlobalesPwa();

    const sincronizar = () => {
      setEventoDiferido(eventoInstalacionDiferidoGlobal);
      setEstaInstalada(detectarModoStandalone());
    };

    sincronizar();
    oyentesCambioInstalacion.add(sincronizar);

    const consultaStandalone = window.matchMedia('(display-mode: standalone)');
    const alCambiarModo = () => sincronizar();
    consultaStandalone.addEventListener('change', alCambiarModo);

    return () => {
      oyentesCambioInstalacion.delete(sincronizar);
      consultaStandalone.removeEventListener('change', alCambiarModo);
    };
  }, []);

  const instalarApp = async (): Promise<boolean> => {
    const promptActual = eventoInstalacionDiferidoGlobal || eventoDiferido;
    if (!promptActual) return false;

    await promptActual.prompt();
    const { outcome } = await promptActual.userChoice;
    if (outcome === 'accepted') {
      eventoInstalacionDiferidoGlobal = null;
      setEventoDiferido(null);
      setEstaInstalada(true);
      notificarCambioInstalacion();
      return true;
    }
    return false;
  };

  return {
    esInstalable: Boolean(eventoDiferido) && !estaInstalada,
    estaInstalada,
    esIOS,
    instalarApp,
  };
}
