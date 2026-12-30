import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  ejecutarLimpiezaFotosNube,
  eliminarDescuentoNube,
  eliminarEmpleadoNube,
  eliminarFotoReporteNube,
  eliminarMensajeNube,
  eliminarPlantaNube,
  guardarAuditoriaNube,
  guardarDescuentoNube,
  guardarEmpleadoNube,
  guardarFeriadosNube,
  guardarMensajeNube,
  guardarPagosEfectivoNube,
  guardarPlantaNube,
  guardarRegistroDiarioNube,
  obtenerFotoPrivadaNube,
  procesarLoginNube,
  sincronizarDatosNube,
  subirFotoReporteNube
} from '../servicios/datosNube.ts';
import {
  extraerTokenBearerDesdeEncabezado,
  verificarTokenSesion,
  type CargaSesionUsuario
} from '../servicios/sesionServidor.ts';

interface SolicitudConSesion extends Request {
  sesionUsuario?: CargaSesionUsuario;
}

async function requerirSesionExpress(
  req: SolicitudConSesion,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extraerTokenBearerDesdeEncabezado(req.header('authorization'));
  const sesion = token ? await verificarTokenSesion(token) : null;
  if (!sesion) {
    res.status(401).json({ ok: false, mensaje: 'Sesión no autorizada o expirada.' });
    return;
  }
  req.sesionUsuario = sesion;
  next();
}

export function crearRouterDatosNube(): Router {
  const router = Router();

  router.post('/auth/login', async (req: Request, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await procesarLoginNube(cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.get('/datos/sincronizar', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const resultado = await sincronizarDatosNube(req.sesionUsuario!);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/registros', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarRegistroDiarioNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/fotos', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await subirFotoReporteNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.get('/datos/fotos/:idImagen', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const idImagen = String(req.params.idImagen ?? '');
    const respuesta = await obtenerFotoPrivadaNube(req.sesionUsuario!, idImagen);
    res.status(respuesta.status);
    respuesta.headers.forEach((valor, clave) => res.setHeader(clave, valor));
    const buffer = Buffer.from(await respuesta.arrayBuffer());
    res.send(buffer);
  });

  router.delete('/datos/fotos/:idImagen', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const idImagen = String(req.params.idImagen ?? '');
    const resultado = await eliminarFotoReporteNube(req.sesionUsuario!, idImagen);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/limpiar-fotos', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await ejecutarLimpiezaFotosNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/descuentos', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarDescuentoNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.delete('/datos/descuentos/:id', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const resultado = await eliminarDescuentoNube(req.sesionUsuario!, String(req.params.id ?? ''));
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/empleados', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarEmpleadoNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.delete('/datos/empleados/:id', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const resultado = await eliminarEmpleadoNube(req.sesionUsuario!, String(req.params.id ?? ''));
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/mensajes', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarMensajeNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.delete('/datos/mensajes/:id', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const resultado = await eliminarMensajeNube(req.sesionUsuario!, String(req.params.id ?? ''));
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/plantas', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarPlantaNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.delete('/datos/plantas/:id', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const resultado = await eliminarPlantaNube(req.sesionUsuario!, String(req.params.id ?? ''));
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/feriados', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarFeriadosNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/pagos-efectivo', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarPagosEfectivoNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  router.post('/datos/auditoria', requerirSesionExpress, async (req: SolicitudConSesion, res: Response) => {
    const cuerpo =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const resultado = await guardarAuditoriaNube(req.sesionUsuario!, cuerpo);
    res.status(resultado.status).json(resultado.body);
  });

  return router;
}
