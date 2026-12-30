import { Router, type Request, type Response } from 'express';
import {
  leerEntornoServidor,
  obtenerProveedorCorreoActivo,
  tieneSupabaseConfigurado
} from '../config/entorno.ts';
import { verificarConexionSupabase } from '../servicios/repositorioSupabase.ts';

export function crearRouterSalud(): Router {
  const router = Router();

  router.get('/salud', async (_req: Request, res: Response) => {
    const cfg = leerEntornoServidor();
    const estadoCorreo = obtenerProveedorCorreoActivo();
    const baseDatosConfigurada = tieneSupabaseConfigurado();
    const baseDatosConectada = baseDatosConfigurada ? await verificarConexionSupabase() : false;

    res.json({
      ok: true,
      entorno: cfg.esProduccion ? 'produccion' : 'desarrollo',
      baseDatosConfigurada,
      baseDatosConectada,
      correoConfigurado: estadoCorreo.configurado,
      proveedorCorreo: estadoCorreo.proveedor
    });
  });

  return router;
}
