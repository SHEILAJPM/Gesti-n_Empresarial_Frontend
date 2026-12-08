import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_URL } from '../config/constantes';
import { ToastService } from '../ui/toast.service';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const toast = inject(ToastService);
  // El login no lleva token: un 401 ahí significa usuario o contraseña incorrectos, no sesión vencida
  const esLogin = req.url.endsWith('/api/auth/login');
  const esRefresh = req.url.endsWith('/api/auth/refresh');
  const esLogout = req.url.endsWith('/api/auth/logout');
  const token = esLogin || esRefresh ? null : auth.tokenVigente();

  // X-Requested-With evita que el navegador abra su ventana nativa de login ante un 401
  let headers = req.headers.set('X-Requested-With', 'XMLHttpRequest');
  if (token && !headers.has('Authorization')) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return next(req.clone({ headers })).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && esRefresh) {
        auth.cerrarSesion('expirada');
      } else if (error.status === 401 && !esLogin && !esLogout && auth.sesion()?.refreshToken) {
        return auth.renovarSesion().pipe(
          switchMap((nuevoToken) => next(req.clone({ headers: req.headers.set('Authorization', `Bearer ${nuevoToken}`) }))),
          catchError((renovacion) => {
            auth.cerrarSesion('expirada');
            return throwError(() => renovacion);
          })
        );
      } else if (error.status === 401 && !esLogin && !esLogout) {
        auth.cerrarSesion('expirada');
      } else if (error.status === 403) {
        toast.error('No tienes permiso para realizar esta acción.');
      }
      return throwError(() => error);
    })
  );
};
