import { HttpErrorResponse } from '@angular/common/http';
import { mensajeDeError } from './errores';

describe('mensajeDeError', () => {
  it('muestra los errores de validación del backend', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        mensaje: 'Datos inválidos',
        errores: { usuario: 'Ingresa tu usuario', clave: 'Ingresa tu contraseña' },
      },
    });

    expect(mensajeDeError(error)).toBe('Ingresa tu usuario · Ingresa tu contraseña');
  });

  it('muestra el mensaje de negocio enviado por el backend', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: {
        status: 409,
        error: 'Conflict',
        mensaje: 'La operación ya fue registrada.',
        errores: {},
      },
    });

    expect(mensajeDeError(error)).toBe('La operación ya fue registrada.');
  });

  it('acepta respuestas de error como texto', () => {
    expect(
      mensajeDeError(new HttpErrorResponse({ status: 503, error: 'Servicio no disponible' })),
    ).toBe('Servicio no disponible');
  });

  it('maneja errores de conexión sin respuesta HTTP', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 0 }))).toBe(
      'No se pudo conectar con el servidor. ¿Está encendido el backend?',
    );
  });

  it('usa el estado HTTP cuando el cuerpo no tiene un mensaje utilizable', () => {
    expect(
      mensajeDeError(
        new HttpErrorResponse({ status: 500, statusText: 'Server Error', error: { mensaje: 42 } }),
      ),
    ).toBe('Error 500: Server Error');
  });

  it('no convierte a texto datos de validación malformados', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errores: { campo: { detalle: 'inválido' } } },
    });

    expect(mensajeDeError(error)).toBe('Error 400: solicitud rechazada');
  });
});
