import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AvanceVendedor } from '../../core/models';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { hoyIso, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';

/* Meta mensual de cada vendedor; si llega al umbral gana el % de comisión sobre lo vendido (neto de notas de crédito) */
@Component({
  selector: 'app-metas',
  imports: [PageHeader, Icon, Panel, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.barra { height: 8px; border-radius: 99px; background: var(--surface-2); overflow: hidden; min-width: 120px; }
    .barra span { display: block; height: 100%; background: var(--brand); }`,
  template: `
    <div class="pila">
      <app-page-header seccion="Comercial" titulo="Metas y comisiones"
        descripcion="Vendido = ventas del mes sin IGV menos notas de crédito. La comisión se programa como pago cuando termina el mes.">
        <input type="month" class="control" style="width: auto" [value]="mes()" (change)="cambiarMes($any($event.target).value)" />
        <button type="button" class="btn" [disabled]="!avance().length" (click)="exportar()"><app-icon name="bajada" [size]="16" /> Excel</button>
      </app-page-header>
      <article class="card entrada">
        @if (avance().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Vendedor</th><th class="right">Comprobantes</th><th class="right">Vendido neto</th><th class="right">Meta</th><th>Avance</th>
                <th class="right">Comisión</th><th class="right"></th></tr></thead>
              <tbody>
                @for (a of avance(); track a.usuario) {
                  <tr>
                    <td><strong>{{ a.nombre }}</strong><small class="muted" style="display: block">{{ a.usuario }}</small></td>
                    <td class="right num">{{ a.comprobantes }}</td>
                    <td class="right num">{{ soles(a.neto) }}@if (a.notasCredito) { <small class="muted" style="display: block">NC −{{ soles(a.notasCredito) }}</small> }</td>
                    <td class="right num">{{ a.meta !== null ? soles(a.meta) : '—' }}</td>
                    <td>
                      @if (a.avance !== null) {
                        <div class="barra"><span [style.width.%]="min(100, a.avance * 100)"></span></div>
                        <small class="num" [style.color]="a.alcanzaUmbral ? 'var(--success)' : ''">{{ (a.avance * 100).toFixed(0) }} %
                          (umbral {{ ((a.umbral ?? 1) * 100).toFixed(0) }} %)</small>
                      } @else { <span class="muted">Sin meta</span> }
                    </td>
                    <td class="right num"><strong>{{ soles(a.comision) }}</strong>
                      @if (a.porcentajeComision !== null) { <small class="muted" style="display: block">{{ (a.porcentajeComision * 100).toFixed(1) }} %</small> }</td>
                    <td class="right">
                      <div class="acciones" style="opacity: 1">
                        @if (!a.pagoId) { <button type="button" class="btn btn-sm" (click)="abrir(a)">Meta</button> }
                        @if (a.pagoId) { <span class="badge badge-exito">Pago #{{ a.pagoId }} {{ a.estadoPago?.toLowerCase() }}</span> }
                        @else if (a.comision > 0 && a.tieneFicha) { <button type="button" class="btn btn-sm btn-primario" (click)="pagar(a)">Programar pago</button> }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="porcentaje" titulo="Sin vendedores" texto="Los usuarios con rol Vendedor aparecen aquí." /> }
      </article>
    </div>

    <app-panel [abierto]="!!editando()" (cerrar)="editando.set(null)" etiqueta="Metas" [titulo]="'Meta de ' + (editando()?.nombre ?? '')">
      <div class="form-grid">
        <div class="campo"><label for="m-m">Meta del mes (S/ sin IGV)</label><input id="m-m" type="number" min="0" step="100" class="control" [value]="meta()" (input)="meta.set(+$any($event.target).value)" /></div>
        <div class="campo"><label for="m-c">Comisión (%)</label><input id="m-c" type="number" min="0" max="50" step="0.5" class="control" [value]="comision()" (input)="comision.set(+$any($event.target).value)" /></div>
        <div class="campo"><label for="m-u">Umbral para cobrar (%)</label><input id="m-u" type="number" min="0" max="200" step="5" class="control" [value]="umbral()" (input)="umbral.set(+$any($event.target).value)" />
          <small class="muted">100 % = debe llegar a la meta completa.</small></div>
      </div>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="editando.set(null)">Cancelar</button>
        <button type="button" class="btn btn-primario" (click)="guardar()">Guardar</button>
      </ng-container>
    </app-panel>
  `
})
export class Metas {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly soles = soles;
  protected readonly min = Math.min;
  protected readonly mes = signal(hoyIso().slice(0, 7));
  protected readonly avance = signal<AvanceVendedor[]>([]);
  protected readonly editando = signal<AvanceVendedor | null>(null);
  protected readonly meta = signal(0);
  protected readonly comision = signal(3);
  protected readonly umbral = signal(100);

  constructor() {
    this.cargar();
  }

  private periodo(): [number, number] {
    const [a, m] = this.mes().split('-').map(Number);
    return [a, m];
  }

  protected cambiarMes(v: string): void {
    if (!v) return;
    this.mes.set(v);
    this.cargar();
  }

  private cargar(): void {
    const [a, m] = this.periodo();
    this.api.metas.avance(a, m).subscribe({ next: (l) => this.avance.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrir(a: AvanceVendedor): void {
    this.meta.set(a.meta ?? 0);
    this.comision.set(a.porcentajeComision !== null ? +(a.porcentajeComision * 100).toFixed(2) : 3);
    this.umbral.set(a.umbral !== null ? +(a.umbral * 100).toFixed(0) : 100);
    this.editando.set(a);
  }

  protected guardar(): void {
    const a = this.editando();
    if (!a) return;
    if (this.comision() < 0 || this.comision() > 50 || this.meta() < 0) {
      this.toast.error('La comisión va de 0 a 50 % y la meta no puede ser negativa.');
      return;
    }
    const [anio, mes] = this.periodo();
    this.api.metas.guardar(a.usuario, anio, mes, { meta: this.meta(), porcentajeComision: this.comision() / 100, umbral: this.umbral() / 100 }).subscribe({
      next: (r) => { this.avance.update((l) => l.map((x) => (x.usuario === r.usuario ? r : x))); this.editando.set(null); this.toast.exito('Meta guardada.'); },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected pagar(a: AvanceVendedor): void {
    const [anio, mes] = this.periodo();
    this.api.metas.programarPago(a.usuario, anio, mes, hoyIso()).subscribe({
      next: (r) => { this.avance.update((l) => l.map((x) => (x.usuario === r.usuario ? r : x))); this.toast.exito(`Comisión de ${soles(r.comision)} programada en Pagos.`); },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected exportar(): void {
    descargarCsv(`metas-${this.mes()}.csv`, [['Vendedor', 'Usuario', 'Comprobantes', 'Vendido', 'Notas de crédito', 'Neto', 'Meta', 'Avance %', 'Comisión'],
      ...this.avance().map((a) => [a.nombre, a.usuario, a.comprobantes, a.vendido, a.notasCredito, a.neto, a.meta, a.avance !== null ? +(a.avance * 100).toFixed(1) : null, a.comision])]);
  }
}
