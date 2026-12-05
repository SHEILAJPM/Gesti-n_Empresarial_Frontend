import { HttpResponse } from '@angular/common/http';

/* Guarda un archivo descargado del backend con el nombre de su Content-Disposition */
export function guardarDescarga(respuesta: HttpResponse<Blob>, nombrePorDefecto: string): void {
  const cabecera = respuesta.headers.get('Content-Disposition') ?? '';
  const nombre = /filename="?([^";]+)"?/.exec(cabecera)?.[1] ?? nombrePorDefecto;
  const url = URL.createObjectURL(respuesta.body as Blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
