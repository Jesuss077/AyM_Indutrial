import { Router, type Request, type Response } from 'express';
import {
  obtenerProveedorCorreoActivo,
  procesarEnvioCodigoOtp,
  procesarVerificacionCodigoOtp
} from '../servicios/correoOtp.ts';

export function crearRouterJefeOtp(): Router {
  const router = Router();

  router.get('/estado-correo', (_req: Request, res: Response) => {
    const estado = obtenerProveedorCorreoActivo();
    res.json({
      ok: true,
      configurado: estado.configurado,
      proveedor: estado.proveedor
    });
  });

  router.post('/enviar-codigo', async (req: Request, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await procesarEnvioCodigoOtp(cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/verificar-codigo', (req: Request, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = procesarVerificacionCodigoOtp(cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  return router;
}
