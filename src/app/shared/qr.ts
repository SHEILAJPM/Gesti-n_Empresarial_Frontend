import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BarcodeFormat, EncodeHintType, QRCodeWriter } from '@zxing/library';

/* Matriz de módulos del QR (true = negro), con corrección de errores media */
function matriz(texto: string): boolean[][] {
  const pistas = new Map<EncodeHintType, unknown>([[EncodeHintType.MARGIN, 0], [EncodeHintType.ERROR_CORRECTION, 'M']]);
  const m = new QRCodeWriter().encode(texto, BarcodeFormat.QR_CODE, 0, 0, pistas);
  const filas: boolean[][] = [];
  for (let y = 0; y < m.getHeight(); y++) {
    const fila: boolean[] = [];
    for (let x = 0; x < m.getWidth(); x++) fila.push(m.get(x, y));
    filas.push(fila);
  }
  return filas;
}

/* Trazo SVG: un rectángulo por cada tramo horizontal de módulos negros */
function trazo(filas: boolean[][]): string {
  let d = '';
  filas.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      if (!fila[x]) { x++; continue; }
      const inicio = x;
      while (x < fila.length && fila[x]) x++;
      d += `M${inicio + 4} ${y + 4}h${x - inicio}v1h-${x - inicio}z`;
    }
  });
  return d;
}

/* SVG completo (con margen de 4 módulos) para imprimir o descargar fuera de Angular */
export function qrSvg(texto: string, tamano = 160): string {
  const filas = matriz(texto);
  const lado = filas.length + 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tamano}" height="${tamano}" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges">`
    + `<rect width="${lado}" height="${lado}" fill="#fff"/><path fill="#000" d="${trazo(filas)}"/></svg>`;
}

/* Código QR dibujado en SVG; se lee con la cámara del celular o con el escáner de la app */
@Component({
  selector: 'app-qr',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.width]="tamano()" [attr.height]="tamano()" [attr.viewBox]="'0 0 ' + datos().lado + ' ' + datos().lado"
      shape-rendering="crispEdges" role="img" [attr.aria-label]="'Código QR: ' + texto()">
      <rect [attr.width]="datos().lado" [attr.height]="datos().lado" fill="#fff" />
      <path fill="#000" [attr.d]="datos().d" />
    </svg>
  `,
  styles: `:host { display: inline-block; line-height: 0; } svg { border-radius: 8px; max-width: 100%; height: auto; }`
})
export class Qr {
  readonly texto = input.required<string>();
  readonly tamano = input(160);
  protected readonly datos = computed(() => {
    const filas = matriz(this.texto());
    return { lado: filas.length + 8, d: trazo(filas) };
  });
}
