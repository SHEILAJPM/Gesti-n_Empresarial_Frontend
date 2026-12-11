import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { Almacen, ProductoStock } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { Vacio } from '../../shared/bloques';
import { EscanerCamara } from '../../shared/escaner-camara';
import { Icon } from '../../shared/icon';

interface Contado { productoId: number; cantidad: number; }

/* Conteo físico de un almacén: se escanea cada unidad (o se escribe la cantidad) y al final se registra un AJUSTE
   solo con los productos cuyo conteo difiere del sistema. El avance se guarda en el navegador: si se cierra la
   pantalla a mitad del conteo, se retoma donde quedó. */
@Component({
  selector: 'app-conteo-almacen',
  imports: [DecimalPipe, EscanerCamara, Icon, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      @if (camara()) {
        <app-escaner-camara (leido)="escanear($event)" />
      }
      <div class="fila-botones">
        <button type="button" class="btn btn-sm" (click)="camara.set(!camara())">
          <app-icon name="camara" [size]="14" /> {{ camara() ? 'Ocultar cámara' : 'Usar cámara' }}</button>
        <button type="button" class="btn btn-sm" (click)="precargar()" title="Agrega los productos del almacén con la cantidad del sistema; luego corriges solo lo distinto">
          <app-icon name="bandeja" [size]="14" /> Precargar lo del sistema</button>
        @if (contados().length) {
          <button type="button" class="btn btn-sm btn-fantasma" (click)="vaciar()">Empezar de nuevo</button>
        }
      </div>

      <form class="manual" (submit)="$event.preventDefault(); escanear(m.value); m.value = ''">
        <input #m class="control mono" list="conteo-productos" placeholder="Escanea con el lector o escribe código y Enter (+1)" autocomplete="off" />
        <datalist id="conteo-productos">
          @for (p of productos(); track p.id) { <option [value]="p.codigo">{{ p.descripcion }}</option> }
        </datalist>
        <button type="submit" class="btn">+1</button>
      </form>

      @if (mensaje(); as r) { <p class="mensaje" [class.ok]="r.ok" [class.error]="!r.ok">{{ r.texto }}</p> }

      @if (filas().length) {
        <div class="resumen">
          <div><span class="muted">Contados</span><strong class="num">{{ filas().length }}</strong></div>
          <div><span class="muted">Con diferencia</span><strong class="num" [class.alerta]="conDiferencia().length">{{ conDiferencia().length }}</strong></div>
          <div><span class="muted">Faltan</span><strong class="num" [class.peligro]="faltante()">{{ faltante() | number: '1.0-3' }}</strong></div>
          <div><span class="muted">Sobran</span><strong class="num">{{ sobrante() | number: '1.0-3' }}</strong></div>
        </div>
        <table class="tabla">
          <thead><tr><th>Producto</th><th class="right">Sistema</th><th class="right">Contado</th><th class="right">Dif.</th><th></th></tr></thead>
          <tbody>
            @for (f of filas(); track f.producto.id) {
              <tr [class.resaltada]="f.producto.id === ultimoId()">
                <td><strong>{{ f.producto.descripcion }}</strong><small class="muted mono" style="display: block">{{ f.producto.codigo }}</small></td>
                <td class="right num">{{ f.sistema | number: '1.0-3' }}</td>
                <td class="right"><input type="number" min="0" step="any" class="control num cantidad" [value]="f.contado"
                  (change)="fijar(f.producto.id, $any($event.target).value)" [attr.aria-label]="'Cantidad contada de ' + f.producto.descripcion" /></td>
                <td class="right num" [class.menos]="f.diferencia < 0" [class.mas]="f.diferencia > 0">
                  {{ f.diferencia > 0 ? '+' : '' }}{{ f.diferencia | number: '1.0-3' }}</td>
                <td class="right"><button type="button" class="btn btn-sm btn-fantasma btn-icono" (click)="quitar(f.producto.id)" aria-label="Quitar">
                  <app-icon name="cerrar" [size]="14" /></button></td>
              </tr>
            }
          </tbody>
        </table>
        <div class="campo">
          <label for="conteo-obs">Observación (opcional)</label>
          <input id="conteo-obs" #obs class="control" maxlength="200" placeholder="Ej.: inventario mensual, faltante por merma…" />
        </div>
        <div class="pie">
          <small class="muted">Solo se ajustan los productos con diferencia; los que no contaste no cambian.</small>
          <button type="button" class="btn btn-primario" [disabled]="enviando() || !conDiferencia().length" (click)="registrar(obs.value)">
            @if (enviando()) { <span class="spinner"></span> } Registrar ajuste ({{ conDiferencia().length }})
          </button>
        </div>
      } @else {
        <app-vacio icono="bandeja" titulo="Aún no cuentas nada" texto="Escanea cada unidad o precarga lo del sistema y corrige solo lo que no cuadre." />
      }
    </div>
  `,
  styles: `
    .fila-botones { display: flex; flex-wrap: wrap; gap: 6px; }
    .manual { display: flex; gap: 8px; }
    .manual input { flex: 1; }
    .mensaje { margin: 0; padding: 8px 12px; border-radius: 10px; font-size: 13.5px; font-weight: 600; }
    .mensaje.ok { background: var(--success-soft); color: var(--success); }
    .mensaje.error { background: var(--danger-soft); color: var(--danger); }
    .resumen { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .resumen div { display: flex; flex-direction: column; padding: 8px 10px; border: 1px solid var(--border); border-radius: 12px; font-size: 12px; }
    .resumen strong { font-size: 18px; }
    .alerta { color: var(--accent); }
    .peligro, .menos { color: var(--danger); }
    .mas { color: var(--success); }
    .cantidad { width: 90px; text-align: right; }
    .resaltada { background: var(--brand-soft); transition: background .4s; }
    .pie { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    @media (max-width: 560px) { .resumen { grid-template-columns: repeat(2, 1fr); } }
  `
})
export class ConteoAlmacen {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  readonly almacen = input.required<Almacen>();
  readonly productos = input.required<ProductoStock[]>();
  readonly registrado = output<void>();

  private readonly escaner = viewChild(EscanerCamara);
  protected readonly camara = signal(true);
  protected readonly contados = signal<Contado[]>([]);
  protected readonly ultimoId = signal<number | null>(null);
  protected readonly mensaje = signal<{ ok: boolean; texto: string } | null>(null);
  protected readonly enviando = signal(false);
  private cargado = false;

  protected readonly filas = computed(() => {
    const porId = new Map(this.productos().map((p) => [p.id, p]));
    return this.contados().flatMap((c) => {
      const producto = porId.get(c.productoId);
      if (!producto) return [];
      const sistema = this.stockAqui(producto);
      return [{ producto, sistema, contado: c.cantidad, diferencia: Math.round((c.cantidad - sistema) * 1000) / 1000 }];
    });
  });
  protected readonly conDiferencia = computed(() => this.filas().filter((f) => f.diferencia !== 0));
  protected readonly faltante = computed(() => -this.conDiferencia().filter((f) => f.diferencia < 0).reduce((s, f) => s + f.diferencia, 0));
  protected readonly sobrante = computed(() => this.conDiferencia().filter((f) => f.diferencia > 0).reduce((s, f) => s + f.diferencia, 0));

  constructor() {
    // Retoma el conteo guardado de este almacén
    effect(() => {
      const clave = this.clave();
      untracked(() => {
        try {
          const guardado = JSON.parse(localStorage.getItem(clave) ?? '[]') as Contado[];
          this.contados.set(Array.isArray(guardado) ? guardado : []);
        } catch {
          this.contados.set([]);
        }
        this.cargado = true;
      });
    });
    effect(() => {
      const lista = this.contados();
      const clave = untracked(() => this.clave());
      if (!this.cargado) return;
      if (lista.length) localStorage.setItem(clave, JSON.stringify(lista));
      else localStorage.removeItem(clave);
    });
  }

  private clave(): string {
    return `conteo-almacen-${this.almacen().id}`;
  }

  private stockAqui(p: ProductoStock): number {
    return Number(p.porAlmacen?.find((u) => u.almacenId === this.almacen().id)?.stock ?? 0);
  }

  /* Cada lectura suma una unidad del producto */
  protected escanear(texto: string): void {
    const codigo = texto.trim();
    if (!codigo) return;
    const p = this.productos().find((x) => x.codigo === codigo || x.codigoBarras === codigo || x.codigo === codigo.toUpperCase());
    if (!p) {
      this.mensaje.set({ ok: false, texto: `“${codigo}” no es un producto registrado.` });
      this.escaner()?.avisar(false);
      return;
    }
    const actual = this.contados().find((c) => c.productoId === p.id)?.cantidad ?? 0;
    this.fijar(p.id, String(actual + 1));
    this.mensaje.set({ ok: true, texto: `${p.descripcion}: ${actual + 1}` });
    this.escaner()?.avisar(true);
  }

  protected fijar(productoId: number, valor: string): void {
    const n = Math.max(0, Math.round((Number(valor) || 0) * 1000) / 1000);
    this.ultimoId.set(productoId);
    this.contados.update((lista) => {
      const sin = lista.filter((c) => c.productoId !== productoId);
      return [{ productoId, cantidad: n }, ...sin];
    });
  }

  protected quitar(productoId: number): void {
    this.contados.update((lista) => lista.filter((c) => c.productoId !== productoId));
  }

  /* Agrega lo que el sistema dice que hay aquí (sin pisar lo ya contado) */
  protected precargar(): void {
    const ya = new Set(this.contados().map((c) => c.productoId));
    const nuevos = this.productos()
      .filter((p) => !ya.has(p.id) && this.stockAqui(p) > 0)
      .map((p) => ({ productoId: p.id, cantidad: this.stockAqui(p) }));
    this.contados.update((lista) => [...lista, ...nuevos]);
    this.mensaje.set({ ok: true, texto: nuevos.length ? `${nuevos.length} productos agregados con la cantidad del sistema.` : 'No hay más productos con stock en este almacén.' });
  }

  protected async vaciar(): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Empezar de nuevo', mensaje: 'Se borrará todo lo contado en este almacén.', accion: 'Borrar', peligro: true });
    if (!ok) return;
    this.contados.set([]);
    this.mensaje.set(null);
  }

  protected async registrar(observacion: string): Promise<void> {
    const lineas = this.conDiferencia().map((f) => ({ productoId: f.producto.id, cantidad: f.contado }));
    if (!lineas.length) return;
    const a = this.almacen();
    const ok = await this.confirm.preguntar({
      titulo: 'Registrar ajuste',
      mensaje: `Faltan ${this.faltante()} y sobran ${this.sobrante()} unidades. Se ajustará el stock de ${lineas.length} producto(s) en ${a.nombre}.`,
      accion: 'Registrar ajuste'
    });
    if (!ok) return;
    this.enviando.set(true);
    this.api.inventario.registrar({
      operacion: 'AJUSTE',
      almacenId: a.id,
      referencia: `Conteo físico ${a.codigo} ${new Date().toLocaleDateString('es-PE')}`.slice(0, 80),
      observacion: observacion.trim() || null,
      lineas
    }).subscribe({
      next: (movs) => {
        this.toast.exito(`Ajuste registrado: ${movs.length} movimiento(s) en ${a.nombre}.`);
        this.contados.set([]);
        this.mensaje.set(null);
        this.enviando.set(false);
        this.registrado.emit();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.enviando.set(false);
      }
    });
  }
}
