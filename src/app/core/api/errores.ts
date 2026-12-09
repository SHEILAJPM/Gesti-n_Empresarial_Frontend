import { HttpErrorResponse } from '@angular/common/http';

interface ErrorResponseBackend {
  mensaje?: unknown;
  errores?: unknown;
}

/* El backend responde ErrorResponse { mensaje, errores }; algunos endpoints externos pueden devolver texto plano. */
export function mensajeDeError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Ocurrió un error inesperado.';
  }
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. ¿Está encendido el backend?';
  }
  const cuerpo = error.error;
  if (typeof cuerpo === 'string' && cuerpo.trim()) {
    return cuerpo;
  }
  if (cuerpo && typeof cuerpo === 'object') {
    const respuesta = cuerpo as ErrorResponseBackend;
    const errores = respuesta.errores;
    if (errores && typeof errores === 'object' && !Array.isArray(errores)) {
      const mensajes = Object.values(errores).filter(
        (valor): valor is string => typeof valor === 'string' && valor.trim().length > 0,
      );
      if (mensajes.length) return mensajes.join(' · ');
    }
    if (typeof respuesta.mensaje === 'string' && respuesta.mensaje.trim()) {
      return respuesta.mensaje;
    }
  }
  const estado =
    error.statusText && error.statusText !== 'Unknown Error'
      ? error.statusText
      : 'solicitud rechazada';
  return `Error ${error.status}: ${estado}`;
}
