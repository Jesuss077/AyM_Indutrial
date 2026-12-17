import {
  extraerCuerpoJson,
  procesarVerificacionCodigoOtp,
  type RespuestaHttpVercel,
  type SolicitudHttpVercel
} from '../../backend/servicios/correoOtp';

export default function handler(
  req: SolicitudHttpVercel,
  res: RespuestaHttpVercel
): void {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ ok: false, mensaje: 'Método no permitido.' });
    return;
  }

  const cuerpo = extraerCuerpoJson(req);
  const resultado = procesarVerificacionCodigoOtp(cuerpo);
  res.status(resultado.status).json(resultado.body);
}
