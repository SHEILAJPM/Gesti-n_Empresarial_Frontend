import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { LineaDocumento, Producto } from '../core/models';
import { soles } from './formato';
import { Icon } from './icon';

/* Líneas de una cotización u orden de compra: del catálogo o escritas a mano. Precio sin IGV. */
@Component({
  selector: 'app-lineas-documento',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.linea { display: grid; grid-template-columns: 2.4fr 0.8fr 0.8fr 1fr auto; gap: 6px; align-items: center; margin-bottom: 6px; }
    .totales { display: flex; justify-content: flex-end; gap: 16px; font-size: 13px; margin-top: 8px; }
    @media (max-width: 640px) { .linea { grid-template-columns: 1fr 1fr; } }`,
  template: `
    <div class="campo completo">
      <label for="ld-prod">Agregar producto del catálogo</label>
      <select id="ld-prod" class="control" (change)="agregar(+$any($event.target).value); $any($event.target).value = ''">
        <option value="">Elige un producto…</option>
        @for (p of productos(); track p.id) { <option [value]="p.id">{{ p.codigo }} · {{ p.descripcion }} ({{ soles(p.valorUnitario) }})</option> }
      </select>
      <button type="button" class="btn btn-sm btn-fantasma" style="margin-top: 6px" (click)="agregarManual()"><app-icon name="mas" [size]="14" /> Línea escrita a mano</button>
    </div>
    <div class="completo">
      @for (l of lineas(); track $index; let i = $index) {
        <div class="linea">
          <input class="control" placeholder="Descripción" [value]="l.descripcion" [readOnly]="!!l.productoId" (input)="cambiar(i, 'descripcion', $any($event.target).value)" />
          <input class="control" type="number" min="0.001" step="0.001" title="Cantidad" [value]="l.cantidad" (input)="cambiar(i, 'cantidad', +$any($event.target).value)" />
          <input class="control" placeholder="Unidad" title="Unidad (NIU, ZZ…)" [value]="l.unidad" [readOnly]="!!l.productoId" (input)="cambiar(i, 'unidad', $any($event.target).value)" />
          <input class="control" type="number" min="0" step="0.01" title="Precio sin IGV" [value]="l.precio" (input)="cambiar(i, 'precio', +$any($event.target).value)" />
          <button type="button" class="btn btn-sm btn-fantasma" aria-label="Quitar" (click)="quitar(i)"><app-icon name="eliminar" [size]="15" /></button>
        </div>
      } @empty { <p class="muted" style="margin: 0">Sin líneas todavía.</p> }
      @if (lineas().length) {
        <div class="totales num"><span>Subtotal {{ soles(subtotal()) }}</span><span>IGV {{ soles(subtotal() * 0.18) }}</span><strong>Total {{ soles(subtotal() * 1.18) }}</strong></div>
      }
    </div>
  `
})
export class LineasDocumento {
  readonly productos = input.required<Producto[]>();
  readonly lineas = model.required<LineaDocumento[]>();
  protected readonly soles = soles;
  protected readonly subtotal = computed(() => this.lineas().reduce((s, l) => s + (l.cantidad || 0) * (l.precio || 0), 0));

  protected agregar(id: number): void {
    const p = this.productos().find((x) => x.id === id);
    if (!p) return;
    this.lineas.update((ls) => [...ls, { productoId: p.id, codigo: p.codigo, descripcion: p.descripcion, unidad: p.unidad, cantidad: 1, precio: p.valorUnitario }]);
  }

  protected agregarManual(): void {
    this.lineas.update((ls) => [...ls, { productoId: null, codigo: null, descripcion: '', unidad: 'NIU', cantidad: 1, precio: 0 }]);
  }

  protected cambiar(i: number, campo: keyof LineaDocumento, valor: string | number): void {
    this.lineas.update((ls) => ls.map((l, j) => (j === i ? { ...l, [campo]: valor } : l)));
  }

  protected quitar(i: number): void {
    this.lineas.update((ls) => ls.filter((_, j) => j !== i));
  }
}
