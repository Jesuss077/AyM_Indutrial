import {
  obtenerProveedorCorreoActivo,
  type RespuestaHttpVercel,
  type SolicitudHttpVercel
} from '../../backend/servicios/correoOtp';

export default function handler(
  req: SolicitudHttpVercel,
  res: RespuestaHttpVercel
): void {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ ok: false, mensaje: 'Método no permitido.' });
    return;
  }

  const estado = obtenerProveedorCorreoActivo();
  res.status(200).json({
    ok: true,
    configurado: estado.configurado,
    proveedor: estado.proveedor
  });
}
