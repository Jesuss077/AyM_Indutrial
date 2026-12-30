import 'dotenv/config';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { leerEntornoServidor } from './config/entorno.ts';
import { crearRouterDatosNube } from './rutas/datosNube.ts';
import { crearRouterJefeOtp } from './rutas/jefeOtp.ts';
import { crearRouterSalud } from './rutas/salud.ts';

const RAIZ_PROYECTO = path.resolve(import.meta.dirname, '..');

export async function iniciarServidor(): Promise<void> {
  const cfg = leerEntornoServidor();
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.use('/api', crearRouterSalud());
  app.use('/api', crearRouterDatosNube());
  app.use('/api/jefe', crearRouterJefeOtp());

  if (!cfg.esProduccion) {
    const { createServer: crearServidorVite } = await import('vite');
    const vite = await crearServidorVite({
      root: RAIZ_PROYECTO,
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa'
    });
    app.use((_req, res, next) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate'
      );
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      next();
    });
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript');
      res.send(`
const hojasEstilo = new Map();

export function updateStyle(id, contenido) {
  let etiqueta = hojasEstilo.get(id);
  if (!etiqueta) {
    etiqueta = document.createElement('style');
    etiqueta.setAttribute('type', 'text/css');
    etiqueta.setAttribute('data-vite-dev-id', id);
    etiqueta.textContent = contenido;
    document.head.appendChild(etiqueta);
    hojasEstilo.set(id, etiqueta);
  } else {
    etiqueta.textContent = contenido;
  }
}

export function removeStyle(id) {
  const etiqueta = hojasEstilo.get(id);
  if (etiqueta) {
    etiqueta.remove();
    hojasEstilo.delete(id);
  }
}

export function injectQuery(url) {
  return url;
}

export function createHotContext() {
  const ctx = {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {}
  };
  return ctx;
}

export class ErrorOverlay {
  constructor() {}
  close() {}
}
      `.trim());
    });
    app.use(vite.middlewares);
  } else {
    const carpetaDist = path.resolve(RAIZ_PROYECTO, 'dist');
    app.use(express.static(carpetaDist));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(carpetaDist, 'index.html'));
    });
  }

  app.listen(cfg.puerto, '0.0.0.0', () => {
    console.log(`Servidor A&M Industrial escuchando en puerto ${cfg.puerto}`);
  });
}
