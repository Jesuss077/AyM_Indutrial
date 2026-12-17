import {
  extraerCuerpoJson,
  procesarEnvioCodigoOtp,
  type RespuestaHttpVercel,
  type SolicitudHttpVercel
} from '../../backend/servicios/correoOtp';

export default async function handler(
  req: SolicitudHttpVercel,
  res: RespuestaHttpVercel
): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ ok: false, mensaje: 'Método no permitido.' });
    return;
  }

  const cuerpo = extraerCuerpoJson(req);
  const resultado = await procesarEnvioCodigoOtp(cuerpo);
  res.status(resultado.status).json(resultado.body);
}
